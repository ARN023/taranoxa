import assert from 'node:assert/strict';
import {checkLook, resolve} from '../src/realm/look.js';
import {checkSetting, kinds} from '../src/realm/setting.js';
import {guess, lookFor, outfitOf, settingFor, shuffle} from '../workbench/wardrobe.mjs';
import {createHash} from 'node:crypto';
import {mkdtemp, readFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {actor, lips, play} from '../src/realm/acts.js';
import {grounds, lanes, local} from '../src/realm/grounds.js';
import {actors, checkNeed, checkRealm, gestures, moods, nameOf, needsOf, places} from '../src/realm/spec.js';
import {used, workshop} from '../src/realm/workshop.js';
import {validateScene} from '../src/scene/spec.js';
import {characters, places as studioPlaces} from '../workbench/cast.mjs';
import {compose, split, storyboard} from '../workbench/narration.mjs';
import {castRealm, placeIn, script} from '../workbench/realm.mjs';
import {recast} from '../workbench/timeline.mjs';
import {Vector3} from 'three';
import {beatNames, performer} from '../src/realm/feel.js';
import {mould, moulds, veil} from '../src/realm/mould.js';
import {reach} from '../src/realm/doll.js';
import {outline, surface} from '../src/realm/drape.js';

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

test('Ara follows prop ownership across a lost item, a reveal, a hand-off and a release', async () => {
  const {planAra} = await import('../workbench/ara-director.mjs');
  const s={name:'Surya',ara:'surya'}, n={name:'Naya',ara:'naya'};
  const shots = ['Surya kehilangan dompet.', 'Surya mengangkat dompet di tangan kanan.',
    'Surya memegang uang di tangan kiri.', 'Berapa?', 'Surya memberikan uang kepada Naya.',
    'Naya menghitung uangnya.', 'Naya menyimpan uang.', 'Besoknya mereka kembali.']
    .map((text,i)=>({text,actors:i===3?[n,s]:[s,n],speaker:i===3?'Naya':null}));
  const plans=planAra(shots).map(s=>s.araPlan);
  assert.equal(plans[0].props[0].length,0);
  assert.deepEqual([plans[1].frame,plans[1].hand],['detail','right']);
  assert.deepEqual(plans[2].props[0].map(g=>[g.item,g.hand]),[['wallet','right'],['money','left']]);
  assert.equal(plans[3].props[1].length,2);
  assert.equal(plans[4].props[0].length,2);
  assert.equal(plans[5].props[1][0].use,'inspect');
  assert.equal(plans[5].props[0].length,1);
  assert.equal(plans[6].props[1].length,0);
  assert.deepEqual(plans[7].props,[[],[]]);
});

test('Ara aims at the named hand on the spoken cue and preserves manual framing', () => {
  const text='Surya mengangkat dompetnya.';
  const timed={seconds:3.4,turns:[{start:0,count:3,speaker:null}],words:text.split(' ').map((text,i)=>({text,from:.2+i,to:.65+i}))};
  const [clip]=storyboard(text,{style:'ara',speech:timed}).scenes;
  const layer=layerOf(clip.scene);
  assert.equal(layer.cast[0].grips[0].item,'wallet');
  assert.equal(layer.camera.at(-1).hand,'right');
  assert.ok(layer.camera.at(-1).t>1 && layer.camera.at(-1).t<3);
  const override=compose(clip.caption,{...clip.made,shot:'eyes'});
  assert.equal(layerOf(override.scene).camera[0].hand,undefined);
  assert.equal(layerOf(override.scene).cast[0].grips[0].item,'wallet');
  const invalid=structuredClone(layer);
  invalid.cast[0].grips[0].item='../other.glb';
  assert.throws(()=>checkRealm(invalid),/grip/);
  const duplicated=structuredClone(layer);
  duplicated.cast[0].grips.push(duplicated.cast[0].grips[0]);
  assert.throws(()=>checkRealm(duplicated),/grip/);
  const missing=structuredClone(layer);missing.camera.at(-1).hand='left';
  assert.throws(()=>checkRealm(missing),/camera hand/);
  for(const {scene} of storyboard(text,{style:'kini'}).scenes) {
    const ordinary=layerOf(scene);
    assert(!ordinary?.cast.some(a=>a.grips));
    assert(!ordinary?.camera.some(c=>c.hand));
  }
});

test('Ara tests whole finger segments against custom objects and thin sheets', async () => {
  const {Group,Mesh,PlaneGeometry,BoxGeometry} = await import('three');
  const {gripBounds, overlaps}=await import('../src/realm/ara-contact.js');
  const prop=new Group(), sheet=new Mesh(new PlaneGeometry(.12,.08));
  prop.add(sheet);
  const a=new Vector3(0,0,-.1),b=new Vector3(0,0,.1);
  assert.equal(overlaps(a,b,.006,gripBounds(prop)),true);
  prop.position.x=.11;
  assert.equal(overlaps(a,b,.006,gripBounds(prop)),false);
  const box=new Mesh(new BoxGeometry(.02,.02,.02));box.position.x=-.11;
  prop.add(box);
  assert.ok(overlaps(a,b,.006,gripBounds(prop)));
});

test('Ara speech closes the lips, rounds vowels and rests between speakers', async () => {
  const {araSpeech} = await import('../src/realm/ara-speech.js');
  for (const letter of ['m', 'b', 'p']) {
    const sample = araSpeech([[0, .1, .22, 'a'], [0, .22, .28, letter], [0, .28, .42, 'u']]);
    assert.ok(sample(.15).face['mouth-open'] > .40);
    assert.equal(sample(.236).face['mouth-open'], 0);
    assert.ok(sample(.236).face['mouth-compression'] > .5);
    assert.ok(sample(.34).face['mouth-pursing'] > .7);
    assert.equal(sample(.65).active, 0);
    assert.ok(sample(.15, .08).face['mouth-open'] < sample(.15).face['mouth-open']);
    assert.deepEqual(sample(.15), sample(.15));
  }
  const word = araSpeech([[0, 0, .5, 'Bisa?']]);
  assert.ok(word(.116).face['mouth-retraction'] > .2);
  assert.equal(araSpeech([])(.1).active, 0);
});

test('Ara retains a hand-local grip across changes of pose, rotation and seek', async () => {
  const {Bone, Group, Quaternion} = await import('three');
  const {AraMotion} = await import('../src/realm/ara-motion.js');
  const {peci, araMaterial} = await import('../src/realm/ara-props.js');
  const {poseArm, reachArm, attachToHand} = await import('../src/realm/ara-hands.js');
  const bytes = await readFile(new URL('../src/realm/surya.glb', import.meta.url));
  const {nodes} = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  const bones = nodes.map(n => {
    const bone = new Bone();
    bone.name = n.name;
    if (n.translation) bone.position.fromArray(n.translation);
    if (n.rotation) bone.quaternion.fromArray(n.rotation);
    return bone;
  });
  nodes.forEach((n, i) => n.children?.forEach(k => bones[i].add(bones[k])));
  const root = new Group(), prop = new Group(), holder = new Group();
  root.add(bones.find(b => b.name === 'Hips'));
  holder.rotation.y = .6;
  holder.add(prop);
  const head = root.getObjectByName('Head'), cap = peci(head);
  assert.equal(cap.parent, head);
  assert.equal(araMaterial('wood','#abcdef'), araMaterial('wood','#abcdef'));
  assert.ok(cap.children.every(o => o.material.map.generateMipmaps && o.castShadow));
  const motion = new AraMotion(root), offset = [.03, .088, .011];
  function seek(t) {
    motion.restore();
    root.rotation.y = t;
    motion.apply(t, 0, {tilt: .08, yaw: .05, gesture: .61});
    const hand = poseArm(root, 'Left', {upper: [.31,-.83,.58], lower: [-.49,.38,1.02],
      palm: [-.48,-.03,-1], along: [-.88,.42,.64], grip: 'pinch'});
    attachToHand(prop, hand, offset, new Quaternion());
    const p = hand.worldToLocal(prop.getWorldPosition(new Vector3()));
    assert.ok(p.distanceTo(new Vector3(...offset)) < 1e-6);
    const tip = digit => hand.worldToLocal(hand.getObjectByName('LeftHand'+digit+'4').getWorldPosition(new Vector3()));
    assert.ok(tip('Index').x < offset[0] && tip('Thumb').x > offset[0]);
    const target = head.localToWorld(new Vector3(-.126,-.085,.083));
    const wrist = reachArm(root,'Right',target,[-.54,-.92,.79], {palm:[1,0,0], along:[0,.89,-.46], grip:'phone'});
    assert.ok(wrist.getWorldPosition(new Vector3()).distanceTo(target) < 1e-5);
    return [prop.matrixWorld.toArray(), ...bones.map(b => b.quaternion.toArray())];
  }
  const first = seek(.32);
  seek(2.1);
  assert.deepEqual(seek(.32), first);
});

test('Ara uses a single offline rig for portraits and moving full shots', async () => {
  const lead = {base: 'man', name: 'Raka', action: 'walk'};
  const make = (actors, shot, ratio) => compose('Raka di kota.', {actors, ratio, style: 'ara', index: 1, place: 'city', silent: true, shot}).scene;
  const body = {kind: 'body', who: 'raka'};
  for (const ratio of ['9:16', '1:1', '16:9']) for (const action of ['idle', 'walk', 'run']) {
    const scene = make([{...lead, action}], action === 'idle' ? 'close' : 'full', ratio), layer = layerOf(scene);
    assert.equal(layer.cast[0].who, 'raka');
    assert.equal(layer.camera[0].of, 0);
    assert.equal(Boolean(layer.cast[0].walk), action !== 'idle');
    assert.deepEqual(needsOf(scene), [body]);
  }
  const duo = make([lead, {base: 'woman', name: 'Ani', action: 'idle'}], 'full', '16:9');
  assert.ok(layerOf(duo).cast[1].person);
  assert.deepEqual(needsOf(duo).map(n => n.kind), ['body', 'body', 'drape']);
  assert.throws(() => checkNeed({...body, kind: 'drape', seconds: 1, place: 'photo', act: {at: [0, 0, 0]}}));
  const bytes = await workshop(tmpdir()).get(checkNeed(body));
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  assert.deepEqual(gltf.animations.map(c => c.name).sort(), ['Idle', 'Run', 'Walk']);
  assert.ok([...gltf.buffers, ...gltf.images].every(item => !item.uri));
});

test('Ara offers named, reusable offline actors with consistent wardrobe and location choices', async () => {
  const {roster} = await import('../src/realm/roster.js');
  const {finishOf} = await import('../src/realm/finish.js');
  const ids = new Set();
  for (const model of roster) {
    assert.ok(!ids.has(model.id));
    ids.add(model.id);
    const plan = storyboard(model.name + ' berjalan.', {style: 'ara'});
    for (const {scene} of plan.scenes) {
      const layer = layerOf(scene);
      assert.equal(layer.cast[0].who, model.id);
      assert.equal(layer.place.kind, model.kind);
      assert.deepEqual(needsOf(scene), [{kind: 'body', who: model.id}]);
      assert.equal(finishOf(layer).aa, 'fine');
      assert.equal(finishOf({...layer, draft: true}).aa, 'fast');
      assert.equal(finishOf({...layer, finish: {aa: 'off'}}).samples, 0);
    }
    const bytes = await workshop(tmpdir()).get(checkNeed({kind: 'body', who: model.id}));
    const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    assert.deepEqual(gltf.animations.map(a => a.name).sort(), ['Idle', 'Run', 'Walk']);
    assert.ok([...gltf.buffers, ...gltf.images].every(item => !item.uri));
    for (const joint of ['LeftEye', 'LeftFoot', 'RightFoot']) assert.ok(gltf.nodes.some(n => n.name === joint));
    assert.equal(gltf.meshes[0].extras.targetNames.length, 20);
    if (model.id === 'jati') assert.ok(gltf.materials.some(m => m.name === 'Fleece'));
    if (model.id === 'dimas') assert.ok(gltf.textures.length && ['Outfit', 'Headphones'].every(name => gltf.materials.some(m => m.name === name)));
    assert.ok((await readFile(new URL('../workbench/press/realm/' + model.id + '.jpg', import.meta.url))).length > 1000);
  }
  const duo = storyboard('Dimas dan Jati berjalan di taman pagi hari.', {style: 'ara'}).scenes[0].scene;
  assert.deepEqual(layerOf(duo).cast.map(a => a.who), ['dimas', 'jati']);
  assert.equal(layerOf(duo).place.kind, 'park');
  assert.equal(layerOf(duo).place.hour, 'morning');
  const actors = ['naya', 'bimo', 'surya'].map((ara, i) => ({base: 'man', name: 'A' + i, ara, action: 'idle'}));
  const trio = compose('Tiga orang.', {actors, style: 'ara', shot: 'full'}).scene;
  assert.deepEqual(layerOf(trio).cast.map(a => a.who), actors.map(a => a.ara));
  assert.throws(() => compose('A', {actors: [{...actors[0], ara: '../missing'}], style: 'ara'}));
  assert.throws(() => checkNeed({kind: 'body', who: '../naya'}));
});

test('a play is read line by line, with speakers and notices', () => {
  const lines = script(play_, split);
  assert.deepEqual(lines.slice(1, 4).map(l => [l.speaker, l.text, l.label]), [['Ibu', 'Beli telur di warung!', null], ['Ibu', 'Setengah kilo.', 'MISI BARU | Beli Telur | Kesabaran +1'], [null, 'Ia tiba di gerbang kota.', null]]);
  assert.equal(script('Narator: Hari itu cerah.', split)[0].speaker, null);
  assert.equal(script('Pukul 10: warung buka.', split)[0].speaker, null);
});

test('a story becomes scenes in the misty country, with people where they belong', () => {
  const {scenes} = storyboard(play_, {style: 'kabut'}), found = scenes.map(s => ({...layerOf(s.scene), made: s.made, caption: s.caption}));
  assert.ok(scenes.length >= 12 && scenes.length <= 32);
  for (const s of scenes) assert.doesNotThrow(() => validateScene(s.scene));
  const by = name => found.filter(l => l.made.speaker === name), at = l => l.place.kind;
  assert.ok(by('Penjaga').every(l => at(l) === 'gate' && l.cast.some(c => c.person.wear.some(w => w.item === 'cuirass')))); assert.ok(by('Penjual').every(l => at(l) === 'stall')); assert.equal(at(by('Ibu').at(-1)), 'hut'); assert.ok(found.some(l => at(l) === 'bazaar')); assert.ok(found.some(l => l.cast.some(c => c.prop === 'spear')));
  // One look for each person, from the first scene to the last. No two of them share it.
  const looks = new Map(); for (const l of found) l.made.actors.forEach((a, i) => { const own = JSON.stringify(l.cast[i].person); if (looks.has(a.name)) assert.equal(own, looks.get(a.name), a.name); looks.set(a.name, own); }); assert.equal(looks.size, 5); assert.equal(new Set(looks.values()).size, 5);
  // Only the one who speaks moves their lips. The narrator is never seen speaking.
  assert.ok(found.filter(l => !l.made.speaker).every(l => !l.words)); for (const l of found) for (const w of l.words ?? []) assert.equal(l.made.actors[w[0]].name, l.made.speaker);
  assert.equal(found.filter(l => l.made.label).length, 1);
  // "Ia" is the traveler, although the last one to speak was the mother. "Ibu." answers a question, so she is not at the gate.
  assert.equal(found.find(l => l.caption.startsWith('Ia tiba')).made.actors[0].name, 'Pengembara'); assert.ok(!found.filter(l => at(l) === 'gate').some(l => l.made.actors.some(a => a.name === 'Ibu')));
});

test('scenes of the first films of the misty country are drawn as they were', () => {
  // These numbers were taken before described people came to this country. A saved scene has no
  // described place, and that is what keeps it on the old way.
  const print = value => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 10), acts = ['talk', 'walk', 'run', 'scold', 'sad', 'wave', 'point', 'think'], all = []; let n = 0;
  for (const shot of ['wide', 'full', 'medium', 'close', 'eyes', 'low', 'high', 'dutch', 'ots', 'back', 'pov', 'track', 'insert']) for (const place of ['forest', 'house', 'village', 'town', 'castle', 'shop', 'city']) { n++; const {scene} = compose(n % 4 ? 'Halo semua, ini telur baru.' : 'Berhenti! Siapa namamu?', {style: 'kabut', classic: true, shot, place, ratio: ['9:16', '1:1', '16:9'][n % 3], seconds: 3 + n % 3, index: 1 + n % 5, angle: n % 6, move: ['still', 'push', 'left', 'crash'][n % 4], seed: 100 + n % 13, time: ['siang', 'malam'][n % 2], inset: 5, frames: 70, said: null, speaker: n % 2 ? 'Ibu' : null, silent: n % 7 === 0, actors: [{base: 'woman', name: 'Ibu', action: acts[n % 8], mood: ['happy', 'sad', 'angry', 'calm'][n % 4]}, ...(n % 3 === 0 ? [{base: 'knight', name: 'Penjaga', action: 'idle', mood: 'calm'}] : [])]}); all.push(print(scene.graph.layers)); }
  assert.equal(all.length, 91); assert.equal(createHash('sha256').update(all.join()).digest('hex').slice(0, 24), '528cd0a23cabf684b2269c36');
  const old = {ratio: '9:16', look: 'ochre', index: 1, seconds: 3, seed: 104, style: 'kabut', actors: [{base: 'knight', name: 'Penjaga', action: 'talk', mood: 'calm'}], place: 'castle', time: 'siang', weather: 'clear', shot: 'medium', move: 'still', angle: 1, topic: null, inset: 5, frames: 70, speaker: 'Penjaga'}, {scene} = compose('Berhenti!', {...old, classic: true}), item = {scene, revision: 'a'.repeat(64)};
  const same = recast(item, old, {shot: 'close'}), moved = recast(item, old, {style: 'kini'}); assert.equal(layerOf(same.scene).place, 'gate'); assert.equal(layerOf(same.scene).cast[0].who, 'guard'); assert.equal(layerOf(recast({scene: same.scene, revision: 'b'.repeat(64)}, same.made, {angle: 2}).scene).place, 'gate', 'and it stays that way'); assert.ok(layerOf(moved.scene).cast[0].person);
});

