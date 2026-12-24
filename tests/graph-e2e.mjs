import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buffer} from 'node:stream/consumers';
import {chromium} from 'playwright-core';
import {sha256} from '../src/scene/assets.js';
import {SceneLibrary} from '../src/scene/library.js';
import {createRuntime} from '../src/graph/runtime.js';
import {browserPath,canvasFlags} from '../tools/canvas-render.mjs';
import {renderProject} from '../tools/project-render.mjs';

mkdirSync('output',{recursive:true});
const dir=mkdtempSync('output/graph-');
console.log(dir);
const path=name=>join(dir,name);
const example=file=>readFileSync('examples/graph/'+file);
const read=file=>JSON.parse(example(file+'.json'));
const resources=new Map(['model.glb','model.gltf'].map(example).map(bytes=>[sha256(bytes),bytes]));
const run=createRuntime({project:path('A'),output:dir,resources});
const op=(op,args={})=>({version:1,op,...args});
const crystal=await run(read('crystal.request'));
const geometry=await run(op('generate',{id:'sine',scene:read('geometry')}));
await run(op('preview',{ref:geometry.ref,frame:10,name:'wave'}));
const png=readFileSync(path('wave.png'));
resources.set(sha256(png),png);
const composite=read('crystal.request');
composite.id='composite';
composite.scene.graph.layers.at(-1).nodes.push({type:'image',asset:sha256(png),x:985,y:105,w:240,h:135});
const generated=await run(composite);
assert.equal(generated.assets.length,3);
await run(op('export',{ref:generated.ref,name:'composite'}));
const imported=await SceneLibrary.importPack(path('B'),path('composite.tscene'));
assert.equal(imported.ref,generated.ref);
const second=createRuntime({project:path('B'),output:dir,libraries:new Map([['reference',path('A')]])});
const reused=await second(op('reuse',{library:'reference',capabilities:['path','2d'],query:'sine'}));
assert.equal(reused.ref,geometry.ref);
const browser=await chromium.launch({executablePath:browserPath(),headless:true,args:canvasFlags});
const errors=[];
let variant;
try {
  const page=await browser.newPage({offline:true,acceptDownloads:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if (m.type()==='error') errors.push(m.text());});
  page.on('request',r=>{if (/^https?:/.test(r.url())) errors.push('Unexpected request');});
  const pixels=()=>page.locator('canvas').evaluate(c=>c.toDataURL());
  for (const [name,ref] of [['geometry',reused.ref],['composite',generated.ref]]) {
    await second(op('interactive',{ref,name}));
    await page.goto(pathToFileURL(resolve(path(name+'.html'))).href);
    await page.waitForSelector('body[data-ready="true"]',{timeout:15000});
    assert.equal(await page.locator('#status').textContent(),'Original scene');
    const initial=await pixels();
    await page.locator('#time').press('ArrowRight');
    assert.notEqual(await pixels(),initial);
    await page.locator('#reset').click();
    assert.equal(await pixels(),initial);
    await page.locator('#controls input').first().press('ArrowRight');
    assert(await page.locator('#save').isEnabled());
    await page.locator('#time').press('End');
    assert.notEqual(await pixels(),initial);
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#save').click()]);
    const patch=JSON.parse(await buffer(await download.createReadStream()));
    if (name==='composite') patch.nodes={title:{text:'Crystal and wave',color:'#ffc675'}};
    const edit=await second(op('adapt',{ref,patch}));
    assert.equal(edit.parent,ref.split('@')[1]);
    assert.notEqual(edit.ref,ref);
    if (name==='composite') variant=edit.ref;
    console.log(name,'interactive patch passed');
  }
} finally {await browser.close();}
assert.deepEqual(errors,[]);
for (const [name,fn,ref] of [['source',run,generated.ref],['copy',second,imported.ref],['changed',second,variant]]) {
  await fn(op('preview',{name,ref,frame:22}));
}
const hash=name=>sha256(readFileSync(path(name+'.png')));
assert.equal(hash('source'),hash('copy'));
assert.notEqual(hash('source'),hash('changed'));
await second(op('export',{ref:variant,name:'changed'}));
const lib=new SceneLibrary(path('B'));
let legacy;
try {legacy=lib.add('gears',JSON.parse(readFileSync('examples/gears.scene.json')));}
finally {lib.close();}
const timeline={version:1,shots:[legacy.ref,reused.ref,variant].map((ref,i)=>({ref,in:1,out:13,overlap:i?3:0}))};
const render=(name,opts)=>renderProject(path('B'),timeline,path(name+'.mp4'),opts);
const original=await render('mixed');
assert.equal(original.report.frames,30);
const cached=await render('cached');
assert.equal(cached.report.cache.hits,30);
const full=await render('reference',{full:true});
assert.equal(full.report.sha256,cached.report.sha256);
assert.equal(original.report.sha256,cached.report.sha256);
writeFileSync(path('results.json'),JSON.stringify({crystal,generated,reused,variant,previewIdentical:true,
  variantDistinct:true,errors,video:full.report.sha256,cache:cached.report.cache},null,2),{flag:'wx'});
console.log('PASS',dir,full.report.sha256);
