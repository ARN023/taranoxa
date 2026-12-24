// Original illustration built from graph data. No bitmap, mesh or external input.
import {writeFileSync} from 'node:fs';
import {random} from '../src/graph/expression.js';
const plus=(x,y)=>['+',x,y], times=(x,y)=>['*',x,y], wave=(hz,phase=0)=>['sin',plus(times(hz,'t'),phase)];
const drift=(amount)=>times(amount,'pan');
const group=(children,props={})=>({type:'group',children,...props});
const plane=(amount,...objects)=>({space:'2d',nodes:[group(objects.flat(),{x:drift(amount)})]});
const gradient=(from,to,...colors)=>({line:[0,from,0,to],stops:colors.map((c,i)=>[i/(colors.length-1),c])});
const polygon=(points,color,props={})=>({type:'path',points,color,closed:true,...props});
const stroke=(points,color,lineWidth,opacity=1)=>({type:'path',points,color:'none',stroke:color,lineWidth,opacity});
const disk=(x,y,radius,color,props={})=>({type:'circle',x,y,radius,color,...props});
const glow=(x,y,radius,color,opacity)=>disk(x,y,radius,color,{glow:true,opacity});
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const gold='#ffce87', white='#fff2c0', dark='#0b1026';
const ridge=(height,slope,seed,top,bottom)=>{
  const points=seq(161,i=>{
    const x=i*12-300, distance=Math.abs(x-790);
    return [x,Math.round(height-slope*distance+Math.sin(x/86+seed)*31+Math.sin(x/34+seed)*9+random(i+seed)*14)];
  });
  return polygon([...points,[1620,462],[-300,462]],top,{gradient:gradient(120,461,top,bottom)});
};
const branches=sign=>seq(5,j=>{
  const y=-104+22*j, w=sign*(8+5*j);
  return [[w,y],[w*.53,y-4]];
}).flat();
const pine=[polygon([[0,-128],...branches(-1),[-3,-19],[-3,0],[3,0],[3,-19],
  ...branches(1).reverse()],'#080d20')];
