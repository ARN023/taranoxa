import {join} from 'node:path';
import {fields,video} from '../scene/spec.js';
import {createCompiler} from './compiler.js';
import {context,fingerprint} from '../scene/bridge.js';
import {SceneLibrary} from '../scene/library.js';
import {sceneId} from '../scene/pack.js';
import {describeGraph,graphCapabilities,dependencies} from './schema.js';
import {verifyResources} from './assets.js';
import {characterScene} from './studio.js';
import {characterInfo} from './character.js';
import {intentGuide} from './intent.js';
import {isolate} from './capsule.js';
import {selectPiece} from './pieces.js';
import {inspectModel} from './model.js';
import {processComposition,discoverSchema} from './requests.js';
import {direct,editCut,directorGuide} from './director.js';
import {rankPieces} from './ranking.js';

const actions={
  direct:['id','story','expectedChoices'],plan:['id','story'],rank:['library','criteria'],
  refine:['cut','shot','subject','obstacle','dryRun'],cut:['cut'],rollback:['cut'],diagnose:['ref','cut','shot','watch'],revise:['cut','shot','patch','watch','dryRun'],
  capabilities:[],search:['library','query','capabilities','offset'],inspect:['ref','library'],
  generate:['id','scene','parts','character','intent'],reuse:['ref','library','query','capabilities'],
  schema:['topic'],promote:['ref','spec'],components:['library','kind','query','digest','offset'],
  extract:['library','digest','id'],
  compose:['id','intent'],extend:['id','ref','intent'],validate:['intent','scene','ref'],
  repair:['id','intent','scene','base','edits','ref'],import:['pack'],
  adapt:['ref','patch'],history:['ref'],preview:['ref','name','frame'],
  render:['ref','name'],interactive:['ref','name'],export:['ref','name'],
};
const extensions={preview:'.png',render:'.mp4',interactive:'.html',export:'.tscene'};
const signature=({ref,scene,review})=>({ref,review,...describeGraph(scene)});

function selectAssets(scene,resources) {
  return new Map(dependencies(scene).map(({hash})=>[hash,resources.get(hash)]));
}

