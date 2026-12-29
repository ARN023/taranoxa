import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {AraActor,openAra} from '../src/realm/ara.js';
import {araOf} from '../src/realm/roster.js';

// Exercise the shipping skeleton and mesh indices in Node. Only the image
// references in this in-memory copy need to be removed for headless loading.
async function actor(id) {
  const bytes=readFileSync(new URL('../src/realm/'+id+'.glb',import.meta.url));
  const len=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,len+20));
  json.materials=json.materials.map(({name})=>({name}));
  json.textures=[];json.images=[];
  bytes.fill(32,20,20+len);bytes.write(JSON.stringify(json),20);
  return new AraActor(await openAra(bytes),araOf(id));
}
function pose(actor,clothes,direction={},cast=true) {
  actor.show({at:[0,0,0],...clothes},1,()=>0,{},0,{cast,receive:true},[],
    {skin:1,hair:1,eyes:1,detail:1,samples:0},direction);
  actor.group.updateMatrixWorld(true);
}

test('Naya wears separate skinned shirt and apron, and keeps her original suit for other roles',async()=>{
  const naya=await actor('naya'),outfit=naya.parts.find(m=>m.material.name==='Outfit');
  const original=outfit.geometry.index.count;
  pose(naya,{apron:true});
  const get=name=>naya.group.getObjectByName(name);
  const shirt=get('Vendor shirt'),bib=get('Canvas apron'),pants=get('Trousers');
  assert(!outfit.visible && pants.visible && shirt.visible && bib.visible);
  assert(pants.geometry.index.count>0&&pants.geometry.index.count<original);
  const heights=pants.geometry.attributes.position;
  for(const i of pants.geometry.index.array)assert(heights.getY(i)<1.01,'jacket still present');
  assert.notEqual(shirt.geometry,bib.geometry);
  for(const mesh of [shirt,bib]){
    assert.equal(mesh.skeleton,outfit.skeleton);
    const {skinIndex,skinWeight}=mesh.geometry.attributes;
    const bones=new Set();
    for(let i=0;i<skinIndex.count;i++){
      let sum=0;
      for(let k=0;k<4;k++){
        const w=skinWeight.getComponent(i,k);
        assert(w>=0);
        if(w)bones.add(mesh.skeleton.bones[skinIndex.getComponent(i,k)].name);
        sum+=w;
      }
      assert(Math.abs(sum-1)<1e-6);
    }
    assert(bones.has('Spine2') && bones.has('Hips'));
    if(mesh===shirt)assert(bones.has('LeftForeArm')&&bones.has('RightForeArm'));
  }
  const position=bib.geometry.attributes.position;
  let iTop=0;
  for(let i=1;i<position.count;i++)if(position.getY(i)>position.getY(iTop))iTop=i;
  const top=()=>bib.getVertexPosition(iTop,new Vector3());
  const before=top();
  pose(naya,{apron:true},{chest:.15,gesture:.8},false);
  assert(before.distanceTo(top())>.01,'apron must turn with the chest');
  assert(!shirt.castShadow&&!bib.castShadow);
  pose(naya,{ride:{speed:0}});
  assert(outfit.visible&&!pants.visible&&!shirt.visible&&!bib.visible);
  pose(naya,{});
  assert(outfit.visible&&outfit.geometry.index.count===original);
  assert.equal(outfit.material.name,'Outfit');
  pose(naya,{apron:true});
  assert.equal(get('Vendor shirt'),shirt);
  assert(shirt.visible&&shirt.castShadow&&!outfit.visible);

  // Both leading thighs used to cut through the pocket. Compare nearby
  // projected samples at opposite points in the walking cycle.
  const trouserPoints=[...new Set(pants.geometry.index.array)].filter(i=>heights.getY(i)>.45);
  for(const from of [-1.25,-.5]){
    pose(naya,{apron:true,walk:{from,to:2,pace:'stroll'}});
    const leg=trouserPoints.map(i=>pants.getVertexPosition(i,new Vector3()));
    for(let i=0;i<position.count;i++){
      if(position.getY(i)>.895)continue;
      const p=bib.getVertexPosition(i,new Vector3());
      assert(!leg.some(v=>Math.abs(v.x-p.x)<.006 && Math.abs(v.y-p.y)<.006 && v.z>p.z+.002),
        'trousers protrude through apron');
    }
  }
});

test('Dimas has head-mounted temple hair with and without the helmet',async()=>{
  const dimas=await actor('dimas');
  const hair=dimas.group.getObjectByName('Dimas temples');
  assert.equal(hair.parent.name,'Head');
  const point=()=>hair.localToWorld(new Vector3(.07,.025,.018));
  pose(dimas,{ride:{speed:0}});
  assert(hair.visible&&hair.children.some(m=>m.visible&&m.isMesh&&m.castShadow));
  const before=point();
  pose(dimas,{ride:{speed:0}},{yaw:.5},false);
  assert(point().distanceTo(before)>.01);
  assert(hair.children.every(m=>!m.castShadow));
  pose(dimas,{});
  assert(hair.visible&&hair.children.every(m=>m.visible&&m.castShadow));
});
