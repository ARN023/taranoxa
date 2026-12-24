import {fields} from '../scene/spec.js';
import {random} from './expression.js';
import {artDirection} from './direction.js';

const round=n=>Math.round(n*1000)/1000;
const mix=(a,b,f)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-f)+
  parseInt(b.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('');
const rock=(x,y,z,sx,sy,sz,color,ry=0)=>({type:'icosahedron',x,y,z,sx,sy,sz,color,ry});
const mul=(a,b)=>['*',a,b], add=(a,b)=>['+',a,b];

// Ridge profiles use a continuous multi-frequency height function. The same
// sampled shoreline determines both the ground mesh and the root of each prop.
export function landscape(options={},seed,art=artDirection()) {
  fields(options,['relief','trees','water','grove','gap','level','glints','sun','seed','breeze','treatment'],'landscape');
  const {relief=5,trees=32,water=true,grove='pine',gap=6,level=-.85,glints=true,sun=4}=options;
  if (!Number.isInteger(trees)||trees<0||trees>64||!['pine','canopy','reed'].includes(grove)||
      typeof water!=='boolean'||typeof glints!=='boolean'||![relief,gap,level,sun].every(Number.isFinite)||
      relief<0||relief>14||gap<2||gap>15||Math.abs(level)>5||Math.abs(sun)>24||
      options.seed!==undefined&&(!Number.isInteger(options.seed)||options.seed<0||options.seed>4294967295))
    throw new Error('Invalid landscape options');
  const {breeze=0,treatment}=options;
  if(!Number.isFinite(breeze)||breeze<0||breeze>2||treatment!==undefined&&!['cinema','paper','diagram'].includes(treatment)) throw Error('Invalid landscape treatment');
  const film=art.quality==='film';
  let stream=options.seed??seed;
  const rand=()=>random(++stream);
  const nodes=[],phase=rand()*6;
  const n=film?54:32, rows=film?6:4;
  for (let k=0;k<3;k++) {
    const points=[],p=phase+k*2.18;
    const heights=Array.from({length:n},(_,j)=>{
      const a=j/(n-1)*12;
      return .67+.18*Math.sin(a*1.7+p)+.13*Math.sin(a*4.1+p)+.061*Math.sin(a*9-p)+.12*rand();
    });
    for (let r=0;r<rows;r++) for (let j=0;j<n;j++) {
      const f=r/(rows-1);
      const h=heights[j]*relief*(1.7-k*.51);
      points.push([round((j/(n-1)-.5)*106),round(level+h*(1-f*f)+.32*rand()-.94*f),
        round(-36+k*9+f*5+Math.sin(j*.66+p)+rand()*.8)]);
    }
    nodes.push({type:'surface',...(art.finish?{terrain:true}:{}),points,columns:n,color:mix(art.stone,art.mist,.46-.18*k),roughness:.96});
  }
  const bed=(x,z)=>level+.42+.36*Math.sin(x*.6+phase)+.18*Math.sin(z*2+x*.39)+.11*Math.cos(x*1.7);
  // A ragged far bank and two optional wings keep the subject corridor clear.
  const shore=x=>-gap-1.6+1.05*Math.sin(x*.4+phase)+.6*Math.sin(x*1.3);
  const bank=[];
  for(let r=0;r<6;r++) for(let j=0;j<49;j++) {
    const x=j-24,z=shore(x)+(r-4)*2.45;
    bank.push([x,round(bed(x,z)-(r===5?1.5:0)),round(z)]);
  }
  nodes.push({type:'surface',points:bank,columns:49,color:mix(art.leaf,art.stone,.55)});
  for(let i=0;i<trees;i++) {
    const x=round(38*((i+rand())/trees-.5)),z=round(shore(x)-rand()*4.8);
    const y=round(bed(x,z)-.34);
    const h=round((.55+rand()*2.7)*(.86+.32*Math.cos(phase+x*.78)));
    const tint=mix(art.leaf,art.mist,Math.floor(rand()*4)*.06),lit=mix(tint,art.key,.16);
    const children=[];
    if (grove!=='reed') children.push({type:'cylinder',height:.85,y:.39,radius:.045,top:.021,color:art.stone});
    if (grove==='pine') {
      for(let j=0;j<(film?3:2);j++) children.push({type:'cone',...(art.finish?{foliage:true}:{}),y:.51+.23*j,x:round(rand()*.07),radius:.31-j*.067,
        height:.66-j*.053,color:j===2?lit:tint,rz:round(rand()*.18-.09)});
    } else if (grove==='canopy') {
      children.push(rock(0,.83,0,.66,.45,.52,tint),rock(-.24,1.06,0,.37,.29,.33,lit));
    } else {
      for(let j=-1;j<=1;j++) children.push({...rock(.095*j,.38,0,.062,.54,.08,j?lit:tint),rz:-j*.26});
    }
    nodes.push({type:'group',children,x,y,z,sy:h,sx:h,sz:h,ry:round(rand()*6),...(breeze?{rz:mul(.049*breeze,['sin',add(x*.52,mul(1.46,'t'))])}:{})});
    if (film&&i%2===0) nodes.push(rock(x,y+.17,round(shore(x)+.18),.72,.52,.8,art.stone,round(rand()*5)));
  }
  // Sparse clusters skirt the central action corridor. Keep the original RNG stream intact.
  if(treatment){
    const paper=treatment==='paper',diagram=treatment==='diagram';
    for(const node of nodes){
      if(node.type==='surface'){
        if(paper)Object.assign(node,{unlit:true});
        if(diagram)node.wireframe=true;
      }
      if(node.children&&paper){
        node.ry=0;node.sz*=.12;
        for(const item of node.children)item.unlit=true;
      }
    }
    if(!water&&!diagram){
      let state=(options.seed??seed)+413;
      const draw=()=>random(++state);
      for(let i=0;i<(film?36:19);i++){
        const side=i%2?1:-1,far=i%3===0;
        const x=round(far?draw()*12-6:side*(2.9+draw()*4)),z=round(far?-2.6-draw()*3:draw()*7-4);
        const h=.24+.59*draw(),color=mix(art.leaf,art.accent,round(.08+.25*draw()));
        nodes.push({...rock(x,level-.023,z,round(h*1.97),.04,round(h*.9),color),unlit:paper});
        if(i%4===0)nodes.push(rock(x+.22,level+.04,z-.11,.38,.25,.31,art.stone,i));
        const leaves=[-1,0,1].map(j=>({...rock(.088*j,.24,0,.085,.36,.078,j?color:art.leaf),unlit:paper,rz:-j*.49}));
        if(i%3)leaves.push({...rock(.11,.6,0,.074,.081,.067,i%2?art.accent:art.ink),unlit:true});
        nodes.push({type:'group',x,y:level,z,sy:round(h),children:leaves,rz:mul(.19*breeze,['sin',add(x,mul(2.15,'t'))])});
      }
      for(let side of [-1,1]){
        const x=side*5.4;
        nodes.push({type:'cylinder',x,y:level+2.9,z:-.88,height:6,radius:.53,top:.24,color:art.stone,rz:side*.13});
        for(let i=0;i<4;i++)nodes.push({...rock(x-side*i*.68,level+4.5+i*.13,-.99,1.9,1,1.9,
          mix(art.leaf,art.key,.04*i)),unlit:paper,rz:mul(.085*breeze,['sin',add(i,'t')])});
      }
    }
    if(!diagram)nodes.push({type:'icosahedron',repeat:paper?12:26,radius:.021,unlit:true,color:art.accent,
      x:add(add(-6,mul(12,'rand')),mul(.43,['sin',add('t','i')])),z:add(-5,mul(.24,'i')),
      y:add(add(.39,mul(.16,'i')),mul(.34,['sin',add(mul(1.5,'t'),'i')])),
      opacity:add(.57,mul(.38,['sin',add(mul(2,'t'),'i')]))});
  }
  if(treatment==='diagram'&&!water){
    for(const axis of ['x','z'])nodes.push({type:'box',repeat:29,[axis]:['-','i',14],y:level+.002,
      w:axis==='x'?.018:28,d:axis==='z'?.018:28,h:.003,color:art.ink,unlit:true,opacity:.28});
  }
  if (!water) {
    nodes.push({type:'box',w:90,d:55,h:.18,y:level-.09,color:treatment?mix(art.leaf,art.stone,.42):art.leaf,roughness:1,...(treatment==='paper'?{unlit:true}:{})});
    return nodes;
  }
  const wave=(a,b,speed)=>['sin',add(add(mul(a,'a'),mul(b,'b')),mul(speed,'t'))];
  nodes.push({type:'surface',color:art.water,roughness:.24,metalness:.22,
    grid:{columns:film?52:30,rows:film?44:22,point:[mul(72,['-','a',.5]),
      add(level,add(mul(.062,wave(17,94,1.32)),mul(.04,wave(33,-76,1.88)))),add(-25,mul(45,'b'))]}});
  if (glints) {
    // Narrow broken highlights form an art-directed reflection path.
    for(let i=0;i<(film?64:27);i++) {
      const z=round(-gap+rand()*(gap+9)),spread=1.3+.19*(z+gap);
      const x=round(sun+(rand()-.5)*spread*2);
      nodes.push({type:'box',x,y:level+.07,z,w:round(.1+.8*rand()),d:.052,h:.017,unlit:true,
        color:i%4?art.accent:art.rim,opacity:add(.38,mul(.33,['sin',add(i,mul(1.4,'t'))]))});
    }
  }
  return nodes;
}
