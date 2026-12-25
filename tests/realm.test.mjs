import assert from 'node:assert/strict';
import {checkLook, resolve} from '../src/realm/look.js';
import {checkSetting, kinds} from '../src/realm/setting.js';
import {guess, outfitOf, settingFor, shuffle} from '../workbench/wardrobe.mjs';
import {createHash} from 'node:crypto';
import {mkdtemp, readFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {actor, lips, play} from '../src/realm/acts.js';
import {grounds, lanes, local} from '../src/realm/grounds.js';
import {actors, checkNeed, checkRealm, gestures, moods, nameOf, needsOf, places} from '../src/realm/spec.js';
import {workshop} from '../src/realm/workshop.js';
import {validateScene} from '../src/scene/spec.js';
import {characters, places as studioPlaces} from '../workbench/cast.mjs';
import {compose, split, storyboard} from '../workbench/narration.mjs';
import {castRealm, placeIn, script} from '../workbench/realm.mjs';
import {recast} from '../workbench/timeline.mjs';

const layerOf = scene => scene.graph.layers.find(l => l.space === 'realm');
const base = () => ({space: 'realm', place: 'home', cast: [{who: 'mother', at: [0, .5, 0]}], camera: [{t: 0, of: 0, eye: [0, 0, 2], look: [0, 0, 0], fov: 30}]});
const play_ = `Seorang pengembara berjalan di hutan berkabut.
Ibu: Beli telur di warung! Setengah kilo. [MISI BARU | Beli Telur | Kesabaran +1]
Ia tiba di gerbang kota.
Penjaga: Berhenti! Siapa yang mengutusmu?
Pengembara: Ibu.
Pasar itu ramai sekali.
Kakek: Cepat, Nak. Warung itu hampir tutup.
Penjual: Telur tinggal setengah kilo.
Akhirnya ia mendapat telur itu.
Ibu: Lho. Kecapnya mana?`;

test('a realm layer is checked like any other part of a scene', () => {
  assert.doesNotThrow(() => checkRealm(base()));
  const wrong = [l => { l.place = 'moon'; }, l => { l.cast[0].who = 'nobody'; }, l => { l.cast[0].at = [0, 0]; }, l => { l.cast[0].at = [0, 99, 0]; }, l => { l.cast[0].script = 'x'; }, l => { l.cast[0].left = [[0, 'salute']]; }, l => { l.cast[0].left = [[1, 'wave'], [0, 'hang']]; }, l => { l.cast[0].mood = [[0, 'hungry']]; },
    l => { l.cast = Array(4).fill(l.cast[0]); }, l => { l.camera = []; }, l => { l.camera[0].t = 1; }, l => { l.camera[0].of = 3; }, l => { l.camera[0].fov = 120; }, l => { l.camera[0].eye[1] = NaN; }, l => { l.words = [[2, 0, 1, 'halo']]; }, l => { l.words = [[0, 2, 1, 'halo']]; }, l => { l.light = {url: 'x'}; }, l => { l.cast[0].dye = 'red'; }];
  for (const [i, spoil] of wrong.entries()) { const layer = base(); spoil(layer); assert.throws(() => checkRealm(layer), /Graph realm/, 'case ' + i); }
  const scene = layers => ({version: 1, kind: 'graph', params: {seconds: 2, tone: 'custom'}, graph: {version: 1, seed: 1, background: '#000000', layers}});
  assert.doesNotThrow(() => validateScene(scene([base()])));
  assert.throws(() => validateScene(scene([base(), base()])), /one realm layer/);
});

test('requests to the workshop name only known people and tidy acts', () => {
  const [body, drape] = needsOf({params: {seconds: 2}, graph: {layers: [base()]}});
  assert.equal(nameOf(body), 'body-mother'); assert.match(nameOf(drape), /^drape-mother-[0-9a-f]{16}$/);
  assert.doesNotThrow(() => checkNeed(drape));
  for (const bad of [{kind: 'body', who: '../x'}, {kind: 'file', who: 'hero'}, {...drape, seconds: 9000}, {...drape, act: {at: [0, 0, 0], left: [[0, 'x']]}}, {...drape, path: 'C:/'}, {kind: 'body', who: 'constructor'}]) assert.throws(() => checkNeed(bad), /Graph realm/);
  // The face and the camera do not move cloth, so changing them needs no new rehearsal.
  const calm = base(); calm.cast[0].mood = [[0, 'sad']]; calm.camera[0].fov = 50;
  assert.equal(nameOf(needsOf({params: {seconds: 2}, graph: {layers: [calm]}})[1]), nameOf(drape));
});

test('a play is read line by line, with speakers and notices', () => {
  const lines = script(play_, split);
  assert.deepEqual(lines.slice(1, 4).map(l => [l.speaker, l.text, l.label]), [['Ibu', 'Beli telur di warung!', null], ['Ibu', 'Setengah kilo.', 'MISI BARU | Beli Telur | Kesabaran +1'], [null, 'Ia tiba di gerbang kota.', null]]);
  assert.equal(script('Narator: Hari itu cerah.', split)[0].speaker, null);
  assert.equal(script('Pukul 10: warung buka.', split)[0].speaker, null);
});

test('a story becomes scenes in the town, with people where they belong', () => {
  const {scenes} = storyboard(play_, {style: 'kabut'}), found = scenes.map(s => ({...layerOf(s.scene), made: s.made, caption: s.caption}));
  assert.ok(scenes.length >= 12 && scenes.length <= 32);
  for (const s of scenes) assert.doesNotThrow(() => validateScene(s.scene));
  const by = name => found.filter(l => l.made.speaker === name);
  assert.ok(by('Ibu').every(l => l.place === 'home' && l.cast.some(c => c.who === 'mother')));
  assert.ok(by('Penjaga').every(l => l.place === 'gate' && l.cast[0].who === 'guard' && l.words?.length));
  assert.ok(by('Penjual').every(l => l.place === 'shop' && l.cast[0].who === 'seller'));
  assert.ok(by('Pengembara').every(l => l.cast[0].who === 'hero'));
  assert.ok(found.some(l => l.place === 'market')); assert.ok(found.some(l => l.cast[0].hold === 'eggs'));
  // Only the one who speaks moves their lips. The narrator is never seen speaking.
  assert.ok(found.filter(l => !l.made.speaker).every(l => !l.words));
  assert.equal(found.filter(l => l.made.label).length, 1);
  // "Ia" is the traveler, although the last one to speak was the mother.
  assert.equal(found.find(l => l.caption.startsWith('Ia tiba')).cast[0].who, 'hero');
});

test('every character, place, size and move of the studio can be staged', () => {
  for (const {id} of characters) assert.ok(Object.hasOwn(actors, castRealm([{base: id, name: 'A'}])[0].who), id);
  for (const {id} of studioPlaces) assert.ok(Object.hasOwn(places, placeIn(id)), id);
  assert.equal(new Set(castRealm(['man', 'man', 'boy'].map((b, i) => ({base: b, name: 'N' + i}))).map(a => a.who)).size, 3);
  let n = 0; for (const shot of ['wide', 'full', 'medium', 'close', 'eyes', 'low', 'high', 'dutch', 'ots', 'back', 'pov', 'track']) for (const place of ['forest', 'house', 'castle', 'town', 'shop']) for (const action of ['walk', 'run', 'talk', 'scold', 'sad', 'wave', 'sleep', 'point']) for (const two of [false, true]) for (const ratio of ['9:16', '16:9']) {
    const {scene} = compose('Halo semua, ini telur baru.', {style: 'kabut', shot, place, ratio, seconds: 3, index: 2, angle: n % 6, move: ['still', 'push', 'left', 'crash'][n % 4], seed: 100 + n % 13, actors: [{base: 'woman', name: 'Ibu', action, mood: 'happy'}, ...(two ? [{base: 'knight', name: 'Arya', action: 'idle', mood: 'calm'}] : [])], speaker: n % 2 ? 'Ibu' : null}); assert.ok(layerOf(scene)); n++;
  }
  assert.ok(n > 900);
});

test('one shot can change its size, feeling or style and keep its words', () => {
  const item = {...storyboard(play_, {style: 'kabut'}).scenes[2], revision: 'a'.repeat(64)}, next = recast(item, item.made, {shot: 'close'});
  assert.equal(next.made.speaker, 'Ibu'); assert.ok(layerOf(next.scene).words.length);
  assert.ok(!layerOf(recast(item, item.made, {style: 'kartun'}).scene));
});

test('the studio keeps, opens and lists the fields of realm clips', async () => {
  const root = await mkdtemp(join(tmpdir(), 'realm-project-')), {catalog} = await import('../workbench/catalog.mjs'), app = catalog(root, async () => null, () => {}, () => ({}));
  try {
    const made = await app.action({op: 'narrate', text: 'Penjaga: Berhenti! Siapa yang mengutusmu?\nPengembara: Ibu.', style: 'kabut', ratio: '9:16', look: 'ochre', cast: [], format: 'none'}), data = await app.action({op: 'clips', pid: made.id ?? made.pid});
    assert.ok(data.clips.length >= 3); assert.equal(data.style, 'kabut');
    const {scene} = await app.action({op: 'scene', pid: made.id ?? made.pid, ref: data.clips[0].ref}); assert.ok(layerOf(scene));
    assert.deepEqual((await app.action({op: 'castPreview', style: 'kabut', people: [{base: 'knight'}, {base: 'cat'}]})).pictures, ['/press/realm/guard.jpg', '/press/realm/farmer.jpg']);
  } finally { app.close?.(); await rm(root, {recursive: true, force: true}).catch(() => {}); }
});

test('hands follow the words, and a sentence keeps its gesture', () => {
  const {scenes} = storyboard('Ibu: Jangan jajan sembarangan!\nPenjaga: Berhenti!\nPenjaga: Silakan lewat.\nPengembara: Kenapa jalan ini sepi?', {style: 'kabut'}), hand = text => { const c = layerOf(scenes.find(s => s.caption.includes(text)).scene).cast[0]; return [...(c.left ?? []), ...(c.right ?? [])].map(m => m[1]); };
  assert.ok(scenes.every(s => ['cut', 'mist', 'light', 'halo', 'blend', 'focus', 'black', 'fade'].includes(s.via || 'cut')), 'joins suit a film');
  const both = storyboard('Penjaga: Berhenti!\nPengembara: Baik.\nSampai pagi, keduanya masih berdiri di gerbang.', {style: 'kabut'}).scenes.find(s => /keduanya/.test(s.caption)); assert.equal(layerOf(both.scene).cast.length, 2);
  assert.ok(hand('Jangan').includes('scold')); assert.ok(hand('Berhenti').includes('stop')); assert.ok(hand('Silakan').includes('usher')); assert.ok(hand('Kenapa').includes('aside'));
});

test('the lantern of someone walking never hangs before their face', () => {
  const {scenes} = storyboard('Pengembara berjalan di hutan berkabut. Ia melihat jalan yang panjang. Ia terus berjalan sampai malam.', {style: 'kabut'}), close = scenes.map(s => layerOf(s.scene)).filter(l => l.cast[0].walk && l.cast[0].prop === 'lantern' && l.camera[0].of === 0);
  assert.ok(close.length); for (const l of close) assert.ok(l.camera[0].eye[0] > 0);
});

test('people are described by checked looks, and a shuffle always gives a valid one', () => {
  for (let i = 0; i < 1500; i++) { const look = shuffle(i, {sex: i % 2 ? 'm' : 'f', age: (i % 10) / 10, role: i % 3 ? 'lead' : 'side', veil: i % 22 === 0, theme: i % 2 ? 'neon' : 'kota'}); assert.ok(look.wear.length >= 3); if (i % 3) assert.equal(look.figure, 'lead'); if (i % 22 === 0) assert.ok(!look.hair && !look.wear.some(w => ['tee', 'shorts', 'pleats', 'dress'].includes(w.item)), 'covered'); }
  assert.deepEqual(shuffle(42, {sex: 'f'}), shuffle(42, {sex: 'f'})); assert.notDeepEqual(shuffle(42, {sex: 'f'}), shuffle(43, {sex: 'f'}));
  const good = shuffle(7, {sex: 'm'}), bad = [{sex: 'x'}, {hair: {cut: 'mohawk'}}, {skin: 'red'}, {wear: []}, {wear: [{item: 'armor'}]}, {face: {eyes: 9}}, {code: 'alert(1)'}, {wear: [...good.wear, {item: 'tee'}]}];
  for (const change of bad) assert.throws(() => checkLook({...good, ...change}), /Look:/, JSON.stringify(change).slice(0, 60));
  const plain = resolve(checkLook({...good, figure: 'plain', heft: undefined, wear: good.wear})), lead = resolve(good); assert.ok(lead.build.thigh > plain.build.thigh && lead.build.head < plain.build.head, 'leads have longer legs and a smaller head');
  assert.equal(guess('Ani'), 'girl'); assert.equal(guess('Budi'), 'boy'); assert.equal(guess('Pak Joko'), 'farmer'); assert.equal(guess('Bu Ratna'), 'woman');
});

test('places are described by checked settings, and stories pick them', () => {
  for (const kind of Object.keys(kinds)) for (const time of ['pagi', 'siang', 'sore', 'malam']) assert.equal(settingFor({place: 'plain', time, weather: 'rain', scenery: {kind, seed: 5}, theme: 'kota'}).kind, kind);
  for (const bad of [{kind: 'moonbase'}, {kind: 'street', seed: -1}, {kind: 'street', signs: ['<b>x</b>']}, {kind: 'street', script: 1}, {kind: 'street', wall: 'red'}]) assert.throws(() => checkSetting(bad), /Setting:/);
  const {scenes} = storyboard('Sore itu Budi berlari ke stasiun.\nAni: Besok pagi ketemu di pantai?\nBudi: Boleh.\nMalam itu mereka minum kopi di kafe.', {style: 'kini'}), at = scenes.map(s => ({...layerOf(s.scene), caption: s.caption, made: s.made}));
  assert.equal(at[0].place.kind, 'station'); assert.equal(at[0].place.hour, 'dusk'); const talk = at.filter(s => /Besok|Boleh/.test(s.caption)); assert.ok(talk.length); for (const s of talk) assert.deepEqual([s.place.kind, s.place.hour], ['station', 'dusk'], 'talk does not move anyone'); assert.deepEqual([at.at(-2).place.kind, at.at(-2).place.hour], ['cafe', 'night']);
  const looks = new Map(); for (const s of at) for (const a of s.made.actors) { if (looks.has(a.name)) assert.deepEqual(a.look, looks.get(a.name), 'one person, one look'); looks.set(a.name, a.look); } assert.equal(looks.get('Ani').sex, 'f'); assert.notEqual(outfitOf(looks.get('Ani')), outfitOf(looks.get('Budi')), 'nobody matches');
  assert.ok(at.every(s => s.cast.every(c => c.person && !c.who)));
  // Names the narrator mentions are played by people of their own, together when both are meant.
  const told = storyboard('Budi berlari di taman. Rina mengejarnya. Mereka tertawa.', {style: 'kini'}).scenes, find = words => told.find(s => s.caption.includes(words)).made.actors.map(a => a.name + a.look.sex); assert.deepEqual([find('berlari'), find('mengejarnya'), find('tertawa').sort()], [['Budim'], ['Rinaf'], ['Budim', 'Rinaf']]);
});

test('one person changes clothes in every clip, and one street everywhere it is seen', async () => {
  const root = await mkdtemp(join(tmpdir(), 'realm-dress-')), {catalog} = await import('../workbench/catalog.mjs'), app = catalog(root, async () => null, () => {}, () => ({}));
  try {
    const made = await app.action({op: 'narrate', text: 'Sore itu Budi berlari ke stasiun.\nAni: Kamu telat lagi?\nBudi: Iya.', style: 'kini', ratio: '9:16', look: 'twilight', cast: [], format: 'none'}), pid = made.id ?? made.pid, clips = async () => (await app.action({op: 'clips', pid})), before = await clips(), looks = (data, who) => data.clips.flatMap(c => c.made.actors.filter(a => a.name === who).map(a => JSON.stringify(a.look)));
    const ani = looks(before, 'Ani')[0]; await app.action({op: 'dress', pid, rev: before.rev, name: 'Budi', outfit: 'kulit', seed: 3}); let now = await clips(); assert.equal(new Set(looks(now, 'Budi')).size, 1); assert.notEqual(looks(now, 'Budi')[0], looks(before, 'Budi')[0]); assert.equal(looks(now, 'Ani')[0], ani, 'others keep theirs'); assert.match(looks(now, 'Budi')[0], /leather/);
    await app.action({op: 'dress', pid, rev: now.rev, name: 'Budi', cut: 'curls', dye: '#7a2f3a'}); now = await clips(); assert.deepEqual([JSON.parse(looks(now, 'Budi')[0]).hair.cut, JSON.parse(looks(now, 'Budi')[0]).hair.color], ['curls', '#7a2f3a']);
    await app.action({op: 'redecorate', pid, rev: now.rev, index: 0, seed: 777, mood: 'pastel'}); now = await clips(); assert.ok(now.clips.every(c => c.made.scenery.seed === 777 && c.made.scenery.mood === 'pastel')); await assert.rejects(() => app.action({op: 'dress', pid, rev: now.rev, name: 'Budi', cut: 'mohawk'}));
  } finally { app.close?.(); await rm(root, {recursive: true, force: true}).catch(() => {}); }
});

test('lips open on vowels, close on m and rest in silence', () => {
  const {face, active} = lips([[0, 1, 1.6, 'mama']]);
  assert.deepEqual(face(.2), {}); assert.equal(active(.2), 0); assert.equal(active(1.3), 1);
  let open = 0, shut = 0; for (let t = 1; t < 1.7; t += .01) { const f = face(t); open = Math.max(open, f['mouth-open'] ?? 0); shut = Math.max(shut, f['mouth-compression'] ?? 0); }
  assert.ok(open > .4 && shut > .25);
});

test('the workshop sews once, answers from its folder and walks without sliding', {timeout: 240000}, async () => {
  const folder = await mkdtemp(join(tmpdir(), 'realm-test-'));
  try {
    const shop = workshop(folder), digest = b => createHash('sha256').update(b).digest('hex'), body = await shop.get({kind: 'body', who: 'woman'}), again = await shop.get({kind: 'body', who: 'woman'});
    assert.equal(digest(body), digest(again)); assert.equal((await readdir(folder)).length, 1);
    const head = JSON.parse(body.toString('utf8', 4, 4 + body.readUInt32LE(0))); assert.deepEqual(['head', 'hands', 'tunic', 'scarf'].filter(n => !head.pieces.some(p => p.name === n)), []);
    const need = {kind: 'drape', who: 'woman', place: 'market', seconds: 1, act: {at: [0, 0, 0], walk: {from: -5, pace: 'stroll'}}, words: []}, drape = await shop.get(need), film = JSON.parse(drape.toString('utf8', 4, 4 + drape.readUInt32LE(0)));
    assert.equal(film.skirt.frames, 31); assert.ok(film.skirt.from.flat().every(Number.isFinite));
    // Feet: the planted one stays where it landed.
    const THREE = await import('three'), {rig} = await import('../src/realm/body.js'), bones = head.bones.map(() => new THREE.Bone()); head.bones.forEach((b, i) => b.parent >= 0 && bones[b.parent].add(bones[i]));
    const R = rig(bones, head), acting = actor(R, local(grounds.market, [0, 0, 0]), play({...need, seconds: 4}, lanes.market)); let slip = 0, last = null;
    for (let t = 0; t < 3; t += 1 / 30) { const pose = acting.pose(t); R.solve(pose); for (const L of ['L', 'R']) { const f = pose.feet[L]; if (f.load && Math.abs(f.pitch) < .01) { const at = R.at[R.id['foot.' + L]].clone(); if (last?.L === L) slip = Math.max(slip, at.distanceTo(last.at)); last = {L, at}; } } }
    assert.ok(slip < .004, 'slip ' + slip);
    await assert.rejects(shop.get({kind: 'drape', who: 'woman', place: 'nowhere', seconds: 1, act: {at: [0, 0, 0]}, words: []}));
  } finally { await rm(folder, {recursive: true, force: true}); }
});

test('the packed bodies are the recorded CC0 data', async () => {
  const bytes = await readFile(new URL('../src/realm/bodies.bin', import.meta.url)), notice = await readFile(new URL('../notices/makehuman/SOURCE.md', import.meta.url), 'utf8');
  assert.ok(bytes.length < 2 << 20); assert.ok(notice.includes(createHash('sha256').update(bytes).digest('hex')));
  assert.ok(gestures.length > 8 && Object.keys(moods).length > 10);
});
