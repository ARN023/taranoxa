import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PerspectiveCamera} from 'three';
import {anatomy} from '../src/graph/anatomy.js';
import {buildCharacter} from '../src/graph/character.js';
import {dress} from '../src/graph/person.js';
import {walkPose} from '../src/graph/motion.js';
import {climate} from '../src/graph/climate.js';
import {channels} from '../src/graph/channel.js';
import {mirror} from '../src/graph/reflection.js';
import {createRuntime} from '../src/graph/runtime.js';
import {decodePack} from '../src/scene/pack.js';

const near=(x,y)=>assert(Math.abs(x-y)<1e-6,`${x} differs from ${y}`);
for(const [model,profile] of Object.entries(anatomy)){
  test(model+' leg chain closes with a stationary foot during stance',()=>{
    const actor=model==='human'?dress(buildCharacter({species:'bear'},true),{gesture:'wave'}):buildCharacter({species:model});
    const {rig:{bones},motion:[walk]}=actor;
    const lookup=new Map(bones.map(b=>[b.name,b]));
    assert.equal(bones.length,lookup.size);
    for(const b of bones)if(b.parent)assert(lookup.has(b.parent));
    for(const n of ['lumbar','neck','toeL','calfR','clavicleL'])assert(lookup.has(n),n);
    assert.equal(lookup.has('digitL3'),model==='human');
    assert.equal(walk.proportions,profile.upper);
    const L=walk.length;
    for(const side of ['L','R']){
      const upper=-lookup.get('knee'+side).offset[1];
      const lower=-lookup.get('calf'+side).offset[1]-lookup.get('ankle'+side).offset[1];
      near(upper,profile.upper*L);
      near(lower,2*L-upper);
      let fixed;
      for(let f=0;f<=240;f++){
        const pose=walkPose({...walk,cadence:1,stride:.81},f/120);
        const angle=pose['Hip'+side],shin=angle+pose['Knee'+side];
        const z=-upper*Math.sin(angle)-lower*Math.sin(shin);
        near(z,pose['Foot'+side]);
        near(pose.Height-upper*Math.cos(angle)-lower*Math.cos(shin),pose['Lift'+side]);
        if(pose['Lift'+side]===0){
          fixed??=pose.Distance+z;
          near(fixed,pose.Distance+z);
        }else fixed=undefined;
      }
    }
  });
}
test('older walk channels retain equal segment lengths',()=>{
  const cfg={cadence:1,stride:.7,length:.46,lift:.1};
  assert.deepEqual(walkPose(cfg,.7),walkPose({...cfg,proportions:1},.7));
  assert.throws(()=>walkPose({...cfg,proportions:0},.7));
});
test('watercourses obey bounded paths and signed bank clearance',()=>{
  const path=[[0,-12],[0,0],[0,12]],route={width:2,path};
  const world={biome:'river',channels:[route]};
  const d=channels(climate(world).channels);
  near(d(0,4),-1);near(d(1,-5),0);near(d(2,0),1);near(d(-16,0),1.5);
  for(const cfg of [{bend:1},{biome:'forest'},{channels:[]},{channels:Array(4).fill(route)},
    ...[{width:.01},{path:path.slice(1,2)},{path:[[0,0],[0,0]]},{path:[[0,0],[0,23]]},{code:'1'}].map(data=>({channels:[{...route,...data}]}))])
    assert.throws(()=>climate({...world,...cfg}));
});
test('reflections restore render state on GPU errors and skip views under water',()=>{
  const objects=[],uniforms={},camera=new PerspectiveCamera();
  const restore=mirror({world:{level:0},horizon:'#224455',finish:'standard'},uniforms,x=>(objects.push(x),x));
  const scene={background:3},water={visible:true};
  let target=8;
  const renderer={getRenderTarget:()=>target,setRenderTarget:t=>target=t,shadowMap:{enabled:true},clippingPlanes:[],render(){throw Error('interrupted')}};
  restore(renderer,scene,camera,water);
  camera.position.y=4;
  assert.throws(()=>restore(renderer,scene,camera,water),/interrupted/);
  assert.equal(target,8);
  assert.equal(scene.background,3);
  assert(water.visible&&renderer.shadowMap.enabled);
  assert.equal(renderer.clippingPlanes.length,0);
  assert.equal(uniforms.reflectionGain.value,0);
  objects.forEach(x=>x.dispose());
});
test('portable river and articulated actor carry explicit capability requirements',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'canopy-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3}));
  const run=createRuntime({project:join(dir,'one'),output:dir});
  const req=JSON.parse(readFileSync(new URL('../examples/oxbow.json',import.meta.url)));
  const {ref}=await run(req);
  await run({version:1,op:'export',ref,name:'river'});
  const file=join(dir,'river.tscene');
  const {manifest,scene}=await decodePack(readFileSync(file));
  for(const cap of ['world-v1','watercourse-v1','proportional-gait-v1'])assert(manifest.requires.includes(cap));
  assert.deepEqual(scene.graph.direction.world.channels,req.intent.art.world.channels);
  const other=createRuntime({project:join(dir,'two'),packs:new Map([['group',file]])});
  assert.equal((await other({version:1,op:'import',pack:'group'})).ref,ref);
});
