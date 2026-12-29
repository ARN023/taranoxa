// Solve the wrist from a desired device pose. +Z is the screen normal,
// +Y is the top edge. The index, middle and ring fingers run across the back.
import {Quaternion,Vector3} from 'three';
import {reachArm} from './ara-hands.js';
const v=(...xyz)=>new Vector3(...xyz);
function eyeCentre(root){
  const eyes=['LeftEye','RightEye'].map(id=>root.getObjectByName(id).getWorldPosition(v()));
  return root.worldToLocal(eyes[0].lerp(eyes[1],.5));
}
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};

export function phonePose(actor,side,t,use,track,accent,dual,offset,roll){
  const s=side==='Left'?1:-1, root=actor.group, k=actor.scale;
  const eyes=eyeCentre(root);
  const time=t-(track?.start??0);
  const wave=Math.sin(t*2.33+s);
  const lift=track?.lift?ease((time-.04)/.54):1;
  const down=track?.lower!==undefined?ease((time-track.lower)/.52):0;
  const raised=lift*(1-down);
  const idle=use==='carry', present=use==='present', call=use==='call';
  const height=idle?.61:present?.137:.178;
  const x=dual?.217:present?.21:.081;
  // The phone is aimed at the midpoint of the eyes, not at the camera.
  const center=eyes.clone().addScaledVector(v(s*x,-height+.006*wave+.009*accent, idle?.149:present?.29:.261),k);
  const low=eyes.clone().addScaledVector(v(s*.214,-.52,.212),k);
  center.lerp(low,1-raised);
  let normal=eyes.clone().sub(center).normalize();
  if(idle)normal=v(-s,.17,-.29).normalize();
  if(present)normal=v(-s*.085,.09,1).normalize();
  if(call) {
    const head=root.getObjectByName('Head');
    const q=root.getWorldQuaternion(new Quaternion()).invert().multiply(head.getWorldQuaternion(new Quaternion()));
    const ear=root.worldToLocal(head.getWorldPosition(v()));
    const width=actor.ride?.hat.visible?.133:.096*k;
    center.copy(ear).add(v(s*width,-.025,.04).applyQuaternion(q));
    normal=v(-s,.018,-.04).applyQuaternion(q).normalize();
    if(raised<1){
      // Approach from outside the cheek. A straight diagonal through the
      // jaw is particularly conspicuous in the three-quarter camera.
      const from=eyes.clone().addScaledVector(v(s*.175,down?-.51:-.26,.235),k);
      center.lerp(from,1-raised);
      center.x+=s*.072*k*Math.sin(raised*Math.PI);
      normal.lerp(v(-s*.72,.5,-.51),1-raised).normalize();
    }
  }
  const top=call?v(0,.94,-.34):idle?v(-s*.05,.28,.98):v(-s*.096,1,.035);
  const across=top.clone().cross(normal).normalize();
  top.crossVectors(normal,across).normalize();
  const tilt=roll||Math.PI/2;
  const finger=across.multiplyScalar(s*Math.cos(tilt)).addScaledVector(top,Math.sin(tilt));
  const transverse=normal.clone().cross(finger).multiplyScalar(s);
  const target=center.clone();
  if(offset) {
    target.addScaledVector(normal,-s*offset.x).addScaledVector(finger,-offset.y).addScaledVector(transverse,-offset.z);
  }
  const pole=call?[s*.24,-1,.7]:present?[s*.17,-1,-.5]:[s*.34,-1,-.31];
  return reachArm(root,side,root.localToWorld(target),pole,{palm:normal.toArray(),along:finger.toArray()});
}
