import assert from 'node:assert/strict';
import test from 'node:test';
import {plates} from '../src/graph/matte/spec.js';
import {sampleGraph} from '../src/graph/sample.js';
import {describeGraph, validateGraph} from '../src/graph/schema.js';
import {encodePack, decodePack} from '../src/scene/pack.js';
import {compose, inserts, storyboard} from '../workbench/narration.mjs';
import {hasPlate, isBear, painted} from '../workbench/plates.mjs';
import {change, editor} from '../workbench/editor.mjs';
import {shots} from '../workbench/shots.mjs';

const scene = (layers, more = {}) => ({version: 1, kind: 'graph', params: {seconds: 2, tone: 'custom'}, graph: {version: 1, seed: 3, background: '#000000', layers, ...more}});
const matte = (nodes, more = {}) => scene([{space: 'matte', nodes, ...more}]);

test('every plate is described, bounded and has a painting of its own', async () => {
  const {paintings} = await import('../src/graph/matte/paintings.js');
  assert.deepEqual(Object.keys(paintings).sort(), Object.keys(plates).sort());
  for (const [type, {about, fields, colors}] of Object.entries(plates)) {
    assert(about.length > 10); assert(Object.values(colors).every(c => /^#[0-9a-f]{6}$/.test(c)));
    for (const [key, {value, lo, hi}] of Object.entries(fields)) assert(value >= lo && value <= hi, type + ' ' + key);
    const [layer] = sampleGraph(validateGraph(matte([{type}])), 10);
    assert.equal(layer.space, 'matte'); assert.equal(layer.nodes[0].size, fields.size.value); assert.equal(layer.view.zoom, 1);
  }
});
test('plates take expressions and hold them inside their range', () => {
  const s = validateGraph(matte([{type: 'galaxy', spin: ['*', .5, 't'], opacity: {keys: [[0, 0], [1, 1]], ease: 'backOut'}}], {view: {zoom: ['+', 1, 'u']}, grade: {exposure: .8}})), last = sampleGraph(s, 59)[0];
  assert(last.nodes[0].spin > .9); assert.equal(last.view.zoom, 2); assert.equal(last.grade.exposure, .8);
  for (let i = 0; i < 60; i++) assert(sampleGraph(s, i)[0].nodes[0].opacity <= 1);
  assert(describeGraph(s).capabilities.includes('plate-galaxy'));
});
test('unknown plates, fields, kinds, colours and extra matte layers are refused', () => {
  for (const bad of [[{type: 'shader'}], [{type: 'galaxy', source: 'x'}], [{type: 'galaxy', kind: 'earth'}], [{type: 'planet', kind: 'death'}], [{type: 'galaxy', size: 9999}], [{type: 'galaxy', color: 'red'}], [{type: 'moon'}], [], Array(17).fill({type: 'dust'}), [{type: 'galaxy', spin: 'nope'}]])
    assert.throws(() => validateGraph(matte(bad)));
  assert.throws(() => validateGraph(scene([{space: 'matte', nodes: [{type: 'dust'}]}, {space: 'matte', nodes: [{type: 'dust'}]}])), /one matte/);
  const flat = {space: '2d', nodes: [{type: 'circle', radius: 9}]}, relief = {depth: 12, side: 1, key: '#ffffff', rim: '#88aaff', shadow: '#223355'};
  validateGraph(scene([{...flat, relief}]));
  for (const bad of [{...relief, depth: 0}, {...relief, side: 2}, {...relief, key: 'x'}, {...relief, gloss: 3}, {...relief, more: 1}]) assert.throws(() => validateGraph(scene([{...flat, relief: bad}])));
  assert.throws(() => validateGraph(scene([{...flat, relief, pixel: 4}])));
});
test('a painted scene packs, names what it needs and can be edited', async () => {
  const s = validateGraph(matte([{type: 'planet', kind: 'earth', size: 150}])), pack = await decodePack(await encodePack('earth', s, new Map()));
  assert.deepEqual(pack.scene, s); assert(pack.manifest.requires.includes('webgl2')); assert(pack.manifest.requires.includes('matte-v1'));
  const at = editor(s).findIndex(f => f.group === 'planet' && f.label === 'size'); assert(at >= 0);
  const next = change({scene: s, revision: 'a'.repeat(64)}, [[at, 210]]); assert.equal(next.graph.layers[0].nodes[0].size, 210);
  assert.throws(() => change({scene: s, revision: 'a'.repeat(64)}, [[at, 99999]]));
});
test('the cinematic style stages every painted place, shot and object on every ratio', () => {
  const objects = inserts.map(x => x.id).filter(hasPlate); assert(objects.length >= 11);
  for (const ratio of ['9:16', '1:1', '16:9']) {
    for (const place of painted) for (const {id: shot} of shots) for (const action of ['walk', 'ball', 'grow']) {
      const {scene: s} = compose('Tardi hidup.', {style: 'sinema', look: 'jade', ratio, place, shot, seconds: 2, index: 1, angle: shot.length % 6, actors: [{base: 'tardigrade', action}]});
      for (const f of [0, 31, 59]) sampleGraph(s, f); assert.equal(s.graph.layers[0].space, 'matte');
    }
    for (const topic of objects) for (const style of ['sinema', 'kosmik', 'kartun3d']) { const {scene: s} = compose('Lihat ini.', {style, look: 'polar', ratio, place: 'space', shot: 'insert', topic, seconds: 2, index: 1}); sampleGraph(s, 40); assert.equal(s.graph.layers[0].space, 'matte', style + topic); }
  }
  assert(isBear({base: 'tardigrade'}) && !isBear({base: 'boy'}));
});
test('names, years, labels and the series reach the screen, and stay within limits', () => {
  const words = o => compose(o.text, {style: 'sinema', look: 'jade', seconds: 3, index: 2, place: 'water', actors: [{base: 'tardigrade', action: 'walk'}], ...o}).scene.graph.layers.flatMap(l => l.nodes).filter(n => n.type === 'text').map(n => n.text);
  assert(words({text: 'Dan namanya adalah Tardigrada.', series: {tag: 'FILE 099'}}).includes('TARDIGRADA')); assert(words({text: 'Halo.', series: {tag: 'FILE 099'}}).includes('FILE 099'));
  assert(words({text: 'Halo.', label: '10 hari|di orbit'}).includes('10 HARI')); assert(words({text: 'Halo.', label: '10 hari|di orbit'}).includes('DI ORBIT'));
  assert(words({text: 'Halo.'}).some(t => /ILUSTRASI/.test(t)), 'a drawing says it is a drawing');
  assert.throws(() => words({text: 'Halo.', label: 'x'.repeat(61)})); assert.throws(() => words({text: 'Halo.', series: {tag: 'x'.repeat(40)}}));
  const board = storyboard('Tardi berjalan di lumut. Lalu Tardi tidur.', {style: 'sinema', cast: [{base: 'tardigrade', name: 'Tardi'}], series: {name: 'KISAH'}});
  assert(board.scenes.every(s => s.made.series.name === 'KISAH'));
});
