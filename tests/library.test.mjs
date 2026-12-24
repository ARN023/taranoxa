import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {buffer} from 'node:stream/consumers';
import test from 'node:test';
import yazl from 'yazl';
import {SceneLibrary} from '../src/scene/library.js';
import {decodePack, encodePack, writePack} from '../src/scene/pack.js';
import {fingerprint} from '../src/scene/bridge.js';

const example = file => JSON.parse(readFileSync(new URL('../examples/' + file, import.meta.url)));
const scene = example('gears.scene.json'), patch = example('reduction.patch.json');
const canonical = object => Buffer.from(JSON.stringify(object) + '\n');
const good = await encodePack('speed', scene);
const {manifest} = await decodePack(good);

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'pack-test-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  return dir;
}

async function fixture(first = canonical(manifest), second = canonical(scene), options = {}, name = 'scene.json') {
  const zip = new yazl.ZipFile();
  const defaults = {compress: false, forceDosTimestamp: true};
  zip.addBuffer(first, 'manifest.json', defaults);
  zip.addBuffer(second, name, {...defaults, ...options});
  const output = buffer(zip.outputStream);
  zip.end();
  return output;
}

test('portable pack is repeatable and local only, with separate lineage and byte digests', async () => {
  assert.deepEqual(await encodePack('speed', scene), good);
  assert.equal(manifest.revision, patch.base);
  assert.equal(manifest.distribution, 'local-only');
  assert.equal(manifest.license, 'NOASSERTION');
  assert.deepEqual((await decodePack(good)).scene, scene);
  await assert.rejects(encodePack('../speed', scene));
  await assert.rejects(encodePack('speed', {...scene, src: 'file.js'}));
});

test('CRC, size, layout and local vs central header changes fail closed', async () => {
  const central = good.readUInt32LE(good.length - 6);
  for (const index of [6,8,18,22,30,good.indexOf('gear-pair'),central+8,central+20,central+34,
    central+42,good.length-12,good.length-6]) {
    const bad = Buffer.from(good);
    bad[index] ^= 1;
    await assert.rejects(decodePack(bad), 'byte ' + index);
  }
  await assert.rejects(decodePack(good.subarray(0, good.length-1)));
  await assert.rejects(decodePack(Buffer.alloc(65537)));
});

test('archive paths, symlinks, extra files and duplicate names are rejected before opening a project', async t => {
  const dir = scratch(t), project = join(dir, 'untouched'), path = join(dir, 'bad.tscene');
  const archives = [
    await fixture(undefined, undefined, {mode: 0o120777}),
    await fixture(undefined, undefined, {mode: 0o100755}),
    await fixture(undefined, undefined, {}, 'manifest.json'),
    await fixture(undefined, undefined, {}, 'assets/entry.js'),
    await fixture(undefined, good),
  ];
  for (const name of ['../outside', '..\\outside', '/tmp/entry', 'C:/outside']) {
    archives.push(Buffer.from(good.toString('latin1').replaceAll('scene.json', name), 'latin1'));
  }
  const extra = new yazl.ZipFile();
  for (const key of ['manifest.json','scene.json','extra']) extra.addBuffer(Buffer.from('{}'), key);
  extra.end();
  archives.push(await buffer(extra.outputStream));
  for (const b of archives) {
    writeFileSync(path, b);
    await assert.rejects(SceneLibrary.importPack(project, path));
    assert.deepEqual(readdirSync(dir), ['bad.tscene']);
  }
});

test('import only needs project writes and opens no observed Node client sockets', t => {
  const dir = scratch(t), project = join(dir, 'permitted'), path = join(dir, 'input.tscene');
  writeFileSync(path, good);
  const script = `
    import {subscribe} from 'node:diagnostics_channel';
    let sockets = 0;
    subscribe('net.client.socket', () => sockets++);
    const {SceneLibrary} = await import(process.argv[1]);
    const result = await SceneLibrary.importPack(process.argv[2], process.argv[3]);
    console.log(JSON.stringify([result.revision, sockets]));
  `;
  const result = execFileSync(process.execPath, ['--permission', '--allow-fs-read=*',
    '--allow-fs-write=' + project, '--input-type=module', '-e', script,
    new URL('../src/scene/library.js', import.meta.url).href, project, path], {encoding:'utf8'});
  assert.deepEqual(JSON.parse(result), [patch.base, 0]);
  assert.deepEqual(readdirSync(project), ['.taranoxa.sqlite']);
});

test('bounded fixture rejects DEFLATE before inflation and enforces per-file sizes', {timeout: 5000}, async t => {
  const compressed = await fixture(undefined, Buffer.alloc(2 * 1024 * 1024), {compress: true});
  assert.ok(compressed.length < 65536);
  const start = performance.now(), before = process.memoryUsage().rss;
  await assert.rejects(decodePack(compressed), /STORE/);
  t.diagnostic(JSON.stringify({archiveBytes: compressed.length, declaredSceneBytes: 2097152,
    elapsedMs: performance.now()-start, rssBefore: before, rssAfter: process.memoryUsage().rss}));
  await assert.rejects(decodePack(await fixture(Buffer.alloc(16385))), /STORE/);
  await assert.rejects(decodePack(await fixture(undefined, Buffer.alloc(8193))), /STORE/);
});

