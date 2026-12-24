// The solver runs only at author time. Renderers read absolute frame poses.
import * as C from 'cannon-es';
import {fields} from '../scene/spec.js';
export const dynamicsGuide={
  kind:'simulation',reuse:'promote simulation with select {}, import as alias and use from instead of options',options:'seconds 1..20, gravity [0,-9.81,0], bodies 1..18, joints 0..8, impulses 0..32. Global t, holds final pose.',
  body:'id, at XYZ, radius OR size XYZ, mass (0 static), turn XYZ radians, kinematic boolean, velocity XYZ, friction, bounce, damping, color, material, stripe boolean',
  joint:'kind hinge|lock|spring, a,b body ids, local pa,pb, local axis (hinge), length, stiffness, damping (spring)',
  impulse:'id, time seconds, force XYZ impulse, offset XYZ relative to center in world axes'
};
function num(x,min,max){
  if(!Number.isFinite(x)||x<min||x>max)throw Error('Physics value outside range');
  return x;
}
function vec(v=[0,0,0],cap=40){
  if(!Array.isArray(v)||v.length!==3)throw Error('Physics expects XYZ');
  return new C.Vec3(...v.map(x=>num(x,-cap,cap)));
}
export function bake(o){
  fields(o,['seconds','gravity','bodies','joints','impulses'],'simulation');
  const {bodies,joints=[],impulses=[],seconds=5}=o;
  if(!Number.isInteger(seconds)||seconds<1||seconds>20||!Array.isArray(bodies)||!bodies.length||bodies.length>18||
     !Array.isArray(joints)||joints.length>8||!Array.isArray(impulses)||impulses.length>32)throw Error('Simulation budget');
  const world=new C.World({gravity:vec(o.gravity??[0,-9.81,0],25),allowSleep:true});
  world.solver.iterations=12;
  const index=new Map(),springs=[],nodes=[];
  const find=id=>{if(!index.has(id))throw Error('Unknown physical body');return index.get(id).body};
  for(const b of bodies){
    fields(b,['id','size','radius','mass','at','turn','velocity','kinematic','friction','bounce','damping','color','material','stripe'],'body');
    if(typeof b.id!=='string'||!/^[A-Za-z][a-zA-Z0-9]{0,20}$/.test(b.id)||index.has(b.id)||
      (b.radius===undefined)===(b.size===undefined)||[b.kinematic,b.stripe].some(v=>v!==undefined&&typeof v!=='boolean'))throw Error('Body needs unique id and one shape');
    const mass=num(b.mass??0,0,50);
    if(mass&&mass<.05||mass&&b.kinematic||!mass&&!b.kinematic&&b.velocity)throw Error('Incompatible body mode');
    let shape,mesh;
    if(b.size!==undefined){
      const size=vec(b.size,32);if(Math.min(...size.toArray())<.08)throw Error('Collider too small');
      shape=new C.Box(size.scale(.5));mesh={type:'box',w:size.x,h:size.y,d:size.z};
    }else{
      const radius=num(b.radius,.06,4);shape=new C.Sphere(radius);mesh={type:'sphere',radius};
    }
    if(b.color!==undefined)mesh.color=b.color;
    if(b.material!==undefined)mesh.material=b.material;
    const damping=num(b.damping??.035,0,.95);
    const body=new C.Body({mass,shape,position:vec(b.at),velocity:vec(b.velocity,12),
      type:b.kinematic?C.Body.KINEMATIC:mass?C.Body.DYNAMIC:C.Body.STATIC,
      material:new C.Material({friction:num(b.friction??.65,0,1),restitution:num(b.bounce??.55,0,1)}),
      linearDamping:damping,angularDamping:damping});
    body.quaternion.setFromEuler(...vec(b.turn,7).toArray());
    world.addBody(body);
    const children=[mesh],node={type:'group',children};
    if(b.stripe&&mesh.radius)children.push({type:'torus',radius:mesh.radius*.989,tube:mesh.radius*.028,ry:1.17,color:'#fff4c7'});
    if(mass||b.kinematic)node.bake=[];
    else Object.assign(node,{x:body.position.x,y:body.position.y,z:body.position.z,rx:b.turn?.[0]??0,ry:b.turn?.[1]??0,rz:b.turn?.[2]??0});
    index.set(b.id,{body,node});nodes.push(node);
  }
  for(const j of joints){
    fields(j,['kind','a','b','pa','pb','axis','length','stiffness','damping'],'constraint');
    const a=find(j.a),b=find(j.b);
    if(a===b||!a.mass&&!b.mass)throw Error('Expected two connected bodies including a dynamic one');
    const pa=vec(j.pa,8),pb=vec(j.pb,8);
    if(j.kind==='hinge'){
      const axis=vec(j.axis??[0,0,1],1);
      if(axis.normalize()<.001)throw Error('Missing hinge axis');
      world.addConstraint(new C.HingeConstraint(a,b,{pivotA:pa,pivotB:pb,axisA:axis,axisB:axis,collideConnected:false}));
    }else if(j.kind==='lock')world.addConstraint(new C.LockConstraint(a,b,{collideConnected:false}));
    else if(j.kind==='spring')springs.push(new C.Spring(a,b,{localAnchorA:pa,localAnchorB:pb,
      restLength:num(j.length??1,.1,10),stiffness:num(j.stiffness??30,1,100),damping:num(j.damping??2,0,8)}));
    else throw Error('Unsupported joint');
  }
  const events=impulses.map(e=>{
    fields(e,['id','time','force','offset'],'impulse');
    const body=find(e.id);
    if(!body.mass||!e.force)throw Error('Impulse requires dynamic body');
    return {body,frame:Math.round(num(e.time,0,seconds)*120),impulse:vec(e.force,24),offset:vec(e.offset,3)};
  });
  let keys=0;
  for(let tick=0;tick<=seconds*120;tick++){
    if(tick%4===0)for(const {node,body} of index.values()){
      if(!node.bake)continue;
      const p=[...body.position.toArray(),...body.quaternion.toArray()].map(v=>Math.round(num(v,-200,200)*10000));
      const last=node.bake.at(-1);
      if(last&&p.every((v,i)=>v===last[i+1]))continue;
      if(++keys>2600)throw Error('Physics bake too large. Shorten or split this simulation.');
      node.bake.push([tick/4,...p]);
    }
    if(tick===seconds*120)break;
    for(const e of events)if(tick===e.frame)e.body.applyImpulse(e.impulse,e.offset);
    for(const s of springs)s.applyForce();
    world.step(1/120);
  }
  return nodes;
}
