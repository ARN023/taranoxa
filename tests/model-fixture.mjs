// Rebuild both encodings of the original faceted crystal fixture.
import {mkdirSync, writeFileSync} from 'node:fs';

const root = new URL('../examples/graph/',import.meta.url);
mkdirSync(root,{recursive:true});
const parts = [[],[],[]];
const sides = 8;
function band(y1,r1,y2,r2,metal=false) {
  const point = (i,y,r) => [r*Math.cos(i*Math.PI*2/sides),y,r*Math.sin(i*Math.PI*2/sides)];
  for (let i=0;i<sides;i++) {
    const part = parts[metal ? 2 : i%2];
    const a = point(i,y1,r1), b = point(i,y2,r2), c = point(i+1,y2,r2), d = point(i+1,y1,r1);
    if (r2) part.push(...a,...b,...c);
    if (r1) part.push(...a,...c,...d);
  }
}
band(-1.4,0,-.6,.75);
band(-.6,.75,.6,.75);
band(.6,.75,1.4,0);
for (const y of [-.54,.54]) {
  band(y-.10,.73,y-.06,.85,true);
  band(y-.06,.85,y+.06,.85,true);
  band(y+.06,.85,y+.10,.73,true);
}
let cursor = 0;
const doc = {
  asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{children:[1]},{mesh:0}],
  meshes:[{primitives:parts.map((_,i)=>({attributes:{POSITION:i},material:i}))}],
  materials:[[.03,.71,.83],[.02,.37,.62],[.99,.51,.10]].map((rgb,i)=>({
    pbrMetallicRoughness:{baseColorFactor:[...rgb,1],roughnessFactor:.32,metallicFactor:i===2?.55:.18},
    emissiveFactor:rgb.map(v=>v*.075),
  })),
  bufferViews:[],accessors:[],
};
const raw = Buffer.concat(parts.map((values,i)=>{
  const f = Float32Array.from(values);
  const xyz = [0,1,2].map(axis=>f.filter((_,j)=>j%3===axis));
  doc.bufferViews.push({buffer:0,byteLength:f.byteLength,byteOffset:cursor,target:34962});
  doc.accessors.push({bufferView:i,type:'VEC3',componentType:5126,count:f.length/3,
    min:xyz.map(a=>Math.min(...a)),max:xyz.map(a=>Math.max(...a))});
  cursor += f.byteLength;
  return Buffer.from(f.buffer);
}));
doc.buffers = [{byteLength:raw.length}];
const text = JSON.stringify(doc);
const json = Buffer.from(text.padEnd(Math.ceil(text.length/4)*4));
function words(...values) {
  const b=Buffer.alloc(values.length*4);
  values.forEach((v,i)=>b.writeUInt32LE(v,i*4));
  return b;
}
const glb = Buffer.concat([words(0x46546c67,2,28+json.length+raw.length,json.length,0x4e4f534a),json,
  words(raw.length,0x004e4942),raw]);
doc.buffers[0].uri = 'data:application/octet-stream;base64,' + raw.toString('base64');
writeFileSync(new URL('model.glb',root),glb);
writeFileSync(new URL('model.gltf',root),JSON.stringify(doc,null,2)+'\n');
