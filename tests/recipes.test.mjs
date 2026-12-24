import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createCompiler} from '../src/graph/compiler.js';
import {construct,recipeGuide as g} from '../src/graph/recipes.js';
import {createRuntime} from '../src/graph/runtime.js';
import {decodePack} from '../src/scene/pack.js';
import {sampleGraph} from '../src/graph/sample.js';
import {improves} from '../src/graph/refine.js';
const runIn=options=>{
  const run=createRuntime(options);
  return (op,args)=>run({version:1,op,...args});
};
const intent={recipes:g.recipes,subjects:[g.subject],stage:g.stage};
const recipe=parts=>({version:1,parts});
test('bounds include joints, parameterized rows, radial symmetry and ground contact',()=>{
  const item=construct(g.recipes.stack,{levels:5});
  assert.equal(item.bounds.lo[1],-.15);
  assert(Math.abs(item.bounds.hi[1]-2.18)<1e-6);
  const rotor=construct(recipe([{parts:[{box:[2,1,1],at:[2,0,0]}],spin:['z',1]}]));
  assert(rotor.bounds.hi[1]>3);
  const arch=construct(recipe([{ball:.1,radial:[8,1]}]));
  assert(arch.bounds.lo[0]<-1);
  const {scene}=createCompiler().intent({...intent,subjects:[g.subject,{...g.subject,id:'next',scale:2},
    {kind:'shape',shape:'sphere',id:'mark',relative:{to:'next',offset:[0,3,0]}}],
    stage:{order:['tower','next'],gap:.6}});
  const [a,b,m]=scene.graph.layers[0].nodes.slice(-3);
  assert(Math.abs(b.x-a.x-3.6)<1e-6);
  assert.equal(m.x,b.x);
  assert.equal(sampleGraph(scene,12)[0].nodes.at(-1).y,3.3);
  assert.deepEqual(sampleGraph(scene,12),sampleGraph(scene,12));
});
test('reject unsafe/unresolved/malformed construction even in dormant recipes',()=>{
  for(const part of [{ball:1,code:'eval'},{box:[1,1,1],on:['later','top']},{drum:[1,0]},
    {ball:1,row:['x',1.5,2]},{ball:['/',1,0]},{ball:'undeclared'},{ball:1,hoop:[3,1]},
    {ball:1,paint:'url'},{parts:[{ball:1,radial:[64,2]}],radial:[64,1]}]){
    assert.throws(()=>createCompiler().intent({...intent,recipes:{...g.recipes,bad:recipe([part])}}));
  }
  assert.throws(()=>construct(g.recipes.stack,{levels:36}));
  assert.throws(()=>construct(g.recipes.stack,{extra:2}));
  assert.throws(()=>createCompiler().intent({...intent,stage:{order:['tower','tower']}}));
  assert.throws(()=>createCompiler().intent({...intent,subjects:[{...g.subject,at:[0,0,0]}]}));
});
test('explicit promotion, parameter search, revision pinning, portable isolated recipe and source immutability',async()=>{
  const project=mkdtempSync(join(tmpdir(),'rules-'));
  const call=runIn({project});
  const {ref}=await call('generate',{id:'spire',intent});
  const original=await call('inspect',{ref});
  assert.equal((await call('rank',{criteria:{kind:'recipe'}})).decision,'generate');
  const spec={kind:'recipe',select:{name:'stack'},name:'Stack kit',author:'local',license:'NOASSERTION'};
  const {digest}=await call('promote',{ref,spec});
  assert.equal((await call('promote',{ref,spec})).inserted,false);
  for (const [levels,expected] of [[4,'reuse'],[3.5,'generate'],[78,'generate']]){
    assert.equal((await call('rank',{criteria:{kind:'recipe',query:'stack',requires:['box'],values:{levels}}})).decision,expected);
  }
  const extracted=await call('extract',{digest,id:'module'});
  await call('export',{ref:extracted.ref,name:'kit'});
  const pack=join(project,'kit.tscene');
  assert((await decodePack(readFileSync(pack))).manifest.requires.includes('recipe-v1'));
  const other=runIn({project:join(project,'other'),packs:new Map([['module',pack]])});
  const imported=await other('import',{pack:'module'});
  const entry=await other('promote',{ref:imported.ref,spec:extracted.spec});
  const revised=await other('compose',{id:'variant',intent:{subjects:[{...g.subject,values:{levels:9}}],stage:g.stage,
    imports:[{kind:'recipe',as:'stack',digest:entry.digest}]}});
  const {scene}=await other('inspect',{ref:revised.ref});
  assert.equal(scene.graph.credits.at(-1).digest,entry.digest);
  assert.equal(scene.graph.layers[0].nodes.at(-1).children[1].children[0].repeat,9);
  assert.deepEqual(await call('inspect',{ref}),original);
});
test('reject weak repairs, edge regressions or a loss in one sample',()=>{
  const a={signal:.05,coverage:.1,border:0,clipped:.01};
  const before={...a,samples:[a,a]};
  const b={...a,signal:.08,coverage:.15};
  assert(!improves(before,before));
  assert(improves(before,{...b,samples:[b,b]}));
  for(const bad of [{signal:.01},{border:90},{clipped:.2}])
    assert(!improves(before,{...b,samples:[b,{...b,...bad}]}));
});
