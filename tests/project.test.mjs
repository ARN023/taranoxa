import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {crc32, deflateSync} from 'node:zlib';
import {inspectPNG, pngLimit, sha256, storeAsset} from '../src/scene/assets.js';
import {FrameCache} from '../src/scene/frame-cache.js';
import {SceneLibrary} from '../src/scene/library.js';
import {decodePack, encodePack} from '../src/scene/pack.js';
import {compileProject, createProject, frameKey, sourcesAt} from '../src/scene/project.js';
import {renderProject} from '../tools/project-render.mjs';
import {applyResponse, inspectResponse, proposeShot, shotContext} from '../src/scene/shot-bridge.js';

delete process.env.TARANOXA_ASSET_STORE;
const example = name => JSON.parse(readFileSync(new URL('../examples/'+name+'.json',import.meta.url)));

function setup(t) {
  const dir = mkdtempSync(join(tmpdir(),'timeline-'));
  const lib = new SceneLibrary(dir,{create:true});
  t.after(()=>{lib.close();rmSync(dir,{recursive:true,force:true});});
  lib.add('speed',example('gears.scene'));
  lib.add('triangle',example('triangle.scene'));
  return {dir,lib};
}

function chunk(name, bytes) {
  const buf = Buffer.alloc(12 + bytes.length);
  buf.writeUInt32BE(bytes.length);
  buf.write(name,4);
  bytes.copy(buf,8);
  buf.writeUInt32BE(crc32(buf.subarray(4,-4)),buf.length-4);
  return buf;
}

function png({width=1, pixels=Buffer.from([0,20,60,140]), extra=Buffer.alloc(0)}={}) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(1,4);
  header[8]=8; header[9]=2;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),extra,
    chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
}

test('cuts and transitions use exact source frames and stable local keys after trimming',async t=>{
  const {lib}=setup(t);
  const input = example('lesson.project');
  const plan = await compileProject(lib,input);
  assert.equal(plan.total,216);
  assert.deepEqual(sourcesAt(plan,96).map(s=>[s.frame,s.alpha]),[[96,1],[0,1/13]]);
  assert.deepEqual(sourcesAt(plan,107).map(s=>[s.frame,s.alpha]),[[107,1],[11,12/13]]);
  assert.equal(sourcesAt(plan,108)[0].frame,12);
  assert.throws(()=>sourcesAt(plan,216));
  const key = (plan,i)=>frameKey('renderer',sourcesAt(plan,i));
  input.shots[0].in = 50;
  const trim = await compileProject(lib,input);
  assert.equal(trim.total,166);
  assert.equal(key(plan,96),key(trim,46));
  input.shots[1].overlap = 0;
  const cut = await compileProject(lib,input);
  assert.equal(sourcesAt(cut,58)[0].frame,0);
  assert.notEqual(key(cut,58),key(trim,46));
  assert.equal(key(cut,70),key(plan,108));
  assert.notEqual(key(cut,70),frameKey('new',sourcesAt(cut,70)));
});

test('rejects unknown fields, unresolved refs, excessive duration, invalid trims and triple overlaps',async t=>{
  const {lib}=setup(t);
  const input = example('lesson.project');
  for (const delta of [{ref:'speed'},{ref:'other@'+'0'.repeat(64)},{in:-1},{out:121},{in:108},
    {out:0.25},{overlap:1},{path:'relative'}]) {
    const bad = structuredClone(input);
    Object.assign(bad.shots[0],delta);
    await assert.rejects(compileProject(lib,bad));
  }
  const triple = createProject(lib,['speed','triangle','speed']);
  triple.shots[1].out = 24;
  triple.shots[1].overlap = triple.shots[2].overlap = 12;
  for (const bad of [triple,{version:1,shots:[]},{...input,version:2},{...input,script:'x'},
    createProject(lib,Array(16).fill('speed'))]) await assert.rejects(compileProject(lib,bad));
});

test('human rejection blocks composition, even with an existing cache',async t=>{
  const {lib,dir}=setup(t);
  const input = example('lesson.project');
  new FrameCache(dir).close();
  lib.review('speed',{review:'rejected'});
  await assert.rejects(renderProject(dir,input,join(dir,'bad.mp4')),/Rejected/);
  lib.review('speed',{review:'approved'});
  assert.equal((await compileProject(lib,input)).summary.shots[0].review,'approved');
  const target = join(dir,'kept.mp4');
  writeFileSync(target,'prior');
  await assert.rejects(renderProject(dir,input,target),/already/);
  assert.equal(readFileSync(target,'utf8'),'prior');
});

test('bounded PNG decoder rejects CRC, metadata, dimensions, extra rows and filter errors',()=>{
  const valid = png();
  assert.equal(inspectPNG(valid).height,1);
  const crc = Buffer.from(valid);
  crc[29]^=1;
  for (const data of [Buffer.alloc(pngLimit+1),png({width:1921}),png({pixels:Buffer.alloc(900000)}),
    png({extra:chunk('tEXt',Buffer.from('private'))}),png({pixels:Buffer.from([5,2,3,4])}),
    valid.subarray(0,-12),Buffer.concat([valid,Buffer.alloc(1)]),crc]) {
    assert.throws(()=>inspectPNG(data),/PNG/);
  }
});

