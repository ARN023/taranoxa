import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {createRig} from '../src/graph/rig.js';
import {characterScene} from '../src/graph/studio.js';
import {sampleGraph} from '../src/graph/sample.js';
import {applyMotion,walkPose} from '../src/graph/motion.js';
import {pattern} from '../src/graph/materials.js';
import {inspectModel} from '../src/graph/model.js';
import {loadModel,modelPlayer} from '../src/graph/load-model.js';
import {validateScene} from '../src/scene/spec.js';
import {adapt,fingerprint} from '../src/scene/bridge.js';
import {encodePack,decodePack} from '../src/scene/pack.js';
import {sha256} from '../src/scene/assets.js';
import {badge,binary,flagFixture} from './motion-fixtures.mjs';

const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
const read=name=>readFileSync(new URL('../examples/graph/'+name,import.meta.url));
const trail=()=>JSON.parse(read('trail.request.json')).scene;
const rigAt=(scene,i)=>sampleGraph(scene,i)[1].nodes.at(-1);
const fox=characterScene({species:'fox',seed:1,leg:.46,cadence:1,stride:.8});
const files=new Map(['ridge.png','pennant.glb'].map(read).map(b=>[sha256(b),b]));

test('procedural cast varies reproducibly and stores a portable editable graph',async()=>{
  assert.equal(fingerprint(fox),fingerprint(characterScene({species:'fox',seed:1,leg:.46,cadence:1,stride:.8})));
  assert.notEqual(fingerprint(characterScene({seed:100})),fingerprint(characterScene({seed:101})));
  assert(rigAt(fox,0).bones.length>rigAt(characterScene({species:'hare'}),0).bones.length);
  const {scene,manifest}=await decodePack(await encodePack('fox',fox));
  assert.deepEqual(fox,scene);
  assert(manifest.requires.includes('rig-v1'));
  const changed=adapt(scene,{version:1,base:fingerprint(scene),nodes:{jacket:{color:'#abcdef'}},set:{stride:.45}});
  assert.notDeepEqual(rigAt(changed,8),rigAt(fox,8));
  assert.throws(()=>characterScene({species:'external'}));
  assert.throws(()=>characterScene({seed:-2}));
  assert.throws(()=>characterScene({leg:30}));
});

test('two-link gait satisfies both leg constraints and locks contact in world space',()=>{
  let maxSlip=0,maxIK=0;
  for (const stride of [0,.8,.92]) for (const lift of [0,.18,.4]) {
    const L=.4;
    const planted=new Map();
    for (let i=0;i<=360;i++) {
      const t=i/120;
      const p=walkPose({length:L,cadence:1,stride,lift},t);
      for (const side of ['L','R']) {
        const hip=p['Hip'+side],knee=p['Knee'+side];
        near(hip+knee+p['Ankle'+side],0);
        const z=-L*(Math.sin(hip)+Math.sin(hip+knee));
        const y=p.Height-L*(Math.cos(hip)+Math.cos(hip+knee));
        maxIK=Math.max(maxIK,Math.abs(y-p['Lift'+side]),Math.abs(z-p['Foot'+side]));
        const phase=t+(side==='R'?.5:0);
        if (phase%1<=.5) {
          const key=side+Math.floor(phase);
          if (!planted.has(key)) planted.set(key,z+p.Distance);
          maxSlip=Math.max(maxSlip,Math.abs(y),Math.abs(z+p.Distance-planted.get(key)));
        }
      }
    }
  }
  console.log({maxIK,maxSlip});
  assert(maxSlip<1e-12 && maxIK<1e-12);
});

test('Three bone hierarchy and skin weights deform vertices at the elbow and return to the same pose',()=>{
  const sampled=rigAt(fox,0),rig=createRig(sampled);
  try {
    const mesh=rig.meshes[sampled.skins.findIndex(s=>s.chain[0]==='shoulderL')];
    assert(mesh.isSkinnedMesh);
    assert(mesh.skeleton.bones.every(b=>b.isBone));
    const {position,skinWeight,skinIndex}=mesh.geometry.attributes;
    let blended=0;
    for(let i=0;i<position.count;i++) {
      near(skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i),1);
      assert(skinIndex.getX(i)<mesh.skeleton.bones.length && skinIndex.getY(i)<mesh.skeleton.bones.length);
      if (skinWeight.getY(i)>0) blended++;
    }
    assert(blended>0);
    function at(i) {
      rig.pose(rigAt(fox,i).bones);
      rig.root.updateMatrixWorld(true);
      const ankle=rig.joints.get('ankleL').getWorldPosition(new Vector3());
      if (i<=15) near(ankle.y,.126);
      return mesh.getVertexPosition(position.count-1,new Vector3());
    }
    const v=at(0);
    assert(v.distanceTo(at(14))>.2);
    near(v.distanceTo(at(0)),0);
  } finally {rig.dispose();}
});