test('every character, place, size and move of the studio can be staged', () => {
  for (const {id} of characters) assert.ok(Object.hasOwn(actors, castRealm([{base: id, name: 'A'}])[0].who), id);
  for (const {id} of studioPlaces) assert.ok(Object.hasOwn(places, placeIn(id)), id);
  assert.equal(new Set(castRealm(['man', 'man', 'boy'].map((b, i) => ({base: b, name: 'N' + i}))).map(a => a.who)).size, 3);
  let n = 0; for (const shot of ['wide', 'full', 'two', 'medium', 'close', 'eyes', 'low', 'high', 'dutch', 'ots', 'back', 'pov', 'track']) for (const place of ['forest', 'house', 'castle', 'town', 'shop']) for (const action of ['walk', 'run', 'talk', 'scold', 'sad', 'wave', 'sleep', 'point']) for (const two of [false, true]) for (const ratio of ['9:16', '16:9']) {
    const {scene} = compose('Halo semua, ini telur baru.', {style: 'kabut', classic: n % 3 === 0, shot, place, ratio, seconds: 3, index: 2, angle: n % 6, move: ['still', 'push', 'left', 'crash'][n % 4], seed: 100 + n % 13, actors: [{base: 'woman', name: 'Ibu', action, mood: 'happy'}, ...(two ? [{base: 'knight', name: 'Arya', action: 'idle', mood: 'calm'}] : [])], speaker: n % 2 ? 'Ibu' : null}); assert.ok(layerOf(scene)); n++;
  }
  assert.ok(n > 900);
});

