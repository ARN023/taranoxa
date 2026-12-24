// Integration fixture. Neither the renderer nor compiler has a gallery profile.
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createRuntime} from '../src/graph/runtime.js';
import {SceneLibrary} from '../src/scene/library.js';
import {renderProject} from '../tools/project-render.mjs';

mkdirSync('output',{recursive:true});
const dir=mkdtempSync('output/gallery-');
console.log(dir);
const path=name=>join(dir,name);
const op=(op,args)=>({version:1,op,...args});
const sources=[
  ['assembly','geometry','linkage',{layer:1,index:3}],
  ['helix','science','helix',{layer:1,index:3}],
  ['solar','education','orbits',{layer:1,index:5}],
  ['fox','character','explorer',{id:'traveler'}],
];
const libraries=new Map(),imports=[],promotions=[];
for (const [name,kind,as,select] of sources) {
  const project=path(name);
  const catalog=createRuntime({project});
  libraries.set(name,project);
  const file=name==='fox'?'fox.request':name;
  const input=JSON.parse(readFileSync('examples/graph/'+file+'.json'));
  const {ref}=await catalog(name==='fox'?input:op('generate',{id:name,scene:input}));
  const spec={kind,name:as,select,author:'local evaluation',license:'NOASSERTION',tags:['exhibit']};
  const piece=await catalog(op('promote',{ref,spec}));
  promotions.push({library:name,ref,spec,digest:piece.digest});
  imports.push({library:name,kind,as,query:as});
}
const project=path('hall');
const run=createRuntime({project,libraries,output:dir});
const platforms=[-3.28,0,3.28].map((x,i)=>{
  const color=['#ff966a','#4cffee','#c7a3ff'][i];
  return {type:'group',x,z:-1,children:[
    {type:'cylinder',radius:1.36,height:.38,y:.2,color:'#253253',roughness:.23,metalness:.54},
    {type:'cylinder',radius:1.375,height:.034,y:.32,color,unlit:true},
    {type:'torus',radius:1.22,tube:.014,rx:Math.PI/2,y:.401,color,unlit:true},
    {type:'torus',radius:1.55,tube:.014,y:2,z:-1.75,color,unlit:true},
    {type:'point',y:1.4,z:.28,intensity:2.4,color},
    {type:'cylinder',radius:1.36,height:.028,y:.389,color:'#536081',roughness:.42},
  ]};
});
const text=(x,y,text,size,color,weight=600)=>({type:'text',x,y,text,size,weight,color});
const intent={seconds:5,seed:325,imports,sky:['#070d25','#39456e','#181e42'],
  camera:{span:6.34,target:[['*',.32,['-', 'u',.5]],1.93,0],distance:14,azimuth:-.085,sweep:.17,elevation:2.15},
  lighting:{ambient:1.26,key:3.5,rim:2.9,shadows:true},
  materials:{slate:{color:'#32436a',roughness:.35,metalness:.36,texture:{type:'checker',accent:'#cad1e0',tile:[7,6]}}},
  subjects:[
    {kind:'raw',id:'gallery',nodes:[
      {type:'box',y:-.08,w:22,h:.16,d:18,material:'slate'},
      {type:'box',y:2.5,z:-3.2,w:19,h:8,d:.12,color:'#141c3a'},
      {type:'box',repeat:41,x:['+',-8,['*',.4,'i']],z:-3.08,y:2.6,w:.032,h:6,d:.05,color:'#2d3e69'},
      {type:'box',x:0,y:.12,z:-3,w:19,h:.018,d:.09,color:'#8aa6ff',unlit:true},...platforms]},
    {kind:'piece',id:'engine',from:'linkage',values:{rate:2.66},at:[-3.28,1.93,-1],scale:.41},
    {kind:'piece',id:'coil',from:'helix',values:{rate:1.9,tilt:.22},at:[0,2.02,-1],scale:.42},
    {kind:'piece',id:'system',from:'orbits',values:{incline:.77},at:[3.28,1.96,-1],scale:.303},
    {kind:'shape',id:'sun',shape:'sphere',props:{radius:.155,unlit:true,color:'#ffcf65'},relative:{to:'system'}},
    {kind:'piece',id:'guest',from:'explorer',at:[['+',-2.22,['*',.631,['*','guest_stepDistance',['sin','guest_heading']]]],0,
      ['+',1.15,['*',.631,['*','guest_stepDistance',['cos','guest_heading']]]]],scale:.631,
      values:{cadence:1.49,stride:.84,heading:1.41}},
    {kind:'raw',id:'title',space:'2d',nodes:[
      text(52,58,'AFTER HOURS',28,'#ffe3bb',800),
      text(905,56,'MECHANICS   /   LIFE   /   SPACE',18,'#cad4f7'),
      {type:'rect',x:52,y:75,w:1176,h:1,color:'#fff6dc',opacity:.4},
      {type:'rect',x:52,y:75,w:['*',1176,'u'],h:2,color:'#ff8453'}]},
  ]};
const request=op('compose',{id:'gallery',intent});
const save=(name,data)=>writeFileSync(path(name+'.json'),JSON.stringify(data,null,2)+'\n');
save('gallery.request',request);save('sources',promotions);
const v=await run(op('validate',{intent}));
assert(v.valid,JSON.stringify(v.issues));
const result=await run(request);
assert.equal(result.resolved.length,4);
console.log('COMPOSE',result.usage);
save('resolution',result);
await run(op('export',{ref:result.ref,name:'museum'}));
const standalone=path('new');
const imported=await SceneLibrary.importPack(standalone,path('museum.tscene'));
assert.equal(imported.ref,result.ref);
const replay=createRuntime({project:standalone,output:dir});
const {scene}=await replay(op('inspect',{ref:result.ref}));
assert.equal(scene.graph.credits.length,4);
await replay(op('preview',{ref:result.ref,name:'museum',frame:67}));
await replay(op('interactive',{ref:result.ref,name:'museum'}));
if (!process.argv.includes('--stills')) {
  const timeline={version:1,shots:[{ref:result.ref,in:0,out:150,overlap:0}]};
  save('timeline',timeline);
  const {report}=await renderProject(standalone,timeline,path('museum.mp4'));
  assert.deepEqual(report.quality.lowContrast,[]);
  console.log('PASS',dir,report.frames,report.sha256);
}
