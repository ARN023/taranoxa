// How finely people are drawn, what keeps them alive between the lines of a script, and whose
// shadow falls where. Nothing here needs a screen: these are the numbers behind the pictures.
import assert from 'node:assert/strict';
import test from 'node:test';
import {Bone} from 'three';
import {actor, lips, play} from '../src/realm/acts.js';
import {rig} from '../src/realm/body.js';
import {nearby} from '../src/realm/closet.js';
import {LOWEST, SPAN, faceMap} from '../src/realm/facemap.js';
import {checkFinish, checkShades, finishOf, knobs, levelNames, levels, refine, shadesOf} from '../src/realm/finish.js';
import {blinks, glance, lid} from '../src/realm/life.js';
import {drape, headOf} from '../src/realm/rehearse.js';
import {sew} from '../src/realm/sew.js';
import {checkRealm} from '../src/realm/spec.js';
import {compose} from '../workbench/narration.mjs';
import {recast} from '../workbench/timeline.mjs';

const layerOf = scene => scene.graph.layers.find(l => l.space === 'realm');
const base = () => ({space: 'realm', place: 'home', cast: [{who: 'mother', at: [0, .5, 0]}, {who: 'seller', at: [1, .5, 0]}], camera: [{t: 0, of: 0, eye: [0, 0, 2], look: [0, 0, 0], fov: 30}]});

test('a finish is a level and a few numbers, and nothing else', () => {
  assert.deepEqual(levelNames, ['low', 'medium', 'high', 'ultra', 'cinematic']); for (const level of levelNames) checkFinish({level}); for (const [k, [lo, hi]] of Object.entries(knobs)) { checkFinish({[k]: lo}); checkFinish({[k]: hi}); assert.throws(() => checkFinish({[k]: hi + .1}), /finish/); assert.throws(() => checkFinish({[k]: '1'}), /finish/); }
  for (const bad of [null, [], {level: 'best'}, {aa: true}, {shadow: 8192}, {glow: 1}, {toString: 1}, {exposure: NaN}]) assert.throws(() => checkFinish(bad), /finish/);
  checkRealm({...base(), finish: {level: 'ultra', outline: .5, aa: 'fine', shadow: 'low'}, shades: {cast: false}}, 4); assert.throws(() => checkRealm({...base(), finish: {level: 'best'}}, 4), /finish/); assert.throws(() => checkRealm({...base(), shades: {cast: 0}}, 4), /shades/);
});

test('levels cost more one after the other, and drafts stay cheap', () => {
  const cost = levelNames.map(level => finishOf({finish: {level}}, 720, 1280)); for (let i = 1; i < cost.length; i++) { assert.ok(cost[i].scale > cost[i - 1].scale || i === 0, levelNames[i]); assert.ok(cost[i].taps >= cost[i - 1].taps && cost[i].shadow >= cost[i - 1].shadow && cost[i].lines > cost[i - 1].lines); }
  // Without a finish everything is as it always was, so older films do not change.
  const {scale, samples, shadow, soft, rays, taps, glow} = finishOf({}, 1080, 1920); assert.deepEqual({scale, samples, shadow, soft, rays, taps, glow}, {scale: 1.2, samples: 4, shadow: 4096, soft: 3.1, rays: [28, 18], taps: 64, glow: 3}); assert.equal(finishOf({}, 720, 1280).scale, 1.35);
  for (const level of levelNames) { const draft = finishOf({draft: true, finish: {level, scale: 2, shadow: 'high'}}, 405, 720); assert.ok(draft.scale <= 1 && draft.shadow <= 2048 && draft.taps <= levels.medium.taps); }
  // Choices about the look are the same in a draft. The picture never outgrows a small graphics card.
  assert.equal(finishOf({draft: true, finish: {outline: .4}}, 405, 720).outline, .4); const huge = finishOf({finish: {level: 'cinematic', scale: 2}}, 2160, 3840); assert.ok(2160 * 3840 * huge.scale ** 2 <= 2160 * 3840 * 1.001);
});

test('a film has one finish, and a scene may differ', () => {
  const scene = {graph: {layers: [{...base(), finish: {rim: .2}}, {space: '2d', nodes: []}]}}, out = refine(scene, {level: 'low', rim: 1.5}); assert.deepEqual(out.graph.layers[0].finish, {level: 'low', rim: .2}); assert.deepEqual(scene.graph.layers[0].finish, {rim: .2}); assert.equal(out.graph.layers[1], scene.graph.layers[1]);
  const flat = {graph: {layers: [{space: '2d', nodes: []}]}}; assert.equal(refine(flat, {level: 'low'}), flat); assert.equal(refine(scene, null), scene);
});

