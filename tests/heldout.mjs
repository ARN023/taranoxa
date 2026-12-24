import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {createRuntime} from '../src/graph/runtime.js';
import {renderProject} from '../tools/project-render.mjs';
import {SceneLibrary} from '../src/scene/library.js';
import {sha256} from '../src/scene/assets.js';

const read=name=>readFileSync('examples/'+name);
const sample=name=>JSON.parse(read('heldout/'+name+'.json'));
const entries=sample('briefs');
const baseline=sample('freeze');
const frozen=Object.entries(baseline.files).every(([path,hash])=>sha256(readFileSync(path))===hash);
if (process.argv.includes('--frozen')&&!frozen) throw new Error('Frozen implementation changed');
mkdirSync('output',{recursive:true});
const dir=mkdtempSync('output/heldout-');
console.log(dir,'frozen',frozen);
const file=n=>join(dir,n);
const op=(op,args)=>({version:1,op,...args});
const save=(n,o)=>writeFileSync(file(n+'.json'),JSON.stringify(o,null,2)+'\n');
const archive=file('archive');
const report={frozen,baseline:baseline.digest,results:[],renders:[],authorship:'isolated Codex evaluator briefs, implementation agent authored JSON',independentHumanReview:false};
for (const mode of ['empty','populated']) {
  const stock=mode==='populated';
  if (stock) {
    const resources=new Map(['ridge.png','pennant.glb'].map(n=>read('graph/'+n)).map(b=>[sha256(b),b]));
    const catalog=createRuntime({project:archive,resources});
    const {ref}=await catalog(JSON.parse(read('graph/trail.request.json')));
    for(const [name,kind,select] of [['glow','fragment',{layer:0,index:1}],['day','fragment',{layer:0,index:2}],['wood','material',{name:'timber'}]]) {
      await catalog(op('promote',{ref,spec:{kind,select,name,author:'local evaluation'}}));
    }
  }
  const shots=[],project=file(mode),sampleFrames=[];
  let total=0;
  for(const brief of entries) {
    const {id}=brief;
    const source=sample(id);
    const intent=stock&&source.linked?source.linked:source.empty;
    const run=createRuntime({project:file(mode+'-'+id),output:dir,libraries:stock?new Map([['archive',archive]]):new Map()});
    let contextBytes=0;
    async function ask(req) {
      const answer=await run(req);
      contextBytes+=Buffer.byteLength(JSON.stringify([req,answer]));
      return answer;
    }
    const result={id,mode,goal:brief.goal,criteria:brief.criteria};
    report.results.push(result);
    try {
      await ask(op('schema'));
      if (stock) await ask(op('components',{library:'archive'}));
      const check=await ask(op('validate',{intent}));
      if (!check.valid) throw new Error(JSON.stringify(check.issues));
      const built=await ask(op(intent.imports?'compose':'generate',{id,intent}));
      const diagnosis=await ask(op('diagnose',{ref:built.ref}));
      const name=mode+'-'+id;
      await ask(op('export',{ref:built.ref,name}));
      await SceneLibrary.importPack(project,file(name+'.tscene'));
      if (id==='rewind'&&stock) await ask(op('interactive',{ref:built.ref,name:'rewind'}));
      const out=check.usage.frames;
      shots.push({ref:built.ref,in:0,out,overlap:0});
      sampleFrames.push(total+1,total+Math.floor(out*.56),total+out-1);
      total+=out;
      Object.assign(result,{ok:true,ref:built.ref,reused:built.resolved.length,usage:check.usage,hints:diagnosis.hints});
    } catch(e) {result.ok=false;result.error=e.message;console.log('FAIL',id,e.message);}
    result.contextBytes=contextBytes;
    save('results',report);
  }
  const timeline={version:1,shots};
  save(mode,timeline);
  console.log(mode,shots.length,total);
  if (process.argv.includes('--validate')||!shots.length) continue;
  const start=Date.now();
  const {report:r}=await renderProject(project,timeline,file(mode+'.mp4'),{full:true});
  report.renders.push({mode,frames:r.frames,ms:Date.now()-start,sha256:r.sha256,lowContrast:r.quality.lowContrast});
  save('results',report);
  const vf="select='"+sampleFrames.map(n=>'eq(n,'+n+')').join('+')+"',scale=352:198,tile=3x"+shots.length;
  execFileSync(process.env.TARANOXA_FFMPEG||'ffmpeg',['-nostdin','-n','-v','error','-i',file(mode+'.mp4'),'-vf',vf,'-frames:v','1',file(mode+'.png')],{windowsHide:true});
}
if (report.results.some(r=>!r.ok)) process.exitCode=1;
else console.log('PASS',dir);
