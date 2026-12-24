export {tracking,closing,caption,starfield,group,label,line,dot,raw,sun,key,drift};
// A shot planner that emits ordinary Director stories. No canvas or GPU access.
const pi=Math.PI,turn=2*pi,gold='#edc989',ivory='#fff5df',ink='#030810';
const key=(...keys)=>({keys,ease:'smooth'});
const travel=(a,b)=>a===b?a:key([0,a],[1,b]);
const drift=(a,b)=>a===b?a:['+',a,['*',b-a,'u']];
const raw=(id,nodes,space='3d')=>({id,kind:'raw',nodes,space});
const group=(children,opts={})=>({type:'group',children,...opts});
const stripe=(x,y,w,h,color,opacity=1)=>({type:'rect',x,y,w,h,color,opacity});
const line=(points,stroke=gold,lineWidth=.65,opacity=1)=>({type:'path',points,stroke,lineWidth,color:'none',opacity});
const dot=(x,y,radius,color=gold,opacity=1,glow=false)=>({type:'circle',x,y,radius,color,opacity,glow});
const label=(text,y,size=12,color=ivory,options={})=>({type:'text',x:640,y,text,weight:600,family:'sans',align:'center',size,color,fit:340,lines:1,...options});
const note=(s,y,size=10)=>label(s,y,size,gold,{family:'mono',weight:500});
const spark=(x,y,s)=>({type:'path',color:gold,x,y,sx:s,sy:s,closed:true,points:[[0,-1],[.12,-.24,.24,-.12,1,0],[.24,.12,.12,.24,0,1],[-.12,.24,-.24,.12,-1,0],[-.24,-.12,-.12,-.24,0,-1]]});
const starfield=(i)=>[{type:'nebula',color:i%2?'#24465b':'#233e50',x:drift(-24,-29),y:-18,sx:1.05,sy:1.05},
 {type:'particles',count:240,w:1280,h:719,speed:2.7,radius:1.1,color:ivory,opacity:.56}];
