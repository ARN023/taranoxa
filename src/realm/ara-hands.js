// Arm directions are expressed in actor space. Grip anchors are in wrist space,
// so an attached prop follows the hand even when the actor turns or walks.
import {Matrix4, Quaternion, Vector3} from 'three';

const axis = (v, q) => new Vector3(...v).normalize().applyQuaternion(q);
const world = node => node.getWorldQuaternion(new Quaternion());
const position = node => node.getWorldPosition(new Vector3());
function orient(node, q, weight) {
  node.quaternion.slerp(world(node.parent).invert().multiply(q), weight);
  node.updateWorldMatrix(false, false);
}
export function aim(node, tip, direction, weight) {
  const current = position(tip).sub(position(node)).normalize();
  orient(node, new Quaternion().setFromUnitVectors(current, direction).multiply(world(node)), weight);
}

// A palm normal and the wrist-to-knuckles direction fix both swing and roll.
function frame(normal, along) {
  const z = normal.clone().cross(along).normalize();
  const x = along.clone().cross(z).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, along, z));
}
export function poseArm(root, side, {upper, lower, palm, along, grip, weight = 1}) {
  const part = name => root.getObjectByName(side + name);
  const arm = part('Arm'), elbow = part('ForeArm'), hand = part('Hand');
  const q = world(root), sign = side === 'Left' ? 1 : -1;
  if (!hand || !elbow || !arm || weight <= 0) return;
  aim(arm, elbow, axis(upper, q), weight);
  aim(elbow, hand, axis(lower, q), weight);
  if (palm && along) orient(hand, frame(axis(palm, q).multiplyScalar(sign), axis(along, q)), weight);
  if (grip) shapeHand(hand, sign, grip, weight);
  hand.updateWorldMatrix(true, true);
  return hand;
}

export function shapeHand(hand, sign, grip, weight = 1) {
  const q = world(hand);
  const phone = grip === 'phone', pinch = grip === 'pinch', hold = grip === 'handle';
  const fingers = ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'];
  for (const [i, digit] of fingers.entries()) {
    const joint = j => hand.getObjectByName(hand.name + digit + j);
    const thumb = i === 4;
    const angles = phone ? (thumb ? [.79,.71,.16] : [.12,.12,.08]) : thumb ? (pinch ? [.94, .48, .03] : hold ? [1.13, .86, .09] : [.97, .58, .46])
      : pinch && i < 2 ? [.16, .28, .33]
      : hold ? [.59, 1.65, 2.74]
      : pinch ? [.34, .83, 1.47]
      : [.08 + .044*i, .25 + .091*i, .39 + .127*i];
    for (let j = 0; j < 3; j++) {
      const bone = joint(j+1), tip = joint(j+2);
      if (!bone || !tip) continue;
      const a = angles[j];
      const spread = phone ? (thumb ? [.94,.63,.15][j] : .072*(1.5-i)) : thumb ? (pinch ? [.42, .04, -.23] : hold ? [.26, -.15, -.3] : [.5, .56, .29])[j]
        : (grip === 'open' ? .12 : .035) * (1.3-i);
      aim(bone, tip, axis([sign*Math.sin(a), Math.cos(a), spread], q), weight);
    }
  }
}
// Planar props face out of the palm. Offset is measured along the palm normal,
// fingers and thumb axis respectively. The object origin is the grip point.
export function attachToHand(prop, hand, [x,y,z], rotation) {
  prop.position.copy(hand.localToWorld(new Vector3(x,y,z)));
  prop.quaternion.copy(world(hand)).multiply(rotation);
  if (prop.parent) {
    prop.parent.worldToLocal(prop.position);
    prop.quaternion.premultiply(world(prop.parent).invert());
  }
  prop.updateWorldMatrix(false, true);
}

// Aim a wrist at a world-space prop target. The pole is an actor-space hint for
// the bend. Clamp unreachable points to the arm span without stretching bones.
export function reachArm(root, side, target, pole, options) {
  const arm = root.getObjectByName(side+'Arm'), elbow = root.getObjectByName(side+'ForeArm');
  const hand = root.getObjectByName(side+'Hand');
  if (!arm || !elbow || !hand) return;
  const q = world(root), shoulder = position(arm), joint = position(elbow);
  const a = shoulder.distanceTo(joint), b = joint.distanceTo(position(hand));
  if (a < 1e-5 || b < 1e-5) return;
  const dir = target.clone().sub(shoulder);
  const d = Math.max(Math.abs(a-b)+1e-6,Math.min(a+b-1e-6,dir.length()));
  if (dir.lengthSq() < 1e-12) dir.set(0,-1,0);
  dir.normalize();
  const bend = axis(pole, q);
  bend.addScaledVector(dir,-dir.dot(bend));
  if (bend.lengthSq() < 1e-10) bend.set(0,Math.abs(dir.y) < .9 ? 1 : 0,Math.abs(dir.y) < .9 ? 0 : 1).cross(dir);
  const along = (a*a+d*d-b*b)/(2*d);
  const upper = dir.clone().multiplyScalar(along).addScaledVector(bend.normalize(), Math.sqrt(Math.max(0,a*a-along*along)));
  const lower = dir.multiplyScalar(d).sub(upper);
  const inv = q.invert();
  return poseArm(root,side,{...options, upper:upper.applyQuaternion(inv).toArray(), lower:lower.applyQuaternion(inv).toArray()});
}
