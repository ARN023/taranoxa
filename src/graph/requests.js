import {fields,validateScene} from '../scene/spec.js';
import {SceneLibrary} from '../scene/library.js';
import {sceneId} from '../scene/pack.js';
import {sha256} from '../scene/assets.js';
import {identifier} from './pieces.js';
import {intentGuide,enforceBudget} from './intent.js';
import {sampleGraph} from './sample.js';
import {graphCapabilities,describeGraph,dependencies} from './schema.js';
import {characterInfo} from './character.js';
import {recipeGuide} from './recipes.js';
import {artGuide} from './direction.js';
import {verifyResources} from './assets.js';

export function discoverSchema(topic='summary',permits,actions,extensions,libraries,director) {
  const topics={director,recipes:recipeGuide,art:artGuide,intent:intentGuide,graph:graphCapabilities,character:characterInfo,
    actions:Object.fromEntries(Object.entries(actions).filter(([op])=>permits.has(op))),
    components:{kinds:intentGuide.pieceKinds,select:['id','layer + optional index','name + space (graph component)','name (material or behavior)'],
      promotion:{kind:'geometry',name:'sample',select:{id:'beads'},tags:['ring'],author:'local',license:'NOASSERTION'}},
    repair:{base:'use validate.base',edits:[{path:['subjects',0,'props','radius'],value:1}]}};
  if (topic==='summary') return {version:1,topics:Object.keys(topics),actions:Object.keys(topics.actions),extensions,libraries,
    subjects:Object.keys(intentGuide.kinds),layouts:intentGuide.layouts,behaviors:intentGuide.behaviors,limits:graphCapabilities.limits,
    example:{version:1,op:'generate',id:'ring',intent:{subjects:[intentGuide.examples.shape]}}};
  if (typeof topic!=='string'||!Object.hasOwn(topics,topic)) throw new Error('Unsupported schema topic');
  return {version:1,topic,schema:structuredClone(topics[topic])};
}

export function applyEdits(data,edits,max=16) {
  if (!Array.isArray(edits)||!edits.length||edits.length>max) throw new Error('Expected 1..16 edits');
  for (const edit of edits) {
    fields(edit,['path','value'],'edit');
    const {path,value}=edit;
    if (!Array.isArray(path)||!path.length||path.length>32||value===undefined) throw new Error('Invalid edit');
    let target=data;
    for (const [i,key] of path.entries()) {
      if (!target||typeof target!=='object'||(Array.isArray(target)?!Number.isInteger(key)||key<0||key>=target.length:
          typeof key!=='string'||!identifier(key))) throw new Error('Invalid edit path');
      if (i===path.length-1) target[key]=value;
      else {
        if (!Object.hasOwn(target,key)) throw new Error('Missing edit target');
        target=target[key];
      }
    }
  }
  return data;
}

export async function processComposition(request,{location,compile,resources,signature,prepare=false,startFrame=0}) {
  const {op,ref}=request;
  const isIntent=Object.hasOwn(request,'intent');
  if (isIntent===Object.hasOwn(request,'scene')||op==='extend'&&ref===undefined) throw new Error('Choose intent or graph and supply required reference');
  const payload=isIntent?request.intent:request.scene;
  const serialized=JSON.stringify([ref??null,isIntent,payload]);
  if (Buffer.byteLength(serialized)>160*1024) throw new Error('Composition input budget');
  const base=sha256(serialized);
  if (op==='repair'&&request.base!==base) throw new Error('Repair base mismatch');
  const input=op==='repair'?applyEdits(structuredClone(payload),request.edits):payload;
  if (op==='repair'&&JSON.stringify(payload)===JSON.stringify(input)) throw new Error('No repair change');
  const grants=new Map(resources),imports=new Map();
  let parent,step='input';
  try {
    if (ref!==undefined) {
      if (!isIntent||typeof ref!=='string'||!ref.includes('@')) throw new Error('Pin extension to a graph revision');
      const library=new SceneLibrary(location());
      try {
        const item=library.get(ref);
        if (!item.scene.graph||item.review==='rejected') throw new Error('Incompatible extension base');
        parent={...item.scene,parent:item.revision};
        for (const [k,v] of await library.asset(ref)) grants.set(k,v);
      } finally {library.close();}
    }
    step='imports';
    if (isIntent && input?.imports!==undefined) {
      if (!Array.isArray(input.imports)||input.imports.length>16) throw new Error('Import budget');
      for (const spec of input.imports) {
        const {as,kind,query,digest}=spec;
        identifier(as);
        if (imports.has(as)||typeof kind!=='string'||(!digest&&!query)) throw new Error('Specify unique alias, kind and digest or query');
        const library=new SceneLibrary(location(spec.library));
        try {
          const resolved=await library.resolvePiece({kind,query,digest});
          imports.set(as,resolved);
          for (const [k,v] of resolved.assets) grants.set(k,v);
          if (new Set([...imports.values()].flatMap(v=>v.data.assets)).size>4) throw new Error('Import asset budget');
        } finally {library.close();}
      }
    }
    step='compile';
    const built=isIntent?compile.intent(input,imports,parent):{scene:compile(input)};
    const scene=startFrame?validateScene({...built.scene,graph:{...built.scene.graph,startFrame}}):built.scene;
    const usage=startFrame?enforceBudget(scene,input.budget):built.usage;
    if (!scene.graph||!parent&&scene.parent) throw new Error('Expected independent graph');
    const report={usage:usage??enforceBudget(scene),resolved:[...imports].map(([as,{piece}])=>({as,digest:piece.digest,ref:piece.ref}))};
    step='resources';
    const selected=new Map(dependencies(scene).map(({hash})=>[hash,grants.get(hash)]));
    verifyResources(scene,selected);
    if (prepare) return {scene,selected,...report};
    if (op==='validate') {
      step='sample';
      for (let f=0;f<report.usage.frames;f++) sampleGraph(scene,f);
      return {valid:true,base,...report,...describeGraph(scene)};
    }
    const id=sceneId(request.id);
    const library=new SceneLibrary(location(),{create:true});
    try {
      const item=await library.generate(id,scene,selected,op);
      if (item.review==='rejected') throw new Error('Rejected revision');
      return {strategy:op.toUpperCase(),...signature(item),inserted:item.inserted,parent:item.parent,...report};
    } finally {library.close();}
  } catch (error) {
    if (op!=='validate') throw error;
    const match=error.message.match(/^subjects\/(\d+) /);
    const message=error.code?'Could not load local dependency':error.message.slice(0,300);
    return {valid:false,base,issues:[{stage:step,message,path:match?['subjects',Number(match[1])]:[]}]};
  }
}
