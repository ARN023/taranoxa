// Portrait in local head units. Hair and ornaments remain attached to the rig.
const round=n=>+n.toFixed(4),ball=(x,y,z,sx,sy,sz,color,extra={})=>({type:'sphere',x,y,z,sx,sy,sz,color,...extra});
const keys=(...keys)=>({keys,ease:'smooth'});
function head(o){
 const points=[],columns=41;
 for(const [y,width,depth,cz] of [
  [.485,.005,.006,0],[.441,.178,.19,0],[.35,.292,.29,0],[.245,.353,.36,0],
  [.13,.378,.373,.006],[.06,.378,.373,.007],[0,.37,.365,.012],
  [-.049,.364,.355,.018],[-.075,.36,.353,.018],[-.095,.357,.347,.021],
  [-.124,.345,.341,.023],[-.16,.325,.325,.035],[-.207,.289,.288,.06],
  [-.25,.241,.253,.079],[-.297,.172,.19,.115],[-.343,.092,.125,.149],
  [-.36,.05,.088,.168],[-.368,.005,.006,.18]]){
   for(let i=0;i<columns;i++){
    const v=2*i/(columns-1)-1,a=Math.PI*(.48*v+.52*v*v*v);
    const x=width*Math.sin(a),f=Math.cos(a);
    const nose=.056*Math.exp(-((x/.04)**2+((y+.086)/.054)**2));
    const cheeks=.029*Math.exp(-(((Math.abs(x)-.19)/.108)**2+((y+.107)/.08)**2));
    const z=cz+depth*f+(nose+cheeks)*Math.max(0,f);
    points.push([round(x),y,round(z)]);
   }
 }
 return {type:'surface',points,columns,color:o.skin,cel:{speech:o.speak,eyes:o.eyes,ink:o.hairColor,lid:'lid',brow:'brow',open:'open',look:'look',smile:'smile'}};
}
function lock(a,b,c,d,width,side=false){
 const points=[],columns=13;
 for(let row=0;row<6;row++)for(let col=0;col<columns;col++){
  const t=col/(columns-1),v=1-t,u=row/2.5-1;
  const [x,y,z]=a.map((p,i)=>p*v**3+3*b[i]*v*v*t+3*c[i]*v*t*t+d[i]*t**3);
  const w=width*(.014+.68*v+.62*Math.sin(Math.PI*t)**.73);
  points.push([x+(side?.19:1)*w*u,y,z+w*((side?u:0)+.49*(1-u*u))].map(round));
 }
 return {type:'surface',columns,points,material:'silkHair'};
}
function star(x,y,z,r){
 const points=[];
 for(let k=0;k<9;k++){
  const a=k*Math.PI/4,d=r*(k%2?.34:1);
  points.push([round(d*Math.cos(a)),round(d*Math.sin(a)*1.28),0]);
 }
 for(let k=0;k<9;k++)points.push([0,0,r*.29]);
 return {type:'surface',x,y,z,points,columns:9,color:'#ffe190',unlit:true};
}
export function animeHead(o){
 const h=o.hairColor,paint={material:'silkHair'};
 const hair=[ball(0,.246,-.064,.417,.337,.425,h,paint),
   ball(0,.014,-.179,.434,.522,.32,h,paint)];
 // Off-centre part, overlapping locks and a finer second fringe.
 for(const s of [-1,1]){
  for(let i=0;i<5;i++){
   const t=i/4;
   hair.push(lock([-.071+.111*t,.527,.145],
    [s*(.119+.195*t),.483,.316-.041*t],
    [s*(.088+.275*t),.297,.465-.19*t],
    [s*(.011+.341*t),[.056,.145,.144,.116,-.051][i]+s*.018,.414-.206*t*t],
    .082-.006*t));
  }
  hair.push(lock([-.09,.428,.283],[s*.134,.411,.4],[s*.137,.214,.412],[s*.062,.106,.398],.029));
 }
 hair.push(lock([-.13,.5,.033],[-.188,.654,.152],[.003,.626,.208],[.041,.566,.198],.013));
 const nodes=[head(o),...hair];
 for(const s of [-1,1]){
  const tail=[ball(s*.342,.005,-.005,.104,.384,.2,h,paint)];
  for(let i=0;i<6;i++){
   const k=i/5;
   tail.push(lock([s*(.23+.087*k),.43,.087-.19*k],
    [s*(.453+.051*k),.232,.218-.337*k],
    [s*(.413+.019*k),-.229,.224-.351*k],
    [s*(.268+.083*k),-.361-.098*Math.sin(2.96*k),.095-.26*k],
    .106,true));
  }
  tail.push(lock([s*.24,.361,.194],[s*.365,.21,.244],[s*.36,-.201,.245],[s*.273,-.32,.213],.042),
   lock([s*.292,.314,.217],[s*.384,.13,.189],[s*.326,-.09,.261],[s*.311,-.216,.228],.017));
  nodes.push({type:'group',rz:['*',s*.048,['sin',['+',s*.67,['*',3.9,'t']]]],children:tail},
   ball(.346*s,-.079,.034,.058,.096,.062,o.skin),
   {type:'group',x:s*.37,y:-.135,z:.21,rz:['*',.16,['sin',['*',4.9,'t']]],children:[
    ball(0,0,0,.018,.018,.018,'#e49b35',{material:'brass'}),
    ball(0,-.052,0,.003,.049,.003,'#fcd485'),star(0,-.11,.002,.026)]});
 }
 nodes.push(star(.31,.182,.32,.044),star(.37,.131,.276,.022),
  ball(.334,.134,.299,.061,.006,.006,'#ffcf69',{rz:-.76,unlit:true}));
 return [{type:'group',sx:.65,sy:.613,sz:.641,children:nodes}];
}
export function animatePortrait(o,base,bone){
 const head=bone('head'),body=bone('spine'),s=o.gaze;
 const hips=bone('hips');
 hips.children=[{type:'cylinder',radius:.27,top:.247,height:.225,y:.019,sz:.68,material:'trouser'},
   {type:'cylinder',radius:.275,top:.258,height:.062,y:.105,sz:.68,material:'wool'},
   ball(0,.101,.184,.034,.028,.008,'#f2bc72',{material:'brass'})];
 body.children[0]={type:'cylinder',radius:.077,top:.069,height:.245,y:.85,color:o.skin};
 body.children[4].color='#f6d398';
 base.materials.silkHair={color:o.hairColor,texture:{type:'celHair'},roughness:.61};
 // Attention shifts precede the head and the shoulders. A quick blink masks the turn.
 const cue={
  blink:keys([0,1],[.235,1],[.267,.03],[.295,.03],[.347,1],[.81,1],[.84,.65],[.87,1],[1,1]),
  look:keys([0,s-.36],[.17,s-.36],[.214,s+.28],[.36,s+.18],[.56,s],[.755,s],[.8,s-.1],[1,s]),
  open:['*',keys([0,0],[.08,.73],[.26,.22],[.38,.98],[.55,.75],[.63,.09],[.76,.78],[.9,.49],[1,.02]),
    ['+',.63,['*',.34,['sin',['*',26,'t']]]]]
 };
 for(const binding of base.bindings)if(Object.hasOwn(cue,binding[0])&&(binding[0]!=='open'||o.speak))binding[1]=cue[binding[0]];
 head.rotation[1]=['+',head.rotation[1],keys([0,-.164],[.163,-.139],[.41,.15],[.59,.1],[.81,.056],[1,.085])];
 head.rotation[0]=['+',head.rotation[0],keys([0,.058],[.22,.006],[.319,.1],[.53,-.082],[.76,.022],[1,-.044])];
 if(o.expression==='surprise'){
  head.rotation[0]=['+',head.rotation[0],keys([0,-.045],[.18,-.153],[.45,-.18],[.82,.014],[1,.018])];
  cue.look.keys[2][1]=s+.65;
 }
 head.rotation[2]=keys([0,-.09],[.21,-.032],[.51,.112],[.72,.071],[1,-.035]);
 body.rotation[1]=['+',body.rotation[1],keys([0,-.087],[.26,-.07],[.54,.11],[1,.032])];
 body.children.push(ball(0,.741,.133,.11,.049,.041,'#faf0d3'),
   {type:'torus',radius:.121,tube:.017,rx:Math.PI/2,sy:.96,y:.767,color:'#fff4d8'},
  ball(0,.677,.183,.033,.036,.02,'#f5be54',{material:'brass'}),
  ball(0,.677,.204,.022,.025,.01,'#37b7b5',{roughness:.2}));
 for(const sign of [-1,1])body.children.push({type:'surface',points:[[sign*.166,.718,.114],[sign*.093,.77,.12],[sign*.151,.609,.165],[sign*.018,.70,.205]],columns:2,color:'#fff0d5'},
  {type:'surface',points:[[sign*.112,.711,.185],[sign*.106,.646,.22],[sign*.054,.695,.215],[sign*.07,.628,.219],[sign*.019,.68,.194],[sign*.008,.657,.193]],columns:2,color:o.scarf},
  {type:'surface',points:[[sign*.022,.65,.2],[sign*.006,.66,.201],[sign*.062,.57,.218],[sign*.017,.55,.218],[sign*.078,.467,.203],[sign*.025,.51,.213]],columns:2,color:o.scarf});
}
