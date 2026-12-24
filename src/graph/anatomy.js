// Rest proportions and secondary motion for the four procedural cast members.
// Socket names remain stable for portable clips and the performance planner.
export const anatomy={
  human:{upper:1.044,lift:.112,weight:.048,arm:.34,clavicle:.101,neck:.165,foot:.91},
  fox:  {upper:.934,lift:.128,weight:.051,arm:.42,clavicle:.104,neck:.138,foot:.95},
  hare: {upper:.885,lift:.153,weight:.039,arm:.36,clavicle:.085,neck:.154,foot:1.12},
  bear: {upper:1.12,lift:.091,weight:.074,arm:.25,clavicle:.13,neck:.114,foot:1.08}
};
const mul=(a,b)=>['*',a,b],plus=(a,b)=>['+',a,b];
const empty=()=>[0,0,0];
export function fitSkeleton(actor,model,gesture='rest'){
  const p=anatomy[model],{rig,motion}=actor;
  const walk=motion.find(m=>m.type==='walk');
  const human=model==='human',swing='stepSwing';
  const transfer=mul(p.weight/p.lift,['-','stepLiftR','stepLiftL']);
  const breath=['sin',mul(model==='bear'?2.01:2.72,'t')];
  walk.proportions=p.upper;
  walk.lift=p.lift*walk.length/.46;
  const list=rig.bones;
  const find=name=>list.find(b=>b.name===name);
  function split(name,parentName,offset,rotation){
    const b=find(name);
    list.splice(list.indexOf(b),0,{name:parentName,parent:b.parent,offset,rotation});
    b.parent=parentName;
    b.offset=b.offset.map((x,i)=>x-offset[i]);
    return b;
  }
  const trunk=split('spine','lumbar',[0,.035,0],[mul(.012,breath),mul(-.069,swing),mul(-.52,transfer)]);
  find('lumbar').shift=[transfer,mul(.006,breath),0];
  trunk.rotation[1]=mul(.164,swing);
  const head=find('head'),neck=head.offset[1]-p.neck;
  split('head','neck',[0,neck,.013],[mul(-.01,breath),mul(-.063,swing),mul(.39,transfer)]);
  // Delayed weight transfer above the planted leg, with a stable hip origin.
  const sway=mul(.024,mul(swing,breath));
  find('neck').rotation[2]=plus(find('neck').rotation[2],sway);
  if(human)find('neck').rotation[0]=plus(find('neck').rotation[0],mul(-.042,'brow'));
  for(const [side,sign] of [['L',1],['R',-1]]){
    const thigh=find('thigh'+side),knee=find('knee'+side),ankle=find('ankle'+side);
    const leg=rig.skins.find(s=>s.chain[0]===thigh.name);
    thigh.offset[0]=sign*(model==='bear'&&!human?.181:human?.146:.157);
    knee.offset[1]=-walk.length*p.upper;
    ankle.offset[1]=-walk.length*(2-p.upper);
    const lift=['clamp',mul(1/walk.lift,'stepLift'+side),0,1];
    // Pitch while clear of the floor, zero on the entire contact interval.
    const toe=mul(.23,mul(lift,mul(-3.6,'stepFoot'+side)));
    ankle.rotation[0]=plus(ankle.rotation[0],toe);
    const sole=ankle.children;
    for(const n of sole){if(n.sz)n.sz*=p.foot}
    const tip=.169*p.foot;
    list.push({name:'toe'+side,parent:ankle.name,offset:[0,-.056,tip],rotation:[mul(-.55,toe),0,0],
      children:[{type:'sphere',sx:human?.112:.136,sy:.056,sz:.114*p.foot,material:'boot'}]});
    const sh=find('shoulder'+side);
    const active=human&&gesture!=='rest'&&(sign===1||gesture==='explain');
    const clavicle=split(sh.name,'clavicle'+side,[sign*(Math.abs(sh.offset[0])-p.clavicle),sh.offset[1]-.045,0],
      [mul(sign*.055,swing),0,plus(mul(sign*.022,breath),active?mul(sign*.135,'pose'):0)]);
    if(!active){
      clavicle.rotation[0]=plus(.105,mul(sign*p.arm,swing));
      find('elbow'+side).rotation[0]=plus(-.305,mul(sign*.12,swing));
    }
    const hand=find('hand'+side);
    const forearm=hand.offset.map(x=>x*.61);
    const arm=rig.skins.find(s=>s.chain[0]==='shoulder'+side);
    const delay=active?{keys:[[0,0],[.18,-.18],[.39,1],[.67,.96],[.86,.83],[1,0]],ease:'smooth'}:swing;
    split(hand.name,'forearm'+side,forearm,[mul(.075,delay),mul(sign*.18,delay),0]);
    arm.chain.splice(2,0,'forearm'+side);
    arm.radii.splice(2,0,arm.radii[1]*.94);
    hand.rotation=[mul(-sign*.09,swing),mul(sign*.14,breath),active?mul(sign*.14,delay):0];
    if(human){
      const fingers=hand.children.splice(3,4);
      for(const [i,part] of fingers.entries()){
        const offset=[part.x,-.105,part.z];
        part.x=0;part.y+=.105;part.z=0;
        list.push({name:'digit'+side+i,parent:hand.name,offset,children:[part],
          rotation:[active&&gesture==='wave'?mul(-.09,breath):active&&gesture==='point'&&i===0?0:-.23-i*.084,0,0]});
      }
    }
    // Additional segments shape the calf without moving the ankle socket.
    const calf=ankle.offset.map(x=>x*.39);
    split(ankle.name,'calf'+side,calf,empty());
    leg.chain.splice(2,0,'calf'+side);
    leg.radii.splice(2,0,leg.radii[1]*1.074);
  }
  return actor;
}
