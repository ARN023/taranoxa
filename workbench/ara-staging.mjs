import {roleOf} from '../src/realm/roster.js';
import {stageOf} from '../src/realm/setting.js';

const mark=n=>Math.round(n*1000)/1000;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const beat=(a,t,id,len=.9,k=.67)=>(a.beats??=[]).push([mark(t),id,len,k]);
function face(of,side,close,scale=1) {
  const d=(close?1.12:1.76)*scale, angle=side*(close?.42:.34);
  return {t:0,of,eye:[Math.sin(angle)*d,close?.018:-.038,Math.cos(angle)*d],
    look:[side*.04,close?-.05:-.146,0],push:[side*.04,.012,close?-.088:-.136],
    fov:35,soft:close?.9:.64,focus:of};
}

// Stay on the audience side of the line of action, including on scooters.
const twoShots=[
  [0,1.38,1.19,-.16,.05],
  [-.31,1.61,1.24,.26,-.06],
  [.06,.94,1.12,-.21,.16],
  [.34,1.47,1.21,-.24,.07],
];
export function pairShot(cast,variant=0,x,z,depth) {
  const [slope,height,target,slide,rise]=twoShots[variant];
  const eye=[x+slope*depth,height,z+depth];
  // An oblique view can hide the far eye. Open the stance toward the
  // audience, sharing the adjustment with the head unless seated.
  for(const a of cast) if(a.who && a.look?.length && !a.grips?.some(g=>g.item==='phone')) {
    const view=Math.atan2(eye[0]-a.at[0],eye[2]-a.at[1]);
    const off=a.at[2]+a.look[0][1]-view;
    const turn=off-clamp(off,-.84,.84);
    if(!a.ride)a.at[2]-=turn*.5;
    a.look[0][1]-=turn*(a.ride?1:.5);
  }
  return {t:0,eye,look:[x,target,z],
    push:[slide,rise,-.25],fov:36,soft:.27};
}

const responses={
  scared:['worried','shrink'], panic:['worried','recoil'], shocked:['shocked','gasp'],
  angry:['shocked','recoil'], pleading:['worried','tilt'], laughing:['happy','perk'],
  smug:['curious','tilt'], happy:['happy','nod'], excited:['happy','perk'],
  tired:['worried','sigh'], curious:['curious','perk'], proud:['happy','nod'],
};
function respond(listener,mood,time){
  const [reaction,gesture]=responses[mood]??['curious','nod'];
  const before=listener.mood?.[0]?.[1]??'calm';
  listener.mood=[[-1,before],[mark(time),reaction]];
  beat(listener,time,gesture,gesture==='sigh'?1.46:1.02,.65);
}

// Both a narrated crossing and a silent exit follow the same path. Account
// for the handles: travel starts at t=0 but the first visible frame can be later.
export function crossing(layer,sign,frames,inset=0,wide=false) {
  const time=frames/30, speed=clamp(9.4/time,1.5,5.1);
  const mid=(inset+frames/2)/30;
  for(const [j,a] of layer.cast.entries()) {
    const lane=j-(layer.cast.length-1)*.5;
    a.at=[sign*(-lane*2.53-speed*mid),lane*.81,sign*Math.PI/2];
    delete a.walk;delete a.grips;delete a.beats;delete a.apron;
    delete a.stress;
    a.openAt=inset/30;
    a.blink=[];
    a.ride={speed};
    a.look=[[-1,0,.025],[mid-.21,.068*sign,.05]];
  }
  layer.light={reach:5.7};
  layer.camera=[{t:0,eye:[2.5*sign,1.13,wide?7:9.69],look:[0,1.24,0],fov:39,push:[-3*sign,.69,.47],soft:.1}];
}

