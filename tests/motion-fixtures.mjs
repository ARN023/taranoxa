// Original trail pennant, with an embedded, three-joint linear animation.
import {crc32,deflateSync} from 'node:zlib';
import {writeFileSync} from 'node:fs';

export function flagFixture() {
  const data=[],accessors=[],bufferViews=[];
  let offset=0;
  function attribute(values,type,size,componentType=5126,bounds=false) {
    const bytes=componentType===5126?Float32Array.from(values):Uint16Array.from(values);
    const view=bufferViews.length;
    bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.byteLength});
    data.push(Buffer.from(bytes.buffer));
    offset+=bytes.byteLength;
    if (offset%4) {data.push(Buffer.alloc(4-offset%4));offset+=4-offset%4;}
    const attrs={bufferView:view,componentType,type,count:values.length/size};
    if (bounds) {
      const sets=Array.from({length:size},(_,i)=>bytes.filter((_,j)=>j%size===i));
      attrs.min=sets.map(set=>Math.min(...set));
      attrs.max=sets.map(set=>Math.max(...set));
    }
    accessors.push(attrs);
    return view;
  }
  const points=[],uv=[],joints=[],weights=[],indices=[];
  for (let i=0;i<=32;i++) {
    const u=i/32;
    const f=Math.min(2,u*3),j=Math.min(1,Math.floor(f));
    for (const v of [0,1]) {
      points.push(u,(.5-v)*.58*(1-.17*u),0);
      uv.push(u,v);
      joints.push(j,j+1,0,0);
      weights.push(1-(f-j),f-j,0,0);
    }
    const a=i*2;
    if (i) indices.push(a-2,a-1,a,a,a-1,a+1);
  }
  const attributes={POSITION:attribute(points,'VEC3',3,5126,true),TEXCOORD_0:attribute(uv,'VEC2',2),
    JOINTS_0:attribute(joints,'VEC4',4,5123),WEIGHTS_0:attribute(weights,'VEC4',4)};
  const primitive={attributes,material:0,indices:attribute(indices,'SCALAR',1,5123)};
  const inverseBindMatrices=attribute([0,1,2].flatMap(j=>
    [1,0,0,0, 0,1,0,0, 0,0,1,0, -j/3,0,0,1]),'MAT4',16);
  const times=Array.from({length:17},(_,j)=>j/16);
  const input=attribute(times,'SCALAR',1,5126,true);
  const channels=[],samplers=[];
  for (const node of [0,1,2]) {
    const output=attribute(times.flatMap(t=>{
      const a=(node===0?.14:.37)*Math.sin(Math.PI*2*t-node*1.8);
      return [0,Math.sin(a)*.91,Math.sin(a)*Math.sqrt(1-.91**2),Math.cos(a)];
    }),'VEC4',4);
    samplers.push({input,output,interpolation:'LINEAR'});
    channels.push({sampler:node,target:{node,path:'rotation'}});
  }
  const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,3]}],
    nodes:[{children:[1]},{translation:[1/3,0,0],children:[2]},{translation:[1/3,0,0]},{mesh:0,skin:0}],
    meshes:[{primitives:[primitive]}],materials:[{doubleSided:true,pbrMetallicRoughness:{metallicFactor:0}}],
    skins:[{skeleton:0,joints:[0,1,2],inverseBindMatrices}],animations:[{samplers,channels}],
    accessors,bufferViews,buffers:[{byteLength:offset}]};
  return {doc,bin:Buffer.concat(data)};
}

export function binary({doc,bin}) {
  const text=JSON.stringify(doc);
  const json=Buffer.from(text.padEnd(Math.ceil(text.length/4)*4));
  const words=(...values)=>Buffer.from(Uint32Array.from(values).buffer);
  return Buffer.concat([words(0x46546c67,2,json.length+bin.length+28,json.length,0x4e4f534a),
    json,words(bin.length,0x004e4942),bin]);
}

function chunk(type,body) {
  const data=Buffer.concat([Buffer.from(type),body]);
  const size=Buffer.alloc(4),sum=Buffer.alloc(4);
  size.writeUInt32BE(body.length);sum.writeUInt32BE(crc32(data));
  return Buffer.concat([size,data,sum]);
}

// Baseline RGB PNG containing a mountain badge and stitched stripes.
export function badge() {
  const w=384,h=192;
  const header=Buffer.alloc(13);
  header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=2;
  const bytes=Buffer.alloc(h*(w*3+1));
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const u=x-w/2,v=y-h/2;
    const r=Math.hypot(u,v);
    let rgb=[20,111,115];
    if (Math.abs(v)>81||Math.abs(u)>178) rgb=[255,182,64];
    else if (Math.abs(v)>72 && x%15<8) rgb=[255,222,148];
    if (r<72) rgb=[255,222,148];
    if (r<64) rgb=[222,82,39];
    if (Math.hypot(u-24,v+24)<14) rgb=[255,196,77];
    if (r<64&&v>Math.min(-37+Math.abs(u+13)*1.27,-2+Math.abs(u-34))) rgb=[255,243,194];
    if (r<64&&v>4+Math.abs(u+13)*.88) rgb=[25,92,104];
    for (let i=0;i<3;i++) bytes[y*(w*3+1)+1+x*3+i]=rgb[i]-((x+y)%4===0?12:0);
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(bytes)),chunk('IEND',Buffer.alloc(0))]);
}
if (process.argv.includes('--write')) {
  const dir=new URL('../examples/graph/',import.meta.url);
  writeFileSync(new URL('pennant.glb',dir),binary(flagFixture()));
  writeFileSync(new URL('ridge.png',dir),badge());
}
