import assert from 'node:assert/strict';
import {mkdtemp, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {spawnSync} from 'node:child_process';
import {catalog} from '../workbench/catalog.mjs';
import {brief, lines, outline, perform, readable, review, tones} from '../workbench/delivery.mjs';
import {clauses, storyboard} from '../workbench/narration.mjs';
import {soundtrack, spoken} from '../workbench/soundtrack.mjs';
import {estimate, fromCharacters, listen, spell, spokenText, weight} from '../workbench/speech.mjs';
import {voiceStudio} from '../workbench/voice.mjs';
import {double, reading, timed} from './voice-double.mjs';

const key = 'sk_test_only_not_a_real_key_123456';
const story = 'Seekor kucing hilang di tengah hutan. Budi mencarinya sampai malam. Tapi hujan turun sangat deras. Ternyata kucing itu menunggu di rumah. Budi memeluk kucing itu dengan lega.';

test('numbers are said the Indonesian way and counted as they are heard', () => {
  assert.deepEqual([0, 10, 11, 17, 21, 100, 105, 1000, 1959, 2007, 45000, 1200000].map(spell), ['nol', 'sepuluh', 'sebelas', 'tujuh belas', 'dua puluh satu', 'seratus', 'seratus lima', 'seribu', 'seribu sembilan ratus lima puluh sembilan', 'dua ribu tujuh', 'empat puluh lima ribu', 'satu juta dua ratus ribu']);
  assert(weight('2007') > weight('tahun') * 2); assert.equal(weight('...'), 0);
});

test('a recording is matched to its words without a network', () => {
  for (const pace of [.1, .13, .17]) {
    const {samples, words, seconds} = reading(story, {pace}), found = listen(samples, story);
    assert.deepEqual(found.map(w => w.text), words.map(w => w.text));
    const off = found.map((w, i) => Math.abs(w.from - words[i].from)).sort((a, b) => a - b);
    assert(off[Math.floor(off.length * .9)] < .16, 'ninety percent of words within 0.16 s, got ' + off[Math.floor(off.length * .9)]);
    assert(found.every((w, i) => w.to > w.from && (!i || w.from >= found[i - 1].from) && w.to <= seconds + .01));
  }
  assert.throws(() => listen(new Float32Array(48000), story), /tidak terdengar/);
  assert.throws(() => listen(reading(story).samples, '[whispers]'), /Tulis teks/);
});

test('service times are read past the directions, and bad times are refused', () => {
  const script = '[low, quiet] Halo dunia. [slower] Selamat tinggal.', voice = reading(script), good = timed(script, voice);
  assert.deepEqual(fromCharacters(script, good).map(w => w.text), ['Halo', 'dunia.', 'Selamat', 'tinggal.']);
  assert(Math.abs(fromCharacters(script, good)[2].from - voice.words[2].from) < .002);
  // Some answers leave the directions out.
  const bare = spokenText(script);
  assert.equal(fromCharacters(script, timed(bare, voice)).length, 4);
  assert.throws(() => fromCharacters(script, {...good, characters: good.characters.slice(1)}));
  assert.throws(() => fromCharacters(script, timed('Teks lain sama sekali.', reading('Teks lain sama sekali.'))), /tidak cocok/);
});

test('directions follow the feeling, stay rare and never change a word', () => {
  for (const {id, base} of tones) {
    const out = perform(story, {tone: id});
    assert(out.startsWith('[' + base + ']')); assert.equal(spokenText(out).replace(/\s+/g, ' '), story);
    assert(out.match(/\[/g).length <= 4);
  }
  assert.equal(perform(story), perform(story));
  // A writer's own direction is kept, and asking again starts fresh.
  const mine = '[whispers] Dia datang. Lalu pergi.';
  assert.match(perform(mine), /^\[whispers\] Dia datang/); assert.doesNotMatch(perform(mine, {fresh: true}), /whispers/);
  // The name is held back for a breath.
  assert.match(perform('Ada hewan kecil yang sangat kuat di sekitar kita semua. Ia hidup di lumut. Namanya adalah Tardigrada.'), /adalah\.\.\. Tardigrada\./);
  assert.deepEqual(outline('Kenapa langit biru? Tapi malam gelap.').map(x => x.role), ['hook', 'turn']);
});

test('the editor names what to fix and the text is made easy to say', () => {
  const weak = review('Halo semuanya, pada video kali ini kita akan membahas lubang hitam yang merupakan objek paling misterius di alam semesta raya ini lho teman-teman sekalian. Jangan lupa like.');
  assert(weak.notes.some(n => n.level === 'penting' && /menyapa/.test(n.message))); assert(weak.notes.some(n => /kata\. Pecah/.test(n.message)));
  const strong = review(perform(story));
  assert(strong.score > weak.score + 20); assert(strong.notes.every(n => n.level !== 'penting'));
  assert(review(('Kalimat yang cukup panjang untuk memakan waktu. ').repeat(30)).notes.some(n => /batasnya 60/.test(n.message)));
  assert(review('Dia jatuh. <break time="1s"/> Lalu bangun.').notes.some(n => /tidak mengenal/.test(n.message)));
  assert.equal(readable('Jaraknya 5 km & naik 20% 😀 utk kita'), 'Jaraknya 5 kilometer dan naik 20 persen untuk kita');
  assert.deepEqual(lines('Satu. Dua? Tiga!'), ['Satu.', 'Dua?', 'Tiga!']);
  assert.match(brief('paus', {tone: 'misteri', cast: ['Budi']}), /paus[\s\S]*Budi[\s\S]*kurung siku/);
  assert(Math.abs(estimate(story).seconds - reading(story).seconds) < 3);
});

test('pictures are cut to the voice and captions arrive with each word', () => {
  const {words, seconds} = reading(story), parts = clauses({words, seconds}), board = storyboard(story, {style: 'kartun', look: 'jade', cast: [{base: 'boy', name: 'Budi'}, {base: 'cat', name: 'Oyen'}], speech: {words, seconds}});
  assert.equal(parts[0].at, 0); parts.forEach((p, i) => { if (i) assert.equal(p.at, parts[i - 1].to); });
  assert.equal(board.scenes.map(s => s.caption).join(' '), story);
  let at = 0;
  for (const scene of board.scenes) {
    assert.equal(scene.made.speech, at);
    scene.made.said.forEach((f, i) => { const n = board.scenes.slice(0, board.scenes.indexOf(scene)).reduce((k, s) => k + s.made.said.length, 0) + i; assert(Math.abs(at + f - words[n].from * 30) <= 4, words[n].text); });
    // Nobody on screen mouths the narrator's words.
    assert(!scene.made.actors.some(a => a.action === 'talk'));
    at += scene.frames;
  }
  assert(at / 30 >= seconds && at / 30 < seconds + 2.2); assert(board.scenes.at(-1).made.outro);
});

test('the narrator is heard whole, above a bed that makes room', async () => {
  const voice = reading(story), board = storyboard(story, {style: 'kartun', look: 'jade', speech: {words: voice.words, seconds: voice.seconds}});
  let start = 0; const clips = board.scenes.map(q => { const c = {start, length: q.frames, inset: q.inset, via: q.via, dissolve: q.dissolve, made: q.made, text: q.caption}; start += q.frames; return c; });
  assert.deepEqual(spoken(clips), [{at: 0, from: 0, length: start}], 'an untouched film plays one piece');
  const speech = {samples: voice.samples, rate: 48000}, hz = 24000, only = await soundtrack(clips, {hz, music: false, ambience: false, speech}), full = await soundtrack(clips, {hz, speech});
  const power = (x, from, to) => { let s = 0; for (let i = Math.round(from * hz); i < to * hz; i++) s += x[i] ** 2; return Math.sqrt(s / ((to - from) * hz)); };
  const w = voice.words[4], bed = full.left.map((v, i) => v - only.left[i]);
  assert(power(only.left, w.from, w.to) > power(bed, w.from, w.to) * 2.5, 'voice well above the bed');
  assert(full.left.every(v => Math.abs(v) <= 1));
  // Only its level changes: the shape of the voice is the recording's own.
  let xy = 0, xx = 0, yy = 0; for (let i = 2400; i < only.left.length - 2400 && i * 2 + 1 < voice.samples.length; i++) { const a = (voice.samples[i * 2] + voice.samples[i * 2 + 1]) / 2, b = only.left[i]; xy += a * b; xx += a * a; yy += b * b; }
  assert(xy / Math.sqrt(xx * yy) > .995);
  // Moving a clip moves its words, and trimming shortens them.
  const moved = [{...clips[1], start: 0}, {...clips[0], start: clips[1].length}];
  assert.deepEqual(spoken(moved).map(s => s.from), [clips[1].made.speech, 0]);
  const trimmed = [{...clips[0], inset: clips[0].inset + 10, length: clips[0].length - 10}];
  assert.deepEqual(spoken(trimmed), [{at: 0, from: 10, length: clips[0].length - 10}]);
});

// Reading a recording needs FFmpeg. Everything else here runs without it.
const skip = spawnSync(process.env.TARANOXA_FFMPEG || 'ffmpeg', ['-version'], {windowsHide: true}).status === 0 ? false : 'FFmpeg is not installed';
test('the key stays inside, one approval buys one request, and failures do not leak', {skip}, async () => {
  const service = double(key), voice = voiceStudio({request: service.request});
  assert.equal(voice.status().connected, false);
  await assert.rejects(voice.connect('short'), /tidak lengkap/);
  await assert.rejects(voice.connect('sk_wrong_key_that_is_long_enough'), e => /ditolak/.test(e.message) && !e.message.includes('sk_wrong'));
  assert.throws(() => voice.quote({script: 'Halo.', voiceId: 'voiceBintang01'}), /Hubungkan/);
  const status = await voice.connect(key);
  assert(status.connected && !JSON.stringify(status).includes(key));
  assert.equal((await voice.voices()).voices[0].name, 'Bintang', 'the user\'s own Indonesian voice comes first');
  await voice.sample('voiceBintang01');
  assert.equal(service.calls.at(-1).keyed, false, 'public samples are fetched without the key');
  await assert.rejects(voice.sample('voiceRiver0001'), /tidak tersedia/);
  const settings = {model: 'eleven_v4', stability: .35, similarity: .8}, quote = voice.quote({script: '[low] Halo dunia.', voiceId: 'voiceBintang01', settings});
  assert.equal(quote.characters, 17); assert.equal(service.spoken.length, 0);
  await assert.rejects(voice.speak(quote.ticket, false), /setujui/);
  await assert.rejects(voice.speak(quote.ticket, true), /setujui/, 'a declined quote is spent');
  const made = await voice.speak(voice.quote({script: '[low] Halo dunia.', voiceId: 'voiceBintang01', settings}).ticket, true);
  assert.equal(made.words.length, 2); assert.equal(service.spoken.length, 1);
  assert.deepEqual(service.spoken[0], {text: '[low] Halo dunia.', model_id: 'eleven_v4', voice_settings: {stability: .35, similarity_boost: .8, clone_strength: 0}, language_code: 'id'});
  // Older models read brackets aloud, so directions are taken out first.
  await voice.speak(voice.quote({script: '[low] Halo dunia.', voiceId: 'voiceRiver0001', settings: {model: 'eleven_multilingual_v2'}}).ticket, true);
  assert.deepEqual(service.spoken[1], {text: 'Halo dunia.', model_id: 'eleven_multilingual_v2', voice_settings: {stability: .4, similarity_boost: .8}});
  for (const bad of [{model: 'gpt'}, {stability: 2}, {speed: 1}, {seed: -1}]) assert.throws(() => voice.quote({script: 'Halo.', voiceId: 'voiceBintang01', settings: bad}), /pengaturan/);
  voice.clear(); assert.equal(voice.status().connected, false);
  // Too little credit is caught before anything is sent.
  const poor = voiceStudio({request: double(key, {left: 5}).request}); await poor.connect(key);
  assert.throws(() => poor.quote({script: 'Halo dunia.', voiceId: 'voiceBintang01'}), /sisa 5/);
  for (const [status_, code, message] of [[401, 'quota_exceeded', /Kredit/], [403, 'missing_permissions', /izin/], [429, '', /sibuk/], [500, '', /HTTP 500/]]) {
    const down = voiceStudio({request: async (url, o) => /text-to-speech/.test(url) ? new Response(JSON.stringify({detail: {status: code, message: 'leak ' + key}}), {status: status_}) : service.request(url, o)});
    await down.connect(key);
    await assert.rejects(down.speak(down.quote({script: 'Halo.', voiceId: 'voiceBintang01'}).ticket, true), e => message.test(e.message) && !e.message.includes(key));
  }
});

test('recordings are kept, reused, matched again and protected while in use', {skip}, async () => {
  const root = await mkdtemp(join(tmpdir(), 'taranoxa-takes-')), service = double(key, {alignment: () => ({characters: ['x']})}), app = catalog(root, async () => ({}), () => {}, () => ({}), {request: service.request});
  try {
    const draft = async script => (await app.action({op: 'takeDraft', script, label: 'suara saya'})).id;
    await assert.rejects(app.action({op: 'takeDraft', script: ' '}), /teks yang diucapkan/);
    await assert.rejects(app.action({op: 'takeKeep', draft: await draft(story)}, Buffer.alloc(5000, 7)), /MP3, WAV/);
    const take = await app.action({op: 'takeKeep', draft: await draft(story)}, reading(story).wav);
    assert.equal(take.label, 'suara saya'); assert.equal(take.exact, false); assert.equal(take.words, undefined);
    await assert.rejects(app.action({op: 'takeKeep', draft: 'gone'}, reading(story).wav), /Pilih ulang/);
    // Paid audio survives unreadable times: they are measured here instead.
    await app.action({op: 'voiceConnect', key}); await app.action({op: 'voiceList'});
    const {ticket} = await app.action({op: 'voiceQuote', script: '[low] ' + story, voiceId: 'voiceBintang01'}), made = await app.action({op: 'voiceSpeak', ticket, approve: true});
    assert.equal(made.exact, false); assert.equal(made.count, story.split(' ').length); assert.equal(made.voice.name, 'Bintang');
    const {id: pid} = await app.action({op: 'narrate', take: take.id, ratio: '9:16', look: 'jade', style: 'kartun', cast: [{base: 'boy', name: 'Budi'}]}), clips = await app.action({op: 'clips', pid});
    assert.equal(clips.take.id, take.id); assert.equal(clips.clips.map(c => c.caption).join(' '), story);
    // Restaging a shot keeps its place in the recording and its word times.
    await app.action({op: 'restage', pid, rev: clips.rev, index: 1, set: {shot: 'insert', topic: 'drop'}});
    const after = await app.action({op: 'clips', pid});
    assert.deepEqual([after.clips[1].made.speech, after.clips[1].made.said, after.clips[1].made.topic], [clips.clips[1].made.speech, clips.clips[1].made.said, 'drop']);
    // In the cinematic style captions change by phrase. Redrawing a shot keeps every word.
    const words = async id => { const {clips: list} = await app.action({op: 'clips', pid: id}), out = []; for (const c of list) { const {scene} = await app.action({op: 'scene', pid: id, ref: c.ref}); out.push(scene.graph.layers.flatMap(l => l.nodes).filter(n => n.type === 'text' && n.reveal !== undefined).map(n => n.text).join(' ')); } return out.filter(Boolean).join(' '); };
    const {id: film} = await app.action({op: 'narrate', take: take.id, ratio: '9:16', look: 'jade', style: 'sinema'}); let seen = await app.action({op: 'clips', pid: film});
    assert.equal(await words(film), story);
    for (let i = 0; i < seen.clips.length; i++) { await app.action({op: 'restage', pid: film, rev: seen.rev, index: i, set: {place: 'space', angle: 2, label: 'CATATAN'}}); seen = await app.action({op: 'clips', pid: film}); }
    assert.equal(await words(film), story, 'no word is lost'); assert(seen.clips.every((c, i) => c.made.said.length === c.caption.split(' ').length));
    await assert.rejects(app.action({op: 'narrate', pid, take: take.id}), /proyek baru/);
    await assert.rejects(app.action({op: 'takeDrop', id: take.id}), /masih dipakai/);
    assert.equal((await app.action({op: 'takeRetime', id: made.id, script: story.replace('deras', 'lebat')})).text.includes('lebat'), true);
    await app.action({op: 'takeDrop', id: made.id});
    assert.deepEqual((await app.action({op: 'voiceStatus'})).takes.map(t => t.id), [take.id]);
    assert.equal((await readdir(join(root, 'Narasi'))).length, 1);
  } finally { await app.close(); await rm(root, {recursive: true, force: true}); }
});

test('Ara quotes per voice and keeps short replies, narrator and mouth cues separate', {skip}, async () => {
  const root = await mkdtemp(join(tmpdir(), 'taranoxa-dialogue-')), service = double(key);
  const app = catalog(root, async () => ({}), () => {}, () => ({}), {request:service.request});
  const script = 'Surya menunggu telepon.\nPak Surya: Halo?\nDimas: Sudah bangun?\nSurya: Sudah!';
  try {
    await app.action({op:'voiceConnect', key});
    await app.action({op:'voiceList'});
    const base = {op:'voiceQuote', script, voiceId:'voiceRiver0001', assignments:{narator:'voiceRiver0001', dimas:'voiceRiver0001'}};
    for (const opts of [{style:'sinema'}, {style:'ara', automatic:false}, {style:'ara', script:'Surya mengantuk.'}]) {
      const solo = await app.action({...base, ...opts});
      assert.equal(solo.voice, 'River'); assert.equal(solo.roles, undefined);
    }
    await assert.rejects(app.action({...base, style:'ara', assignments:{surya:'invalid'}}), /Pilih ulang/);
    const q = await app.action({...base, style:'ara'});
    assert.equal(service.spoken.length, 0);
    assert.equal(q.requests, 2);
    assert.deepEqual(q.roles.map(r => r.speaker), [null, 'Surya', 'Dimas']);
    assert.equal(q.roles[1].voiceId, 'voiceBintang01');
    const request = {op:'voiceSpeak', ticket:q.ticket, approve:true};
    const take = await app.action(request);
    await assert.rejects(app.action(request), /Tinjau/);
    assert.equal(take.type,'wav'); assert.equal(take.exact,true);
    assert.deepEqual(take.voice.roles, q.roles);
    assert.deepEqual(service.spoken.map(job => job.text), ['Surya menunggu telepon.\nSudah bangun?', 'Halo?\nSudah!']);
    assert.equal(q.cost, service.spoken.reduce((n,job) => n + job.text.length, 0));
    await assert.rejects(app.action({op:'takeRetime', id:take.id, script}), /giliran/);
    const {id:pid} = await app.action({op:'narrate', style:'ara', take:take.id});
    const {clips} = await app.action({op:'clips',pid});
    assert.deepEqual(clips.map(c => c.made.speaker ?? null), [null,'Surya','Dimas','Surya']);
    assert.deepEqual(clips.map(c => c.caption), ['Surya menunggu telepon.', 'Halo?', 'Sudah bangun?', 'Sudah!']);
    for (const c of clips) {
      const {scene} = await app.action({op:'scene',pid,ref:c.ref});
      const layer = scene.graph.layers.find(l => l.space === 'realm');
      if (!c.made.speaker) assert.equal(layer.words,undefined);
      else {
        assert.ok(layer.words?.length);
        for (const [i] of layer.words) assert.equal(c.made.actors[i].name,c.made.speaker);
      }
    }
  } finally { await app.close(); await rm(root, {recursive:true, force:true}); }
});

test('Ara resolves the Indonesian library by character ID and keeps overrides independent of turn order', async () => {
  const {dialogue, assign} = await import('../workbench/dialogue.mjs');
  const voices = ['Eyang', 'Sari', 'Bram', 'Slamet'].map(name => ({id:'voice' + name, name:name + ' - Indonesian', indonesian:true}));
  const cast = [{name:'Rini',ara:'naya'}];
  const lines = ['Narator: Pagi.', 'Pak Surya: Halo?', 'Dimas: Siapa?', 'Rini: Aku.'];
  const match = (rows, choices) => Object.fromEntries(assign(dialogue(rows.join('\n'),cast).roles,voices,choices).map(r => [r.key,r.voiceId]));
  assert.deepEqual(match(lines), {narator:'voiceBram', surya:'voiceEyang', dimas:'voiceSlamet', rini:'voiceSari'});
  assert.deepEqual(match(lines.slice().reverse()), match(lines));
  assert.equal(match(lines,{rini:'voiceEyang'}).rini,'voiceEyang');
});

test('Ara allocates a stable voice per actor, including renamed cast, with no extra approvals', async () => {
  const service = double(key), voice = voiceStudio({request:service.request});
  await voice.connect(key); await voice.voices();
  const opts = {style:'ara', script:'Ayu: Pagi!\nSurya: Pagi juga.\nAYU: Masih ngantuk?', cast:[{name:'Ayu',base:'woman',ara:'naya'}]};
  const q = voice.quote(opts);
  assert.equal(q.requests,2);
  assert.equal(new Set(q.roles.map(r => r.voiceId)).size,2);
  assert.equal(q.roles.length,2);
  assert.throws(() => voice.quote({...opts, script:opts.script + '\nNaya: Apa?'}),/belum cukup/);
  await assert.rejects(voice.speak(q.ticket, false), /Tinjau/);
  assert.equal(service.spoken.length,0);
});

test('Ara script runner reuses the studio approval path for dialogue and solo narration', {skip}, async () => {
  const {recordEpisode,pace}=await import('../tools/ara/episode.mjs');
  for (const [body,count] of [['Dimas membawa buku.\nDimas memegang pulpen.',1],
    ['Dimas: Dompet siapa?\nNaya: Ini punyaku!',2]]) {
    const service=double(key),studio=voiceStudio({key,request:service.request});
    const quote=await recordEpisode(studio,body);
    assert.equal(quote.requests,count);
    await assert.rejects(recordEpisode(studio,body,quote.cost-1),/exceeds/);
    assert.equal(service.spoken.length,0);
    const take=await recordEpisode(studio,body,quote.cost);
    assert.equal(take.script,body);
    assert.equal(service.spoken.length,count);
    const {audio,speech}=pace(take,take.bytes);
    assert.equal(audio.length,speech.seconds*96000);
    assert.equal(speech.turns.length,2);
    assert.ok(speech.words.at(-1).to<=speech.seconds);
    assert.deepEqual(speech.turns.map(t=>t.speaker),count===1?[null,null]:['Dimas','Naya']);
  }
});
