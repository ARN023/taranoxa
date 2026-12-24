import {fields} from '../scene/spec.js';
import {sha256} from '../scene/assets.js';
import {motionInfo} from './motion.js';
import {numeric} from './schema.js';

export const pieceKinds=['fragment','geometry','environment','character','skeleton','clip','behavior',
  'material','texture','camera','lighting','path','science','education','direction','recipe','simulation'];
const lights=['directional','ambient','point'];
const variables=track=>track.type==='walk'?[...motionInfo.walkOutputs,...(track.orbit?motionInfo.orbitOutputs:[])].map(k=>track.name+k):[track.name];
const dictionary=()=>Object.create(null);
const expressionFields=new Set([...numeric,'points','point','shift','rotation']);
export function identifier(name) {
  if (typeof name!=='string'||!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(name)||
      Object.hasOwn(Object.prototype,name)||name==='prototype') throw new Error('Invalid composition name. Start with a letter, then letters, digits or underscore only (max 40)');
  return name;
}

// Only expressions are rebound. Literal labels, bone names, operators and
// asset hashes must survive even when they happen to match a binding.
function transform(value,maps,key='',expr=false) {
  if (typeof value==='string') {
    if (expr) return maps.variable(value);
    if (key==='text') return value.replace(/\{(\w+)\}/g,(_,k)=>'{'+maps.variable(k)+'}');
    if (['id','component','material','asset'].includes(key)) return maps[key](value);
    return value;
  }
  if (key==='points'&&Array.isArray(value)) return value.map(v=>transform(v,maps,'vector',true));
  if (Array.isArray(value)) return value.map((v,i)=>
    i===0 && typeof v==='string' && expr && key!=='point' && key!=='vector'?v:transform(v,maps,'',expr));
  if (!value||typeof value!=='object'||value.keys) return value;
  return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,transform(v,maps,
    k==='rotation'||k==='shift'?'vector':k,expressionFields.has(k)||key==='cel'&&!['eyes','ink'].includes(k))]));
}

function locate(scene,kind,select) {
  const g=scene.graph;
  const {name,id,layer,index}=select;
  if(kind==='simulation'){
    fields(select,[],'simulation selector');
    return {space:'3d',value:g.simulation};
  }
  if (kind==='recipe') {
    fields(select,['name'],'recipe selector');
    return {space:'3d',value:g.recipes?.[identifier(name)]};
  }
  if (kind==='direction') {
    fields(select,[],'direction selector');
    return {space:'any',value:g.direction};
  }
  if (['material','texture'].includes(kind)) {
    fields(select,['name'],'material selector');
    const m=g.materials?.[identifier(name)];
    if (!m || kind==='texture'&&!m.texture) throw new Error('Missing material or texture');
    return {space:'3d',value:kind==='texture'?{texture:m.texture}:m};
  }
  if (kind==='behavior') {
    fields(select,['name'],'motion selector');
    const track=g.motion?.find(c=>c.name===name);
    if (!track) throw new Error('Missing motion');
    return {space:'any',value:track};
  }
  if (name!==undefined) {
    fields(select,['name','space'],'component selector');
    const value=g.components?.[identifier(name)];
    if (!value||!['2d','3d'].includes(select.space)||!['fragment','geometry','environment','science','education'].includes(kind)) {
      throw new Error('Invalid graph component selection');
    }
    const reachable=new Set();
    function scan(nodes) {
      for (const node of nodes) {
        if (node.component&&!reachable.has(node.component)) {
          reachable.add(node.component);
          scan(g.components[node.component]);
        }
        if (node.children) scan(node.children);
        for (const bone of node.bones??[]) if (bone.children) scan(bone.children);
      }
    }
    for (const l of g.layers) if (l.space===select.space) scan(l.nodes);
    if (!reachable.has(name)) throw new Error('Component coordinate space mismatch');
    return {space:select.space,value};
  }
  if (id!==undefined) {
    fields(select,['id'],'node selector');
    identifier(id);
    function find(nodes) {
      for (const node of nodes) {
        if (node.id===id) return node;
        const nested=find(node.children??[]);
        if (nested) return nested;
        for (const bone of node.bones??[]) {
          const result=find(bone.children??[]);
          if (result) return result;
        }
      }
    }
    if (!['lighting','camera'].includes(kind)) for (const l of g.layers) {
      const node=find(l.nodes);
      if (node) return {space:l.space,value:[node]};
    }
    throw new Error('Missing layer node');
  }
  fields(select,['layer','index'],'layer selector');
  if (!Number.isInteger(layer)||!g.layers[layer]||index!==undefined&&(!Number.isInteger(index)||!g.layers[layer].nodes[index])) {
    throw new Error('Invalid layer or index');
  }
  const {space,nodes,camera}=g.layers[layer];
  if (kind==='camera') {
    if (!camera||index!==undefined) throw new Error('Expected camera layer');
    return {space,value:camera};
  }
  const subset=index===undefined?nodes:[nodes[index]];
  return {space,value:kind==='lighting'?subset.filter(n=>lights.includes(n.type)):subset};
}

