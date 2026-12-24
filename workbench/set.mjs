import {starfield,dot,group,line,drift,key} from './lens.mjs';
const pane=(x,y,w,h,color,opacity=1)=>({type:'rect',x,y,w,h,color,opacity});
// Dressing is always behind the world. Two camera-relative speeds separate planes.
export function setDressing(s){
 const set=s.set??(s.subject==='host'?'observatory':'studio');
 const warm=s.light==='golden',ink='#07121e',gold='#ffd89b';
 const pan=({arc:22,slide:35,push:6,pull:-7})[s.move]??0;
 const far=[dot(594,293,428,warm?'#de713a':'#277b96',.52,true),
  dot(742,265,298,'#b8cedf',.2,true)];
 const near=[];
 if(set==='orbit'||set==='horizon'){
  far.unshift(...starfield(1));
  if(s.parts?.some(p=>p[1]==='solar')){
   far.push(dot(640,340,179,'#fff5c6',1,true),dot(640,340,152,'#ffc36f',1,true));
   far.push(dot(640,352,315,'#fe6724',.86,true),dot(640,352,218,'#ffdf7a',.95,true));
   for(let j=0;j<36;j++)far.push({...dot(640,357,191+57*Math.sin(j*13),'#ffbf65',.091,true),
     sx:.17,rz:j*2.4});
  }
  far.push(dot(510,486,414,'#553979',.29,true));
  if(set==='horizon'){
   far.push(dot(640,569,435,'#ffae57',.88,true));
   for(let k=0;k<4;k++){
    const points=Array.from({length:91},(_,j)=>{
     const u=j/90;
     return [304+672*u,512+43*k-185*Math.abs(u-.49)+17*Math.sin(j*.28+2*k)+6*Math.cos(j*.89+k)+4*Math.sin(j*2)];
    });
    near.push({type:'path',closed:true,points:[...points,[976,740],[304,740]],color:['#a45c46','#663d43','#332c3b','#111725'][k]});
   }
   for(let i=0;i<39;i++){
    const x=411+12*i,base=714-55*Math.cos(i*.17),h=42+73*Math.abs(Math.cos(i*42));
    const points=[[x,base-h]];
    for(let k=1;k<=7;k++)points.push([x+k*1.9,base-h+h*k/8],[x+k*1.21,base-h+h*k/8]);
    points.push([x+11,base],[x+3,base],[x+3,730],[x-3,730],[x-3,base],[x-11,base]);
    for(let k=7;k>=1;k--)points.push([x-k*1.21,base-h+h*k/8],[x-k*1.9,base-h+h*k/8]);
    near.push({type:'path',closed:true,points,color:'#080f18'});
   }
  }else for(let i=0;i<3;i++)near.push({...dot(640,336,255+i*19,'none'),stroke:'#94cece',lineWidth:.7,opacity:.32-i*.08});
  if(set==='orbit')for(const sign of [-1,1])near.push(group([line([[0,-13],[0,13]],gold,.7,.56),
   line([[-6,0],[6,0]],gold,.7,.65)],{x:640+sign*174,y:336}));
 }else if(set==='observatory'){
  far.push(...starfield(0),dot(670,324,429,'#91d4ec',.33,true));
  if(s.skyCue==='meteor'){
   const fly=(a,b)=>key([0,a],[.11,a],[.54,b],[1,b]);
   far.push(group([dot(0,0,3,'#ffffed'),dot(0,0,26,'#fff7be',.92,true),
    ...Array.from({length:15},(_,i)=>line([[-7*i,-2*i],[-7*i-7,-2*i-2]],'#fff7cf',2.1-i*.11,1-i/15))],
    {x:fly(448,950),y:fly(3,146),opacity:key([0,0],[.11,0],[.22,1],[.43,.94],[.54,0],[1,0])}));
  }
  for(let i=0;i<7;i++){
   const x=240+i*127;
   far.push(pane(x,0,13,600,'#132232',.9),pane(x+11,0,2,600,gold,.4));
  }
  far.push(pane(60,193,1160,11,ink,.8),pane(60,465,1160,237,'#351f23'),pane(60,463,1160,4,gold,.62));
  for(let i=0;i<35;i++){
   const x=235+i*24,h=79+31*Math.sin(i*71)+8*Math.sin(i*32);
   near.push(pane(x,599-h,22,h,['#805043','#26404b','#763830','#89654a'][i%4]),
     pane(x+1,614-h,20,2,gold,.48));
  }
  near.push(pane(40,598,1200,11,'#aa6137'),dot(494,366,201,'#ff922c',.57,true));
 }else{
  for(const sign of [-1,1]){
   near.push(line([[640+sign*181,123],[640+sign*181,589]],gold,.7,.16));
   for(let i=0;i<15;i++)near.push(pane(640+sign*181,144+i*30,sign*(i%5?3:8),.8,gold,.29));
  }
 }
 if(set!=='orbit')for(let i=0;i<16;i++){
  const x=640+(i%2?1:-1)*(120+Math.abs(91*Math.sin(i*22))),y=81+199*(1+Math.cos(i*46));
  far.push(dot(x,y,4+(i%7)*3,i%3?gold:'#8ffaff',.15+i%4*.07,true));
 }
 return [group(far,{x:drift(pan*.16,-pan*.16)}),group(near,{x:drift(pan*.55,-pan*.55)}),
   {type:'particles',count:69,w:1280,h:719,speed:5.2,radius:.94,color:gold,opacity:.45}];
}
