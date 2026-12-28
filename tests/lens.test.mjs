import test from 'node:test';
import assert from 'node:assert/strict';
import {artDirection} from '../src/graph/direction.js';
import {describeGraph,validateGraph} from '../src/graph/schema.js';
import {sampleGraph} from '../src/graph/sample.js';
import {decodePack,encodePack} from '../src/scene/pack.js';

const scene = art => validateGraph({version:1,kind:'graph',params:{seconds:1},graph:{version:1,seed:1,background:'#000000',
  direction:art,layers:[{space:'3d',camera:{type:'perspective',z:6},nodes:[{type:'sphere'}]}]}});

test('art without a lens is stored exactly as before', () => {
  assert.equal(Object.hasOwn(artDirection({look:'jade'}),'lens'),false);
  assert.equal(describeGraph(scene({})).capabilities.includes('lens'),false);
});

test('a preset is stored as explicit values and survives revalidation', () => {
  const stored = scene({lens:'film'});
  assert.equal(stored.graph.direction.lens.smooth,true);
  assert.equal(typeof stored.graph.direction.lens.focus,'number');
  assert.deepEqual(validateGraph(structuredClone(stored)),stored);
  assert.ok(describeGraph(stored).capabilities.includes('lens'));
});

test('unknown lens settings and out of range values are rejected', () => {
  for (const lens of ['dreamy','',null,{},[],{bloom:2},{bloom:'1'},{smooth:1},{contrast:0},{shader:'x'},'toString']) {
    assert.throws(()=>artDirection({lens}),/lens/i,JSON.stringify(lens));
  }
});

test('grain receives the frame time and other lenses do not', () => {
  assert.equal(sampleGraph(scene({lens:{grain:.5}}),15)[0].time,.5);
  assert.equal(Object.hasOwn(sampleGraph(scene({lens:'soft'}),15)[0],'time'),false);
});

test('a pack with a lens declares it and opens with the same settings', async () => {
  const stored = scene({lens:'soft'});
  const pack = await decodePack(await encodePack('lensed', stored));
  assert.ok(pack.manifest.requires.includes('lens-v1'));
  assert.deepEqual(pack.scene.graph.direction.lens, stored.graph.direction.lens);
});