test('one shot can change its size, feeling or style and keep its words', () => {
  const item = {...storyboard(play_, {style: 'kabut'}).scenes[2], revision: 'a'.repeat(64)}, next = recast(item, item.made, {shot: 'close'});
  assert.equal(next.made.speaker, 'Ibu'); assert.equal(next.made.shot, 'close'); assert.ok(layerOf(next.scene).words.length);
  assert.ok(!layerOf(recast(item, item.made, {style: 'kartun'}).scene));
});

test('the studio keeps, opens and lists the fields of realm clips', async () => {
  const root = await mkdtemp(join(tmpdir(), 'realm-project-')), {catalog} = await import('../workbench/catalog.mjs'), app = catalog(root, async () => null, () => {}, () => ({}));
  try {
    const made = await app.action({op: 'narrate', text: 'Penjaga: Berhenti! Siapa yang mengutusmu?\nPengembara: Ibu.', style: 'kabut', ratio: '9:16', look: 'ochre', cast: [], format: 'none'}), data = await app.action({op: 'clips', pid: made.id ?? made.pid});
    assert.ok(data.clips.length >= 3); assert.equal(data.style, 'kabut');
    const {scene} = await app.action({op: 'scene', pid: made.id ?? made.pid, ref: data.clips[0].ref}); assert.ok(layerOf(scene));
    assert.deepEqual((await app.action({op: 'castPreview', style: 'kabut', people: [{base: 'knight'}, {base: 'cat'}]})).pictures, ['/press/realm/kabut-police.jpg', '/press/realm/kabut-teengirl.jpg']);
  } finally { app.close?.(); await rm(root, {recursive: true, force: true}).catch(() => {}); }
});

