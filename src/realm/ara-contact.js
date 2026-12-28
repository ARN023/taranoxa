// Work in the wrist's coordinate system. Rigid motion of the arm then preserves
// contact, including when exported frames are evaluated out of order.
import {Box3, Matrix4, Quaternion, Vector3} from 'three';
import {aim} from './ara-hands.js';

const v = (...xyz) => new Vector3(...xyz);
const digits = ['Index','Middle','Ring','Pinky','Thumb'];
const cache = new WeakMap();

// Bound each part separately so gaps between a bag's handles remain accessible.
// Aligned cylinders have a circular cross section. Other geometry, including
// arbitrary custom meshes, gets a conservative box from its actual vertices.
export function gripBounds(object) {
  const out = [];
  object.updateMatrix();
  function add(node,parent) {
    node.updateMatrix();
    const m = parent.clone().multiply(node.matrix);
    const geo = node.geometry;
    if (geo?.attributes.position) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      const b = geo.boundingBox.clone().applyMatrix4(m);
      const p = geo.parameters;
      if (geo.type === 'CylinderGeometry' && Math.abs(m.elements[6]) > .999999 &&
          Math.abs(m.elements[4])+Math.abs(m.elements[5])+Math.abs(m.elements[2])+Math.abs(m.elements[10]) < .00001) {
        const c = b.getCenter(v());
        b.circle = [c.x, c.y, Math.max(p.radiusTop,p.radiusBottom)*m.getMaxScaleOnAxis()];
      }
      out.push(b);
    }
    for (const child of node.children) add(child,m);
  }
  // The object's transform is relative to the hand, independent of the rig's yaw.
  // Test an oblique phone in its unrolled frame. An axis-aligned box in
  // the original frame would also block the empty space beside its rails.
  const roll=object.userData.grasp?.roll;
  if(roll) out.align=new Quaternion().setFromAxisAngle(v(1,0,0),roll);
  add(object,new Matrix4().makeRotationX(roll||0));
  return out;
}

// A swept sphere against an expanded slab. No gaps between sampled joints,
// even with thin sheets. Rounded corners are bounded on the safe side.
export function overlaps(a,b,r,boxes) {
  if(boxes.align){
    a=a.clone().applyQuaternion(boxes.align);
    b=b.clone().applyQuaternion(boxes.align);
  }
  for (const box of boxes) {
    let lo = 0, hi = 1;
    const axes = box.circle ? ['z'] : ['x','y','z'];
    for (const axis of axes) {
      const d = b[axis]-a[axis], low = box.min[axis]-r-a[axis], high = box.max[axis]+r-a[axis];
      if (Math.abs(d)<1e-9) {
        if (low>0 || high<0) { hi=-1; break; }
      } else {
        lo = Math.max(lo,(d>0?low:high)/d);
        hi = Math.min(hi,(d>0?high:low)/d);
        if (lo>hi) break;
      }
    }
    if (lo>hi) continue;
    if (!box.circle) return true;
    const [x,y,radius] = box.circle, dx=b.x-a.x, dy=b.y-a.y;
    const t = Math.max(lo,Math.min(hi,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy || 1)));
    if ((a.x+dx*t-x)**2 + (a.y+dy*t-y)**2 <= (radius+r)**2) return true;
  }
  return false;
}

function finger(hand,name,i,scale) {
  const nodes = [1,2,3,4].map(n=>hand.getObjectByName(hand.name+name+n));
  if (nodes.some(n=>!n)) return null;
  const thumb = name==='Thumb';
  const lengths = nodes.slice(1).map(n=>n.position.length());
  const widths = (thumb?[.016,.0135,.0115]:[.0118,.0108,.0098]).map(r=>r*scale*(i===3?.91:1));
  return {nodes, lengths, widths, thumb, index:i, spread:thumb?.02:(1.35-i)*.042, base:nodes[0].position.clone()};
}

function chain(finger,sign,angles) {
  const p=[finger.base];
  let total=0;
  for(let i=0;i<3;i++){
    total+=angles[i];
    const dir = v(sign*Math.sin(total),Math.cos(total),finger.spread+(finger.hook?.[i]||0)).normalize();
    p.push(p[i].clone().addScaledVector(dir,finger.lengths[i]));
  }
  return p;
}

function intersect(f,p,boxes,margin) {
  return f.widths.some((r,i)=>overlaps(p[i],p[i+1],r+margin,boxes));
}

// The thumb must land on the opposite face of a card. Search around its
// lower edge with the first two joints, then aim the pad at the front face.
// Reject an entire pose if any segment crosses the sheet or its trim.
function oppose(f,sign,boxes,margin) {
  const front = Math.max(...boxes.map(b=>sign>0?b.max.x:-b.min.x));
  const bottom = Math.min(...boxes.map(b=>b.min.y));
  const goal = v(sign*(front+f.widths[2]+margin+.0005),bottom+.028,f.base.z);
  if(boxes.align){
    goal.z=f.base.clone().applyQuaternion(boxes.align).z;
    goal.applyQuaternion(boxes.align.clone().invert());
  }
  let best, score=Infinity;
  for(let i=0;i<=18;i++) for(let j=0;j<=22;j++){
    const a=1.98-i*.077, b=.12-j*.077;
    const first=chain(f,sign,[a,b,0]);
    const angle=Math.atan2((goal.x-first[2].x)*sign,goal.y-first[2].y);
    const c=Math.max(-1.37,Math.min(.18,angle-a-b));
    const angles=[a,b,c], points=chain(f,sign,angles);
    const loss=goal.distanceTo(points[3])+.0009*(a*a+b*b+c*c);
    if (loss<score && points[3].x*sign>front && !intersect(f,points,boxes,margin)) { score=loss; best=angles; }
  }
  return best;
}

