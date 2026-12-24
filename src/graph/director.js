import {fields,video} from '../scene/spec.js';
import {sceneId} from '../scene/pack.js';
import {SceneLibrary} from '../scene/library.js';
import {compileProject} from '../scene/project.js';
import {adapt,fingerprint} from '../scene/bridge.js';
import {sampleGraph} from './sample.js';
import {describeGraph} from './schema.js';
import {verifyResources} from './assets.js';
import {identifier} from './pieces.js';
import {rankPieces} from './ranking.js';
import {diagnose} from './diagnose.js';
import {processComposition} from './requests.js';

export const directorGuide={
  names:'Production id uses lowercase letters, digits and hyphens, start with letter, max 45. Node ids and aliases start with letter, use letters/digits/underscore, no hyphens. Keyframes use increasing normalized [time,value] pairs from 0 to 1.',
  direct:'id, story. Returns immutable cut and project timeline. plan validates without writes.',
  story:'shared is standard intent without seconds. Each beat inherits it. Beats use seconds 1..10, optional line, overlap (frames), subjects (additional), camera, overrides, requires, watch. Or use script array of caption strings and matching beats.',
  clocks:'t in production seconds, u local 0..1. reset true restarts t for one beat.',
  cast:'Optional slots [{as,library,criteria,fallback}]. Match by kind, query, requires, style, space, values, licenses, maxAssets. Use kind assembly for recipes, otherwise piece, with from equal to as. Fallback is an explicit subject in place of the piece.',
  revision:'diagnose {cut,shot,watch} or {ref,watch}. revise {cut,shot,patch:{nodes or set},watch} returns a new cut. rollback {cut} returns parent. submit {cut,mode,frame?}.',
  example:{version:1,op:'direct',id:'study',story:{
    shared:{subjects:[{id:'orb',kind:'shape',shape:'sphere',props:{color:'#ffcc55'}}]},
    script:['Approach','Orbit'],beats:[{seconds:2,camera:{distance:7,push:2}},{seconds:2,camera:{distance:5,sweep:1}}]}},
};

function list(values,max) {
  if (!Array.isArray(values)||values.length>max) throw new Error('Expected list of at most '+max);
  return values;
}
function caption(text,style) {
  if (typeof text!=='string'||!text.trim()||text.length>94||/[{}\x00-\x1f]/.test(text)) throw new Error('Caption must be 1..94 plain characters');
  const size=Math.min(style.size??32,Math.floor(1100/(text.length*.6)));
  const textNode={type:'text',id:'caption',text,x:640,y:648+Math.floor(.35*size),align:'center',color:style.ink??'#fff8ea',size,weight:600};
  if (style.mode&&style.mode!=='panel') {
    const width=Math.min(1216,Math.ceil(text.length*.56*size+62));
    const backdrop=style.mode==='veil'?[{type:'rect',repeat:60,x:0,y:['+',540,['*',3,'i']],w:1280,h:3,
      opacity:['*',.012,'i'],color:style.panel??'#071122'}]:
      [{type:'rect',x:(1280-width)/2,y:616,w:width,h:60,corner:12,opacity:.64,color:style.panel??'#09182d'}];
    return {id:'subtitle',kind:'raw',space:'2d',...(style.window?{window:style.window}:{}),nodes:[...backdrop,textNode]};
  }
  return {id:'subtitle',kind:'raw',space:'2d',...(style.window?{window:style.window}:{}),nodes:[
    {type:'rect',x:48,y:610,w:1184,h:74,color:style.panel??'#09182d',opacity:.87,corner:16},
    {type:'text',id:'caption',text,x:640,y:648+Math.floor(.35*size),align:'center',color:style.ink??'#fff8ea',size,weight:600}]};
}

function choose(story,location) {
  const choices=[],imports=[],fallbacks=new Map(),aliases=new Set();
  for(const slot of list(story.slots??[],8)) {
    fields(slot,['as','library','criteria','fallback'],'slot');
    const {as,library='local',criteria}=slot;
    identifier(as);
    if (aliases.has(as)) throw new Error('Duplicate slot');
    aliases.add(as);
    const match=rankPieces(location(library),{...criteria,limit:1}).results[0];
    if (match) {
      imports.push({as,library,kind:criteria.kind,digest:match.digest});
      choices.push({as,decision:'reuse',digest:match.digest});
    } else {
      if (!slot.fallback) throw new Error('No compatible candidate for '+as);
      fallbacks.set(as,slot.fallback);
      choices.push({as,decision:'generate'});
    }
  }
  return {choices,imports,fallbacks};
}

