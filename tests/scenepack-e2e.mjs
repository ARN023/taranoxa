// Opt-in local production test. Keep the evidence in a fresh, ignored directory.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {gearState} from '../src/scene/gears.js';
import {readPack} from '../src/scene/pack.js';
import {browserPath} from '../tools/canvas-render.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'output');
mkdirSync(output, {recursive: true});
const dir = mkdtempSync(join(output, 'scenepack-'));
console.log('Evidence directory', dir);
const a = join(dir, 'A'), b = join(dir, 'B'), c = join(dir, 'C');
const pack = join(dir, 'speed.tscene'), variantPack = join(dir, 'reduction.tscene');
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) =>
  /^(path|systemroot|windir|comspec|pathext|temp|tmp|home|userprofile|appdata|localappdata|lang|TARANOXA_(CHROMIUM|FFMPEG|FFPROBE))$/i.test(k)));
env.TARANOXA_CHROMIUM = browserPath();
const ffmpeg = env.TARANOXA_FFMPEG || 'ffmpeg', probe = env.TARANOXA_FFPROBE || 'ffprobe';
const run = (executable, args) => execFileSync(executable, args,
  {cwd: root, env, windowsHide: true, encoding: 'utf8', timeout: 240000});
const sha = value => createHash('sha256').update(value).digest('hex');
const report = {
  platform: process.platform, arch: process.arch, node: process.version,
  lock: sha(readFileSync(join(root, 'package-lock.json'))),
  ffmpeg: run(ffmpeg, ['-version']).split(/\r?\n/)[0],
  profile: 'procedural/1', commands: [], renders: {},
  scope: 'Same host, silent gear-pair, no AI credentials passed. No cross-platform or network isolation claim.',
};

function cli(project, command, ...args) {
  const start = performance.now();
  const result = JSON.parse(run(process.execPath, ['tools/scene.mjs', 'library', project, command, ...args]));
  assert.equal(result.ok, true);
  report.commands.push({project: project.at(-1), command, ms: Math.round(performance.now() - start)});
  return result;
}

function render(project, ref, name) {
  const path = join(project, name + '.mp4');
  assert.equal(cli(project, 'render', ref, path).ref, ref);
  const streams = JSON.parse(run(probe, ['-v','error','-count_frames','-show_entries',
    'stream=codec_name,width,height,pix_fmt,r_frame_rate,duration,nb_read_frames','-of','json',path])).streams;
  assert.equal(streams.length, 1);
  const stream = streams[0];
  assert.deepEqual([stream.codec_name,stream.width,stream.height,stream.pix_fmt,stream.r_frame_rate,
    Number(stream.duration),Number(stream.nb_read_frames)], ['h264',1280,720,'yuv420p','30/1',4,120]);
  const hashes = run(ffmpeg, ['-nostdin','-v','error','-i',path,'-map','0:v:0','-f','framehash','-hash','sha256','-'])
    .split(/\r?\n/).filter(line => /^0,/.test(line)).map(line => line.split(',').at(-1).trim());
  assert.equal(hashes.length, 120);
  assert.ok(hashes.every(h => /^[a-f0-9]{64}$/.test(h)));
  assert.equal(new Set(hashes).size, 120);
  report.renders[name] = {ref, stream, bytes: statSync(path).size, fileSha256: sha(readFileSync(path)),
    framesSha256: sha(hashes.join('\n')), samples: [0,60,119].map(i => hashes[i])};
  return hashes;
}

const original = cli(a, 'add', 'speed', 'examples/gears.scene.json');
cli(a, 'review', original.ref, 'examples/gears.review.json');
assert.equal(cli(a, 'search', 'education', 'antique', 'approved').results[0].ref, original.ref);
const before = render(a, original.ref, 'original');
cli(a, 'export', original.ref, pack);
const imported = cli(b, 'import', pack);
assert.ok(imported.inserted);
assert.equal(imported.review, 'pending');
assert.deepEqual(imported.tags, []);
assert.equal(imported.ref, original.ref);
const firstStats = cli(b, 'stats');
assert.equal(cli(b, 'import', pack).inserted, false);
assert.deepEqual(cli(b, 'stats'), firstStats);
const found = cli(b, 'search', 'gear-pair').results[0];
assert.equal(found.ref, original.ref);
const fromB = cli(b, 'get', found.ref);
assert.deepEqual(fromB.scene, original.scene);
for (const i of [0,60,119]) assert.deepEqual(gearState(fromB.scene, i), gearState(original.scene, i));
cli(b, 'checkout', found.ref, join(b, 'imported.json'));
const after = render(b, found.ref, 'imported');
assert.deepEqual(after, before);
const variant = cli(b, 'adapt', found.ref, 'examples/reduction.patch.json');
assert.equal(variant.parent, original.revision);
assert.equal(variant.parentAvailable, true);
assert.notEqual(variant.revision, original.revision);
assert.equal(gearState(variant.scene, 60).ratio, 0.5);
assert.equal(gearState(original.scene, 60).ratio, 2);
cli(b, 'checkout', variant.ref, join(b, 'variant.json'));
cli(b, 'export', variant.ref, variantPack);
const restored = cli(c, 'import', variantPack);
assert.equal(restored.parentAvailable, false);
assert.deepEqual(restored.scene, variant.scene);
cli(c, 'import', pack);
assert.equal(cli(c, 'get', restored.ref).parentAvailable, true);
const changed = render(b, variant.ref, 'variant');
const differing = changed.filter((hash,i) => hash !== before[i]).length;
assert.equal(differing, 120);
assert.deepEqual(cli(a, 'get', original.ref).scene, original.scene);
assert.deepEqual(cli(b, 'get', original.ref).scene, original.scene);
report.stats = {A: cli(a, 'stats'), B: cli(b, 'stats'), C: cli(c, 'stats')};
for (const project of [a,b,c]) {
  const db = new DatabaseSync(join(project,'.taranoxa.sqlite'), {readOnly:true});
  try {
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
  } finally { db.close(); }
}
report.packs = await Promise.all([pack,variantPack].map(async path => ({
  manifest: (await readPack(path)).manifest, bytes: statSync(path).size, sha256: sha(readFileSync(path)),
})));
report.checks = {sqliteIntegrity: true, equalImportedFrames: before.length, differentVariantFrames: differing,
  equalStateAt: [0,60,119], duplicateImportIdempotent: true, originalsUnchanged: true,
  restoredMissingParent: true, localReviewsExcluded: true};
writeFileSync(join(dir,'report.json'), JSON.stringify(report, null, 2) + '\n', {flag:'wx'});
console.log(JSON.stringify(report.checks));