// The pinkie hooks under the bottom rail. Solve its lateral spread against
// the physical edge, allowing smaller hands to rest against the back instead.
function cradle(f,sign,boxes,margin) {
  const foot=Math.min(...boxes.map(b=>b.min.z));
  const mid=boxes[0].getCenter(v());
  const goal=v(mid.x,mid.y+.035,foot-f.widths[2]-margin+.002);
  let best,loss=Infinity;
  f.hook=[0,.12,.68];
  for(let i=0;i<24;i++){
    f.spread=-.09-.043*i;
    for(let j=0;j<12;j++){
      const angles=[-.12+.045*j,.53,.58];
      const p=chain(f,sign,angles);
      const d=p[3].clone().applyQuaternion(boxes.align).distanceTo(goal);
      if(d<loss && !intersect(f,p,boxes,margin)){
        loss=d;
        best={spread:f.spread,angles};
      }
    }
  }
  if(best && loss<.031){
    f.spread=best.spread;
    return best.angles;
  }
  f.hook=null;
  f.spread=-.12;
}
function closeFinger(f,sign,boxes,margin,support,flat,phone) {
  const supportPose=phone && f.index===3 && cradle(f,sign,boxes,margin);
  const joint = supportPose || (f.thumb ? [2.06,0,0] : phone?f.index===0?[-.28,.255,.22]:[-.47,.47,.51]:[-.16,0,0]);
  const limits = f.thumb ? [.70,-.88,-1.04] : [1.34,1.53,1.12];
  const hits = () => intersect(f,chain(f,sign,joint),boxes,margin);
  if (hits()) {
    if (f.thumb && support) { joint[0]=-.24; limits[0]=.21; limits[1]=.31; limits[2]=.48; }
    if (hits()) return null;
  }
  // Close from the base outward. When contact blocks one knuckle the next
  // still curls. Bisect the first contact instead of snapping to a preset.
  for (let i=0;!supportPose && i<3;i++) {
    const start=joint[i];
    for (let j=1;j<=20;j++) {
      let last=joint[i];
      joint[i]=start+(limits[i]-start)*j/20;
      if (!hits()) continue;
      let blocked=joint[i];
      for (let k=0;k<9;k++) {
        joint[i]=(last+blocked)/2;
        if (hits()) blocked=joint[i]; else last=joint[i];
      }
      joint[i]=last;
      break;
    }
  }
  if (f.thumb && flat) {
    const pinch=oppose(f,sign,boxes,margin);
    if(pinch) joint.splice(0,3,...pinch);
  }
  const p=chain(f,sign,joint);
  for (let i=0;i<3;i++) {
    const node=f.nodes[i], world=f.nodes[0].parent.getWorldQuaternion(new Quaternion());
    aim(node,f.nodes[i+1],p[i+1].clone().sub(p[i]).normalize().applyQuaternion(world),1);
  }
  return p;
}

// Skin weights can push surface vertices beyond a proxy, especially at the
// base of the thumb. Check the deformed hand before accepting a cached pose.
export function handSurface(hand,meshes) {
  if (!cache.has(hand)) {
    const selected = [];
    for (const mesh of meshes) {
      if (!mesh.isSkinnedMesh) continue;
      const {skinIndex,skinWeight} = mesh.geometry.attributes;
      const bones=mesh.skeleton.bones.map(b=>b.name.startsWith(hand.name));
      if (!bones.some(Boolean)) continue;
      const indices=[];
      for (let i=0;i<skinIndex.count;i++) for (let j=0;j<4;j++) {
        if (bones[skinIndex.getComponent(i,j)] && skinWeight.getComponent(i,j)>.015) { indices.push(i); break; }
      }
      if (indices.length) selected.push({mesh,indices});
    }
    cache.set(hand,selected);
  }
  hand.updateWorldMatrix(true,true);
  const inverse=hand.matrixWorld.clone().invert(), points=[];
  for(const {mesh,indices} of cache.get(hand)) {
    const m=inverse.clone().multiply(mesh.matrixWorld);
    for(const i of indices){
      const p=v().fromBufferAttribute(mesh.geometry.attributes.position,i);
      points.push(mesh.applyBoneTransform(i,p).applyMatrix4(m));
    }
  }
  return points;
}

