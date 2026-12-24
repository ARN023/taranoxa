// All colors are sRGB. Light vectors, intensities and atmospheric density
// are independent from the color of the sky.
export const climates={
  morning:['#79a6c2','#ffe4b2','#ecd5b5','#ffe6bc','#c9e0ff',-8,4,3,3.8,.88,.85],
  noon:['#528ebd','#eef7f9','#c3d5e2','#fff6df','#c2dbff',4,12,3,3.65,1.1,.57],
  golden:['#7496b0','#ffc077','#ffcd9c','#ffd098','#ffce84',-8,3.7,-2,4.6,1,.79],
  cloud:['#909ca8','#e7e7df','#d2dcd8','#f1fbff','#d6eef7',-3,8,4,1.17,1.82,.98],
  night:['#101834','#586485','#394668','#b4d7ff','#85a1fc',6,7,-3,1.55,.49,.74],
  studio:['#394863','#abbaad','#a8b6cd','#fff6e8','#fff2dc',-4,7,5,3.15,1,0]
};
export const worldGuide={channels:'river only, 1..3 waterways, each {width:0.6..5,path:[[x,z],...]}, 2..18 points in -22..22',biome:['meadow','forest','river','snow','dunes'],light:Object.keys(climates),
  weather:['clear','rain','mist','snow'],wind:[0,2],direction:[-3.15,3.15],bend:[0,4],clearance:[0,6],detail:[0,1],level:[-4,4],seed:[0,65535]};
export function climate(v){
  if(!v||Object.getPrototypeOf(v)!==Object.prototype||Object.keys(v).some(k=>!Object.hasOwn(worldGuide,k)))throw Error('Unknown world field');
  const w={biome:'meadow',level:0,light:'morning',weather:'clear',wind:.8,direction:.3,seed:7,detail:.72,...v};
  for(const [key,value] of Object.entries(w)){
    if(key==='channels'){
      if(w.biome!=='river'||w.bend!==undefined||!Array.isArray(value)||value.length<1||value.length>3)
        throw Error('Channels require a river without bend');
      for(const c of value){
        if(!c||Object.getPrototypeOf(c)!==Object.prototype||Object.keys(c).some(k=>k!=='width'&&k!=='path')||
          !Number.isFinite(c.width)||c.width<.6||c.width>5||!Array.isArray(c.path)||c.path.length<2||c.path.length>18||
          !c.path.every((p,i)=>Array.isArray(p)&&p.length===2&&p.every(t=>Number.isFinite(t)&&Math.abs(t)<=22)&&
            (!i||Math.hypot(p[0]-c.path[i-1][0],p[1]-c.path[i-1][1])>.05)))throw Error('Invalid channel path or width');
      }
      continue;
    }
    const range=worldGuide[key];
    if(typeof range[0]==='number'?(!Number.isFinite(value)||value<range[0]||value>range[1]):!range.includes(value))throw Error('Invalid world '+key);
  }
  if(!Number.isInteger(w.seed))throw Error('Expected integer world seed');
  return w;
}
export function lightingFor(input){
  const [zenith,horizon,mist,key,rim,,,,,,haze]=climates[input.light??input.world.light];
  return {zenith,horizon,mist,key,rim,haze:input.world?.weather==='mist'?1:haze,ink:'#fff5e7'};
}
export function daylight(style){
  const [, , , , ,x,y,z,power,fill]=climates[style.light??style.world.light];
  return [{type:'ambient',color:style.ink,intensity:fill},
    {type:'directional',x,y,z,color:style.key,intensity:power,shadow:!!style.finish},
    {type:'directional',x:-x,y:4,z:-4,color:style.rim,intensity:power*.35}];
}