function substitute(nodes,fallbacks,used) {
  return nodes.map(n=>{
    if (n.kind==='group') return {...n,children:substitute(list(n.children,64),fallbacks,used)};
    if (n.kind!=='piece'&&n.kind!=='assembly') return n;
    used.add(n.from);
    if (!fallbacks.has(n.from)) return n;
    const {kind,from,values,...placement}=n;
    if (values) throw new Error('Fallback requires an explicit placement without component values');
    return {...fallbacks.get(from),...placement};
  });
}

export async function direct(req,host) {
  const {story,id}=req;
  sceneId(id);
  fields(story,['shared','script','beats','slots','captions','budget'],'story');
  if (story.script!==undefined&&!Array.isArray(story.script)) throw new Error('Expected structured script lines');
  const {shared={},script,beats=script?.map(()=>({})),captions={},budget={}}=story;
  if (id.length>45) throw new Error('Production id exceeds 45 characters');
  fields(captions,['panel','ink','size','mode','window'],'captions');
  if (!['panel','compact','veil'].includes(captions.mode??'panel')) throw new Error('Unsupported caption mode');
  fields(budget,['frames','nodeFrames','bytes'],'story budget');
  if (Object.values(budget).some(n=>!Number.isSafeInteger(n)||n<=0)) throw new Error('Invalid production budget');
  if (!list(beats,32).length||script!==undefined&&list(script,32).length!==beats.length) throw new Error('Mismatch between script and beats');
  if (!shared||Object.getPrototypeOf(shared)!==Object.prototype||shared.seconds!==undefined) throw new Error('Use seconds on beats');
  const {choices,imports,fallbacks}=choose(story,host.location);
  if (host.expectedChoices&&JSON.stringify(choices)!==JSON.stringify(host.expectedChoices)) throw new Error('Selection changed. Refresh draft');
  const used=new Set(),parts=[];
  const cost={frames:0,nodeFrames:0,bytes:0,assetBytes:0};
  const retained=new Map();
  let previousSolo=0;
  const continuity=[];
  for (const [i,beat] of beats.entries()) {
    fields(beat,['line','seconds','camera','subjects','overrides','overlap','requires','watch','reset'],'beat');
    const {seconds=3,overlap=0,reset=false}=beat;
    const out=seconds*video.fps;
    if (!Number.isInteger(seconds)||seconds<1||seconds>10||typeof reset!=='boolean'||!Number.isInteger(overlap)||
        overlap<0||overlap>video.fps||overlap>=out||(i?overlap>=previousSolo:overlap!==0)) throw new Error('Invalid timing at beat '+i);
    const start=cost.frames-overlap;
    previousSolo=out-overlap;
    cost.frames=start+out;
    if (cost.frames>Math.min(1800,budget.frames??1800)) throw new Error('Production frame budget');
    const line=script?.[i]??beat.line;
    if (script&&beat.line!==undefined) throw new Error('Choose script or beat lines');
    const usedHere=new Set();
    const subjects=substitute([...list(shared.subjects??[],64),...list(beat.subjects??[],64)],fallbacks,usedHere);
    for(const alias of usedHere) used.add(alias);
    if (line!==undefined) subjects.push(caption(line,captions));
    if (beat.overrides!==undefined) fields(beat.overrides,Object.keys(beat.overrides),'beat overrides');
    const intent={...shared,seconds,subjects,
      imports:[...list(shared.imports??[],16),...imports.filter(v=>usedHere.has(v.as))],
      overrides:{...shared.overrides,...beat.overrides}};
    if (beat.camera!==undefined) intent.camera=beat.camera;
    let item;
    try {
      item=await processComposition({intent,op:'generate'},{...host,prepare:true,startFrame:reset?0:start});
      const {scene,usage,selected}=item;
      const info=describeGraph(scene);
      for (const cap of list(beat.requires??[],16)) if (!info.capabilities.includes(cap)) throw new Error('Missing capability '+cap);
      cost.nodeFrames+=usage.nodes*out;
      cost.bytes+=usage.bytes;
      if (cost.nodeFrames>Math.min(1800000,budget.nodeFrames??1800000)||cost.bytes>Math.min(4194304,budget.bytes??4194304)) throw new Error('Production complexity budget');
      for (const a of verifyResources(scene,selected)) {
        if (retained.has(a.sha256)) selected.set(a.sha256,retained.get(a.sha256));
        else {
          retained.set(a.sha256,selected.get(a.sha256));
          cost.assetBytes+=a.bytes+(a.width?a.width*a.height*4:a.bytes*4);
        }
      }
      if (cost.assetBytes>64*1024*1024) throw new Error('Production asset budget');
      for(let f=0;f<out;f++) sampleGraph(scene,f);
      const hints=diagnose(scene,beat.watch).hints;
      // Compare watched anchors at the actual edit (same time for dissolves).
      // A large change can be intentional, so this never blocks a camera cut.
      const prior=parts.at(-1);
      if (prior&&beat.watch?.length) {
        const f=prior.out-Math.max(1,overlap);
        const a=diagnose(prior.scene,beat.watch,[f,f+1]).centers;
        const b=diagnose(scene,beat.watch,[0,1]).centers;
        for (const id of new Set(beat.watch)) {
          if (!Object.hasOwn(a,id)||!Object.hasOwn(b,id)) continue;
          const distance=Math.round(Math.hypot(a[id][0]-b[id][0],a[id][1]-b[id][1]));
          if (distance>video.width*.35&&continuity.length<24)
            continuity.push({code:'cut-screen-step',shot:i,id,distance});
        }
      }
      const key=sceneId(id+'-'+(i+1));
      parts.push({key,scene,selected,range:[start,start+out],out,overlap,hints});
    } catch (e) {throw new Error('Beat '+i+' '+e.message);}
  }
  for (const {as} of choices) if (!used.has(as)) throw new Error('Unused slot '+as);
  const report={cost,choices,continuity,beats:parts.map(p=>({range:p.range,hints:p.hints.slice(0,4)}))};
  if (req.op==='plan') return {valid:true,...report};
  const lib=new SceneLibrary(host.location(),{create:true});
  try {
    const shots=[];
    for (const {key,scene,selected,out,overlap} of parts) {
      const saved=await lib.generate(key,scene,selected);
      if (saved.review==='rejected') throw new Error('Rejected revision');
      shots.push({ref:saved.ref,in:0,out,overlap});
    }
    const timeline={version:1,shots};
    await compileProject(lib,timeline);
    return {...lib.recordCut(timeline),...report};
  } finally {lib.close();}
}

