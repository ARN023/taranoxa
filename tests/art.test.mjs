import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Matrix4} from 'three';
import {createRuntime} from '../src/graph/runtime.js';
import {createSession} from '../src/graph/session.js';
import {createCompiler} from '../src/graph/compiler.js';
import {sampleGraph} from '../src/graph/sample.js';
import {diagnose,jointPosition} from '../src/graph/diagnose.js';
import {encodePack,decodePack} from '../src/scene/pack.js';
import {adapt,context,fingerprint} from '../src/scene/bridge.js';
import {contact} from './art-stories.mjs';

const compile=createCompiler();
const op=(op,args)=>({version:1,op,...args});
function lab(t) {
  const dir=mkdtempSync(join(tmpdir(),'direction-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3}));
  return dir;
}
const land={art:{look:'jade',quality:'draft'},subjects:[{kind:'landscape',id:'dell',options:{trees:8}}],seconds:1};
const shape={id:'test',kind:'shape',shape:'sphere',tint:'accent'};
test('art direction is declarative, deterministic, varied and bounded',async()=>{
  const a=compile.intent(land);
  assert.deepEqual(a,compile.intent(land));
  assert.notEqual(fingerprint(a.scene),fingerprint(compile.intent({...land,seed:300}).scene));
  const film=compile.intent({...land,art:{look:'jade'}});
  assert(film.usage.nodes>a.usage.nodes);
  for(const art of [{look:'unknown'},{side:3},{quality:'gpu'},{water:'url'},{haze:2}])
    assert.throws(()=>compile.intent({...land,art}));
  assert.throws(()=>compile.intent({subjects:[{...land.subjects[0],options:{trees:65}}]}));
  assert.throws(()=>compile.intent({...land,budget:{nodes:10}}));
  const pack=await decodePack(await encodePack('seed',a.scene,new Map()));
  assert.equal(fingerprint(pack.scene),fingerprint(a.scene));
  assert.equal(context(a.scene).art.look,'jade');
});
test('cross-project palette and environment with provenance, independent original and new actor',async t=>{
  const root=lab(t),archive=join(root,'archive');
  const source=createRuntime({project:archive});
  const run=createRuntime({project:join(root,'film'),libraries:new Map([['old',archive]])});
  const {ref}=await source(op('generate',{id:'origin',intent:land}));
  const imports=[];
  for(const [kind,select] of [['direction',{}],['environment',{id:'dell'}]]) {
    const request=op('promote',{ref,spec:{kind,name:kind,select,author:'demo',license:'NOASSERTION'}});
    const {digest}=await source(request);
    assert.equal((await source(request)).digest,digest);
    const rank=await run(op('rank',{library:'old',criteria:{kind,query:kind}}));
    assert.equal(rank.results[0].digest,digest);
    imports.push({library:'old',kind,digest,as:kind});
  }
  const composed=await run(op('compose',{id:'other',intent:{seconds:1,imports,subjects:[
    {id:'shore',kind:'piece',from:'environment'},shape,{id:'otto',kind:'actor',options:{species:'bear'}}]}}));
  const {scene}=await run(op('inspect',{ref:composed.ref}));
  assert.equal(scene.graph.direction.look,'jade');
  assert.equal(scene.graph.credits.length,2);
  assert.equal((await source(op('inspect',{ref}))).ref,ref);
});
test('level approach locks stance in world space and reaches the signal, including after seek',async()=>{
  const {shared}=contact.story;
  const {scene}=compile.intent({...shared,seconds:7});
  const pose=(s,i)=>{
    const root=sampleGraph(s,i).find(l=>l.camera).nodes.find(n=>n.id==='pupil');
    const rig=root.children[0];
    const m=new Matrix4().makeRotationY(rig.ry).setPosition(root.x,root.y,root.z);
    return {x:root.x,foot:jointPosition(rig,m,'ankleL'),hand:jointPosition(rig,m,'handR')};
  };
  let prev,stance=0;
  for(let i=0;i<210;i++) {
    const p=pose(scene,i);
    assert(p.foot.y>.125);
    if(prev&&prev.foot.y<.126001&&p.foot.y<.126001&&p.x>prev.x) {
      assert(Math.abs(p.foot.x-prev.foot.x)<.0002);stance++;
    }
    prev=p;
  }
  assert(stance>40);
  assert(Math.abs(prev.x-.61)<1e-6);
  const hand=pose(scene,166).hand;
  assert(Math.hypot(hand.x-1.4,hand.y-1.58,hand.z-.29)<.25);
  const packed=await decodePack(await encodePack('test',scene,new Map()));
  assert.deepEqual(pose(packed.scene,166),pose(scene,166));
});
test('projected blocker diagnosis proposes an isolated reversible change',()=>{
  const {scene}=compile.intent({seconds:1,subjects:[{id:'focus',kind:'shape',shape:'sphere'},
    {id:'screen',kind:'raw',nodes:[{type:'box',id:'veil',w:2,h:2,d:.5,z:4}]}],
    camera:{type:'perspective',z:8}});
  const issue=diagnose(scene,['focus']).hints.find(h=>h.code==='possible-occlusion');
  assert.deepEqual(Object.keys(issue.patch.nodes),['veil']);
  const next=adapt(scene,{version:1,base:fingerprint(scene),...issue.patch});
  assert(!diagnose(next,['focus']).hints.some(h=>h.code==='possible-occlusion'));
  assert(diagnose(scene,['focus']).hints.some(h=>h.code==='possible-occlusion'));
  const flat=compile.intent({background:'#000000',subjects:[{id:'label',kind:'raw',space:'2d',
    nodes:[{id:'line',type:'text',text:'Read me',x:80,y:80,color:'#151515'}]}]}).scene;
  assert.equal(diagnose(flat).hints.find(h=>h.code==='low-text-contrast').patch.nodes.line.color,'#ffffff');
});
test('session drafts allow corrections with bounded paths and enforce grants and valid commits',async t=>{
  const project=lab(t);
  const {execute,close}=createSession({project});
  t.after(close);
  const story={shared:{art:{look:'jade'},subjects:[shape]},beats:[{seconds:13}]};
  const draft=await execute(op('draft',{story,id:'light'}));
  assert.equal(draft.valid,false);
  await assert.rejects(execute(op('commit',{base:draft.base})));
  const change=(path,value)=>op('draft',{base:draft.base,edits:[{path,value}]});
  await assert.rejects(execute(change(['story','__proto__','polluted'],1)));
  await assert.rejects(execute(change(['story','beats',9,'seconds'],1)));
  const fixed=await execute(change(['story','beats',0,'seconds'],1));
  assert.equal(fixed.valid,true);
  const made=await execute(op('commit',{base:fixed.base}));
  assert.equal(made.cost.frames,30);
  const restricted=createSession({project,allow:['draft','commit']});
  await assert.rejects(restricted.execute(op('draft',{story,id:'light'})),/grant/);
  await assert.rejects(restricted.execute(op('commit',{base:fixed.base})));
  await restricted.close();
});
