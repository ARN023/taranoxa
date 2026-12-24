// Human-directed follow-up to the contact sheet. Reuse the director cache.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createRuntime} from '../src/graph/runtime.js';
import {renderProject} from '../tools/project-render.mjs';

const root=process.argv[2];
const project=join(root,'project'),output=join(root,'final');
mkdirSync(output);
const run=createRuntime({project,output});
const call=(op,args)=>run({version:1,op,...args});
const save=(name,body)=>writeFileSync(join(output,name+'.json'),JSON.stringify(body,null,2)+'\n',{flag:'wx'});
const initial=JSON.parse(readFileSync(join(root,'fixed.json')));
let current=initial;
const changes=[];
for(const shot of [1,3]) {
  const {scene}=await call('inspect',{ref:initial.timeline.shots[shot].ref});
  const spark=scene.graph.layers.flatMap(l=>l.nodes).find(n=>n.id==='spark');
  const lift={keys:[[0,0],[.18,1],[.82,1],[1,0]],ease:'smooth'};
  const patch={nodes:{spark:{x:['+',spark.x,['*',.64,lift]],y:['+',spark.y,['*',.56,lift]]}}};
  current=await call('revise',{cut:current.cut,shot,patch,watch:['guide','spark']});
  changes.push({cut:current.cut,patch,diff:current.diff});
}
save('changes',changes);
save('timeline',current.timeline);
for(const [i,s] of current.timeline.shots.entries()) {
  if (![1,3].includes(i)) assert.deepEqual(s,initial.timeline.shots[i]);
  await call('export',{name:'beat-'+i,ref:s.ref});
}
const movie=join(output,'mira.mp4');
const {report}=await renderProject(project,current.timeline,movie,{cacheMiB:1536});
console.log(report.cache,report.timing,report.quality.lowContrast);
execFileSync(process.env.TARANOXA_FFMPEG||'ffmpeg',['-nostdin','-v','error','-n','-i',movie,'-vf',
  "select='eq(mod(n,150),76)',scale=576:324,tile=2x3",'-frames:v','1',join(output,'mira.png')],{windowsHide:true});
