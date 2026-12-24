import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,writeFileSync,statSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {story,actor} from './beacon.mjs';
import {createRuntime} from '../src/graph/runtime.js';
import {renderProject} from '../tools/project-render.mjs';
import {SceneLibrary} from '../src/scene/library.js';

mkdirSync('output',{recursive:true});
const dir=mkdtempSync('output/director-');
console.log(dir);
const path=name=>join(dir,name);
const project=path('project');
const run=createRuntime({project,output:dir});
const call=(op,body)=>run({version:1,op,...body});
const save=(name,value)=>writeFileSync(path(name+'.json'),JSON.stringify(value,null,2)+'\n');
const bench={start:Date.now(),movies:[],memory:[],cacheMiB:1536};
const ff=(...args)=>execFileSync(process.env.TARANOXA_FFMPEG||'ffmpeg',['-nostdin','-n','-v','error',...args],{windowsHide:true});
function checkpoint(label) {
  const lib=new SceneLibrary(project);
  try {
    const size=p=>statSync(p,{throwIfNoEntry:false})?.size??0;
    bench.memory.push({label,...lib.stats(),dbBytes:size(join(project,'.taranoxa.sqlite')),
      cacheBytes:size(join(project,'.render-cache','frames-v1.sqlite'))});
  } finally {lib.close();}
  save('benchmark',bench);
}
const {ref}=await call('generate',{id:'mira',character:actor});
await call('promote',{ref,spec:{name:'Mira fox',kind:'character',select:{id:'traveler'},tags:['fox','amber'],author:'local demo'}});
checkpoint('stock');
let start=performance.now();
for(let i=0;i<5;i++) await call('rank',{criteria:story.story.slots[0].criteria});
bench.meanRetrievalMs=(performance.now()-start)/5;
const initial=structuredClone(story);
initial.story.beats[3].overrides={caption:{size:13}};
save('story.request',initial);
start=performance.now();
const original=await run(initial);
bench.generationMs=performance.now()-start;
bench.plan=original.cost;
assert.equal(original.choices[0].decision,'reuse');
assert.equal(original.cost.frames,900);
save('original',original);
checkpoint('original');
console.log('Generation',bench.generationMs,bench.plan);
const shot=3,frame=526;
const before=await call('diagnose',{cut:original.cut,shot});
assert(before.hints.some(h=>h.code==='small-type'));
const {report:preview}=await renderProject(project,original.timeline,path('before.png'),{frame,full:true});
bench.preview=preview.sha256;
const patch={nodes:{caption:{size:28}}};
const dry=await call('revise',{cut:original.cut,shot,patch,dryRun:true});
assert(!dry.diff.after.some(h=>h.code==='small-type'));
start=performance.now();
const fixed=await call('revise',{cut:original.cut,shot,patch});
bench.revisionMs=performance.now()-start;
const alternate=await call('revise',{cut:fixed.cut,shot:5,patch:{nodes:{caption:{text:'The beacon answered across the water.'}}}});
assert.equal((await call('rollback',{cut:alternate.cut})).cut,fixed.cut);
save('fixed',fixed);save('alternate',alternate);
save('revision',{before,patch,diff:fixed.diff,rollback:fixed.cut});
for (const [i,s] of fixed.timeline.shots.entries()) {
  if (i!==shot) assert.deepEqual(s,original.timeline.shots[i]);
  await call('export',{ref:s.ref,name:'beat-'+i});
}
bench.packBytes=readdirSync(dir).filter(s=>s.endsWith('.tscene')).reduce((n,f)=>n+statSync(path(f)).size,0);
save('timeline',fixed.timeline);
checkpoint('revisions');
async function movie(name,cut) {
  const start=Date.now();
  const {report:r}=await renderProject(project,cut.timeline,path(name+'.mp4'),{cacheMiB:bench.cacheMiB});
  const end=Date.now();
  assert.deepEqual(r.quality.lowContrast,[]);
  const result={name,start,end,elapsedMs:end-start,cache:r.cache,frames:r.frames,timing:r.timing,sha256:r.sha256};
  bench.movies.push(result);
  console.log(name,result.elapsedMs,r.cache);
  checkpoint(name);
  return result;
}
if (process.argv.includes('--stills')) {
  for(let i=0;i<6;i++) await renderProject(project,fixed.timeline,path('beat-'+i+'.png'),{frame:i*150+75,full:true});
} else {
  const cold=await movie('cold',original);
  const revised=await movie('beacon',fixed);
  assert.equal(revised.cache.hits,750);
  assert.notEqual(cold.sha256,revised.sha256);
  const warm=await movie('warm',fixed);
  assert.equal(warm.cache.hits,900);
  assert.equal(warm.sha256,revised.sha256);
  assert.equal((await movie('variant',alternate)).cache.drawn,150);
  ff('-i',path('beacon.mp4'),'-vf',"select='eq(mod(n,150),76)',scale=576:324,tile=2x3",'-frames:v','1',path('beacon.png'));
  ff('-i',path('beacon.mp4'),'-vf',"select='eq(n,526)'",'-frames:v','1',path('after.png'));
}
bench.finish=Date.now();
checkpoint('complete');
console.log('PASS',dir);
