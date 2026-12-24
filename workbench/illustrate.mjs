// Small, data-only visual vocabulary for director beats. Coordinates are in the native 720p plane.
// All motion, paths, colors and type are ordinary graph/1 nodes, also editable in the studio.
const add=(x,y)=>['+',x,y],mul=(x,y)=>['*',x,y];
const drift=(start,delta)=>add(start,mul('u',delta));
const wave=(amp,freq,phase=0)=>mul(amp,['sin',add(mul('u',freq),phase)]);
const rect=(x,y,w,h,color,props={})=>({type:'rect',x,y,w,h,color,...props});
const disc=(x,y,radius,color,props={})=>({type:'circle',x,y,radius,color,...props});
const path=(points,color,props={})=>({type:'path',points,color,...props});
const line=(points,stroke,lineWidth=2,opacity=1)=>path(points,'none',{stroke,lineWidth,opacity});
const group=(children,props)=>({type:'group',children,...props});
const text=(x,y,value,size,color,weight=500)=>({type:'text',text:value,x,y,color,size,weight,align:'center'});
const gradient=(h,...colors)=>({line:[0,0,0,h],stops:colors.map((c,i)=>[i/(colors.length-1),c])});
const set=(count,make)=>Array.from({length:count},(_,i)=>make(i));

