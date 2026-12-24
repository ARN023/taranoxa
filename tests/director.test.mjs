import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRuntime} from '../src/graph/runtime.js';
import {sampleGraph} from '../src/graph/sample.js';
import {decodePack,encodePack} from '../src/scene/pack.js';

function lab(t) {
  const project=mkdtempSync(join(tmpdir(),'director-'));
  t.after(()=>rmSync(project,{recursive:true,force:true,maxRetries:3}));
  const run=createRuntime({project});
  return {project,call:(op,args)=>run({version:1,op,...args})};
}
const dot={kind:'shape',id:'spot',shape:'circle',at:[['*',100,'t'],220],props:{radius:20}};
const shared={subjects:[dot]};
const story={shared,script:['Find the light','Follow'],beats:[{seconds:1},{seconds:1,overlap:5}]};
const id='sample';

test('preflight observes global limits, writes nothing and rejects unstructured script',async t=>{
  const {call,project}=lab(t);
  assert.equal((await call('plan',{story,id})).cost.frames,55);
  const jump={seconds:1,watch:['spot'],overrides:{spot:{x:1100}}};
  const report=await call('plan',{story:{...story,beats:[{seconds:1},jump]},id});
  assert.equal(report.continuity[0].code,'cut-screen-step');
  for (const change of [{script:'improvise'},{budget:{frames:54}},{budget:{bytes:1}},
    {beats:[{}, {requires:['missing']}]},{beats:[{overlap:2},{}]}])
    await assert.rejects(call('direct',{id,story:{...story,...change}}));
  assert.deepEqual(readdirSync(project),[]);
});

test('production clock survives a ScenePack round trip and agrees across a dissolve',async t=>{
  const {call}=lab(t);
  const {timeline}=await call('direct',{story,id});
  const [a,b]=await Promise.all(timeline.shots.map(async({ref})=>(await call('inspect',{ref})).scene));
  const packed=await decodePack(await encodePack('shot',b,new Map()));
  const x=(s,f)=>sampleGraph(s,f)[0].nodes[0].x;
  assert(x(a,25)>80);
  assert.equal(x(a,25),x(packed.scene,0));
  assert.equal(x(a,29),x(packed.scene,4));
});

test('small text repair is scoped, bounded, reversible and timing locked',async t=>{
  const {call}=lab(t);
  const first=await call('direct',{id,story:{...story,captions:{size:13}}});
  const req={cut:first.cut,shot:1};
  const diag=await call('diagnose',req);
  const patch=diag.hints.find(h=>h.code==='small-type').patch;
  const dry=await call('revise',{...req,patch,dryRun:true});
  assert.equal(dry.cut,undefined);
  await assert.rejects(call('revise',{...req,patch,dryRun:'true'}),/boolean/);
  assert.equal(dry.diff.reusableUpperBound,25);
  assert(!dry.diff.after.some(h=>h.code==='small-type'));
  await assert.rejects(call('revise',{...req,patch:{set:{seconds:2}}}),/locked/);
  const next=await call('revise',{...req,patch});
  assert.deepEqual(first.timeline.shots[0],next.timeline.shots[0]);
  assert.notEqual(first.timeline.shots[1].ref,next.timeline.shots[1].ref);
  assert.equal((await call('rollback',{cut:next.cut})).cut,first.cut);
  let cut=next.cut;
  for (let size=21;size<=24;size++) ({cut}=await call('revise',{cut,shot:1,patch:{nodes:{caption:{size}}}}));
  await assert.rejects(call('revise',{cut,shot:1,patch}),/Revision limit/);
});

test('rank checks capability, license, controls and style and honors explicit fallback',async t=>{
  const {call}=lab(t);
  const criteria={kind:'geometry',query:'sun',space:'2d',style:['amber'],requires:['circle']};
  const subject={id:'sun',kind:'piece',from:'form'};
  const s={beats:[{seconds:1}],shared:{subjects:[subject]},slots:[{as:'form',criteria,fallback:dot}]};
  assert.equal((await call('plan',{id,story:s})).choices[0].decision,'generate');
  const {ref}=await call('generate',{id:'source',intent:{seconds:1,...shared}});
  await call('promote',{ref,spec:{name:'sun',kind:'geometry',select:{id:'spot'},tags:['amber'],author:'test'}});
  const match=await call('rank',{criteria});
  assert.equal(match.results[0].styleHits,1);
  for(const change of [{licenses:['other']},{requires:['sphere']},{values:{unknown:1}},{avoid:[match.results[0].digest]}])
    assert.equal((await call('rank',{criteria:{...criteria,...change}})).decision,'generate');
  assert.equal((await call('plan',{id,story:s})).choices[0].digest,match.results[0].digest);
});

test('transient label collisions are sampled during animated rank changes',async t=>{
  const {call}=lab(t);
  const intent=JSON.parse(readFileSync('examples/heldout/harvest.json')).empty;
  const {ref}=await call('generate',{id,intent});
  const d=await call('diagnose',{ref});
  assert(d.hints.some(h=>h.code==='label-overlap'));
  assert.equal(d.aestheticReview,'unassessed');
});
