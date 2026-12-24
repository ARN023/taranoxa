// Strict local glTF 2.0 profile. Validate all data before passing bytes to Three.
import {createHash} from 'node:crypto';
import {parseJSON} from '../scene/files.js';

export const modelLimit = 2 * 1024 * 1024;
const number = (v, limit = 1e5) => Number.isFinite(v) && Math.abs(v) <= limit;
const fraction = v => number(v, 1) && v >= 0;
const uint = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
const list = (v, max) => Array.isArray(v) && v.length > 0 && v.length <= max;
const vector = (v, n, check) => Array.isArray(v) && v.length === n && v.every(check);
const label = v => typeof v === 'string' && v.length <= 128 && !/[\u0000-\u001f]/.test(v);
const optional = (value, fallback) => value === undefined ? fallback : value;

function check(ok, detail) {
  if (!ok) throw new Error('Invalid or unsupported glTF ' + detail);
}

function fields(obj, allowed) {
  check(obj && Object.getPrototypeOf(obj) === Object.prototype &&
    Object.keys(obj).every(key => allowed.includes(key)) &&
    (obj.name === undefined || label(obj.name)), 'object or property');
}

function at(array, index) {
  check(uint(index, array.length - 1), 'reference');
  return array[index];
}

function parseGLB(bytes) {
  check(bytes.length >= 28 && bytes.readUInt32LE(4) === 2 && bytes.readUInt32LE(8) === bytes.length, 'header');
  const offset = 20 + bytes.readUInt32LE(12);
  check(offset % 4 === 0 && offset + 8 <= bytes.length && bytes.readUInt32LE(16) === 0x4e4f534a &&
    bytes.readUInt32LE(offset + 4) === 0x004e4942 && bytes.length % 4 === 0 &&
    bytes.readUInt32LE(offset) === bytes.length - offset - 8, 'chunks');
  return {doc:parseJSON(bytes.subarray(20, offset)), bin:bytes.subarray(offset + 8)};
}

function payload(doc, bin) {
  check(list(doc.buffers, 1), 'buffer count');
  const b = doc.buffers[0];
  fields(b, ['name','byteLength','uri']);
  check(uint(b.byteLength, modelLimit) && b.byteLength > 0, 'buffer length');
  if (bin) {
    check(b.uri === undefined && b.byteLength <= bin.length && bin.length - b.byteLength < 4 &&
      bin.subarray(b.byteLength).every(v => v === 0), 'binary buffer');
    return bin.subarray(0, b.byteLength);
  }
  check(typeof b.uri === 'string' && /^data:application\/(octet-stream|gltf-buffer);base64,/.test(b.uri),
    'embedded buffer URI');
  const data = b.uri.slice(b.uri.indexOf(',') + 1);
  const bytes = Buffer.from(data, 'base64');
  check(bytes.length === b.byteLength && bytes.toString('base64') === data, 'buffer encoding');
  return bytes;
}

