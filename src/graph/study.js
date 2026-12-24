// Portrait study. Distances are in head space, with the camera along +Z.
// Loft the temple, nasal bridge, lip shelf and jaw into one deforming surface.
const mul=(a,b)=>['*',a,b],sum=(a,b)=>['+',a,b],round=x=>+x.toFixed(5);
const bead=(x,y,z,sx,sy,sz,color,extra={})=>({type:'sphere',x,y,z,sx,sy,sz,color,...extra});
const bands=[
 [.49,.005,.005,-.051],[.465,.137,.162,-.043],[.412,.241,.255,-.036],
 [.34,.299,.318,-.026],[.269,.326,.348,-.012],[.19,.333,.364,-.012],
 [.115,.333,.374,-.014],[.072,.332,.371,-.012],[.035,.329,.362,-.009],
 [.004,.328,.359,-.006],[-.026,.331,.356,-.002],[-.052,.329,.355,.002],
 [-.078,.326,.35,.004],[-.109,.319,.335,.009],[-.137,.308,.317,.019],
 [-.163,.301,.306,.026],[-.2,.283,.289,.04],[-.225,.269,.275,.052],
 [-.247,.253,.258,.062],[-.272,.235,.244,.076],[-.313,.202,.218,.092],
 [-.35,.155,.181,.116],[-.375,.103,.111,.172],[-.389,.055,.061,.199],[-.396,.004,.004,.205]];