export function selectPiece(scene,kind,select) {
  if (!scene.graph||!pieceKinds.includes(kind)) throw new Error('Unsupported component kind');
  fields(select,['layer','index','id','name','space'],'selector');
  let {space,value}=locate(scene,kind,select);
  if (!value||Array.isArray(value)&&!value.length) throw new Error('Empty component');
  if (['character','skeleton'].includes(kind) && (value.length!==1||value[0].type!=='rig')) throw new Error('Expected rig');
  if (kind==='skeleton') {
    const rig=value[0];
    value=[{type:'rig',bones:rig.bones.map(({children,...bone})=>bone),skins:rig.skins.map(({material,...s})=>s)}];
  }
  if (kind==='clip'&&(value.length!==1||value[0].type!=='model'||value[0].clipTime===undefined)) {
    throw new Error('Select one animated model with clipTime');
  }
  if (kind==='path') {
    if (value.length!==1) throw new Error('Select one path driver');
    value=Object.fromEntries(['x','y','z'].filter(k=>value[0][k]!==undefined).map(k=>[k,value[0][k]]));
    if (!Object.keys(value).length) throw new Error('Missing position');
  }
  const {graph:g,params}=scene;
  const components=dictionary(),materials=dictionary(),assets=new Set(),needed=new Set();
  const maps={
    variable:k=>{needed.add(k);return k;},id:k=>k,
    asset:k=>{assets.add(k);return k;},
    material:k=>{if(!materials[k]) {materials[k]=g.materials[k];transform(materials[k],maps);} return k;},
    component:k=>{if(!components[k]) {components[k]=g.components[k];transform(components[k],maps);} return k;},
  };
  if (kind==='behavior') variables(value).forEach(maps.variable);
  else if (kind!=='recipe') transform(value,maps);
  const bindings=[];
  for (const [name,expr] of [...g.bindings??[]].reverse()) {
    if (needed.has(name)) {bindings.unshift([name,expr]);transform(expr,maps,'',true);}
  }
  const motion=(g.motion??[]).filter(m=>variables(m).some(k=>needed.has(k)));
  for (const track of motion) for (const [key,expr] of Object.entries(track)) {
    if (!['type','name'].includes(key)) transform(expr,maps,'',true);
  }
  const controls=Object.entries(g.controls??{}).filter(([k])=>needed.has(k)).map(([k,v])=>[k,v,params[k]]);
  return {space,value,controls,motion,bindings,components,materials,assets:[...assets].sort(),credits:g.credits??[]};
}

export function promotion(item,spec) {
  if (item.review==='rejected') throw new Error('Rejected source');
  fields(spec,['kind','name','select','tags','author','license'],'promotion');
  const {kind,name,select,tags=[],author='unspecified',license='NOASSERTION'}=spec;
  if (![name,author,license].every(s=>typeof s==='string'&&/^[^\x00-\x1f]{1,96}$/.test(s)&&s.trim())||
      !Array.isArray(tags)||tags.length>12||!tags.every(s=>typeof s==='string'&&/^[a-z0-9-]{1,32}$/.test(s))) {
    throw new Error('Invalid component metadata');
  }
  const data=selectPiece(item.scene,kind,select);
  const entry={ref:item.ref,kind,name,select:Object.fromEntries(Object.keys(select).sort().map(k=>[k,select[k]])),
    tags:[...new Set(tags)].sort(),author,license,space:data.space,requires:kind==='recipe'?'recipe/1':'graph/1',assets:data.assets,
    content:sha256(JSON.stringify(data)),controls:kind==='recipe'?Object.keys(data.value.params??{}):data.controls.map(([k])=>k)};
  return {...entry,digest:sha256(JSON.stringify(entry))};
}

// Link a closed, validated slice into a fresh namespace. Recompute names for
// each placement so two actors can have independent walk and wind controls.
export function linkPiece(target,data,prefix,values={}) {
  const g=target.graph, names=new Map();
  const qualify=k=>identifier(prefix+'_'+k);
  fields(values,data.controls.map(([k])=>k),'component controls');
  for (const [k,range,initial] of data.controls) {
    const key=qualify(k);
    if (Object.hasOwn(g.controls,key)) throw new Error('Control collision');
    g.controls[key]=range;
    target.params[key]=Object.hasOwn(values,k)?values[k]:initial;
    names.set(k,key);
  }
  const maps={variable:k=>names.get(k)??k,id:qualify,component:qualify,material:qualify,asset:k=>k};
  for (const track of data.motion) {
    const local={type:track.type,name:qualify(track.name)};
    for (const [k,v] of Object.entries(track)) if (!['type','name'].includes(k)) local[k]=transform(v,maps,'',true);
    g.motion.push(local);
    const outputs=variables(local);
    variables(track).forEach((k,i)=>names.set(k,outputs[i]));
  }
  for (const [k,v] of data.bindings) {
    g.bindings.push([qualify(k),transform(v,maps,'',true)]);
    names.set(k,qualify(k));
  }
  for (const [k,v] of Object.entries(data.materials)) {
    if (Object.hasOwn(g.materials,qualify(k))) throw new Error('Material collision');
    g.materials[qualify(k)]=v;
  }
  for (const [k,v] of Object.entries(data.components)) {
    if (Object.hasOwn(g.components,qualify(k))) throw new Error('Component collision');
    g.components[qualify(k)]=transform(v,maps);
  }
  // Body ids and joint references live in a private solver namespace.
  if(data.value?.bodies)return transform(data.value,{...maps,id:k=>k});
  return transform(data.value,maps);
}
