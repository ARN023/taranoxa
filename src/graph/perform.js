import {fields} from '../scene/spec.js';
import {plus as add,times as mul} from './layout.js';

const point=p=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=1000);
const clamp=(v,lo,hi)=>['clamp',v,lo,hi];
const ramp=(t,d)=>clamp(mul(1/d,['-','t',t]),0,1);
const smooth=x=>mul(mul(x,x),['-',3,mul(2,x)]);
const sub=(a,b)=>['-',a,b];

// Bind a performance to either a new actor or an imported compatible rig.
// All expressions remain inspectable. Time is global so edits can change camera
// without interrupting a stride, gaze or hand cue.
export function perform(act,scene,id,nodes,pos) {
  fields(act,['to','look','start','arrive','react','mood','reach','hand','temper'],'act');
  const {x,y,z}=pos;
  if(act.temper!==undefined&&!['wary','eager','gentle'].includes(act.temper)) throw Error('Unknown temper');
  const {to=[x,y,z],look,start=0,arrive=start+1,react=arrive,mood='curious',reach,hand='R'}=act;
  if (!point([x,y,z])||!point(to)||to[1]!==y||look!==undefined&&!point(look)||
    ![start,arrive,react,reach??0].every(n=>Number.isFinite(n)&&n>=0&&n<=60)||
    arrive-start<.3||!['curious','startled','calm'].includes(mood)||!['L','R'].includes(hand)) throw new Error('Invalid level approach or cue');
  const rig=nodes[0];
  const g=scene.graph,step=id+'_step';
  const walk=g.motion.find(m=>m.name===step&&m.type==='walk');
  if (nodes.length!==1||rig.type!=='rig'||!walk||walk.grade) throw new Error('Act needs a level studio rig with step channel');
  const joints=new Map(rig.bones.map(b=>[b.name,b]));
  for(const k of ['head','spine','earL','earR','shoulder'+hand,'elbow'+hand])
    if (!joints.get(k)?.rotation) throw new Error('Missing performance joint '+k);
  const dx=to[0]-x,dz=to[2]-z,dist=Math.hypot(dx,dz);
  const heading=dist?Math.atan2(dx,dz):scene.params[id+'_heading']??0;
  const scale=typeof rig.sx==='number'?rig.sx:1;
  walk.journey=[start,arrive,dist/scale];
  rig.ry=heading;
  pos.x=add(x,mul(scale*Math.sin(heading),step+'Distance'));
  pos.z=add(z,mul(scale*Math.cos(heading),step+'Distance'));
  const cue=id+'_cue',touch=id+'_touch',response=id+'_response';
  const gain=mood==='calm'?.33:mood==='startled'?1.25:.78;
  g.bindings.push([cue,smooth(ramp(react,.5))],
    [response,sub(smooth(ramp(react,.26)),smooth(ramp(react+.29,.78)))],
    [touch,reach===undefined?0:sub(smooth(ramp(reach,.52)),smooth(ramp(reach+1,.67)))]);
  let pitch=-.065,yaw=0;
  if (look) {
    const ax=sub(look[0],pos.x),az=sub(look[2],pos.z);
    const horizontal=['sqrt',add(mul(ax,ax),mul(az,az))];
    const rel=sub(['atan2',ax,az],heading);
    yaw=clamp(['atan2',['sin',rel],['cos',rel]],-.76,.76);
    pitch=clamp(['atan2',y+2.12-look[1],horizontal],-.48,.48);
  }
  const rot=(key,i,v)=>{const r=joints.get(key).rotation;r[i]=add(r[i],v);};
  const head=joints.get('head').rotation;
  head[1]=['mix',-.18*heading,yaw,cue];
  rot('head',0,add(mul(pitch,cue),mul(-.22*gain,response)));
  rot('head',2,mul(mood==='curious'?.23:-.085,response));
  rot('spine',0,add(mul(mood==='startled'?-.25:.12,response),mul(.15,touch)));
  rot('spine',2,mul(.042,step+'Swing'));
  for (const side of ['L','R']) rot('ear'+side,0,mul(-.36*gain,response));
  rot('shoulder'+hand,0,mul(joints.has('clavicle'+hand)?-1.55:-1.36,touch));
  rot('elbow'+hand,0,mul(-.31,touch));
  rot('shoulder'+hand,2,mul(hand==='R'?.18:-.18,touch));
  if(act.temper){
    // A response is transient. Preserve the base portrait and blink channel.
    const face=joints.get('head').children;
    for(const part of face??[]){
      if(part.type!=='sphere')continue;
      if(part.id?.endsWith('_browL')||part.id?.endsWith('_browR')){
        part.y=add(part.y,mul(.047*gain,response));
        part.rz=add(part.rz,mul(Math.sign(part.x)*.37,response));
      }
      if(part.id?.endsWith('_mouth')){
        part.sy=add(part.sy,mul(.042*gain,response));
        part.sx=add(part.sx,mul(-.019,response));
      }
    }
    const wary=act.temper==='wary',speed=wary?1.94:act.temper==='eager'?3.6:2.53;
    const breath=id+'_breath',attention=id+'_attention',brace=id+'_brace';
    const peak=(time,lead,decay)=>sub(smooth(ramp(time-lead,lead)),smooth(ramp(time,decay)));
    g.bindings.push([breath,['sin',mul(speed,'t')]],[attention,peak(react-.06,.44,.88)],
      [brace,add(peak(start,.24,.38),peak(arrive,.34,.55))]);
    rot('spine',0,add(mul(.026,breath),mul(wary?-.12:.1,brace)));
    rot('spine',2,mul(wary?-.093:.055,attention));
    rot('head',0,add(mul(-.034,breath),mul(wary?.2:-.13,brace)));
    rot('head',1,mul(wary?-.31:.19,attention));
    rot('earL',2,mul(.32,attention));
    rot('earR',2,mul(-.23,peak(react+.12,.35,.71)));
    if(joints.has('tail')) rot('tail',2,mul(.11,breath));
  }
  if (joints.has('tail')) rot('tail',0,mul(.39*gain,response));
}