test('hands follow the words, and a sentence keeps its gesture', () => {
  const {scenes} = storyboard('Ibu: Jangan jajan sembarangan!\nPenjaga: Berhenti!\nPenjaga: Silakan lewat.\nPengembara: Kenapa jalan ini sepi?', {style: 'kabut'}), hand = text => { const c = layerOf(scenes.find(s => s.caption.includes(text)).scene).cast[0]; return [...(c.left ?? []), ...(c.right ?? [])].map(m => m[1]); };
  assert.ok(scenes.every(s => ['cut', 'mist', 'light', 'halo', 'blend', 'focus', 'black', 'fade'].includes(s.via || 'cut')), 'joins suit a film');
  const both = storyboard('Penjaga: Berhenti!\nPengembara: Baik.\nSampai pagi, keduanya masih berdiri di gerbang.', {style: 'kabut'}).scenes.find(s => /keduanya/.test(s.caption)); assert.equal(layerOf(both.scene).cast.length, 2);
  assert.ok(hand('Berhenti').includes('stop'), 'with the hand that holds no spear'); assert.ok(hand('Silakan').includes('usher')); assert.ok(['aside', 'chin'].some(g => hand('Kenapa').includes(g)));
});

test('the lantern of someone walking never hangs before their face', () => {
  const {scenes} = storyboard('Pengembara berjalan di hutan berkabut. Ia melihat jalan yang panjang. Ia terus berjalan sampai malam.', {style: 'kabut'}), close = scenes.map(s => layerOf(s.scene)).filter(l => l.cast[0].walk && l.cast[0].prop === 'lantern' && Math.cos(l.cast[0].at[2]) > 0);
  // The right hand holds it, so the camera stays on the left side of whoever comes towards it.
  assert.ok(close.length); for (const l of close) assert.ok(l.camera[0].eye[0] >= l.cast[0].at[0]);
});

