import {drawPlane} from './canvas.js';
import {drawWorld} from './three.js';
import {sampleGraph} from './sample.js';
import {loadModel} from './load-model.js';

const resources=new Map();

export async function installResource(hash,kind,base64) {
  if (resources.has(hash)) return;
  if (kind==='model') {
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
    resources.set(hash,await loadModel(bytes));
  } else {
    const image=new Image();
    image.src='data:image/png;base64,'+base64;
    await image.decode();
    resources.set(hash,image);
  }
}

// Trusted browser hosts can supply a different backend for either layer space.
export function createGraphRenderer(overrides=new Map()) {
  const renderers=new Map([['2d',drawPlane],['3d',drawWorld]]);
  for (const [key,draw] of overrides) {
    if (!renderers.has(key)||typeof draw!=='function') throw new Error('Invalid renderer');
    renderers.set(key,draw);
  }
  return function draw(canvas,scene,frame) {
    const ctx=canvas.getContext('2d');
    ctx.reset();
    ctx.fillStyle=scene.graph.background;
    ctx.fillRect(0,0,canvas.width,canvas.height);
    const layers=sampleGraph(scene,frame);
    for (const [index,layer] of layers.entries()) {
      const paint=renderers.get(layer.space);
      const render=layer.pixel?(target,...args)=>blocks(target,layer.pixel,sheet=>paint(sheet,...args)):layer.blur?(target,...args)=>soften(target,layer.blur,sheet=>paint(sheet,...args)):paint;
      const shutter=layer.camera?.shutter;
      if(!shutter){render(canvas,layer,resources);continue}
      // Integrate two exposure midpoints, premultiplied over transparent black.
      // Preserve the background and type at the nominal frame time.
      const mix=exposureSurface(canvas),target=mix.getContext('2d');
      target.reset();
      target.globalCompositeOperation='lighter';
      target.globalAlpha=.5;
      for(const sign of [-1,1]){
        const sample=sampleGraph(scene,frame,30,sign*shutter/1440)[index];
        render(mix,sample,resources);
      }
      ctx.drawImage(mix,0,0);
    }
  };
}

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

// Defocus one layer. The image grows by the blur radius so its edges stay filled.
let soft;
function soften(canvas,size,draw){
  soft??=document.createElement('canvas');
  const {width,height}=canvas,radius=size*Math.max(width/1280,height/720),grow=radius*2;
  if(soft.width!==width)soft.width=width;
  if(soft.height!==height)soft.height=height;
  soft.getContext('2d').reset();
  draw(soft);
  const ctx=canvas.getContext('2d');
  ctx.save();
  ctx.filter='blur('+radius.toFixed(2)+'px)';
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
