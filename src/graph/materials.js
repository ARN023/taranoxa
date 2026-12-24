import * as THREE from 'three';
import {atlas,finishLight} from './geography.js';
import {random} from './expression.js';

export function pattern(texture) {
  const {type,seed=0,accent='#909090'}=texture;
  const planet=type==='oceanic'||type==='crater';
  const size=type==='strata'?512:128,bytes=planet?atlas(type,seed):new Uint8Array(size*size*4);
  const low=[1,3,5].map(i=>parseInt(accent.slice(i,i+2),16));
  const tau=Math.PI*2;
  if(!planet)for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const u=x/size,v=y/size,k=x+y*size;
    const noise=random(k+seed*1777);
    let h;
    if(type==='strata'){
      const lat=v+.0031*Math.sin(6*Math.PI*u+v*42)+.002*Math.sin(tau*(8*u+5*v))+.0016*(noise-.5);
      h=.62+.138*Math.sin(lat*33)+.073*Math.sin(lat*112+seed)+.061*Math.cos(lat*320)
        +.052*Math.cos(lat*598)+.076*Math.sin(lat*13+seed)+.063*random(Math.floor(lat*289))+.039*noise;
    }else if(type==='frost'){
      h=.45+.12*Math.sin(19*u+4*Math.sin(v*16))+.24*noise+.12*Math.sin(37*v+11*u);
      h+=.27*Math.exp(-Math.abs(Math.cos(17*u+v+Math.sin(v*13)))*22);
    }else if(type==='brushed'){
      const r=Math.hypot(x-64,y-64);
      h=.52+.14*Math.sin(5*r)+.26*noise+.075*Math.sin(13*r);
    }else if(type==='plasma'){
      let p=0;
      for(let i=1;i<6;i++){
        const a=(1<<i)*tau;
        p+=Math.sin(a*u+2*Math.cos(a*v))*Math.sin(a*v+1.6*Math.sin(a*u))/(i+.15);
      }
      h=Math.min(1,Math.max(.04,.64+p*.26+noise*.27));
    }else if(type==='celHair') h=1;
    else if(type==='filament') h=.32+.36*random(Math.round(x+2*Math.sin(v*tau))+177)+.19*noise+.13*Math.sin(4*Math.PI*v);
    else if(type==='dermis') h=.68+.22*noise+.09*Math.sin(tau*(3*u+v));
    else if (type==='weave') {
      const warp=((x>>3)+(y>>3))%2;
      h=.17+.65*Math.sin(Math.PI*((warp?x:y)%8)/8)+.18*noise;
    } else if (type==='timber') {
      const grain=16*v+.31*Math.sin(tau*u+seed)+.15*Math.sin(tau*(2*u+4*v));
      h=.40+.39*Math.cos(tau*grain)+.2*noise;
    } else if(type==='bark') {
      const w=u*15+.39*Math.sin(tau*(2*v+u))+.23*Math.sin(tau*(v-4*u));
      h=.19+.62*Math.pow(Math.abs(Math.sin(Math.PI*w)),.6)+.18*noise;
    }else if(type==='pitted'){
      let d=2;
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const a=(x>>4)+i,b=(y>>4)+j,s=seed+((a+8)%8)*713+((b+8)%8)*17;
        d=Math.min(d,Math.hypot(x/16-a-random(s),y/16-b-random(s+1)));
      }
      h=.27+.2*noise+.52*Math.min(1,d*2.6);
    }else if(type==='mottled') h=.5+.24*noise+.21*Math.sin(tau*(u+2*v)+Math.cos(7*u*tau))+.14*Math.sin(9*v*tau);
    else if(type==='brush') h=.43+.32*random(y+seed*77)+.23*noise;
    else if(type==='mineral') h=.47+.2*Math.sin(tau*(2*u+v)+Math.cos(tau*(5*v-u)))+.31*noise;
    else if(type==='ripple') h=.52+.23*Math.sin(tau*7*v+1.3*Math.sin(tau*(u+v)))+.18*Math.sin(tau*(2*u+13*v))+.06*noise;
    else if (type==='checker') h=((x>>6)+(y>>6))%2;
    else h=noise**.4;
    for (let i=0;i<3;i++) bytes[4*k+i]=Math.round(low[i]+(255-low[i])*Math.min(1,h));
    bytes[4*k+3]=255;
  }
  const map=new THREE.DataTexture(bytes,planet?1024:size,planet?512:size);
  map.generateMipmaps=true;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  return map;
}

export function materialMap(texture,images,resource,gltf=false) {
  if (!texture) return null;
  return resource('map:'+gltf+':'+JSON.stringify(texture),()=>{
    let map;
    if (texture.type==='png') {
      const image=images.get(texture.asset);
      if (!image) throw new Error('Missing texture PNG');
      map=new THREE.Texture(image);
      map.flipY=!gltf;
    } else map=pattern(texture);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.repeat.set(...(texture.tile??[1,1]));
    map.colorSpace=THREE.SRGBColorSpace;
    map.needsUpdate=true;
    return map;
  });
}

export function physicalMaterial(base,finish,map) {
  const options={...base,map};
  if(['pitted','mottled','bark','brush','timber'].includes(finish.texture?.type))options.roughnessMap=map;
  if (finish.bump) Object.assign(options,{bumpMap:map,bumpScale:finish.bump});
  const material=!finish.clearcoat&&!finish.sheen?new THREE.MeshStandardMaterial(options):new THREE.MeshPhysicalMaterial({...options,clearcoat:finish.clearcoat??0,clearcoatRoughness:.22,
    sheen:finish.sheen??0,sheenColor:new THREE.Color(base.color),sheenRoughness:.8});
  return finishLight(material,finish.texture?.type);
}
