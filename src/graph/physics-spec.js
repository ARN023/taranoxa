// A stored recipe is inert. Only the authoring compiler may run the solver.
// This check is shared with the lightweight player and ScenePack readers.
export function physicsSpec(input,materials={}){
  const requireOk=value=>{if(!value)throw Error('Invalid physical recipe')};
  const keys=(o,allowed)=>requireOk(o&&Object.getPrototypeOf(o)===Object.prototype&&
    Object.keys(o).every(k=>allowed.split(' ').includes(k)));
  const number=(n,min,max)=>requireOk(Number.isFinite(n)&&n>=min&&n<=max);
  const vector=(v,max,min=-max)=>{
    if(v===undefined)return;
    requireOk(Array.isArray(v)&&v.length===3);
    for(const n of v)number(n,min,max);
  };
  keys(input,'gravity seconds bodies joints impulses');
  const {seconds=5,bodies,joints=[],impulses=[]}=input;
  requireOk(Number.isInteger(seconds)&&seconds>=1&&seconds<=20&&Array.isArray(bodies)&&bodies.length>=1&&bodies.length<=18
    &&Array.isArray(joints)&&joints.length<=8&&Array.isArray(impulses)&&impulses.length<=32);
  vector(input.gravity,25);
  const ids=new Map();
  for(const b of bodies){
    keys(b,'id size radius mass at turn velocity kinematic friction bounce damping color material stripe');
    requireOk(!Object.hasOwn(Object.prototype,b.id)&&b.id!=='prototype'&&typeof b.id==='string'&&/^[A-Za-z][A-Za-z0-9]{0,19}$/.test(b.id)&&!ids.has(b.id));
    requireOk((b.radius===undefined)!==(b.size===undefined));
    if(b.size===undefined)number(b.radius,.06,4);else vector(b.size,32,.08);
    for(const k of ['kinematic','stripe'])requireOk(b[k]===undefined||typeof b[k]==='boolean');
    if(b.color!==undefined)requireOk(typeof b.color==='string'&&/^#[0-9a-f]{6}$/i.test(b.color));
    if(b.material!==undefined)requireOk(typeof b.material==='string'&&Object.hasOwn(materials,b.material));
    vector(b.at,40);vector(b.turn,7);vector(b.velocity,12);
    for(const k of ['bounce','friction','damping'])if(b[k]!==undefined)number(b[k],0,k==='damping'?.95:1);
    if(b.mass!==undefined&&b.mass!==0)number(b.mass,.05,50);
    requireOk(!(b.mass&&b.kinematic)&&(!b.velocity||b.mass||b.kinematic));
    ids.set(b.id,b.mass??0);
  }
  for(const j of joints){
    keys(j,'kind a b pa pb axis length stiffness damping');
    requireOk(['hinge','lock','spring'].includes(j.kind)&&ids.has(j.a)&&ids.has(j.b)&&j.a!==j.b&&(ids.get(j.a)||ids.get(j.b)));
    vector(j.pa,8);vector(j.pb,8);vector(j.axis,1);
    if(j.axis)requireOk(Math.hypot(...j.axis)>.001);
    if(j.length!==undefined)number(j.length,.1,10);
    if(j.stiffness!==undefined)number(j.stiffness,1,100);
    if(j.damping!==undefined)number(j.damping,0,8);
  }
  for(const e of impulses){
    keys(e,'id time force offset');
    requireOk(ids.get(e.id)&&e.force!==undefined);number(e.time,0,seconds);
    requireOk(Math.round(e.time*120)<seconds*120);
    vector(e.force,24);vector(e.offset,3);
  }
  return input;
}
