import {drawGraph,hasOverlay} from './draw.js';
import {drawFrame as drawLegacy} from '../scene/draw.js';
export {dissolveAt} from '../scene/dissolve.js';
export {mixFrame} from '../scene/transition.js';
export {hasResource,installResource,warm} from './draw.js';
export {nameOf as realmName,needsOf as realmNeeds} from '../realm/spec.js';
export {curve} from './expression.js';

import {glide,journeys,lettering,meet,roomy} from './journey.js';
import {sampleGraph} from './sample.js';
import {drawTogether} from './matte/join.js';
import {drawReveal,reveals} from './matte/reveal.js';
import {mixFrame as mix,steady} from '../scene/transition.js';

const sheets=[];
function sheet(index,canvas){
  const s=sheets[index]??=document.createElement('canvas');
  if(s.width!==canvas.width)s.width=canvas.width;
  if(s.height!==canvas.height)s.height=canvas.height;
  s.getContext('2d').reset();
  return s;
}
// One frame of a join. Pictures travel, lettering stays and changes hands.
export function drawJoin(canvas,before,after) {
  const {alpha,via,span=24}=after,both=before.scene.kind==='graph'&&after.scene.kind==='graph',move=both&&via?journeys[via]:null,next=sheet(0,canvas);
  const words=both&&(hasOverlay(before.scene)||hasOverlay(after.scene)),part=words?'picture':undefined,u=steady(alpha),scale=Math.max(canvas.width/1280,canvas.height/720);
  if(!move){
    if(both){drawGraph(canvas,before.scene,before.frame,{part});drawGraph(next,after.scene,after.frame,{part})}
    else{drawFrame(canvas,before.scene,before.frame,before.image);drawFrame(next,after.scene,after.frame,after.image)}
    if(both&&reveals.includes(via))drawReveal(canvas,next,via,u,{seed:1+after.scene.graph.seed%13});
    else mix(canvas,next,alpha,via);
  }else{
    const f={w:canvas.width/scale,h:canvas.height/scale},e=move.mix(u),{opens=0}=move,hole=move.hole?.(u)??0,pace=.8/span;
    const met=move.gentle?meet(sampleGraph(before.scene,before.frame),sampleGraph(after.scene,after.frame),glide(u)):null;
    if(met){
      drawGraph(canvas,before.scene,before.frame,{part,given:met.before});
      drawGraph(next,after.scene,after.frame,{part,given:met.after});
      drawTogether(canvas,next,{mix:e});
    }else{
      const wanted=[move.out(u,f),move.in(u,f)],lenses=wanted.map((lens,i)=>roomy([before,after][i].scene)?null:lens);
      if(e<.999||opens)drawGraph(canvas,before.scene,before.frame,{part,lens:lenses[0]?null:wanted[0]});
      if(e>.001||opens)drawGraph(next,after.scene,after.frame,{part,lens:lenses[1]?null:wanted[1]});
      drawTogether(canvas,next,{mix:e,hole,opens,lenses,beam:move.beam?.(u)??-1,dim:move.dim?.(u)??1,radial:(move.radial?.(u)??0)*pace,spin:(move.spin?.(u)??0)*pace,shift:(move.shift?.(u,f)??[0,0]).map(v=>v*scale*pace),soft:(move.soft?.(u)??0)*canvas.height*.0085});
    }
  }
  if(!words)return;
  // What both shots say in the same place, such as the header, never flickers.
  const said=[before,after].map(({scene,frame})=>sampleGraph(scene,frame).filter(l=>l.overlay)),nodes=said.map(list=>list.flatMap(l=>l.nodes.map(node=>JSON.stringify(node))));
  const shared=new Set(nodes[0].filter(n=>nodes[1].includes(n))),amounts=lettering(via,u),one=sheet(1,canvas),g=canvas.getContext('2d');
  const write=(source,layers,keep,amount)=>{
    if(amount<.002)return;
    drawGraph(one,source.scene,source.frame,{part:'lettering',given:layers.map(l=>({...l,nodes:l.nodes.filter(node=>shared.has(JSON.stringify(node))===keep)}))});
    g.save();g.globalAlpha=amount;g.drawImage(one,0,0);g.restore();
  };
  if(shared.size)write(before,said[0],true,1);
  write(before,said[0],false,amounts[0]);write(after,said[1],false,amounts[1]);
}

export function drawFrame(canvas,scene,frame,image) {
  if (scene.kind==='graph') return drawGraph(canvas,scene,frame);
  return drawLegacy(canvas,scene,frame,image);
}
export {finishOf,refine,shadesOf} from '../realm/finish.js';
