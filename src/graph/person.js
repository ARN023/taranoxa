import {animeHead,animatePortrait} from './anime.js';
import {study,tailoring} from './study.js';
import {fringe,lips} from './portrait.js';
import {fitSkeleton} from './anatomy.js';
import {fields} from '../scene/spec.js';

export const personGuide={
  natural:'boolean, adult proportions and articulated face',sculpted:'boolean, lofted cheek, jaw and eye socket surface',hair:['crop','bob','curls','bun'],face:['oval','round','long','anime'],outfit:['jacket','knit','shirt'],
  expression:['neutral','smile','surprise','thoughtful','concern'],gesture:['rest','wave','point','present','explain'],
  color:['skin','hairColor','eyes','coat','scarf','pants','shoes'],
  pitch:[-.45,.45],height:[.85,1.18],build:[.8,1.2],gaze:[-1,1]
};
const defaults={natural:false,hair:'crop',face:'oval',outfit:'jacket',skin:'#bc7756',hairColor:'#362137',eyes:'#334845',
  coat:'#0d7375',scarf:'#ffc25c',pants:'#32344d',shoes:'#592c28',sculpted:false,glasses:false,beard:false,
  pitch:0,height:1,build:1,gaze:0,gesture:'rest',expression:'neutral',speak:false};
export function person(input={}){
  fields(input,Object.keys(defaults),'person');
  const o={...defaults,...input};
  for(const [k,v] of Object.entries(o)){
    const domain=personGuide[k];
    const ok=typeof defaults[k]==='boolean'?typeof v==='boolean':
      typeof defaults[k]==='number'?Number.isFinite(v)&&v>=domain[0]&&v<=domain[1]:
      domain?domain.includes(v):typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
    if(!ok)throw Error('Invalid person '+k);
  }
  if(o.face==='anime')o.natural=true;
  return o;
}
const add=(a,b)=>['+',a,b],mul=(a,b)=>['*',a,b],osc=r=>['sin',mul(r,'t')];
const ball=(x,y,z,sx,sy,sz,color,more)=>({type:'sphere',x,y,z,sx,sy,sz,color,...more});
const loop=(x,y,z,radius,tube,color)=>({type:'torus',x,y,z,radius,tube,color});
const key=keys=>({keys,ease:'smooth'});
const dark='#291929',milk='#ffeed8';

// Cross-sections run from crown to chin. The seam lies behind the ears.
// Bake rounded coordinates once so the standard graph surface stays portable.
function contour(skin){
  const points=[],columns=39;
  for(const [y,w,d,center] of [
    [.46,.002,.002,-.02],[.39,.24,.24,-.03],[.29,.332,.295,-.018],
    [.19,.369,.35,-.008],[.11,.378,.367,0],[.043,.382,.37,0],
    [-.022,.376,.371,.001],[-.092,.366,.362,.012],[-.15,.342,.34,.025],
    [-.21,.323,.319,.044],[-.275,.283,.285,.063],[-.34,.219,.232,.09],
    [-.396,.125,.14,.123],[-.415,.002,.002,.125]]){
    for(let k=0;k<columns;k++){
      const a=Math.PI*(2*k/(columns-1)-1),x=w*Math.sin(a);
      const feature=(cx,cy,rx,ry)=>Math.exp(-(((Math.abs(x)-cx)/rx)**2+((y-cy)/ry)**2));
      const relief=.035*feature(.2,-.1,.12,.075)-.028*feature(.14,.022,.092,.066)
        +.024*feature(.12,.113,.13,.05)+.036*feature(0,-.041,.05,.085);
      points.push([x,y,center+d*Math.cos(a)+relief*Math.max(0,Math.cos(a))].map(v=>+v.toFixed(5)));
    }
  }
  return {type:'surface',columns,points:points.map(([x,y,z])=>{
    if(y>-.07||z<.11)return [x,y,z];
    const jaw=Math.min(1,(-y-.07)*3.6),cheek=Math.exp(-((Math.abs(x)-.19)**2+(y+.104)**2)/.009);
    return [x,add(y,add(mul(-.029*jaw,'open'),mul(.016*cheek,'smile'))),add(z,mul(.014*cheek,'smile'))];
  }),color:skin,roughness:.79};
}