const forest=(x,y,count,spread,scale)=>group([
  {type:'use',component:'fir',repeat:count,x:times('i',spread),
    y:plus(times(-.06,'i'),times(8,'rand')),sx:times(scale,plus(.32,'rand')),sy:times(scale,plus(.18,'rand'))},
],{x,y});
const horizon=451;
const hull=[
  polygon([[-90,0],[87,-6],[70,10,44,17,15,17],[-56,17],[-76,14,-82,6,-90,0]],dark),
  stroke([[-87,0],[87,-6]],gold,2.3),
  stroke([[0,0],[0,-168]],dark,4),
  polygon([[-5,-149],[-52,-120,-64,-54,-69,-17],[-6,-10]],gold,{gradient:gradient(-148,-10,'#e35e4e','#ffb666','#ffdf9e')}),
  polygon([[6,-135],[6,-12],[74,-18],[46,-47,39,-99,6,-135]],white,{gradient:gradient(-135,-10,'#fff1b6','#ffa867')}),
  stroke([[-5,-148],[-41,-91,-42,-44,-43,-14]],'#963f52',1.4,.55),
  stroke([[6,-133],[11,-90,28,-40,38,-15]],'#a55949',1.4,.45),
  polygon([[1,-167],[24,-164,29,-174,50,plus(-170,times(5,wave(5)))],[34,-156,18,-154,1,-154]],'#ff6756'),
  stroke([[65,-5],[65,-20]],dark,2),
  glow(65,-18,33,'#ffb44a',.77),disk(65,-18,4,white),
];
const bird=[stroke([[-16,0],[-9,-6,-3,-2,0,3],[5,-5,11,-5,17,-4]],'#3a2448',2.4)];
const boatX=plus(514,times(279,'u')), boatY=plus(523,times(2.5,wave(2.8)));
const layers=[
  plane(0,
    {type:'rect',x:0,y:0,w:1280,h:470,gradient:gradient(0,465,'#0d1639','#384186','#aa639b','#fb8a75','#ffc982')},
    {type:'particles',w:1280,h:265,count:245,speed:1,radius:1.5,opacity:.73,color:'#fff6ce'},
    glow(770,245,353,'#ffb980',.51),glow(770,245,205,'#ffde9d',.46),
    disk(770,245,108,white,{gradient:gradient(140,350,'#fffbd4','#ffe2a4')}),
    disk(770,245,120,'none',{stroke:white,opacity:.36,lineWidth:1}),
    disk(770,245,142,'none',{stroke:white,opacity:.18,lineWidth:1})),
  plane(-16,
    seq(18,i=>group([polygon([[0,0],[40,-2,92,-11,122,-8],[139,-8,150,-22,196,-13],[212,-9,255,-12,310,-1]],'#ffcca4',
      {opacity:.13+random(400+i)*.3})],{x:plus(-150+random(64+i)*1340,times(14,'t')),y:120+random(i)*240,sx:.5+random(i)*1.25})),
    ridge(369,.32,418,'#66497b','#f9a07d')),
  plane(-44,ridge(386,.245,721,'#273663','#bb6684'),
    group(seq(5,i=>({type:'use',component:'bird',x:i*35,y:Math.sin(i*1.1)*20,sx:.9-i*.09,sy:.8-i*.06})),
      {x:plus(388,times(44,'t')),y:plus(192,times(-6,'t'))})),
  plane(-80,ridge(440,.29,82,'#151e4b','#64385f'),
    polygon([[-220,380],[150,384],[357,445],[365,456],[-220,456]],'#30203d'),
    polygon([[990,455],[1204,379],[1530,369],[1530,455]],'#30203d'),
    forest(12,441,20,16,.35),forest(1050,442,20,16,.4)),
  plane(0,
    {type:'rect',w:1280,y:horizon,h:269,gradient:gradient(0,269,'#ffaf82','#bc667c','#593d6d','#20264c','#111734')},
    {type:'rect',repeat:192,x:times(1250,'rand'),y:plus(452,times(1.4,'i')),
      w:plus(6,times(88,'rand')),h:1.6,opacity:.3,color:'#392557'},
    {type:'rect',repeat:101,x:plus(755,plus(times(115,plus('rand',-.5)),times(28,wave(2.5,'i')))),
      y:plus(452,times(1.83,'i')),h:plus(1,times(2,'rand')),w:plus(5,times('rand',65)),
      color:white,opacity:times(.76,['-',1,['/','i','n']])},
    polygon([[0,451],[186,451],[326,472],[118,477],[231,504],[0,568]],'#342450'),
    polygon([[1280,451],[1090,451],[966,470],[1130,475],[1044,500],[1280,563]],'#422351')),
  plane(-20,group([
    {type:'use',component:'sailboat',sy:-.59,sx:.98,opacity:.23,y:28},
    {type:'rect',repeat:22,x:plus(-97,times(103,'rand')),y:plus(24,times(4,'i')),w:times(123,'rand'),h:2.4,color:'#65416c',opacity:.75},
    {type:'use',component:'sailboat',rz:times(.036,wave(2.8))},
    stroke([[-72,13],[-118,19,-159,11,-202,16]],'#ffe1a3',1.5,.62),
    stroke([[-58,20],[-115,26,-129,21,-166,26]],'#ffbf81',1.5,.42),
  ],{x:boatX,y:boatY}) ),
  plane(-190,
    polygon([[-380,427],[83,441],[247,501],[308,544],[58,618],[-380,600]],'#101731'),
    polygon([[1560,407],[1179,468],[1047,555],[1253,648],[1580,648]],'#101731'),
    forest(-130,502,26,14,.97),forest(1112,536,26,14,1.23)),
  plane(-330,
    polygon([[-420,510],[50,535],[264,603],[486,684],[758,705],[1034,655],[1348,502],[1750,492],[1750,820],[-420,820]],'#080d20'),
    forest(-122,619,12,30,2.36),forest(1172,636,12,28,2.83),
    {type:'particles',x:0,y:520,w:1460,h:192,count:76,radius:2.7,speed:10,color:gold,opacity:.76}),
];
const scene={version:1,kind:'graph',params:{seconds:5,travel:1},graph:{
  version:1,background:dark,seed:8744,controls:{travel:[0,1.2,.05]},
  bindings:[['pan',times('travel',plus('u',-.5))]],
  components:{fir:pine,bird,sailboat:hull},layers,
}};
writeFileSync(new URL('../examples/graph/crossing.json',import.meta.url),JSON.stringify(scene)+'\n');
