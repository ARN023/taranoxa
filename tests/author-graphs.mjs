// Offline authoring aids. Only the resulting JSON travels in a ScenePack.
// Regenerate with node tests/author-graphs.mjs from the workspace root.
import {mkdirSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const folder = fileURLToPath(new URL('../examples/graph/', import.meta.url));
mkdirSync(folder, {recursive:true});
const {PI:pi, sin, cos} = Math, tau = 2*pi;
const add = (a,b) => ['+',a,b], sub = (a,b) => ['-',a,b], mul = (a,b) => ['*',a,b];
const S = a => ['sin',a], C = a => ['cos',a], sq = a => mul(a,a);
const keys = (...values) => ({keys: values.map((v,i) => [i/(values.length-1),v]), ease:'smooth'});

const ink='#eff5fc', dim='#a1b6cd', rule='#31465e', space='#081322';
const mint='#69ebcf', gold='#ffc675', lilac='#b6a4ff', coral='#ff8b79', sky='#73c7ff';
const group = (children,attrs={}) => ({type:'group',...attrs,children});
const rect = (x,y,w,h,color,attrs={}) => ({type:'rect',x,y,w,h,color,...attrs});
const dot = (x,y,radius,color,attrs={}) => ({type:'circle',x,y,radius,color,...attrs});
const halo = (x,y,radius,color,opacity=.25) => dot(x,y,radius,color,{glow:true,opacity});
const ring = (x,y,radius,stroke,lineWidth=1) => dot(x,y,radius,'none',{stroke,lineWidth});
const line = (points,stroke,lineWidth=1,attrs={}) => ({type:'path',points,color:'none',stroke,lineWidth,...attrs});
const text = (text,x,y,size,color=ink,weight=400,align='left') => ({type:'text',text,x,y,size,color,weight,align});
const center = (s,x,y,size,color,weight) => text(s,x,y,size,color,weight,'center');
const tag = (s,x,y,color=dim) => text(s,x,y,15,color,700);
const flat = (...nodes) => ({space:'2d',nodes:nodes.flat()});
const world = (camera,...nodes) => ({space:'3d',camera,nodes:nodes.flat()});
const front = (span,y=6,z=16) => ({type:'orthographic',span,x:-.274*span,y,z,tx:-.274*span});
const sphere = (radius,color,attrs={}) => ({type:'sphere',radius,color,...attrs});
const box = (w,h,d,color,attrs={}) => ({type:'box',w,h,d,color,...attrs});
const cylinder = (radius,height,color,attrs={}) => ({type:'cylinder',radius,height,color,...attrs});
const tube = (radius,tube,color,attrs={}) => ({type:'torus',radius,tube,color,...attrs});
const lights = [
  {type:'ambient',color:'#e1ecff',intensity:1.04},
  {type:'directional',x:-4,y:6,z:5,color:'#fff4e0',intensity:3.4},
  {type:'directional',x:3,y:2,z:-4,color:'#84ddff',intensity:2.3},
];
const seq = (count,fn) => Array.from({length:count},(_,i) => fn(i));
const arc = (r,segments=96) => seq(segments+1, i => {
  const a = tau*i/segments;
  return [r*cos(a),0,r*sin(a)].map(v=>Number(v.toFixed(5)));
});

function plate(name,number,field,accent,parameters,layers,extras={}) {
  const controls = {}, params = {seconds:4,tone:'custom'};
  for (const [key,[value,...range]] of Object.entries(parameters)) {
    params[key] = value;
    controls[key] = range;
  }
  const frame = flat(
    rect(54,39,7,21,accent),rect(65,39,7,14,accent,{opacity:.65}),rect(76,39,7,7,accent,{opacity:.4}),
    text('TARANOXA',100,56,18,ink,700),tag('VISUAL ATLAS',235,56),
    text(field,1125,56,16,accent,700,'right'),text('0'+number+'   /   07',1225,56,16,dim,600,'right'),
    rect(54,80,1172,1,rule),rect(54,681,1172,2,rule),rect(54,681,mul(1172,'u'),2,accent),
  );
  const scene = {version:1,kind:'graph',params,graph:{version:1,seed:4200+number,background:space,controls,...extras,layers:[...layers,frame]}};
  const json = JSON.stringify(scene)+'\n';
  writeFileSync(folder+name+'.json',json);
  console.log(name,Buffer.byteLength(json),'bytes');
}

function notes(titles,description,legend,footer,accent) {
  return flat(
    titles.map((s,i)=>text(s,52,191+i*62,58,ink,700)),
    description.map((s,i)=>text(s,56,324+i*33,22,dim)),
    legend.flatMap(([s,color],i)=>[dot(64,460+i*39,6,color),text(s,85,467+i*39,20,ink,500)]),
    tag(footer,56,643,accent),
  );
}

// Each parent rotates around the sun. The moon inherits Earth's transform.
{
  const planets = [
    // Orbit radius, body radius, phase, speed ratio, palette.
    [.86,.074,1.6,2.4,'#c0b5a8'], [1.24,.115,4.1,1.57,'#ffba6a'],
    [1.67,.14,.1,1,'#468dff'], [2.05,.097,3.4,.73,coral],
    [2.63,.278,5.1,.39,'#e99d65'], [3.34,.21,2.1,.27,'#f8d79c'],
    [4.01,.148,.7,.18,'#73f1e5'], [4.45,.146,3.78,.12,'#548dff'],
  ];
  const paths=planets.map(([r])=>({type:'line3',points:arc(r,128),color:'#344a64'}));
  const bodies=planets.map(([r,size,start,ratio,color],i)=>{
    const extras=[];
    if(i===2) extras.push(group([sphere(.038,ink,{x:.235})],{ry:mul(3.5,'t')}));
    if(i===4) for (const y of [-.08,0,.069]) {
      extras.push(tube(Math.sqrt(size*size-y*y),.016,y?'#eec08a':'#ab6044',{y,rx:pi/2}));
    }
    if(i===5) extras.push(group([tube(.32,.032,gold),tube(.386,.012,ink)],{rx:1.29,ry:.41}));
    return group([group([sphere(size,color,{roughness:.68}),...extras],{x:r})],
      {ry:add(start,mul(ratio,mul('rate','t')))});
  });
  plate('solar',1,'ASTRONOMY',gold,{rate:[1.3,.1,2.3,.05],incline:[.68,.45,1.25,.01]},[
    flat(halo(838,360,465,'#21488c',.37),
      {type:'particles',x:451,y:95,w:765,h:545,count:168,radius:1.25,speed:3,color:ink,opacity:.52},
      halo(838,360,161,'#ff7e2c',.37),halo(838,360,71,'#ffbc62',.91)),
    world(front(9.4,0),
      {type:'ambient',color:'#d5e3ff',intensity:1.16},
      {type:'point',color:'#ffe6c5',intensity:48},
      {type:'directional',x:3,y:5,z:4,color:'#ffffff',intensity:1.4},
      sphere(.554,'#ffb649',{unlit:true}),
      sphere(.51,'#ffedac',{unlit:true,z:.105}),
      group([...paths,...bodies],{rx:'incline',rz:0,ry:0}),
    ),
    notes(['The solar','system'],['Inner planets sweep through','their orbits faster than the','outer planets.'],
      [['Mercury to Mars',coral],['Jupiter and Saturn',gold],['Uranus and Neptune',sky]],'SCHEMATIC ORBITS    /    NOT TO SCALE',gold),
  ]);
}

// Rigid rod. The positive root fixes the slider to the upper guide.
{
  const theta='theta', px='pinX', py='pinY';
  const dy='rise', slider=add(py,dy);
  const angle=['atan2',px,dy];
  const metal={metalness:.42,roughness:.32}, steel='#86a8c8', dark='#28445e';
  const disc = (x,y,z,r,h,c) => cylinder(r,h,c,{...metal,x,y,z,rx:pi/2});
  const pin = (color,z) => group([
    disc(0,0,z,.306,.268,color),disc(0,0,z+.15,.197,.089,dark),
    disc(0,0,z+.207,.111,.048,ink),
  ]);
  const crank=group([
    disc(0,0,-.27,1.38,.34,dark),tube(1.34,.074,steel,{...metal,z:-.11}),
    group([box(.89,.156,.093,steel,{x:.865,z:-.068}),disc(1.214,0,.01,.065,.075,mint)],{repeat:8,rz:mul(tau/8,'i')}),
    disc(0,0,.023,.414,.234,steel),disc(0,0,.15,.252,.15,mint),
    box('throw',.405,.182,mint,{x:mul(.5,'throw'),z:.21,...metal}),
    disc('throw',0,.407,.23,.38,mint),
  ],{rz:theta});
  const rod=group([
    box(.33,2.87,.224,gold,{...metal}),box(.121,2.31,.056,'#a7601e',{z:.102}),
    group([pin(gold,.03)],{y:-1.44}),group([pin(gold,.03)],{y:1.44}),
  ],{x:mul(.5,px),y:add(py,mul(.5,dy)),z:.655,rz:angle});
  const piston=group([
    cylinder(.85,.72,steel,{...metal}),
    ...[-.22,0,.22].map(y=>cylinder(.866,.087,sky,{...metal,y})),
    cylinder(.902,.14,sky,{...metal,y:.4}),
    cylinder(.788,.07,ink,{...metal,y:.492}),
  ],{y:slider,z:-.14});
  const rails=[-1,1].map(sign=>group([
    box(.19,3.42,.47,dark,{...metal}),box(.045,3.38,.076,steel,{z:.247}),
    ...[-1,1].map(s=>box(.34,.215,.67,steel,{...metal,y:s*1.67})),
  ],{x:sign*1.005,y:3.11,z:-.15}));
  plate('assembly',2,'MECHANICS',mint,{rate:[3.14,.2,5,.02],throw:[1.01,.45,1.12,.01]},[
    flat(halo(835,356,389,'#185c7d',.47),
      line([[551,240],[551,460]],rule,2),
      dot(551,sub(350,mul(90,sub(slider,2.88))),7,sky),
      text('STROKE',551,498,14,dim,700,'center')),
    world(front(8.86,3.6),lights,group([group([crank,piston,rod,...rails],{y:-1.86})],
      {ry:add(.43,mul(.23,S(mul('t',1.3))))})),
    notes(['Slider','and crank'],['The rod links a rotating pin','to a piston that travels in','a straight line.'],
      [['Crank arm',mint],['Connecting rod',gold],['Piston',sky]],'STROKE LENGTH    /    TWICE THE THROW',mint),
  ],{bindings:[['theta',mul('t','rate')],['pinX',mul('throw',C(theta))],['pinY',mul('throw',S(theta))],
    ['rise',['sqrt',sub(2.88**2,sq(px))]]]});
}

// The history trace starts at precisely the current point's height.
{
  const x=268, y=406, r=162, px=add(x,mul(r,C('theta')));
  const history=seq(129,j=>[540+5*j,sub(y,mul(r,S(sub('theta',tau*j/128))))]);
  const labels=['Now','¼ turn ago','½ turn ago','¾ turn ago','1 turn ago'];
  plate('geometry',3,'TRIGONOMETRY',mint,{phase:[.13,0,1,.01],rate:[.25,0,.75,.01]},[
    flat(halo(260,y,301,'#005b82',.45),
      text('How a circle draws a wave',52,155,49,ink,700),
      text('The height of a rotating point traces a sine wave.',55,197,23,dim),
      tag('HEIGHT',1076,136,mint),text('{level}',1074,184,42,mint,600),
      seq(5,i=>line([[540+i*160,236],[540+i*160,576]],rule)),
      [y-r,y,y+r].flatMap((h,i)=>[line([[70,h],[467,h]],rule),line([[540,h],[1180,h]],rule),
        text(['+1','0','−1'][i],1219,h+7,18,dim,400,'right')]),
      line([[x,230],[x,581]],rule),ring(x,y,r,'#547998',2),
      group([dot(r,0,2.4,ink,{opacity:.66})],{x,y,repeat:24,rz:mul('i',tau/24)}),
      line([[x,y],[px,'tipY'],[px,y]],mint,3),
      line([[px,'tipY'],[540,'tipY']],gold,2),
      dot(x,y,5,ink),halo(px,'tipY',29,mint,.55),dot(px,'tipY',9,mint),
      line(history,mint,4),halo(540,'tipY',30,gold,.48),dot(540,'tipY',8,gold),
      labels.map((label,i)=>center(label,540+i*160,611,18,dim)),
      center('UNIT CIRCLE',x,611,16,dim,700),
      center('y = sin(θ)',x,653,24,mint,600),
      center('The curve follows the last full turn.',860,653,20,ink),
    ),
  ],{bindings:[['theta',mul(tau,add('phase',mul('rate','t')))],['level',S('theta')],['tipY',sub(y,mul(r,'level'))]]});
}

// Sample the analytic probability density. Bars are values, never sample counts.
{
  const x=664, y=568, step=135, scale=452;
  const at=v=>['/', ['exp',mul(-.5,sq(['/',sub(v,'mean'),'sigma']))],mul(Math.sqrt(tau),'sigma')];
  const curve=seq(193,i=>[x+step*(i-96)/24,sub(y,mul(scale,at((i-96)/24)))]);
  const height=mul(scale,at(['/',sub('i',32),8]));
  const bands=['#4989c8',mint];
  plate('distribution',4,'STATISTICS',sky,{mean:[.35,-1,1,.05],spread:[1,.9,1.2,.01]},[
    flat(
      text('A normal distribution',52,155,49,ink,700),
      text('A wider spread lowers the peak while the area stays at one.',55,197,22,dim),
      tag('MEAN',885,135,sky),text('{mean}',883,182,36,ink,600),
      tag('STD. DEVIATION',1046,135,mint),text('{sigma}',1044,182,36,ink,600),
      seq(4,i=>[line([[115,y-scale*.2*i],[1215,y-scale*.2*i]],rule),
        text((i*.2).toFixed(1),95,y-scale*.2*i+6,18,dim,400,'right')]).flat(),
      seq(9,i=>center(String(i-4),x+(i-4)*step,603,18,dim)),
      rect(sub('meanX',mul(step,'sigma')),240,mul(step*2,'sigma'),y-240,mint,{opacity:.055}),
      rect(sub(add(124,mul(16.875,'i')),6),sub(y,height),12,height,bands[0],{repeat:65,opacity:.8}),
      line(curve,bands[1],4),line([['meanX',241],['meanX',568]],gold,2),
      halo('meanX','peak',32,gold,.4),dot('meanX','peak',7,gold),
      dot(62,642,6,gold),text('Mean',81,649,19,ink),
      dot(203,642,6,mint),text('Probability density',221,649,19,ink),
      text('Shaded range    μ ± σ',1224,649,19,dim,500,'right'),
    ),
  ],{bindings:[['sigma',mul('spread',keys(.82,1.48,.82))],['meanX',add(x,mul(step,'mean'))],
    ['peak',sub(y,['/',scale,mul(Math.sqrt(tau),'sigma')])]]});
}

// Two opposite helices share the same rung. Relative pitch gives each link
// exactly the length and orientation between successive spheres.
{
  const radius=1.19, step=.289, delta=tau/10, steps=22;
  const dx=radius*(cos(delta)-1), dz=-radius*sin(delta);
  const length=Math.hypot(dx,dz,step);
  const place = (offset,stride,count) => {
    const j=add(offset,mul(stride,'i'));
    return {repeat:count,ry:mul(delta,j),y:mul(step,sub(j,(steps-1)/2))};
  };
  const strand = (name,angle,color)=> group([
    group([sphere(.152,color,{x:radius,metalness:.18})],place(0,1,steps)),
    group([{type:'use',component:name}],place(0,1,steps-1)),
  ],{ry:angle});
  const link = color=>[cylinder(.079,length,color,{x:radius+dx/2,y:step/2,z:dz/2,roughness:.39,
    rx:Math.atan2(dz,step),rz:Math.asin(-dx/length)})];
  const pair = (c1,c2) => [
    cylinder(.072,radius,c1,{x:-radius/2,rz:pi/2}),cylinder(.072,radius,c2,{x:radius/2,rz:pi/2}),
    sphere(.09,ink),
  ];
  plate('helix',5,'MOLECULAR FORMS',lilac,{rate:[1.34,-3,3,.02],tilt:[-.58,-.9,.9,.01]},[
    flat(halo(853,368,394,'#4e438e',.5),
      {type:'particles',x:465,y:90,w:720,h:530,count:116,radius:1.74,color:lilac,speed:9,opacity:.46}),
    world(front(9.32,1.6),lights,
      group([group([
        strand('chainA',0,mint),strand('chainB',pi,'#a281ff'),
        group(pair(gold,coral),place(0,2,steps/2)),group(pair(coral,gold),place(1,2,steps/2)),
      ],{ry:mul('rate','t')})],{rz:'tilt'})),
    notes(['The double','helix'],['Two strands wind around','a shared axis. Each rung','links opposite sides.'],
      [['Strand A',mint],['Strand B',lilac],['Paired units',gold]],'DNA    /    SCHEMATIC VIEW',lilac),
  ],{components:{chainA:link(mint),chainB:link('#a281ff')}});
}

// Two grids sample the same function, one shaded and one wireframe.
{
  const axis=k=>mul(sub(k,.5),6.4);
  const radius2=add(sq(axis('a')),sq(axis('b')));
  const z=mul(mul('height',['exp',mul(-.155,radius2)]),C(sub(mul('frequency',['sqrt',radius2]),mul(3.2,'t'))));
  const grid={columns:43,rows:43,point:[axis('a'),z,axis('b')]};
  const base=seq(9,i=>-3.2+i*.8).flatMap(v=>[
    {type:'line3',points:[[-3.2,-1.86,v],[3.2,-1.86,v]],color:rule},
    {type:'line3',points:[[v,-1.86,-3.2],[v,-1.86,3.2]],color:rule},
  ]);
  const camera={type:'perspective',fov:38,tx:-2.95,ty:-.54,x:-2.95,y:add(9,mul(1.5,S(mul(.95,'t')))),z:14};
  plate('surface',6,'MATHEMATICS',sky,{frequency:[4.2,2,6,.1],height:[1.57,.25,1.8,.01]},[
    flat(halo(863,327,390,'#1e537c',.47)),
    world(camera,lights,group([
      ...base,{type:'surface',grid,color:'#1365b5',roughness:.44,metalness:.24},
      {type:'surface',grid,color:'#74f9ed',wireframe:true,opacity:.56,unlit:true,y:.016},
    ],{ry:add(.35,mul(.22,'t'))})),
    notes(['Radial','waves'],['Each crest travels out from','the center. Its height falls','as the radius increases.'],
      [['Height field',sky],['Sampling grid',mint]],'43 × 43    /    PARAMETRIC MESH',sky),
  ]);
}

// The routed markers follow the two branch paths, then rejoin at the encoder.
{
  const card = (x,y,title,detail,color)=>group([
    rect(-99,-43,198,86,'#112339',{corner:16,stroke:color,lineWidth:1.5}),
    center(title,0,-3,23,ink,700),center(detail,0,23,16,dim),
  ],{x,y});
  const branch = (y,title,detail,color,decision,offset) => {
    const edge = y<400?-1:1;
    const points=[[438,400+edge*75],[438,y],[1020,y],[1020,400],[1028,400]];
    const bend = y-edge*26;
    const phase=['mod',add(mul('t','rate'),offset),1];
    const marker=(start,end)=>['clamp',['/',sub(phase,start),end-start],0,1];
    const xx=add(438,mul(582,marker(.22,.78)));
    const yy=add(400,mul(y-400,sub(marker(0,.22),marker(.78,1))));
    return [
      line([points[0],[438,bend],[438,y,438,y,464,y],[994,y],[1020,y,1020,y,1020,bend],[1020,400]],color,2,{opacity:.58}),
      tag(decision,487,y-14,color),halo(xx,yy,22,color,.82),dot(xx,yy,7,color),dot(xx,yy,3,ink),
      line([[609,y-6],[616,y],[609,y+6]],color,3),card(733,y,title,detail,color),
    ];
  };
  plate('flow',7,'SYSTEMS',mint,{rate:[.59,.1,1.5,.01]},[
    flat(text('Can we reuse this frame?',52,155,49,ink,700),
      text('A matching cache key skips the drawing step.',55,197,22,dim),
      line([[258,400],[338,400]],sky,2),line([[317,394],[325,400],[317,406]],sky,3),
      card(155,400,'Request','One frame',sky),
      branch(288,'Read frame','Cached pixels',mint,'HIT',0),
      branch(530,'Draw frame','Store new pixels',gold,'MISS',.5),
      line([[1020,400],[1037,400]],dim,2),dot(1020,400,6,ink),
      card(1130,400,'Encode','Video stream',lilac),
      line([[438,320],[544,400],[438,480],[332,400]],ink,1.5,{closed:true,color:'#122a40'}),
      center('Cache',438,394,23,ink,700),center('match?',438,422,23,ink,700),
      tag('CACHE KEY',56,641,mint),text('Source revisions, frame, blend weights and renderer',186,642,20,dim),
    ),
  ]);
}
