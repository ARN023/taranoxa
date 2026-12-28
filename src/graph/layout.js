import {fields} from '../scene/spec.js';
import {bounded,overshoots,random} from './expression.js';

export const plus=(x,y)=>x===0?y:y===0?x:['+',x,y];
export const times=(x,y)=>x===1?y:y===1?x:['*',x,y];
export const fade=(from,to)=>({keys:[[from,0],[to,1]],ease:'smooth'});
const tau=Math.PI*2;
function count(n,min,max) {
  if (!Number.isInteger(n)||n<min||n>max) throw new Error('Count must be '+min+'..'+max);
  return n;
}
export function vector(tuple,space) {
  const axes=space==='3d'?['x','y','z']:['x','y'];
  if (!Array.isArray(tuple)||tuple.length!==axes.length) throw new Error('Expected '+axes.join(','));
  return Object.fromEntries(axes.map((k,i)=>[k,tuple[i]]));
}
export function offset(dest,delta) {
  for (const [k,v] of Object.entries(delta)) dest[k]=plus(dest[k]??0,v);
}
export const layouts=['ring','grid','scatter','line'];
export function distribute(layout,space,seed) {
  const {type,count:n,radius=2,step=1,columns=4,depth=4,width=8}=layout;
  if (!layouts.includes(type)) throw new Error('Unsupported layout '+type);
  const world=space==='3d';
  const lateral=world?'z':'y';
  const out={repeat:count(n,1,256)};
  if (type==='ring') {
    fields(layout,['type','count','radius'],'ring');
    const angle=times(tau/n,'i');
    out.x=times(radius,['cos',angle]);
    out[lateral]=times(radius,['sin',angle]);
  } else if (type==='scatter') {
    fields(layout,['type','count','width','depth'],'scatter');
    out.x=times(width,['-','rand',.5]);
    out[lateral]=times(depth,['-', ['mod',times(917,'rand'),1],.5]);
  } else {
    fields(layout,type==='grid'?['type','count','step','columns']:['type','count','step'],'array');
    const cols=type==='grid'?count(columns,1,n):n;
    out.x=times(step,['-', ['mod','i',cols],(cols-1)*.5]);
    if (type==='grid') out[lateral]=times(step,['-', ['floor',['/','i',cols]],(Math.ceil(n/cols)-1)*.5]);
  }
  return out;
}

export const behaviors=['spin','float','pulse','orbit','grow','drift','blend'];
export function animate(node,action,space) {
  const {type,rate=1,amount=1,axis,phase=0}=action;
  const world=space==='3d';
  if (!behaviors.includes(type)) throw new Error('Unsupported behavior '+type);
  const axes=world?['x','y','z','rx','ry','rz','sx','sy','sz','opacity']:['x','y','rz','sx','sy','opacity'];
  if (axis!==undefined&&!axes.includes(axis)) throw new Error('Invalid animation axis');
  const angle=plus(times(rate,'t'),phase);
  switch (type) {
    case 'float':case 'spin':case 'drift': {
      fields(action,['type','axis','rate','phase','amount'],'transform');
      const key=axis??(type==='spin'?(world?'ry':'rz'):'y');
      offset(node,{[key]:times(amount,type==='float'?['sin',angle]:angle)});
      break;
    }
    case 'orbit':
      fields(action,['type','rate','phase','amount'],'orbit');
      offset(node,{x:times(amount,['cos',angle]),[world?'z':'y']:times(amount,['sin',angle])});
      break;
    case 'blend':
      fields(action,['type','axis','from','to','weight'],'blend');
      if (!axis) throw new Error('Blend requires axis');
      node[axis]=['mix',action.from,action.to,['clamp',action.weight,0,1]];
      break;
    default: {
      fields(action,type==='grow'?['type','start','end','ease']:['type','rate','phase','amount'],'scale');
      let k;
      if(type==='grow'){
        const ramp={...fade(action.start??0,action.end??.6),...(action.ease===undefined?{}:{ease:action.ease})};
        k=plus(.001,times(.999,ramp));
        // Never mirror a solid while an anticipating curve dips below its start.
        if(overshoots(ramp))k=['max',.001,k];
      }else k=plus(1,times(amount,['sin',angle]));
      for (const key of world?['sx','sy','sz']:['sx','sy']) node[key]=times(node[key]??1,k);
    }
  }
}

export function terrain(options,seed) {
  fields(options,['width','depth','grade','heading','relief','resolution','scale','road'],'terrain');
  const {width=20,depth=14,grade=0,heading=0,relief=1,resolution=36,scale=1,road=0}=options;
  [width,depth,grade,heading,relief,scale,road].forEach(bounded);
  if (width<=0||depth<=0||Math.abs(grade)>.35||road<0) throw new Error('Invalid terrain');
  count(resolution,3,64);
  const x=times(width,['-','a',.5]),z=times(depth,['-','b',.5]);
  const phase=random(seed+3)*tau;
  const forward=plus(times(Math.sin(heading),x),times(Math.cos(heading),z));
  const across=plus(times(Math.cos(heading),x),times(-Math.sin(heading),z));
  const ramp=road?['clamp',['-', ['abs',across],road],0,1]:1;
  const wave=plus(times(.63,['sin',plus(times(scale,x),phase)]),times(.37,['cos',times(scale*1.35,z)]));
  const height=plus(times(grade,forward),times(relief,times(ramp,wave)));
  return {type:'surface',grid:{rows:resolution,columns:resolution,point:[x,height,z]}};
}