test('card pack verifies the asset, preserves identity and never trusts a bare digest',async t=>{
  const {dir,lib}=setup(t);
  const input = join(dir,'input.png');
  const bytes = png();
  writeFileSync(input,bytes);
  const card = await lib.card('cover',input);
  const archive = await encodePack(card.id,card.scene,bytes);
  const {manifest,asset} = await decodePack(archive);
  assert.equal(manifest.profile,'png-card/1');
  assert.deepEqual(asset,bytes);
  assert.equal(manifest.assets[0].sha256,sha256(bytes));
  assert.throws(()=>lib.add('forged',card.scene));
  await assert.rejects(encodePack(card.id,card.scene));
  await assert.rejects(encodePack(card.id,card.scene,png({pixels:Buffer.from([0,0,0,0])})),/SHA-256/);
  const bad = Buffer.from(archive);
  bad[bad.indexOf(bytes)+8]^=1;
  const path = join(dir,'corrupt.tscene'), dest=join(dir,'dest');
  writeFileSync(path,bad);
  await assert.rejects(SceneLibrary.importPack(dest,path),/CRC/);
  assert(!existsSync(dest));
  const file = join(dir,'.taranoxa-assets',card.scene.asset+'.png');
  writeFileSync(file,'damage');
  await assert.rejects(compileProject(lib,createProject(lib,['cover'])),/SHA-256/);
  await assert.rejects(lib.exportPack(card.ref,join(dir,'bad.tscene')),/SHA-256/);
  await assert.rejects(lib.card('cover',input),/SHA-256/);
});

test('a complete orphan blob can be reused on retry without creating duplicate revisions',async t=>{
  const {dir,lib}=setup(t);
  const bytes=png(), path=join(dir,'test.png');
  writeFileSync(path,bytes);
  await storeAsset(dir,bytes,sha256(bytes));
  assert.equal(lib.stats().scenes,2);
  assert.equal((await lib.card('intro',path)).inserted,true);
  assert.equal((await lib.card('intro',path)).inserted,false);
  assert.equal(lib.stats().scenes,3);
});

test('portable context narrows the shot and provider proposals are read-only until applied',async t=>{
  const {lib}=setup(t);
  const examplePlan=await compileProject(lib,example('lesson.project'));
  assert.equal(inspectResponse(examplePlan,0,example('lesson.response')).changes.driver.to,18);
  lib.review('speed',{description:'private note'});
  const spec=createProject(lib,['speed','triangle','speed']);
  const plan=await compileProject(lib,spec);
  const stats=lib.stats();
  const {response,diff}=await proposeShot(plan,2,async ctx=>{
    assert(!/private note|speed@|triangle|asset|path/.test(JSON.stringify({...ctx,task:''})));
    assert.equal(ctx.editable.integerRangesInclusive.seconds[0],4);
    return {...ctx.example,set:{rpm:7}};
  });
  assert.deepEqual(diff.changes,{rpm:{from:15,to:7}});
  assert.throws(()=>shotContext(plan,3));
  for (const bad of [{project:'stale'},{shot:0},{base:'stale'},{set:{seconds:3}},{set:{url:'file'}},{code:'x'}]) {
    assert.throws(()=>applyResponse(lib,plan,2,{...response,...bad}));
  }
  assert.deepEqual(lib.stats(),stats);
  const {input}=applyResponse(lib,plan,2,response);
  assert.deepEqual(input.shots.slice(0,2),spec.shots.slice(0,2));
  assert.notEqual(input.shots[2].ref,spec.shots[2].ref);
  assert.equal(lib.get(input.shots[2].ref).scene.params.rpm,7);
  assert.throws(()=>inspectResponse(examplePlan,0,response));
});

test('abrupt process exit preserves committed frames and rolls back a partial write',t=>{
  const {dir}=setup(t);
  const url = new URL('../src/scene/frame-cache.js',import.meta.url).href;
  const path=join(dir,'.render-cache','frames-v1.sqlite');
  const code = [
    'import {FrameCache} from '+JSON.stringify(url),
    "import {DatabaseSync} from 'node:sqlite'",
    'const cache=new FrameCache('+JSON.stringify(dir)+')',
    "cache.put('sample',Buffer.from('committed'))",
    'const db=new DatabaseSync('+JSON.stringify(path)+')',
    "db.exec('BEGIN IMMEDIATE; DELETE FROM frames')",
    'process.exit(27)',
  ].join(';\n');
  const child=spawnSync(process.execPath,['--input-type=module','-e',code],{windowsHide:true,timeout:10000});
  assert.equal(child.status,27);
  const recovered = new FrameCache(dir);
  try {assert.equal(recovered.get('sample').toString(),'committed');}
  finally { recovered.close(); }
  const db = new DatabaseSync(path);
  try {assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');}
  finally {db.close();}
});

test('centered dissolve preserves duration, matches endpoint handles and protects the frame cache',async t=>{
  const {lib}=setup(t),spec=example('lesson.project');
  spec.shots[1].overlap=0;
  const cut=await compileProject(lib,spec),edge=cut.shots[1].start;
  spec.shots[1].dissolve=9;
  const blended=await compileProject(lib,spec);
  assert.equal(blended.total,cut.total);
  const key=(p,n)=>frameKey('browser',sourcesAt(p,n));
  let previous=0;
  for(let i=-9;i<9;i++){
    const [a,b]=sourcesAt(blended,edge+i);
    assert(b.alpha>previous&&b.alpha<1);
    previous=b.alpha;
    assert.equal(a.frame,Math.min(edge-1,edge+i));
    assert.equal(b.frame,Math.max(0,i));
    assert.notEqual(key(blended,edge+i),key(cut,edge+i));
  }
  for(const i of [-10,9])assert.equal(key(blended,edge+i),key(cut,edge+i));
  for(const value of [-1,15,3.5,true]){
    spec.shots[1].dissolve=value;
    await assert.rejects(compileProject(lib,spec));
  }
  spec.shots[1].dissolve=9;
  spec.shots[1].overlap=2;
  await assert.rejects(compileProject(lib,spec));
});
