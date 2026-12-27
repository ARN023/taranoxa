import {drawPlane} from './canvas.js';
import {drawWorld} from './three.js';
import {sampleGraph} from './sample.js';
import {loadModel} from './load-model.js';
import {drawMatte} from './matte/render.js';
import {aim} from './journey.js';
import {drawRelief} from './matte/relief.js';
import {openAra} from '../realm/ara.js';
import {araOf} from '../realm/roster.js';
import {drawRealm,openRealm,warmRealm} from '../realm/stage.js';

const resources=new Map();

export async function installResource(hash,kind,base64) {
  if (resources.has(hash)) return;
  if (kind==='realm') {
    const bytes=typeof base64==='string'?Uint8Array.from(atob(base64),c=>c.charCodeAt(0)):base64;
    resources.set(hash,hash.startsWith('body-') && araOf(hash.slice(5)) ? await openAra(bytes) : openRealm(bytes));
  }
  else if (kind==='model') {
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
    resources.set(hash,await loadModel(bytes));
  } else {
    const image=new Image();
    image.src='data:image/png;base64,'+base64;
    await image.decode();
    resources.set(hash,image);
  }
}

export const hasResource=hash=>resources.has(hash);
export async function warm(canvas,scene,frame=0){for(const layer of sampleGraph(scene,frame))if(layer.space==='realm')await warmRealm(canvas,layer,resources)}

// Trusted browser hosts can supply a different backend for either layer space.
export function createGraphRenderer(overrides=new Map()) {
  const renderers=new Map([['2d',drawPlane],['3d',drawWorld],['matte',drawMatte],['realm',drawRealm]]);
  for (const [key,draw] of overrides) {
    if (!renderers.has(key)||typeof draw!=='function') throw new Error('Invalid renderer');
    renderers.set(key,draw);
  }
  // part draws only the picture, or only the lettering on a clear sheet.
  return function draw(canvas,scene,frame,{lens,part,given}={}) {
    const ctx=canvas.getContext('2d');
    ctx.reset();
    if(part!=='lettering'){ctx.fillStyle=scene.graph.background;ctx.fillRect(0,0,canvas.width,canvas.height)}
    const layers=(given??sampleGraph(scene,frame)).map(layer=>layer.overlay?layer:aim(layer,lens));
    for (const [index,layer] of layers.entries()) {
      if(part&&(part==='lettering')!==!!layer.overlay)continue;
      const paint=renderers.get(layer.space);
      // Light falls on a drawing first. Then it is blocked or defocused, then blended.
      const lit=layer.shade?(target,...args)=>model(target,layer.shade,sheet=>paint(sheet,...args)):layer.relief?(target,...args)=>drawRelief(target,layer.relief,sheet=>paint(sheet,...args)):paint;
      const shaped=layer.pixel?(target,...args)=>blocks(target,layer.pixel,sheet=>lit(sheet,...args)):layer.blur>.2?(target,...args)=>soften(target,layer.blur,sheet=>lit(sheet,...args),layer.space==='2d'):lit;
      const render=layer.mix?(target,...args)=>blend(target,layer.mix,sheet=>shaped(sheet,...args),layer.nodes?.length===1&&!layer.nodes[0].children&&shaped===paint):shaped;
      const shutter=layer.camera?.shutter;
      if(!shutter){render(canvas,layer,resources);continue}
      // Integrate two exposure midpoints, premultiplied over transparent black.
      // Preserve the background and type at the nominal frame time.
      const mix=exposureSurface(canvas),target=mix.getContext('2d');
      target.reset();
      target.globalCompositeOperation='lighter';
      target.globalAlpha=.5;
      for(const sign of [-1,1]){
        const sample=aim(sampleGraph(scene,frame,30,sign*shutter/1440)[index],lens);
        render(mix,sample,resources);
      }
      ctx.drawImage(mix,0,0);
    }
  };
}

export const hasOverlay=scene=>!!scene.graph?.layers.some(l=>l.overlay);

// Draw at full size, then keep one sample per block. Point sampling leaves hard
// edges, and the block grid is tied to plane units so every output size matches.
let sheets;
function blocks(canvas,size,draw){
  sheets??=[document.createElement('canvas'),document.createElement('canvas')];
  const [full,small]=sheets,{width,height}=canvas;
  const block=size*Math.max(width/1280,height/720);
  const columns=Math.max(1,Math.round(width/block)),rows=Math.max(1,Math.round(height/block));
  for(const [sheet,w,h] of [[full,width,height],[small,columns,rows]]){
    if(sheet.width!==w)sheet.width=w;
    if(sheet.height!==h)sheet.height=h;
    sheet.getContext('2d').reset();
  }
  draw(full);
  const g=small.getContext('2d'),ctx=canvas.getContext('2d');
  g.imageSmoothingEnabled=false;
  g.drawImage(full,0,0,columns,rows);
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(small,0,0,width,height);
  ctx.restore();
}

