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
      const render=renderers.get(layer.space);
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
