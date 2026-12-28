import {physicsSpec} from './physics-spec.js';
import {bake,dynamicsGuide} from './dynamics.js';
import {fields} from '../scene/spec.js';
import {buildCharacter} from './character.js';
import {linkPiece,identifier,pieceKinds,selectPiece} from './pieces.js';
import {plus,times,fade,distribute,animate,cameraPlan,vector,offset,series,curve,terrain,behaviors,layouts} from './layout.js';
import {registry} from './schema.js';
import {bounded} from './expression.js';
import {artDirection,artLights,artGuide} from './direction.js';
import {landscape} from './landscape.js';
import {construct,stageAssemblies,validateRecipes} from './recipes.js';
import {swatches,finishes} from './swatches.js';
import {graphic,graphics} from './graphics.js';
import {dress,personGuide} from './person.js';
import {perform} from './perform.js';

const common=['id','kind','space','at','relative','scale','layout','actions','window','set','drive'];
const kinds={simulation:['options','from'],label:['options'],connector:['options'],assembly:['from','values'],shape:['shape','props','tint'],raw:['nodes'],group:['children'],actor:['options','orbit','travel','grade','act','person','speech'],landscape:['options'],
  land:['options','props'],series:['options'],curve:['options'],piece:['from','values','act']};
const settings=['seconds','seed','background','sky','subjects','camera','lighting','controls','bindings',
  'materials','motion','imports','overrides','budget','art','backdrop','recipes','stage'];
export const intentGuide={version:1,dynamicsGuide,finishes,graphics,person:personGuide,settings,common,kinds,behaviors,layouts,pieceKinds,
  orbit:'person only, orbit {radius,start} moves around the actor placement facing inwards. Radius in world units. Use stride <= .48 and nonzero cadence.',
  units:'seconds 1..10, 2d top-left pixels, 3d Y up, angles radians, normalized window [start,end]',
  parameters:{layout:{line:'count step',grid:'count step columns',scatter:'count width depth',ring:'count radius'},
    actions:{spin:'axis rate amount phase',drift:'axis rate amount phase',orbit:'amount rate phase',
      float:'axis rate amount phase',pulse:'amount rate phase',grow:'start end ease',blend:'axis from to weight'},
    land:'width depth grade heading relief resolution scale road',series:'values width height palette delay labels format (bars or line)',
    curve:'point samples stroke width color, parameter s from 0 to 1',
    camera:'focus target distance azimuth elevation sweep push span, or graph camera',
    lighting:'ambient key rim tint back shadows, or graph light nodes',
    budget:'bytes nodes layers frames, optional stricter ceilings'},
  examples:{
    shape:{id:'beads',kind:'shape',shape:'sphere',props:{radius:.23,color:'#10baaa'},
      layout:{type:'ring',count:16,radius:2},actions:[{type:'spin',rate:.4}]},
    actor:{id:'lead',kind:'actor',options:{species:'hare',heading:1},travel:true,grade:.1},
    land:{id:'hill',kind:'land',options:{grade:.1,heading:1,road:1.4},props:{color:'#55775b'}},
    series:{id:'trend',kind:'series',space:'2d',at:[640,540],options:{values:[2,1,4],labels:['A','B','C']}},
    curve:{id:'arc',kind:'curve',space:'2d',options:{point:[['*',900,'s'],['*',110,['sin',['*',6,'s']]]]}},
    import:{as:'bird',kind:'character',query:'courier',library:'local'},
    piece:{id:'pilot',kind:'piece',from:'bird',values:{wind:.5}},
    relative:{to:'lead',offset:[1,2,0]},camera:{focus:'lead',target:[0,1,0],distance:7,sweep:.45},
    controls:{height:[1,0,2,.01]},sky:['#162744','#ce775c'],lighting:{ambient:1,key:3,rim:2,shadows:true}},
};
const list=(a,max,label)=>{
  if (!Array.isArray(a)||a.length>max) throw new Error('Invalid '+label+' list (maximum '+max+')');
  return a;
};
function merge(target,values) {
  if (!values||Object.getPrototypeOf(values)!==Object.prototype) throw new Error('Expected composition map');
  for (const [k,v] of Object.entries(values)) {
    identifier(k);
    if (Object.hasOwn(target,k)) throw new Error('Duplicate declaration '+k);
    target[k]=v;
  }
}
function lighting(spec={}) {
  if (Array.isArray(spec)) return spec;
  fields(spec,['ambient','key','rim','tint','back','shadows'],'lighting');
  const {ambient=1.2,key=3.6,rim=2,tint='#ffedd7',back='#a1dbff',shadows=false}=spec;
  return [{type:'ambient',intensity:ambient},{type:'directional',intensity:key,color:tint,x:5,y:8,z:6,shadow:shadows},
    {type:'directional',intensity:rim,color:back,x:-5,y:4,z:-3}];
}
function applyOverrides(g,changes) {
  const ids=new Map();
  function collect(nodes) {
    for (const node of nodes) {
      if (node.id) ids.set(node.id,node);
      if (node.children) collect(node.children);
      for (const bone of node.bones??[]) if (bone.children) collect(bone.children);
    }
  }
  for (const l of g.layers) collect(l.nodes);
  for (const nodes of Object.values(g.components)) collect(nodes);
  fields(changes,[...ids.keys()],'overrides');
  for (const [id,attrs] of Object.entries(changes)) {
    fields(attrs,['x','y','z','rx','ry','rz','sx','sy','sz','opacity','color','material','text','stroke','radius','size','wireframe'],'override');
    Object.assign(ids.get(id),attrs);
  }
}

