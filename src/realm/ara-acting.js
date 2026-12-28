// Ara acting in seconds, sampled from the score rather than the previous
// frame. Eye saccades precede the head. Shoulders catch up after the head.
import {bearing, beats} from './feel.js';
const clamp = x => Math.min(1, Math.max(0, x));
const ease = x => clamp(x)**2 * (3 - 2*clamp(x));
function track(marks,t,width,k=1,initial=0) {
  let x=initial;
  for(const m of marks ?? []) {
    if (m[0]>t) break;
    x+=(m[k]-x)*ease((t-m[0])/width);
  }
  return x;
}
const pulse=(t,at,len)=>ease((t-at)/(.32*len))*(1-ease((t-at-len*.43)/(.57*len)));
export function acting(a,t,lines,speech,face,index) {
  const seed=a.seed ?? index, phase=seed*.37, sign=seed%2?1:-1;
  const reading=a.grips?.find(g=>g.use==='inspect'||g.use==='write');
  const x=reading?(reading.hand==='right'?-.22:.22):0, y=reading?.item==='phone'?.48:reading?.31:0;
  const gaze=(s,k,w)=> track(a.look,s,w,k,k===1?x:y);
  const yaw=gaze(t-.066,1,.31), pitch=gaze(t-.065,2,.27);
  const glance=.34*yaw+.57*(gaze(t,1,.07)-yaw);
  const gazeY=.27*pitch+.48*(gaze(t,2,.07)-pitch);
  const body={lean:0,bend:0,twist:0,tilt:0,shrug:0,y:0,z:0,air:0,side:0};
  for(const [at,name] of a.mood ?? []) {
    const k=ease((t-at)/.4), b=bearing[name]??{};
    for(const key of ['lean','bend','tilt','shrug']) body[key]+=k*((b[key]??0)-body[key]);
  }
  body.tilt*=sign;
  for(const [at,name,len,strength=1] of a.beats ?? []) {
    const {l,f}=beats[name], duration=len??l, d=t-at;
    if(d<0 || d>=duration) continue;
    if(f.length>3) f(d,strength,body,duration);
    else f(d*l/duration,strength,body);
  }
  const first=lines[0]?.[1]??0, last=lines.at(-1)?.[2]??0;
  const ask=/\?$/.test(lines.at(-1)?.[3]??''), emphatic=/!$/.test(lines.at(-1)?.[3]??'');
  // Put emphasis on a phrase and let the hand return to rest, even if
  // individual vowels continue. The quiet listener keeps their own intent.
  const cue=ask ? Math.max(first,last-.55) : first+.12;
  const stress=lines.length?pulse(t,cue-.17,emphatic?.64:.8):0;
  const prep=lines.length?pulse(t,first-.21,.34):0;
  const settle=lines.length?pulse(t,cue+.17,.58):0;
  const attitude=ask?-.076:.068;
  for(const side of ['left','right']) {
    const brow='eyebrows-'+side+'-up';
    face[brow]=(face[brow]??0)+(.12*prep+stress*(ask?.41:.16))*(side==='left'?1:.67);
  }
  const free=!(a.grips??[]).some(g=>g.hand==='left');
  return {speech, phase, yaw:yaw+.67*body.twist,
    pitch:pitch+body.bend*.72+attitude*(stress-.33*settle)-.042*prep,
    glance:Math.max(-.33,Math.min(.33,glance)),gazeY:Math.max(-.24,Math.min(.24,gazeY)),
    lean:body.lean*.66+track(a.bow,t,.45)+.018*settle,
    tilt:body.tilt*.76+track(a.slant,t,.37)+.035*stress*sign,
    follow:gaze(t-.155,1,.44), shrug:body.shrug+.045*prep,
    gesture:free&&lines.length?(.46+(ask?.33:emphatic?.39:.11))*pulse(t,cue-.25,Math.min(1.66,.72+last-first)):0};
}
