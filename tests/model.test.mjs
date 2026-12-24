import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Box3} from 'three';
import {inspectModel,modelLimit} from '../src/graph/model.js';
import {loadModel} from '../src/graph/load-model.js';

const read = ext => readFileSync(new URL('../examples/graph/model.'+ext,import.meta.url));
const glb = read('glb'), gltf = read('gltf');

function modify(edit) {
  const doc = JSON.parse(gltf);
  edit(doc);
  return Buffer.from(JSON.stringify(doc));
}

test('GLB and embedded glTF load equivalent static Three scenes without fetch',async t=>{
  const fetch = t.mock.method(globalThis,'fetch',()=>{throw new Error('unexpected fetch');});
  const bounds = [];
  for (const [bytes,type] of [[glb,'model/gltf-binary'],[gltf,'model/gltf+json']]) {
    const info = inspectModel(bytes);
    assert.equal(info.type,type);
    assert.equal(info.triangles,128);
    assert.equal(info.drawCalls,3);
    assert.deepEqual(inspectModel(bytes,info.sha256),info);
    assert.throws(()=>inspectModel(bytes,'a'.repeat(64)),/SHA-256/);
    const model = await loadModel(bytes);
    assert(model.isObject3D);
    let triangles = 0;
    model.traverse(o=>{
      if (o.isMesh) {
        assert(o.material.isMeshStandardMaterial);
        assert(o.geometry.hasAttribute('normal'));
        triangles += o.geometry.attributes.position.count/3;
      }
    });
    assert.equal(triangles,info.triangles);
    bounds.push(new Box3().setFromObject(model));
  }
  assert.deepEqual(bounds[0],bounds[1]);
  assert.equal(fetch.mock.calls.length,0);
});

test('rejects oversized/truncated GLB and invalid chunk boundaries',()=>{
  for (const data of [Buffer.alloc(modelLimit+1),glb.subarray(0,4),glb.subarray(0,-1),Buffer.concat([glb,glb])]) {
    assert.throws(()=>inspectModel(data));
  }
  for (const index of [4,8,12,16,20+glb.readUInt32LE(12),24+glb.readUInt32LE(12)]) {
    const bad=Buffer.from(glb);
    bad[index]^=1;
    assert.throws(()=>inspectModel(bad));
  }
});

test('untrusted model references cannot request arbitrary resources or extensions',async()=>{
  for (const uri of ['https://example.invalid/a.bin','file:///private','../other.bin',
    'data:text/html;base64,AA==','data:application/octet-stream;base64,***']) {
    assert.throws(()=>inspectModel(modify(d=>d.buffers[0].uri=uri)));
  }
  await assert.rejects(loadModel(modify(d=>d.buffers[0].uri='file:///private')),/embedded/);
  for (const edit of [
    d=>d.extensionsUsed=['KHR_draco_mesh_compression'],
    d=>d.images=[{uri:'other.png'}],
    d=>d.animations=[{}],
    d=>d.buffers.push({byteLength:1}),
    d=>d.meshes[0].primitives[0].extensions={},
    d=>d.nodes[0].extras={custom:1},
    d=>d.materials[0].pbrMetallicRoughness.baseColorTexture={index:0},
    d=>d.accessors[0].sparse={count:1},
  ]) assert.throws(()=>inspectModel(modify(edit)));
});

test('rejects cyclic, hostile and over-budget scenes before rendering',()=>{
  for (const edit of [
    d=>d.nodes[1].children=[0],
    d=>d.nodes[0].children=[1,1],
    d=>d.nodes.push({}),
    d=>d.nodes[0].children=[999],
    d=>d.nodes[0].rotation=[1,1,1,1],
    d=>d.nodes[1].mesh='0',
    d=>d.meshes[0].primitives[0].mode=1,
    d=>d.meshes[0].primitives[0].attributes.POSITION=-1,
    d=>d.accessors[0].count=1e9,
    d=>d.accessors[0].byteOffset=-1,
    d=>d.accessors[0].max[0]=0,
    d=>d.bufferViews[1].byteStride=32,
    d=>d.bufferViews[0].byteLength=64*1024*1024,
    d=>d.bufferViews[0].byteOffset=1,
    d=>d.materials[0].pbrMetallicRoughness.metallicFactor=5,
    d=>{
      const b=Buffer.from(d.buffers[0].uri.split(',')[1],'base64');
      b.writeFloatLE(NaN,0);
      d.buffers[0].uri='data:application/octet-stream;base64,'+b.toString('base64');
    },
    d=>{
      d.nodes=Array.from({length:90},()=>({mesh:0}));
      d.scenes[0].nodes=d.nodes.map((_,i)=>i);
    },
  ]) assert.throws(()=>inspectModel(modify(edit)));
});

function indexed(index=2,count=3,instances=1) {
  return modify(d=>{
    d.nodes=Array.from({length:instances},()=>({mesh:0}));
    d.scenes[0].nodes=d.nodes.map((_,i)=>i);
    d.meshes[0].primitives=[{attributes:{POSITION:0},indices:1}];
    const b = Buffer.alloc(36+2*count);
    b.writeFloatLE(1,12);
    b.writeFloatLE(1,28);
    for (let i=0;i<count;i++) b.writeUInt16LE([0,1,index][i%3],36+2*i);
    d.bufferViews=[{buffer:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:2*count}];
    d.accessors=[
      {bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]},
      {bufferView:1,componentType:5123,count,type:'SCALAR'},
    ];
    d.buffers=[{byteLength:b.length,uri:'data:application/gltf-buffer;base64,'+b.toString('base64')}];
  });
}

test('validates triangle indices and charges scene budget for each mesh instance',async()=>{
  const bytes=indexed(2,3,2);
  assert.equal(inspectModel(bytes).triangles,2);
  assert.equal((await loadModel(bytes)).children.length,2);
  assert.throws(()=>inspectModel(indexed(3)),/indices/);
  assert.throws(()=>inspectModel(indexed(2,4)),/triangle/);
  assert.throws(()=>inspectModel(indexed(2,75003,2)),/geometry budget/);
});