// Front end only. Everything below becomes ordinary graph/1 data before
// validation, sampling, storage or execution. No renderer knows an intent.
export function lowerIntent(input,resolved=new Map(),base) {
  fields(input,base?settings.filter(k=>!['seconds','background','seed','sky'].includes(k)):settings,'intent');
  const intent=structuredClone(input);
  const scene=base?structuredClone(base):{version:1,kind:'graph',params:{seconds:intent.seconds??3},
    graph:{version:1,seed:intent.seed??17,background:intent.background??'#0c1831',layers:[]}};
  const g=scene.graph;
  for (const k of ['controls','materials','components']) g[k]??={};
  for (const k of ['bindings','motion','credits']) g[k]??=[];
  const controls={};
  merge(controls,intent.controls??{});
  for (const [name,range] of Object.entries(controls)) {
    if (!Array.isArray(range)||range.length!==4) throw new Error('Expected [value,min,max,step]');
    merge(g.controls,{[name]:range.slice(1)});
    merge(scene.params,{[name]:range[0]});
  }
  if (intent.recipes!==undefined) {
    validateRecipes(intent.recipes);
    merge(g.recipes??={},intent.recipes);
  }
  merge(g.materials,swatches(intent.materials??{}));
  g.motion.push(...list(intent.motion??[],8,'motion'));
  const imports=list(intent.imports??[],16,'imports');
  const catalog=new Map(),uses=new Set();
  let camera=intent.camera,lights=intent.lighting;
  if (intent.art!==undefined) g.direction=artDirection(intent.art);
  for (const spec of imports) {
    fields(spec,['as','kind','digest','query','library'],'import');
    const key=identifier(spec.as),entry=resolved.get(key);
    if (catalog.has(key)||!entry||entry.piece.kind!==spec.kind) throw new Error('Missing or incompatible import '+key);
    catalog.set(key,entry);
    const {data,piece}=entry;
    const {kind,digest,author,license}=piece;
    for (const credit of [...data.credits,{kind,digest,author,license,origin:piece.ref.split('@')[1]}]) {
      if (!g.credits.some(c=>c.digest===credit.digest)) g.credits.push(credit);
    }
    if (kind==='recipe') {
      merge(g.recipes??={},{[key]:data.value});
    } else if (kind==='direction') {
      if (g.direction) throw new Error('Conflicting art direction');
      g.direction=artDirection(data.value);
      uses.add(key);
    } else if (['behavior','lighting','camera','material','texture','path'].includes(kind)) {
      const v=linkPiece(scene,data,key);
      if (kind==='camera'||kind==='lighting') {
        if (kind==='camera'?camera!==undefined:lights!==undefined) throw new Error('Conflicting '+kind);
        if (kind==='camera') camera=v; else lights=v;
      } else if (kind==='material'||kind==='texture') merge(g.materials,{[key]:v});
      else if (kind==='path') {entry.path=v;continue;}
      uses.add(key);
    }
  }
  if (!g.direction&&Array.isArray(intent.subjects)&&intent.subjects.some(s=>s?.kind==='landscape')) g.direction=artDirection();
  g.bindings.push(...list(intent.bindings??[],32,'bindings'));
  const world=[],plane=[],worldAnchors=new Map(),planeAnchors=new Map();
  const subjects=list(intent.subjects,64,'subjects');
  // Place assemblies before sibling anchors are resolved. The rest of the
  // compiler sees the same coordinates as an explicitly positioned scene.
  if (intent.stage!==undefined) {
    const assemblies=new Map();
    for (const s of subjects) {
      if (s.kind!=='assembly'||s.layout||s.actions||s.set||s.relative||s.drive||s.at||
          !Number.isFinite(s.scale??1)||(s.scale??1)<=0) continue;
      if (!Object.hasOwn(g.recipes??{},identifier(s.from))) throw new Error('Unknown recipe '+s.from);
      const {bounds}=construct(g.recipes[s.from],s.values,g.direction);
      assemblies.set(s.id,{bounds,node:{},scale:s.scale??1,subject:s});
    }
    const auto=stageAssemblies(intent.stage,assemblies);
    camera??=auto;
    for (const id of intent.stage.order) {
      const {node,subject}=assemblies.get(id);
      subject.at=[node.x??0,node.y??0,node.z??0];
    }
  }
  let simulations=0,remaining=128;
  function lower(s,space,anchors,depth=0) {
    if (depth>7||--remaining<0) throw new Error('Composition budget');
    if (!Object.hasOwn(kinds,s.kind)) throw new Error('Unsupported concept '+s.kind);
    fields(s,[...common,...kinds[s.kind]],'subject '+s.id);
    const id=identifier(s.id);
    if (s.space!==undefined&&s.space!==space) throw new Error('Mixed coordinate space inside group');
    const is3=space==='3d';
    const pos=vector(s.at??(is3?[0,0,0]:[0,0]),space);
    if (s.relative!==undefined) {
      fields(s.relative,['to','offset'],'relative');
      const previous=anchors.get(s.relative.to);
      if (!previous) throw new Error('Expected earlier sibling '+s.relative.to);
      offset(pos,previous);
      if (s.relative.offset!==undefined) offset(pos,vector(s.relative.offset,space));
    }
    if (s.drive!==undefined) {
      const entry=catalog.get(s.drive);
      if (!entry?.path||entry.data.space!==space) throw new Error('Expected compatible path');
      uses.add(s.drive);
      offset(pos,entry.path);
    }
    let nodes,assembly;
    switch(s.kind) {
      case 'assembly': {
        identifier(s.from);
        if (!is3||!Object.hasOwn(g.recipes??{},s.from)) throw new Error('Expected known 3D recipe '+s.from);
        if (catalog.get(s.from)?.piece.kind==='recipe') uses.add(s.from);
        assembly=construct(g.recipes[s.from],s.values,g.direction);
        nodes=assembly.nodes;
        break;
      }
      case 'group': {
        const local=new Map();
        nodes=list(s.children,64,'children').map(c=>lower(c,space,local,depth+1));
        break;
      }
      case 'piece': {
        const entry=catalog.get(s.from);
        if (!entry||entry.data.space!==space||!Array.isArray(entry.data.value)||entry.piece.kind==='lighting') {
          throw new Error('Expected compatible node component '+s.from);
        }
        uses.add(s.from);
        nodes=linkPiece(scene,entry.data,id,s.values);
        break;
      }
      case 'raw': nodes=list(s.nodes,256,'raw nodes');break;
      case 'shape': {
        if (typeof s.shape!=='string'||!s.shape) throw new Error('Expected shape');
        const props=s.props??{};
        if (Object.hasOwn(props,'type')) throw new Error('Shape type override');
        if (s.tint!==undefined&&(!artGuide.colors.includes(s.tint)||!g.direction)) throw new Error('Expected palette role with art');
        nodes=[{...(s.tint?{color:g.direction[s.tint]}:{}),...props,type:s.shape}];
        break;
      }
      case 'simulation': {
        if(!is3||depth||++simulations>1||g.simulation||Object.keys(s).some(k=>!['id','kind','options','space','at','from'].includes(k))||
            s.at&&(!Array.isArray(s.at)||!s.at.every(Number.isFinite)))throw Error('One independent simulation with fixed origin per scene');
        let config=s.options;
        if(s.from!==undefined){
          const entry=catalog.get(s.from);
          if(config!==undefined||entry?.piece.kind!=='simulation')throw Error('Expected simulation source');
          config=linkPiece(scene,entry.data,s.from);
          uses.add(s.from);
        }
        g.simulation=physicsSpec(config,g.materials);
        nodes=bake(g.simulation);break;
      }
      case 'actor': {
        if (!is3||s.travel!==undefined&&typeof s.travel!=='boolean') throw new Error('Invalid 3D actor');
        if (s.options!==undefined) {
          fields(s.options,['species','seed','leg','cadence','stride','wind','heading','fur','coat','scarf'],'actor options');
        }
        const human=s.person!==undefined;
        if(human&&['species','coat','fur','scarf'].some(k=>s.options?.[k]!==undefined))throw Error('Use person colors without animal species');
        if(!human&&s.speech!==undefined)throw Error('Speech requires a person');
        const actor=buildCharacter({...(human?{species:'bear',heading:0,cadence:s.orbit?1.32:s.act||s.travel?1:0,stride:s.orbit?.43:(s.act||s.travel) ? .79 : 0}:{}),...s.options,seconds:scene.params.seconds},human);
        const {rig,params,...graph}=human?dress(actor,s.person,s.speech):actor;
        if(s.orbit!==undefined){
          fields(s.orbit,['radius','start'],'orbit');
          const radius=bounded(s.orbit.radius),start=bounded(s.orbit.start??0);
          if(!human||s.act||s.travel||s.grade||s.set||s.actions||s.drive||s.layout||s.options?.heading||params.stride>.48||
            typeof (s.scale??1)!=='number'||(s.scale??1)<=0)throw Error('Expected an independent human with a short side step');
          const r=radius/((s.scale??1)*rig.sx);
          if(r<1.7||r>100)throw Error('Orbit radius outside range');
          graph.motion[0].orbit=r;
          for(const side of ['L','R']){
            const ix=rig.bones.findIndex(b=>b.name==='thigh'+side),leg=rig.bones[ix];
            const name='pivot'+side;
            rig.bones.splice(ix,0,{name,parent:'hips',offset:leg.offset,rotation:[0,0,'stepRoll'+side]});
            leg.parent=name;leg.offset=[0,0,0];
            const ankle=rig.bones.find(b=>b.name==='ankle'+side);
            ankle.rotation[2]=times(-1,'stepRoll'+side);
            const sole='sole'+side;
            const toe=rig.bones.find(b=>b.name==='toe'+side);
            rig.bones.splice(rig.bones.indexOf(toe),0,{name:sole,parent:ankle.name,offset:[0,0,0],rotation:[0,'stepTurn'+side,0],children:ankle.children});
            delete ankle.children;toe.parent=sole;
          }
          const angle=plus(start,times(-1/r,id+'_stepDistance'));
          offset(pos,{x:times(radius,['cos',angle]),y:0,z:times(-radius,['sin',angle])});
          rig.ry=plus(start-Math.PI/2,times(-1/r,'stepDistance'));
          graph.controls.stride[1]=.48;
        }
        if (s.grade!==undefined) graph.motion[0].grade=s.grade;
        const data=selectPiece({params,graph:{...graph,layers:[{space:'3d',nodes:[rig]}]}},'character',{layer:0});
        nodes=linkPiece(scene,data,id);
        if (s.travel) {
          const d=human?times(id+'_stepDistance',rig.sx):id+'_stepDistance',heading=id+'_heading';
          offset(pos,{x:times(d,['sin',heading]),y:times(d,s.grade??0),z:times(d,['cos',heading])});
        }
        break;
      }
      case 'landscape': {
        if (!is3) throw new Error('Landscape is 3D');
        g.direction??=artDirection();
        if(g.direction.world)throw Error('Choose art.world or a landscape subject, not both');
        nodes=landscape(s.options,g.seed,g.direction);
        break;
      }
      case 'land': {
        if (!is3) throw new Error('Terrain is 3D');
        fields(s.props??{},['color','wireframe','material','roughness','metalness','unlit'],'surface');
        nodes=[{...terrain(s.options??{},g.seed),...s.props}];break;
      }
      case 'curve':nodes=[curve(s.options,space)];break;
      case 'label':case 'connector':
        if(is3)throw Error('Typography and connectors are 2D');
        nodes=graphic(s.kind,s.options??{},scene.params.seconds);break;
      case 'series':nodes=series(s.options,space);break;
    }
    if (s.act!==undefined) {
      if (!is3||depth||s.travel||s.grade||s.drive||s.scale!==undefined||s.layout||s.set||s.actions)
        throw new Error('Act requires an independent, unscaled ground actor');
      perform(s.act,scene,id,nodes,pos);
    }
    if (s.layout!==undefined) nodes=[{type:'group',...distribute(s.layout,space,g.seed),children:nodes}];
    const wrapper={type:'group',id,...pos,children:nodes};
    if (s.scale!==undefined) for (const k of is3?['sx','sy','sz']:['sx','sy']) wrapper[k]=s.scale;
    for (const act of list(s.actions??[],8,'actions')) animate(wrapper,act,space);
    if (s.window!==undefined) {
      const [start,end]=list(s.window,2,'window');
      if (!(bounded(start)>=0&&bounded(end)<=1&&end>start)) throw new Error('Invalid time window');
      const edge=Math.min(.1,(end-start)/2);
      wrapper.opacity=times(start===0?1:fade(start,start+edge),end===1?1:['-',1,fade(end-edge,end)]);
    }
    if (s.set!==undefined) {
      fields(s.set,['x','y','z','rx','ry','rz','sx','sy','sz','opacity'],'placement override');
      Object.assign(wrapper,s.set);
    }
    anchors.set(id,Object.fromEntries(Object.keys(pos).map(k=>[k,wrapper[k]])));
    if (JSON.stringify(wrapper).length>131072) throw new Error('Composition size budget');
    return wrapper;
  }
  for (const [i,s] of subjects.entries()) {
    const importedSpace=s.kind==='piece'?catalog.get(s.from)?.data.space:undefined;
    const space=s.space??importedSpace??(['label','connector'].includes(s.kind)||s.kind==='shape'&&Object.hasOwn(registry['2d'],s.shape)?'2d':'3d');
    if (!['2d','3d'].includes(space)) throw new Error('Unknown coordinate space');
    try {
      if (space==='3d') world.push(lower(s,space,worldAnchors));
      else plane.push(lower(s,space,planeAnchors));
    } catch (e) {throw new Error('subjects/'+i+' '+e.message);}
  }
  if (!intent.subjects.length) throw new Error('Expected subjects');
  if (g.direction&&!base) {
    const d=g.direction;
    if (!intent.background) intent.sky??=[d.zenith,d.horizon,d.mist,d.water];
    if (world.length) lights??=artLights(d);
  }
  if (intent.sky!==undefined) {
    const stops=list(intent.sky,8,'sky');
    g.layers.push({space:'2d',nodes:[{type:'rect',w:1280,h:720,
      gradient:{line:[0,0,0,720],stops:stops.map((c,i)=>[i/(stops.length-1),c])}}]});
  }
  if (intent.backdrop!==undefined) {
    const nodes=list(intent.backdrop,64,'backdrop');
    if (base) g.layers.unshift({space:'2d',nodes}); else g.layers.push({space:'2d',nodes});
  }
  const existing=g.layers.find(l=>l.space==='3d');
  if (world.length && !existing) {
    const layer={space:'3d',nodes:[...lighting(lights),...world],camera:cameraPlan(camera,worldAnchors)};
    if (base) g.layers.unshift(layer); else g.layers.push(layer);
  } else if (existing) {
    existing.nodes.push(...world);
    if (camera!==undefined) existing.camera=cameraPlan(camera,worldAnchors);
    if (lights!==undefined) existing.nodes=[...lighting(lights),...existing.nodes.filter(n=>!['ambient','directional','point'].includes(n.type))];
  } else if (camera!==undefined||lights!==undefined) throw new Error('Camera or lighting requires world');
  if (plane.length) g.layers.push({space:'2d',nodes:plane});
  for (const key of catalog.keys()) if(!uses.has(key)) throw new Error('Unused import '+key);
  if (intent.overrides!==undefined) applyOverrides(g,intent.overrides);
  for (const key of ['materials','components','controls','motion','bindings','credits']) if (!Object.keys(g[key]).length) delete g[key];
  return scene;
}

export function enforceBudget(scene,limits={}) {
  fields(limits,['bytes','nodes','frames','layers'],'budget');
  let nodes=0;
  function count(list,mult=1) {
    for (const node of list) {
      const n=mult*(node.repeat??1);
      nodes+=n;
      if (node.children||node.component) count(node.children??scene.graph.components[node.component],n);
      for (const b of node.bones??[]) if (b.children) count(b.children,n);
    }
  }
  for (const layer of scene.graph.layers) count(layer.nodes);
  const usage={bytes:Buffer.byteLength(JSON.stringify(scene)+'\n'),nodes,frames:scene.params.seconds*30,layers:scene.graph.layers.length};
  for (const [k,v] of Object.entries(limits)) {
    if (!Number.isInteger(v)||v<1||usage[k]>v) throw new Error('Intent budget '+k+' needs '+usage[k]);
  }
  return usage;
}