function face(skin,soft){
  const columns=soft?47:57,points=[];
  for(const [y,r,d,z] of bands)for(let i=0;i<columns;i++){
    const q=(2*i/(columns-1)-1),a=Math.PI*(.48*q+.52*q**3);
    const x=r*Math.sin(a),c=Math.cos(a);
    const f=(u,v,w,h)=>Math.exp(-(((Math.abs(x)-u)/w)**2+((y-v)/h)**2));
    const relief=soft?.041*f(.18,-.086,.14,.094)-.027*f(.135,.007,.119,.059)+.014*f(.142,.105,.127,.06)+.022*f(0,-.028,.042,.079)+.035*f(0,-.095,.049,.033)+.022*f(0,-.191,.15,.061):.026*f(.19,-.071,.118,.087)-.036*f(.143,.03,.082,.047)
      +.019*f(.14,.087,.126,.043)+.051*f(0,-.022,.041,.129)
      +.061*f(0,-.092,.046,.042)+.042*f(.045,-.11,.027,.023)
      +.022*f(0,-.191,.145,.056)+.022*f(0,-.307,.101,.045);
    const cheek=c>.3&&y<.02&&y>-.18&&Math.abs(x)>.086?sum(y,mul(round(.014*f(.17,-.08,.073,.081)),'smile')):y;
    const jaw=y<-.154&&c>.19?sum(y,mul(round(-.036*Math.min(1,(-y-.154)*7)*c),'open')):cheek;
    points.push([round(x),jaw,round(z+c*(d+(c>0?relief:0)))]);
  }
  return {type:'surface',columns,points,color:skin,material:'complexion'};
}
function stripe(points,color,columns,roughness=.68){
  return {type:'surface',points,columns,color,roughness};
}
function wisps(side,h){
 const locks=[];
 // Fan tapered ribbons over the crown and down the temple, following the head.
 for(let j=0;j<10;j++){
  const fringe=j<6,k=fringe?j/5:(j-6)/3,points=[];
  for(const edge of [-1,1])for(let n=0;n<11;n++){
   const u=n/10,v=1-u,t=Math.sin(Math.PI*u);
   const width=(j%3===0?.016:.003)*t**.72*edge;
   const x=fringe?-.052*v*v+side*(.318*2*u*v+(.312+.025*k)*u*u):side*(.282+.047*t+.027*k);
   const y=fringe?.493*v*v+(.451-.13*k)*2*u*v+(.15+.06*k)*u*u:.263-u*(.44+.087*k);
   const z=fringe?.126*v*v+(.568-.038*k)*2*u*v+(.165-.05*k)*u*u:.232-.078*k-.118*u+.025*t;
   points.push([round(x+(fringe?width*u:width)),round(y+(fringe?width*v*side:0)),round(z)]);
  }
  const hair=stripe(points,j%3===0?h:j%2?'#774230':'#58272a',11,.54);
  if(j%3===0)hair.material='locks';
  locks.push(hair);
 }
 return locks;
}
function friendlyEye(s,o){
 const x=s*.137,y=-.001,dx=sum(x,mul(.013,'look'));
 const parts=[];
 for(const layer of [0,1,2]){
  const points=[];
  for(const edge of [-1,1])for(let i=-7;i<=7;i++){
   const a=i/7,v=1-a*a,arch=Math.sqrt(v);
   const z=layer===2?.35-.049*a-.025*a*a:.35-.044*a-.029*a*a;
   const ordinate=layer===2?sum(.096+.035*v+edge*.011*arch,mul(.018-.013*a,'brow')):
     sum(y+a*.007+(layer?edge*.006*arch:0),mul((!layer&&edge<0?-.057:.07)*arch,'lid'));
   points.push([round(x+s*.093*a),ordinate,round(z+(layer===1?.004:0))]);
  }
  parts.push(stripe(points,[ '#fff2e1','#301724',o.hairColor][layer],15));
 }
 const disc=(shift,dy,depth,w,h,color,extra)=>bead(sum(dx,shift),sum(y,mul(dy,'lid')),
  sum(depth-s*shift*.48,mul(-s*.0063,'look')),w,mul(h,'lid'),.004,color,{ry:s*.46,...extra});
 return [...parts,disc(0,.001,.353,.061,.057,'#3c2020'),disc(0,.002,.357,.055,.054,o.eyes),
   disc(0,.009,.361,.041,.045,'#201624'),disc(-.016,.029,.366,.015,.014,'#fff8ea',{unlit:true}),
   disc(.022,-.018,.366,.007,.007,'#ffdea6',{unlit:true})];
}
function eye(s,o){
  const parts=[],x=s*.139,white='#e7d9c6',dark='#241719';
  const dx=sum(x,mul(.013,'look')),y=.026;
  // Keep the cornea tangent to the orbital surface as the pupil tracks.
  const eyeDepth=base=>sum(base,mul(-s*.0065,'look'));
  for(const row of [0,1,-1,2]){
    const points=[];
    for(const t of [-1,1])for(let i=-9;i<=9;i++){
      const u=i/9,h=1-u*u;
      const height=row===2?sum(.096+.033*h+.008*u,mul(.025-.018*u+.006*s,'brow')):
        sum(y+.007*u,mul((row||t)*(row===-1||(!row&&t<0)?.024:.034)*h,'lid'));
      const offset=row===2?t*(.002+.008*h)*(1-.5*u):t*(row===1?.0045:row===-1?.002:0);
      const z=row===2?.345-.056*u-.018*u*u:.335-.036*u-.025*u*u;
      points.push([round(x+s*u*(row===2?.105:.076)),sum(height,round(offset)),round(z+(row===1?.002:0))]);
    }
    parts.push(stripe(points,row===2?o.hairColor:row===0?white:row===1?dark:'#965541',19));
  }
  parts.push(bead(dx,y,eyeDepth(.336),.023,mul(.023,'lid'),.004,o.eyes,{ry:s*.44,roughness:.31}),
    bead(dx,y,eyeDepth(.340),.011,mul(.014,'lid'),.003,'#171317',{ry:s*.44}),
    bead(sum(dx,-.009),sum(y,mul(.011,'lid')),eyeDepth(.344+s*.004),.004,mul(.004,'lid'),.002,'#fffbea',{unlit:true}));
  return parts;
}
function mouth(soft){
  const out=[];
  for(const row of [0,1,-1]){
    const points=[];
    for(const t of [-1,1])for(let i=-9;i<=9;i++){
      const u=i/9,h=1-u*u;
      const y=sum(sum(-.197-.004*h,mul( .024*u*u+.004*u,'smile')),mul((row||t)>0?.01*h:-.047*h,'open'));
      const edge=soft?.008*h:row===1?.013*h*(1+.61*Math.sin(6*Math.abs(u))):.021*h;
      points.push([round(u*(soft?.088:.114)),sum(y,round((row+t)*edge/2)),round(.36-.026*u*u+(row?.004:0))]);
    }
    out.push(stripe(points,row===1?(soft?'#bd6158':'#994b43'):row?'#cf7565':'#57252c',19,.5));
  }
  return out;
}
export function study(o){
  const {skin,hairColor:h}=o;
  const soft=o.face==='round';
  const nodes=[face(skin,soft),...mouth(soft)];
  for(const s of [-1,1]){
    if(soft){
      nodes.push(...friendlyEye(s,o),...wisps(s,h));
      for(let i=0;i<4;i++){
        const x=.153+.019*i;
        nodes.push(bead(x*s,-.079+.009*Math.sin(i*7),.031+Math.sqrt(.326**2-x*x)*1.08,.004,.003,.005,'#b35d42'));
      }
    }else nodes.push(...eye(s,o),bead(.031*s,-.115,.399,.013,.005,.009,'#693124'));
    nodes.push(
      bead(.329*s,-.049,-.015,.048,.092,.061,skin),bead(.348*s,-.045,.023,.024,.055,.017,'#a95741'),
      bead(.342*s,-.128,.018,.014,.021,.018,o.scarf,{material:'brass'}));
    if(o.glasses)nodes.push({type:'torus',x:.144*s,y:.021,z:.409,radius:.115,tube:.007,sy:.79,color:'#36251e'});
    for(let i=0;i<4;i++){
      const j=i/3;
      nodes.push(bead(s*(.319+.016*j),.059-.072*j,-.103-.029*j,.071,.198+j*.125,.171,h,
       {material:'locks',rz:sum(-s*.11,mul(.026,['sin',sum(i,['*',2.6,'t'])]))}));
      nodes.push(bead(s*(.142+.036*j),.352-.05*j,.19-.025*j,.203,.101,.146,h,
        {material:'locks',rz:-s*(.48+.15*j)}));
    }
    nodes.push(bead(s*.305,.142,.115,.041,.185,.058,h,{material:'locks',rz:-s*.21}));
  }
  nodes.push(bead(0,.275,-.072,.366,.271,.404,h,{material:'locks'}),
    bead(0,.02,-.251,.341,o.hair==='bob'?.57:.434,.212,h,{material:'locks'}));
  if(o.hair==='bun')nodes.push(bead(.025,.313,-.409,.191,.183,.174,h,{material:'locks'}));
  if(o.hair==='curls')for(let i=0;i<21;i++)nodes.push(bead(.331*Math.sin(i*2.4),.265+.097*Math.sin(i*4),.32*Math.cos(i*2.4)-.074,.094,.113,.113,h,{material:'locks'}));
  if(o.beard)nodes.push(bead(0,-.298,.088,.217,.14,.219,h,{material:'locks'}));
  if(o.glasses)nodes.push(bead(0,.036,.403,.041,.008,.008,h));
  return [{type:'group',sx:o.face==='round'?.635:o.face==='long'?.478:.518,sy:soft?.523:.577,sz:.546,children:nodes}];
}
export function tailoring(o,bone){
  const spine=bone('spine'),coat=o.coat;
  bone('head').offset=[0,1.088,.006];
  spine.children=[bead(0,.83,0,.081,.181,.084,o.skin),
    bead(0,.59,0,.322*o.build,.156,.147,coat,{material:'wool'}),
    bead(0,.483,0,.301*o.build,.236,.181,coat,{material:'wool'}),
    {type:'cylinder',radius:.262*o.build,top:.302*o.build,height:.507,y:.351,sz:.653,material:'wool'},
    {...bead(0,.737,0,.142,.047,.127,o.scarf),roughness:.86}];
  for(const s of [-1,1]){
    spine.children.push(bead(s*.087,.555,.159,.052,.212,.032,coat,{material:'wool',rz:-s*.42}),
      bead(s*.092,.71,.094,.066,.064,.028,o.scarf,{rz:s*.42}));
  }
  if(o.face==='round'){
    spine.children.push({type:'torus',rx:Math.PI/2,y:.751,radius:.131,tube:.04,sy:.85,material:'ribbing'});
    for(const sign of [-1,1]){
      spine.children.push(bead(sign*.114,.563,.195,.003,.19,.002,o.scarf,{rz:-sign*.42}));
      for(let i=0;i<6;i++)spine.children.push(bead(sign*(.019+i*.011),.688-i*.025,.196,.003,.007,.003,'#efd59a',{rz:-sign*.42}));
    }
  }
  for(let i=0;i<5;i++)spine.children.push(bead(0,.18+.091*i,.188,.014,.014,.009,o.scarf,{material:'brass'}));
}

