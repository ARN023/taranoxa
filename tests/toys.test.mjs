import assert from 'node:assert/strict';
import test from 'node:test';
import {sampleGraph} from '../src/graph/sample.js';
import {validateGraph} from '../src/graph/schema.js';
import {compose, storyboard} from '../workbench/narration.mjs';
import {stories} from '../workbench/stories.mjs';

const scene = nodes => ({version: 1, kind: 'graph', params: {seconds: 2, tone: 'custom'}, graph: {version: 1, seed: 3, background: '#000000', layers: [{space: '3d', camera: {type: 'perspective', x: 0, y: 0, z: 5, tx: 0, ty: 0, tz: 0}, nodes}]}});
const panel = more => ({type: 'panel', w: 1, h: 1, art: [{type: 'circle', x: 64, y: 64, radius: 30, color: '#ff0000'}], ...more});
const every = (nodes, f) => nodes.forEach(n => { f(n); every([...n.children ?? [], ...n.art ?? []], f); });

test('drawings on surfaces take 2D nodes only and stay within their budget', () => {
  const [layer] = sampleGraph(validateGraph(scene([panel({pixels: 128, art: [{type: 'circle', x: ['*', 64, 'u'], y: 64, radius: 30, color: '#ff0000'}]})])), 59);
  assert.equal(layer.nodes[0].art[0].x, 64); assert.equal(layer.nodes[0].pixels, 128);
  assert.throws(() => validateGraph(scene([panel({art: [{type: 'sphere', radius: 1, color: '#ff0000'}]})]))); assert.throws(() => validateGraph(scene([panel({art: []})])));
  assert.throws(() => validateGraph(scene([panel({pixels: 4096})]))); assert.throws(() => validateGraph(scene([panel({repeat: 65})])));
  validateGraph(scene([{type: 'box', w: 1, h: 1, d: 1, round: .1, color: '#ff0000'}, {type: 'ambient', color: '#ffffff', ground: '#804020', intensity: 1}, {type: 'directional', color: '#ffffff', y: 4, intensity: 1, shadow: true, softness: 4}]));
  assert.throws(() => validateGraph(scene([{type: 'ambient', color: '#ffffff', ground: 'brown', intensity: 1}])));
});
test('furnished rooms fit the scene limits in every light, shape and event', () => {
  for (const place of ['school', 'house', 'kitchen']) for (const time of ['siang', 'malam']) for (const ratio of ['9:16', '16:9']) for (const event of [null, {kind: 'float', part: 'on'}]) {
    const {scene: s} = compose('Aku berdiri.', {style: 'kota', look: 'jade', seconds: 2, index: 1, ratio, place, time, shot: 'wide', event, actors: [{base: 'boy', action: 'wave'}, {base: 'girl', action: 'talk'}]});
    assert(JSON.stringify(s).length < 126000, place); let faces = 0; every(sampleGraph(s, 30).flatMap(l => l.nodes), n => { if (n.type === 'panel') faces++; }); assert(faces > 6, place + ' is drawn on');
  }
});
test('a story lifts the room, keeps it up and lets it fall once', () => {
  const story = stories.find(s => s.id === 'kota-gravitasi'), {scenes} = storyboard(story.text, story), parts = scenes.map(s => s.made.event?.part ?? '-');
  assert.equal(parts.filter(p => p === 'start').length, 1); assert.equal(parts.filter(p => p === 'end').length, 1);
  assert(parts.indexOf('start') < parts.indexOf('on') && parts.lastIndexOf('on') < parts.indexOf('end')); assert.equal(scenes[0].made.place, 'town'); assert.equal(scenes[parts.indexOf('start')].made.place, 'school');
  const loose = frame => { const list = []; every(sampleGraph(scenes[parts.indexOf('start')].scene, frame).find(l => l.space === '3d').nodes, n => list.push(n.y ?? 0)); return list; }, before = loose(0), after = loose(scenes[parts.indexOf('start')].inset + scenes[parts.indexOf('start')].frames);
  assert(after.filter((y, i) => y - before[i] > .4).length > 25, 'furniture rises');
  assert.throws(() => compose('Halo.', {style: 'kota', look: 'jade', seconds: 2, index: 1, place: 'school', event: {kind: 'boom', part: 'on'}}));
  // Restaging a shot keeps its event.
  assert.deepEqual(scenes[parts.indexOf('on')].made.event, {kind: 'float', part: 'on'});
});
