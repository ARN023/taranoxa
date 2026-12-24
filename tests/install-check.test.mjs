import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {outdatedPackages} from '../tools/check-install.mjs';

const lock = {packages: {
  '': {name: 'sample'},
  'node_modules/plain': {version: '1.2.0'},
  'node_modules/@native/win32-x64': {version: '2.0.0', optional: true, os: ['win32'], cpu: ['x64']},
  'node_modules/@native/linux-x64': {version: '2.0.0', optional: true, os: ['linux'], cpu: ['x64']},
}};

function fixture(t, installed) {
  const root = mkdtempSync(join(tmpdir(), 'taranoxa install '));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  writeFileSync(join(root, 'package-lock.json'), JSON.stringify(lock));
  for (const [name, version] of Object.entries(installed)) {
    mkdirSync(join(root, 'node_modules', name), {recursive: true});
    writeFileSync(join(root, 'node_modules', name, 'package.json'), JSON.stringify({version}));
  }
  return root;
}

test('install check accepts the locked packages and this platform build only', t => {
  const root = fixture(t, {plain: '1.2.0', '@native/win32-x64': '2.0.0'});
  assert.deepEqual(outdatedPackages(root, 'win32', 'x64'), []);
  assert.deepEqual(outdatedPackages(root, 'linux', 'x64').map(p => p.name), ['@native/linux-x64']);
});

test('install check reports packages left behind by an update or a partial install', t => {
  const root = fixture(t, {plain: '1.1.0'});
  assert.deepEqual(outdatedPackages(root, 'win32', 'x64'), [
    {name: 'plain', wanted: '1.2.0', installed: '1.1.0'},
    {name: '@native/win32-x64', wanted: '2.0.0', installed: undefined},
  ]);
});

test('install check command exits 1 with the repair command', t => {
  const root = fixture(t, {});
  const script = join(root, 'tools', 'check-install.mjs');
  mkdirSync(dirname(script));
  copyFileSync(fileURLToPath(new URL('../tools/check-install.mjs', import.meta.url)), script);
  const run = spawnSync(process.execPath, [script], {encoding: 'utf8'});
  assert.equal(run.status, 1);
  assert.match(run.stdout, /plain 1\.2\.0 \(missing\)/);
  assert.match(run.stdout, /npm ci --ignore-scripts/);
});

test('this checkout matches its lockfile', () => {
  assert.deepEqual(outdatedPackages(fileURLToPath(new URL('..', import.meta.url))), []);
});
