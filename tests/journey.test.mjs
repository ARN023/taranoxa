import assert from 'node:assert/strict';
import test from 'node:test';
import {aim, journeys, lettering, meet, roomy} from '../src/graph/journey.js';
import {sampleGraph} from '../src/graph/sample.js';
import {describeGraph, validateGraph} from '../src/graph/schema.js';
import {transitions} from '../src/scene/transition.js';
import {compose, storyboard} from '../workbench/narration.mjs';
import {joins} from '../workbench/shots.mjs';
import {stories} from '../workbench/stories.mjs';

const frame = {w: 405, h: 720}, rest = {zoom: 1, x: 0, y: 0, roll: 0, focus: 0};
const near = (a, b, slack, note) => { for (const key of Object.keys(b)) assert(Math.abs(a[key] - b[key]) <= slack, note + ' ' + key + ' ' + a[key]); };

test('most joins stand still, never repeat, and the camera travels only now and then', () => {
  const moving = new Set(['drift', 'glide', 'zoom', 'pull', 'whip', 'sweep', 'rise', 'descend', 'orbit', 'dive', 'emerge']);
  for (const story of stories.filter((_, i) => i % 3 === 0)) for (const style of ['sinema', 'kertas']) {
    const vias = storyboard(story.text, {...story, style}).scenes.map(s => s.via).filter(Boolean), at = vias.flatMap((v, i) => moving.has(v) ? [i] : []);
    assert(at.length <= Math.ceil(vias.length / 6), story.id + ' moves ' + at.length + ' of ' + vias.length);
    for (let i = 1; i < at.length; i++) assert(at[i] - at[i - 1] > 3, story.id + ' rests between moves');
    vias.forEach((v, i) => assert(!i || v !== vias[i - 1], story.id + ' repeats ' + v));
    if (vias.length > 8) assert(new Set(vias).size >= 5, story.id + ' varies: ' + [...new Set(vias)]);
  }
});
test('the town keeps its camera still and says its rule in the street', () => {
  const town = stories.filter(s => s.format === 'town');
  assert(town.length >= 6);
  for (const story of town) {
    const {scenes} = storyboard(story.text, story);
    assert.match(story.text, /^Di kota ini, /); assert.equal(scenes[0].made.place, 'town', story.id);
    assert(scenes.every(s => ['still', 'push', 'pull'].includes(s.made.move)), story.id); assert(scenes.filter(s => s.made.move === 'still').length > scenes.length / 2, story.id);
    // The whole line can be read back from its groups of words.
    for (const s of scenes) assert.equal(s.scene.graph.layers.flatMap(l => l.nodes).filter(n => n.type === 'text' && n.reveal !== undefined).map(n => n.text).join(' '), s.caption, story.id);
  }
});
test('a camera move leaves from rest, never jumps and comes to rest', () => {
  for (const [id, move] of Object.entries(journeys)) {
    near(move.out(0, frame), rest, 1e-9, id + ' out'); near(move.in(1, frame), rest, 1e-9, id + ' in');
    assert(move.mix(0) < 1e-9 && move.mix(1) > 1 - 1e-9, id);
    let [a, b] = [move.out(0, frame), move.in(0, frame)];
    for (let i = 1; i <= 26; i++) {
      const [c, d] = [move.out(i / 26, frame), move.in(i / 26, frame)];
      for (const [from, to] of [[a, c], [b, d]]) { assert(Math.abs(Math.log(to.zoom / from.zoom)) < .16, id + ' zoom ' + i); assert(Math.abs(to.x - from.x) < frame.w * .09 && Math.abs(to.y - from.y) < frame.h * .08, id + ' pan ' + i); assert(Math.abs(to.roll - from.roll) < .03, id); }
      [a, b] = [c, d];
    }
  }
});
test('both shots share one speed while the pictures change', () => {
  const step = 1e-4, rate = (f, key) => key === 'zoom' ? Math.log(f(.5 + step).zoom / f(.5 - step).zoom) : f(.5 + step)[key] - f(.5 - step)[key];
  for (const id of ['drift', 'glide', 'zoom', 'pull', 'whip', 'sweep', 'rise', 'descend']) for (const key of ['zoom', 'x', 'y']) assert(Math.abs(rate(u => journeys[id].out(u, frame), key) - rate(u => journeys[id].in(u, frame), key)) < 1e-6, id + ' ' + key);
});
test('the studio offers every transition once, and each fits its handles', () => {
  const ids = joins.map(j => j.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids.filter(id => !['cut', 'dissolve'].includes(id)).sort(), [...transitions].sort());
  for (const id of Object.keys(journeys)) assert(transitions.includes(id), id);
  for (const {id, frames, name} of joins) assert(name && frames <= 15 && (id === 'cut' ? frames === 0 : frames >= 5), id);
});
test('old lettering is nearly gone before new lettering is easy to read', () => {
  for (const via of ['whip', 'fade', 'dive']) { assert.deepEqual(lettering(via, 0), [1, 0]); assert.deepEqual(lettering(via, 1), [0, 1]); }
  for (let u = 0; u <= 1; u += .02) assert(Math.min(...lettering('whip', u)) < .06, String(u));
});
test('shots of the same subject are travelled between, other shots are not', () => {
  const shot = (place, base, size) => sampleGraph(compose('Tardi berjalan.', {style: 'sinema', look: 'jade', seconds: 2, index: 1, place, shot: size, actors: [{base, action: 'walk'}]}).scene, 20);
  const [wide, close] = [shot('moss', 'tardigrade', 'wide'), shot('moss', 'tardigrade', 'close')], bear = layers => layers.find(l => l.space === 'matte').nodes.find(n => n.type === 'bear');
  const [first, half, last] = [0, .5, 1].map(s => meet(wide, close, s));
  assert.equal(bear(first.before).size, bear(wide).size); for (const [met, still] of [[first.before, wide], [last.after, close]]) for (const key of ['yaw', 'pitch', 'walk', 'x', 'y']) assert(Math.abs(bear(met)[key] - bear(still)[key]) < 1e-9, key); assert(Math.abs(bear(last.after).size - bear(close).size) < 1e-9);
  assert((bear(half.before).size - bear(wide).size) * (bear(close).size - bear(half.before).size) >= 0);
  assert.equal(meet(wide, sampleGraph(compose('Galaksi.', {style: 'sinema', look: 'jade', seconds: 2, index: 1, place: 'space', shot: 'insert', topic: 'galaxy'}).scene, 20), .5), null);
});
test('a subject faces the same way until something else has been shown', () => {
  const {scenes} = storyboard('Tardi berjalan di lumut. Tardi melihat sekeliling. Tardi berhenti sebentar. Tardi berjalan lagi.', {style: 'sinema', look: 'jade', ratio: '9:16', cast: [{base: 'tardigrade', name: 'Tardi'}]});
  const sides = scenes.filter(s => s.made?.actors?.length).map(s => s.made.angle % 2);
  assert(sides.length > 2); assert.equal(new Set(sides).size, 1);
});
test('lettering is marked, stays put and needs a 2D layer', () => {
  const {scene} = compose('Tardi berjalan.', {style: 'sinema', look: 'jade', seconds: 2, index: 1, place: 'moss', shot: 'full', actors: [{base: 'tardigrade', action: 'walk'}]});
  assert(scene.graph.layers.at(-1).overlay); assert(roomy(scene)); assert(describeGraph(validateGraph(scene)).capabilities.includes('overlay'));
  const flat = compose('Budi berjalan.', {style: 'kertas', look: 'jade', seconds: 2, index: 1, place: 'park', shot: 'full', actors: [{base: 'boy', action: 'walk'}]}).scene;
  assert(flat.graph.layers.at(-1).overlay && !roomy(flat));
  const layers = sampleGraph(scene, 10), lens = {...rest, zoom: 2, x: 50}, moved = aim(layers.find(l => l.space === 'matte'), lens);
  assert.equal(moved.view.zoom, layers.find(l => l.space === 'matte').view.zoom * 2);
  const wrong = structuredClone(scene); wrong.graph.layers.find(l => l.space === 'matte').overlay = true; assert.throws(() => validateGraph(wrong));
  const loose = structuredClone(scene); loose.graph.layers.at(-1).overlay = 1; assert.throws(() => validateGraph(loose));
});
test('a painted film never lets go of the camera and closes in the dark', () => {
  for (const story of stories) for (const style of ['sinema', 'kertas']) {
    const {scenes} = storyboard(story.text, {...story, style});
    scenes.forEach((s, i) => { assert(s.dissolve + (i ? scenes[i - 1].dissolve : 0) <= (scenes[i - 1] ?? s).frames && s.dissolve <= s.frames, story.id + ' ' + i); });
    if (style === 'sinema') for (const s of scenes.filter(s => s.made?.topic === 'brand')) assert.equal(s.via, 'fade', story.id);
  }
  const drop = storyboard(stories.find(s => s.id === 'setetes-air').text, stories.find(s => s.id === 'setetes-air')).scenes;
  assert(drop.filter((s, i) => i && !s.via).length <= 2);
});