function portrait(o){
  const {skin,hairColor:h,hair,eyes,face}=o;
  const head=[
    ball(0,.014,0,.381,.443,.37,skin,{roughness:.78}),
    ball(0,-.112,.047,.341,.308,.326,skin),
    ball(0,-.065,.39,.048,.049,.052,skin,{roughness:.66}),
    ball(0,.264,-.059,.403,.265,.381,h),
    ball(-.118,.294,.225,.257,.114,.152,h,{rz:.22}),
    ball(.224,.26,.201,.158,.118,.136,h,{rz:-.54})
  ];
  if(o.sculpted){
    head.splice(0,2,contour(skin));
    head[0].material='complexion';
    head[1].roughness=.78;
    head[1].sx=.042;head[1].sy=.039;
    head.push(ball(0,-.018,.373,.031,.069,.029,skin,{roughness:.8,rx:-.29}));
    if(hair!=='curls')head.push(...fringe(h));
    head.splice(3,2);
  }
  if(hair==='bun'||hair==='bob')head.push(ball(0,.053,-.204,.43,hair==='bob'?.54:.4,.32,h));
  if(hair==='bun')head.push(ball(.048,.489,-.192,.221,.224,.218,h));
  if(hair==='curls')for(let j=0;j<14;j++){
    const a=j*2.4;
    head.push(ball(.339*Math.cos(a),.29+.082*Math.sin(3*a),.287*Math.sin(a)-.033,.152,.15,.156,h));
  }
  if(o.beard)head.push(ball(0,-.261,.101,.299,.202,.259,h));
  for(const s of [-1,1]){
    const x=s*.147;
    // Soft ear inset, tapered flyaways, upper lid and a second catchlight.
    head.push(ball(s*.394,-.04,.049,.032,.062,.017,'#ac5043',{opacity:.45}),
      ball(x,add(.011,mul( .051,'lid')),.366,.078,.006,.014,h,{ry:s*.27,rz:s*.078}),
      ball(add(x+.017,mul(.022,'look')),add(.014,mul(-.021,'lid')),.395,.006,mul(.007,'lid'),.006,milk,{unlit:true}));
    if(hair==='bun'||hair==='bob'){
      for(let k=0;k<3;k++)head.push(ball(s*(.306+.014*k),.117-.025*k,.186-.024*k,.021,.135+.03*k,.035,h,
        {rz:add(s*.32,mul(.044,osc(3.25+k*.14))),roughness:.57}));
    }
    head.push(ball(.367*s,-.034,0,.072,.099,.066,skin),
      ball(.334*s,.122,.043,.066,hair==='bob'?.346:.128,.152,h,{rz:-s*.09}),
      ball(x,.013,.333,.083,mul(.062,'lid'),.044,milk),
      ball(add(x,mul(.022,'look')),.014,.364,.047,mul(.054,'lid'),.026,eyes,{roughness:.23}),
      ball(add(x,mul(.022,'look')),.016,.381,.028,mul(.038,'lid'),.018,dark),
      ball(add(x-.012,mul(.022,'look')),add(.014,mul(.026,'lid')),.397,.012,mul(.014,'lid'),.008,'#ffffff',{unlit:true}),
      ball(x,add(.122,mul(s===1?.053:.037,'brow')),.352,.082,.012,.022,h,{ry:s*.31,rz:mul(s*.24,'brow')}),
      ball(s*.209,add(-.096,mul(.014,'smile')),.317,.067,.026,.008,'#a04b3d',{ry:s*.56,opacity:o.sculpted?0:.19}));
    if(o.glasses)head.push(loop(x,.012,.408,.121,.012,dark),
      ball(s*.293,.024,.221,.014,.012,.206,dark,{ry:-s*.2}));
    if(o.outfit==='jacket')head.push(ball(.364*s,-.119,.04,.017,.034,.022,o.scarf));
  }
  for(const s of [-1,1]){
    head.push(ball(s*.025,-.091,.408,.011,.006,.006,'#73372e',{opacity:.8}));
    for(let j=0;j<5;j++){
      const x=.173+j*.018;
      head.push(ball(s*x,-.078-.012*Math.sin(j*3.7),.334-(x-.17)*.67,.006,.005,.006,'#8d462f',{opacity:.64}));
    }
    if(!o.glasses)continue;
    head.push(ball(s*.142,.014,.407,.113,.116,.009,'#b3d8df',{opacity:.088,roughness:.15}));
  }
  for(const n of head)if(n.color===h&&n.type==='sphere'&&typeof n.sy==='number'&&n.sy>.09)n.material='locks';
  if(o.glasses)head.push(ball(0,.026,.403,.032,.01,.012,dark));
  const lip=[];
  for(const s of [1,-1])for(let j=-6;j<=6;j++){
    const u=j/6,edge=Math.sqrt(1-u*u);
    const y=add(add(-.184,mul(u*u*.045,'smile')),mul(edge*s,add(.009,mul(.034,'open'))));
    lip.push([.095*u,y,.383-.011*u*u]);
  }
  if(o.sculpted)head.push(...lips());
  else head.push({type:'surface',columns:13,points:lip,color:'#4d1d25',roughness:.82});
  return [{type:'group',sx:face==='round'?1.09:face==='long'?.92:1,sy:face==='round'?.94:face==='long'?1.08:1,children:head}];
}