const spare=[];
function clean(index,width,height){
  const sheet=spare[index]??=document.createElement('canvas');
  if(sheet.width!==width)sheet.width=width;
  if(sheet.height!==height)sheet.height=height;
  const g=sheet.getContext('2d',index===4?{willReadFrequently:true}:undefined);
  g.reset();
  return [sheet,g];
}
// The smallest box around what was drawn, found on a thumbnail. Empty gives null.
function extent(figure,width,height){
  const w=Math.max(1,Math.ceil(width/8)),h=Math.max(1,Math.ceil(height/8)),[,g]=clean(4,w,h);
  g.drawImage(figure,0,0,w,h);
  const {data}=g.getImageData(0,0,w,h);
  let left=w,right=-1,top=h,bottom=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]){
    if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;if(y>bottom)bottom=y;
  }
  if(right<0)return null;
  const x=Math.max(0,(left-1)*8),y=Math.max(0,(top-1)*8);
  return [x,y,Math.min(width,(right+2)*8)-x,Math.min(height,(bottom+2)*8)-y];
}
// Give a flat drawing volume: a shadow gathers inside its far edge and light catches
// the near one. Both follow the silhouette, so any figure or style can use it. Soft
// bands are worked out small and enlarged. Only the final trim needs every pixel.
function model(canvas,{side,size,light,shadow,strength,hard},draw){
  const {width,height}=canvas,[figure]=clean(0,width,height),unit=Math.max(width/1280,height/720)*size;
  draw(figure);
  const ctx=canvas.getContext('2d');
  ctx.drawImage(figure,0,0);
  const box=extent(figure,width,height);
  if(!box)return;
  const k=hard?1:Math.min(6,Math.max(1,Math.floor(unit/5))),w=Math.ceil(width/k),h=Math.ceil(height/k);
  let shape=figure;
  if(k>1){const [small,g]=clean(3,w,h);g.drawImage(figure,0,0,w,h);shape=small;}
  const [edge,e]=clean(1,width,height);
  e.beginPath();e.rect(...box);e.clip();
  for(const [color,dx,dy,spread,alpha] of [[shadow,side*unit,-unit*.55,1,.5],[light,-side*unit*.34,unit*.2,.24,.66]]){
    const [band,g]=clean(5,w,h);
    g.fillStyle=color;
    g.fillRect(0,0,w,h);
    g.globalCompositeOperation='destination-out';
    if(!hard)g.filter='blur('+(unit*spread/k).toFixed(2)+'px)';
    g.drawImage(shape,dx/k,dy/k);
    if(!hard)g.drawImage(shape,dx/k,dy/k);
    e.globalAlpha=alpha*strength;
    e.drawImage(band,0,0,w*k,h*k);
  }
  e.globalAlpha=1;
  e.globalCompositeOperation='destination-in';
  e.drawImage(figure,0,0);
  ctx.save();
  ctx.beginPath();ctx.rect(...box);ctx.clip();
  ctx.drawImage(edge,0,0);
  ctx.restore();
}
function blend(canvas,mode,draw,single){
  const ctx=canvas.getContext('2d');
  ctx.save();
  ctx.globalCompositeOperation=mode;
  // One shape blends the same way directly. Several must be joined first.
  if(single)draw(canvas);
  else{const [sheet]=clean(2,canvas.width,canvas.height);draw(sheet);ctx.drawImage(sheet,0,0);}
  ctx.restore();
}

// Defocus one layer. The image grows by the blur radius so its edges stay filled.
// What is soft needs few pixels, so wide blurs are drawn small and enlarged.
function soften(canvas,size,draw,flat){
  const {width,height}=canvas,radius=size*Math.max(width/1280,height/720),grow=radius*2,k=flat?Math.min(8,Math.max(1,Math.floor(radius/2.5))):1;
  const w=Math.ceil(width/k),h=Math.ceil(height/k),[sharp]=clean(6,w,h),[soft,g]=clean(7,w,h);
  draw(sharp);
  g.filter='blur('+(radius/k).toFixed(2)+'px)';
  g.drawImage(sharp,0,0);
  const ctx=canvas.getContext('2d');
  ctx.save();
  ctx.imageSmoothingQuality='medium';
  ctx.drawImage(soft,-grow,-grow,width+grow*2,height+grow*2);
  ctx.restore();
}

const scratch=new WeakMap();
function exposureSurface(canvas){
  let mix=scratch.get(canvas);
  if(!mix){
    mix=document.createElement('canvas');
    scratch.set(canvas,mix);
  }
  if(mix.width!==canvas.width)mix.width=canvas.width;
  if(mix.height!==canvas.height)mix.height=canvas.height;
  return mix;
}

export const drawGraph=createGraphRenderer();
