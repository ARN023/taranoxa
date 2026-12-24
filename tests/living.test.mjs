import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {createCompiler} from '../src/graph/compiler.js';
import {sampleGraph} from '../src/graph/sample.js';
import {decodePack} from '../src/scene/pack.js';
import {createRuntime} from '../src/graph/runtime.js';
import {diagnose} from '../src/graph/diagnose.js';
import {bake} from '../src/graph/dynamics.js';

const build=createCompiler();
const floor={id:'base',size:[10,.5,8],at:[0,-.25,0]};
const drop={id:'ball',mass:1,radius:.6,at:[0,3,0],material:'shell',bounce:.1};
const options={seconds:3,bodies:[floor,drop],impulses:[{id:'ball',time:.2,force:[.5,0,0]}]};
const sim={kind:'simulation',id:'test',options};
const intent={art:{world:{biome:'forest',wind:0,seed:29},finish:'standard'},seconds:3,
  materials:{shell:{finish:'polished'}},subjects:[sim]};
const pose=(s,f)=>sampleGraph(s,f).find(l=>l.space==='3d').nodes.at(-1).children[1];
test('production poses survive seeking and recompile',()=>{
  const s=build.intent(intent).scene;
  const end=pose(s,89);
  assert(Math.abs(end.y-.6)<.002);
  assert.equal(pose(s,0).y,3);
  assert(end.x>.1);
  assert.deepEqual(pose(s,89),end);
  assert.deepEqual(s,build.intent(intent).scene);
  assert(diagnose(s).hints.some(h=>h.code==='still-vegetation'));
  const target=s.graph.layers.at(-1).nodes.at(-1).children[1];
  target.bake[0][7]=0;
  assert.throws(()=>build(s),/baked/);
});
test('invalid worlds and unbounded or conflicting simulations are rejected',()=>{
  for(const world of [{detail:2},{seed:.7},{biome:'unknown'},{shader:'code'},{wind:-1},{light:'sunset'}])
    assert.throws(()=>build.intent({...intent,art:{world}}));
  for(const invalid of [{seconds:21},{bodies:Array(19).fill(floor)},{bodies:[floor,floor]},
    {joints:[{kind:'rope',a:'base',b:'ball'}]},{gravity:[0,-100,0]},{impulses:[{id:'base',force:[1,0,0],time:0}]}])
    assert.throws(()=>build.intent({...intent,subjects:[{...sim,options:{...options,...invalid}}]}));
  for(const subjects of [[sim,{...sim,id:'other'}],[{...sim,actions:[{type:'spin'}]}]])
    assert.throws(()=>build.intent({...intent,subjects}));
});
test('spring, lock, hinge and moving platform use prescribed constraints',()=>{
  const a={id:'a',at:[0,3,0],radius:.1},b={id:'b',at:[0,2,0],mass:1,radius:.16,velocity:[1,0,0]};
  for(const kind of ['spring','lock','hinge']){
    const [_,node]=bake({seconds:2,bodies:[a,b],joints:[{kind,a:'a',b:'b',pb:[0,1,0],length:2}]});
    const [,x,y]=node.bake.at(-1);
    if(kind==='spring')assert(y<14000);
    else assert(Math.abs(Math.hypot(x,y-30000)-10000)<100);
  }
  const [k]=bake({seconds:1,bodies:[{...a,kinematic:true,velocity:[1,0,0]}]});
  assert.equal(k.bake.at(-1)[1],10000);
});
test('SQLite promotes direction and reusable solver configuration, replays ScenePack offline',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'living-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3}));
  const runtime=createRuntime({project:join(dir,'a'),output:dir});
  const run=(op,data)=>runtime({version:1,op,...data});
  const {ref}=await run('generate',{id:'test',intent});
  const imports=[];
  for(const kind of ['direction','simulation']){
    const {digest}=await run('promote',{ref,spec:{name:kind,kind,select:{},license:'NOASSERTION',author:'test'}});
    imports.push({kind,digest,as:kind});
    const item=await run('extract',{digest,id:'only'+kind});
    assert(item.ref);
  }
  const repeated=await run('compose',{id:'replay',intent:{seconds:3,imports,subjects:[{kind:'simulation',from:'simulation',id:'play'}]}});
  await run('export',{ref:repeated.ref,name:'tested'});
  const path=join(dir,'tested.tscene');
  const {scene,manifest}=await decodePack(readFileSync(path));
  for(const cap of ['simulation-v1','baked-motion-v1','world-v1'])assert(manifest.requires.includes(cap));
  const other=createRuntime({project:join(dir,'b'),packs:new Map([['input',path]])});
  assert.equal((await other({version:1,op:'import',pack:'input'})).ref,repeated.ref);
  assert.equal(scene.graph.credits.length,2);
  assert.equal(scene.graph.direction.world.seed,29);
  assert.equal(pose(scene,65).x,pose(build.intent(intent).scene,65).x);
});

test('Studio accepts two directed scenes, with local world and baked motion',async t=>{
  const {build:assemble,instructions}=await import('../workbench/directed.mjs');
  const {brief}=await import('../workbench/film.mjs');
  const book=brief({mode:'director',concept:'Surface and gravity',ratio:'16:9',style:'jade',seconds:10,provider:'ChatGPT'});
  const dir=mkdtempSync(join(tmpdir(),'direct-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3}));
  const run=createRuntime({project:dir});
  const input=JSON.parse(readFileSync(new URL('../examples/living-film.json',import.meta.url)));
  const ask=(op,data)=>run({version:1,op,...data});
  const guide=instructions(book,[],'',false);
  for(const key of ['simulation','biome','gravity'])assert(guide.includes(key));
  let sequence=0;
  const {refs}=await assemble(input,book,[],[],ask,()=>'environment'+(++sequence));
  assert.equal(refs.length,2);
  const a=await ask('inspect',{ref:refs[0]}),b=await ask('inspect',{ref:refs[1]});
  assert.equal(a.scene.graph.direction.world.biome,'meadow');
  assert.equal(b.scene.graph.simulation.bodies[2].id,'drive');
});
