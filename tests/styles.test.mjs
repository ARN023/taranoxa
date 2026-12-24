import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {compose, layouts, storyboard} from '../workbench/narration.mjs';
import {actions, characters, direct, persona, places, readCast} from '../workbench/cast.mjs';
import {formats, styles} from '../workbench/styles.mjs';
import {direct as shoot, phrases, shots} from '../workbench/shots.mjs';
import {stories} from '../workbench/stories.mjs';
import {catalog} from '../workbench/catalog.mjs';
import {describeGraph, validateGraph} from '../src/graph/schema.js';
import {sampleGraph} from '../src/graph/sample.js';
import {decodePack, encodePack} from '../src/scene/pack.js';

const sample = scene => { for (const frame of [0, 1, 11, 34, 59]) sampleGraph(scene, frame); };
const play = (style, actors, more = {}) => compose('Halo semua.', {seconds: 2, index: 1, style, look: 'jade', actors, ...more}).scene;

test('every style draws every character and every action', () => {
  for (const {id: style} of styles) {
    for (const {id} of characters) sample(play(style, [{base: id, action: 'walk'}]));
    for (const {id} of actions) sample(play(style, [{base: 'teengirl', action: id}]));
  }
});

test('every style draws every place, day and night, on every ratio', () => {
  for (const {id: style} of styles) for (const {id: place} of places) for (const night of [false, true])
    sample(play(style, [{base: 'cat', action: 'idle'}, {base: 'king', action: 'talk'}, {base: 'robot', action: 'cheer'}],
      {place, night, shot: shots[(places.findIndex(p => p.id === place) + night) % shots.length].id, topic: 'moon', move: 'push', angle: 1, weather: night ? 'rain' : 'snow', ratio: Object.keys(layouts)[places.findIndex(p => p.id === place) % 3]}));
});

test('every ready-made story uses its whole cast and composes', () => {
  assert.equal(new Set(stories.map(s => s.id)).size, stories.length);
  for (const story of stories) {
    const board = storyboard(story.text, story), seen = new Set(board.scenes.flatMap(s => s.made.actors.map(a => a.name)));
    for (const {name} of readCast(story.cast)) assert.ok(seen.has(name), story.id + ' never shows ' + name);
    for (const {scene} of board.scenes) sample(scene);
  }
});

test('names, pronouns, actions and places are read from the story', () => {
  const plan = direct(['Mochi berlari ke sekolah.', 'Dia terjatuh!', 'Pada malam hari, Raja Surya bertemu Mochi.', 'Mereka menari bersama.', 'Mochi ingin menjadi astronot.'],
    [{base: 'cat', name: 'Mochi'}, 'king']);
  const brief = plan.map(s => [s.place, s.time === 'malam', s.actors.map(a => a.name + ':' + a.action).join(' ')]);
  assert.deepEqual(brief[0], ['school', false, 'Mochi:run']);
  assert.deepEqual(brief[1], ['school', false, 'Mochi:fall']);
  assert.equal(brief[2][1], true);
  assert.match(brief[2][2], /Raja Surya:.* Mochi:/);
  assert.match(brief[3][2], /:dance .*:dance/);
  assert.match(brief[4][2], /^Mochi:\w+$/);
  assert.equal(direct(['Andi jatuh cinta.'])[0].actors[0].action, 'love');
});

const spoken = scene => scene.graph.layers.flatMap(l => l.nodes.flatMap(n => n.children ?? [n])).filter(n => n.type === 'text').map(n => n.text);

test('every format fits every style and counts through the story', () => {
  for (const {id: style} of styles) for (const {id: format} of formats) sample(play(style, ['strawberry', 'zombie'].map(base => ({base, action: 'scold'})), {format, step: 2, steps: 3}));
  const days = (text, more = {}) => storyboard(text, {style: 'polos', format: 'day', cast: ['teen'], ...more}).scenes.map(x => spoken(x.scene).find(t => t.startsWith('HARI')));
  assert.deepEqual(days('Raka bangun. Raka lapar. Raka lari.'), ['HARI 1', 'HARI 2', 'HARI 3']);
  assert.deepEqual(days('Raka bangun. Raka lapar.', {from: 3}), ['HARI 4', 'HARI 5']);
  assert.deepEqual(days('Hari 1, Raka bangun. Raka lapar. Hari ketiga, Raka lari.'), ['HARI 1', 'HARI 1', 'HARI 3']);
  const parts = storyboard('Sari takut. Sari lari.', {style: 'horor', format: 'episode', cast: ['girl']}).scenes.map(x => spoken(x.scene));
  assert.ok(parts[0].includes('BAGIAN 1') && parts[1].includes('BERSAMBUNG…'));
  assert.throws(() => play('kartun', [], {format: 'loop'}), /format/);
});

