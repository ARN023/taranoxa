import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCompiler} from '../src/graph/compiler.js';
import {sampleGraph} from '../src/graph/sample.js';
import {createRig} from '../src/graph/rig.js';
import {filmSize} from '../workbench/film.mjs';
import {withCanvas} from '../tools/canvas-render.mjs';
import {Vector3} from 'three';
import {pattern} from '../src/graph/materials.js';
import {describeGraph} from '../src/graph/schema.js';

const build=createCompiler();
const actor={id:'guide',kind:'actor',person:{sculpted:true,gesture:'wave',expression:'smile',pitch:.16},
  orbit:{radius:1.39,start:.16},scale:.55,options:{stride:.45,cadence:1.8}};
const compile=(subject=actor,extra={})=>build.intent({seconds:3,subjects:[subject],...extra}).scene;
const at=(scene,frame)=>sampleGraph(scene,frame).find(l=>l.space==='3d').nodes.find(n=>n.id==='guide');

test('inward orbit keeps the stance foot stationary in world space',()=>{
  const scene=compile();
  assert(describeGraph(scene).capabilities.includes('orbit-gait'));
  const skeleton=createRig(at(scene,0).children[0]);
  const previous={};let samples=0;
  try{
    for(let i=0;i<90;i++){
      const g=at(scene,i),rig=g.children[0],root=skeleton.root;
      root.position.set(g.x,g.y,g.z);root.scale.setScalar(g.sx*rig.sx);
      root.rotation.set(0,rig.ry,0);skeleton.pose(rig.bones);
      assert(Math.abs(Math.hypot(g.x,g.z)-1.39)<1e-6);
      assert(root.getWorldDirection(new Vector3()).dot(root.position.clone().normalize())<-.999999);
      for(const side of ['L','R']){
        const joint=skeleton.joints.get('sole'+side);
        const pos=joint.getWorldPosition(new Vector3());
        if(Math.abs(pos.y-.126*.55)<1e-6){
          if(previous[side]){assert(previous[side].distanceTo(pos)<.00001);samples++}
          previous[side]=pos;
        }else previous[side]=null;
      }
    }
    assert(samples>62);
  }finally{skeleton.dispose()}
});

test('invalid or incompatible orbit channels fail before drawing',()=>{
  for(const p of [{orbit:{radius:0}},{travel:true},{options:{stride:.8}},{act:{to:[0,0,0]}},
    {person:{pitch:2}},{person:undefined},{orbit:{radius:1,script:'alert'}}])assert.throws(()=>compile({...actor,...p}));
});
test('animated jaw, lid and wrist are deterministic when seeking',()=>{
  const s=compile();
  const bones=i=>at(s,i).children[0].bones;
  const head=i=>bones(i).find(b=>b.name==='head').children[0].children;
  assert.notDeepEqual(head(0)[0].points,head(45)[0].points);
  assert.notDeepEqual(bones(0).find(b=>b.name==='forearmL').rotation,bones(41).find(b=>b.name==='forearmL').rotation);
  assert.notDeepEqual(head(2).at(-1).points,head(84).at(-1).points);
  const first=head(26);head(48);assert.deepEqual(head(26),first);
});
test('built-in fields are deterministic, bounded and reject source code',()=>{
  const sky={type:'nebula',color:'#214458'};
  const sample=compile(actor,{backdrop:[sky]});
  for(const cap of ['surface-light','nebula'])assert(describeGraph(sample).capabilities.includes(cap));
  for(const backdrop of [[sky,sky],[{...sky,repeat:2}],[{...sky,shader:'text'}]])assert.throws(()=>compile(actor,{backdrop}));
  const texture={type:'crater',seed:37};
  assert.throws(()=>compile(actor,{materials:{a:{texture},b:{texture},c:{texture}}}),/atlas budget/);
  const a=pattern(texture),b=pattern(texture);
  assert.equal(a.image.width,1024);assert.equal(a.image.height,512);
  assert.deepEqual(a.image.data,b.image.data);a.dispose();b.dispose();
});
test('only native HD and Full HD production sizes are accepted',async()=>{
  assert.deepEqual(filmSize('9:16','fullhd'),[1080,1920]);
  assert.deepEqual(filmSize('16:9','fullhd'),[1920,1080]);
  assert.deepEqual(filmSize('1:1','fullhd'),[1080,1080]);
  assert.deepEqual(filmSize('9:16'),[720,1280]);
  assert.throws(()=>filmSize('16:9','4k'));assert.throws(()=>filmSize('__proto__'));
  await assert.rejects(withCanvas(null,()=>{}, {width:1920,height:1920}),/surface/);
});
