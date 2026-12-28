import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {roster} from '../../src/realm/roster.js';
import {araItems} from '../../src/realm/ara-items.js';
import {AraHands} from '../../src/realm/ara-perform.js';
import {Vector3} from 'three';
import assert from 'node:assert/strict';
import {handSurface,overlaps} from '../../src/realm/ara-contact.js';

async function rig(id) {
 const bytes=readFileSync(new URL('../../src/realm/'+id+'.glb',import.meta.url));
 const len=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,len+20));
 json.materials=json.materials.map(()=>({}));json.textures=[];json.images=[];
 bytes.fill(32,20,20+len);bytes.write(JSON.stringify(json),20);
 const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
 scene.updateMatrixWorld(true);return scene;
}

// Work with the actual vertex weights and inverse bind matrices. Strip images
// from the in-memory copy only. No browser, TTS credits or GPU required.
const failures=[];
let checked=0, minPoints=Infinity;
for (const {id,eyes} of roster) {
  const group=await rig(id), parts=[];
  group.traverse(o=>{if(o.isSkinnedMesh)parts.push(o);});
  const actor={group,parts,scale:eyes/1.67,eyes:()=>group.getObjectByName('LeftEye').getWorldPosition(new Vector3())};
  const hands=new AraHands(actor);
  const begin=failures.length;
  for (const item of araItems) for (const hand of ['left','right']) {
    const side=hand==='left'?'Left':'Right', wrist=group.getObjectByName(side+'Hand');
    const actions=['carry',item==='phone'?'call':['bottle','cup'].includes(item)?'drink':'present','inspect'];
    for(const [j,use] of actions.entries()) {
      group.rotation.y=[.43,-1.41,2.74][j];group.position.set(j*.3,0,1.23*j);
      group.updateMatrixWorld(true);
      hands.show([{item,hand,use}],j*.53,{cast:true,receive:true},j*.37);
      group.updateMatrixWorld(true);
      const fit=hands.pool.get(side+item)?.fit;
      if(!hands.point(hand) || !fit){failures.push({id,item,hand,use,why:'no grip'});continue;}
      const surface=handSurface(wrist,parts);
      minPoints=Math.min(minPoints,surface.length);
      const inside=surface.filter(p=>overlaps(p,p,.0001,fit.bounds));
      if(inside.length)failures.push({id,item,hand,use,inside:inside.length});
      checked++;
    }
  }
  console.log(id,checked,'poses checked,',failures.length-begin,'failed');
}
console.log('Minimum skin vertices per hand:',minPoints);
assert(minPoints>100);
if(failures.length) console.error(failures.slice(0,8));
assert.equal(failures.length,0);
assert.equal(checked,araItems.length*roster.length*6);