test('valid ZIP checksums cannot bypass version, digest, dependency or strict JSON checks', async () => {
  for (const change of [{formatVersion: 2}, {profile: 'unknown'}, {sceneId: '/root'}, {revision: 'a'.repeat(64)},
    {parent: 'b'.repeat(64)}, {requires: ['network']}, {implementation: 'gear-pair@2'},
    {sceneSha256: 'b'.repeat(64)}, {license: 'MIT'}, {path: '../../unsafe'}]) {
    await assert.rejects(decodePack(await fixture(canonical({...manifest, ...change}))));
  }
  for (const bytes of [Buffer.from([0xff]), canonical({...scene, plugin: 'module'}),
    canonical({...scene, params: {...scene.params, rpm: 14}}),
    Buffer.from('{"version":2,' + JSON.stringify(scene).slice(1) + '\n')]) {
    await assert.rejects(decodePack(await fixture(undefined, bytes)));
  }
});

test('reopening persists reviews and usage, duplicate import preserves local metadata and original', async t => {
  const dir = scratch(t), path = join(dir,'a.tscene');
  await writePack(path, 'speed', scene);
  await assert.rejects(writePack(path, 'speed', scene), /EEXIST/);
  const source = await SceneLibrary.importPack(dir, path);
  const library = new SceneLibrary(dir);
  try {
    library.review(source.ref, example('gears.review.json'));
    assert.throws(() => library.review(source.ref, {tags:['bad tag']}));
    assert.throws(() => library.adapt(source.ref, {...patch, base:'stale'}));
    const variant = library.adapt(source.ref, patch);
    assert.equal(variant.parent, source.revision);
    assert.equal(variant.parentAvailable, true);
    assert.equal(variant.review, 'pending');
    assert.throws(() => library.get('speed'), /Multiple/);
    assert.equal(library.adapt(source.ref, patch).inserted, false);
    await library.exportPack(source.ref, join(dir,'reexport.tscene'));
    assert.deepEqual(readFileSync(join(dir,'reexport.tscene')), good);
  } finally { library.close(); }
  assert.equal((await SceneLibrary.importPack(dir,path)).inserted, false);
  const reopened = new SceneLibrary(dir);
  try {
    assert.deepEqual(reopened.get(source.ref).scene, scene);
    assert.equal(reopened.search('education',{tone:'antique',review:'approved'})[0].ref, source.ref);
    assert.equal(reopened.search('TEETH').length, 1);
    assert.equal(reopened.search('%').length, 0);
    assert.equal(reopened.search('',{tone:'xray'}).length, 1);
    assert.deepEqual(reopened.history(source.ref).map(e=>e.action), ['export','adapted-from','review','import']);
    assert.deepEqual(reopened.stats(), {scenes:1, revisions:2, visuals:2, events:5});
  } finally { reopened.close(); }
});

test('same visual under alternate IDs or parents is stored once and unresolved parents remain explicit', t => {
  const lib = new SceneLibrary(scratch(t), {create:true});
  try {
    lib.add('a', scene);
    lib.add('b', scene);
    const child = lib.add('a', {...scene, parent:'a'.repeat(64)});
    assert.equal(child.parentAvailable, false);
    assert.notEqual(child.revision, fingerprint(scene));
    assert.deepEqual(lib.stats(), {scenes:2, revisions:3, visuals:1, events:3});
  } finally { lib.close(); }
});

test('failed inserts roll back, corrupted bodies and newer library schemas are refused', t => {
  const dir = scratch(t), path = join(dir,'.taranoxa.sqlite');
  assert.throws(() => new SceneLibrary(dir));
  assert.equal(existsSync(path), false);
  const lib = new SceneLibrary(dir,{create:true});
  const db = new DatabaseSync(path);
  try {
    lib.add('a', scene);
    db.exec("CREATE TRIGGER fail_before_event BEFORE INSERT ON events BEGIN SELECT RAISE(ABORT,'injected failure'); END");
    assert.throws(() => lib.adapt('a', patch), /injected failure/);
    assert.deepEqual(lib.stats(), {scenes:1, revisions:1, visuals:1, events:1});
    db.prepare('UPDATE visuals SET body=?').run(JSON.stringify({...scene,params:{...scene.params,rpm:16}}));
    assert.throws(() => lib.get('a'), /integrity/);
    db.exec('PRAGMA user_version=2');
  } finally { db.close(); lib.close(); }
  assert.throws(() => new SceneLibrary(dir), /schema/);
});
