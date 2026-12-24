import {validateScene} from '../scene/spec.js';
import {verifyResources} from './assets.js';
import {selectPiece} from './pieces.js';
import {construct,stageAssemblies} from './recipes.js';
import {bake} from './dynamics.js';
import {artLights} from './direction.js';

// A standalone component is an ordinary graph scene with a small preview
// harness. Keep only the chosen data and its transitive dependencies.
export function isolate({piece,data,assets},source) {
  const {kind,digest,name,author,license,tags}=piece;
  const {value,controls,motion,bindings,components,materials}=data;
  const space=data.space==='any'?'3d':data.space;
  const params={seconds:source.params.seconds};
  const credits=[...data.credits,{digest,author,license,kind,origin:piece.ref.split('@')[1]}];
  const graph={version:1,seed:source.graph.seed,background:source.graph.background,credits,
    controls:{},motion,bindings,components:{...components},materials:{...materials},layers:[]};
  for (const [key,range,initial] of controls) {
    graph.controls[key]=range;
    params[key]=initial;
  }
  const camera={type:'orthographic',span:6,y:2,ty:.75,z:11};
  const demo={type:'sphere',radius:1.18,color:'#84e3db'};
  const lights=[{type:'ambient',intensity:1.3},{type:'directional',x:4,y:7,z:4,intensity:3}];
  const layer=space==='3d'?{space,camera,nodes:[]}:{space,nodes:[]};
  graph.layers.push(layer);
  let select={layer:0,index:0};
  if(kind==='simulation'){
    graph.simulation=value;
    layer.nodes=[{type:'group',children:bake(value)},...lights];
    select={};
  } else if (kind==='recipe') {
    const {nodes,bounds}=construct(value);
    const node={type:'group',children:nodes};
    const {target,distance}=stageAssemblies({order:['part']},new Map([['part',{node,bounds,scale:1}]]));
    layer.camera={...camera,span:distance*.72,z:distance*2,y:target[1]+distance*.24,ty:target[1]};
    layer.nodes=[node,...lights];
    graph.recipes={part:value};
    select={name:'part'};
  } else if (kind==='direction') {
    graph.direction=value;
    graph.background=value.zenith;
    layer.nodes=[{...demo,color:value.accent},...artLights(value)];
    select={};
  } else if (kind==='camera') {
    layer.camera=value;
    layer.nodes=[demo,...lights];
    select={layer:0};
  } else if (kind==='lighting') {
    layer.nodes=[...value,demo];
    select={layer:0};
  } else if (kind==='material'||kind==='texture') {
    graph.materials.finish=value;
    layer.nodes=[{type:'sphere',radius:1.58,material:'finish'},...lights];
    select={name:'finish'};
  } else if (kind==='behavior') {
    const key=value.type==='walk'?value.name+'Height':value.name;
    layer.nodes=[{...demo,y:key,radius:.42},...lights];
    select={name:value.name};
  } else if (kind==='path') {
    layer.nodes=space==='3d'?[{...demo,...value,radius:.28},...lights]:
      [{type:'circle',...value,radius:22,color:'#84e3db'}];
  } else {
    layer.nodes=value.length===1?[value[0]]:[{type:'group',children:value}];
    if (space==='3d' && !['ambient','point','directional'].includes(layer.nodes[0].type)) layer.nodes.push(...lights);
  }
  const scene=validateScene({version:1,kind:'graph',params,graph});
  const info=verifyResources(scene,assets);
  if (kind==='clip'&&!info.some(x=>x.rig?.clipSeconds>0)) throw new Error('Missing embedded animation');
  selectPiece(scene,kind,select);
  return {scene,spec:{kind,name,tags,author,license,select}};
}