export function series(options,space) {
  fields(options,['values','width','height','palette','delay','labels','format'],'series');
  const {values,width=760,height=320,palette=['#67e8d2'],delay=.48,labels,format='bars'}=options;
  const world=space==='3d';
  if (!Array.isArray(values)||!Array.isArray(palette)||!palette.length||bounded(delay)<0||delay>.8||
      bounded(width)<=0||bounded(height)<=0||!['bars','line'].includes(format)||
      (labels&&(!Array.isArray(labels)||labels.length!==values.length||world))) throw new Error('Invalid data series');
  const n=count(values.length,2,96),step=width/n;
  const max=Math.max(...values.map(v=>Math.abs(bounded(v))))||1;
  const nodes=[],points=[];
  for (const [i,v] of values.entries()) {
    const start=delay*i/(n-1),x=step*(i-(n-1)/2);
    const rise=times(height*v/max,fade(start,start+1-delay));
    const color=palette[i%palette.length];
    if (format==='line') {
      points.push(world?[x,rise,0]:[x,times(-1,rise)]);
      nodes.push(world?{type:'sphere',x,y:rise,radius:.085,color}:{type:'circle',x,y:times(-1,rise),radius:6,color});
    } else {
      nodes.push(world?{type:'box',x,y:times(.5,rise),h:plus(.001,['abs',rise]),d:step*.69,w:step*.74,color}:
        {type:'rect',color,x:x-step*.36,y:['min',0,times(-1,rise)],w:step*.72,h:['abs',rise],corner:6});
    }
    if (labels) nodes.push({type:'text',x,y:34,text:labels[i],size:18,align:'center',color:'#ffffff'});
  }
  if (format==='line') nodes.unshift(world?{type:'line3',points,color:palette[0]}:
    {type:'path',points,color:'none',stroke:palette[0],lineWidth:4});
  return nodes;
}

export function curve(options,space) {
  fields(options,['point','samples','stroke','width','color'],'curve');
  const {point,samples=96,stroke='#68f4dc',width=3,color='none'}=options;
  count(samples,2,512);
  vector(point,space);
  if (JSON.stringify(point).length*samples>120000) throw new Error('Curve expansion budget');
  const at=(expr,u)=>expr==='s'?u:Array.isArray(expr)?expr.map(x=>at(x,u)):expr;
  const points=Array.from({length:samples},(_,i)=>at(point,i/(samples-1)));
  return space==='3d'?{type:'line3',points,color:stroke}:{type:'path',points,stroke,lineWidth:width,color};
}

export function cameraPlan(spec={},anchors) {
  if (spec.type) return spec;
  if (spec.shot!==undefined) {
    fields(spec,['shot','focus','target','third','azimuth','distance','elevation','push','sweep'],'shot');
    const presets={establishing:[16,4,1,0],medium:[5,.35,0,0],close:[2.85,.1,.22,0],
      shoulder:[3.7,.45,0,0],track:[6.8,.45,0,0],reveal:[10,1.8,2.1,.36]};
    if (!Object.hasOwn(presets,spec.shot)||!['center','left','right'].includes(spec.third??'center')) throw new Error('Invalid shot');
    const [distance,elevation,push,sweep]=presets[spec.shot];
    const {shot,third,...rest}=spec;
    const ease={keys:[[0,0],[1,1]],ease:'smooth'};
    const a=plus(rest.azimuth??(shot==='shoulder'?2.65:.15),times(rest.sweep??sweep,ease));
    const r=['-',rest.distance??distance,times(rest.push??push,ease)];
    const p=vector(rest.target??[0,shot==='close'?1.99:1.38,0],'3d');
    if (rest.focus!==undefined) {
      if (!anchors.has(rest.focus)) throw new Error('Unknown focus');
      offset(p,anchors.get(rest.focus));
    }
    const shift=times(third==='left'?.192:third==='right'?-.192:0,r);
    const tx=plus(p.x,times(shift,['cos',a])),tz=plus(p.z,times(['neg',shift],['sin',a]));
    return {type:'perspective',fov:38,tx,ty:p.y,tz,x:plus(tx,times(r,['sin',a])),
      y:plus(p.y,rest.elevation??elevation),z:plus(tz,times(r,['cos',a]))};
  }
  fields(spec,['focus','target','distance','azimuth','elevation','sweep','push','span'],'camera plan');
  const {focus,target=[0,0,0],distance=10,azimuth=.34,elevation=3,sweep=0,push=0,span}=spec;
  const p=vector(target,'3d');
  if (focus!==undefined) {
    const anchor=anchors.get(focus);
    if (!anchor) throw new Error('Unknown camera focus');
    offset(p,anchor);
  }
  const r=['-',distance,times(push,'u')],a=plus(azimuth,times(sweep,'u'));
  const {x:tx,y:ty,z:tz}=p;
  return {...(span!==undefined?{type:'orthographic',span}:{type:'perspective',fov:38}),tx,ty,tz,
    x:plus(tx,times(r,['sin',a])),y:plus(ty,elevation),z:plus(tz,times(r,['cos',a]))};
}
