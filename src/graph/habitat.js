import {mirror} from './reflection.js';
import {channels} from './channel.js';
import {grove,fern} from './grove.js';
import * as T from 'three';
import {drift,grain,flow} from './habitat-shaders.js';
import {random} from './expression.js';
import {pattern} from './materials.js';

const {sin,cos,abs,max,min,pow}=Math;
const tau=2*Math.PI;
const color=v=>new T.Color(v);
const vec=(...p)=>new T.Vector3(...p);
const clamp=t=>max(0,min(1,t));
function smooth(a,b,t){const f=clamp((t-a)/(b-a));return f*f*(3-2*f)}
function noise(x,y,seed){
  const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j);
  const n=(a,b)=>random(seed+173*a+9833*b);
  return (1-v)*((1-u)*n(i,j)+u*n(i+1,j))+v*((1-u)*n(i,j+1)+u*n(i+1,j+1));
}
function grid(width,depth,point){
  const g=new T.PlaneGeometry(1,1,width,depth);
  g.rotateX(-Math.PI/2);
  const pos=g.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){
    const [x,y,z,c]=point(i%(width+1)/width,Math.floor(i/(width+1))/depth);
    pos.setXYZ(i,x,y,z);colors.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();return g;
}
// Each twig carries a fan of individually curved leaves. The center ridge
// and the edges have different normals and reflectance, even in silhouette.
function foliage(rand,cinematic){
  const p=[],uv=[],c=[],idx=[];
  const rows=cinematic?5:4, fans=cinematic?22:16;
  for(let i=0;i<fans;i++){
    const a=i*2.4+rand()*.63,r=.09+.61*rand(),y=rand()*.91-.29;
    for(let k=0;k<5;k++){
      const t=a+k*1.71+rand()*.39,dx=cos(t),dz=sin(t);
      const length=.291+.243*rand(),width=.087+.101*rand(),up=.75*rand()-.34;
      const roll=rand()*1.62-.81;
      const tone=.69+.42*rand()+.26*y;
      for(let j=0;j<=rows;j++){
        const f=j/rows, arc=sin(Math.PI*f), w=width*(.018+arc**.81);
        for(let s=-1;s<=1;s++){
          const b=f*length,h=s*w*cos(roll),n=p.length/3;
          p.push(r*cos(a)+dx*b-dz*h,y+up*f+.079*arc+s*w*sin(roll)-abs(s)*w*.31,r*sin(a)+dz*b+dx*h);
          uv.push(.5+.5*s,f);
          const light=tone*(.58+.51*f+(s===0?.14:0));
          c.push(light*(.73+.31*f),light,light*.82);
          if(s>-1&&j)idx.push(n-4,n-1,n,n-4,n,n-3);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [k,arr,d] of [['position',p,3],['uv',uv,2],['color',c,3]])g.setAttribute(k,new T.Float32BufferAttribute(arr,d));
  g.setIndex(idx);g.computeVertexNormals();
  const normal=g.attributes.normal;
  for(let i=0;i<normal.count;i++)normal.setXYZ(i,.65*normal.getX(i),.65+.35*abs(normal.getY(i)),.65*normal.getZ(i));
  return g;
}

function blades(rand){
  const p=[],uv=[],c=[],idx=[];
  for(let i=0;i<6;i++){
    const a=i*2.4+rand(),x=cos(a),z=sin(a),r=rand()*.132;
    const base=0;
    const h=.17+rand()*.25;
    const w=.009+rand()*.011;
    const lean=h*(.22+rand()*.55);
    for(let j=0;j<=3;j++)for(const s of [-1,1]){
      const f=j/3,b=r+lean*f*f,side=w*s*(1-.982*f);
      const k=p.length/3;
      p.push(b*x-side*z,base+h*f,b*z+side*x);
      uv.push((s+1)*.5,f);
      const light=.23+.96*f;
      c.push(light*(.67+f*.55),light,light*.91);
      if(s===1&&j)idx.push(k-3,k-2,k,k-3,k,k-1);
    }
  }
  const g=new T.BufferGeometry();
  for(const [k,arr,d] of [['position',p,3],['uv',uv,2],['color',c,3]])g.setAttribute(k,new T.Float32BufferAttribute(arr,d));
  g.setIndex(idx);g.computeVertexNormals();
  const normal=g.attributes.normal;
  for(let i=0;i<normal.count;i++)normal.setXYZ(i,normal.getX(i)*.5,.78,normal.getZ(i)*.5);
  return g;
}

export function habitat(style){
  const o=style.world,{seed,level,biome,wind,direction,weather}=o;
  const river=biome==='river',forest=biome==='forest',sand=biome==='dunes',snow=biome==='snow';
  const cinematic=style.finish==='cinematic',detail=(cinematic?1:style.finish?.73:.31)*o.detail;
  const root=new T.Group(),owned=new Set();
  const own=v=>{owned.add(v);return v};
  let reflection,surface;
  const uniforms={footA:{value:vec(500,0,500)},footB:{value:vec(500,0,500)},fieldTime:{value:0},fieldActor:{value:vec(500,0,500)},
    fieldWind:{value:new T.Vector2(wind*cos(direction),wind*sin(direction))}};
  let state=seed+884;
  const rand=()=>random(++state);
  const n=(x,z)=>noise(x,z,seed);
  const corridor=o.clearance??0;
  const field=o.channels?channels(o.channels):null;
  const meander=x=>(o.bend??0)*(sin(.385*x)+.23*sin(.8*x));
  const bank=x=>1.36+sin(x*.69)*.23+sin(x*1.17)*.1;
  function height(x,z){
    const distance=Math.hypot(x*.61,z);
    const macro=(corridor&&z>0?smooth(9,23,z):smooth(3,17,distance))*(1.4+3.9*n(x*.134,z*.114));
    const d=abs(z-(river?meander(x):0)),roll=smooth(.6,2.5,Math.max(0,d-corridor));
    const bump=.36*n(x*.57,z*.57)+.19*n(1.6*x,1.6*z)+.045*sin(7*x+z);
    if(field){
      const edge=field(x,z)+.068*sin(x*3.4+z*1.7)*sin(z*4.);
      return level+smooth(-.27,.39,edge)*(.366+.31*bump)+macro*smooth(.42,1.5,edge)*.24;
    }
    if(river)return level+smooth(bank(x)-.54,bank(x)+.63,d)*(.35+bump*.42)+macro*smooth(2,5,d);
    return level+roll*(bump-.12+macro+(sand?.76*sin(x*.54+z*.47):0));
  }
  function add(geometry,material){
    const mesh=new T.Mesh(own(geometry),own(material));root.add(mesh);return mesh;
  }
  const mat=options=>new T.MeshStandardMaterial(options);
  const noiseTex=own(pattern({type:'mineral',seed,accent:'#161e25'}));
  noiseTex.wrapS=noiseTex.wrapT=T.RepeatWrapping;noiseTex.needsUpdate=true;
  const earth=color(sand?'#d89854':snow?'#a0a9bb':forest?'#855b3f':'#917043');
  const turf=color(snow?'#f6f8ff':sand?'#ffe3ae':forest?'#445d2d':river?'#647e36':'#82953c');
  const span=f=>{const t=f*2-1;return t*(9+27*t*t*t*t)};
  const cells=field?(cinematic?264:198):cinematic?174:118;
  add(grid(cells,cells,(u,v)=>{
    const x=span(u)*(1+corridor*.25),z=span(v),h=height(x,z);
    let mask=.27+.8*n(x*.92,z*.92);
    if(forest)mask*=smooth(.38,.95,abs(z+.32*sin(x*.85))+.21*n(x*3,z*4));
    if(river)mask*=smooth(.28,.48,h-level);
    const tint=earth.clone().lerp(turf,clamp(mask)).multiplyScalar(.59+.49*n(x*3,z*3));
    if(river&&h<level+.24)tint.multiplyScalar(.57);
    return [x,h,z,tint];
  }),grain(mat({vertexColors:true}),noiseTex,weather==='rain'||river?.45:.08));
  // Jagged ridgelines surrounding the entire orbit.
  for(let j=0;j<3;j++){
    const g=grid(cinematic?416:314,20,(u,v)=>{
      const a=u*tau,rad=22+8*j+v*5;
      const x=cos(a)*rad*(1+corridor*.25),z=-sin(a)*rad;
      const ridge=5+3*j+5.2*(n(cos(a)*6,j*17+sin(a)*6)-.5)+1.48*n(cos(a)*17,sin(a)*17);
      const y=-2+(v+.084*sin(v*3.141593))*(ridge+.48*sin(x*.91+z*.75)+.48*n(x*.5,z*.5));
      const c=color(sand?'#ae6945':j?'#606276':'#34494a').lerp(color(style.mist),.06+j*.09);
      if(!sand&&j&&y>ridge*.76+1.4*n(x*.84,z))c.lerp(color('#ffede0'),.83);
      return [x,y+level,z,c];
    });
    add(g,mat({vertexColors:true,side:T.DoubleSide,roughness:.98})).userData.noCast=true;
  }
  if(river){
    reflection=mirror(style,uniforms,own);
    const water=grid(field?186:240,field?186:56,(u,v)=>{
      if(field){
        const x=span(u),z=span(v),d=field(x,z);
        return [x,level+.205,z,color('#072e36').lerp(color('#217c70'),smooth(-1.21,.28,d))];
      }
      const x=u*54-27,z=(v-.5)*4.8,d=abs(z)/bank(x);
      return [x,level+.205,z+meander(x),color('#10565b').lerp(color('#68b298'),smooth(.26,1.17,d))];
    });
    const m=flow(mat({vertexColors:true,roughness:.164,metalness:.08,side:T.DoubleSide}),uniforms);
    surface=add(water,m);surface.userData.noCast=true;
  }
  // All instance transforms are static. Wind and soft contact run on the GPU.
  const buckets=new Map();
  function stamp(kind,at,size,tint,rotation){
    if(!buckets.has(kind))buckets.set(kind,[]);
    const q=rotation?.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...(rotation??[0,0,0])));
    buckets.get(kind).push([new T.Matrix4().compose(at,q,vec(...size)),tint]);
  }
  const green=forest?'#477532':river?'#558a37':'#739b32';
  const dust=weather==='rain'?.81:1;
  for(let i=0;i<2600+detail*14100&&!sand;i++){
    const near=i%4!==0;
    const x=(rand()-.5)*(near?17:33),z=(rand()-.62)*(near?10:26);
    const y=height(x,z);
    if(corridor&&abs(z)<corridor+.21||river&&y<level+.265||forest&&abs(z+.32*sin(x*.85))<.68+rand()*.21||snow&&rand()<.79)continue;
    const patch=n(x*.88,z*.87);
    if(rand()>.45+.75*patch)continue;
    const h=(.41+.7*rand())*(.36+patch)*(forest?.81:1);
    const c=color(snow?'#b8bfd0':green).lerp(color(snow?'#fffafa':'#d2b149'),rand()*.48).multiplyScalar(dust*(.5+rand()*.57));
    stamp('grass',vec(x,y-.033,z),[.89,h,.89],c,[0,tau*rand(),0]);
    if(i%38===0&&!snow&&h>.6){
      const petal=color(i%5===0?'#efa551':i%3?'#f9edd1':'#aa89d1');
      const base=vec(x,y+h*.345,z);
      stamp('stem',vec(x,y+h*.17,z),[.007,.36*h,.007],color(green));
      for(let a=0;a<5;a++)stamp('flower',base.clone().add(vec(.036*sin(a*1.257),.018,.036*cos(a*1.257))),[.029,.022,.031],petal);
      stamp('flower',base,[.025,.04,.025],color('#f49118'));
    }
  }
  for(let i=0;i<155+detail*330;i++){
    const x=(rand()-.5)*25,z=field?(rand()-.5)*21:river?meander(x)+(i%2?1:-1)*(bank(x)+rand()*1.3-.33):(rand()-.65)*15;
    if(field&&abs(field(x,z))>.48)continue;
    const y=height(x,z),s=(.027+rand()**4*(river?.45:sand?.31:.29))*(field?.24:abs(z)<.8?.21:1);
    if(corridor&&abs(z)<corridor+s*1.4)continue;
    stamp('stone',vec(x,y,z),[s*1.39,s*.91,s],color('#695851').lerp(color(snow?'#eff6ff':'#c0aa85'),rand()),[rand(),rand()*6,rand()*.4]);
  }

  const up=vec(0,1,0);
  function limb(start,end,r,tint){
    const dir=end.clone().sub(start),h=dir.length();
    stamp('wood',start.clone().lerp(end,.5),[r,h*1.055,r],tint,new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
    if(r>.06)stamp('joint',end,[r*.85,r*.89,r*.85],tint);
  }
  const {branch,geometry}=grove();
  // The seed of one tree is independent of grass density and rendering profile.
  let treeIndex=0;
  function tree(x,z,scale){
    const saved=state;
    state=seed+440009+treeIndex++*5000;
    const floor=height(x,z),base=color('#795238').lerp(color('#524035'),rand());
    const point=(a,b,c)=>vec(x+a*scale,floor+b*scale,z+c*scale);
    const lean=(rand()-.5)*1.12,phase=rand()*tau,stretch=.86+.32*rand();
    const r=(.19+rand()*.105)*scale;
    const trunk=[point(0,-.16,0),point(0,.23,0)];
    for(let i=0;i<5;i++){
      const a=phase+i*2.48;
      const root=q=>point(q*cos(a+q*.19),-.09+.32*(1-q),q*sin(a+q*.19));
      branch([point(0,.59,0),root(.29),root(.6),root(1.11)],[r*.67,r*.51,r*.263,.008],base,7);
      trunk.push(point(lean*i*.25+.154*sin(i*1.6+phase),(.96+i*.93)*stretch,.132*cos(phase+i*1.72)));
    }
    branch(trunk,[1.86,1.21,1,.86,.69,.45,.15].map(v=>v*r),base,14);
    const tint=color(forest?'#205731':'#376828').lerp(color('#9fac31'),rand()*.64);
    for(let i=0;i<9;i++){
      const t=i/9,a=phase+i*2.4+rand()*.49;
      const k=3+Math.floor(i/3);
      const tip=trunk[k].clone().lerp(trunk[k+1],(i%3)*.31);
      const length=(1.51-.61*t)*(.78+rand()*.44)*scale;
      const fork=tip.clone().add(vec(length*cos(a),(.48+rand()*.62)*scale,length*sin(a)));
      const bend=tip.clone().lerp(fork,.46).add(vec(.13*scale*sin(a),-.145*scale,.18*scale*cos(a)));
      branch([tip,bend,fork],[r*(.48-.22*t),r*.271,r*.127],base,8);
      for(const sign of [-1,1]){
        const b=a+sign*(.51+rand()*.49);
        const end=fork.clone().add(vec(.61*scale*cos(b),(.18+rand()*.65)*scale,.61*scale*sin(b)));
        limb(fork,end,.049*scale,base);
        const tone=tint.clone().multiplyScalar(.62+rand()*.38+.55*t);
        if(snow)tone.lerp(color('#dfedf0'),.73);
        const width=scale*(1.13+rand()*.45);
        stamp('leaves',end,[width,scale*1.24,width],tone,[rand()*.71-.35,rand()*tau,.21]);
        if(sign===1&&i%2===0)stamp('leaves',bend.clone().lerp(fork,.83),[scale,scale,scale],tone.clone().multiplyScalar(.62),[.29,b,-.1]);
      }
    }
    state=saved;
  }
  if(!sand){
    const total=field?92:forest?55:river?40:24;
    for(let i=0;i<total;i++){
      if(field){
        const x=(random(seed+i*19+791)-.5)*23,z=(random(seed+i*17+738)-.5)*24;
        if(field(x,z)>.72)tree(x,z,.17+.18*random(seed+i*37+149));
        continue;
      }
      const x=(random(seed+i*19+791)-.5)*32,z=-Math.max(3.61,corridor+1.6)-random(seed+i*17+738)*14;
      tree(x,z,(forest?.81:river?.61:.36)+random(seed+i*37+149)*(forest?.87:.76));
    }
    if(forest&&!corridor)for(const s of [-1,1])for(let i=0;i<4;i++)tree(s*(4.9+i*2.65),1.72+rand()*.82,.97+rand()*.43);
    if(forest||river)for(let i=0;i<170+detail*155;i++){
      const x=(rand()-.5)*26,z=(rand()-.72)*14;
      const y=height(x,z);
      if(abs(z)<(river?1.89:1.24)+corridor||river&&y<level+.33)continue;
      const s=(field?.35:1)*(.22+rand()**2*(z<0?1.36:.52));
      const c=color('#376823').lerp(color('#a0ba39'),rand()*.76);
      stamp('fern',vec(x,y-.045,z),[s,s*.88,s],c,[0,rand()*tau,0]);
    }
  }
  const bark=own(pattern({type:'bark',accent:'#675146',seed}));
  bark.wrapS=bark.wrapT=T.RepeatWrapping;bark.repeat.set(2,1);bark.colorSpace=T.SRGBColorSpace;bark.needsUpdate=true;
  if(!sand)add(geometry(),mat({vertexColors:true,map:bark,bumpMap:bark,bumpScale:.037,roughness:.94}));
  for(const [kind,values] of buckets){
    const grass=kind==='grass',leaves=kind==='leaves'||kind==='fern',wood=kind==='wood';
    const geo=own(grass?blades(rand):kind==='fern'?fern(rand):leaves?foliage(rand,cinematic):wood||kind==='stem'?new T.CylinderGeometry(.81,1,1,wood?12:5):
      new T.SphereGeometry(1,kind==='stone'?12:8,kind==='stone'?8:6));
    const material=own(mat({roughness:.89,...(grass||leaves?{side:T.DoubleSide,vertexColors:true}:{}),
      ...(wood||kind==='joint'?{map:bark,bumpMap:bark,bumpScale:.027}:{}),...(kind==='stone'?{map:noiseTex,bumpMap:noiseTex,bumpScale:.034}:{})}));
    const mesh=own(new T.InstancedMesh(geo,material,values.length));
    if(grass||leaves){
      drift(material,grass,uniforms);
      mesh.customDepthMaterial=own(drift(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}),grass,uniforms,true));
    }
    values.forEach(([matrix,tint],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint)});
    mesh.computeBoundingSphere();mesh.boundingSphere.radius+=.6;
    root.add(mesh);
  }
  const motes=weather==='rain'||weather==='snow'?520:90;
  const geom=own(new T.BufferGeometry());
  const points=new Float32Array(motes*3);
  geom.setAttribute('position',new T.BufferAttribute(points,3));
  const spray=new T.Points(geom,own(new T.PointsMaterial({color:weather==='snow'?'#ffffff':'#fff1bf',
    size:weather==='snow'?.044:.021,opacity:weather==='rain'?.42:.69,transparent:true,depthWrite:false})));
  spray.frustumCulled=false;root.add(spray);
  const start=state;
  function update(time,actor,feet){
    uniforms.footA.value.copy(feet?.[0]??actor);
    uniforms.footB.value.copy(feet?.[1]??actor);
    uniforms.fieldTime.value=time;
    uniforms.fieldActor.value.copy(actor);
    state=start;
    for(let i=0;i<motes;i++){
      const y=rand()*8-time*(weather==='rain'?6.2:weather==='snow'?.57:.083);
      points[i*3]=(rand()-.5)*22+wind*cos(direction)*sin(time+i)*.52;
      points[i*3+1]=level+y-8*Math.floor(y/8);
      points[i*3+2]=(rand()-.7)*16+wind*sin(direction)*cos(time+i)*.43;
    }
    geom.attributes.position.needsUpdate=true;
  }
  return {root,update,reflect:reflection?(gl,stage,camera)=>reflection(gl,stage,camera,surface):null,dispose(){root.removeFromParent();for(const value of owned)value.dispose()}};
}