// Host grants paths and operations. JSON can never name a filesystem path, URL,
// JS module, credential or provider. Supply only explicitly approved libraries.
export function createRuntime({project,output=project,libraries=new Map(),resources=new Map(),primitives=new Map(),packs=new Map(),
  allow=Object.keys(actions)}={}) {
  const permits=new Set(allow);
  const compile=createCompiler(primitives);
  const extensionsAvailable=[...primitives.keys()];
  const sources=new Map([...libraries,['local',project]]);
  function location(alias='local') {
    if (!sources.has(alias)||!sources.get(alias)) throw new Error('Unknown library');
    return sources.get(alias);
  }
  async function compose(input,parts=[]) {
    const scene=structuredClone(input);
    if (!Array.isArray(parts)||parts.length>16) throw new Error('Invalid component list');
    for (const part of parts) {
      fields(part,['library','ref','component','as'],'component import');
      if (typeof part.as!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(part.as)||
          typeof part.ref!=='string'||!part.ref.includes('@')||typeof part.component!=='string') {
        throw new Error('Pin component reference and alias');
      }
      const source=new SceneLibrary(location(part.library));
      try {
        const item=source.get(part.ref);
        const components=item.scene.graph?.components??{};
        if (item.review==='rejected'||!Object.hasOwn(components,part.component)) throw new Error('Unavailable component');
        const target=scene.graph.components??={};
        if (Object.hasOwn(target,part.as)) throw new Error('Component already defined');
        // Snapshot data only. Bindings and asset grants must be provided in the
        // new graph's own environment. Validation resolves all references.
        target[part.as]=components[part.component];
      } finally {source.close();}
    }
    return compile(scene);
  }

  return async function execute(request) {
    const op=request?.op;
    if (typeof op!=='string'||!Object.hasOwn(actions,op)||!permits.has(op)||request.version!==1) {
      throw new Error('Unsupported or denied runtime operation');
    }
    fields(request,['version','op',...actions[op]],'request');
    if (op==='schema') return discoverSchema(request.topic,permits,actions,extensionsAvailable,[...sources.keys()],directorGuide);
    if (op==='rank') return rankPieces(location(request.library),request.criteria);
    if (op==='direct'||op==='plan') return direct(request,{location,compile,resources,expectedChoices:request.expectedChoices});
    if (op==='import') {
      if (typeof request.pack!=='string'||!packs.has(request.pack)) throw new Error('Unknown pack grant');
      const item=await SceneLibrary.importPack(location(),packs.get(request.pack));
      return {...signature(item),inserted:item.inserted};
    }
    if (op==='generate') {
      const choices=['scene','character','intent'].filter(k=>Object.hasOwn(request,k));
      if (choices.length!==1||(!choices.includes('scene')&&request.parts!==undefined)) throw new Error('Choose a single generation input');
    }
    if (['validate','repair','compose','extend'].includes(op)||op==='generate'&&Object.hasOwn(request,'intent')) {
      return processComposition(request,{location,compile,resources,signature});
    }
    if (op==='capabilities') return {version:1,video,graph:structuredClone(graphCapabilities),character:structuredClone(characterInfo),
      actions:Object.fromEntries(Object.entries(actions).filter(([name])=>permits.has(name)).map(([k,v])=>[k,[...v]])),
      profiles:['graph/1','procedural/1','png-card/1'],libraries:[...sources.keys()],primitives:extensionsAvailable.slice(),
      intent:structuredClone(intentGuide),
      minimal:{version:1,kind:'graph',params:{seconds:2},graph:{version:1,seed:1,background:'#081322',
        layers:[{space:'2d',nodes:[{type:'circle',id:'dot',x:['*',1280,'u'],y:360,radius:60,color:'#6de9c8'}]}]}}};
    if (op==='generate') {
      const id=sceneId(request.id);
      if (Object.hasOwn(request,'character') && (Object.hasOwn(request,'scene')||Object.hasOwn(request,'parts'))) {
        throw new Error('Choose character or scene');
      }
      const scene=Object.hasOwn(request,'character')?characterScene(request.character):await compose(request.scene,request.parts);
      if (!scene.graph || scene.parent) throw new Error('Generate requires a new graph without parent');
      const granted=selectAssets(scene,resources);
      verifyResources(scene,granted);
      const target=new SceneLibrary(location(),{create:true});
      try {
        const item=await target.generate(id,scene,granted);
        if (item.review==='rejected') throw new Error('Rejected revision');
        return {strategy:'GENERATE',...signature(item),inserted:item.inserted};
      } finally {target.close();}
    }
    const library=new SceneLibrary(location(request.library));
    try {
      if (['cut','rollback','diagnose','revise','refine'].includes(op)) return await editCut(request,library);
      if (op==='components') return {results:library.pieces(request)};
      if (op==='extract') {
        if (typeof request.digest!=='string') throw new Error('Pin component digest');
        const entry=await library.resolvePiece({digest:request.digest});
        const {scene,spec}=isolate(entry,library.get(entry.piece.ref).scene);
        const local=new SceneLibrary(location(),{create:true});
        try {
          const saved=await local.generate(sceneId(request.id),scene,entry.assets,'extract');
          if (saved.review==='rejected') throw new Error('Rejected destination revision');
          return {...signature(saved),spec,inserted:saved.inserted};
        } finally {local.close();}
      }
      if (op==='promote') {
        if (typeof request.ref!=='string'||!request.ref.includes('@')) throw new Error('Pin promotion to id@revision');
        if (request.spec?.kind==='clip') {
          const {scene}=library.get(request.ref);
          const [model]=selectPiece(scene,'clip',request.spec.select).value;
          const bytes=(await library.asset(request.ref)).get(model.asset);
          if (!inspectModel(bytes,model.asset).rig?.clipSeconds) throw new Error('Missing embedded animation');
        }
        return library.promote(request.ref,request.spec);
      }
      if (op==='search') return {results:library.discover(request.query,request.capabilities,request.offset)};
      let ref=request.ref;
      if (op==='reuse' && ref===undefined) {
        if (!request.query && !request.capabilities?.length) throw new Error('Supply reuse criteria');
        ref=library.discover(request.query,request.capabilities)[0]?.ref;
        if (!ref) throw new Error('No compatible scene');
      }
      if (typeof ref!=='string') throw new Error('Expected a scene reference');
      const item=library.get(ref);
      if (op==='inspect') return {...signature(item),scene:item.scene,context:context(item.scene)};
      if (op==='history') return {events:library.history(item.ref),parent:item.parent,parentAvailable:item.parentAvailable};
      if (item.review==='rejected') throw new Error('Rejected scene');
      if (op==='reuse') {
        if (request.ref!==undefined && request.query!==undefined) throw new Error('Choose a reference or a query');
        if (request.capabilities!==undefined && (!Array.isArray(request.capabilities)||
            !request.capabilities.every(key=>describeGraph(item.scene).capabilities.includes(key)))) {
          throw new Error('Incompatible reuse request');
        }
        return {strategy:'REUSE',...signature(await library.reuse(item.ref,location()))};
      }
      if (op==='adapt') {
        const updated=library.adapt(item.ref,request.patch);
        if (updated.review==='rejected') throw new Error('Rejected revision');
        return {strategy:'ADAPT',...signature(updated),parent:fingerprint(item.scene)};
      }
      const name=sceneId(request.name);
      if (op==='preview' && request.frame!==undefined && !Number.isInteger(request.frame)) throw new Error('Invalid preview frame');
      if (/^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(name)) throw new Error('Reserved filename');
      const artifact=name+extensions[op];
      if (!output) throw new Error('No output directory granted');
      const file=join(output,artifact);
      if (op==='export') await library.exportPack(item.ref,file);
      else await library.render(item.ref,file,op,{frame:request.frame});
      return {ref:item.ref,artifact};
    } finally {library.close();}
  };
}