test('whose shadow falls where is a choice of the story', () => {
  const all = {cast: true, receive: true, contact: true, ao: true}; assert.deepEqual(shadesOf({}, {}), all);
  // Someone without a shadow leaves no mark on the ground, but still stands in the shade of others.
  assert.deepEqual(shadesOf({}, {shadow: false}), {...all, cast: false, contact: false}); assert.deepEqual(shadesOf({}, {shades: {cast: false}}), {...all, cast: false, contact: false}); assert.deepEqual(shadesOf({}, {shades: {cast: false, contact: true}}), {...all, cast: false});
  assert.deepEqual(shadesOf({shades: {cast: false}}, {shades: {cast: true}}), all, 'one person keeps theirs'); assert.equal(shadesOf({shades: {receive: false}}, {}).receive, false); assert.throws(() => checkShades({glow: true}, 'shades'));
  const draw = more => compose('Lho, bayanganku hilang?!', {style: 'imut', seconds: 3, silent: false, shot: 'wide', actors: [{base: 'girl', name: 'Mika', action: 'talk', mood: 'shocked'}, {base: 'boy', name: 'Haru', action: 'idle', mood: 'calm'}], ...more});
  const {scene, made} = draw({shades: {all: {ao: false}, people: {Mika: {cast: false}}}}), layer = layerOf(scene); assert.deepEqual(layer.shades, {ao: false}); assert.deepEqual(layer.cast.map(a => a.shades?.cast), [false, undefined]);
  // Another shot of the same scene keeps it, and taking it back leaves nothing behind.
  const again = recast({scene, revision: 'a'.repeat(64)}, made, {shot: 'medium'}); assert.equal(layerOf(again.scene).cast[0].shades.cast, false); assert.ok(!('shades' in draw({}).made)); assert.equal(layerOf(draw({}).scene).cast[0].shades, undefined);
});

test('the shade of a face is planned, even and calm', () => {
  const {data, size} = faceMap(), at = (x, y) => { const i = Math.min(size - 1, Math.max(0, Math.round((x / SPAN[0] + .5) * size - .5))), j = Math.min(size - 1, Math.max(0, Math.round((y - LOWEST) / SPAN[1] * size - .5))); return data.subarray((j * size + i) * 4, (j * size + i) * 4 + 4); };
  assert.ok(data.every(Number.isFinite)); assert.ok(data.every((v, i) => i % 4 || v >= 0 && v <= 1));
  // The lamp goes round to one side: that cheek stays lit long after the other has turned dark.
  assert.ok(at(.055, -.03)[0] > at(-.055, -.03)[0] + .15, 'one cheek first'); assert.ok(at(0, .04)[0] > .3, 'the forehead is lit from the front');
  // No speckles: neighbours are close to each other nearly everywhere.
  let jump = 0, all = 0; for (let j = 8; j < size - 8; j++) for (let i = 9; i < size - 8; i++) { all++; if (Math.abs(data[(j * size + i) * 4] - data[(j * size + i - 1) * 4]) > .16) jump++; } assert.ok(jump / all < .03, 'edges ' + jump / all);
  for (const [x, y] of [[0, 0], [.06, .02], [-.05, -.06]]) { const [, a, b, c] = at(x, y); assert.ok(Math.abs(Math.hypot(a, b, c) - 1) < .02); }
});

test('eyes blink unevenly, dart a little and never against the script', () => {
  for (const seed of [0, 1, 2, 7]) {
    const list = blinks({seed, seconds: 20}), gaps = list.slice(1).map((t, i) => t - list[i]).filter(g => g > .4); assert.deepEqual(list, blinks({seed, seconds: 20})); assert.ok(list.length >= 4 && list.length <= 16, 'count ' + list.length); assert.ok(gaps.every(g => g > .7 && g < 6)); assert.ok(Math.max(...gaps) - Math.min(...gaps) > .4, 'uneven');
    let last = glance(0, seed); for (let i = 1; i < 1200; i++) { const now = glance(i / 60, seed); assert.ok(Math.abs(now[0]) < .08 && Math.abs(now[1]) < .05); assert.deepEqual(now, glance(i / 60, seed)); last = now; } assert.ok(last);
  }
  // Shut at the moment of the blink, open before and after, faster down than up.
  const one = t => lid([1], t, [[-3, 'calm']]); assert.equal(one(.85), 0); assert.ok(one(1.01) > .97); assert.equal(one(1.4), 0); assert.ok(one(.965) < one(1.035)); assert.ok(lid([1], 1.2, [[-3, 'sleepy']]) > one(1.2), 'tired lids are slow');
  const look = [[-3, 0, 0], [5, .5, 0]]; assert.deepEqual(glance(5.1, 3, look).map(v => v + 0), [0, 0], 'a look the scene asks for is not disturbed');
});

