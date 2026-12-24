// Evaluation inputs authored after the operator vocabulary was fixed.
// These helpers write data only. No rendering or runtime extension is used.
const times=(a,b)=>['*',a,b],plus=(a,b)=>['+',a,b],sin=a=>['sin',a],cos=a=>['cos',a];
const tau=2*Math.PI;
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const ice='#c5f4eb',teal='#3cd8c5',salmon='#ff815e',gold='#ffd282',white='#f7f4e9',navy='#101b34';
const label=(x,y,text,size=22,color=white,weight=500,align='left')=>({type:'text',x,y,size,text,color,weight,align});
const line=(points,stroke,width=2,opacity=1)=>({type:'path',points,stroke,color:'none',lineWidth:width,opacity});
const dot=(x,y,radius,color,props={})=>({type:'circle',x,y,radius,color,...props});
const ui=(id,nodes)=>({kind:'raw',space:'2d',id,nodes});
const shape=(id,shape,props,at,more={})=>({id,shape,props,kind:'shape',at,...more});
const curve=(id,at,point,stroke,width=3,samples=100)=>({id,kind:'curve',space:'2d',at,options:{point,samples,stroke,width}});
const piece=(id,from,more)=>({kind:'piece',id,from,...more});
const spin=(rate,axis='ry')=>[{type:'spin',rate,axis}];
const tag=(n,topic,title,color=white)=>ui('caption',[
  {type:'rect',x:60,y:50,w:28,h:5,color:salmon},
  label(100,59,'FIELD NOTES     /     '+String(n).padStart(2,'0')+'     •     '+topic,17,color,700),
  label(58,121,title,50,color,700),
  {type:'rect',x:60,y:669,w:1160,h:2,color,opacity:.24},
  {type:'rect',x:60,y:668,w:times(1160,'u'),h:4,color:salmon}]);
