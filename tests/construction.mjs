import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createSession} from '../src/graph/session.js';
import {renderProject} from '../tools/project-render.mjs';

mkdirSync('output',{recursive:true});
const root=mkdtempSync('output/construction-');
console.log(root);
const benchmark={scenes:{},movies:[]};
const out=f=>join(root,f);
const save=(f,obj)=>writeFileSync(out(f+'.json'),JSON.stringify(obj,null,2)+'\n');
const ff=(...args)=>execFileSync(process.env.TARANOXA_FFMPEG||'ffmpeg',['-v','error','-nostdin','-n',...args],{windowsHide:true});
for(const name of ['meridian','wind','sentinel']){
  const request=JSON.parse(readFileSync('examples/'+name+'.json'));
  const project=out(name),session=createSession({project,output:root});
  const call=(op,args)=>session.execute({version:1,op,...args});
  const t=Date.now(),original=await session.execute(request);
  const info=benchmark.scenes[name]={...original.cost,ms:Date.now()-t};
  save(name+'.cut',original);
  async function movie(label,cut){
    const start=Date.now();
    const {report}=await renderProject(project,cut.timeline,out(label+'.mp4'),{cacheMiB:1024});
    const end=Date.now(),{cache,timing,quality,sha256,frames}=report;
    benchmark.movies.push({name:label,start,end,ms:end-start,frames,cache,timing,sha256,lowContrast:quality.lowContrast});
    save('benchmark',benchmark);
    console.log(label,end-start,cache.drawn,cache.hits);
    if(label!=='warm')ff('-i',out(label+'.mp4'),'-vf',"select='eq(n,18)+eq(n,72)+eq(n,108)',scale=448:252,tile=3x1",'-frames:v','1',out(label+'.png'));
    return report;
  }
  const cold=await movie(name,original);
  let final=original;
  if(name==='meridian'){
    const start=Date.now();
    final=await call('refine',{cut:original.cut,shot:1,subject:'dial'});
    info.refineMs=Date.now()-start;
    save('revision',final);
    assert(final.applied);
    assert.deepEqual(final.diff.nodes,['post']);
    assert.equal(final.timeline.shots[0].ref,original.timeline.shots[0].ref);
    assert.equal((await call('rollback',{cut:final.cut})).cut,original.cut);
    const next=await movie('repaired',final);
    assert.equal(next.cache.hits,60);
    assert.notEqual(next.sha256,cold.sha256);
    assert.equal((await movie('warm',final)).sha256,next.sha256);
    ff('-i',out('meridian.png'),'-i',out('repaired.png'),'-filter_complex','vstack=inputs=2',out('compare.png'));
    ff('-i',out('meridian.mp4'),'-i',out('repaired.mp4'),'-filter_complex','[0:v]scale=640:360[a];[1:v]scale=640:360[b];[a][b]hstack=inputs=2','-crf','16',out('compare.mp4'));
    const repeat=await call('refine',{cut:final.cut,shot:1,subject:'dial',obstacle:'post'});
    assert(!repeat.applied&&repeat.cut===final.cut);
    save('unchanged',repeat);
  }
  const ref=final.timeline.shots.at(-1).ref;
  const key=name==='meridian'?'orbit':'vane';
  const promoted=await call('promote',{ref,spec:{kind:'recipe',name:key,select:{name:key},author:'local examples'}});
  save(name+'.recipe',promoted);
  await call('export',{ref,name});
  info.packBytes=statSync(out(name+'.tscene')).size;
  await session.close();
  save('benchmark',benchmark);
}
console.log('PASS',root);