// Customize the existing walk rig. Keep socket names for gaze, approach and reach.
export function dress(base,input,speech){
  if(speech!==undefined&&(!Array.isArray(speech)||speech.length<2||speech.length>32||
      !speech.every(v=>Number.isFinite(v)&&v>=0&&v<=1)))throw Error('Expected 2..32 speech weights');
  const envelope=speech?key(speech.map((v,i)=>[i/(speech.length-1),v])):1;
  const o=person(input),{rig,bindings}=base;
  const bone=name=>rig.bones.find(b=>b.name===name);
  const {skin,coat,scarf,gesture:g,expression:e}=o;
  const [smile,brow,open,tilt]={neutral:[0,0,0,0],smile:[1,.24,.27,.085],
    surprise:[0,1,1,-.1],thoughtful:[-.15,.52,.06,.19],concern:[-.62,-.58,.08,-.13]}[e];
  const cue=o.natural?key([[0,.12],[.12,.18],[.31,1],[.49,.82],[.65,.91],[.94,.62],[1,.61]]):key([[0,0],[.09,.38],[.21,1],[.8,1],[1,.72]]);
  bindings.push(['feeling',cue],['smile',o.natural&&o.face==='round'?add(e==='concern'?0:.35,mul(.68*smile,'feeling')):mul(smile,'feeling')],['brow',mul(brow,'feeling')],
    ['lid',mul('blink',add(.91,add(mul(.21,'brow'),mul(-.092,'smile'))))],['look',['clamp',add(o.gaze,add(mul(.082,osc(1.7)),key([[0,-.13],[.23,-.13],[.265,.11],[.7,.11],[.742,-.04],[1,0]]))),-1,1]],
    ['open',add(mul(open,'feeling'),o.speak||speech?mul(mul(.47,envelope),['abs',add(osc(16),mul(.39,osc(29)))]):0)],
    ['pose',key([[0,0],[.11,-.06],[.3,1],[.61,.93],[.8,1],[1,0]])]);
  rig.sx=rig.sy=rig.sz=o.height;
  rig.bones=rig.bones.filter(b=>!['knot','ribbon','fringe'].includes(b.name));
  rig.skins.length=4;
  base.materials={locks:{color:o.hairColor,roughness:.71,sheen:.32,texture:{type:'filament',tile:[3,1],accent:'#76594a'},bump:.002},brass:base.materials.brass,wool:{color:coat,roughness:.82,sheen:.19,texture:{type:'weave',tile:[6,4],accent:'#bbb7bf'}},
    trouser:{color:o.pants,roughness:.87},boot:{color:o.shoes,roughness:.52,clearcoat:.16}};
  if(o.sculpted||o.natural)base.materials.complexion={color:skin,roughness:.71,sheen:.21,texture:{type:'dermis',tile:[1,1],accent:'#f5ac89'}};
  if(o.natural&&['round','anime'].includes(o.face)){
    Object.assign(base.materials.wool,{bump:.004,sheen:.34,texture:{type:'weave',tile:[3,2],accent:'#53475c'}});
    base.materials.ribbing={color:scarf,texture:{type:'weave',tile:[6,2],accent:'#a67247'},roughness:.78,bump:.003};
    base.materials.complexion.bump=.00065;
  }
  const hips=bone('hips'),spine=bone('spine'),head=bone('head');
  hips.children=[ball(0,.052,0,.295*o.build,.175,.215,o.pants)];
  spine.rotation[0]=add(mul(.024,osc(2.8)),mul(e==='surprise'?-.082:e==='thoughtful'?.065:.014,'feeling'));
  spine.rotation[2]=add(mul(.021,osc(2)),mul(.035,'stepSwing'));
  spine.children=[ball(0,.398,0,.329*o.build,.46,.23,coat,{material:'wool'}),
    {type:'cylinder',radius:.296*o.build,top:.314*o.build,height:.47,y:.32,sz:.717,material:'wool'},
    ball(0,.835,0,.14,.21,.135,skin),
    {...loop(0,.781,0,.16,.046,scarf),rx:Math.PI/2}];
  if(o.outfit==='jacket')for(const side of [-1,1]){
    spine.children.push(ball(side*.168,.341,.173,.026,.31,.031,coat,{material:'wool',rz:-side*.096}));
    for(const y of [.225,.277])spine.children.push(ball(side*.197,y,.15,.085,.009,.024,coat,{material:'wool',rz:side*.21,ry:side*.46}));
  }
  if(o.outfit==='jacket')spine.children.push(ball(0,.47,.196,.125,.363,.048,milk));
  if(o.outfit!=='knit')for(const s of [-1,1])spine.children.push(ball(s*.135,.609,.211,.061,.189,.049,scarf,{rz:-s*.44}));
  for(const y of [.22,.34,.46])if(o.outfit!=='knit')spine.children.push(ball(0,y,.249,.02,.02,.012,o.outfit==='jacket'?dark:scarf));
  for(const y of [.13,.16])spine.children.push({...loop(0,y,0,.295,.012,coat),rx:Math.PI/2,sx:o.build,sy:.72,material:'wool'});
  head.offset=[0,1.206,.012];
  // A head turn trails the quicker gaze change. Positive pitch looks up.
  const follow=key([[0,-.051],[.26,-.051],[.43,.049],[.74,.049],[1,0]]);
  head.rotation=[add(-o.pitch,add(mul(-.072,'brow'),mul(.021,osc(3.7)))),
    add(add(mul(.32,o.gaze),follow),mul(-.37,'heading')),mul(tilt,'feeling')];
  head.children=o.face==='anime'?animeHead(o):o.natural?study(o):portrait(o);
  if(o.natural){
    tailoring(o,bone);
    head.rotation[1]=add(head.rotation[1],key([[0,0],[.23,0],[.38,.095],[.7,.078],[.88,-.036],[1,-.042]]));
    head.rotation[2]=mul(.38,head.rotation[2]);
    head.rotation[0]=add(head.rotation[0],mul(.029,'open'));
    if(o.face==='anime')animatePortrait(o,base,bone);
  }
  for(const [j,s,side] of [[0,1,'L'],[2,-1,'R']]){
    const shoulder=bone('shoulder'+side),elbow=bone('elbow'+side),hand=bone('hand'+side);
    delete bone('ear'+side).children;
    if(o.natural)rig.skins[j+1].radii=[.105,.083,.061];
    rig.skins[j].material='trouser';rig.skins[j].radii=o.natural?[.112,.096,.078]:[.135,.113,.091];
    if(!o.natural)rig.skins[j+1].radii=[.121,.096,.077];
    shoulder.offset=[s*(o.natural?.269:.312)*o.build,o.natural?.629:.657,0];
    shoulder.children=[ball(0,0,0,o.natural?.106:.12,o.natural?.105:.125,o.natural?.112:.129,coat,{material:'wool'})];
    elbow.offset[1]=-.36;hand.offset[1]=-.305;
    hand.children=[ball(0,-.065,.004,.084,.126,.075,skin),ball(-s*.066,-.058,.056,.042,.065,.043,skin)];
    hand.children.push({...loop(0,.025,0,.078,.016,scarf),rx:Math.PI/2});
    for(let k=0;k<4;k++)hand.children.push(ball(s*(k-1.5)*.034,-.14,.017,.021,.064-.006*Math.abs(k-1),.038,skin,{rz:s*(k-1.5)*.083}));
    if(o.face==='anime'){
      for(const part of hand.children)if(part.type==='sphere')part.unlit=true;
      Object.assign(hand.children[0],{sy:.087,sx:.071,sz:.048,y:-.062});
      Object.assign(hand.children[1],{x:-s*.071,y:-.074,rz:-s*.56,sx:.019,sz:.025});
      for(let i=0;i<4;i++)Object.assign(hand.children[i+3],{
        y:-.157,x:s*(i-1.5)*.033,sx:.015,sz:.019,rz:s*(i-1.5)*.164,
        sy:[.056,.069,.061,.044][i]});
    }
    const active=s===1&&g!=='rest'||s===-1&&g==='explain';
    if(active){
      const point=g==='point',wave=g==='wave',both=g==='explain';
      const amp=both?add(.53,mul(s*.34,osc(3.3))):1;
      const weight=mul('pose',amp);
      shoulder.rotation=[mul(-.38,weight),0,mul(s,add(.17,mul(point?1.58:wave?1.38:.69,weight)))];
      elbow.rotation=[add(-.24,mul(point?0:wave?.11:-.81,weight)),0,mul(s,mul(wave?add(1.55,mul(.34,osc(10))):point?.04:.87,weight))];
      if(o.face==='anime'&&wave){
        shoulder.rotation=[mul(-.27,weight),0,mul(s,add(.15,mul(.92,weight)))];
        // Fold the forearm first and release it after the shoulder descends.
        const fold=key([[0,0],[.08,.02],[.18,.88],[.29,1],[.6,.98],[.8,1],[.936,.9],[1,.2]]);
        elbow.rotation=[mul(-.44,weight),0,mul(s,mul(add(2.29,mul(.16,osc(10))),fold))];
      }
      if(point)hand.children.push(ball(0,-.189,0,.029,.107,.033,skin));
    }
  }
  return fitSkeleton(base,'human',g);
}