test('people are described by checked looks, and a shuffle always gives a valid one', () => {
  for (let i = 0; i < 1500; i++) { const look = shuffle(i, {sex: i % 2 ? 'm' : 'f', age: (i % 10) / 10, role: i % 3 ? 'lead' : 'side', veil: i % 22 === 0, theme: i % 2 ? 'neon' : 'kota'}); assert.ok(look.wear.length >= 3); if (i % 3) assert.equal(look.figure, 'lead'); if (i % 22 === 0) assert.ok(!look.hair && !look.wear.some(w => ['tee', 'shorts', 'pleats', 'dress'].includes(w.item)), 'covered'); }
  assert.deepEqual(shuffle(42, {sex: 'f'}), shuffle(42, {sex: 'f'})); assert.notDeepEqual(shuffle(42, {sex: 'f'}), shuffle(43, {sex: 'f'}));
  const good = shuffle(7, {sex: 'm'}), bad = [{sex: 'x'}, {hair: {cut: 'mohawk'}}, {skin: 'red'}, {wear: []}, {wear: [{item: 'armor'}]}, {face: {eyes: 9}}, {code: 'alert(1)'}, {wear: [...good.wear, {item: 'tee'}]}];
  for (const change of bad) assert.throws(() => checkLook({...good, ...change}), /Look:/, JSON.stringify(change).slice(0, 60));
  const plain = resolve(checkLook({...good, figure: 'plain', heft: undefined, wear: good.wear})), lead = resolve(good); assert.ok(lead.build.thigh > plain.build.thigh && lead.build.head < plain.build.head, 'leads have longer legs and a smaller head');
  assert.equal(guess('Ani'), 'girl'); assert.equal(guess('Budi'), 'boy'); assert.equal(guess('Pak Joko'), 'farmer'); assert.equal(guess('Bu Ratna'), 'woman');
});

test('switching styles keeps the two markets and their casts separate', () => {
  const initial = storyboard('Dimas berjalan di pasar malam.', {style: 'ara'}).scenes[0];
  const edit = (clip, change) => recast({...clip, revision: 'a'.repeat(64)}, clip.made, change);
  const crowded = edit(initial, {scenery: {...initial.made.scenery, crowd: 'busy'}});
  for (const [style, kind] of [['kabut', 'bazaar'], ['kini', 'alley'], ['imut', 'arcade'], ['kartun', null]]) {
    const away = edit(crowded, {style}), layer = layerOf(away.scene);
    assert.equal(layer?.place.kind ?? null, kind);
    assert.equal(layer?.place.crowd, undefined);
    assert.ok(!layer?.cast.some(a => a.who === 'dimas'));
    const back = edit(edit(away, {shot: 'close'}), {style: 'ara'});
    assert.equal(layerOf(back.scene).cast[0].who, 'dimas');
    assert.equal(layerOf(back.scene).place.kind, 'pasar');
    assert.equal(layerOf(back.scene).place.crowd, 'busy');
  }
  const moved = edit(edit(crowded, {style: 'kini'}), {scenery: {kind: 'park', seed: 8}});
  assert.equal(layerOf(edit(moved, {style: 'ara'}).scene).place.kind, 'park');
  const legacy = compose('Dimas berjalan.', {...initial.made, scenery: {kind: 'bazaar', seed: 7}});
  assert.equal(layerOf(legacy.scene).place.kind, 'pasar');
});

test('district names and crowd density survive narration and manual staging', async () => {
  const {readScenery} = await import('../workbench/wardrobe.mjs');
  for (const [place, kind] of [
    ['pemakaman', 'makam'], ['pasar malam', 'pasar'], ['tepi sungai', 'quay'], ['halte bus', 'halte'],
    ['lapangan basket', 'court'], ['depo peti kemas', 'depot'], ['pelataran rusun', 'plaza'],
  ]) {
    const {scenes} = storyboard('Dimas berjalan di ' + place + '.', {style: 'ara'});
    assert.equal(layerOf(scenes[0].scene).place.kind, kind);
    for (const crowd of ['off','light','busy']) {
      const scenery = readScenery({kind, crowd, seed: 19});
      const {scene} = compose('Dimas berjalan.', {style:'ara', scenery, actors:[{name:'Dimas',base:'man',ara:'dimas',action:'walk'}]});
      const layer = layerOf(scene);
      assert.equal(layer.place.crowd, crowd);
      assert.deepEqual(needsOf(scene), [{kind:'body',who:'dimas'}]);
    }
  }
  for (const crowd of ['full', 1, [], '__proto__']) assert.throws(() => readScenery({crowd}), /crowd/);
});

test('background people share two instanced draws and seek deterministically', async () => {
  const {Group} = await import('three');
  const {populate, pedestrians} = await import('../src/realm/passers.js');
  const s = {kind:'pasar',seed:7,hour:'night'}, K = {G:new Group()};
  assert.equal(populate(K,{...s,crowd:'off'},0,true), undefined);
  assert.equal(populate(K,{kind:'room',crowd:'busy'},0,true), undefined);
  assert.equal(K.G.children.length, 0);
  assert.equal(pedestrians(s, 0, false).length, 0);
  const light = pedestrians({...s,crowd:'light'},0,true);
  const busy = pedestrians({...s,crowd:'busy'},0,true);
  assert.equal(light.length, 4);
  assert.ok(busy.length > 20);
  assert.notDeepEqual(busy, pedestrians({...s,crowd:'busy',seed:8},0,true));
  const tick = populate(K,{...s,crowd:'busy'},0,true);
  assert.equal(K.G.children.length, 2);
  for (const o of K.G.children) {
    assert.equal(o.isInstancedMesh, true);
    assert.equal(o.castShadow, false);
    assert.equal(o.count, busy.length);
  }
  const [body, shadows] = K.G.children;
  function seek(t) {
    tick(t);
    assert.deepEqual(body.instanceMatrix.array, shadows.instanceMatrix.array);
    return [...body.instanceMatrix.array,...body.geometry.attributes.gait.array];
  }
  const initial = seek(.33);
  assert.notDeepEqual(seek(55.1), initial);
  assert.deepEqual(seek(.33), initial);
});

