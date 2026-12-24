import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buffer} from 'node:stream/consumers';
import {chromium} from 'playwright-core';
import {browserPath,canvasFlags} from '../tools/canvas-render.mjs';
import {renderProject} from '../tools/project-render.mjs';
import {createRuntime} from '../src/graph/runtime.js';
import {sha256} from '../src/scene/assets.js';
import {SceneLibrary} from '../src/scene/library.js';
import {createProject} from '../src/scene/project.js';

mkdirSync('output',{recursive:true});
const dir=mkdtempSync('output/advanced-');
console.log(dir);
const path=file=>join(dir,file);
const example=name=>readFileSync('examples/graph/'+name);
const resources=new Map(['ridge.png','pennant.glb'].map(example).map(bytes=>[sha256(bytes),bytes]));
const project=path('B');
const generate=createRuntime({project:path('A'),output:dir,resources});
const local=createRuntime({project,output:dir});
const op=(op,args)=>({version:1,op,...args});
const save=(name,obj)=>writeFileSync(path(name),JSON.stringify(obj,null,2)+'\n',{flag:'wx'});
const refs={},checks={node:process.version,platform:process.platform,refs};
for (const name of ['fox','hare','bear','trail']) {
  const request=JSON.parse(example(name+'.request.json'));
  const built=await generate(request);
  assert.equal(built.strategy,'GENERATE');
  assert(built.capabilities.includes('skinning'));
  refs[name]=built.ref;
  await generate(op('export',{ref:built.ref,name}));
  const imported=await SceneLibrary.importPack(project,path(name+'.tscene'));
  assert.equal(imported.ref,built.ref);
  assert.equal((await SceneLibrary.importPack(project,path(name+'.tscene'))).inserted,false);
  await local(op('interactive',{ref:built.ref,name}));
  console.log(name,imported.ref);
}
const query={capabilities:['rig','skinning','walk','clip','png','timber']};
const reused=await local(op('reuse',query));
assert.equal(reused.ref,refs.trail);
checks.reuse=reused.strategy;
const errors=[];
const browser=await chromium.launch({executablePath:browserPath(),headless:true,args:canvasFlags});
let patch;
try {
  checks.browser=browser.version();
  const page=await browser.newPage({offline:true,acceptDownloads:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if (m.type()==='error') errors.push(m.text());});
  page.on('request',r=>{if (/^https?:/.test(r.url())) errors.push('external request');});
  const pixels=()=>page.locator('canvas').evaluate(c=>c.toDataURL());
  for (const name of Object.keys(refs)) {
    await page.goto(pathToFileURL(resolve(path(name+'.html'))).href);
    await page.waitForSelector('body[data-ready=true]',{timeout:20000});
    assert.equal(await page.locator('#status').textContent(),'Original scene');
    const original=await pixels();
    await page.locator('#time').press('End');
    assert.notEqual(await pixels(),original);
    await page.locator('#reset').click();
    assert.equal(await pixels(),original);
    if (name==='trail') {
      await page.locator('#time').press('PageUp');
      const prior=await pixels();
      for (const [key,value] of [['cadence',.69],['stride',.61],['wind',1.8]]) {
        await page.locator('#param-'+key).evaluate((s,v)=>{s.value=v;s.dispatchEvent(new Event('input'));},value);
      }
      assert.notEqual(await pixels(),prior);
      const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#save').click()]);
      patch=JSON.parse(await buffer(await download.createReadStream()));
      assert.deepEqual(patch.set,{cadence:.69,stride:.61,wind:1.8});
    }
  }
} finally {await browser.close();}
assert.deepEqual(errors,[]);
checks.playerErrors=errors;
save('pace.patch.json',patch);
const adapted=await local(op('adapt',{ref:refs.trail,patch}));
assert.equal(adapted.parent,refs.trail.split('@')[1]);
refs.adapted=adapted.ref;
await local(op('export',{ref:adapted.ref,name:'adapted'}));
assert.equal((await SceneLibrary.importPack(path('C'),path('adapted.tscene'))).ref,adapted.ref);
for (const [runner,ref,name] of [[generate,refs.trail,'original'],[local,refs.trail,'trail'],[local,refs.adapted,'adapted']]) {
  await runner(op('preview',{ref,name,frame:42}));
}
const hash=name=>sha256(readFileSync(path(name+'.png')));
assert.equal(hash('original'),hash('trail'));
assert.notEqual(hash('trail'),hash('adapted'));
checks.previewIdentical=true;
checks.adaptedDistinct=true;
console.log('PASS players, reuse and adaptation');
const clip=(ref,n)=>({ref,in:0,out:n,overlap:0});
const make=shots=>({version:1,shots});
async function movie(name,input,full=false,root=project) {
  save(name+'.json',input);
  const {report}=await renderProject(root,input,path(name+'.mp4'),{full});
  checks[name]={frames:report.frames,sha256:report.sha256,cache:report.cache};
  assert.deepEqual(report.quality.lowContrast,[]);
  console.log(name,checks[name]);
  return report;
}
const before=make([clip(refs.fox,9),clip(refs.trail,14),clip(refs.hare,9)]);
before.shots[1].overlap=before.shots[2].overlap=3;
await movie('before',before);
const edit=structuredClone(before);
edit.shots[1].ref=refs.adapted;
const after=await movie('after',edit);
assert.equal(after.cache.hits,12);
const full=await movie('reference',edit,true);
assert.equal(after.sha256,full.sha256);
checks.exactIncremental=true;
if (process.argv.includes('--demo')) {
  const library=new SceneLibrary(project);
  try {
    const cast=createProject(library,[refs.fox,refs.hare,refs.bear]);
    cast.shots.forEach((s,i)=>{s.out=69;s.overlap=i?6:0;});
    await movie('cast',cast,true);
  } finally {library.close();}
  await movie('trail',make([clip(refs.trail,150)]),true);
  await movie('adapted',make([clip(refs.adapted,150)]),true,path('C'));
}
save('results.json',checks);
console.log('PASS',dir);
