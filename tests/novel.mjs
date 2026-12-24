import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {browserPath,canvasFlags} from '../tools/canvas-render.mjs';
import {renderProject} from '../tools/project-render.mjs';
import {createRuntime} from '../src/graph/runtime.js';
import {SceneLibrary} from '../src/scene/library.js';
import {sha256} from '../src/scene/assets.js';
import {briefs} from './briefs.mjs';

mkdirSync('output',{recursive:true});
const dir=mkdtempSync('output/novel-');
console.log(dir);
const path=(...p)=>join(dir,...p);
const save=(name,data)=>writeFileSync(path(name+'.json'),JSON.stringify(data,null,2)+'\n');
const bytes=d=>Buffer.byteLength(JSON.stringify(d));
const file=n=>readFileSync('examples/graph/'+n);
const example=n=>JSON.parse(file(n+'.json'));
const op=(op,args)=>({version:1,op,...args});
const report={node:process.version,platform:process.platform,start:Date.now(),schemaBytes:bytes(await createRuntime()(op('schema'))),
  cases:[],movies:[],checks:[]};
const archive=path('archive');
const grants=new Map(['ridge.png','pennant.glb'].map(file).map(buf=>[sha256(buf),buf]));
const stock=createRuntime({project:archive,resources:grants});
const ff=(...args)=>execFileSync(process.env.TARANOXA_FFMPEG||'ffmpeg',['-v','error','-nostdin','-n',...args],{windowsHide:true});
async function prepare() {
  for (const [name,parts] of [['solar',[['dust','environment',{layer:0,index:1}]]],
      ['helix',[['rim','lighting',{layer:1}]]],
      ['trail',[['pine','environment',{name:'pine',space:'3d'}],['pennant','fragment',{layer:1,index:31}]]]]) {
    const {ref}=await stock(name==='trail'?example('trail.request'):op('generate',{id:name,scene:example(name)}));
    for (const [key,kind,select] of parts) await stock(op('promote',{ref,spec:{name:key,kind,select,author:'local evaluation'}}));
  }
  report.componentSearchBytes=bytes(await stock(op('components',{query:'pine'})));
}
async function movie(project,name,timeline) {
  save(name,timeline);
  const start=Date.now();
  const {report:r}=await renderProject(project,timeline,path(name+'.mp4'));
  const end=Date.now();
  assert.deepEqual(r.quality.lowContrast,[]);
  const result={name,start,end,elapsedMs:end-start,cache:r.cache,frames:r.frames,sha256:r.sha256,bytes:statSync(path(name+'.mp4')).size};
  report.movies.push(result);console.log(name,result.elapsedMs,r.cache);
  save('benchmark',report);
  return result;
}
async function interaction(file) {
  const browser=await chromium.launch({executablePath:browserPath(),headless:true,args:canvasFlags});
  try {
    const page=await browser.newPage({offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(resolve(file)).href);
    await page.waitForSelector('body[data-ready=true]');
    const pixels=()=>page.locator('canvas').evaluate(c=>c.toDataURL());
    const first=await pixels();
    await page.locator('#param-offset').press('End');
    assert.notEqual(await pixels(),first);
    await page.locator('#reset').click();
    assert.equal(await pixels(),first);
    assert.deepEqual(errors,[]);
    report.checks.push('interactive change and reset');
  } finally {await browser.close();}
}
for (const populated of [false,true]) {
  if (populated) await prepare();
  const label=populated?'linked':'empty';
  const project=path(label);
  const shots=[];
  const inputs=briefs(populated);
  for (const {id,goal,category,checks,request} of inputs) {
    const stem=label+'-'+id;
    save(stem+'.request',request);
    const run=createRuntime({project:path('build-'+stem),output:dir,libraries:populated?new Map([['archive',archive]]):new Map()});
    const start=Date.now();
    const validation=await run(op('validate',{intent:request.intent}));
    assert(validation.valid,JSON.stringify(validation.issues));
    const t=Date.now();
    const compiled=await run(request);
    const generationMs=Date.now()-t;
    assert.equal(compiled.strategy,populated?'COMPOSE':'GENERATE');
    assert.equal(compiled.resolved.length>0,populated);
    for (const cap of checks) assert(compiled.capabilities.includes(cap),id+' needs '+cap);
    await run(op('export',{ref:compiled.ref,name:stem}));
    const imported=await SceneLibrary.importPack(project,path(stem+'.tscene'));
    assert.equal(imported.ref,compiled.ref);
    const out=compiled.usage.frames;
    const at=id==='rain'?out-2:Math.floor(out*.54);
    shots.push({ref:compiled.ref,in:0,out,overlap:0});
    if (id==='interference'&&populated) {
      await run(op('interactive',{ref:compiled.ref,name:'interference'}));
      await interaction(path('interference.html'));
    }
    const result={id,category,goal,label,ref:compiled.ref,checks,usage:compiled.usage,resolved:compiled.resolved,
      requestBytes:bytes(request),validationMs:t-start,generationMs,at};
    report.cases.push(result);
    console.log(stem,compiled.usage.nodes,generationMs);
  }
  const timeline={version:1,shots};
  // Use the project renderer for reproducible full-resolution PNG references.
  const png=[];
  let first=0;
  for(const c of report.cases.filter(c=>c.label===label)) {
    const name=label+'-'+c.id+'.png';
    const {report:preview}=await renderProject(project,timeline,path(name),{frame:first+c.at,full:true});
    c.previewHash=preview.sha256;
    png.push(path(name));first+=c.usage.frames;
  }
  ff(...png.flatMap(x=>['-i',x]),'-filter_complex',
    png.map((_,i)=>'['+i+':v]scale=480:270[v'+i+']').join(';')+';'+
    png.map((_,i)=>'[v'+i+']').join('')+'xstack=inputs=8:layout=0_0|480_0|0_270|480_270|0_540|480_540|0_810|480_810',
    '-frames:v','1',path(label+'.png'));
  save('benchmark',report);
  if (process.argv.includes('--stills')) continue;
  const cold=await movie(project,label,timeline);
  if (populated) {
    const warm=await movie(project,'cached',timeline);
    assert.equal(warm.cache.drawn,0);
    assert.equal(cold.sha256,warm.sha256);
    const patch={version:1,base:shots[7].ref.split('@')[1],set:{offset:3.142}};
    const edited=await createRuntime({project})(op('adapt',{ref:shots[7].ref,patch}));
    const change=structuredClone(timeline);
    change.shots[7].ref=edited.ref;
    report.adapt={patchBytes:bytes(patch),requestBytes:report.cases.at(-1).requestBytes};
    save('phase.patch',patch);
    const partial=await movie(project,'edited',change);
    assert.equal(partial.cache.drawn,60);
    assert.notEqual(cold.sha256,partial.sha256);
    report.checks.push('identical warm encode','targeted single-shot edit');
  }
}
report.finish=Date.now();
save('benchmark',report);
console.log('PASS',dir);