function lines(value,max){
  const rows=[''];
  for(const word of value.split(/\s+/)){
    const i=rows.length-1;
    if(rows[i]&&rows[i].length+word.length+1>max)rows.push(word);
    else rows[i]+=(rows[i]?' ':'')+word;
  }
  return rows;
}
function words(shot,n,ratio,ink,bright,accent){
  const width=ratio==='9:16'?362:ratio==='1:1'?638:1080;
  let size=ratio==='9:16'?21:30;
  const units=s=>[...s].reduce((v,c)=>v+(/[iI.,!' :l]/.test(c)?.31:/[MW@]|[^\x00-\x7F]/.test(c)?1:.65),0);
  let rows;
  while(size>=10){
    rows=lines(shot.notes,Math.floor(width/(size*.56)));
    if(rows.length*size*1.2<=108&&rows.every(s=>units(s)*size<width))break;
    size--;
  }
  if(size<10)throw Error('Gunakan kalimat lebih pendek atau tambahkan spasi pada bagian '+(n+1)+'.');
  const titleSize=Math.min(ratio==='9:16'?31:47,Math.floor(width/units(shot.caption)));
  if(titleSize<10)throw Error('Persingkat judul bagian '+(n+1)+'.');
  return [rect(0,410,1280,310,ink,{gradient:gradient(310,ink,ink),opacity:.88}),
    rect(604,432,72,3,accent),group([
      text(640,480,shot.caption,titleSize,bright,700),
      ...rows.map((s,i)=>text(640,551+(i-(rows.length-1)/2)*size*1.22,s,size,bright)),
      text(640,650,String(n+1).padStart(2,'0'),17,accent,600)
    ],{y:mul(15,['max',0,['-',1,mul('u',6)]]),opacity:['min',1,mul('u',7)]})];
}
function scenery(kind,p,random){
  const [dark,mid,mint,gold,white]=p,sea=kind==='sea',city=kind==='city';
  const nodes=[rect(0,0,1280,476,mid,{gradient:gradient(430,dark,mid,sea?'#e19376':gold)}),
    disc(640,230,250,gold,{glow:true,opacity:.36}),
    disc(drift(610,54),drift(214,-56),84,gold)];
  for(let j=0;j<3;j++){
    const ridge=set(24,i=>[i*68-100,180+j*65+Math.sin(i*.7+j)*48+random()*58]);
    nodes.push(path([...ridge,[1470,520],[-110,520]],j===2?dark:mid,{x:drift(0,-12-j*19),opacity:.48+j*.22}));
  }
  if(city){
    for(let i=0;i<33;i++){
      const h=Math.round(62+random()*135),x=i*41;
      nodes.push(rect(x,376-h,38,h,dark),rect(x+8,389-h,6,7,gold,{repeat:4,y:add(389-h,mul('i',14)),opacity:.75}));
    }
  }else if(kind==='forest'){
    for(let i=0;i<35;i++){
      const x=i*41,h=60+random()*118;
      nodes.push(path([[-22,0],[0,-h],[22,0]],dark,{x:drift(x,-50),y:381}));
    }
  }
  nodes.push(rect(0,348,1280,95,mid,{gradient:gradient(95,mid,dark)}));
  for(let i=0;i<29;i++){
    const x=590+random()*100;
    nodes.push(rect(add(x,wave(18,9,i)),350+i*2,12+random()*54,2,gold,{opacity:.2+random()*.6}));
  }
  if(sea)nodes.push(group([path([[-38,0],[32,0],[19,10],[-24,10]],dark),path([[0,-66],[0,-4],[28,-4]],white),path([[-5,-49],[-5,-4],[-32,-4]],gold)],
    {x:drift(520,212),y:add(376,wave(3,13)),rz:wave(.045,11)}));
  else for(let i=0;i<4;i++)nodes.push(path([[-15,-7],[0,0],[13,-8]],'none',
    {stroke:dark,lineWidth:3,x:drift(476-i*26,265),y:add(104+i*16,wave(10,7,i)),sy:add(1,wave(.65,26,i))}));
  return nodes;
}
function sky(kind,p,random){
  const [dark,mid,mint,gold,white]=p;
  const ink=kind==='sun'?gold:kind==='moon'?'#ede1ca':kind==='earth'?'#3198bf':mint;
  const world=[disc(0,0,139,ink,{gradient:{line:[-90,-90,100,110],stops:[[0,ink],[.48,ink],[1,kind==='sun'?'#c25325':mid]]}})];
  const nodes=[disc(640,217,275,ink,{glow:true,opacity:.38})];
  if(kind==='stars'){
    const pts=[[478,149],[550,115],[594,208],[684,239],[720,176],[777,271],[700,316]];
    nodes.push(group([line(pts,mint,1.5,.63),...pts.flatMap(([x,y],i)=>[disc(x,y,add(32,wave(11,8,i)),white,{glow:true}),disc(x,y,4,white)])],{y:wave(14,6)}));
    return nodes;
  }
  if(kind==='earth'){
    for(const pts of [[[-118,-30],[-81,-87],[-6,-108],[3,-90],[-25,-55],[5,-34],[-33,-12],[-49,20],[-88,2]],[[-54,26],[1,42],[16,64],[-43,119],[-58,68]],[[40,-93],[82,-75],[107,-29],[83,-9],[50,69],[21,18],[48,-15],[27,-36]]])
      world.push(path(pts,'#7ed4aa',{opacity:.9}));
    world.push(path([[-116,-42],[-42,-75,29,-6,103,-49],[20,14,-33,-59,-116,-42]],white,{opacity:.67}));
  }else if(kind==='moon'){
    for(let i=0;i<18;i++){
      const angle=random()*6.28,r=random()*104;
      world.push(disc(Math.cos(angle)*r,Math.sin(angle)*r,5+random()*17,'#817664',{opacity:.30}));
    }
  }else if(kind==='planet'){
    world.push(path([[-219,6],[-209,77,204,71,221,-6],[177,28,-153,36,-219,6]],gold,{rz:-.38}));
  }else if(kind==='sun'){
    nodes.push(line([[0,-161],[0,-185]],gold,3,.64));
    nodes.at(-1).repeat=40;Object.assign(nodes.at(-1),{x:640,y:217,rz:add(mul('i',Math.PI/20),mul(.65,'u'))});
  }else if(kind==='orbit'){
    world[0]=disc(0,0,54,gold);
    world.push(disc(0,0,151,'none',{sy:.68,stroke:white,opacity:.63,lineWidth:2}),
      disc(mul(151,['cos',mul(6.283,'u')]),wave(102,6.283),22,mint));
  }
  const scale=drift(.85,.16);
  nodes.push(group(world,{x:640,y:217,sx:scale,sy:scale,rz:kind==='orbit'?-.27:drift(-.12,.24)}));
  return nodes;
}
function diagram(kind,p){
  const [dark,mid,mint,gold,white]=p;
  if(kind==='waves')return set(10,j=>line(set(70,i=>[i*21-60,add(130+j*18,wave(58,7,i*.25+j*.24))]),j%2?mint:gold,3,.74));
  if(kind==='growth')return set(9,i=>{
    const h=mul(42+27*i,add(.55,mul(.45,'u')));
    return rect(473+39*i,['-',350,h],30,h,i===8?gold:mint,{opacity:.55+i*.05,corner:5});
  });
  const parts=[disc(0,0,152,'none',{stroke:mint,lineWidth:2,opacity:.55})];
  if(kind==='network'){
    const pts=set(11,i=>[139*Math.sin(i*2.4),139*Math.cos(i*2.4)]);
    parts.push(line(pts,mint,2,.6),...pts.map(([x,y])=>disc(x,y,9,gold)));
  }else if(kind==='clock'){
    parts.push(line([[0,-130],[0,-146]],gold,4),line([[0,0],[0,-105]],white,5),line([[0,0],[-52,45]],mint,7));
    Object.assign(parts[1],{repeat:12,rz:mul('i',Math.PI/6)});parts[2].rz=mul('u',6.28);
  }else{
    const shape=kind==='diamond'?path([[0,-130],[96,0],[0,130],[-96,0],[0,-130]],'none'):disc(0,-39,91,'none');
    parts.push({...shape,repeat:18,rz:mul('i',.35),stroke:mint,lineWidth:2,opacity:.68});
    if(kind==='spiral')parts.push({...shape,repeat:34,rz:mul('i',.32),sx:mul('i',.027),sy:mul('i',.027),stroke:gold,opacity:.82});
  }
  parts.push(disc(0,0,16,gold));
  return [group(parts,{x:640,y:215,rz:kind==='clock'?0:mul('u',2)})];
}
export function illustrate(shot,index,film,p){
  let seed=233+index;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const k=shot.visual;
  const objects=['sea','mountains','city','forest'].includes(k)?scenery(k,p,random):
    ['earth','moon','planet','sun','orbit','stars'].includes(k)?sky(k,p,random):diagram(k,p);
  return [rect(0,0,1280,720,p[0],{gradient:gradient(480,p[0],p[1],p[0])}),
    {type:'particles',count:210,w:1280,h:460,radius:1.6,speed:4,color:p[4],opacity:.76},...objects,
    ...words(shot,index,film.ratio,p[0],p[4],p[3]),
    rect(0,0,1280,720,p[0],{opacity:['max',0,['-',1,mul(18,['min','u',['-',1,'u']])]]})];
}
