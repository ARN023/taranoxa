import {Box3,Ray,Sphere,Euler,Matrix4,OrthographicCamera,PerspectiveCamera,Quaternion,Vector3} from 'three';
import {sampleGraph} from './sample.js';
import {video} from '../scene/spec.js';

const {width:W,height:H}=video;
function view(c) {
  const a=W/H,h=c.span/2;
  const cam=c.type==='orthographic'?new OrthographicCamera(-h*a,h*a,h,-h,.01,10000):
    new PerspectiveCamera(c.fov,a,.01,10000);
  cam.position.set(c.x,c.y,c.z);
  cam.lookAt(c.tx,c.ty,c.tz);
  cam.updateMatrixWorld();
  return cam;
}
function matrix(node,parent) {
  const {x,y,z,rx,ry,rz,sx,sy,sz}=node;
  return new Matrix4().multiplyMatrices(parent,new Matrix4().compose(new Vector3(x,y,z),
    new Quaternion().setFromEuler(new Euler(rx,ry,rz)),new Vector3(sx,sy,sz)));
}
// The published skeleton is a hierarchy of local XYZ rotations. Project a
// face joint rather than the floor pivot when an actor is watched.
export function jointPosition(rig,m,name) {
  const chain=new Map();
  for (const b of rig.bones) {
    const local=new Matrix4().makeRotationFromEuler(new Euler(...b.rotation));
    local.setPosition(...b.offset.map((v,i)=>v+b.shift[i]));
    const world=new Matrix4().multiplyMatrices(chain.get(b.parent)??m,local);
    if (b.name===name) return new Vector3().setFromMatrixPosition(world);
    chain.set(b.name,world);
  }
}
function intersect(camera,point,block) {
  const {n,m}=block;
  const start=camera.isOrthographicCamera?point.clone().project(camera):camera.position.clone();
  if (camera.isOrthographicCamera) {start.z=-1;start.unproject(camera);}
  const distance=start.distanceTo(point);
  if (distance<.01||Math.abs(m.determinant())<1e-9) return false;
  const ray=new Ray(start,point.clone().sub(start).normalize()).applyMatrix4(m.clone().invert());
  const hit=new Vector3();
  const found=n.type==='box'?ray.intersectBox(new Box3().setFromCenterAndSize(new Vector3(),new Vector3(n.w,n.h,n.d)),hit):
    ray.intersectSphere(new Sphere(new Vector3(),n.radius),hit);
  return found&&hit.applyMatrix4(m).distanceTo(start)<distance-.035;
}
function contrast(a,b) {
  const luminance=c=>[1,3,5].reduce((sum,k,i)=>{
    const x=parseInt(c.slice(k,k+2),16)/255;
    return sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  },.05);
  const x=luminance(a),y=luminance(b);
  return Math.max(x/y,y/x);
}
const centered=(x,y,w,h)=>({x,y,w,h});
function intersects(a,b) {
  return Math.abs(a.x-b.x)<(a.w+b.w)/2 && Math.abs(a.y-b.y)<(a.h+b.h)/2;
}

