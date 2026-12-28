// Layer small, reproducible movements over the motion clips. Reset before the
// next mixer sample: Three can skip a channel when two samples are identical.
import {Euler,Quaternion} from 'three';
import {poseArm} from './ara-hands.js';

const turn = (x,y,z) => new Quaternion().setFromEuler(new Euler(x,y,z,'YXZ'));
export class AraMotion {
  constructor(root) {
    this.root = root;
    this.joints = [];
    root.traverse(b => {
      if (b.isBone) this.joints.push([b,b.quaternion.clone()]);
    });
    this.bones = Object.fromEntries(this.joints.map(([j]) => [j.name,j]));
  }
  restore() {
    for (const [j,q] of this.joints) j.quaternion.copy(q);
  }
  apply(t, moving, {pitch=0, yaw=0, tilt=0, lean=0, glance=0, gazeY=0, phase=0, speech, gesture=0, follow=yaw, shrug=0} = {}) {
    for (const [j,q] of this.joints) q.copy(j.quaternion);
    const {Head, Neck, Spine2, LeftEye, RightEye} = this.bones;
    if (!Head || !Neck || !Spine2) return;
    const u = t + phase, breath = Math.sin(1.87*u + .19*Math.sin(u*.87));
    const nod = speech?.accent ?? 0;
    const small = .012*Math.sin(2.75*u)+.006*Math.sin(4.57*u);
    Spine2.quaternion.multiply(turn(lean+.009*breath, .21*follow + small*.65, -.007*breath+.22*tilt));
    for (const [arm,s] of [[this.bones.LeftShoulder,1],[this.bones.RightShoulder,-1]]) {
      if(arm) arm.quaternion.premultiply(turn(0,0,shrug*s*.84));
    }
    Neck.quaternion.multiply(turn(.24*pitch, .23*yaw, .16*tilt));
    this.root.updateMatrixWorld(true);
    // Reduce the imported clip's random head turns when a shot directs the gaze.
    const target = this.root.getWorldQuaternion(new Quaternion()).multiply(
      turn(pitch + .014*nod + small, yaw + .014*Math.sin(u*1.52), tilt + small*.45));
    Head.quaternion.slerp(Neck.getWorldQuaternion(new Quaternion()).invert().multiply(target), .91-.3*moving);
    Head.updateWorldMatrix(true,true);
    const dart = .014*Math.tanh(7*Math.sin(2.16*u+.38*Math.sin(u*3.7)));
    for (const eye of [LeftEye,RightEye]) {
      if (eye) eye.quaternion.premultiply(turn(gazeY+.36*small,glance+dart,0));
    }
    if (gesture > 0 && !moving) {
      poseArm(this.root, 'Left', {upper:[.28,-.95,.41],lower:[-.23,.24+.35*nod,1],
        palm:[-.42,.82,.17],along:[-.23,.28,1],grip:'open',weight:Math.min(.88,gesture)});
    }
  }
}
