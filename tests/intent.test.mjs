import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {createRuntime} from '../src/graph/runtime.js';
import {createCompiler} from '../src/graph/compiler.js';
import {SceneLibrary} from '../src/scene/library.js';
import {sha256} from '../src/scene/assets.js';
import {sampleGraph} from '../src/graph/sample.js';
import {walkPose} from '../src/graph/motion.js';
import {decodePack} from '../src/scene/pack.js';

const op=(op,rest={})=>({version:1,op,...rest});
const root=t=>{
  const dir=mkdtempSync(join(tmpdir(),'intent-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3}));
  return dir;
};
const dot={kind:'shape',shape:'circle',id:'dot',props:{radius:10},at:[120,180]};
const plan={subjects:[dot],seconds:1};
const make=(id,intent=plan)=>op('generate',{id,intent});
const read=n=>readFileSync('examples/graph/'+n);

test('schema and compiler share primitives, high-level relationships, groups, camera and timeline',async()=>{
  const run=createRuntime();
  const brief=await run(op('schema'));
  assert(JSON.stringify(brief).length<1700);
  const compile=createCompiler(new Map([['ruby',()=>({type:'sphere',color:'#dd3333'})]]));
  const {scene}=compile.intent({controls:{gain:[2,1,3,.1]},subjects:[
    {kind:'shape',shape:'ruby',id:'red',at:[2,0,1],actions:[{type:'float',amount:'gain'}]},
    {kind:'group',id:'group',relative:{to:'red',offset:[3,1,0]},children:[
      {kind:'shape',shape:'box',id:'children',layout:{type:'grid',count:6,columns:3}}]},
    {...dot,window:[.1,.8]}],camera:{focus:'group'},overrides:{dot:{x:95}}});
  const [world,plane]=sampleGraph(scene,0);
  assert.equal(world.camera.tx,5);
  assert.equal(world.nodes.at(-1).children[0].children.length,6);
  assert.equal(plane.nodes[0].opacity,0);
  assert.equal(plane.nodes[0].x,95);
  assert.equal(sampleGraph(scene,25)[1].nodes[0].opacity,1);
  assert.throws(()=>compile.intent({subjects:[{id:'ghost',kind:'dragon'}]}),/Unsupported concept/);
  assert.throws(()=>compile.intent({...plan,budget:{nodes:1}}),/budget/);
});

test('validate, targeted repair, extension, reuse and adaptation preserve originals',async t=>{
  const project=root(t),run=createRuntime({project});
  const intent={subjects:[{...dot,kind:'unavailable'}]};
  const feedback=await run(op('validate',{intent}));
  assert.equal(feedback.valid,false);
  assert.deepEqual(feedback.issues[0].path,['subjects',0]);
  const fix=op('repair',{id:'a',intent,base:feedback.base,edits:[{path:['subjects',0,'kind'],value:'shape'}]});
  await assert.rejects(run({...fix,base:'stale'}));
  await assert.rejects(run({...fix,edits:[{path:['__proto__','polluted'],value:1}]}));
  const a=await run(fix);
  assert.equal(a.strategy,'REPAIR');
  const b=await run(op('extend',{ref:a.ref,id:'b',intent:{subjects:[{...dot,id:'green',at:[400,240]}]}}));
  assert.equal(b.parent,a.ref.split('@')[1]);
  assert.equal((await run(op('inspect',{ref:a.ref}))).scene.graph.layers.length,1);
  const c=await run(op('adapt',{ref:b.ref,patch:{version:1,base:b.ref.split('@')[1],nodes:{green:{y:42}}}}));
  assert.equal(c.strategy,'ADAPT');
  assert.equal((await run(op('reuse',{ref:c.ref}))).ref,c.ref);
  const invalid=await run(op('validate',{intent:{...plan,subjects:[{...dot,props:{radius:['/',1,['-','t',.1]]}}]}}));
  assert.equal(invalid.issues[0].stage,'sample');
});

test('opt-in SQLite promotions link closures, selective assets, attribution, cross-library search and pack replay',async t=>{
  const dir=root(t),project=join(dir,'stock');
  const resources=new Map(['pennant.glb','ridge.png'].map(read).map(b=>[sha256(b),b]));
  const stock=createRuntime({project,resources});
  const {ref}=await stock(JSON.parse(read('trail.request.json')));
  assert.deepEqual(await stock(op('components')),{results:[]});
  const add=(kind,name,select)=>stock(op('promote',{ref,spec:{kind,name,select,tags:['trip'],author:'artist',license:'NOASSERTION'}}));
  const pine=await add('environment','pine',{name:'pine',space:'3d'});
  await assert.rejects(add('environment','wrong',{name:'pine',space:'2d'}),/coordinate space/);
  assert.equal((await add('environment','pine',{space:'3d',name:'pine'})).inserted,false);
  assert.equal(pine.assets.length,0);
  const banner=await add('fragment','flag',{layer:1,index:31});
  assert.equal(banner.assets.length,2);
  const local=createRuntime({project:join(dir,'destination'),libraries:new Map([['stock',project]]),output:dir});
  const imports=[{library:'stock',kind:'environment',query:'pine',as:'plant'},
    {library:'stock',kind:'fragment',digest:banner.digest,as:'cloth'}];
  const request=op('compose',{id:'garden',intent:{seconds:1,imports,subjects:[
    {kind:'piece',id:'oak',from:'plant'},{kind:'piece',id:'banner',from:'cloth',values:{wind:.75}}]}});
  const composed=await local(request);
  const isolated=await local(op('extract',{id:'individual',library:'stock',digest:pine.digest}));
  const projection=(await local(op('inspect',{ref:isolated.ref}))).scene;
  assert(!JSON.stringify(projection).includes('stepHeight'));
  assert.equal(projection.graph.credits[0].digest,pine.digest);
  assert.equal(isolated.assets.length,0);
  await local(op('export',{ref:isolated.ref,name:'pine'}));
  const isolatedRun=createRuntime({project:join(dir,'single'),packs:new Map([['pine',join(dir,'pine.tscene')]])});
  const imported=await isolatedRun(op('import',{pack:'pine'}));
  assert.deepEqual((await isolatedRun(op('components'))).results,[]);
  const replay=await isolatedRun(op('promote',{ref:imported.ref,spec:isolated.spec}));
  assert.equal(replay.kind,'environment');
  assert.equal(composed.assets.length,2);
  const {scene}=await local(op('inspect',{ref:composed.ref}));
  assert.deepEqual(scene.params,{seconds:1,tone:'custom',banner_wind:.75});
  assert.equal(scene.graph.credits.length,2);
  assert.equal((await local(op('components',{library:'stock',query:'trip'}))).results.length,2);
  await local(op('export',{ref:composed.ref,name:'garden'}));
  const path=join(dir,'garden.tscene');
  const pack=await decodePack(readFileSync(path));
  assert(pack.manifest.requires.includes('credits-v1'));
  const other=createRuntime({project:join(dir,'other'),packs:new Map([['shared',path]])});
  assert.equal((await other(op('import',{pack:'shared'}))).ref,composed.ref);
  await assert.rejects(other(op('import',{pack:'../garden.tscene'})));
  const db=new SceneLibrary(project);
  try {db.review(ref,{review:'rejected'});} finally {db.close();}
  await assert.rejects(local(request),/No compatible/);
  assert.equal((await other(op('reuse',{ref:composed.ref}))).ref,composed.ref);
});

test('independent actor controls, walk IK on inclined ground, arbitrary seek and animation blend',async t=>{
  const run=createRuntime({project:root(t)});
  const {ref}=await run(op('generate',{id:'hare',character:{species:'hare',seconds:1}}));
  const {digest}=await run(op('promote',{ref,spec:{name:'runner',kind:'character',select:{id:'traveler'}}}));
  const response=await run(op('compose',{id:'pair',intent:{seconds:1,imports:[{digest,kind:'character',as:'hare'}],
    subjects:[.6,1.4].map((cadence,i)=>({id:'hero'+i,kind:'piece',from:'hare',values:{cadence},at:[i,0,0],
      actions:[{type:'blend',axis:'rx',from:0,to:.2,weight:'u'}]}))}}));
  const {scene}=await run(op('inspect',{ref:response.ref}));
  assert.equal(scene.params.hero0_cadence,.6);
  assert.equal(scene.params.hero1_cadence,1.4);
  const frame=sampleGraph(scene,29);
  sampleGraph(scene,0);
  assert.deepEqual(frame,sampleGraph(scene,29));
  assert.equal(frame[0].nodes.at(-1).rx,.2);
  for(const grade of [-.3,.2]) for(let i=0;i<=60;i++) {
    const p=walkPose({grade,length:.4,cadence:1,stride:.81,lift:.14},i/120);
    const y=p.Height-.4*(Math.cos(p.HipL)+Math.cos(p.HipL+p.KneeL));
    assert(Math.abs(y+grade*p.Distance-grade*.81/4)<1e-8);
  }
});

test('compact inputs cannot bypass graph limits, permission checks or action allowlists',async t=>{
  const run=createRuntime({project:root(t),allow:['validate','schema']});
  await assert.rejects(run(make('blocked')));
  assert.deepEqual((await run(op('schema'))).actions,['schema','validate']);
  for(const subject of [{...dot,actions:[{type:'exec'}]},{...dot,layout:{type:'ring',count:100000}},
      {...dot,props:{src:'data:'}},{kind:'land',id:'h',options:{grade:9}},
      {kind:'shape',shape:'js',id:'xx'},{...dot,relative:{to:'dot'}},
      {...dot,window:[1,0]},{...dot,actions:[{type:'spin',script:'no'}]}]) {
    assert.equal((await run(op('validate',{intent:{subjects:[subject]}}))).valid,false);
  }
});

test('every promoted role can be isolated, exported and read without unrelated layers',async t=>{
  const project=root(t);
  const flag=read('pennant.glb'),asset=sha256(flag);
  const run=createRuntime({project,resources:new Map([[asset,flag]])});
  const actor=await run(op('generate',{id:'puppet',character:{species:'fox',seconds:1}}));
  const model=await run(make('banner',{seconds:1,subjects:[{kind:'shape',shape:'model',id:'pole',
    props:{asset,clipTime:'t',id:'flag'}}]}));
  const marker=await run(make('marker',{seconds:1,subjects:[{...dot,actions:[{type:'float',amount:15}]}]}));
  const roles=[
    [actor,'character',{id:'traveler'}],[actor,'skeleton',{id:'traveler'}],
    [actor,'camera',{layer:1}],[actor,'lighting',{layer:1}],
    [actor,'material',{name:'wool'}],[actor,'texture',{name:'wool'}],
    [actor,'behavior',{name:'step'}],[model,'clip',{id:'flag'}],
    ...['science','education','geometry','environment','fragment','path'].map(kind=>[marker,kind,{id:'dot'}]),
  ];
  for(const [{ref},kind,select] of roles) {
    const {digest}=await run(op('promote',{ref,spec:{kind,name:kind,select}}));
    const single=await run(op('extract',{digest,id:kind}));
    await run(op('export',{ref:single.ref,name:kind}));
    const {scene}=await decodePack(readFileSync(join(project,kind+'.tscene')));
    assert.equal(scene.graph.layers.length,1);
    assert.equal(scene.graph.credits[0].kind,kind);
    assert.equal(single.assets.length,kind==='clip'?1:0);
  }
});
