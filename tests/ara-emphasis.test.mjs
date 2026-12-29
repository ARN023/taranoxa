import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {compose, storyboard} from '../workbench/narration.mjs';
import {plainAra, sameAraScript} from '../workbench/dialogue.mjs';
import {catalog} from '../workbench/catalog.mjs';
import {voiceStudio} from '../workbench/voice.mjs';
import {double} from './voice-double.mjs';

const key = 'sk_test_only_not_a_real_key_123456';
const script = 'Dimas: Lah, kenapa mesen *saya*?\nSurya: *Saya* juga bingung.';
const plain = plainAra(script);

test('Ara keeps word choice through cuts, repeated words and direct composition', () => {
  assert.equal(plain, 'Dimas: Lah, kenapa mesen saya?\nSurya: Saya juga bingung.');
  assert.ok(sameAraScript(script, plain.replace('\n', '\r\n')));
  assert.ok(!sameAraScript(script, plain.replace('Dimas', 'Naya')));
  assert.equal(plainAra('2*3*4, *asterisk, **tebal**, “*dua-duanya*!”'), '2*3*4, *asterisk, **tebal**, “dua-duanya!”');
  const {scenes} = storyboard(script, {style:'ara'});
  const spoken = scenes.filter(s => s.caption);
  assert.deepEqual(spoken.map(s => s.made.araPlan.emphasis), [3, 0]);
  assert.deepEqual(spoken.map(s => s.made.araPlan.cue.word), [3, 0]);
  assert.doesNotMatch(JSON.stringify(scenes), /\*saya\*/i);
  const redo = compose('Saya kok *saya* lagi?', {...spoken[0].made, araPlan:null});
  assert.equal(redo.made.araPlan.cue.word, 2);
  assert.doesNotMatch(JSON.stringify(redo.scene), /\*saya\*/i);
  assert.ok(redo.scene.graph.layers[0].cast[0].blink);
  const withoutProps = compose('Lah, kenapa mesen saya?', {...spoken[0].made, araPlan:null});
  const actor = withoutProps.scene.graph.layers[0].cast[0];
  assert.ok(Array.isArray(actor.blink) && actor.stress > 0);
});

test('Timed Ara reads original word positions even with clean clocks or a long split turn', () => {
  const line = 'saya '.repeat(17) + '*saya* lagi?';
  const words = line.split(' ').map((text,i) => ({text, from:.15+i*.27, to:.35+i*.27}));
  const speech = {words, seconds:6, turns:[{start:0,count:words.length,speaker:'Dimas'}]};
  const clean = words.map(w => ({...w, text:plainAra(w.text)}));
  for (const take of [speech, {...speech, words:clean, script:'Dimas: [surprised] ' + line}]) {
    const {scenes} = storyboard(plainAra(line), {style:'ara', speech:take});
    const marked = scenes.filter(s => Number.isInteger(s.made.araPlan.emphasis));
    assert.equal(marked.length, 1);
    assert.equal(marked[0].made.araPlan.cue.word, 1);
    const layer = marked[0].scene.graph.layers[0], [,start,end] = layer.words[1];
    assert.ok(Math.abs(layer.cast[0].stress - (start+end)/2) < .002);
    assert.doesNotMatch(JSON.stringify(scenes), /\*saya\*/);
  }
  assert.equal(words[17].text, '*saya*');
});

test('Only Ara omits acting marks from voice costs and the speech request digest', async () => {
  const service = double(key), studio = voiceStudio({key,request:service.request});
  await studio.connect();
  await studio.voices();
  for (const automatic of [true,false]) {
    const options = {style:'ara', automatic, voiceId:'voiceRiver0001'};
    const marked = studio.quote({...options,script}), clean = studio.quote({...options,script:plain});
    assert.equal(marked.characters, clean.characters);
    assert.equal(marked.cost, clean.cost);
    assert.equal(marked.digest, clean.digest);
  }
  const other = text => studio.quote({style:'kosmik', script:text, voiceId:'voiceRiver0001'});
  assert.notEqual(other(script).digest, other(plain).digest);
  assert.equal(service.spoken.length, 0);
});

const skip = spawnSync(process.env.TARANOXA_FFMPEG || 'ffmpeg', ['-version'], {windowsHide:true}).status === 0 ? false : 'FFmpeg is not installed';
test('The studio applies acting edits only to matching recorded lines', {skip}, async t => {
  const root = await mkdtemp(join(tmpdir(),'ara-studio-')), service = double(key);
  const app = catalog(root, async () => ({}), () => {}, () => ({}), {request:service.request});
  t.after(async () => { await app.close(); await rm(root,{recursive:true,force:true}); });
  await app.action({op:'voiceConnect', key});
  await app.action({op:'voiceList'});
  const {ticket} = await app.action({op:'voiceQuote', style:'ara', script});
  const take = await app.action({op:'voiceSpeak', ticket, approve:true});
  assert.equal(take.script, script);
  assert.ok(service.spoken.every(job => !job.text.includes('*')));
  for (const [araScript, expected] of [[plain.replace('mesen','*mesen*'),2], [plain,undefined], [plain.replace('mesen','*pilih*'),3]]) {
    const {id:pid} = await app.action({op:'narrate', style:'ara', take:take.id, araScript});
    const {clips} = await app.action({op:'clips',pid});
    assert.equal(clips[0].caption, 'Lah, kenapa mesen saya?');
    assert.equal(clips[0].made.araPlan.emphasis, expected);
  }
  assert.equal(service.spoken.length, 2);
});

test('Ara sends clean words, reuses a recording after moving the cue and writes clean subtitles', {skip}, async t => {
  const {episode,recordEpisode} = await import('../tools/ara/episode.mjs');
  const service = double(key), studio = voiceStudio({key,request:service.request});
  const take = await recordEpisode(studio,script,100);
  assert.equal(take.script, script);
  assert.deepEqual(service.spoken.map(s => s.text), ['Lah, kenapa mesen saya?', 'Saya juga bingung.']);
  assert.ok(take.words.every(w => !w.text.includes('*')));
  const directory = await mkdtemp(join(tmpdir(),'ara-emphasis-'));
  t.after(() => rm(directory,{recursive:true,force:true}));
  const plan = body => episode({script:body,take,wav:take.bytes,directory,mode:'plan'});
  await plan(plain.replace('mesen','*mesen*'));
  const shots = JSON.parse(await readFile(join(directory,'shots.json'),'utf8'));
  assert.equal(shots[0].cue.word, 2);
  const srt = await readFile(join(directory,'episode.srt'),'utf8');
  assert.match(srt, /Lah, kenapa mesen saya\?/);
  assert.doesNotMatch(srt, /\*/);
  await assert.rejects(plan(plain.replace('saya','kamu')), /Script changed/);
  assert.equal(service.spoken.length, 2);
});