test('citizens vary independently across locations without loading any other actors', async () => {
  const {pedestrians, populate} = await import('../src/realm/passers.js');
  const {Group} = await import('three');
  const busy = kind => ({kind, hour:'dusk', seed:7, crowd:'busy'});
  const market = pedestrians(busy('pasar'), 0, true);
  const unique = key => new Set(market.map(p => p[key]));
  assert.equal(market.length, 34);
  assert.equal(unique('shirt').size, 16);
  assert.equal(unique('cut').size, 8);
  assert.equal(unique('face').size, 8);
  assert.equal(unique('hair').size, 7);
  assert.equal(new Set(market.map(p => [p.cut,p.shirt,p.pants,p.hair,p.face].join('/'))).size, market.length);
  assert.ok(market.filter(p => p.task === 'sell').every(p => !p.travel && Math.abs(p.x) > 3.8));
  assert.ok(market.filter(p => p.task === 'shop').every(p => !p.travel && Math.abs(p.x) < 2.6));
  const jobs = new Set(['halte','pasar','quay'].flatMap(kind =>
    pedestrians(busy(kind), 0, true).map(p => p.task)));
  for (const task of ['shop','sell','walk','run','phone','call','coffee','carry','chat','wait']) assert.ok(jobs.has(task), task);

  const group = new Group(), tick = populate({G:group}, busy('pasar'), 0, true);
  const geometry = group.children[0].geometry;
  assert.ok(geometry.index.count / 3 < 2100, 'bounded triangles per pedestrian');
  const attributes = ['coat','skinTone','denim','profile','style','gait'];
  for (const key of attributes) assert.equal(geometry.attributes[key].count,market.length);
  const shopper = market.findIndex(p => p.task === 'shop');
  const pose = t => {
    tick(t);
    return geometry.attributes.gait.getZ(shopper);
  };
  assert.notEqual(pose(0),pose(1.2));
  assert.equal(pose(.17),pose(.17));
  assert.ok([...group.children[0].instanceMatrix.array].every(Number.isFinite));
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

test('the gentle town dresses everyone as an animated person', () => {
  for (let seed = 1; seed < 160; seed++) for (const sex of ['m', 'f']) {
    const look = shuffle(seed, {sex, theme: 'imut', age: seed % 3 ? .05 : .8, veil: sex === 'f' && seed % 7 === 0}); assert.equal(look.figure, 'cute'); assert.deepEqual(look, shuffle(seed, {sex, theme: 'imut', age: seed % 3 ? .05 : .8, veil: sex === 'f' && seed % 7 === 0}));
  }
  const real = shuffle(12, {sex: 'm', age: .6, role: 'side'}), small = lookFor({base: 'boy', name: 'Budi', look: real}, 'imut'); assert.equal(small.figure, 'cute'); assert.deepEqual([small.wear, small.skin, small.hair], [real.wear, real.skin, real.hair]); assert.notEqual(lookFor({base: 'boy', name: 'Budi', look: small}, 'kota').figure, 'cute');
  assert.deepEqual([settingFor({place: 'plain', time: 'siang', theme: 'imut', scenery: {kind: 'sakura'}}).weather, settingFor({place: 'plain', time: 'siang', theme: 'imut', scenery: {kind: 'tatami'}}).weather, settingFor({place: 'plain', time: 'siang', weather: 'rain', theme: 'imut', scenery: {kind: 'sakura'}}).weather], ['petals', 'clear', 'rain']);
});

test('animated people have a chin, long legs and a head that fits the body', {timeout: 240000}, async () => {
  const at = (x, y, z) => { const l = Math.hypot(x, y, z), d = {x: x / l, y: y / l, z: z / l}, r = reach(d); return [d.x * r, d.y * r, d.z * r]; };
  // Seen from the front: widest beside the eyes, much narrower at the mouth, and a small chin set forward.
  let low = 0, high = 0, side = 0; for (let i = -90; i <= 90; i++) for (const front of [0, .5, 1]) { const a = i * Math.PI / 180, p = at(Math.cos(a) * (1 - front), Math.sin(a), Math.cos(a) * front + 1e-9); low = Math.min(low, p[1]); high = Math.max(high, p[1]); side = Math.max(side, p[0]); } assert.ok(side * 2 / (high - low) > .74 && side * 2 / (high - low) < .84, 'width to height ' + side * 2 / (high - low));
  assert.ok(at(1, 0, 0)[0] > at(1, -.75, 0)[0] * 1.15 && at(1, -.75, 0)[0] > at(1, -2, 0)[0] * 1.5); assert.ok(at(0, -2, 1)[2] > -at(0, -2, -1)[2] * 1.15);
  const THREE = await import('three'), {sew} = await import('../src/realm/sew.js'), {rig} = await import('../src/realm/body.js');
  for (const [sex, legs, top] of [['f', 'pleats', 'hoodie'], ['m', 'jeans', 'tee']]) {
    const block = sew({kind: 'body', person: {sex, figure: 'cute', hair: {cut: 'bob', color: '#3a231a'}, wear: [{item: top}, {item: legs}, {item: 'sneakers'}]}}), size = block.readUInt32LE(0), head = JSON.parse(block.toString('utf8', 4, 4 + size)), from = Math.ceil((4 + size) / 4) * 4, bones = head.bones.map(() => new THREE.Bone()), R = rig(bones, head), P = n => R.P1[R.id[n]];
    const hip = P('upperleg01.L').y, high = .233 * R.headSize, tall = P('head').y - hip + R.tall + (1.546 + .113 - head.common[R.id.head].head[1]) * R.headSize, heads = tall / high, shoulders = P('upperarm01.L').x - P('upperarm01.R').x;
    assert.ok(heads > 5.2 && heads < 6.3, sex + ' heads ' + heads); assert.ok(R.tall / tall > .48, 'legs'); assert.ok(shoulders > .197 * R.headSize * .85 && shoulders < .197 * R.headSize * 1.5, 'shoulders ' + shoulders);
    const part = n => { const p = head.pieces.find(q => q.name === n), rest = new Int16Array(block.buffer.slice(block.byteOffset + from + p.attributes.rest[0], block.byteOffset + from + p.attributes.rest[0] + p.attributes.rest[1] * 2)), index = new Uint32Array(block.buffer.slice(block.byteOffset + from + p.index[0], block.byteOffset + from + p.index[0] + p.index[1] * 4)); return {rest, index}; };
    // A hand is open at the wrist and nowhere else: no missing nails.
    const {index} = part('hands'), edges = new Map(), next = new Map(); for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) { const a = index[i + k], b = index[i + (k + 1) % 3]; if (edges.delete(b + '_' + a)) continue; edges.set(a + '_' + b, [a, b]); } for (const [a, b] of edges.values()) next.set(a, b); let loops = 0; const seen = new Set(); for (const a of next.keys()) { if (seen.has(a)) continue; loops++; let q = a; while (q !== undefined && !seen.has(q)) { seen.add(q); q = next.get(q); } } assert.equal(loops, 2, 'openings in the hands');
    assert.ok(!head.pieces.some(p => p.name === 'ears'), 'a bob covers the ears'); assert.equal(head.pieces.some(p => p.name === 'neckband'), top === 'tee');
    // Trousers belong to the legs, not to the wrists beside them.
    const legsOf = part('trousers'); assert.ok(legsOf.index.every(i => Math.abs(legsOf.rest[i * 3]) < .34 * head.near), 'stray cloth');
  }
});

test('cloth keeps clear of a raised knee, and pleats are pressed into it', () => {
  const r = .1, leg = {a: {x: 0, y: 1, z: 0}, b: {x: 0, y: .6, z: .4}, r}, mid = outline([{...leg, lean: 1}], 0, 1, .8); assert.ok(Math.abs(mid - (.2 + r * Math.SQRT2)) < 1e-6); assert.ok(outline([leg], 0, 1, .8) < mid); assert.ok(outline([{...leg, lean: 1}], 0, 1, .605) <= .4 + r + 1e-6); assert.ok(Math.abs(outline([{...leg, lean: 1}], 1, 0, .8) - r) < 1e-6);
  const nu = 72, nv = 12, cone = new Float32Array(nu * nv * 3); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) cone.set([Math.sin(i / nu * 2 * Math.PI) * (.14 + .01 * j), 1 - .04 * j, Math.cos(i / nu * 2 * Math.PI) * (.14 + .01 * j)], (j * nu + i) * 3);
  const flat = surface(nu, nv, true, [1.4, .5], 4, 2), folded = surface(nu, nv, true, [1.4, .5], 4, 2, {pleats: 24}), depth = s => { s.fill(cone); const p = s.geometry.attributes.position, row = 289, last = p.count - row, far = []; for (let i = 0; i < row; i++) far.push(Math.hypot(p.getX(last + i), p.getZ(last + i))); return Math.max(...far) - Math.min(...far); };
  assert.ok(depth(flat) < .002); assert.ok(depth(folded) > .012); assert.ok(folded.geometry.attributes.normal.array.every(Number.isFinite));
});