// Bound the sum as well as each range. Overlapping views can multiply decoding cost.
function readAccessors(doc, bytes) {
  check(list(doc.bufferViews,256) && list(doc.accessors,256), 'accessor or view count');
  let footprint = 0;
  for (const view of doc.bufferViews) {
    fields(view,['name','buffer','byteLength','byteOffset','byteStride','target']);
    const offset = optional(view.byteOffset,0);
    check(view.buffer === 0 && uint(offset,bytes.length) && uint(view.byteLength,bytes.length-offset) &&
      view.byteLength > 0 && [undefined,34962,34963].includes(view.target), 'view');
    if (view.byteStride !== undefined) {
      check(uint(view.byteStride,252) && view.byteStride >= 4 && view.byteStride % 4 === 0, 'stride');
    }
    footprint += view.byteLength;
    check(footprint <= 2 * modelLimit, 'view budget');
  }
  let samples = 0;
  return doc.accessors.map(a => {
    fields(a,['name','bufferView','byteOffset','componentType','count','type','min','max','normalized']);
    const view = at(doc.bufferViews,a.bufferView);
    const scalar = a.type === 'SCALAR';
    const components = a.type==='MAT4'?16:['','SCALAR','VEC2','VEC3','VEC4'].indexOf(a.type);
    const size = a.componentType === 5121 ? 1 : a.componentType === 5123 ? 2 : 4;
    const float=a.componentType===5126;
    check(components > 0 && (float||((scalar||components===4)&&[5121,5123].includes(a.componentType))||
        (scalar&&a.componentType===5125)) &&
      uint(a.count,150000) && a.count > 0 && [undefined,false].includes(a.normalized), 'accessor');
    samples += components * a.count;
    check(samples <= 1000000, 'accessor budget');
    const row = components * size, stride = view.byteStride ?? row;
    const start = optional(a.byteOffset,0), first = (view.byteOffset ?? 0) + start;
    check(uint(start,view.byteLength) && start % size === 0 && first % size === 0 &&
      stride >= row && start + stride * (a.count-1) + row <= view.byteLength &&
      (scalar ? !view.byteStride && view.target !== 34962 : view.target !== 34963), 'accessor bounds');
    if (stride !== row) {
      check((start % stride) + row <= stride &&
        start - (start % stride) + stride * a.count <= view.byteLength, 'interleaved layout');
    }
    const lo = Array(components).fill(Infinity), hi = Array(components).fill(-Infinity);
    const read=(i,j=0)=>{
      const offset=first+i*stride+j*size;
      return float?bytes.readFloatLE(offset):bytes.readUIntLE(offset,size);
    };
    for (let i=0; i<a.count; i++) {
      for (let j=0; j<components; j++) {
        const v=read(i,j);
        check(!float || number(v), 'non-finite or oversized vertex');
        lo[j] = Math.min(lo[j],v);
        hi[j] = Math.max(hi[j],v);
      }
    }
    for (const [bound,actual] of [[a.min,lo],[a.max,hi]]) {
      if (bound !== undefined) check(vector(bound,components,(v,j) =>
        Number.isFinite(v) && (float ? Math.fround(v) : v) === actual[j]), 'accessor extrema');
    }
    return {type:a.type,count:a.count,lo,hi,hasBounds:!!(a.min && a.max),read,float,stride,row};
  });
}

function validateMaterial(material) {
  fields(material,['name','pbrMetallicRoughness','doubleSided','emissiveFactor','alphaMode','alphaCutoff']);
  const pbr = optional(material.pbrMetallicRoughness,{});
  fields(pbr,['baseColorFactor','metallicFactor','roughnessFactor']);
  check([undefined,true,false].includes(material.doubleSided) &&
    [undefined,'OPAQUE','BLEND','MASK'].includes(material.alphaMode) &&
    [material.alphaCutoff,pbr.metallicFactor,pbr.roughnessFactor].every(v=>v===undefined || fraction(v)) &&
    (material.emissiveFactor === undefined || vector(material.emissiveFactor,3,fraction)) &&
    (pbr.baseColorFactor === undefined || vector(pbr.baseColorFactor,4,fraction)), 'material');
}

