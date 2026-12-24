// Authoring functions emit portable graph data. The player only needs the
// general skeleton, graph material and motion APIs, never this generator.
import {fitSkeleton} from './anatomy.js';
import {random} from './expression.js';
import {fields} from '../scene/spec.js';

const mul=(x,y)=>['*',x,y], add=(x,y)=>['+',x,y], sine=x=>['sin',x];
const pi=Math.PI;
const cream='#ffedc2',ink='#221b2a',gold='#ffc055';
const ball=(x,y,z,sx,sy,sz,color,more={})=>({type:'sphere',x,y,z,sx,sy,sz,color,...more});
const group=(children,more)=>({type:'group',children,...more});
const ring=(x,y,z,radius,tube,color,more)=>({type:'torus',x,y,z,radius,tube,color,rx:pi/2,...more});
const species=['fox','hare','bear'];
export const characterInfo={species,seed:[0,65535],seconds:[1,10],cadence:[0,2],stride:[0,.86],
  colors:['fur','coat','scarf'],leg:[.4,.55],heading:[-1.45,1.45],wind:[0,2]};

function settings(input) {
  fields(input,Object.keys(characterInfo).filter(k=>k!=='colors').concat(characterInfo.colors),'character');
  const seed=input.seed??7;
  if (!Number.isInteger(seed)) throw new Error('Invalid character seed');
  const kind=input.species??species[Math.floor(random(seed)*3)];
  if (!species.includes(kind)) throw new Error('Unknown character species');
  const index=species.indexOf(kind);
  const options={seed,species:kind,seconds:4,cadence:1.04,stride:.79,wind:1,heading:.86,
    leg:.41+.095*random(seed+76),fur:['#eb692a','#e7c9ab','#a56948'][index],
    coat:['#197975','#424995','#bd4b35'][index],scarf:['#fbb433','#f96155','#77cca7'][index],...input};
  for (const [key,[lo,hi]] of Object.entries(characterInfo)) {
    if (key==='species'||key==='colors') continue;
    const v=options[key];
    if (!Number.isFinite(v)||v<lo||v>hi||(['seed','seconds'].includes(key)&&!Number.isInteger(v))) {
      throw new Error('Invalid character '+key);
    }
  }
  for (const key of characterInfo.colors) {
    if (typeof options[key]!=='string'||!/^#[a-fA-F0-9]{6}$/.test(options[key])) throw new Error('Invalid character color');
  }
  return options;
}

function wardrobe({coat,scarf,fur,seed}) {
  const texture=(type,tile,accent)=>({type,tile,accent,seed});
  return {
    wool:{color:coat,roughness:.84,sheen:.32,bump:.018,texture:texture('weave',[4,2],'#758493')},
    scarf:{color:scarf,roughness:.81,sheen:.4,bump:.012,texture:texture('weave',[5,2],'#ad7a4a')},
    hide:{color:fur,roughness:.87,sheen:.47,bump:.006,texture:texture('fleck',[5,4],'#ceb8a2')},
    boot:{color:'#522f2c',roughness:.62,clearcoat:.11,texture:texture('fleck',[1,1],'#b09784')},
    brass:{color:gold,metalness:.45,roughness:.24,clearcoat:.38},
    enamel:{color:ink,clearcoat:.9,roughness:.23},
  };
}

function face(o) {
  const {fur,species,seed}=o;
  const wide=.485+.065*random(seed+3);
  const muzzle=species==='fox'?.505:.464;
  const parts=[ball(0,.025,0,wide,.445,.45,fur,{material:'hide'})];
  for (const s of [-1,1]) {
    const x=s*.214;
    parts.push(
      ball(s*.225,-.115,.218,.243,.165,.187,cream,{rz:s*.14}),
      ball(s*.086,-.092,muzzle-.13,.152,.115,.152,cream),
      ball(x,.058,.409,.062,mul(.081,'blink'),.042,'#7e4023',{roughness:.27}),
      ball(x,.058,.418,.048,mul(.069,'blink'),.037,ink,{material:'enamel',ry:s*.41}),
      ball(x-.009,add(.058,mul(.026,'blink')),.45,.014,mul(.016,'blink'),.014,'#ffffff',{unlit:true}),
      ball(x,.185,.372,.069,.017,.018,'#643126',{id:s>0?'browL':'browR',rz:-s*.24,ry:s*.5}),
      ball(s*.301,-.053,.382,.062,.028,.014,'#fa9170',{ry:s*.38}),
      ball(x+.016,.046,.447,.006,mul(.007,'blink'),.006,'#ffdfa9',{unlit:true}),
      ball(s*.097,-.094,muzzle+.018,.012,.009,.009,'#a27054'),
      ball(s*.136,-.075,muzzle+.014,.009,.008,.009,'#a27054'),
      ball(s*.141,-.114,muzzle+.013,.008,.008,.008,'#a27054'),
    );
    if (species==='fox') {
      for(let i=0;i<4;i++)parts.push(ball(s*(.378+i*.012),-.178+i*.044,.209-i*.014,
        .118-i*.009,.042,.067,cream,{rz:s*(.42-i*.094),ry:s*.39}));
      parts.push({type:'cone',radius:.115,height:.26,x:s*.433,y:-.019,z:.08,rz:-s*1.28,color:fur,material:'hide'});
    }
  }
  parts.push(ball(0,-.044,muzzle+.025,.076,.054,.05,ink,{material:'enamel'}),
    ball(0,-.163,muzzle-.028,.063,.022,.022,'#532e32',{id:'mouth'}));
  const tufts=2+Math.floor(random(seed+10)*3);
  for (let j=0;j<tufts;j++) parts.push(ball(.08*j-.09,.43,.05,.058,.128-j*.012,.075,fur,{rz:.53}));
  return parts;
}

function ear(o,s) {
  const tint='#fa987d';
  if (o.species==='fox') return [
    {type:'cone',radius:.199,height:.48,color:o.fur,material:'hide',y:.135,sz:.62},
    {type:'cone',radius:.132,height:.344,color:'#753834',y:.137,z:.049,sz:.59},
    {type:'cone',radius:.08,height:.208,color:tint,y:.105,z:.091,sz:.5},
    {type:'cone',radius:.042,height:.1,color:ink,y:.326,sz:.64},
  ];
  const height=o.species==='hare'?.389:.166;
  const y=o.species==='hare'?.262:.052;
  return [ball(0,y,0,.149,height,.103,o.fur,{material:'hide'}),
    ball(0,y,.074,.091,height*.79,.046,tint,{rz:s*.03})];
}

function torso(o) {
  const {coat,scarf}=o;
  const items=[
    ball(0,.29,0,.343,.402,.302,coat,{material:'wool',id:'jacket'}),
    {type:'cylinder',radius:.361,top:.344,height:.32,y:.165,sz:.91,color:coat,material:'wool'},
    ring(0,.027,0,.353,.022,scarf,{sy:.9}),
    ring(0,.627,0,.322,.094,scarf,{material:'scarf',sy:.88}),
    ring(0,.69,0,.322,.061,scarf,{material:'scarf',sy:.89}),
    ball(-.244,.6,.238,.112,.111,.106,scarf,{material:'scarf'}),
    ball(0,.32,-.33,.324,.36,.176,'#884732',{material:'boot'}),
    ball(0,.456,-.413,.331,.165,.124,'#b86f39',{material:'boot'}),
    {type:'cylinder',x:0,y:.608,z:-.395,rz:pi/2,radius:.099,height:.69,color:'#709ca1',material:'wool'},
    {type:'box',x:0,y:.244,z:.313,w:.021,h:.405,d:.027,color:'#182d39'},
  ];
  for (const s of [-1,1]) items.push(
    ball(.248*s,.414,.184,.037,.238,.038,'#744632',{rz:-s*.14,material:'boot'}),
    ring(s*.239,.608,-.395,.102,.016,'#522f2c',{ry:pi/2,rx:0}),
    ball(s*.25,.354,.223,.038,.041,.022,gold,{material:'brass'}));
  for (const y of [.134,.275,.42]) items.push(ball(0,y,.327,.033,.033,.019,gold,{material:'brass'}));
  return items;
}

// Independent character assemblies can be embedded in other worlds. These
// output names are deliberately fixed so patches and motion tracks are portable.
export function buildCharacter(input={},humanBase=false) {
  const o=settings(input);
  const {leg:L,seed,species,coat,scarf,fur}=o;
  const bones=[],skins=[];
  function bone(name,parent,offset,rotation,children=[],shift) {
    bones.push({name,...(parent?{parent}:{}),offset,rotation,...(shift?{shift}:{}),...(children.length?{children}:{})});
  }
  bone('hips',null,[0,0,0],[0,0,0],[],[0,add(.126,'stepHeight'),0]);
  bone('spine','hips',[0,0,0],[.065,mul(.105,'stepSwing'),mul(.022,'stepSwing')],torso(o));
  bone('head','spine',[0,1.081,.034],[add(-.08,mul(.032,'lag')),mul(-.36,'heading'),mul(.042,sine(mul(3,'t')))],face(o));
  for (const [side,s] of [['L',1],['R',-1]]) {
    bone('ear'+side,'head',[s*.305,.318,-.03],[mul(.1,'lag'),0,add(-s*(species==='hare'?.23:.38),mul(.054,'flutter'))],ear(o,s));
    bone('thigh'+side,'hips',[s*.167,0,0],['stepHip'+side,0,0]);
    bone('knee'+side,'thigh'+side,[0,-L,0],['stepKnee'+side,0,0]);
    bone('ankle'+side,'knee'+side,[0,-L,0],['stepAnkle'+side,0,0],[
      ball(0,-.006,.051,.151,.107,.225,'#64352b',{material:'boot'}),
      ball(0,-.08,.051,.154,.046,.228,'#231e2b'),
      ring(0,.09,0,.119,.029,'#82482d',{material:'boot'}),
      ball(s*.119,.055,.046,.022,.038,.043,gold,{material:'brass'}),
    ]);
    skins.push({chain:['thigh'+side,'knee'+side,'ankle'+side],radii:[.144,.113,.112],color:'#344363',material:'wool'});
    bone('shoulder'+side,'spine',[s*.345,.504,0],[mul(s*.51,'stepSwing'),0,s*.203],[
      ball(0,0,0,.133,.138,.137,coat,{material:'wool'}),
    ]);
    bone('elbow'+side,'shoulder'+side,[0,-.293,0],[add(-.23,mul(s*.14,'stepSwing')),0,-s*.093]);
    bone('hand'+side,'elbow'+side,[0,-.254,0],[0,0,0],[
      ring(0,.02,0,.104,.029,scarf,{material:'scarf'}),
      ball(0,-.084,0,.115,.139,.118,'#60312a',{material:'boot'}),
      ball(-s*.055,-.055,.085,.058,.073,.064,'#693731',{material:'boot'}),
    ]);
    skins.push({chain:['shoulder'+side,'elbow'+side,'hand'+side],radii:[.131,.108,.103],material:'wool'});
  }
  bone('knot','spine',[-.25,.623,-.23],[add(-.17,mul(.21,'flutter')),0,0]);
  bone('ribbon','knot',[0,0,-.44],[mul(.24,'lag'),mul(.09,'flutter'),0]);
  bone('fringe','ribbon',[0,-.079,-.38],[0,0,0]);
  skins.push({chain:['knot','ribbon','fringe'],radii:[.069,.105,.088],flat:.41,material:'scarf'});
  if (species==='fox') {
    bone('tail','hips',[0,.093,-.2],[mul(.19,'lag'),mul(.34,'stepSwing'),0]);
    bone('tailMid','tail',[0,-.171,-.42],[mul(.21,'flutter'),0,0]);
    bone('tailEnd','tailMid',[0,.11,-.394],[0,0,0]);
    bone('tuft','tailEnd',[0,.173,-.256],[0,0,0]);
    skins.push({chain:['tail','tailMid','tailEnd'],radii:[.092,.209,.167],material:'hide'},
      {chain:['tailEnd','tuft'],radii:[.168,.012],color:cream});
  } else bones[0].children=[ball(0,.01,-.301,.144,.15,.151,species==='hare'?cream:fur)];
  const actor={rig:{type:'rig',id:'traveler',bones,skins,ry:'heading'},materials:wardrobe(o),
    motion:[
      {type:'walk',name:'step',length:L,stride:'stride',cadence:'cadence',lift:.18},
      {type:'spring',name:'lag',initial:0,velocity:0,stiffness:110,damping:9,target:sine(mul(mul('cadence',2*pi),'t'))},
      {type:'pendulum',name:'flutter',length:.29,gravity:9.81,damping:2.1,initial:.13,velocity:0,
        force:mul('wind',add(8,mul(8,sine(mul(5.4,'t')))))},
    ],bindings:[['blink',['clamp',mul(25,['abs',sine(add(mul('t',1.87),.22+random(seed)*.3))]),.07,1]]],
    controls:{cadence:[0,2,.01],stride:[0,.86,.01],heading:[-1.45,1.45,.01],wind:[0,2,.05]},
    params:{seconds:o.seconds,cadence:o.cadence,stride:o.stride,heading:o.heading,wind:o.wind}};
  return humanBase?actor:fitSkeleton(actor,species);
}