test('moulded hair is whole for every haircut, with and without a hat', () => {
  for (const cut of Object.keys(moulds)) for (const hat of [null, 'beanie']) {
    const {locks, ties, chains} = mould({cut, color: '#3a231a', seed: 4}, {shift: new Vector3(), bone: 3, hat}), {position, normal, skinIndex, skinWeight} = locks.attributes;
    assert.ok(position.count > 200 && position.array.every(Number.isFinite) && normal.array.every(Number.isFinite), cut); assert.ok(locks.index.array.every(i => i < position.count), cut); assert.ok(skinIndex.array.every(v => v <= chains.length * 3), 'every point hangs on the head or on a tuft'); let off = 0; for (let i = 0; i < position.count; i++) off = Math.max(off, Math.abs(skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i) - 1)); assert.ok(off < 1e-4, cut); assert.ok(chains.length <= 80 && (cut === 'buzz' || hat || chains.length > 2), cut + ' ' + chains.length);
    assert.equal(ties.length, {twin: 2, pony: 1, bun: 1}[cut] ?? 0);
    // A head of hair is taller than the skull and never spreads into a mushroom at the sides.
    if (!hat && !ties.length && cut !== 'buzz') { let wide = 0, top = 0; for (let i = 0; i < position.count; i++) { const y = position.getY(i); if (y > 1.50) wide = Math.max(wide, Math.abs(position.getX(i))); top = Math.max(top, y); } assert.ok(wide < .0900 * (moulds[cut].wild ? 1.42 : 1.30), cut + ' width ' + wide); assert.ok(top > 1.546 + .118 + .008, cut + ' top ' + top); }
  }
});

test('a headscarf leaves the painted face open and covers the rest of the head', () => {
  const g = veil({shift: new Vector3(), bone: 3}), {rest, position} = g.attributes; assert.ok(position.array.every(Number.isFinite)); let face = 0, crown = 0; for (let i = 0; i < rest.count; i++) { const [x, y, z] = [rest.getX(i), rest.getY(i), rest.getZ(i)]; if (z > .10 && Math.abs(x) < .055 && y > 1.47 && y < 1.585) face++; if (y > 1.62) crown++; } assert.equal(face, 0); assert.ok(crown > 100);
});

test('new code in any file that shapes a body or its movement makes new results', async () => {
  // Followed from the workers' own imports. The files left out only colour things.
  const walk = async (name, seen = new Set()) => { if (seen.has(name)) return seen; seen.add(name); for (const [, next] of (await readFile(new URL('../src/realm/' + name + '.js', import.meta.url), 'utf8')).matchAll(/from '\.\/([\w-]+)\.js'/g)) await walk(next, seen); return seen; };
  for (const [kind, start, free] of [['body', 'sew', ['skin', 'body']], ['drape', 'rehearse', ['skin', 'hair', 'style', 'mould', 'doll', 'setting', 'finish']]]) assert.deepEqual([...await walk(start)].filter(f => !used[kind].includes(f) && !free.includes(f)), [], kind);
});

