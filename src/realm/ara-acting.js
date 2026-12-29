// ARA samples an absolute score. Seeking backwards or rendering only a still
// must yield exactly the pose that continuous playback would have reached.
import {Euler,Quaternion} from 'three';
import {bearing,beats} from './feel.js';
import {glance as microGlance,blinks,lid} from './life.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const pulse=(t,at,len)=>ease((t-at)/(.32*len))*(1-ease((t-at-len*.43)/(.57*len)));
function track(marks,t,width) {
  let x=0;
  for(const [at,target] of marks??[]) {
    if(at>t) break;
    x+=(target-x)*ease((t-at)/width);
  }
  return x;
}
function gaze(marks,t,x,y,eyes=false) {
  for(const [at,yaw,pitch=0] of marks??[]) {
    if(at>t) break;
    const duration=eyes?.07:.25+.35*Math.hypot(yaw-x,pitch-y);
    const f=ease((t-at)/duration);
    x+=f*(yaw-x);
    y+=f*(pitch-y);
  }
  return [x,y];
}
function bearingAt(a,t,sign) {
  const b={lean:0,bend:0,twist:0,shake:0,tilt:0,shrug:0,y:0,z:0,air:0,side:0,kick:0,low:0,turn:0,bob:0};
  for(const [at,name] of a.mood??[]) {
    const k=ease((t-at)/.4), target=bearing[name]??{};
    for(const key of ['lean','bend','tilt','shrug','low','turn','bob']) b[key]+=k*((target[key]??0)-b[key]);
  }
  b.y=-b.low-b.bob*(1-Math.cos(t*6.6));
  b.tilt*=sign;
  b.twist=b.turn*sign;
  for(const [at,name,len,strength=1] of a.beats??[]) {
    const {l,f}=beats[name], duration=len??l, d=t-at;
    if(d<0||d>=duration) continue;
    const before=b.twist;
    f(f.length>3?d:d*l/duration,strength,b,duration);
    if(name==='shake') b.shake+=b.twist-before;
  }
  return b;
}

// Limit the composed rotation, including shakes, pitch and head tilt. A fixed
// time grid makes the angular bound independent of export FPS and sample order.
const paths=new Map(), hz=60;
function headAt(key,t,pose) {
  let path=paths.get(key);
  if(!path) {
    if(paths.size>=24) paths.delete(paths.keys().next().value);
    paths.set(key,path=[]);
  }
  const frame=Math.max(0,t*hz), i=Math.floor(frame);
  while(path.length<=i+1) {
    const {pitch,yaw,tilt}=pose(path.length/hz);
    const q=new Quaternion().setFromEuler(new Euler(pitch,yaw,tilt,'YXZ'));
    const previous=path.at(-1);
    path.push(previous?previous.clone().rotateTowards(q,Math.PI*.97/hz):q);
  }
  return path[i].clone().slerp(path[i+1],frame-i);
}

export function araBlink(a,t,seconds,camera,face) {
  const cut=camera.findLast(c=>c.t<=t+1e-6)?.t??0;
  const open=ease((t-Math.max(cut,a.openAt??(a.loudness?.offset??0)/30)-.3)/.1);
  for(const side of ['left','right']) {
    const key='eye-'+side+'-closure';
    face[key]=Math.min(.52,face[key]??0)*open;
  }
  return open*lid(a.blink??blinks({...a,seconds}),t,a.mood);
}

export function acting(a,t,lines,speech,face,index=0) {
  const seed=a.seed??index, phase=seed*.37, sign=seed%2?1:-1;
  const reading=a.grips?.find(g=>g.use==='inspect'||g.use==='write');
  const x=reading?(reading.hand==='right'?-.22:.22):0, y=reading?.item==='phone'?.3:reading?.31:0;
  const first=lines[0]?.[1]??0, last=lines.at(-1)?.[2]??0;
  const ask=/\?$/.test(lines.at(-1)?.[3]??''), emphatic=/!$/.test(lines.at(-1)?.[3]??'');
  const cue=a.stress??(ask?Math.max(first,last-.55):first+.12);
  const pose=s=>{
    const body=bearingAt(a,s,sign);
    const [target,down]=gaze(a.look,s-.1,x,y);
    const stress=lines.length?pulse(s,cue-.22,.65):0;
    const prep=lines.length?pulse(s,first-.21,.34):0;
    const settle=lines.length?pulse(s,cue+.17,.58):0;
    const pitch=down+body.bend*.72+(ask?-.076:.068)*(stress-.33*settle)-.042*prep;
    return {body,prep,stress,settle,target,down,yaw:target+.67*body.twist,
      pitch:reading?Math.min(.32,pitch):pitch,
      tilt:body.tilt*.76+track(a.slant,s,.37)+.035*stress*sign};
  };
  const {body,prep,stress,settle,target,down,yaw,pitch,tilt}=pose(t);
  const key=JSON.stringify([a.look,a.mood,a.beats,a.slant,seed,x,y,first,cue,ask,!!lines.length]);
  const head=headAt(key,t,pose);
  const [fast,vertical]=gaze(a.look,t,x,y,true);
  const [dx,dy]=microGlance(t,seed,a.look,speech?.active??0);
  const glance=.34*target+.57*(fast-target)+dx;
  const gazeY=(reading?.57:.27)*down+.48*(vertical-down)+dy;
  for(const side of ['left','right']) {
    const brow='eyebrows-'+side+'-up';
    face[brow]=(face[brow]??0)+(.12*prep+stress*(ask?.41:.16))*(side==='left'?1:.67);
  }
  const free=['left','right'].find(hand=>!(a.grips??[]).some(g=>g.hand===hand)&&
    (!a.thing||(a.thing.hand??'right')!==hand));
  const follow=gaze(a.look,t-.2,x,y)[0];
  const accent=(Math.sign(gaze(a.look,cue,x,y)[0])||sign)*(.078*stress-.007*prep);
  return {speech,phase,head,yaw,pitch,tilt,follow,
    glance:Math.max(-.33,Math.min(.33,glance)),gazeY:Math.max(-.24,Math.min(.24,gazeY)),
    lean:body.lean*.78+track(a.bow,t,.45)+.018*settle,
    chest:.21*follow+.72*(body.twist-body.shake)+.07*body.shake+accent,
    shift:[body.side,body.y,body.z],air:body.air,kick:body.kick,
    shrug:body.shrug+.045*prep+((!free||a.ride&&!a.ride.signal)?.048*stress:0),
    hand:free,gesture:free&&lines.length?(.46+(ask?.33:emphatic?.39:.11))*pulse(t,cue-.25,Math.min(1.66,.72+last-first)):0};
}