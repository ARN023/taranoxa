import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {adapt, context, fingerprint} from '../src/scene/bridge.js';
import {validateScene, video} from '../src/scene/spec.js';
import {gearState} from '../src/scene/gears.js';

const fixture = name => JSON.parse(readFileSync(new URL('../examples/' + name, import.meta.url)));
const scene = fixture('gears.scene.json');
const patch = fixture('reduction.patch.json');
const withParams = params => ({...scene, params: {...scene.params, ...params}});

test('fingerprint survives key order and rejects stale changes', () => {
  assert.equal(fingerprint({...scene, params: {rpm: 15, ...scene.params}}), patch.base);
  const variant = adapt(scene, patch);
  assert.equal(variant.parent, patch.base);
  assert.equal(variant.params.follower, 36);
  assert.deepEqual(scene, fixture('gears.scene.json'));
  assert.throws(() => adapt(variant, patch), /mismatch/);
  assert.throws(() => adapt(withParams({rpm: 16}), patch), /mismatch/);
});

test('compact context example is applicable without a provider', () => {
  const info = context(scene);
  assert.equal(adapt(scene, info.example).params.tone, 'xray');
  assert.ok(Buffer.byteLength(JSON.stringify(info)) < 1024);
});

test('rejects unknown versions, fields, shapes and out-of-budget parameters', () => {
  for (const input of [null, [], {...scene, kind: 'file'}, {...scene, version: 2}, {...scene, entry: '../x'},
    {...scene, parent: 'bad'}, {...scene, params: {}}, withParams({url: 'https://example.org'}),
    withParams({driver: '36'}), withParams({follower: 49}), withParams({rpm: 0}),
    withParams({seconds: 11}), withParams({seconds: 0.5}), withParams({tone: 'constructor'})]) {
    assert.throws(() => validateScene(input));
  }
});

test('patches only replace editable parameters', () => {
  for (const set of [null, [], {}, {rpm: 15}, {seconds: 1000}, {parent: 'x'}, {tone: {}},
    JSON.parse('{"__proto__":{"x":1}}'), {constructor: {}}]) {
    assert.throws(() => adapt(scene, {...patch, set}));
  }
  assert.throws(() => adapt(scene, {...patch, output: '../x'}));
});

test('pitch circles meet, opposite velocities agree and odd/even gears align at contact', () => {
  for (const driver of [16, 35, 48]) for (const follower of [16, 37, 48]) {
    const input = withParams({driver, follower});
    const {pair: [a, b], turns, ratio} = gearState(input, video.fps);
    assert.equal(turns, 0.25);
    assert.ok(Math.abs(a.pitchR + b.pitchR - (b.x - a.x)) < 1e-9);
    assert.ok(Math.abs(a.dir * a.pitchR + b.dir * ratio * b.pitchR) < 1e-9);
    assert.ok(Math.abs(Math.cos((Math.PI - b.phase) * follower) + 1) < 1e-9);
    assert.ok(a.x - a.pitchR > 0 && b.x + b.pitchR < video.width);
    assert.ok(Math.max(a.pitchR, b.pitchR) < a.y);
  }
});

test('frame sampling has no playback state', () => {
  const first = gearState(scene, 0);
  gearState(scene, 119);
  assert.deepEqual(gearState(scene, 0), first);
  for (const frame of [-1, 120, NaN, 1.5]) assert.throws(() => gearState(scene, frame), RangeError);
});

test('CLI refuses overwrite, oversized files, malformed and fenced JSON', t => {
  const dir = mkdtempSync(join(tmpdir(), 'scene-test-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const path = join(dir, 'scene.json'), change = join(dir, 'patch.json');
  const cli = fileURLToPath(new URL('../tools/scene.mjs', import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], {encoding: 'utf8', cwd: dir});
  writeFileSync(path, JSON.stringify(scene));
  writeFileSync(change, JSON.stringify(patch));
  assert.equal(run('validate', path).status, 0);
  assert.equal(run('adapt', path, change, path).status, 1);
  assert.deepEqual(JSON.parse(readFileSync(path)), scene);
  for (const data of [' '.repeat(8193), '{', '```json\n{}\n```', Buffer.from([0xff])]) {
    writeFileSync(change, data);
    const result = run('validate', change);
    assert.equal(result.status, 1);
    assert.equal(JSON.parse(result.stderr).ok, false);
  }
});