const scatter=()=>ui('night',[{type:'particles',count:180,radius:1.7,color:ice,opacity:.52,speed:4}]);
const night=stock=>stock?piece('night','stars',{space:'2d',at:[-270,-40],scale:1.21}):scatter();
const sky=['#101735','#183b54'];
export function briefs(stock=false) {
  const list=[];
  function add(id,category,goal,imports,intent,checks) {
    const memory=stock?imports.map(([as,kind,query])=>({as,kind,query,library:'archive'})):[];
    list.push({id,category,goal,checks,request:{version:1,id,op:stock?'compose':'generate',
      intent:{seed:83,seconds:2,sky,...intent,...(stock?{imports:memory}:{})}}});
  }
  const stars=['stars','environment','dust'];
  const light=['studio','lighting','rim'];
  // 1. A coastal log reconstructed from layers of animated paper silhouettes.
  const shore=[...seq(5,j=>({type:'path',closed:true,color:['#496881','#324963','#223955','#162a43','#111d34'][j],
    points:[[-50,765],...seq(42,i=>[i*34-40,445+j*42+19*Math.sin(i*.29+j*3)+14*Math.sin(i*.84+j)]),[1320,765]],
    x:times(5+j*4,sin(plus('t',j)))}))];
  add('watch','documentary','Show a coastal beacon scanning the water before dawn.',[stars],{
    sky:['#101937','#355977','#df9480','#f5c69b'],subjects:[
      night(stock),ui('coast',[dot(910,305,115,'#ffd492'),...shore,
        {type:'path',points:[[0,498],[192,441],[318,403],[421,420],[650,698],[0,720]],closed:true,color:'#111a2e'},
        {type:'path',points:[[265,437],[284,251],[333,251],[352,437]],closed:true,color:'#f9e2c2'},
        {type:'path',points:[[273,365],[276,329],[343,303],[347,340]],closed:true,color:'#dd563b'},
        {type:'rect',x:270,y:238,w:77,h:17,color:navy},
        {type:'rect',x:283,y:197,w:52,h:43,color:gold},
        {type:'path',points:[[268,200],[309,166],[351,200]],closed:true,color:navy},
        ...seq(20,i=>({type:'path',x:plus(640+i*27,times(28,sin(plus('t',i)))),y:469+i%7*22,
          points:[[0,0],[45+i%3*24,0]],stroke:'#ffdeb0',lineWidth:2,color:'none',opacity:.4}))]),
      shape('beam','path',{closed:true,points:[[0,0],[965,-94],[965,94]],color:'#fff5be',opacity:.25},[309,218],
        {actions:[{type:'blend',axis:'rz',from:-.04,to:.34,weight:'u'}]}),
      shape('flare','circle',{glow:true,radius:83,color:'#ffeeaa'},[309,218]),
      ui('log',[label(60,619,'04:17     /     NORTH HEAD',21,white,700)]),tag(1,'COASTAL LOG','First light')]},['path','particles']);
  // 2. Harmonic phase.
  const theta=times(tau,'s'),phase=plus('phase',times(.68,'t'));
  add('knots','mathematics','Interlace two moving frequencies in a Lissajous figure.',[stars],{
    controls:{phase:[.27,0,6.28,.01]},subjects:[night(stock),
    ui('axes',[line([[242,383],[1040,383]],ice,1,.24),line([[640,148],[640,617]],ice,1,.24)]),
    ...seq(5,j=>curve('loop'+j,[640,385],[times(329,sin(plus(times(3,theta),plus(phase,j*.12)))),times(204,sin(times(2,theta)))],
      ['#2d646e','#338987','#35a699',teal,gold][j],j===4?4:2,121)),
    ui('key',[label(66,610,'X   3 cycles',20,gold,600),label(1010,610,'Y   2 cycles',20,ice,600)]),
    tag(2,'HARMONIC MOTION','A knot in time')]},['path','particles']);
  // 3. A travelling disturbance across a regular sampling grid.
  const z=times(7,['-','b',.5]),x=times(10,['-','a',.5]);
  const wave=(x,z)=>times(.9,sin(['-',plus(times(1.7,x),times(.85,z)),times('speed','t')]));
  add('wave','science','Track crests travelling through a sampled membrane.',[light],{
    controls:{speed:[3,0,6,.1]},camera:{span:9.7,azimuth:-.42,elevation:5.3,sweep:.41,target:[0,.45,0]},
    subjects:[
      shape('sheet','surface',{grid:{rows:30,columns:54,point:[x,wave(x,z),z]},color:'#14798b',metalness:.24,roughness:.39},[0,0,0]),
      shape('web','surface',{grid:{rows:19,columns:37,point:[x,wave(x,z),z]},color:'#9ceedc',wireframe:true,unlit:true,opacity:.37},[0,.012,0]),
      shape('sensors','sphere',{radius:.102,color:gold,emissive:'#a64518',repeat:21,x:plus(-5,times(.5,'i')),
        y:wave(plus(-5,times(.5,'i')),3.5),z:3.5},[0,0,0]),
      ui('readout',[label(1210,95,'PHASE SPEED      {speed} rad/s',20,gold,600,'right')]),
      tag(3,'SURFACE STUDY','Moving crests')]},['surface','sphere']);
  const levels=[18,36,22,28,64,50,39,78,73,42,54,27];
  const months='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
  add('rain','data','Compare twelve illustrative monthly rainfall totals and highlight August.',[stars],{
    subjects:[night(stock),ui('grid',seq(5,i=>({type:'group',children:[
      line([[141,562-i*95],[1153,562-i*95]],ice,1,.28),label(117,568-i*95,String(i*20),18,ice,500,'right')]}))),
    {id:'totals',kind:'series',space:'2d',at:[647,562],options:{values:levels,width:1010,height:370.5,
      palette:levels.map(k=>k===78?salmon:teal),labels:months,delay:.25}},
    ui('units',[label(1075,101,'mm  /  demo',20,ice,500)]),
    {...ui('peak',[label(773,171,'78',24,gold,700,'center')]),window:[.91,1]},
    tag(4,'MEASUREMENTS','Rain by month')]},['rect','particles']);
  // 5. Procedural foothills. Archive pines carry their own wood dependency.
  const forest={at:[0,-.36,-2.25],layout:{type:'scatter',count:69,width:16,depth:6},scale:.82};
  add('valley','environment','Glide past a conifer valley and low rolling hills.',[['trees','environment','pine']],{
    sky:['#17365c','#f7d7a0','#e78b69'],camera:{target:[0,1.56,0],azimuth:-.36,sweep:.69,distance:9,elevation:2.65,push:.8},
    lighting:{ambient:1.25,key:3.2,rim:2.4,tint:'#ffd695',shadows:true},
    subjects:[{kind:'land',id:'floor',options:{width:24,depth:18,scale:.77,relief:.41,resolution:52},props:{color:'#819d68'}},
    ...seq(2,k=>shape('peaks'+k,'cone',{radius:3,height:5.1-k*1.4,color:k?'#588785':'#6f92a0',repeat:12,
      x:plus(-16,plus(times(2.9,'i'),times(1.5,'rand'))),sy:plus(.65,times(.72,'rand'))},[0,0,-10+k*2])),
    stock?piece('stand','trees',forest):{id:'stand',kind:'raw',space:'3d',...forest,nodes:[
      {type:'cylinder',radius:.06,height:.86,color:'#533a34',y:.43},
      ...seq(3,j=>({type:'cone',height:1.35-j*.09,radius:.61-j*.09,y:1.13+j*.41,color:['#12494b','#14615a','#297564'][j]}))]},
    shape('drift','particles',{count:106,radius:2,speed:12,color:gold,opacity:.76},[0,0]),
    tag(5,'LANDFORMS','Beyond the ridge')]},['surface','cone','particles']);
  // 6. A runner ascending an inclined path.
  const heading=1.23,grade=.16;
  add('ascent','character','Follow a walking courier on a graded track with a pennant.',[['banner','fragment','pennant']],{
    sky:['#2e5178','#ffb781','#ffca85'],seconds:3,
    camera:{focus:'walker',target:[.45,1.38,0],distance:6,elevation:1.1,sweep:-.25,azimuth:.21},
    lighting:{ambient:1.48,key:3.4,rim:3.3,shadows:true},
    subjects:[{id:'hill',kind:'land',options:{width:24,depth:16,grade,heading,relief:.65,road:1.25},props:{color:'#709a79'}},
    shape('track','box',{w:1.44,h:.05,d:14,color:'#e6bf86',rx:-Math.atan(grade)},[0,-.014,0],{set:{ry:heading}}),
    {id:'walker',kind:'actor',options:{species:'hare',heading,coat:'#155d77',cadence:1.16},travel:true,grade,at:[-1.1,-.188,-.39]},
    stock?piece('flag','banner',{at:[1.28,.225,-.05],scale:.82}):
      shape('flag','cone',{height:3.45,radius:1.07,color:'#226356'},[2,1.7,-1.6]),
    tag(6,'ON THE TRAIL','Uphill')]},['walk','surface','shadow']);
  // 7. Concentric spatial and graphic scales.
  add('meridian','mixed','Rotate a brass navigation instrument inside a fixed compass scale.',[light,stars],{
    camera:{span:8.65,elevation:2,sweep:.42,azimuth:-.3,target:[0,.18,0]},
    materials:{metal:{color:'#ffc75b',roughness:.31,metalness:.57,clearcoat:.21}},
    subjects:[night(stock),...seq(5,i=>shape('rim'+i,'torus',{radius:1.28+i*.257,tube:.046,material:'metal',
      rx:i*.71,ry:i*.52},[0,0,0],{actions:spin(.33+i*.23)})),
    shape('gem','icosahedron',{radius:.91,color:teal,roughness:.35},[0,0,0],{actions:spin(.76)}),
    shape('satellite','sphere',{radius:.128,color:salmon},[0,0,0],{layout:{type:'ring',count:12,radius:2.44},actions:spin(-.35)}),
    {...ui('dial',[...seq(72,i=>({type:'group',x:640,y:389,rz:i*tau/72,
      children:[line([[0,-277],[0,i%6?-285:-298]],ice,i%6?1:3,.72)]})),
      ...['N','E','S','W'].map((c,i)=>label(640+320*Math.sin(i*tau/4),396-313*Math.cos(i*tau/4),c,22,white,600,'center'))]),scale:.86,at:[90,40]},
    tag(7,'INSTRUMENTS','Meridian')]},['torus','particles','path']);
  // 8. A shared observable control drives both traces and the sum.
  const p=times(4*tau,'s'),q=times(1.9,'t'),a=sin(plus(p,q)),b=sin(plus(plus(p,q),'offset'));
  add('interference','interactive','Change the phase slider to reinforce or cancel two signals.',[stars],{
    controls:{offset:[1.4,0,3.142,.001]},subjects:[night(stock),
      ui('baseline',[...seq(3,i=>line([[230,215+i*163],[1170,215+i*163]],ice,1,.36)),
        label(60,224,'Signal A',24,teal),label(60,388,'Signal B',24,salmon),label(60,549,'A + B',24,white,700),
        label(985,100,'Δφ   {offset} rad',24,gold,600)]),
      ...[a,b,plus(a,b)].map((v,i)=>curve('signal'+i,[230,215+i*163],[times(940,'s'),times(-48,v)],[teal,salmon,white][i],4,109)),
      tag(8,'INTERACTIVE LAB','When waves meet')]},['path','particles','text']);
  return list;
}