// One embedded skeleton with an optional local rotation/translation clip.
// No user-authored property binding paths are passed to the animation mixer.
function rigInfo(doc,accessors) {
  if (doc.skins===undefined && doc.animations===undefined) return null;
  check(list(doc.skins,1)&&list(doc.nodes,256),'skin count');
  const skin=doc.skins[0];
  fields(skin,['name','joints','skeleton','inverseBindMatrices']);
  check(list(skin.joints,64)&&new Set(skin.joints).size===skin.joints.length,'joints');
  for (const j of skin.joints) at(doc.nodes,j);
  if (skin.skeleton!==undefined) at(doc.nodes,skin.skeleton);
  const ibm=at(accessors,skin.inverseBindMatrices);
  check(ibm.type==='MAT4'&&ibm.count===skin.joints.length&&ibm.stride===ibm.row,'inverse bind matrices');
  for (let i=0;i<ibm.count;i++) {
    check([3,7,11].every(j=>ibm.read(i,j)===0)&&ibm.read(i,15)===1,'non-affine skin matrix');
  }
  const result={joints:skin.joints.length,clipSeconds:0};
  if (doc.animations===undefined) return result;
  check(list(doc.animations,1),'clip count');
  const clip=doc.animations[0];
  fields(clip,['name','channels','samplers']);
  check(list(clip.channels,128)&&list(clip.samplers,128),'clip tracks');
  const targets=new Set(),samplers=new Set();
  let keys=0;
  for (const channel of clip.channels) {
    fields(channel,['target','sampler']);
    const track=at(clip.samplers,channel.sampler);
    fields(track,['input','output','interpolation']);
    fields(channel.target,['node','path']);
    const {node,path}=channel.target;
    const key=node+'-'+path;
    check(skin.joints.includes(node)&&['rotation','translation'].includes(path)&&!targets.has(key)&&
      [undefined,'LINEAR','STEP'].includes(track.interpolation),'joint target');
    targets.add(key);samplers.add(channel.sampler);
    const time=at(accessors,track.input),values=at(accessors,track.output);
    keys+=time.count;
    check(keys<=16384&&time.count>=2&&time.type==='SCALAR'&&time.float&&time.hasBounds&&time.lo[0]>=0&&
      time.hi[0]<=60&&values.type===(path==='rotation'?'VEC4':'VEC3')&&values.float&&
      values.stride===values.row&&values.count===time.count,'track data');
    for (let i=0;i<time.count;i++) {
      if (i) check(time.read(i)>time.read(i-1),'track order');
      if (path==='rotation') check(Math.abs(Math.hypot(...[0,1,2,3].map(j=>values.read(i,j)))-1)<.0001,'rotation keys');
    }
    result.clipSeconds=Math.max(result.clipSeconds,time.hi[0]);
  }
  check(samplers.size===clip.samplers.length,'unreferenced sampler');
  return result;
}