function closing(){
 const build=key([0,0],[.21,1],[1,1]),show=key([0,0],[.07,0],[.26,1],[1,1]);
 const orbit=(x,y,w,h,a,b)=>line(Array.from({length:73},(_,i)=>{
   const theta=['+',a,['*',(b-a)*i/72,key([0,0],[.43,1],[1,1])]];
   return [['+',x,['*',w,['cos',theta]]],['+',y,['*',h,['sin',theta]]]];
 }),gold,.56,.28);
 return [dot(640,306,236,'#315360',.26,true),
  group([orbit(0,27,136,108,.49,6.1),orbit(0,4,78,49,-2.39,1.53)],{x:640,y:314,rz:drift(-.19,-.26)}),
  group([dot(0,0,52,gold,key([0,.95],[.31,.18],[1,.12]),true),
    group([line([[-44,0],[44,0]],ivory,2.6),line([[0,0],[0,63]],ivory,2.6),spark(0,0,21)],{sx:build,sy:build}),
    dot(0,0,3,ivory)],{x:640,y:key([0,237],[.22,301],[1,301])}),
  group([spark(707,279,3.4),spark(573,352,2.8),label('T A R A N O X A',425,28),
    note('B E Y O N D   T H E   K N O W N',460,8.3),line([[530,460],[549,460]],gold,.4,.5),line([[731,460],[750,460]],gold,.4,.5)],
   {opacity:show,y:key([0,9],[.24,0],[1,0])})];
}
function caption(line){
 return group([label(line,548,17.4,'#fffef6',{fit:313,plate:'#060b14'})],
  {opacity:key([0,0],[.054,1],[.93,1],[1,0])});
}
// Paired, frame-local transitions leave the program length and audio cues intact.
export function transition(kind,enter,seconds,ratio='16:9'){
 const d=Math.min(.3,(kind==='sweep'?13:10)/(30*seconds-1));
 const ramp=(a,b)=>enter?key([0,a],[d,b],[1,b]):key([0,b],[1-d,b],[1,a]);
 if(kind==='ink')return [stripe(0,0,1280,720,'#010509',ramp(enter?.92:1,0))];
 if(kind==='light')return [dot(640,351,1350,'#f9e9be',ramp(1,0),true),stripe(0,0,1280,720,'#fff4df',ramp(.97,0))];
 if(kind==='sweep'){
   // A single travelling matte. Keep the leading/trailing edges moving at the cut.
   // Fit the visible crop plus the rotated corners. Sample half a frame
   // either side of the cut so the matte never parks on two identical poses.
   const half=ratio==='9:16'?260:ratio==='1:1'?416:694;
   const travel=2*half+100;
   const frames=30*seconds-1;
   const time=['clamp',['/',['+',.5,['*',frames,enter?'u':['-',1,'u']]],d*frames+.5],0,1];
   const phase=['sin',['*',Math.PI/2,time]];
   return [group([stripe(-half,-650,2*half,1300,ink),
     ...[-1,1].flatMap(sign=>[stripe(sign*(half-2),-650,2,1300,gold,.9),
       ...Array.from({length:9},(_,i)=>stripe(sign*(half+8+i*9)-5,-650,10,1300,ink,.8*(1-i/9)**2))])],
     {x:['+',640,['*',enter?travel:-travel,phase]],y:360,rz:-.16})];
 }
 return [];
}
const cuts={field:'light',observer:'ink',machine:'sweep',edge:'ink',ending:'ink',return:'ink'};
function finish(roles,i,overlay,ratio){
 const {role,label:title,line:words,seconds}=roles[i];
 const gradient={...stripe(0,0,1280,720,ink),gradient:{line:[0,0,0,720],stops:[[0,'#010613d5'],[.31,'#04091200'],[.61,'#04081200'],[1,'#01050af5']]}};
 return [...(role==='ending'?closing():[gradient,spark(472,87,5.1),
  label('FILE   /   ORBIT',87,9.2,ivory,{x:484,family:'mono',align:'left'}),
  label(title.toUpperCase(),87,8.7,gold,{x:589,family:'mono',align:'left'}),
  line([[470,102],[810,102]],'#bdcdc4',.55,.38),...overlay,caption(words)]),
  ...transition(cuts[role],true,seconds,ratio),...transition(cuts[roles[i+1]?.role],false,seconds,ratio)];
}
// Integrate smoothstep velocity: zero acceleration at both joins, a steady cruise in the middle.
// This uses the existing bounded graph arithmetic so exported shots need no new easing enum.
export function travelTime(){
 const ramp=.17;
 const integral=t=>{
  const u=['clamp',['/',t,ramp],0,1];
  return ['*',ramp,['*',['pow',u,3],['-',1,['*',.5,u]]]];
 };
 const mid=['clamp',['-','u',ramp],0,1-2*ramp];
 return ['/',['+',['+',integral('u'),mid],['-',ramp/2,integral(['-',1,'u'])]],1-ramp];
}
function axis(x,y,bend){
 if(x===y&&!bend)return x;
 const t=travelTime(),base=['mix',x,y,t];
 return !bend?base:['+',base,['*',bend,['sin',['*',Math.PI,t]]]];
}
// Only upgrade tracks matching the old generated trajectory, never arbitrary authored keys.
export function steadyCamera(camera){
 let changed=false;
 for(const name of ['x','y','z','tx','ty','tz']){
  const curve=camera[name],k=curve?.keys;
  if(curve?.ease!=='smooth'||k?.length!==5||k.some(([at],i)=>at!==i/4))continue;
  const a=k[0][1],b=k[4][1],bend=k[2][1]-(a+b)/2;
  if(Math.abs(k[1][1]-(a+(b-a)*.15+bend*.5))>1e-7||Math.abs(k[3][1]-(a+(b-a)*.85+bend*.5))>1e-7)continue;
  camera[name]=axis(a,b,bend);changed=true;
 }
 return changed;
}

