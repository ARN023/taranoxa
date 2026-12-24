// Client-authored requests only. The runtime knows no story-specific operators.
import {story,actor} from './beacon.mjs';
export {actor};
const add=(x,y)=>['+',x,y],mul=(x,y)=>['*',x,y];
const smooth=(a,b)=>({keys:[[0,a],[1,b]],ease:'smooth'});
const fade=(a,d)=>['clamp',mul(1/d,['-','t',a]),0,1];
const tint=(x,y,r,color,opacity)=>({type:'circle',x,y,radius:r,color,opacity,glow:true});
const sun=(x,y,r,color)=>[tint(x,y,r*6,color,.4),tint(x,y,r*2.4,color,.34),{type:'circle',x,y,radius:r,color}];
const text=(x,y,size,label,color='#fffbed',weight=600)=>({type:'text',x,y,text:label,color,size,weight,align:'left'});
const direct=(id,shared,beats)=>({id,op:'direct',version:1,story:{shared,beats}});
const world=(options)=>({kind:'landscape',id:'terrain',options});
const body=(id,at,radius,color)=>({id,kind:'shape',shape:'sphere',at,props:{radius,color,unlit:true}});
const camera=(shot,focus,rest={})=>({shot,focus,...rest});

// Use the existing geometry, timing, text, cue, rig and placement of the beacon.
export function relight() {
  const next=structuredClone(story);
  next.id='return';
  const {shared,beats}=next.story;
  next.story.budget={frames:900,nodeFrames:860000,bytes:770000};
  next.story.captions={mode:'compact',size:29,window:[.03,.95],ink:'#fff9e9'};
  shared.art={look:'twilight',quality:'film',haze:.71,side:1,water:'#203e65',stone:'#483969',key:'#ffdab4'};
  shared.sky=['#0b1332','#593d77','#ef8c70','#ffcc98','#c87776'];
  shared.backdrop=[...sun(612,89,30,'#ffedbc'),{type:'particles',w:1280,h:180,radius:1.6,count:124,speed:0,color:'#ffebce',opacity:.72}];
  delete shared.lighting;
  const [lake,guide,spark,motes]=shared.subjects;
  const deck=lake.nodes.at(-1);
  lake.nodes=[deck];
  const planks=deck.children[0];
  const lamps=deck.children[3].children;
  for(const radius of [.185,.26,.35]) lamps.push({type:'sphere',y:1.16,radius,unlit:true,opacity:.015/radius,color:'#ffa24c'});
  deck.children.push({type:'cylinder',height:1.44,radius:.22,y:-.75,z:add(-13,mul(3,'i')),repeat:10,color:'#45253d'});
  planks.color='#ae7060';
  shared.materials.wood.texture.accent='#6e4447';
  for (const ring of deck.children.filter(n=>n.type==='torus')) {
    ring.y=-.67;
    ring.opacity=mul(ring.opacity,.6);
    ring.tube=.026;
  }
  const angle=actor.heading,at=s=>[s*Math.sin(angle),0,s*Math.cos(angle)];
  guide.at=at(-9.3);
  guide.act={to:at(7.38),arrive:23.5,react:19.75,look:[9.69,3,-.92],mood:'curious'};
  const progress=fade(20.2,3.8);
  const pos=add(-9.3,'guide_stepDistance');
  const x=add(1.26,mul(Math.sin(angle),pos)),z=mul(Math.cos(angle),pos);
  spark.at=[['mix',x,9.69,progress],add(2.6,mul(.28,['sin',mul(2.4,'t')])),['mix',z,-.92,progress]];
  const light={kind:'shape',shape:'point',id:'glimmer',at:spark.at,props:{color:'#ffad59',intensity:1.7}};
  motes.props.opacity=.42;
  shared.subjects=[world({trees:44,gap:7,level:-.79,relief:5.1,sun:6}),lake,guide,spark,light,motes];
  const cams=[
    camera('establishing','guide',{distance:13.7,elevation:2.1,third:'left',azimuth:-.22,push:2.2}),
    camera('track','guide',{distance:6.8,elevation:.48,target:[0,1.11,0],third:'left',azimuth:.35}),
    camera('shoulder','guide',{distance:7.9,elevation:1.36,azimuth:-.76,third:'left',target:[1,1.21,0]}),
    camera('medium','guide',{distance:10.8,elevation:1.18,third:'left',azimuth:-.29,target:[.95,1.7,0]}),
    camera('medium','guide',{distance:8.2,elevation:.52,third:'left',azimuth:.18,target:[.35,1.6,0]}),
    camera('reveal','guide',{distance:10.2,elevation:smooth(1.4,4.1),azimuth:-.16,third:'left',push:-4.3,sweep:.28})
  ];
  beats.forEach((b,i)=>b.camera=cams[i]);
  return next;
}

