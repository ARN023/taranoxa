import {bounded,checkExpression,evaluate} from './expression.js';

export const channels={
  walk:['length','stride','cadence','lift'],
  spring:['initial','velocity','stiffness','damping','target'],
  pendulum:['initial','velocity','gravity','length','damping','force'],
  bounce:['initial','velocity','gravity','floor','restitution'],
};
const gaitFields=['Height','Distance','Swing','HipL','HipR','KneeL','KneeR','AnkleL','AnkleR','FootL','FootR','LiftL','LiftR'];
const orbitFields=['RollL','RollR','TurnL','TurnR'];
export const motionInfo={channels,orbitOutputs:orbitFields,walkOutputs:gaitFields,optionalWalkGrade:[-.35,.35],optionalWalkProportions:[.85,1.15],frequency:120,maxChannels:8};
const drives=['target','force'];
export function validateMotion(motion,globals,name) {
  if (!Array.isArray(motion)||motion.length>8) throw new Error('Motion channel count');
  const params=new Set(globals);
  params.delete('t'); params.delete('u');
  for (const spec of motion) {
    if (!spec || typeof spec.type!=='string'|| !Object.hasOwn(channels,spec.type)||
        Object.keys(spec).some(k=>!(spec.type==='walk'&&['grade','journey','proportions','orbit'].includes(k))&&!['name','type',...channels[spec.type]].includes(k))) throw new Error('Invalid motion channel');
    if(spec.orbit!==undefined){
      range(spec.orbit,1.7,100);
      if(spec.grade||spec.journey)throw Error('Orbit needs level ground and constant cadence');
    }
    if(spec.proportions!==undefined)range(spec.proportions,.85,1.15);
    if (spec.journey!==undefined) {
      const j=spec.journey;
      if (!Array.isArray(j)||j.length!==3) throw new Error('Expected journey [start,arrival,distance]');
      range(j[0],0,60); range(j[1],j[0]+.3,60); range(j[2],0,60);
    }
    name(spec.name);
    if (spec.type==='walk' && spec.grade!==undefined) range(spec.grade,-.35,.35);
    for (const key of channels[spec.type]) {
      const cost=checkExpression(spec[key],drives.includes(key)?new Set([...params,'t','u']):params);
      if (cost>96) throw new Error('Motion expression limit');
    }
    for (const suffix of spec.type==='walk'?(spec.orbit?[...gaitFields,...orbitFields]:gaitFields):['']) {
      const variable=spec.name+suffix;
      if (globals.has(variable)||['a','b','i','n','rand','tone'].includes(variable)) throw new Error('Duplicate or reserved motion name');
      globals.add(variable);
    }
  }
}
function range(v,min,max) {
  if (bounded(v)<min||v>max) throw new Error('Motion parameter outside bounds');
  return v;
}

// Y up, forward +Z. Proportional two-link IK. The ankle travels backwards
// at exactly root velocity during stance. Swing matches velocity at both ends.
export function walkPose({length:L,stride,cadence,lift,grade=0,proportions=1,orbit},t) {
  range(proportions,.85,1.15);range(grade,-.35,.35);
  range(L,.05,10);range(stride,0,2.3*L+1e-12);range(cadence,0,3);range(lift,0,L);
  const phase=t*cadence, amplitude=Math.min(1,cadence*3,stride/L);
  const swing=Math.cos(phase*2*Math.PI);
  // Keep a small flexion margin while raising the pelvis over the planted foot.
  const Height=1.953*L-((stride*.25)**2/(3.76*L))*swing*swing;
  const pose={Height,Distance:stride*phase,Swing:swing*amplitude};
  for (const side of ['L','R']) {
    const f=(phase+(side==='R'?.5:0))%1;
    const p=(f-.5)*2;
    const z=stride*(p<=0?.25-f:-.25+.5*p-Math.sin(2*Math.PI*p)/(2*Math.PI));
    const up=(p<=0?0:lift*amplitude*Math.sin(Math.PI*p)**2)+grade*z;
    // With long strides and very little lift, the swinging foot may reach
    // beyond full extension. Both legs must share the same feasible pelvis.
    pose.Height=Math.min(pose.Height,Math.sqrt((1.999*L)**2-z*z)+up);
    pose['Foot'+side]=z;
    pose['Lift'+side]=up;
  }
  for (const side of ['L','R']) {
    let z=pose['Foot'+side],drop=pose.Height-pose['Lift'+side];
    if(orbit!==undefined){
      // Plant the sole on a fixed azimuth while the torso faces the center.
      const heading=z/orbit,hip=side==='L'?.146:-.146;
      const x=orbit*Math.sin(heading)+hip*(Math.cos(heading)-1);
      z=orbit*(1-Math.cos(heading))+hip*Math.sin(heading);
      pose['Roll'+side]=Math.atan2(x,drop);
      pose['Turn'+side]=-heading;
      drop=Math.hypot(x,drop);
    }
    const upper=L*proportions,lower=2*L-upper;
    const distance=Math.hypot(z,drop);
    const acos=x=>Math.acos(Math.max(-1,Math.min(1,x)));
    const bend=acos((distance*distance-upper*upper-lower*lower)/(2*upper*lower));
    const hip=Math.atan2(-z,drop)-acos((upper*upper+distance*distance-lower*lower)/(2*upper*distance));
    pose['Hip'+side]=hip;
    pose['Knee'+side]=bend;
    pose['Ankle'+side]=-hip-bend-Math.atan(grade);
  }
  return pose;
}

