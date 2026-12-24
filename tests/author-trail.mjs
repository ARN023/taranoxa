import {readFileSync,writeFileSync} from 'node:fs';
import {buildCharacter} from '../src/graph/character.js';
import {characterScene} from '../src/graph/studio.js';
import {sha256} from '../src/scene/assets.js';
import {random} from '../src/graph/expression.js';
import {validateScene} from '../src/scene/spec.js';

const root=new URL('../examples/graph/',import.meta.url);
const load=name=>readFileSync(new URL(name,root));
const options=JSON.parse(load('fox.request.json')).character;
const defaults=characterScene(options).graph.layers[1].nodes;
const {params,rig,materials,controls,motion,bindings}=buildCharacter({...options,seconds:5,heading:1.08});
const plus=(a,b)=>['+',a,b],mul=(a,b)=>['*',a,b];
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const ball=(x,y,z,sx,sy,sz,color,more={})=>({type:'sphere',x,y,z,sx,sy,sz,color,...more});
const group=(children,more)=>({type:'group',children,...more});
const disk=(x,y,radius,color,more)=>({type:'circle',x,y,radius,color,...more});
const post=(x,y,z,radius,height,color)=>({type:'cylinder',x,y,z,radius,height,color,material:'timber'});
const gradient=(a,b,...colors)=>({line:[0,a,0,b],stops:colors.map((c,i)=>[i/(colors.length-1),c])});
const mountain=(base,hue,end,seed,rate)=>({type:'path',color:hue,closed:true,x:mul(rate,'advance'),
  gradient:gradient(base-120,base+180,hue,end),points:[[-230,720],...seq(70,i=>{
    const y=base+Math.sin(i*.52+seed)*53+Math.cos(i*.18+seed)*45+random(i+seed)*19;
    return [i*26-230,y];
  }),[1564,720]]});
const sky={space:'2d',nodes:[
  {type:'rect',w:1280,h:720,gradient:gradient(0,550,'#518db1','#ffca92','#ffddae','#5f9892')},
  disk(893,208,314,'#ffdea3',{glow:true,opacity:.84}),disk(893,208,80,'#fff1bf'),
  ...seq(10,i=>({type:'path',x:plus(1320*random(i+96),mul(10,'t')),y:90+random(i+89)*180,
    color:'#ffe8b9',opacity:.44,points:[[-168,0],[-112,-3,-115,-12,-53,-11],[-42,-21,-17,-32,31,-18],[83,-20,71,-8,138,-4]]})),
  mountain(236,'#99869d','#f7b784',112,-9),mountain(324,'#566d83','#fac59a',438,-18),
  mountain(406,'#264a60','#7d9a86',89,-34),
  {type:'rect',y:460,w:1280,h:260,gradient:gradient(0,260,'#75b2ad','#194962')},
  {type:'rect',repeat:85,x:mul(1280,'rand'),y:plus(463,mul(3,'i')),w:mul(104,'rand'),h:2,color:'#ffe3ad',opacity:.37},
]};
bindings.push(['advance',['-', 'stepDistance',2.1]]);
const pine=group([
  post(0,.51,0,.058,1.02,'#704932'),
  ...seq(4,i=>({type:'cone',radius:.58-.1*i,height:1.02-.068*i,y:.89+.34*i,color:['#174449','#235555','#35635b','#418074'][i]})),
],{});
const treeLine=seq(19,i=>{
  const x=-8+i*.91,scale=.31+random(142+i)*.65;
  return {type:'use',component:'pine',x,y:-1.71,z:-6.51-random(551+i)*1.2,sx:scale,sy:scale,sz:scale};
});
materials.timber={color:'#c28956',roughness:.83,bump:.009,texture:{type:'timber',accent:'#9b6553',tile:[2,1],seed:4}};
materials.badge={roughness:.94,sheen:.12,texture:{type:'png',asset:sha256(load('ridge.png'))}};
const deck=group([
  {type:'box',x:0,y:-.09,z:plus(-13,mul(.47,'i')),w:2.45,h:.18,d:.462,
    material:'timber',repeat:56},
  ...[-1,1].map(s=>ball(s*.934,0,plus(-13,mul(.47,'i')),.029,.008,.029,'#4a3735',{repeat:56})),
  group([post(0,.205,0,.076,.71,'#7d4930'),post(0,.515,0,.088,.057,'#dfa565')],
    {x:1.136,z:plus(-10,mul(1.88,'i')),repeat:12}),
  {type:'box',x:1.146,y:.39,w:.09,h:.095,d:24,color:'#955b36',material:'timber'},
],{ry:'heading'});
const flag=group([
  post(0,1.36,0,.037,2.72,'#99582f'),ball(0,2.725,0,.07,.07,.07,'#ffbe64',{material:'brass'}),
  {type:'model',asset:sha256(load('pennant.glb')),material:'badge',y:2.34,
    clipTime:mul('wind','t'),sx:1.18,sy:1.18},
],{x:.35,z:-.85});
const traveler=group([
  ball(0,.004,0,.54,.007,.84,'#321728',{opacity:.24,unlit:true,ry:'heading'}),
  defaults.at(-2),rig,
],{x:mul(['sin','heading'],'advance'),z:mul(['cos','heading'],'advance')});
controls.heading=[.98,1.25,.01];
controls.cadence=[0,1.35,.01];
const world={space:'3d',camera:{type:'orthographic',span:3.84,
  tx:mul(.76,'advance'),x:mul(.76,'advance'),y:2.99,ty:1.38,z:9},
  nodes:[...defaults.slice(0,4),...treeLine,
    ...seq(7,i=>ball(i*2.6-8,-1.96,-7.3,2.62,.64,1.3,'#395e4b')),
    deck,flag,traveler]};
const foreground={space:'2d',nodes:[
  {type:'particles',count:88,w:1280,h:720,radius:2.55,color:'#ffed9f',speed:33,opacity:.74},
]};
const scene=validateScene({version:1,kind:'graph',params,graph:{version:1,seed:14,background:'#e6ba91',
  controls,bindings,materials,motion,components:{pine:[pine]},layers:[sky,world,foreground]}});
writeFileSync(new URL('trail.request.json',root),JSON.stringify({version:1,op:'generate',id:'trail',scene})+'\n');