// The conservative proxy leaves a visible gap on narrow digits. Close the
// last few millimetres using the actual skinned mesh, once per fitted hand.
// Rotate about the rail in the wrist frame. Never rescale a finger.
function seatPads(hand,meshes,fingers,sign,bounds){
  const top=v(0,0,1).applyQuaternion(bounds.align.clone().invert());
  for(const f of fingers){
    const hook=f.index===3 && f.hook;
    const axis=hook?v(1,0,0):top.clone().multiplyScalar(f.thumb?sign:-sign);
    const bone=f.nodes[f.thumb?1:0], base=bone.quaternion.clone();
    const parent=bone.parent.getWorldQuaternion(new Quaternion()).invert();
    axis.applyQuaternion(hand.getWorldQuaternion(new Quaternion())).applyQuaternion(parent);
    const rotate=a=>bone.quaternion.setFromAxisAngle(axis,a).multiply(base);
    const blocked=()=>handSurface(hand,meshes).some(p=>overlaps(p,p,.00065,bounds));
    let lo=0,hi=0;
    for(let step=1;step<=(f.thumb?9:6);step++) {
      hi=step*.037;
      rotate(hi);
      if(blocked())break;
      lo=hi;
    }
    for(let k=0;k<5 && hi>lo;k++){
      const mid=(lo+hi)/2;
      rotate(mid);
      if(blocked())hi=mid;else lo=mid;
    }
    rotate(lo);
    hand.updateWorldMatrix(true,true);
  }
}

export function fitGrip(hand,prop,meshes=[]) {
  const sign=hand.name.startsWith('Left')?1:-1;
  const length=hand.getObjectByName(hand.name+'Index1')?.position.length() || .105;
  const scale=Math.max(.59,Math.min(1.22,length/.104));
  const fingers=digits.map((name,i)=>finger(hand,name,i,scale)).filter(Boolean);
  if (fingers.length!==5) return null;
  // A phone lies across the palm. Its long axis follows the thumb side
  // of the hand. Fingers curl around the far rail while the thumb reaches
  // around the near edge onto the glass.
  const phone=!!prop.userData.grasp?.roll;
  const flat=prop.userData.grasp?.flat ?? true, support=prop.userData.grasp?.support;
  if(phone) {
    // Slim pads allow the tip to curve around the rounded bottom rail.
    // The deformed skin check below remains the final clearance test.
    fingers[3].widths=fingers[3].widths.map(r=>r*.77);
    fingers[4].widths[2]*=.85;
  }
  if (support) {
    // For a broad underside the thumb stays beside the palm.
    const thumb=fingers[4];thumb.spread=1.5;
  }
  prop.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(...(phone ?
    [v(0,sign,0),v(0,0,1),v(sign,0,0)] : support ? [v(0,0,sign),v(sign,0,0),v(0,1,0)] : flat?
    [v(0,0,-sign),v(0,1,0),v(sign,0,0)] : [v(-1,0,0),v(0,0,1),v(0,1,0)])));
  if(phone) prop.quaternion.premultiply(new Quaternion().setFromAxisAngle(v(1,0,0),-prop.userData.grasp.roll));
  prop.position.set(0,0,0);
  const raw=gripBounds(prop);
  if (!raw.length) return null;
  const b=raw.reduce((all,box)=>all.union(box),new Box3());
  const side=flat || support ? sign>0 ? -b.min.x : b.max.x :
    Math.max(.004,...raw.filter(o=>o.min.z<.038 && o.max.z>-.04).map(o=>sign>0?-o.min.x:o.max.x));
  const joints=fingers.flatMap(f=>f.nodes.slice(0,3));
  for(let pass=0;pass<9;pass++){
    const margin=.0008+pass*.0012;
    prop.position.set(sign*(side+.017*scale+margin+pass*.0014),flat?.076*scale-b.min.y:.092*scale,0);
    if(phone)prop.position.set(sign*(side+.016*scale+margin+pass*.001),.119*scale,.032*scale+Math.max(0,Math.min(1-scale,scale-.805))*.081);
    const bounds=gripBounds(prop);
    if(phone) fingers.forEach((f,i)=>{ f.spread=[.22,.025,-.065,-.12,.065][i]; });
    const chains=fingers.map(f=>closeFinger(f,sign,bounds,margin,support,flat,phone));
    if (chains.some(p=>!p)) continue;
    const points=handSurface(hand,meshes);
    if(points.some(p=>overlaps(p,p,.0012,bounds))) continue;
    const thumb=fingers[4].nodes[1];
    const rest=phone && thumb.quaternion.clone();
    if(phone && points.length)seatPads(hand,meshes,fingers,sign,bounds);
    const pose=joints.map(node=>[node,node.quaternion.clone()]);
    const apply=(hover=0)=>{
      for(const [bone,q] of pose)bone.quaternion.copy(q);
      if(rest && hover)thumb.quaternion.slerp(rest,hover);
      hand.updateWorldMatrix(true,true);
    };
    if(phone)for(const [i,f] of fingers.entries()){
      chains[i]=f.nodes.map(n=>hand.worldToLocal(n.getWorldPosition(v())));
    }
    return {apply,bounds,chains,margin};
  }
  // A prop that does not fit is not drawn inside the hand.
  return null;
}
