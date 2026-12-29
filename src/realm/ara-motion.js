// Reset before the next mixer sample: Three can skip a channel when two
// samples are identical, including translations on the hips.
import {Euler,Quaternion,Vector3} from 'three';
import {poseArm} from './ara-hands.js';

const turn=(x,y,z)=>new Quaternion().setFromEuler(new Euler(x,y,z,'YXZ'));
export class AraMotion {
  constructor(root) {
    this.root=root;
    this.joints=[];
    root.traverse(b=>{
      if(b.isBone) this.joints.push([b,b.quaternion.clone(),b.position.clone()]);
    });
    this.bones=Object.fromEntries(this.joints.map(([j])=>[j.name,j]));
  }
  restore() {
    for(const [j,q,p] of this.joints) {
      j.quaternion.copy(q);
      j.position.copy(p);
    }
  }
  apply(t,moving,{head,pitch=0,yaw=0,tilt=0,lean=0,glance=0,gazeY=0,phase=0,speech,
    gesture=0,hand='left',follow=yaw,shrug=0,chest=.21*follow,shift=[0,0,0],air=0,kick=0}={}) {
    for(const [j,q,p] of this.joints) {
      q.copy(j.quaternion);
      p.copy(j.position);
    }
    const {Hips,Spine,Spine1,Spine2,Neck,Head,LeftEye,RightEye,LeftUpLeg,RightUpLeg,RightLeg}=this.bones;
    if(!Head||!Neck||!Spine2) return;
    const u=t+phase, breath=Math.sin(1.87*u+.19*Math.sin(u*.87));
    const [x,y,z]=shift, nod=speech?.accent??0;
    if(Hips) {
      Hips.position.add(new Vector3(x*.65,y*.26+air,z*.55));
      Spine?.position.add(new Vector3(x*.35,y*.74,z*.45));
      // A small counter-turn below the hips keeps a planted foot quiet.
      const counter=turn(lean*.08,chest*.065,tilt*.024).invert();
      for(const thigh of [LeftUpLeg,RightUpLeg]) thigh?.quaternion.premultiply(counter);
      if(kick) {
        RightUpLeg?.quaternion.multiply(turn(-2*kick,0,0));
        RightLeg?.quaternion.multiply(turn(3*kick,0,0));
      }
    }
    for(const [joint,bend,twist] of [[Hips,.08,.065],[Spine,.19,.085],[Spine1,.27,.10],[Spine2,.46,.75]]) {
      joint?.quaternion.multiply(turn((lean+.009*breath)*bend,chest*twist,(.30*tilt-.007*breath)*bend));
    }
    for(const [arm,s] of [[this.bones.LeftShoulder,1],[this.bones.RightShoulder,-1]]) {
      if(arm) arm.quaternion.premultiply(turn(0,0,shrug*s*.84));
    }
    Neck.quaternion.multiply(turn(.24*pitch,.23*yaw,.16*tilt));
    this.root.updateMatrixWorld(true);
    // Solve in actor space after the mixer and all the torso rotations.
    const target=this.root.getWorldQuaternion(new Quaternion()).multiply(head??turn(pitch,yaw,tilt));
    Head.quaternion.copy(Neck.getWorldQuaternion(new Quaternion()).invert().multiply(target));
    Head.updateWorldMatrix(true,true);
    for(const eye of [LeftEye,RightEye]) eye?.quaternion.premultiply(turn(gazeY,glance,0));
    if(gesture>0&&!moving) {
      const m=hand==='right'?-1:1;
      poseArm(this.root,m===1?'Left':'Right',{upper:[m*.28,-.95,.41],lower:[-m*.23,.24+.35*nod,1],
        palm:[-m*.42,.82,.17],along:[-m*.23,.28,1],grip:'open',weight:Math.min(.88,gesture)});
    }
  }
}