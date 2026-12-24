import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {triangleState} from '../src/scene/triangle.js';
import {gearState} from '../src/scene/gears.js';
import {validateScene} from '../src/scene/spec.js';
import {adapt, context, fingerprint} from '../src/scene/bridge.js';
import {encodePack, decodePack} from '../src/scene/pack.js';
import {renderScene} from '../tools/scene-render.mjs';

const fixture = name => JSON.parse(readFileSync(new URL('../examples/' + name,import.meta.url)));
const triangle = fixture('triangle.scene.json'), patch = fixture('triangle.patch.json');
const gear = fixture('gears.scene.json');
const at = (apexX,apexY) => ({...triangle, params:{...triangle.params,apexX,apexY}});

test('triangle measures three independent angles and rounds their sum to 180 degrees', () => {
  for (const x of [88,122,326,419,716,750]) for (const y of [162,189,255,350]) {
    const state = triangleState(at(x,y),119);
    assert.equal(state.tenths.reduce((a,b) => a+b), 1800);
    assert.ok(Math.abs(state.angles.reduce((n,a) => n + a.degrees, 0) - 180) < 1e-10);
    for (const [i,angle] of state.angles.entries()) {
      assert.ok(angle.degrees > 0 && angle.degrees < 180);
      assert.ok(Math.abs(angle.degrees - state.tenths[i]/10) < 0.1);
    }
  }
  assert.equal(triangleState(at(122,225),0).angles[0].degrees,90);
  const centered = triangleState(at(419,255),60);
  assert.deepEqual(centered.tenths,[450,450,900]);
  assert.equal(triangleState(triangle,0).progress,0);
  assert.equal(triangleState(triangle,119).progress,1);
});

test('reject cross-kind parameters, invalid values, unknown kinds, renderer names and frames', async () => {
  for (const invalid of [at(751,199),at(87,199),at(150,351),at(150,161),at(300.5,220),
    {...triangle,kind:'constructor'}, {...triangle,params:gear.params}, {...gear,params:triangle.params}]) {
    assert.throws(() => validateScene(invalid));
  }
  assert.throws(() => gearState(triangle,0));
  assert.throws(() => triangleState(gear,0));
  assert.throws(() => triangleState(triangle,120));
  assert.throws(() => adapt(triangle,{...patch,set:{rpm:1}}));
  await assert.rejects(renderScene(triangle,'invalid.png','preview',{renderer:'file:unknown'}),/renderer/);
  await assert.rejects(renderScene(triangle,'invalid.png','preview',{frame:120}),/Frame/);
});

test('triangle context and ScenePack preserve kind, parent and original scene', async () => {
  const variant = adapt(triangle,patch);
  assert.equal(variant.parent, fingerprint(triangle));
  assert.equal(variant.params.apexX,419);
  assert.equal(adapt(triangle,context(triangle).example).params.tone,'slate');
  const {manifest,scene} = await decodePack(await encodePack('angles',variant));
  assert.equal(manifest.implementation,'triangle-angles@1');
  assert.deepEqual(scene,variant);
  assert.deepEqual(triangle,fixture('triangle.scene.json'));
});

test('legacy gear revision and exact Phase 2 pack are stable', async () => {
  assert.equal(fingerprint(gear),fixture('reduction.patch.json').base);
  const {createHash} = await import('node:crypto');
  assert.equal(createHash('sha256').update(await encodePack('speed',gear)).digest('hex'),
    '82381fc24d7f20c5b907366d7e03422080f106df28be7f8f72bd117375f4e24d');
});