export async function editCut(req,lib) {
  const {cut,shot,op,watch,ref}=req;
  if (op==='diagnose'&&ref!==undefined) {
    if (cut!==undefined||shot!==undefined) throw new Error('Choose scene or cut');
    const item=lib.get(ref);
    if (item.review==='rejected') throw new Error('Rejected revision');
    return diagnose(item.scene,watch);
  }
  const saved=lib.cut(cut);
  if (op==='rollback'||op==='cut') {
    if (op==='rollback'&&!saved.parent) throw new Error('No parent cut');
    const result=op==='cut'?saved:lib.cut(saved.parent);
    await compileProject(lib,result.timeline);
    return result;
  }
  const plan=await compileProject(lib,saved.timeline);
  if (!Number.isInteger(shot)||!plan.shots[shot]) throw new Error('Expected zero-based shot');
  const current=plan.shots[shot];
  const before=diagnose(current.scene,op==='refine'?[identifier(req.subject)]:watch,[current.in,current.out]);
  if(op==='diagnose') return before;
  if (saved.depth>=5) throw new Error('Revision limit');
  if (req.dryRun!==undefined&&typeof req.dryRun!=='boolean') throw new Error('Expected boolean dryRun');
  if (op==='refine') {
    const {refineShot}=await import('./refine.js');
    const evidence=await refineShot(req,current,await lib.asset(current.ref),before.hints);
    if (!evidence.accepted||req.dryRun) return {cut,applied:false,evidence};
    const revision=await editCut({op:'revise',cut,shot,patch:evidence.patch,watch:[req.subject]},lib);
    return {...revision,applied:true,evidence};
  }
  fields(req.patch,['set','nodes'],'targeted patch');
  if (req.patch.set&&Object.hasOwn(req.patch.set,'seconds')) throw new Error('Timing is locked');
  const patch={...req.patch,version:1,base:fingerprint(current.scene)};
  const next=adapt(current.scene,patch);
  const after=diagnose(next,watch,[current.in,current.out]);
  const diff={shot,range:[current.start,current.end],affected:current.out-current.in,
    reusableUpperBound:plan.total-(current.out-current.in),nodes:Object.keys(patch.nodes??{}),controls:Object.keys(patch.set??{}),
    before:before.hints,after:after.hints};
  for(let f=current.in;f<current.out;f++) sampleGraph(next,f);
  if (req.dryRun===true) return {diff};
  const updated=lib.adapt(current.ref,patch);
  if (updated.review==='rejected') throw new Error('Rejected revision');
  const timeline=structuredClone(saved.timeline);
  timeline.shots[shot].ref=updated.ref;
  await compileProject(lib,timeline);
  return {...lib.recordCut(timeline,cut),diff};
}
