import {fields} from '../scene/spec.js';
export const graphics={effect:['rise','type','pop','fade','slide','still'],family:['sans','serif','mono'],
  options:'label text, width, lines 1..6, size, weight, align, color, accent, highlight word, delay and duration (local seconds), optional count [from,to] replaces #. connector end [dx,dy], color, width, delay, duration.'};
const add=(x,y)=>['+',x,y],mul=(x,y)=>['*',x,y];
function timing(o,seconds){
  const {delay=0,duration=.58}=o;
  if(![delay,duration].every(Number.isFinite)||delay<0||delay>=seconds||duration<.03||duration>10)throw Error('Invalid entrance timing');
  const p=['clamp',mul(1/duration,['-',mul(seconds,'u'),delay]),0,1];
  return mul(mul(p,p),['-',3,mul(2,p)]);
}
export function graphic(kind,o,seconds){
  const p=timing(o,seconds);
  const {width,color='#ffffff'}=o;
  if(kind==='connector'){
    fields(o,['end','width','color','delay','duration'],'connector');
    if(!Array.isArray(o.end)||o.end.length!==2||!o.end.every(n=>Number.isFinite(n)&&Math.abs(n)<3000))throw Error('Invalid endpoint');
    const [x,y]=o.end,d=Math.hypot(x,y),w=width??4;
    if(!Number.isFinite(w)||w<1||w>32||d<4*w)throw Error('Invalid connector length or width');
    return [{type:'group',rz:Math.atan2(y,x),sx:p,opacity:p,children:[
      {type:'rect',w:d-2*w,y:-w/2,h:w,color},
      {type:'path',points:[[d-3*w,-1.8*w],[d,0],[d-3*w,1.8*w]],closed:true,color}]}];
  }
  fields(o,['text','size','color','width','align','weight','family','highlight','accent','effect','lines','delay','duration','count'],'label');
  const {effect='rise',text,size=42,family='sans',align='center',weight=700,lines=2,highlight='',accent='#ffbc58'}=o;
  if(!graphics.effect.includes(effect))throw Error('Unknown label effect');
  const rest=['-',1,p];
  const v={type:'text',text,size,color,align,weight,family,fit:width??340,lines,highlight,accent,opacity:effect==='still'?1:p};
  if(effect==='type')Object.assign(v,{reveal:p,opacity:1});
  if(effect==='slide')v.x=mul(-40,rest);
  if(effect==='rise')v.y=mul(24,rest);
  if(effect==='pop')v.sx=v.sy=add(1,mul(rest,add(-.34,mul(.56,['sin',mul(3.14,p)]))));
  if(o.count!==undefined){
    if(!Array.isArray(o.count)||o.count.length!==2||!o.count.every(n=>Number.isFinite(n)&&Math.abs(n)<=99999)||!text.includes('#'))throw Error('Expected # and two counter values');
    v.counter=['round',['mix',...o.count,p]];
  }
  return [v];
}
