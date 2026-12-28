import {evaluate,overshoots,random} from './expression.js';
import {numeric} from './schema.js';
import {applyMotion} from './motion.js';
import {gradeFields,plates,viewFields} from './matte/spec.js';

const defaults={x:0,y:0,z:0,rx:0,ry:0,rz:0,sx:1,sy:1,sz:1,color:'#ffffff',opacity:1};
const materials={emissive:'#000000',metalness:0,roughness:0.52,wireframe:false,unlit:false};
// Ranges that an overshooting ease is held to. Other expressions keep failing.
const size=[0,1e4];
const ranges={opacity:[0,1],reveal:[0,1],roughness:[0,1],metalness:[0,1],lineWidth:[0,512],
  radius:size,height:size,top:size,w:size,h:size,d:size,tube:size,intensity:size,fov:[1,175],span:[.01,1e4]};
function numbers(source,env,initial,wild) {
  const result={...initial,...source};
  for (const key of Object.keys(source)) if (numeric.has(key)) {
    result[key]=evaluate(source[key],env);
    const range=key==='size'&&source.type==='text'?[1,512]:ranges[key];
    if (range&&overshoots(source[key],wild)) result[key]=Math.min(range[1],Math.max(range[0],result[key]));
  }
  return result;
}
function within(value,lo,hi,key) {
  if (value<lo || value>hi) throw new Error('Graph sample out of range: '+key);
}