test('lips glide from sound to sound and still close where they must', () => {
  const {face, active} = lips([[0, 0, .5, 'bayangan'], [0, .55, .95, 'mama'], [0, 1.4, 1.8, 'iya']], true), open = t => face(t)['mouth-open'] ?? 0; assert.ok(open(.10) > .25, 'a'); const low = Math.min(...Array.from({length: 30}, (_, i) => open(.70 + i / 200))); assert.ok(low < .16, 'm closes ' + low); assert.deepEqual(face(1.2), {}, 'at rest between words'); assert.equal(active(1.2), 0); assert.ok((face(1.5)['mouth-retraction'] ?? 0) > .15, 'i is wide');
  let last = open(0); for (let i = 1; i < 600; i++) { const now = open(i / 300); assert.ok(Math.abs(now - last) < .06, 'no jumps'); assert.ok(now <= .7); last = now; }
  // The other styles keep the lips they had.
  assert.notDeepEqual(lips([[0, 0, .5, 'bayangan']]).face(.2), lips([[0, 0, .5, 'bayangan']], true).face(.2));
});

test('the nearest point is found in a grid just as by looking at all of them', () => {
  let n = 9; const r = () => (n = n * 48271 % 2147483647) / 2147483647, A = Float32Array.from({length: 1500}, () => r() * .3 - .15), find = nearby(A, .04); for (let i = 0; i < 200; i++) { const p = [0, 1, 2].map(() => r() * .3 - .15); let best = 9, k = -1; for (let j = 0; j < A.length; j += 3) { const l = (A[j] - p[0]) ** 2 + (A[j + 1] - p[1]) ** 2 + (A[j + 2] - p[2]) ** 2; if (l < best) { best = l; k = j; } } const [got, far] = find(...p); if (best < .04 ** 2) { assert.equal(got, k); assert.equal(far, best); } else assert.equal(got, -1); }
});

test('hair swings, comes back and stays out of the head, and feet stay where they are put', {timeout: 240000}, () => {
  const person = {sex: 'f', figure: 'cute', hair: {cut: 'pony', color: '#3a231a'}, wear: [{item: 'tee'}, {item: 'jeans'}, {item: 'sneakers'}]}, body = sew({kind: 'body', person}), meta = headOf(body); assert.ok(meta.hair.length >= 4, 'tufts that can move'); assert.ok(meta.hair.some(c => c.tail)); assert.ok(meta.hair.every(c => c.at.length === 4 && c.at.flat().every(Number.isFinite)));
  const need = {kind: 'drape', person, place: 'outdoors', seconds: 3, act: {at: [0, 0, 0], walk: {from: -2.4, to: 0, t: -1, pace: 'stroll'}}, words: []}, one = drape(need, body), head = headOf(one), start = 4 + one.readUInt32LE(0), from = Math.ceil(start / 4) * 4 + head.hair.at, frames = Array.from({length: head.hair.frames}, (_, f) => new Int16Array(one.buffer.slice(one.byteOffset + from + f * head.hair.size * 2, one.byteOffset + from + (f + 1) * head.hair.size * 2)));
  assert.equal(head.hair.size, meta.hair.length * 9); assert.ok(one.equals(drape(need, body)), 'the same every time');
  // Metres from one frame to the next, and how far a tip ever goes from where it hangs at the end.
  let step = 0, wide = 0; const last = frames.at(-1); frames.forEach((a, f) => a.forEach((v, i) => { if (f) step = Math.max(step, Math.abs(v - frames[f - 1][i]) / head.reach); wide = Math.max(wide, Math.abs(v - last[i]) / head.reach); })); assert.ok(step < .035, 'no jumps ' + step); assert.ok(wide > .004, 'it moves ' + wide); assert.ok(wide < .20, 'and stays with the head ' + wide);
  const bones = meta.bones.map(() => new Bone()); meta.bones.forEach((b, i) => b.parent >= 0 && bones[b.parent].add(bones[i])); const R = rig(bones, meta), act = actor(R, () => 0, play({...need, act: {at: [0, 0, 0], seed: 2, walk: {from: -3, t: -1.5, pace: 'stroll'}}}, () => 0));
  // The point a foot rests on, the heel or the ball, must not move while the foot carries weight.
  let slide = 0, held = 0; const was = {}; for (let f = 0; f < 90; f++) { const p = act.pose(f / 30); R.solve(p); for (const L of ['L', 'R']) { const {at, pitch, load} = p.feet[L], z = pitch > 0 ? .118 : -.052, on = load && Math.abs(pitch) > 1e-6 ? at.z + Math.cos(pitch) * z - Math.sin(pitch) * -R.ankle * -1 : at.z + z, kind = pitch > 0 ? 'ball' : 'heel'; if (load && was[L]?.kind === kind && was[L].load) { held++; slide = Math.max(slide, Math.abs(on - was[L].on)); } was[L] = {on, kind, load}; assert.ok(R.at[R.id['foot.' + L]].distanceTo(at) < .004, 'the leg reaches its foot'); } } assert.ok(held > 40, 'frames on the ground ' + held); assert.ok(slide < .0035, 'slides ' + slide);
});