const tables=new WeakMap();
function simulate(spec,params,start) {
  const constants={...params,pi:Math.PI};
  const cfg={proportions:spec.proportions,orbit:spec.orbit};
  for (const key of channels[spec.type]) if (!drives.includes(key)) cfg[key]=evaluate(spec[key],constants);
  if (spec.type==='walk'&&spec.journey) {
    const [start,arrival,distance]=spec.journey;
    const duration=arrival-start;
    const steps=Math.max(1,Math.round(distance/Math.max(.1,cfg.stride)));
    const stride=distance/steps;
    if (distance>0&&steps/(duration*.85)>3) throw new Error('Approach too fast for step length');
    return t=>{
      // Integrate a trapezoidal speed ramp. A whole stride count ensures both
      // feet are planted at the stop, with the ankle and root on the same clock.
      const v=Math.max(0,Math.min(1,(t-start)/duration));
      const edge=.15;
      const speed=Math.min(1,v/edge,(1-v)/edge);
      const travel=v<edge?v*v/(2*edge):v>1-edge?1-edge-(1-v)**2/(2*edge):v-edge/2;
      const phase=steps*travel/(1-edge);
      const pose=walkPose({...cfg,stride,grade:spec.grade,cadence:1},phase);
      pose.Swing*=speed;
      return pose;
    };
  }
  if (spec.type==='walk') return t=>walkPose({...cfg,grade:spec.grade},t);
  let x=range(cfg.initial,-100,100),v=range(cfg.velocity,-100,100);
  if (spec.type==='spring') range(cfg.stiffness,0,900);
  else range(cfg.gravity,0,100);
  if (spec.type==='pendulum') range(cfg.length,.1,100);
  if (spec.type==='bounce') {
    range(cfg.floor,-100,x);
    range(cfg.restitution,0,1);
  } else range(cfg.damping,0,50);
  const hz=motionInfo.frequency, dt=1/hz;
  const samples=new Float64Array(params.seconds*hz+start*4+1);
  samples[0]=x;
  for (let j=1;j<samples.length;j++) {
    const t=(j-1)*dt;
    const env={...constants,t,u:Math.min(1,t/(params.seconds-1/30))};
    let acc=-cfg.gravity;
    if (spec.type==='spring') acc=cfg.stiffness*(evaluate(spec.target,env)-x)-cfg.damping*v;
    if (spec.type==='pendulum') acc=-cfg.gravity*Math.sin(x)/cfg.length-cfg.damping*v+evaluate(spec.force,env);
    v+=dt*acc;
    x+=dt*v;
    if (spec.type==='bounce' && x<=cfg.floor) {
      x=cfg.floor;
      v=v<0?-v*cfg.restitution:v;
      if (v<cfg.gravity*dt) v=0;
    }
    samples[j]=bounded(x);
  }
  return t=>({'':samples[Math.round(t*hz)]});
}

// Cache one bounded table per immutable graph and current control combination.
// Seeking, changing sliders and re-opening a pack need no hidden simulation state.
export function applyMotion(graph,params,env) {
  if (!graph.motion) return;
  const key=JSON.stringify([params,graph.motion,graph.startFrame]);
  let cached=tables.get(graph);
  if (cached?.key!==key) {
    cached={key,tracks:graph.motion.map(spec=>[spec.name,simulate(spec,params,graph.startFrame??0)])};
    tables.set(graph,cached);
  }
  for (const [name,sample] of cached.tracks) {
    for (const [suffix,value] of Object.entries(sample(env.t))) env[name+suffix]=value;
  }
}
