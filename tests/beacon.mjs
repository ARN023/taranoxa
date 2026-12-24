// A structured story for the shared compiler. All locations use the same
// world coordinate system. Seconds are global and beat progress is local.
const add=(x,y)=>['+',x,y],mul=(x,y)=>['*',x,y],sin=x=>['sin',x],cos=x=>['cos',x];
const clamp=x=>['clamp',x,0,1],rise=(t,d)=>clamp(mul(1/d,['-','t',t]));
const ramp=(a,b)=>({keys:[[0,a],[1,b]],ease:'smooth'});
const group=(children,options={})=>({type:'group',children,...options});
const ball=(x,y,z,radius,color,more={})=>({type:'sphere',x,y,z,radius,color,...more});
const box=(x,y,z,w,h,d,color,more={})=>({type:'box',x,y,z,w,h,d,color,...more});
const post=(x,y,z,radius,height,color,more={})=>({type:'cylinder',x,y,z,radius,height,color,...more});
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const ink='#10283d',gold='#ffcf6a',teal='#4ee7dc',brass='#d6844a';
const heading=1.41;
const pos=add(-9.3,'guide_stepDistance');
const x=mul(Math.sin(heading),pos),z=mul(Math.cos(heading),pos);
const awaken=rise(22,3.5);
const timber={material:'wood'},metal={metalness:.48,roughness:.31};
const rings=seq(4,i=>({type:'torus',radius:1.02+i*.21,tube:.038,metalness:.34,
  ry:add(i*.65,mul(.23+i*.09,'t')),rx:i*.46,color:i%2?gold:teal,emissive:i%2?'#67351a':'#086971'}));
const lantern=[
  post(0,.17,0,1.44,.32,ink),post(0,.36,0,1.32,.09,brass,metal),post(0,.68,0,.94,.56,ink,{top:.72}),
  post(0,1.02,0,.85,.13,brass,metal),
  group([...rings,ball(0,0,0,.64,'#182942',metal),
    ball(0,0,0,.652,'#fff3ad',{unlit:true,opacity:awaken}),
    group([ball(0,0,0,.036,gold,{unlit:true})],{repeat:28,x:mul(1.81,cos(['*',.2244,'i'])),
      y:mul(1.81,sin(['*',.2244,'i'])),rz:mul(.15,'t'),opacity:awaken}),
    {type:'point',z:.8,color:'#ffcf70',intensity:mul(11,awaken)}],{y:3,ry:mul(.32,'t')})];
const water={type:'surface',color:'#226484',roughness:.27,metalness:.36,grid:{columns:48,rows:28,point:[
  mul(58,['-','a',.5]),add(-.96,mul(.044,sin(add(mul(80,'b'),add(mul(16,'a'),mul(1.8,'t')))))),add(-33,mul(46,'b'))]}};
const peaks=seq(3,k=>group([{type:'cone',height:10-k*1.5,radius:4.3,color:['#927699','#53668b','#294868'][k],
  sy:add(.64,mul(.78,'rand')),sx:1.5,sz:.68,y:.3}],{x:add(-36,add(mul(5,'i'),mul(2,'rand'))),z:-26+k*6,repeat:16}));
const bridge=[
  box(0,-.139,0,3.46,.25,.544,'#e7b587',{...timber,z:add(-14,mul(.55,'i')),repeat:52}),
  box(-1.57,-.37,0,.24,.51,28,'#673b37'),box(1.57,-.37,0,.24,.51,28,'#673b37'),
  group([post(0,.05,0,.084,1.95,ink),post(0,1.01,0,.108,.084,brass,metal),
    ball(0,1.16,0,.131,gold,{unlit:true}),post(0,1.31,0,.14,.052,ink)],
    {x:1.48,z:add(-12,mul(1.6,'i')),repeat:16}),
  box(1.48,.65,0,.065,.071,26,brass),box(1.48,.27,0,.045,.043,26,'#512f36'),
  group([post(0,-.58,0,.103,1.27,ink),post(0,.082,0,.104,.036,brass)],{x:-1.52,z:add(-12,mul(1.6,'i')),repeat:16}),
  group(lantern,{x:2.49,z:9.4}),post(2.49,-.39,9.4,1.88,.81,ink),
  ...seq(8,i=>({type:'torus',x:2.49,z:9.4,y:3,radius:add(.8,mul(2.5,['mod',add('t',i*.55),4.4])),
    tube:.022,rx:Math.PI/2,color:'#fff9ae',opacity:mul(awaken,.7),unlit:true})),
];
const walk={id:'guide',kind:'piece',from:'courier',at:[x,0,z]};
const frame=(distance,azimuth,elevation,tx,ty,tz)=>({distance,azimuth,elevation,target:[tx,ty,tz]});
const shot=(line,camera,extra={})=>({seconds:5,line,camera,requires:['walk','surface'],watch:['guide'],...extra});
export const story={
  id:'beacon',version:1,op:'direct',story:{
    budget:{frames:900,nodeFrames:470000,bytes:500000},
    slots:[{as:'courier',criteria:{kind:'character',query:'fox',style:['amber'],requires:['walk','skinning'],values:{heading}},
      fallback:{kind:'actor',options:{species:'fox',seed:34,heading,leg:.47,stride:.76,cadence:.82}}}],
    shared:{seed:77,sky:['#0b1747','#805d90','#ffa879','#ffdba0'],
      materials:{wood:{texture:{type:'timber',tile:[2,1],accent:'#926249',seed:17},roughness:.63}},
      lighting:{ambient:1.24,key:3.1,rim:3.6,back:'#97e7ff',tint:'#ffdea6',shadows:true},
      subjects:[{kind:'raw',id:'lake',nodes:[water,...peaks,ball(6,6,-29,2.05,'#ffe2a2',{unlit:true}),
        group(bridge,{ry:heading})]},walk,
        {id:'spark',kind:'shape',shape:'sphere',props:{radius:.108,color:'#fff29c',unlit:true},
          at:[['mix',add(x,.55),9.69,rise(20,4)],add(2.46,mul(.38,sin(mul(2.4,'t')))),['mix',add(z,.5),-.92,rise(20,4)]]},
        {id:'mist',kind:'shape',shape:'particles',props:{count:97,color:'#ffe8b3',opacity:.69,radius:2,speed:23}}]},
    captions:{panel:'#101b34',ink:'#fff3d8',size:28},
    beats:[
      shot('At dusk, a single light was still on the road.',frame(ramp(13,9),-.38,3.4,add(x,1.82),1.4,z)),
      shot('Mira followed it across the old causeway.',frame(6.3,ramp(.38,-.28),1.15,add(x,.3),1.37,z)),
      shot('Every lamp was burning but one.',frame(10,ramp(-.99,-.67),3.35,add(x,2.9),1.25,z)),
      shot('The beacon had gone dark.',frame(ramp(12,10),-.28,2,add(x,3.02),1.88,z)),
      shot('The little spark found its way home.',frame(10,ramp(.24,-.07),1.88,add(x,2.4),1.72,0)),
      shot('And the lake answered.',frame(ramp(10,16),ramp(-.15,.31),ramp(2,6.8),8.5,2,.13))
    ]}};
export const actor={species:'fox',seed:34,heading,leg:.47,stride:.76,cadence:.82,seconds:2};