test('fixed step spring, pendulum and impacts survive seeking and slider changes',()=>{
  const graph={motion:[
    {type:'spring',name:'s',initial:0,velocity:0,damping:8,stiffness:100,target:'aim'},
    {type:'pendulum',name:'p',initial:.75,velocity:0,length:1,gravity:9.81,damping:1,force:0},
    {type:'bounce',name:'y',initial:3,velocity:0,floor:0,restitution:.65,gravity:9.81},
  ]};
  function at(t,aim=1) {
    const env={t};
    applyMotion(graph,{seconds:8,aim},env);
    return env;
  }
  const middle=at(1.2);
  assert(at(.8).y<at(1.2).y);
  assert(Math.abs(at(7).p)<.05);
  near(at(7).s,1);near(at(7,2).s,2);
  for(let i=0;i<240;i++) assert(at(i/30).y>=0 && at(i/30).y<=3);
  assert.deepEqual(at(1.2),middle);
  assert.deepEqual(at(0),{t:0,s:0,p:.75,y:3});
});

test('graph rejects unsafe rig topology, textures and motion budget violations',()=>{
  for (const edit of [
    (r,g)=>r.bones[1].parent='future',
    r=>r.bones[2].name='hips',
    r=>r.skins[0].chain.reverse(),
    r=>r.skins[0].radii[0]=0,
    r=>r.bones[0].rotation=['bad',0,0],
    r=>r.repeat=20,
    (r,g)=>g.materials.wool.texture={type:'png',asset:'file:///not-allowed'},
    (r,g)=>g.materials.wool.texture.tile=[1,99999],
    (r,g)=>g.materials.wool.roughness=1.1,
    (r,g)=>g.motion[0].stride=70,
    (r,g)=>g.motion[1].stiffness=1e4,
    (r,g)=>g.motion[1].target=['eval','t'],
    (r,g)=>g.motion[2].length='t',
    (r,g)=>g.motion[2].name='stepHeight',
    (r,g)=>g.motion[1].name='wind',
    (r,g)=>g.layers[1].nodes[2].shadow=true,
  ]) {
    const scene=structuredClone(fox);
    edit(scene.graph.layers[1].nodes.at(-1),scene.graph);
    assert.throws(()=>validateScene(scene));
  }
});

test('pack binds PNG and GLB bytes, supports deterministic procedural texture maps',async()=>{
  const input=trail();
  assert.deepEqual(read('ridge.png'),badge());
  assert.deepEqual(read('pennant.glb'),binary(flagFixture()));
  const {manifest,asset}=await decodePack(await encodePack('trail',input,files));
  assert(manifest.requires.includes('gltf2-rig')&&manifest.requires.includes('png'));
  assert.deepEqual(asset,files);
  await assert.rejects(encodePack('trail',input,new Map()));
  for (const type of ['timber','checker','weave','fleck']) {
    const a=pattern({type,seed:9}),b=pattern({type,seed:9});
    assert.deepEqual(a.image.data,b.image.data);
    assert(new Set(a.image.data).size>1);
    a.dispose();b.dispose();
  }
});

test('animated binary and embedded glTF import, seek, clone independently and preserve source',async()=>{
  const fixture=flagFixture();
  const glb=binary(fixture);
  fixture.doc.buffers[0].uri='data:application/octet-stream;base64,'+fixture.bin.toString('base64');
  for (const bytes of [glb,Buffer.from(JSON.stringify(fixture.doc))]) {
    assert.deepEqual(inspectModel(bytes).rig,{joints:3,clipSeconds:1});
    const source=await loadModel(bytes);
    const a=modelPlayer(source),b=modelPlayer(source);
    const point=player=>player.root.children[1].getVertexPosition(64,new Vector3());
    a.seek(0);b.seek(0);
    const start=point(a);
    a.seek(.25);
    assert(point(a).distanceTo(start)>.1);
    near(point(b).distanceTo(start),0);
    a.seek(1);near(point(a).distanceTo(start),0);
    a.dispose();b.dispose();
  }
});

test('model validator rejects corrupt joint indices, clips and out-of-bounds animation data',()=>{
  for (const edit of [
    ({doc})=>doc.skins[0].joints.push(1),
    ({doc})=>doc.skins[0].joints[2]=99,
    ({doc})=>doc.animations[0].channels[0].target.path='name',
    ({doc})=>doc.animations[0].samplers[0].interpolation='CUBICSPLINE',
    ({doc})=>doc.accessors[6].count=1e7,
    ({doc,bin})=>bin.writeUInt16LE(99,doc.bufferViews[2].byteOffset),
    ({doc,bin})=>bin.writeFloatLE(.99,doc.bufferViews[3].byteOffset),
    ({doc,bin})=>bin.writeFloatLE(.123,doc.bufferViews[5].byteOffset+60),
    ({doc,bin})=>bin.writeFloatLE(0,doc.bufferViews[6].byteOffset+4),
    ({doc,bin})=>bin.writeFloatLE(7,doc.bufferViews[7].byteOffset+8),
  ]) {
    const fixture=flagFixture();
    edit(fixture);
    assert.throws(()=>inspectModel(binary(fixture)));
  }
});