export const estuary=direct('estuary',{
  art:{look:'jade',side:-1,haze:.68,water:'#0c5358',leaf:'#19494b',rim:'#76b7c2'},seed:148,
  sky:['#183b58','#408581','#f4c389','#f9db9a','#e19b65'],
  backdrop:[...sun(837,178,69,'#ffeda9')],
  subjects:[world({trees:44,grove:'canopy',relief:5.8,gap:5,level:-.39,sun:3}),
    {id:'islets',kind:'shape',shape:'icosahedron',tint:'stone',at:[-6.3,-.48,0],props:{sx:2,sy:1.2,sz:2.4}},
    {id:'reeds',kind:'shape',shape:'icosahedron',tint:'leaf',props:{x:mul(1.9,'rand'),sx:.065,sy:add(.5,'rand'),sz:.1,rz:mul(.45,['-','rand',.5]),repeat:32},at:[-6.8,.46,.34]},
    {id:'petals',kind:'raw',space:'2d',nodes:[{type:'particles',w:1280,h:720,count:49,radius:3,speed:18,opacity:.66,color:'#ffdb88'}]},
    {id:'flock',kind:'raw',at:[add(1.5,mul(-.86,'t')),3.67,-6],nodes:[
      {type:'group',repeat:9,x:mul(.63,'i'),y:mul(.68,'rand'),z:mul(2,'rand'),children:[
        {type:'line3',color:'#18233c',points:[[-.35,mul(.17,['sin',add(mul(6,'t'),'i')]),0],[0,0,0],[.35,mul(.17,['sin',add(mul(6,'t'),'i')]),0]]}]}]},
    {id:'words',kind:'raw',space:'2d',window:[0,.7],nodes:[text(76,596,21,'01     /     THE WETLANDS','#ffdc96'),text(72,664,58,'Tidal forest')]}]
},[{seconds:6,camera:{shot:'reveal',distance:11,push:3,sweep:.32,azimuth:-.31,target:[0,1.46,-2],elevation:.6}}]);

const cue='pupil_touch';
const lantern=[1.4,1.58,.29];
export const contact=direct('contact',{
  art:{look:'polar',haze:.85},seed:42,sky:['#021427','#0c3e5b','#3c9aab','#ffa474'],
  backdrop:[...sun(953,123,35,'#e3fffb')],
  subjects:[world({water:false,trees:29,gap:8,relief:4.2,level:0,grove:'reed'}),
    {id:'pupil',kind:'actor',at:[-2.65,0,0],options:{species:'hare',seed:57,leg:.47,coat:'#863553',scarf:'#ffac49'},
      act:{to:[.61,0,0],arrive:3.83,react:3.58,look:lantern,reach:4.72,mood:'curious'}},
    {id:'stand',kind:'shape',shape:'cylinder',at:[1.4,.58,.29],props:{height:1.16,radius:.41,top:.225,metalness:.33,color:'#375879'}},
    {id:'rim',kind:'shape',shape:'torus',at:[1.4,1.16,.29],props:{rx:1.57,radius:.25,tube:.05,color:'#ffa858'}},
    body('seed',lantern,.205,'#ffc969'),
    {id:'flare',kind:'shape',shape:'point',at:[1.48,1.76,.55],props:{intensity:add(.12,mul(2.3,cue)),color:'#ffbd74'}},
    {id:'halo',kind:'shape',shape:'torus',at:lantern,props:{radius:add(.23,mul(.51,fade(5.1,1.84))),tube:.016,
      unlit:true,color:'#fffba2',opacity:mul(fade(5.05,.32),['-',1,fade(6.23,.68)])}},
    {id:'bloom',kind:'shape',shape:'icosahedron',tint:'accent',at:lantern,props:{repeat:14,unlit:true,radius:.034,
      x:mul(['cos',mul(.449,'i')],fade(5.07,1.78)),y:mul(['sin',mul(.449,'i')],fade(5.07,1.78)),opacity:fade(5.08,.24)}}]
},[{seconds:4,camera:camera('track','pupil',{third:'left',distance:6.15,azimuth:-.34}),watch:['pupil']},
   {seconds:3,camera:camera('close','pupil',{distance:4.59,azimuth:-.4,third:'left',target:[0,1.84,0]}),watch:['pupil','seed']}]);

const theta=mul(1.6,'t'),v=mul(122,['sin',theta]),dx=mul(122,['cos',theta]);
export const lesson=direct('projection',{
  art:{look:'polar'},seed:44,sky:['#081629','#0c1c36','#0e3045'],
  subjects:[{id:'diagram',kind:'raw',space:'2d',nodes:[
    text(84,86,18,'GEOMETRY      /      01','#8cccd9'),
    text(80,158,51,'Where a sine wave comes from'),
    {type:'circle',x:254,y:389,radius:122,color:'none',stroke:'#5492a9',lineWidth:2},
    {type:'path',points:[[108,389],[1184,389]],color:'none',stroke:'#6c869a',lineWidth:2},
    {type:'path',points:[[254,224],[254,554]],color:'none',stroke:'#6c869a',lineWidth:2},
    {type:'path',points:[[254,389],[add(254,dx),['-',389,v]]],color:'none',stroke:'#ffbd68',lineWidth:5},
    {type:'path',points:[[add(254,dx),['-',389,v]],[479,['-',389,v]]],color:'none',stroke:'#8cf6db',lineWidth:2},
    {type:'circle',x:add(254,dx),y:['-',389,v],radius:10,color:'#ffbd68'},
    {type:'circle',x:479,y:['-',389,v],radius:10,color:'#8cf6db'},
    text(150,593,23,'01   Rotation','#ffbd68'),text(481,593,23,'02   Vertical position','#8cf6db'),
    text(951,593,23,'03   History','#dbe9ee')]},
    {kind:'curve',space:'2d',id:'trace',at:[479,389],options:{point:[mul(686,'s'),mul(-122,['sin',['-',theta,mul(9,'s')]])],stroke:'#8cf6db',width:4,samples:128}}]
},[{seconds:3,line:'The amber point turns at constant speed.'},{seconds:3,line:'Its height traces a sine wave as time passes.'}]);
lesson.story.captions={mode:'veil',size:28};
export const stories={mira:relight(),estuary,contact,lesson};
