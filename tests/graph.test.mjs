import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {validateScene} from '../src/scene/spec.js';
import {adapt,context,fingerprint} from '../src/scene/bridge.js';
import {SceneLibrary} from '../src/scene/library.js';
import {encodePack,decodePack} from '../src/scene/pack.js';
import {sha256} from '../src/scene/assets.js';
import {sampleGraph} from '../src/graph/sample.js';
import {createCompiler} from '../src/graph/compiler.js';
import {createGraphRenderer} from '../src/graph/draw.js';
import {createRuntime} from '../src/graph/runtime.js';
import {describeGraph} from '../src/graph/schema.js';

const file=name=>readFileSync(new URL('../examples/graph/'+name,import.meta.url));
const read=name=>JSON.parse(file(name+'.json'));
const template=(node,graph={})=>({version:1,kind:'graph',params:{seconds:1},
  graph:{version:1,background:'#010203',seed:123,layers:[{space:'2d',nodes:[node]}],...graph}});
const marker={type:'circle',id:'marker',radius:6,color:'#112233'};
const sample=(s,i=0)=>sampleGraph(s,i)[0].nodes;
function scratch(t) {
  const dir=mkdtempSync(join(tmpdir(),'taranoxa-graph-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}

test('seven compositions share a versioned contract, stable identity and random access',()=>{
  for(const name of ['solar','assembly','geometry','distribution','helix','surface','flow']){
    const scene=validateScene(read(name));
    assert.equal(scene.kind,'graph');
    assert.equal(fingerprint(scene),fingerprint(read(name)));
    const frame=sampleGraph(scene,51);
    assert.notDeepEqual(sampleGraph(scene,52),frame);
    assert.deepEqual(sampleGraph(scene,51),frame);
    assert.notEqual(fingerprint(adapt(scene,context(scene).example)),fingerprint(scene));
  }
  assert.equal(sampleGraph(validateScene(read('surface')),5)[1].nodes.at(-1).children.at(-1).points.length,43*43);
});

test('parallax scene reuses trees, preserves layer order and rejects invalid gradients',()=>{
  const input=read('crossing'),scene=validateScene(input);
  const first=sampleGraph(scene,0),last=sampleGraph(scene,149);
  assert.equal(first.length,8);
  assert.equal(last[0].nodes[0].x,0);
  assert.equal(last.at(-1).nodes[0].x-first.at(-1).nodes[0].x,-330);
  assert(describeGraph(scene).components.includes('fir'));
  input.graph.layers[0].nodes[0].children[0].gradient.stops[0][1]='url(http://bad)';
  assert.throws(()=>validateScene(input),/gradient/);
});

test('bindings constrain a rigid rod and couple the sine trace to its circle',()=>{
  const a=validateScene(read('assembly')),g=validateScene(read('geometry'));
  for(let i=0;i<120;i+=3) {
    const children=sampleGraph(a,i)[1].nodes.at(-1).children[0].children;
    const piston=children[1],rod=children[2],theta=i/30*a.params.rate;
    const x=a.params.throw*Math.cos(theta),y=a.params.throw*Math.sin(theta);
    assert(Math.abs(Math.hypot(x,piston.y-y)-2.88)<1e-9);
    assert(Math.abs(rod.x-1.44*Math.sin(rod.rz))<1e-9);
    const paths=sample(g,i).filter(n=>n.type==='path');
    const trace=paths.find(p=>p.points.length===129);
    assert.equal(trace.points[0][1],paths.at(-2).points[0][1]);
  }
});

test('seeded layouts, keyframes, expression limits and compositional patches',()=>{
  const input=template({...marker,repeat:5,x:['+', 'i','rand'],y:{keys:[[0,2],[1,22]],ease:'smooth'}});
  const scene=validateScene(input);
  assert.equal(sample(scene,29)[0].y,22);
  assert.deepEqual(sample(scene),sample(validateScene(input)));
  assert.notEqual(sample(scene)[0].x,sample(validateScene(template(input.graph.layers[0].nodes[0],{seed:124})))[0].x);
  const patch={version:1,base:fingerprint(scene),nodes:{marker:{color:'#ff3322',radius:['+',4,'i']}}};
  const edited=adapt(scene,patch);
  assert.equal(edited.parent,patch.base);
  assert.equal(sample(edited)[3].radius,7);
  assert.equal(sample(scene)[3].color,marker.color);
  assert.throws(()=>adapt(edited,patch));
  assert.throws(()=>adapt(scene,{...patch,nodes:{missing:{y:1}}}));
  assert.throws(()=>adapt(scene,{...patch,nodes:{marker:{asset:'0'.repeat(64)}}}));
});

test('rejects code, network addresses, cycles, unsafe trees and excessive work',()=>{
  const use={type:'use',component:'loop'};
  for(const input of [
    template({...marker,x:['eval','t']}),template({...marker,x:['/',1,0]}),
    template({...marker,x:'window'}),template({...marker,script:'run'}),
    template({type:'image',asset:'https://example.invalid/a.png'}),
    template(use,{components:{loop:[use]}}),template({type:'group',children:[marker,marker]}),
    template({type:'group',repeat:256,children:[{...marker,repeat:256}]}),
    template({type:'particles',count:3000,repeat:10}),template({...marker,x:{keys:[[1,2],[0,1]]}}),
    template({type:'sphere'}),template(marker,{version:2}),template(marker,{bindings:[['foo','bar'],['bar','foo']]}),
    template(marker,{controls:JSON.parse('{"__proto__":[0,1,1]}')}),
    template({type:'text',text:'{invalid}'}),template({...marker,radius:Infinity}),
  ]) assert.throws(()=>validateScene(input));
});

test('cached revisions reject errors between preview samples and packs reject them before destination creation',async t=>{
  const dir=scratch(t),lib=new SceneLibrary(dir,{create:true});
  const scene=template({...marker,x:['/',1,['-','t',0.1]]});
  try {
    assert.throws(()=>lib.add('bad',scene),/Nonfinite/);
    assert.equal(lib.stats().scenes,0);
  } finally {lib.close();}
  const pack=join(dir,'invalid.tscene');
  writeFileSync(pack,await encodePack('bad',scene));
  await assert.rejects(SceneLibrary.importPack(join(dir,'new'),pack),/Nonfinite/);
  assert(!existsSync(join(dir,'new')));
});

test('custom primitives lower once, graph packs and renderer overrides need no creator code',async()=>{
  const compile=createCompiler(new Map([['badge',node=>({...marker,x:node.left})]]));
  const lowered=compile(template({type:'badge',left:38}));
  const {scene}=await decodePack(await encodePack('badge',lowered));
  assert.deepEqual(scene,lowered);
  assert.equal(sample(scene)[0].x,38);
  assert.throws(()=>createCompiler(new Map([['circle',()=>null]])));
  let count=0;
  const draw=createGraphRenderer(new Map([['2d',(_,layer)=>{count+=layer.nodes.length;}]]));
  draw({getContext:()=>({reset(){},fillRect(){}})},scene,0);
  assert.equal(count,1);
});

test('cross-project reuse, component snapshot, reviews, capabilities, permissions and lineage',async t=>{
  const dir=scratch(t),project=join(dir,'new');
  const source=createRuntime({project:join(dir,'source')});
  const run=createRuntime({project,libraries:new Map([['catalog',join(dir,'source')]])});
  const request={version:1,op:'generate',id:'dot',scene:template({type:'use',component:'orb'},{components:{orb:[marker]}})};
  const dot=await source(request);
  assert.equal(dot.strategy,'GENERATE');
  const review=new SceneLibrary(join(dir,'source'));
  try {
    review.review(dot.ref,{tags:['science'],description:'reference dot',review:'approved'});
    const found=await run({version:1,op:'search',library:'catalog',query:'science',capabilities:['circle','2d']});
    assert.equal(found.results[0].ref,dot.ref);
    const same=await run({version:1,op:'reuse',library:'catalog',capabilities:['circle']});
    assert.equal(same.strategy,'REUSE');
    assert.equal(same.ref,dot.ref);
    assert.equal(same.review,'pending');
    const base=dot.ref.split('@')[1];
    const next=await run({version:1,op:'adapt',ref:dot.ref,patch:{version:1,base,nodes:{marker:{radius:12}}}});
    assert.equal(next.strategy,'ADAPT');
    assert.equal((await run({version:1,op:'history',ref:next.ref})).parent,base);
    const parts=[{library:'catalog',ref:dot.ref,component:'orb',as:'particle'}];
    const custom=await run({...request,id:'constellation',parts,scene:template({type:'use',component:'particle',repeat:16,x:['*',40,'i']})});
    const result=await run({version:1,op:'inspect',ref:custom.ref});
    assert.equal(sample(result.scene).length,16);
    assert.equal(sample(result.scene)[4].x,160);
    review.review(dot.ref,{review:'rejected'});
    assert.equal((await source({version:1,op:'search'})).results.length,0);
    await assert.rejects(run({version:1,op:'reuse',library:'catalog',ref:dot.ref}));
    await assert.rejects(run({version:1,op:'preview',ref:dot.ref,name:'../bad'}));
    await assert.rejects(run({version:1,op:'export',ref:dot.ref,name:'con'}));
    await assert.rejects(run({version:1,op:'search',library:'../other'}));
    await assert.rejects(run({...request,path:'file.js'}));
    await assert.rejects(createRuntime({project,allow:['search']})(request));
  } finally {review.close();}
});

test('graph/1 verifies multiple embedded assets and declared geometry budgets',async()=>{
  const scene=validateScene(read('crystal.request').scene);
  const resources=new Map(['model.glb','model.gltf'].map(file).map(b=>[sha256(b),b]));
  const pack=await encodePack('crystal',scene,resources);
  const {manifest,asset}=await decodePack(pack);
  assert.equal(manifest.profile,'graph/1');
  assert.deepEqual(asset,resources);
  assert.deepEqual(describeGraph(scene).assets.map(v=>v.instances),[1,3]);
  await assert.rejects(encodePack('crystal',scene,new Map()));
  const bad=Buffer.from(pack);
  bad[bad.indexOf(file('model.glb'))+42]^=1;
  await assert.rejects(decodePack(bad),/CRC/);
  scene.graph.layers[1].nodes.at(-1).children[1].repeat=200;
  await assert.rejects(encodePack('crystal',scene,resources),/budget/);
});
