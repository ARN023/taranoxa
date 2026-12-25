// Browser-safe palette and quality contract. Literal sRGB values travel in the graph.
import {climate,lightingFor,daylight,worldGuide} from './climate.js';
const colors=['zenith','horizon','mist','stone','leaf','water','key','rim','accent','ink'];
const palettes={
  twilight:['#111334','#b56a88','#ce91a0','#413861','#16414a','#184267','#ffcdad','#9dbbff','#ffd589','#fff8df'],
  jade:['#144854','#ffcf8e','#ffd6ab','#665866','#155d54','#238581','#ffda98','#82f7e4','#ffbc57','#fff9da'],
  polar:['#081527','#21617d','#87ccd6','#234962','#103758','#14496a','#cceaff','#56e7da','#55efbe','#ecffff'],
  ochre:['#752e49','#f6ac65','#ffd28c','#ae5944','#6d463d','#563955','#ffe7b7','#ff9675','#f3cb6c','#ffedcd']
};
export const looks=Object.keys(palettes);
const lensPresets={
  clean:{smooth:true},
  soft:{bloom:.35,smooth:true,vignette:.2},
  film:{bloom:.45,contrast:1.06,focus:.5,grain:.18,saturation:1.08,smooth:true,vignette:.35},
};
const lensRanges={occlusion:[0,1],bloom:[0,1],focus:[0,1],vignette:[0,1],grain:[0,1],saturation:[0,2],contrast:[.5,1.5],warmth:[-1,1]};
// A preset name or explicit values. Stored expanded so later preset edits never restyle a saved scene.
function lensSettings(input){
  const value=typeof input==='string'?Object.hasOwn(lensPresets,input)&&lensPresets[input]:input;
  if(!value||Object.getPrototypeOf(value)!==Object.prototype||!Object.keys(value).length)throw Error('Invalid lens');
  for(const [k,v] of Object.entries(value)){
    const range=Object.hasOwn(lensRanges,k)&&lensRanges[k];
    if(k==='smooth'?typeof v!=='boolean':!range||!Number.isFinite(v)||v<range[0]||v>range[1])throw Error('Invalid lens '+k);
  }
  return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:1));
}
export const artGuide={world:worldGuide,looks,finish:['standard','cinematic'],quality:['draft','film'],colors,
  example:{look:'jade',quality:'film',haze:.7,side:-1},
  lens:{presets:Object.keys(lensPresets),ranges:lensRanges,flags:['smooth'],
    note:'Optional lens effects on 3D worlds. focus blurs away from the camera target.'},
  notes:'Optional art object. Override individual palette colors with #rrggbb. haze 0..1, side -1 or 1. tint on subjects selects a palette role.',
  landscape:{kind:'landscape',id:'valley',options:{relief:5,water:true,trees:26,grove:'pine',gap:6}},
  shots:'camera.shot establishing, medium, close, shoulder, track or reveal. focus is an earlier 3D subject. third left, center or right. target is a local offset.',
  act:'actor or compatible piece. act {to:[x,y,z], start:0, arrive:3, look:[x,y,z], react:3, mood:"curious", reach:3.4}. Times are production seconds. Use an unscaled root on level ground. Optional temper wary|gentle|eager. Landscape breeze 0..2 and treatment cinema|paper|diagram.',
  memory:'Promote simulation or direction with select {}. Import by kind direction. Environment and character promotion capture baked geometry or rig.'};

export function artDirection(input={}) {
  if (!input||Object.getPrototypeOf(input)!==Object.prototype||
    Object.keys(input).some(k=>![...colors,'look','quality','haze','side','finish','exposure','light','world','lens'].includes(k))) throw new Error('Invalid art fields');
  if(input.light!==undefined&&!worldGuide.light.includes(input.light))throw Error('Unknown lighting');
  if(input.world!==undefined)input={...input,world:climate(input.world)};
  if(input.light||input.world)input={...lightingFor(input),...input};
  const {look='twilight',quality='film',haze=.75,side=-1}=input;
  if (!looks.includes(look)||!artGuide.quality.includes(quality)||!Number.isFinite(haze)||haze<0||haze>1||![-1,1].includes(side))
    throw new Error('Invalid look, quality, haze or side');
  const style={look,quality,haze,side};
  if(input.light)style.light=input.light;
  if(input.world)style.world=input.world;
  if(input.lens!==undefined)style.lens=lensSettings(input.lens);
  if(input.finish!==undefined){
    const {finish,exposure=1.08}=input;
    if(!artGuide.finish.includes(finish)||!Number.isFinite(exposure)||exposure<.4||exposure>2)throw Error('Invalid finish or exposure');
    Object.assign(style,{finish,exposure});
  }else if(input.exposure!==undefined)throw Error('Exposure requires a finish');
  colors.forEach((k,i)=>{
    const c=input[k]===undefined?palettes[look][i]:input[k];
    if (typeof c!=='string'||!/^#[0-9a-f]{6}$/i.test(c)) throw new Error('Invalid art color '+k);
    style[k]=c;
  });
  return style;
}
export function artLights(s) {
  if(s.world||s.light)return daylight(s);
  return [{type:'ambient',color:s.ink,intensity:1.24},
    {type:'directional',color:s.key,x:6*s.side,y:7,z:4,intensity:3.1,shadow:s.quality==='film'},
    {type:'directional',color:s.rim,x:-4*s.side,y:4,z:-6,intensity:3.85}];
}