export function sampleGraph(scene,frame,fps=30,offset=0) {
  const {params,graph}=scene;
  const total=params.seconds*fps;
  if (!Number.isInteger(frame)||frame<0||frame>=total) throw new Error('Frame outside graph');
  if(!Number.isFinite(offset)||Math.abs(offset)>.25)throw Error('Invalid exposure time');
  frame=Math.min(total-1,Math.max(0,frame+offset));
  const global={...params,u:frame/(total-1),t:(frame+(graph.startFrame??0))/fps,pi:Math.PI,i:0,n:1};
  applyMotion(graph,params,global);
  const wild=new Set();
  for (const [key,value] of graph.bindings??[]) {
    global[key]=evaluate(value,global);
    if (overshoots(value,wild)) wild.add(key);
  }
  let stream=graph.seed;
  function expand(list,scope,space,parentScale=1) {
    const output=[];
    for (const node of list) {
      for (let i=0;i<(node.repeat??1);i++) {
        const seed=++stream;
        const env={...scope,...(node.repeat?{i,n:node.repeat}:{}),rand:random(seed)};
        const world=space==='3d';
        const finish=node.material?graph.materials[node.material]:{};
        const v=numbers(node,env,world?{...defaults,...materials,...finish,radius:1,height:1,w:1,h:1,d:1,tube:0.1,intensity:1}:defaults,wild);
        const scale=parentScale*Math.max(Math.abs(v.sx),Math.abs(v.sy),Math.abs(v.sz));
        within(scale,0,10000,'nested scale');
        within(v.opacity,0,1,'opacity');
        if (v.lineWidth!==undefined) within(v.lineWidth,0,512,'stroke width');
        if (world) {
          v.top??=v.type==='annulus'?.72*v.radius:v.radius;
          if(v.type==='annulus'&&v.top>=v.radius)throw Error('Invalid annulus radii');
          for (const key of ['roughness','metalness']) within(v[key],0,1,key);
          for (const key of ['radius','height','top','w','h','d','tube','intensity']) within(v[key],0,1e4,key);
        }
        if (node.children || node.component) {
          v.type='group';
          v.children=expand(node.children??graph.components[node.component],env,space,scale);
        }
        if(node.bake){
          const frame=Math.round(env.t*30);
          let a=0,b=node.bake.length;
          while(b-a>1){const m=(a+b)>>1;if(node.bake[m][0]<=frame)a=m;else b=m}
          [v.x,v.y,v.z,...v.quaternion]=node.bake[a].slice(1).map(q=>q/10000);
          delete v.bake;
        }
        if (node.type==='rig') {
          const vector=values=>(values??[0,0,0]).map(x=>evaluate(x,env));
          v.bones=node.bones.map(b=>({...b,rotation:vector(b.rotation),shift:vector(b.shift),
            children:b.children?expand(b.children,env,space,scale):[]}));
          v.skins=node.skins.map(s=>({...defaults,...materials,...(s.material?graph.materials[s.material]:{}),...s,type:'skin'}));
        }
        if(node.cel){
          v.cel={...node.cel};
          for(const key of ['lid','look','brow','smile','open']){
            const n=evaluate(node.cel[key],env);
            within(n,-2,2,'cel face');
            v.cel[key]=Math.min(1,Math.max(['lid','open'].includes(key)?0:-1,n));
          }
        }
        if (node.type==='panel') {v.pixels=node.pixels??256;v.art=expand(node.art,env,'2d');}
        if (node.text!==undefined) {
          v.text=node.text.replace(/\{(\w+)\}/g,(_,key)=>String(Number(env[key].toFixed(2))));
          if(v.counter!==undefined)v.text=v.text.replace('#',String(Math.round(v.counter)));
          if(v.reveal!==undefined)within(v.reveal,0,1,'reveal');
          within(v.size??24,1,512,'size');
        }
        if (node.points) v.points=node.points.map(p=>p.map(value=>evaluate(value,env)));
        if (node.grid) {
          const {columns,rows,point}=node.grid;
          v.columns=columns;
          v.points=[];
          for (let j=0;j<rows;j++) for (let col=0;col<columns;col++) {
            env.a=col/(columns-1); env.b=j/(rows-1);
            v.points.push(point.map(q=>evaluate(q,env)));
          }
        }
        if (node.type==='nebula')v.seed=graph.seed;
        if (node.type==='particles') {v.seed=seed;v.t=env.t;}
        if (node.type==='model') {
          v.clipTime??=env.t;
          within(v.clipTime,0,10000,'clip time');
        }
        output.push(v);
      }
    }
    return output;
  }
  // Overshooting eases may leave a plate's range for a frame. Hold them at its edge.
  const settle=(given,fields)=>{const out={};for(const key in fields){const {value,lo,hi}=fields[key];const n=given[key]===undefined?value:evaluate(given[key],global);if(!Number.isFinite(n))throw Error('Graph sample out of range: '+key);out[key]=Math.min(hi,Math.max(lo,n))}return out};
  return graph.layers.map(layer=>{
    if(layer.space==='realm')return {...layer,time:global.t,seconds:scene.params.seconds};
    if(layer.space==='matte')return {space:'matte',time:global.t,view:settle(layer.view??{},viewFields),grade:settle(layer.grade??{},gradeFields),...layer.mix?{mix:layer.mix}:{},
      nodes:layer.nodes.map(node=>({type:node.type,...node.kind?{kind:node.kind}:{},...plates[node.type].colors,...Object.fromEntries(['color','accent','warm','glow'].filter(k=>node[k]).map(k=>[k,node[k]])),...settle(node,plates[node.type].fields)}))};
    const nodes=expand(layer.nodes,global,layer.space);
    const blocks={...layer.pixel?{pixel:layer.pixel}:{},...layer.blur?{blur:Math.min(40,Math.max(0,evaluate(layer.blur,global)))}:{},...layer.shade?{shade:layer.shade}:{},...layer.relief?{relief:layer.relief}:{},...layer.overlay?{overlay:true}:{},...layer.mix?{mix:layer.mix}:{}};
    if (layer.space==='2d') return {space:'2d',nodes,...blocks};
    const camera=numbers(layer.camera,global,{x:0,y:0,z:10,tx:0,ty:0,tz:0,fov:45,span:10},wild);
    within(camera.fov,1,175,'fov'); within(camera.span,0.01,1e4,'span');
    if (Math.hypot(camera.x-camera.tx,camera.y-camera.ty,camera.z-camera.tz)<1e-5) throw new Error('Degenerate camera');
    return {space:'3d',camera,nodes,...blocks,...(graph.direction?.world||graph.direction?.lens?.grain?{time:global.t}:{}),...(graph.direction?{direction:graph.direction}:{})};
  });
}
