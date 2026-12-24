// Closed construction grammar. No host calls, asset references or user code.
// Each assembly is lowered once to standard graph/1 mesh and group nodes.
import {artDirection,artGuide} from './direction.js';

export const recipeGuide={
  subject:{id:'tower',kind:'assembly',from:'stack',values:{levels:5}},
  recipes:{stack:{version:1,params:{levels:[3,1,12]},parts:[
    {key:'base',box:[2,.3,2],paint:'stone'},
    {on:['base','top'],box:[1,.35,1],row:['y','levels',.42],paint:'accent'}]}},
  stage:{order:['tower'],gap:.6,floor:0,view:'reveal'},
  rules:'params [default,min,max]. Scalar is a number, parameter name or binary + - * / array. Part keys local. on [earlier key,top|bottom|left|right|front|back|center], at or turn XYZ, spin [axis,rad/sec,optional start seconds] or reciprocal linkage [axis,rad/sec,stroke] for a centered slider. row [axis,count,pitch] or radial [count,radius] around Y.',
  solids:'box [w,h,d], drum [radius,height,optional top radius], ball radius, hoop [radius,tube], or parts. paint palette role or #rrggbb. metal, matte and glow optional. stage.order grounds spaced root assemblies. view still|reveal|inspect. Explicit camera wins.',
  memory:'promote recipe select {name}, rank kind recipe with values, compose using imports and assembly.from. refine {cut,shot,subject,obstacle?,dryRun?} measures actual pixels.'
};
const axes='xyz',zero=[0,0,0],faces=['left','right','bottom','top','back','front','center'];
function check(ok,label){if(!ok) throw Error('Recipe: '+label);}
function fields(obj,keys){
  check(obj&&Object.getPrototypeOf(obj)===Object.prototype&&Object.keys(obj).every(k=>keys.includes(k)),'unexpected fields');
}
function key(s){
  check(typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(s)&&!Object.hasOwn(Object.prototype,s)&&!['prototype','id'].includes(s),'invalid key');
  return s;
}
function number(n,min=-1000,max=1000){
  check(Number.isFinite(n)&&n>=min&&n<=max,'number out of range');
  return n;
}
function tuple(a,len){check(Array.isArray(a)&&a.length===len,'expected tuple of '+len);return a;}
function axis(k){check(typeof k==='string'&&k.length===1&&axes.includes(k),'unknown axis');return axes.indexOf(k);}
const plus=(a,b)=>a.map((v,i)=>v+b[i]);
const center=b=>b.lo.map((v,i)=>(v+b.hi[i])/2);
const move=(b,d)=>({lo:plus(b.lo,d),hi:plus(b.hi,d)});
function union(boxes){
  return {lo:zero.map((_,i)=>Math.min(...boxes.map(b=>b.lo[i]))),hi:zero.map((_,i)=>Math.max(...boxes.map(b=>b.hi[i])))};
}
// Axis-aligned interval after local XYZ Euler rotation. A spinning joint
// reserves its full swept disk, so attachment and staging do not jitter.
function rotate(b,angles,spin){
  for(let k=2;k>=0;k--){
    const a=(k+1)%3,c=(k+2)%3;
    const co=Math.cos(angles[k]),si=Math.sin(angles[k]);
    const corners=[b.lo[a],b.hi[a]].flatMap(x=>[b.lo[c],b.hi[c]].map(y=>[x*co-y*si,y*co+x*si]));
    const radius=Math.max(...corners.map(p=>Math.hypot(...p)));
    for(const [j,d] of [a,c].entries()){
      b.lo[d]=spin===k?-radius:Math.min(...corners.map(p=>p[j]));
      b.hi[d]=spin===k?radius:Math.max(...corners.map(p=>p[j]));
    }
  }
  return b;
}
function attach(b,target,face){
  const delta=center(target).map((v,i)=>v-center(b)[i]);
  const f=faces.indexOf(face),k=Math.floor(f/2);
  check(f>=0,'unknown face');
  if(k<3) delta[k]=f%2?target.hi[k]-b.lo[k]:target.lo[k]-b.hi[k];
  return delta;
}
function position(node,xyz){
  xyz.forEach((v,i)=>{if(v) node[axes[i]]=v;});
  return node;
}
export function construct(recipe,values={},palette=artDirection()){
  fields(recipe,['version','params','parts']);
  const {version,params={},parts}=recipe;
  check(version===1,'unsupported version');
  fields(params,Object.keys(params));
  fields(values,Object.keys(params));
  const vars=new Map();
  for(const [k,range] of Object.entries(params)){
    const [v,min,max]=tuple(range,3);
    number(v,number(min),number(max));
    vars.set(key(k),number(Object.hasOwn(values,k)?values[k]:v,min,max));
  }
  check(vars.size<=16,'parameter budget');
  function read(v,d=0){
    check(d<=6,'formula depth');
    if(typeof v==='string'){check(vars.has(v),'unknown parameter '+v);return vars.get(v);}
    if(!Array.isArray(v)) return number(v);
    const [op,x,y]=tuple(v,3),a=read(x,d+1),b=read(y,d+1);
    return number(op==='+'?a+b:op==='-'?a-b:op==='*'?a*b:op==='/'?a/b:NaN);
  }
  const vector=(v,n=3)=>tuple(v,n).map(x=>read(x));
  let count=0,partsLeft=96;
  function build(items,depth,mult){
    check(depth<=5&&Array.isArray(items)&&items.length>0&&items.length<=96,'parts or depth');
    const siblings=new Map(),boxes=[],nodes=[];
    for(const p of items){
      const choices=['box','ball','hoop','drum','parts'].filter(k=>p&&Object.hasOwn(p,k));
      check(--partsLeft>=0&&choices.length===1,'expected one shape per part, max 96 parts');
      const shape=choices[0],group=shape==='parts';
      fields(p,[shape,'key','on','at','turn','spin','linkage','row','radial',...group?[]:['paint','metal','matte','glow']]);
      check(p.row===undefined||p.radial===undefined,'choose row or radial');
      let copies=1,step=0,along;
      if(p.row!==undefined){
        const [a,n,s]=tuple(p.row,3);along=axis(a);copies=read(n);step=read(s);
      }else if(p.radial!==undefined){
        [copies,step]=vector(p.radial,2);number(step,0);
      }
      check(Number.isInteger(copies)&&copies>=1&&copies<=64,'repeat count');
      if(p.linkage!==undefined)count+=2*copies*mult;
      count+=((p.row||p.radial?1:0)+copies*(p.row||p.radial?2:1))*mult;
      check(count<=768,'expansion budget');
      let node,b;
      if(group){
        const inner=build(p.parts,depth+1,mult*copies);
        node={type:'group',children:inner.nodes};b=inner.bounds;
      }else{
        const paint=p.paint??'ink';
        check(typeof paint==='string'&&(artGuide.colors.includes(paint)||/^#[a-f0-9]{6}$/i.test(paint)),'paint');
        node={color:paint.startsWith('#')?paint:palette[paint]};
        if(p.metal!==undefined) node.metalness=number(read(p.metal),0,1);
        if(p.matte!==undefined) node.roughness=number(read(p.matte),0,1);
        if(p.glow!==undefined){check(typeof p.glow==='boolean','glow');if(p.glow)node.emissive=node.color;}
        let half;
        if(shape==='box'){
          const [w,h,d]=vector(p.box);Object.assign(node,{type:'box',w,h,d});half=[w/2,h/2,d/2];
        }else if(shape==='ball'){
          const r=read(p.ball);Object.assign(node,{type:'sphere',radius:r});half=[r,r,r];
        }else if(shape==='drum'){
          const [radius,height,top=radius]=vector(p.drum,p.drum?.length===3?3:2);
          const r=Math.max(number(radius,.001),number(top,0));half=[r,height/2,r];
          Object.assign(node,{type:'cylinder',radius,height,top});
        }else{
          const [radius,tube]=vector(p.hoop,2);number(radius,.001);
          Object.assign(node,{type:'torus',radius,tube});half=[radius+tube,radius+tube,tube];
        }
        half.forEach(v=>number(v,.0001,2000));b={lo:half.map(x=>-x),hi:half};
      }
      const angles=vector(p.turn??zero);
      let spin=-1;
      if(p.spin!==undefined){
        const [a,rate,delay]=tuple(p.spin,p.spin?.length===3?3:2);spin=axis(a);
        const time=delay===undefined?'t':['max',0,['-','t',number(read(delay),0,60)]];
        node['r'+a]=['+',angles[spin],['*',read(rate),time]];
      }
      angles.forEach((v,i)=>{if(v&&spin!==i)node['r'+axes[i]]=v;});
      rotate(b,angles,spin);
      if(p.linkage!==undefined){
        const [a,rate,stroke]=tuple(p.linkage,3),k=axis(a),amp=number(read(stroke),.001,200)/2;
        node={type:'group',children:[{type:'group',[a]:['*',amp,['sin',['*',read(rate),'t']]],children:[node]}]};
        b.lo[k]-=amp;b.hi[k]+=amp;
      }
      if(p.row){
        const start=-step*(copies-1)/2;
        node={type:'group',repeat:copies,[axes[along]]:['+',start,['*',step,'i']],children:[node]};
        b.lo[along]-=Math.abs(start);b.hi[along]+=Math.abs(start);
      }else if(p.radial){
        node={type:'group',repeat:copies,ry:['*',Math.PI*2/copies,'i'],children:[position(node,[0,0,step])]};
        b=rotate(move(b,[0,0,step]),zero,1);
      }
      let at=vector(p.at??zero);
      if(p.on!==undefined){
        const [ref,face]=tuple(p.on,2);check(siblings.has(ref),'missing earlier sibling');
        at=plus(at,attach(b,siblings.get(ref),face));
      }
      if(p.row||p.radial)node={type:'group',children:[node]};
      nodes.push(position(node,at));b=move(b,at);boxes.push(b);
      if(p.key!==undefined){check(!siblings.has(key(p.key)),'duplicate sibling');siblings.set(p.key,b);}
    }
    return {nodes,bounds:union(boxes)};
  }
  return {...build(parts,0,1),count};
}
export function validateRecipes(recipes){
  const names=Object.keys(recipes);
  fields(recipes,names);
  check(names.length>0&&names.length<=12,'library size');
  for(const name of names) construct(recipes[key(name)]);
}
export function stageAssemblies(spec,assemblies){
  fields(spec,['order','floor','gap','view']);
  const {order,floor=0,gap=.4,view='still'}=spec;
  check(Array.isArray(order)&&order.length&&order.length<=32&&new Set(order).size===order.length,'stage order');
  number(floor);number(gap,0,100);
  check(['still','reveal','inspect'].includes(view),'stage view');
  const items=order.map(id=>{
    const entry=assemblies.get(id);check(entry,'expected root assembly '+id);
    const {bounds:b,scale,node}=entry;
    check(!['x','y','z','rx','ry','rz'].some(k=>node[k]),'stage conflicts with manual transforms');
    return {node,lo:b.lo.map(x=>x*scale),hi:b.hi.map(x=>x*scale)};
  });
  const width=items.reduce((w,b)=>w+b.hi[0]-b.lo[0],gap*(items.length-1));
  let cursor=-width/2;
  const placed=items.map(b=>{
    const xyz=[cursor-b.lo[0],floor-b.lo[1],-center(b)[2]];
    position(b.node,xyz);cursor+=b.hi[0]-b.lo[0]+gap;
    return move(b,xyz);
  });
  const bounds=union(placed),target=center(bounds);
  const height=bounds.hi[1]-floor,depth=bounds.hi[2]-bounds.lo[2];
  const distance=Math.max(width*1.08,height*2.04,depth*1.25)+depth*.62;
  return {shot:'medium',target,distance,elevation:distance*.16,
    azimuth:view==='inspect'?-.45:.23,sweep:view==='inspect'?.9:view==='reveal'?-.34:0,push:view==='reveal'?distance*.12:0};
}
