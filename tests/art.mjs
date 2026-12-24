import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {stories,actor} from './art-stories.mjs';
import {createRuntime} from '../src/graph/runtime.js';
import {renderProject} from '../tools/project-render.mjs';
mkdirSync('output',{recursive:true});
const root=mkdtempSync('output/art-');
console.log(root);
const benchmark={scenes:{},movies:[]};
const stills=process.argv.includes('--stills');
const frames={contact:[56,119,166,201],estuary:[22,156],lesson:[54,140],mira:[72,222,372,522,672,822]};
const out=f=>join(root,f),save=(f,obj)=>writeFileSync(out(f+'.json'),JSON.stringify(obj,null,2)+'\n');
const ff=(...args)=>execFileSync(process.env.TARANOXA_FFMPEG||'ffmpeg',['-v','error','-nostdin','-n',...args],{windowsHide:true});
for(const key of ['estuary','contact','lesson','mira','draft']) {
  if(process.argv[2]&&process.argv[2]!=='--stills'&&process.argv[2]!==key)continue;
  if (key==='draft'&&stills) continue;
  const req=structuredClone(stories[key==='draft'?'estuary':key]);
  if (key==='draft') req.story.shared.art.quality='draft';
  const project=out(key),run=createRuntime({project,output:root});
  const call=(op,args)=>run({version:1,op,...args});
  if(key==='mira') {
    const {ref}=await call('generate',{id:'mira',character:actor});
    await call('promote',{ref,spec:{name:'Mira fox',kind:'character',select:{id:'traveler'},tags:['fox','amber'],author:'local demo'}});
  }
  save(key+'.request',req);
  const start=Date.now(),cut=await run(req);
  save(key+'.cut',cut);
  benchmark.scenes[key]={ms:Date.now()-start,...cut.cost};
  console.log(key,benchmark.scenes[key],cut.beats.map(b=>b.hints.map(h=>h.code)));
  for(const [i,shot] of cut.timeline.shots.entries()) await call('export',{ref:shot.ref,name:key+'-'+i});
  if(stills) {
    for(const f of frames[key]) {
      await renderProject(project,cut.timeline,out(key+f+'.png'),{frame:f,full:true});
      console.log(key,f);
    }
    continue;
  }
  async function movie(name,version) {
    const start=Date.now();
    const {report}=await renderProject(project,version.timeline,out(name+'.mp4'),{cacheMiB:1536});
    const end=Date.now();
    const {cache,timing,quality,sha256,frames}=report;
    benchmark.movies.push({name,start,end,ms:end-start,frames,cache,timing,sha256,lowContrast:quality.lowContrast});
    console.log(name,end-start,cache);
    save('benchmark',benchmark);
    return report;
  }
  const cold=await movie(key,cut);
  const samples=frames[key]??frames.estuary;
  ff('-i',out(key+'.mp4'),'-vf',"select='"+samples.map(i=>'eq(n,'+i+')').join('+')+"',scale=576:324,tile=2x"+samples.length/2,'-frames:v','1',out(key+'.png'));
  if(key==='contact') {
    const warm=await movie('warm',cut);
    assert.equal(warm.sha256,cold.sha256);
    const patch={nodes:{seed:{color:'#dafff1'}}};
    const revision=await call('revise',{cut:cut.cut,shot:1,patch,watch:['pupil','seed']});
    save('reaction',revision);
    assert.equal((await movie('reaction',revision)).cache.hits,120);
  }
}
console.log('PASS',root);