function tracking(a,b,focus=[0,0,0],fov=37,arc=.14,end=focus){
 const camera={type:'perspective',fov};
 const left=[...a,...focus],right=[...b,...end];
 ['x','y','z','tx','ty','tz'].forEach((name,i)=>{
   const x=left[i],y=right[i],bend=i===2?arc:i===1?arc*.27:0;
   camera[name]=axis(x,y,bend);
 });
 return camera;
}
const sun=(x,y,z,intensity,color)=>({type:'directional',x,y,z,intensity,color});
const light=[sun(-7,4,3.1,4.6,'#fff0dc'),sun(1,-1,-4,.66,'#5684bc'),{type:'ambient',intensity:.047,color:'#adcbff'}];
const lamp=[sun(-4,3,3,3.37,'#ffdab3'),sun(4,2,-3,4.6,'#83cdfc'),{type:'ambient',intensity:.27,color:'#819abd'}];
const glass={color:'#c6e3ef',roughness:.39,clearcoat:.26,texture:{type:'frost',tile:[2,3],accent:'#537593'},bump:.016};
const brass={color:'#d79f58',metalness:.84,roughness:.31,texture:{type:'brushed',accent:'#966435',tile:[2,3]},bump:.003};
const band=(top,radius,color,opacity=1)=>({type:'annulus',radius,top,color,opacity,rx:-pi/2,roughness:.82});
function system(body,role){
 const sky=body.id==='uranus',rings=[];
 const put=(a,b,n,palette,alpha)=>{
   for(let i=0;i<n;i++){
     const r=(b-a)/n;
     rings.push(band(a+i*r,a+(i+.986)*r,palette[(i*7+i*i*13)%palette.length],alpha));
   }
 };
 if(sky){
   for(let i=0;i<13;i++){const r=1.3+i*.096;rings.push(band(r,r+.011,i<11?'#8c939f':'#9dbbd9',.82))}
 }else{
   put(1.21,1.52,31,['#8b8177','#746656','#625952','#91806d','#817668'],.68);
   put(1.52,1.956,49,['#e0c99e','#dfcca8','#bca688','#bba682','#cebe9d','#d7c4a3','#e6d4b4'],1);
   put(2.036,2.30,35,['#b4a68f','#93877b','#b4a793','#958674','#c2b29c'],.92);
   rings.push(band(2.327,2.337,'#c4b8a1'));
 }
 const globe={type:'sphere',radius:1,sy:sky?.97:.906,ry:drift(.2,.87),material:'gas'};
 const tilt=['diagram','gap','measure','edge','scale'].includes(role)?0:body.tilt;
 return group([globe,...rings],{rz:tilt});
}
const ice=(x,y,z,r,spin)=>({type:'shard',material:'ice',x,y,z,radius:r,sy:.68,sz:.81,rx:drift(spin,spin+.72),ry:drift(.1,1.04),rz:spin});
function flurry(seed){
 let state=seed;
 const rng=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 return Array.from({length:184},()=>ice((rng()-.5)*8,(rng()-.5)*1.45,-rng()*11,.013+.19*rng()**3,rng()*turn));
}
function instrument(){
 return [group([{type:'cylinder',radius:.293,height:1.43,color:'#152128',roughness:.23,metalness:.54},
 ...[-.714,-.65,-.57,.43,.61,.691].map(y=>({type:'cylinder',radius:.312,y,height:.041,material:'alloy'})),
 {type:'cylinder',radius:.267,height:.04,y:.72,color:'#1c4353',metalness:.57,roughness:.18},
 {type:'cylinder',radius:.129,height:.33,y:-.86,material:'alloy'},
 {type:'cylinder',radius:.065,height:.28,y:-1.08,color:'#21242e'}],{rx:.98,rz:-.52,x:-.84,y:1.37,z:.02}),
 {type:'cylinder',radius:.061,height:1.51,y:.73,x:-.61,material:'alloy'}];
}
function device(){
 return [{type:'cylinder',radius:1.94,height:.21,material:'alloy',y:-.16},
  {type:'cylinder',radius:1.90,height:.06,y:-.024,color:'#172536'},
  ...[.69,1.56,1.83].map(radius=>({type:'torus',radius,tube:.018,rx:pi/2,material:'alloy'})),
  group([{type:'box',w:.017,d:.083,h:.024,z:1.76,material:'alloy'}],{repeat:72,ry:['*','i',turn/72]}),
  {type:'sphere',radius:.38,material:'alloy',y:.29},
  ...[.69,1.56].map((radius,i)=>group([{type:'box',x:radius/2,w:radius,d:.055,h:.06,y:.127+i*.093,material:'alloy'},
    {type:'sphere',radius:.112,x:radius,y:.164+i*.093,material:'ice'}],{ry:drift(0,i?1.87:6.34)}))];
}
export function photograph(body,roles,i,film){
 const {role,label:title,seconds}=roles[i],wide=film.ratio!=='9:16',uranus=body.id==='uranus';
 let camera,lighting=light;
 const models=[],actors=[],overlay=[];
 const finishArt={quality:'film',haze:0,look:'jade',mist:'#677987',stone:'#513626',finish:'cinematic',exposure:1.06};
 const shared={seed:77,background:ink,backdrop:starfield(i),art:{haze:0,look:'jade'}};
 const surface={color:body.color,roughness:.93,texture:{type:'strata',seed:uranus?71:21,accent:body.accent}};
 const size=wide?.74:1;
 if(role==='observer'){
   const presenter={id:'guide',kind:'actor',person:{natural:true,hair:'bun',skin:'#be805e',coat:'#15333d',scarf:'#be8342',hairColor:'#241818',
    eyes:'#583325',expression:'thoughtful',gesture:'rest',pitch:.119,gaze:-.46,...film.person}};
   actors.push(presenter);models.push(...instrument());lighting=lamp;shared.art=finishArt;
   camera=tracking([-.55,2.18,2.86],[.29,2.14,1.86],[-.095,1.99,0],33,.083,[-.052,2.015,0]);
 }else if(role==='profile'&&i>4){
   shared.art=finishArt;lighting=lamp;
   actors.push({id:'guide',kind:'actor',at:[.17,0,0],person:{natural:true,hair:'bun',skin:'#be805e',coat:'#15333d',scarf:'#be8342',hairColor:'#241818',eyes:'#583325',expression:'smile',gesture:'present',gaze:-.55,pitch:-.14,...film.person}});
   models.push(group([system(body,role)],{x:-.149,y:1.697,z:.482,sx:.118,sy:.118,sz:.118,ry:drift(-.18,.16)}));
   camera=tracking([-.55,2.33,3.07],[.26,2.16,3.4],[.016,1.82,0],31,.067);
 }else if(['field','macro','drift'].includes(role)){
   models.push(...flurry(98),ice(.01,.28,-.62,.47,.5),ice(-.52,-.35,-1.6,.36,2.2));
   const paths={field:[[.34,2.3,4.8],[-.1,.94,2.36],[0,0,-2.9]],
    macro:[[-.58,.58,2.28],[.12,.146,1.97],[.01,.26,-.62]],
    drift:[[.71,-.1,1.7],[.65,.23,-.52],[.04,.12,-1.84]]};
   camera=tracking(...paths[role],49,.035);
   lighting=[sun(-4,4,1.2,3.4,'#fff2df'),sun(1,-.5,-2,3.4,'#75a3d1'),{type:'ambient',intensity:.23,color:'#7e9ebd'}];
   if(role==='macro')overlay.push(note('E S    /    B A T U A N',165));
 }else if(role==='machine'){
   models.push(...device());lighting=lamp;shared.art=finishArt;
   camera=tracking([2.74,3.85,5.72],[-1.21,6.05,4.22],[0,.1,0],53,.68);
   overlay.push(note('K E C E P A T A N    O R B I T',165));
 }else if(role!=='ending'){
   const scene=system(body,role);models.push(scene);
   if(role==='reveal'||role==='return'){
     const reverse=role==='return';
     const a=[-2.1,2.6,5.6*size],b=[.15,4.12,13.64*size];
     camera=tracking(...(reverse?[b,[2.61,3.38,9.08*size]]:[a,b]),[0,0,0],38,.53);
     if(!reverse)lighting=[sun(-6,2,travel(-2,4.1),5.5,'#ffeacf'),light[1],light[2]];
     overlay.push(group([note('S U R Y A    /    A R S I P',152),label(body.name.toUpperCase(),187,29)],{opacity:key([0,0],[.17,1],[.93,1],[1,0])}));
   }else if(role==='profile'){
     camera=i<4?tracking([-.5,.56,4.32],[.92,.43,4.91],[.74,.07,0],38):tracking([-1.75,4.73,8.36],[.41,5.13,11.99],[0,0,0],42,.26);
   }else if(role==='glide'){
     camera=tracking([1.18,1.02,3.28],[1.71,.37,.75],[1.71,.03,0],41,.21);
     scene.rz=0;
   }else if(role==='diagram'){
     camera=tracking([0,14.6*size,2.13],[0,12.13*size,.06],[0,0,0],42,.06);
     overlay.push(note(uranus?'1 3    C I N C I N':'A    /    B    /    C',171,13));
   }else if(role==='gap'||role==='measure'){
     const x=uranus?1.8:1.996;
     camera=tracking([x,.94,.21],[x,.76,.045],[x,0,0],46,.01);
     if(!uranus)overlay.push(label('B',528-235,21,ivory,{x:542}),label('A',293,21,ivory,{x:738}),
       line([[610,357],[670,357]],ivory),...([610,670].map(x=>line([[x,350],[x,364]],ivory))));
     if(role==='measure')overlay.push(label('4.700 km',182,32),note('D I V I S I    C A S S I N I',213));
   }else{
     camera=tracking([0,role==='edge'?2.2:.27,9.32],[0,.12,12.47],[0,0,0],38,.18);
     if(role==='scale')overlay.push(label('10 m',196,48),note('K E T E B A L A N',236));
   }
 }
 const materials={};
 const types=JSON.stringify(models);
 for(const [id,m] of Object.entries({gas:surface,ice:glass,alloy:brass}))if(types.includes('"'+id+'"'))materials[id]=m;
 if(camera&&shared.art!==finishArt&&models.some(m=>m.type==='group'))lighting=[{...lighting[0],shadow:true},...lighting.slice(1)];
 if(camera)Object.assign(shared,{lighting,materials,camera});
 shared.subjects=[...(models.length?[raw('display',models)]:[]),...actors,raw('editorial',finish(roles,i,overlay,film.ratio),'2d')];
 return {shared,beats:[{title,seconds}]};
}