test('characters are validated and keep only real changes', () => {
  assert.deepEqual(persona({base: 'cat', name: ' Mochi ', colors: {top: '#FF00AA', skin: '#f2a24a'}}), {base: 'cat', name: 'Mochi', colors: {top: '#ff00aa'}});
  for (const bad of ['dragon', {base: 'cat', name: 'x'.repeat(30)}, {base: 'cat', name: '<b>'}, {base: 'cat', colors: {top: 'red'}}, {base: 'cat', colors: {shoe: '#ffffff'}}, {base: 'cat', extra: 1}, null])
    assert.throws(() => persona(bad), undefined, JSON.stringify(bad));
  assert.throws(() => readCast(['cat', 'cat']), /berbeda/);
  assert.throws(() => play('dreamy', []), /gaya/);
  assert.throws(() => play('kartun', [{base: 'cat', action: 'teleport'}]), /aksi/);
  assert.throws(() => play('kartun', [], {place: 'atlantis'}), /tempat/);
});

test('a story is filmed in shots that never repeat and keep every word', () => {
  for (const story of stories) {
    const {scenes} = storyboard(story.text, story), words = t => t.split(/\s+/).filter(Boolean).join(' ');
    assert.equal(scenes.map(s => s.caption).join(' '), words(story.text), story.id);
    assert.ok(scenes.length <= 32 && scenes.every(s => s.frames >= 20), story.id);
    assert.ok(new Set(scenes.map(s => s.made.shot)).size >= 2, story.id);
    for (const [i, s] of scenes.entries()) if (i && s.made.shot !== 'ots') assert.notEqual(s.made.shot, scenes[i - 1].made.shot, story.id + ' ' + i);
  }
  assert.deepEqual(phrases('Raka berlari ke hutan yang gelap', 2), ['Raka berlari', 'ke hutan yang gelap']);
  const step = (place, action, more) => ({place, time: 'siang', weather: 'clear', actors: [{base: 'boy', name: 'Budi', action}], ...more});
  const list = shoot(['Budi berdiri di taman.', 'Budi berlari.', 'Budi tiba di kota.', 'Malam pun datang.'], [step('park', 'idle'), step('park', 'run'), step('city', 'idle'), step('city', 'idle', {time: 'malam'})], [2, 2, 2, 2]);
  assert.deepEqual(list.map(s => s.via === 'cut'), [true, true, false, false], 'a new place or hour gets a transition');
  assert.deepEqual(list.slice(0, 3).map(s => s.shot), ['wide', 'track', 'wide']);
});

test('hours, weather and habits set the scene', () => {
  const plan = direct(['Budi tidur.', 'Pagi itu hujan di desa.', 'Sore di pantai cerah.']);
  assert.deepEqual(plan.map(s => [s.place, s.time, s.weather]), [['house', 'siang', 'clear'], ['village', 'pagi', 'rain'], ['beach', 'sore', 'clear']]);
});

test('pixel blocks are a validated layer option that packs declare', async () => {
  const scene = pixel => ({version: 1, kind: 'graph', params: {seconds: 1}, graph: {version: 1, seed: 1, background: '#000000',
    layers: [{space: '2d', ...(pixel === undefined ? {} : {pixel}), nodes: [{type: 'circle', radius: 9}]}]}});
  assert.equal(describeGraph(validateGraph(scene())).capabilities.includes('pixel'), false);
  assert.equal(Object.hasOwn(sampleGraph(validateGraph(scene()), 0)[0], 'pixel'), false);
  assert.equal(sampleGraph(validateGraph(scene(6)), 0)[0].pixel, 6);
  for (const bad of [0, 1, 41, 2.5, '4', null]) assert.throws(() => validateGraph(scene(bad)), undefined, String(bad));
  const soft = structuredClone(scene()); soft.graph.layers[0].blur = 5;
  assert.equal(sampleGraph(validateGraph(soft), 0)[0].blur, 5);
  assert.throws(() => validateGraph({...soft, graph: {...soft.graph, layers: [{...soft.graph.layers[0], pixel: 4}]}}), /pixel or blur/);
  assert.ok((await decodePack(await encodePack('soft', validateGraph(soft)))).manifest.requires.includes('blur-v1'));
  assert.ok((await decodePack(await encodePack('blocks', validateGraph(scene(6))))).manifest.requires.includes('pixel-v1'));
});

