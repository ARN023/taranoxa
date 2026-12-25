import {bundleCanvas} from '../../tools/scene-bundle.mjs';
import {withCanvas,installGraph} from '../../tools/canvas-render.mjs';
import {adapt,fingerprint} from '../scene/bridge.js';
import {identifier} from './pieces.js';

// Runs in the same offline page as production. Removal changes opacity only,
// retaining traversal order, random streams, animation, camera and environment.
// Difference includes shadows. It is not a semantic segmentation mask.
function measure({frames,subject}){
  const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  const {width:w,height:h}=canvas;
  const original=window.sceneGraphs.get('probe'),hidden=structuredClone(original);
  hidden.graph.layers.flatMap(l=>l.nodes??[]).find(n=>n.id===subject).opacity=0;
  function draw(scene,frame){
    ctx.reset();
    window.Taranoxa.drawFrame(canvas,scene,frame);
    return ctx.getImageData(0,0,w,h).data;
  }
  const light=(a,i)=>(54*a[i]+183*a[i+1]+19*a[i+2])/256;
  const round=v=>Math.round(v*10000)/10000;
  return frames.map(frame=>{
    const a=draw(original,frame),b=draw(hidden,frame);
    let sum=0,edges=0,clipped=0,signal=0,count=0,border=0;
    for(let y=0;y<h;y+=2) for(let x=0;x<w;x+=2){
      const i=4*(x+w*y),l=light(a,i);
      sum+=l;
      if(l<4||l>251)clipped++;
      if(x>0&&Math.abs(l-light(a,i-8))>26)edges++;
      const diff=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
      if(diff>=16){
        count++;signal+=diff;
        if(x<6||x>=w-6||y<6||y>=h-6)border++;
      }
    }
    const n=w*h/4;
    return {frame,coverage:round(count/n),signal:round(signal/(255*n)),border,
      luma:round(sum/(255*n)),edges:round(edges/n),clipped:round(clipped/n)};
  });
}

function summarize(samples){
  const mean=k=>samples.reduce((s,p)=>s+p[k],0)/samples.length;
  const warnings=[];
  if(samples.some(p=>p.coverage<.003))warnings.push('little-subject-evidence');
  if(samples.some(p=>p.border>12))warnings.push('subject-near-edge');
  if(mean('edges')>.18) warnings.push('high-edge-density');
  if(mean('luma')<.09||mean('luma')>.94)warnings.push('extreme-luma');
  return {samples,warnings,signal:mean('signal'),coverage:mean('coverage')};
}
export function improves(before,after){
  return after.signal>=before.signal*1.15+.0005&&after.coverage>=before.coverage+.002&&
    after.samples.every((a,i)=>{
      const b=before.samples[i];
      return a.signal+.0002>=b.signal*.98&&a.coverage+.001>=b.coverage*.98&&
        a.border<=b.border+12&&a.clipped<=b.clipped+.04;
    });
}
export async function refineShot(req,current,assets,hints){
  const {scene}=current,subject=identifier(req.subject);
  const roots=new Map(scene.graph.layers.flatMap(l=>(l.nodes??[]).filter(n=>n.id).map(n=>[n.id,n])));
  const target=roots.get(subject);
  if(!target||['ambient','point','directional'].includes(target.type))throw Error('Watch a visual root node');
  const inferred=hints.find(h=>h.code==='possible-occlusion'&&h.id.startsWith(subject+'+'))?.id.split('+')[1];
  const obstacle=req.obstacle===undefined?inferred:identifier(req.obstacle);
  const block=roots.get(obstacle);
  if(req.obstacle!==undefined&&(!block||obstacle===subject))throw Error('Expected distinct obstacle root');
  const frames=[...new Set([.1,.5,.9].map(t=>current.in+Math.round((current.out-current.in-1)*t)))];
  return withCanvas(await bundleCanvas(false,true),async page=>{
    const loaded=new Set();
    const inspect=async s=>{
      await installGraph(page,s,'probe',assets,loaded);
      return summarize(await page.evaluate(measure,{subject,frames}));
    };
    const before=await inspect(scene);
    const result={subject,obstacle,before,attempts:[],accepted:false,assessment:'pixel proxy only'};
    // Only relocate a static foreground prop. Never edit a light, the hero,
    // rig, moving layer, overlay text or camera to maximize the signal.
    if(!block||obstacle===subject||!scene.graph.layers.some(l=>l.space==='3d'&&l.nodes.includes(block)&&l.nodes.includes(target))||
      [block,...block.children??[]].some(n=>n.repeat||Object.values(n).some(v=>Array.isArray(v)&&v!==n.children||v&&typeof v==='object'&&!Array.isArray(v)))||
      !['box','sphere','icosahedron','cylinder','cone','group'].includes(block.type)||
      block.type==='group'&&!block.children.every(n=>['box','sphere','icosahedron','cylinder','cone'].includes(n.type))||
      ![block.x??0,block.y??0,block.z??0].every(Number.isFinite))return result;
    const cam=scene.graph.layers.find(l=>l.nodes?.includes(block)).camera;
    const offset=(block.x??0)-(Number.isFinite(target.x)?target.x:0);
    const distance=cam.type==='orthographic'&&Number.isFinite(cam.span)?cam.span:
      Number.isFinite(cam.z)?Math.abs(cam.z-(block.z??0))*.64:4;
    const sign=offset<0?-1:1;
    for(const extent of [.48,.78]){
      const x=(block.x??0)+sign*Math.max(.5,distance*extent);
      const patch={nodes:{[obstacle]:{x}}};
      const next=adapt(scene,{version:1,base:fingerprint(scene),...patch});
      const after=await inspect(next);
      const accepted=improves(before,after);
      result.attempts.push({patch,after,accepted});
      if(accepted)return {...result,accepted,patch};
    }
    return result;
  });
}