export function perform(layer,actors,plan,{ratio,said,inset=0,frames}) {
  const {cue={},frame,subject:of}=plan, {cast}=layer;
  const start=inset/30, duration=frames/30, wide=ratio!=='9:16';
  const at=(i,fallback=.17)=>mark(start+clamp((said?.[i]??frames*fallback)/30,0,Math.max(0,duration-.12)));
  const actor=cast[of], scale=roleOf(actors[of]).eyes/1.61;
  const lines=layer.words?.filter(([i])=>i===of)??[], speaking=!!lines.length;
  const word=lines[plan.emphasis??cue.word??0];
  if(speaking) {
    const center=word?(word[1]+word[2])/2:at(cue.word);
    actor.stress=mark(duration<.28?start+duration/2:clamp(center,start+.15,start+duration-.13));
  }
  const action=actor.stress??at(cue.word), accent=mark(Math.max(start,action-.12));
  const riders=cue.drivers && cast.every(a=>a.who);
  if(riders && cue.travel) {
    crossing(layer,cue.travel,frames,inset,wide);
    return true;
  }
  let side=actor.at[2]<0?-1:1;
  if(riders) {
    const [x,z]=layer.place.kind==='makam'?[0,0]:stageOf(layer.place).middle;
    layer.light={reach:2.55};
    for(const [i,a] of cast.entries()){
      const j=cue.drivers.indexOf(actors[i].name.toLowerCase());
      const s=j>0?-1:1;
      if(i===of)side=s;
      delete a.walk;
      a.at=[x+cue.mark-s*.656,z,s*.27];
      a.ride={speed:0};
      // Both riders turn toward the same standing vendor. Lift the gaze
      // out of a tired slump as the speaker starts the reply.
      a.look=cue.observer?[[-1,.75-s*.27,-.10]]:[[-1,s*.79,.012]];
      if(cue.observer && i===of && speaking && cue.mood==='tired'){
        a.look.push([mark(Math.max(start,action-.31)),.89-s*.27,-.25]);
      }
      a.mood=[[-1,cue.observer?'tired':'calm']];
    }
    if(cue.device==='ring'){
      actor.at=[x+cue.mark-.3,z-1,.035];
      actor.ride.speed=1.28;
      actor.look=[[-1,0,.04],[action,-.25,.21]];
    }
    if(frame==='pair'||frame==='establish'){
      layer.camera=[pairShot(cast,plan.pair,x+cue.mark,z,wide?3.74:5.4)];
    }else if(cue.device==='ring'){
      layer.camera=[{...face(of,1,false),eye:[.56,.04,2.79],look:[0,-.23,0],push:[-.53,.02,-.67]}];
    }else layer.camera=[face(of,side,frame==='reaction',scale)];
    if(cue.landmark!==undefined && duration>2 && !speaking){
      const cut=clamp(at(cue.landmark)-.12,start+.38,start+duration-1.33);
      actor.look=[[-1,-side*.39,.02],[mark(cut+.62),side*.76,.018]];
      layer.camera.push({t:mark(cut),eye:[-.48,1.19,5.83],look:[0,1.83,-4.41],push:[.23,.11,-.67],fov:44,soft:.17},
        {...face(of,side,true),t:mark(Math.min(cut+1.03,start+duration-.51))});
    } else if(cue.beat==='lunge'&&frame!=='reaction'&&duration>1.72){
      layer.camera.push({...face(of,side,true),t:mark(clamp(action+.36,start+.88,start+duration-.63))});
    }
  }
  if(cue.vendor) {
    const stand=layer.place.kind==='makam';
    delete actor.walk;
    if(stand)actor.at=[8,-2.44,-.16];
    if(actor.who==='naya')actor.apron=true;
    actor.look=[[-1,-.44,.08]];
    if(duration>2.25)actor.look.push([start+.58,.07,.045],[mark(start+duration*.64),-.47,.067]);
    layer.camera=stand&&cue.intro?[{t:0,eye:[7.84,1.17,4.57],look:[8,1.15,-2],fov:38,push:[.08,.1,-.79],soft:.27}]:
      [face(of,-1,frame==='reaction'||duration<1.56,scale)];
  }
  if(cue.beat) {
    // Never speed up a repeated head movement to fit a short reply.
    const len=cue.beat==='laugh'||cue.beat==='shiver'?1.35:cue.beat==='shake'?1.25:clamp(duration*.56,.87,1.07);
    actor.beats=[];
    beat(actor,accent,cue.beat,len,cue.beat==='shiver'?.49:.69);
    actor.mood=[[-1,cue.device==='reveal'?'curious':cue.observer?'tired':'calm'],[accent,cue.mood]];
    if(cue.beat==='laugh' && duration>1.94) {
      actor.mood.push([mark(accent+1.1),'smug']);
      beat(actor,accent+1.24,'shake',1.18,.43);
    }
  }
  if(speaking || cue.beat) {
    for(const [i,listener] of cast.entries()) if(listener!==actor && listener.who){
      const when=Math.min(start+Math.max(duration*.5,duration-.35),action+.21+.055*i);
      respond(listener,cue.mood,when);
    }
  }
  if(cue.gesture) {
    const free=(side>0?['left','right']:['right','left']).find(h=>!actor.grips?.some(g=>g.hand===h));
    if(!free || frame==='reaction' || actor.ride?.speed) {
      // The arm leaves the crop in a close-up. Carry the intention through
      // the shoulders unless the main beat already does that.
      if(!['lunge','gasp','laugh','shiver','perk','shrink'].includes(cue.beat)){
        beat(actor,accent,'perk',.86,.68);
        actor.beats.sort((a,b)=>a[0]-b[0]);
      }
    } else if(actor.ride) {
      const len=clamp(duration*.62,.64,1.6);
      actor.ride.signal={at:mark(Math.max(start,action-.5*len)),hand:free,duration:mark(len)};
    }
  }
  const phone=actor.grips?.find(g=>g.item==='phone');
  if(phone?.use==='call' && (cue.answer || cue.release)){
    const s=phone.hand==='left'?1:-1;
    const begin=mark(clamp(at(plan.word)-.49,start,start+Math.max(0,duration-.89)));
    phone.motion={start:begin,lift:!!cue.answer && duration>.88};
    if(cue.release && duration>1.85)phone.motion.lower=mark(start+duration-begin-.56);
    actor.look=[[-1,s*.15,.19],[begin,-s*.11,.018]];
    const shot=face(of,s,frame==='reaction',scale);
    if(frame!=='reaction'){
      shot.eye=[s*.94*scale,.031,1.28*scale];
      shot.look=[s*.045,-.113*scale,.02];
    }
    layer.camera=[shot];
    return true;
  }
  if(phone?.use==='present' && cue.release && duration>1.4) {
    phone.motion={start,lift:false,lower:mark(duration-.56)};
    const s=phone.hand==='left'?1:-1;
    const shot=face(of,s,frame==='reaction',scale);
    const a=actor.at[2]+s*.08;
    const detail={t:mark(start+.45),of,hand:phone.hand,eye:[.56*Math.sin(a),.033,.56*Math.cos(a)],look:[0,0,0],fov:35,soft:.8};
    layer.camera=!speaking&&duration>2.21?[shot,detail,{...shot,t:mark(start+duration-.79)}]:[shot];
    return true;
  }
  if(phone?.use==='inspect'){
    if(cue.screen)phone.screen=cue.screen;
    const lower=cue.device==='lower', reveal=cue.device==='reveal', s=phone.hand==='left'?1:-1;
    const cueAt=at(cue.deviceWord??plan.word,.3);
    const begin=mark(clamp(cueAt-.54,start,Math.max(start,start+duration-1.03)));
    const lift=!lower&&!reveal && cue.device!=='hold' && duration>1.04;
    phone.motion={start:begin,lift,...(lower?{lower:.06}:{})};
    const read=[s*.197,.3];
    actor.look=lift?[[-1,0,.085],[begin,...read]]:[[-1,...read]];
    const glance=riders?side:(cue.glance??side);
    if(reveal)actor.look.push([mark(cueAt+.21),glance*.72,-.024]);
    if(lower)actor.look=[[-1,glance*.72,-.024]];
    if(!reveal && !lower && duration>1.98)actor.look.push([mark(begin+.76),s*.158,.275]);
    if(cue.release && duration>2.8 && start+duration>begin+1.88){
      const settle=mark(start+duration-.56);
      phone.motion.lower=mark(settle-begin);
      actor.look.push([mark(settle-.12),side*.34,.051]);
    }
    const close=reveal||frame==='reaction';
    const portrait=face(of,side,close,scale);
    if(!close){
      portrait.eye=[s*.45,-.18*scale,1.63*scale];portrait.look=[s*.04,-.12*scale,.08];
    } else if(!lower)portrait.eye[1]=-.14*scale;
    layer.camera=[portrait];
    if(!speaking&&!reveal&&!lower&&cue.device!=='hold'&&duration>=2.25) {
      const yaw=actor.at[2], angle=yaw-s*.31;
      const d=wide?.42:.51;
      const cut=mark(clamp(begin+.73,start+.78,start+duration-.87));
      layer.camera.push({t:cut,of,hand:phone.hand,eye:[-Math.sin(angle)*d,.226,-Math.cos(angle)*d],
        look:[0,0,0],push:[.013*s,-.018,.038],fov:38,soft:.44});
      if(start+duration-cut>1.49)layer.camera.push({...portrait,t:mark(cut+1.03)});
    }
    return true;
  }
  return riders||cue.vendor;
}