// Conservative screen-space hints. Never reject a scene on an artistic cue.
// Screen bounds approximate glyph metrics, geometry and animated skin extents.
export function diagnose(scene,watch=[],range=[0,scene.params.seconds*video.fps]) {
  if (!scene.graph) throw new Error('Diagnostics require graph/1');
  if (!Array.isArray(watch)||watch.length>12||!watch.every(k=>typeof k==='string'&&k.length<=40)) throw new Error('Invalid watch list');
  const flags=new Map(),seen=new Set(),last=new Map(),centers={};
  const frames=[...new Set(Array.from({length:33},(_,j)=>Math.round(range[0]+j*(range[1]-range[0]-1)/32)))];
  const watched=new Set(watch);
  let maxObjects=0;
  for (const frame of frames) {
    const labels=[],subjects=[];
    let objects=0;
    let backing=scene.graph.background;
    function warn(code,id,patch) {
      const key=code+'|'+id;
      if (!flags.has(key)&&flags.size<24) flags.set(key,{code,id,frame,samples:0,...(patch?{patch}:{})});
      if (flags.has(key)) flags.get(key).samples++;
    }
    for (const l of sampleGraph(scene,frame)) {
      const camera=l.camera?view(l.camera):null;
      if (camera) backing=null;
      const blockers=[],targets=[],counts=new Map();
      let power=0,lit=0;
      function walk(nodes,parent,alpha,owner) {
        for (const n of nodes) {
          const id=n.id??owner, opacity=n.opacity*alpha;
          if (n.id) seen.add(n.id);
          if (opacity<.02) {if (watched.has(n.id)) warn('hidden',id);continue;}
          if (['ambient','directional','point'].includes(n.type)) {power+=n.intensity*opacity;continue;}
          const m=matrix(n,parent);
          let point=new Vector3().setFromMatrixPosition(m);
          if (camera&&watched.size&&opacity>.68&&['sphere','box','icosahedron'].includes(n.type)) blockers.push({n,m,id});
          if (camera&&['cone','box','sphere','icosahedron'].includes(n.type)) {
            const key=[n.type,n.color,n.sx,n.sy,n.sz,n.radius,n.w,n.h,n.d].join('|');
            counts.set(key,(counts.get(key)??0)+1);
          }
          if (n.type==='particles'&&n.count*n.radius**2*opacity>40000) warn('effect-density',id);
          const scale=new Vector3().setFromMatrixScale(m);
          if (watched.has(n.id)) {
            const rig=n.type==='rig'?n:n.children?.find(c=>c.type==='rig');
            if (rig) point=jointPosition(rig,n===rig?m:matrix(rig,m),'head')??point;
            if (camera) targets.push({id,point});
            const p=camera?point.clone().project(camera):point;
            const x=camera?(p.x+1)*W/2:p.x,y=camera?(1-p.y)*H/2:p.y;
            const outside=camera&&(p.z< -1||p.z>1)||x<0||x>W||y<0||y>H;
            if (outside) warn('anchor-outside',id);
            else if (Math.min(x,W-x,y,H-y)<22) warn('edge-risk',id);
            if (last.has(id)&&Math.hypot(x-last.get(id).x,y-last.get(id).y)>W*.44) warn('large-screen-step',id);
            last.set(id,{x,y});
            centers[id]=[Math.round(x),Math.round(y)];
            subjects.push({...centered(x,y,52,52),id});
          }
          if (n.type==='group') {walk(n.children,m,opacity,id);continue;}
          objects+=n.type==='particles'?n.count:1;
          if (camera&&!n.unlit&&n.type!=='line3') lit++;
          if (!camera&&n.type!=='text') {
            // Only a known, uniform base can support a contrast estimate.
            backing=n.type==='rect'&&!n.gradient&&n.color!=='none'&&opacity===1&&m.equals(new Matrix4())&&n.w>=W&&n.h>=H?n.color:null;
          }
          if (n.type==='text') {
            if (backing&&n.color!=='none'&&contrast(backing,n.color)<3) {
              const color=contrast(backing,'#ffffff')>contrast(backing,'#000000')?'#ffffff':'#000000';
              warn('low-text-contrast',id,n.id?{nodes:{[n.id]:{color}}}:undefined);
            }
            const size=(n.size??24)*scale.y,w=n.text.length*(n.size??24)*.57*scale.x;
            const x=point.x-(n.align==='center'?w/2:n.align==='right'?w:0);
            const y=point.y-size;
            const box={...centered(x+w/2,y+size/2,w,size),id};
            if (size<16) warn('small-type',id,n.id?{nodes:{[n.id]:{size:Math.ceil(19/scale.y)}}}:undefined);
            if (x<14||x+w>W-14||y<10||point.y>H-10) {
              const dx=Math.max(14-x,Math.min(0,W-14-x-w));
              const dy=Math.max(10-y,Math.min(0,H-10-point.y));
              const patch=n.id&&w<=W-28&&parent.equals(new Matrix4())?
                {nodes:{[n.id]:{x:Math.round(n.x+dx),y:Math.round(n.y+dy)}}}:undefined;
              warn('label-bounds',id,patch);
            }
            if (labels.some(b=>intersects(b,box))) warn('label-overlap',id);
            labels.push(box);
          }
        }
      }
      walk(l.nodes,new Matrix4(),1,'layer');
      const world=scene.graph.direction?.world;
      if(camera&&world){
        if(!world.wind&&world.weather==='clear'&&world.biome!=='dunes')warn('still-vegetation','world');
        if(world.biome==='river'&&world.clearance)warn('clearance-does-not-flatten-water','world');
        if(!scene.graph.direction.finish)warn('draft-grounding','world');
        if(Math.abs(camera.position.x)>32||Math.abs(camera.position.z)>32)warn('landscape-boundary','world');
      }
      if (camera&&lit&&power<.3) warn('low-light','world');
      if ([...counts.values()].some(v=>v>=48)) warn('repeated-solids','world');
      for (const target of targets) {
        if (target.point.distanceTo(camera.position)<.38) warn('camera-clearance',target.id);
        const obstacle=blockers.find(b=>b.id!==target.id&&intersect(camera,target.point,b));
        if (!obstacle) continue;
        const replacement=obstacle.n.id?{nodes:{[obstacle.n.id]:{opacity:.3}}}:undefined;
        warn('possible-occlusion',target.id+'+'+obstacle.id,replacement);
      }
    }
    for (let i=0;i<subjects.length;i++) for (const b of subjects.slice(i+1)) {
      if (intersects(subjects[i],b)) warn('anchor-overlap',subjects[i].id+'+'+b.id);
    }
    for (const box of labels) if(subjects.some(s=>s.id!==box.id&&intersects(s,box))) warn('label-on-subject',box.id);
    if (subjects.length>1&&Math.abs(subjects.reduce((n,p)=>n+p.x,0)/subjects.length-W/2)>W*.36) warn('off-balance','frame');
    if (labels.length>18||objects>700) warn('dense-frame','frame');
    if (!objects) warn('no-visible-nodes','frame');
    maxObjects=Math.max(maxObjects,objects);
  }
  for (const name of watch) if(!seen.has(name)) flags.set('missing-'+name,{code:'missing',id:name});
  return {technical:'sampled',frames,maxObjects,centers,hints:[...flags.values()],aestheticReview:'unassessed'};
}