test('projects keep their cast, scenes can be restaged and characters reused', async () => {
  const root = await mkdtemp(join(tmpdir(), 'taranoxa-styles-'));
  const app = catalog(root, async () => ({}), () => {}, () => ({}));
  const call = (op, values = {}) => app.action({op, ...values});
  const plain = clips => clips.map(({ref, in: from, out, dissolve, caption, purpose, notes}) => ({ref, in: from, out, dissolve, caption, purpose, notes}));
  try {
    const kit = await call('studioKit');
    assert.equal(kit.characters.length, characters.length);
    assert.equal((await call('stylePreview')).scenes.length, styles.length);
    assert.equal((await call('castPreview', {style: 'balok', people: [{base: 'cat'}, {base: 'dog'}]})).scenes.length, 2);
    const mine = await call('savePersona', {persona: {base: 'cat', name: 'Mochi', colors: {top: '#ff4fa0'}}});
    await assert.rejects(call('savePersona', {persona: {base: 'dog', name: 'mochi'}}), /sudah dipakai/);
    assert.equal((await call('studioKit')).personas[0].name, 'Mochi');

    const {id: pid} = await call('narrate', {text: 'Mochi berlari di hutan. Budi menunggu di rumah.', ratio: '9:16', look: 'jade', style: 'stickman',
      cast: [{base: mine.base, name: mine.name, colors: mine.colors}, 'boy']});
    const first = await call('clips', {pid});
    assert.equal(first.style, 'stickman');
    assert.deepEqual(first.clips.map(c => [c.made.style, c.made.place, c.made.actors[0].name, c.made.actors[0].action]), [['stickman', 'forest', 'Mochi', 'run'], ['stickman', 'house', 'Budi', 'sit']]);

    // Edits survive a new style: words, length, trim and entrance.
    await call('style', {pid, rev: first.rev, index: 0, ref: first.clips[0].ref, ease: 'spring'});
    let now = await call('clips', {pid});
    const {fields} = await call('scene', {pid, ref: now.clips[0].ref});
    await call('edit', {pid, index: 0, ref: now.clips[0].ref, edits: [[fields.findIndex(f => f.type === 'text'), 'Teks baru.']]});
    now = await call('clips', {pid});
    await call('restage', {pid, rev: now.rev, set: {style: 'balok'}});
    const styled = await call('clips', {pid}), {scene} = await call('scene', {pid, ref: styled.clips[0].ref});
    assert.deepEqual([styled.style, ...styled.clips.map(c => c.made.style)], ['balok', 'balok', 'balok']);
    assert.ok(scene.graph.layers.some(l => l.space === '3d'));
    assert.equal(scene.graph.layers.flatMap(l => l.nodes).findLast(n => n.reveal).text, 'Teks baru.');
    assert.equal(scene.graph.bindings.find(([name]) => name === 'enter')[1].ease, 'spring');

    await call('restage', {pid, rev: styled.rev, index: 1, set: {actors: [{base: 'boy', name: 'Budi', action: 'dance'}], place: 'beach', time: 'malam', weather: 'rain', shot: 'low', move: 'shake', angle: 2}});
    const moved = await call('clips', {pid});
    assert.equal(moved.clips[0].ref, styled.clips[0].ref);
    assert.deepEqual([moved.clips[1].made.place, moved.clips[1].made.time, moved.clips[1].made.shot, moved.clips[1].made.actors[0].action], ['beach', 'malam', 'low', 'dance']);

    // Restoring the old list brings back how it was staged too.
    await call('compose', {pid, rev: moved.rev, clips: plain(first.clips)});
    assert.equal((await call('clips', {pid})).clips[1].made.place, 'house');

    // A style's own lens leaves with it, and a lens the user picked stays.
    const lensOf = async i => { const {clips} = await call('clips', {pid}); return (await call('scene', {pid, ref: clips[i].ref})).scene.graph.direction.lens; };
    const rev = async () => (await call('clips', {pid})).rev;
    await call('restage', {pid, rev: await rev(), index: 0, set: {style: 'cctv'}});
    assert.equal((await lensOf(0)).saturation, 0);
    await call('restage', {pid, rev: await rev(), index: 0, set: {style: 'kartun3d'}});
    assert.equal(await lensOf(0), undefined);
    await call('style', {pid, rev: await rev(), index: 0, ref: (await call('clips', {pid})).clips[0].ref, lens: 'soft'});
    await call('restage', {pid, rev: await rev(), index: 0, set: {style: 'cctv'}});
    assert.equal((await lensOf(0)).bloom, .35);

    // Later narration knows the project's cast without being told again.
    await call('narrate', {pid, text: 'Mochi tidur.', ratio: '9:16'});
    assert.equal((await call('clips', {pid})).clips[2].made.actors[0].colors.top, '#ff4fa0');
    const last = await call('clips', {pid});
    await assert.rejects(call('restage', {pid, rev: last.rev, index: 0, set: {shader: 'x'}}), /tidak dikenal/);
    await assert.rejects(call('restage', {pid, rev: last.rev - 1, index: 0, set: {style: 'neon'}}), /changed/);
    await call('starter', {pid, name: 'solar'});
    await assert.rejects(call('restage', {pid, rev: last.rev + 1, index: 3, set: {style: 'neon'}}), /naskah/);
    await call('deletePersona', {id: mine.id});
    assert.equal((await call('studioKit')).personas.length, 0);
  } finally { await app.close(); await rm(root, {recursive: true, force: true}); }
});