test('feelings move the whole body, smoothly and always the same way', () => {
  const track = (f, {to}) => t => f(Math.min(to, t));
  for (const mood of Object.keys(moods)) {
    const play = () => performer({mood: [[-3, 'calm'], [.5, mood]], beats: beatNames.map((b, i) => [1 + i * .4, b])}, {track, to: 10, seed: 3}), a = play(), b = play(); let last = a.at(0);
    for (let t = 0; t < 10; t += 1 / 30) { const now = a.at(t); assert.deepEqual(now, b.at(t)); assert.ok(Object.values(now).every(v => Number.isFinite(v) && Math.abs(v) < 60), mood); assert.ok(Math.abs(now.y - last.y) < .08 && now.air >= 0, mood); last = now; }
  }
  // A beat of any length begins and ends at rest, and never jumps: a millisecond changes almost nothing.
  for (const name of beatNames) for (const length of [undefined, .7, 1.2, 3]) {
    const {at} = performer({beats: [[1, name, length, 1]]}, {track, to: 6}), rest = performer({}, {track, to: 6}).at(5), keys = ['lean', 'bend', 'tilt', 'shrug', 'twist', 'y', 'z', 'air'];
    for (let t = .9; t < 4.5; t += .001) { const now = at(t), next = at(t + .001); for (const k of keys) if (Math.abs(next[k] - now[k]) > .012) assert.fail([name, length, k, t.toFixed(3)].join(' ')); }
    assert.ok(keys.every(k => Math.abs(at(5)[k] - rest[k]) < .01), name);
  }
});

test('people arrive, react, share an umbrella and comfort each other', () => {
  const layers = (text, style = 'imut') => storyboard(text, {style, cast: [{base: 'girl', name: 'Mika'}, {base: 'boy', name: 'Haru'}]}).scenes.map(s => s.scene.graph.layers.find(l => l.space === 'realm'));
  assert.ok(layers('Mika tersenyum.').every(l => l.drawn === true)); assert.ok(layers('Mika tersenyum.', 'kini').every(l => l.drawn === undefined)); for (const drawn of [false, 1, 'yes']) assert.throws(() => checkRealm({...base(), drawn}), /Graph realm/); assert.doesNotThrow(() => checkRealm({...base(), drawn: true}));
  const [walk] = layers('Mika berjalan di jalan sakura.'); assert.ok(walk.cast[0].walk && walk.camera[0].aim === 0 && walk.camera[0].of === undefined, 'the camera stands while she walks');
  const calm = layers('Mika menangis di taman.\nHaru: Tenang, jangan sedih.').at(-1); assert.ok([...calm.cast[0].left ?? [], ...calm.cast[0].right ?? []].some(m => m[1] === 'reach')); assert.equal(calm.cast.length, 2);
  assert.ok(layers('Mika: Lho? Bayanganku mana?!').some(l => l.words && l.cast[0].mood.some(m => m[1] === 'shocked') && l.cast[0].emote));
  for (const l of layers('Hujan turun. Haru berjalan di jalan.')) if (l.cast[0].walk) assert.equal(l.cast[0].thing.item, 'umbrella');
  const named = layers('Mika tersenyum.\nMalam itu Haru berjalan pulang sendirian.', 'kini').at(-1); assert.equal(named.cast.length, 1); assert.equal(named.cast[0].person.sex, 'm');
});

test('things in hands, signs and shadow people are checked', () => {
  const ok = more => { const l = base(); Object.assign(l.cast[0], more); return checkRealm(l); };
  for (const more of [{thing: 'phone'}, {thing: {item: 'umbrella', color: '#e98a9a', hand: 'left'}}, {emote: [[0, 'wow', 1]]}, {dusk: [[0, 1]], thin: [[0, .01]], lie: [[0, 1], [1, 0]], shadow: false}]) assert.doesNotThrow(() => ok(more));
  for (const more of [{thing: 'sword'}, {thing: {item: 'cup', url: 'x'}}, {emote: [[0, 'boom']]}, {thin: [[0, 0]]}, {dusk: [[0, 2]]}, {shadow: 'no'}]) assert.throws(() => ok(more), /Graph realm/);
});

test('Ara anticipation, delayed torso, silent listener and stable seeking', async () => {
  const {acting}=await import('../src/realm/ara-acting.js');
  const {speechLevel}=await import('../src/realm/ara-speech.js');
  const subject={look:[[-1,0,0],[1,.51,.19]],seed:19,mood:[[-1,'curious']]};
  const sample=t=>acting(subject,t,[],null,{},0);
  assert(sample(1.06).glance>.16);
  assert.equal(sample(1.06).yaw,0);
  assert(sample(1.2).yaw>sample(1.2).follow);
  assert.equal(sample(1.6).gesture,0);
  const rest=sample(1.6);
  sample(.3);
  assert.deepEqual(sample(1.6),rest);
  assert(Math.abs(speechLevel({offset:15,samples:[.1,.9]},15.5/30)-.5)<1e-12);
  assert.equal(speechLevel({offset:15,samples:[.1,.9]},0),0);
});

test('Ara scooter, vendor and speech inputs accept only declared shapes', () => {
  const scene={space:'realm',place:{kind:'makam',hour:'night'},
    cast:[{who:'surya',at:[0,0,0],ride:{speed:0,signal:{at:1,duration:1,hand:'right'}}}],
    camera:[{t:0,eye:[0,1,3],look:[0,1,0],fov:35}]};
  checkRealm(scene);
  const a=scene.cast[0];
  a.ride.speed=4;
  assert.throws(()=>checkRealm(scene),/signal/);
  delete a.ride.signal;
  checkRealm(scene);
  a.walk={pace:'stroll',from:0};
  assert.throws(()=>checkRealm(scene),/rider/);
  scene.cast=[{who:'naya',at:[0,0,0],apron:true,loudness:{offset:2,samples:[0,.3,.9]}}];
  checkRealm(scene);
  scene.cast[0].loudness.samples.push(NaN);
  assert.throws(()=>checkRealm(scene),/speech level/);
});