function measure(doc, accessors) {
  const rig=rigInfo(doc,accessors);
  let weightedVertices=0,skinUses=0;
  const materials = optional(doc.materials,[]);
  check(Array.isArray(materials) && materials.length <= 64 && list(doc.meshes,128), 'materials or meshes');
  materials.forEach(validateMaterial);
  const meshes = doc.meshes.map(mesh => {
    fields(mesh,['name','primitives']);
    check(list(mesh.primitives,64), 'primitives');
    let triangles = 0, vertices = 0;
    const skinned=mesh.primitives[0]?.attributes?.JOINTS_0!==undefined;
    for (const p of mesh.primitives) {
      fields(p,['attributes','material','indices','mode']);
      check(p.mode === undefined || p.mode === 4, 'primitive mode');
      if (p.material !== undefined) at(materials,p.material);
      fields(p.attributes,['POSITION','NORMAL','TEXCOORD_0','COLOR_0','JOINTS_0','WEIGHTS_0']);
      const position = at(accessors,p.attributes.POSITION);
      check(position.type === 'VEC3' && position.hasBounds, 'POSITION accessor');
      vertices += position.count;
      check((p.attributes.JOINTS_0!==undefined)===skinned&&(p.attributes.WEIGHTS_0!==undefined)===skinned,'skin attributes');
      if (skinned) {
        const joint=at(accessors,p.attributes.JOINTS_0),weights=at(accessors,p.attributes.WEIGHTS_0);
        weightedVertices+=weights.count;
        check(rig&&weightedVertices<=200000&&joint.type==='VEC4'&&!joint.float&&
          Math.max(...joint.hi)<rig.joints&&weights.type==='VEC4'&&weights.float&&
          Math.min(...weights.lo)>=0&&Math.max(...weights.hi)<=1,'joint indices or weights');
        for (let i=0;i<weights.count;i++) {
          check(Math.abs(weights.read(i)+weights.read(i,1)+weights.read(i,2)+weights.read(i,3)-1)<.0001,'weights sum');
        }
      }
      for (const [key,id] of Object.entries(p.attributes)) {
        const a = at(accessors,id);
        check(a.count === position.count, 'attribute count');
        if (key === 'TEXCOORD_0') check(a.type === 'VEC2', 'texture coordinates');
        if (key === 'NORMAL') check(a.type === 'VEC3', 'normals');
        if (key === 'COLOR_0') check(a.float && ['VEC3','VEC4'].includes(a.type) && a.lo.every(fraction) &&
          a.hi.every(fraction), 'colors');
      }
      let count = position.count;
      if (p.indices !== undefined) {
        const index = at(accessors,p.indices);
        check(index.type === 'SCALAR' && !index.float && index.hi[0] < count, 'triangle indices');
        count = index.count;
      }
      check(count % 3 === 0, 'incomplete triangle');
      triangles += count / 3;
    }
    return {triangles, vertices, drawCalls:mesh.primitives.length,skinned};
  });

  check(list(doc.nodes,256) && list(doc.scenes,1) && optional(doc.scene,0) === 0, 'scene');
  const scene = doc.scenes[0];
  fields(scene,['name','nodes']);
  check(list(scene.nodes,256),'scene roots');
  let triangles = 0, drawCalls = 0, vertices = 0;
  const seen = new Set();
  function visit(index, depth, scale) {
    check(depth <= 24 && !seen.has(index), 'node cycle, shared parent or nesting depth');
    seen.add(index);
    const node = at(doc.nodes,index);
    fields(node,['name','translation','rotation','scale','mesh','children','skin']);
    if (node.skin!==undefined) {
      check(rig&&node.skin===0&&node.mesh!==undefined&&++skinUses===1,'skin instance');
    }
    if (node.translation !== undefined) check(vector(node.translation,3,v=>number(v)), 'translation');
    if (node.rotation !== undefined) check(vector(node.rotation,4,v=>number(v,1)) &&
      Math.abs(Math.hypot(...node.rotation)-1) < 0.0001, 'quaternion');
    if (node.scale !== undefined) {
      check(vector(node.scale,3,v=>number(v,1e4)), 'scale');
      scale *= Math.max(...node.scale.map(Math.abs));
      check(scale <= 1e4, 'nested scale');
    }
    if (node.mesh !== undefined) {
      const mesh = at(meshes,node.mesh);
      check(mesh.skinned===(node.skin===0),'mesh skin binding');
      triangles += mesh.triangles;
      drawCalls += mesh.drawCalls;
      vertices += mesh.vertices;
      check(triangles <= 50000 && drawCalls <= 256 && vertices <= 200000, 'geometry budget');
    }
    if (node.children !== undefined) {
      check(list(node.children,256), 'children');
      for (const child of node.children) visit(child,depth+1,scale);
    }
  }
  for (const root of scene.nodes) visit(root,1,1);
  check(seen.size === doc.nodes.length && triangles > 0, 'unreachable nodes or empty scene');
  check(!rig||skinUses===1,'unused skin');
  return {triangles,drawCalls,...(rig?{rig}:{})};
}

export function inspectModel(bytes, expectedHash) {
  check(Buffer.isBuffer(bytes) && bytes.length > 0 && bytes.length <= modelLimit, 'file size');
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (expectedHash !== undefined && sha256 !== expectedHash) throw new Error('Model SHA-256 mismatch');
  const binary = bytes.toString('latin1',0,4) === 'glTF';
  const {doc,bin} = binary ? parseGLB(bytes) : {doc:parseJSON(bytes)};
  fields(doc,['asset','scene','scenes','nodes','meshes','materials','buffers','bufferViews','accessors','skins','animations']);
  fields(doc.asset,['version','minVersion','generator','copyright']);
  check(doc.asset.version === '2.0' && [undefined,'2.0'].includes(doc.asset.minVersion) &&
    [doc.asset.generator,doc.asset.copyright].every(v=>v===undefined || label(v)), 'asset version or metadata');
  const accessors = readAccessors(doc,payload(doc,bin));
  return {sha256,bytes:bytes.length,type:binary ? 'model/gltf-binary' : 'model/gltf+json',
    ...measure(doc,accessors),source:'local',license:'NOASSERTION'};
}
