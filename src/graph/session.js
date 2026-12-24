import {randomUUID} from 'node:crypto';
import {open,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {fields} from '../scene/spec.js';
import {SceneLibrary} from '../scene/library.js';
import {createProject} from '../scene/project.js';
import {renderProject} from '../../tools/project-render.mjs';
import {createRuntime} from './runtime.js';
import {applyEdits} from './requests.js';

const commands={draft:['id','story','base','edits'],commit:['base'],submit:['ref','mode','frame','timeline','cut'],job:['ticket'],cancel:['ticket'],artifact:['ticket','offset']};
const sync=['schema','capabilities','validate','search','inspect','components','generate','compose','extend',
  'direct','plan','rank','cut','rollback','diagnose','revise','refine',
  'repair','adapt','reuse','promote','extract','history','import','export','interactive'];
const chunkSize=49152;
export function publicError(error) {
  const msg=String(error.message);
  return /[\\]|[A-Za-z]:\/|\/[^ ]*\/|\n|ENOENT|EEXIST|EPERM|EACCES/.test(msg)?'Local operation failed':msg.slice(0,300);
}

// Long-lived SDK session shared by both transports. Only artifacts actually
// issued during this session are readable. No directory listing or path input.
export function createSession(options) {
  const {project,output=project,allow=[...sync,...Object.keys(commands)]}=options;
  const permits=new Set(allow);
  const run=createRuntime({...options,allow:sync.filter(k=>permits.has(k))});
  const jobs=new Map(),drafts=new Map();
  // Immutable, session-scoped authoring documents. Even rejected drafts can
  // be corrected without resending dense geometry. Never inherit a new grant.
  async function author(req) {
    const previous=drafts.get(req.base);
    if (req.op==='commit') {
      if (!permits.has('direct')||!previous?.valid) throw new Error('Valid draft and direct grant required');
      return run({version:1,op:'direct',...previous.input,expectedChoices:previous.choices});
    }
    if (!permits.has('plan')) throw new Error('Plan grant required');
    if (req.base!==undefined&&(!previous||req.id!==undefined||req.story!==undefined)) throw new Error('Unknown or conflicting draft');
    if (!previous&&(req.edits!==undefined||typeof req.id!=='string'||!req.story)) throw new Error('Expected id and story');
    if (previous?.depth>=6) throw new Error('Draft correction limit');
    const input=previous?applyEdits(structuredClone(previous.input),req.edits,48):structuredClone({id:req.id,story:req.story});
    const body=JSON.stringify(input);
    if (Buffer.byteLength(body)>158*1024) throw new Error('Draft input limit');
    if(previous&&body===JSON.stringify(previous.input)) throw new Error('Draft edit has no effect');
    const base=randomUUID(),doc={input,depth:previous?previous.depth+1:0};
    if(drafts.size===8) drafts.delete(drafts.keys().next().value);
    drafts.set(base,doc);
    try {
      const plan=await run({version:1,op:'plan',...input});
      doc.valid=true;
      doc.choices=structuredClone(plan.choices);
      return {base,valid:true,cost:plan.cost,choices:plan.choices,continuity:plan.continuity,
        issues:plan.beats.flatMap((b,shot)=>b.hints.map(h=>({shot,code:h.code,id:h.id}))).slice(0,8)};
    } catch(e) {
      const msg=publicError(e),where=msg.match(/^Beat (\d+)(?: subjects\/(\d+))?/);
      return {base,valid:false,issue:{stage:'plan',message:msg,...(where?{beat:Number(where[1])}:{}),
        ...(where?.[2]?{subject:Number(where[2])}:{})}};
    }
  }
  let active,closed=false;
  async function seal(job) {
    const stat=await lstat(join(output,job.file));
    if (!stat.isFile()||stat.nlink!==1) throw new Error('Unexpected artifact type');
    job.identity=[stat.dev,stat.ino,stat.size,stat.mtimeMs].join(':');
    job.bytes=stat.size;
    job.state='done';
  }
  const status=({ticket,state,drawn,hits,bytes,error,file})=>({ticket,state,drawn,hits,bytes,error,artifact:state==='done'?file:undefined});
  function reserve() {
    if (jobs.size>=64) throw new Error('Session ticket limit');
    const ticket=randomUUID();
    const job={ticket,state:'running',drawn:0,hits:0,controller:new AbortController()};
    jobs.set(ticket,job);
    return job;
  }
  async function render(request,job) {
    const {mode,frame,ref,timeline}=request;
    let input=timeline;
    if (request.cut!==undefined) {
      const lib=new SceneLibrary(project);
      try {input=lib.cut(request.cut).timeline;} finally {lib.close();}
    }
    if (ref!==undefined) {
      if (typeof ref!=='string'||!ref.includes('@')) throw new Error('Pin job to revision');
      const library=new SceneLibrary(project);
      try {input=createProject(library,[ref]);} finally {library.close();}
    }
    job.file='job-'+job.ticket+(mode==='preview'?'.png':'.mp4');
    const {report}=await renderProject(project,input,join(output,job.file),{
      frame,signal:job.controller.signal,onProgress:({hit})=>{job[hit?'hits':'drawn']++;}
    });
    job.drawn=report.cache.drawn;
    job.hits=report.cache.hits;
    await seal(job);
  }
  async function execute(request) {
    const op=request?.op;
    if (closed||request?.version!==1||!permits.has(op)) throw new Error('Unsupported or denied session operation');
    if (!Object.hasOwn(commands,op)) {
      if (['export','interactive'].includes(op)) {
        const job=reserve();
        try {
          const result=await run(request);
          job.file=result.artifact;
          await seal(job);
          return {...result,ticket:job.ticket};
        } catch(e) {jobs.delete(job.ticket);throw e;}
      }
      if (op==='refine') {
        if (active) throw new Error('Render slot busy');
        const slot={controller:new AbortController()};
        active=slot;
        slot.finished=run(request).finally(()=>{active=undefined;});
        return slot.finished;
      }
      const result=await run(request);
      if (op==='schema'&&request.topic==='art'&&permits.has('draft')) {
        result.schema.author='draft {id,story}, then draft {base,edits:[{path:["story","beats",0,"seconds"],value:2}]} for corrections. commit {base} on valid. Production id lowercase with hyphens. Node ids use underscores. All action times normalized except act.';
      }
      if (op==='capabilities'||op==='schema'&&!request.topic) result.jobs=Object.fromEntries(Object.entries(commands).filter(([k])=>permits.has(k)));
      return result;
    }
    fields(request,['version','op',...commands[op]],'job');
    if (op==='draft'||op==='commit') return author(request);
    if (op==='submit') {
      if (active) throw new Error('Render slot busy');
      if (!['preview','render'].includes(request.mode)||[request.ref,request.timeline,request.cut].filter(v=>v!==undefined).length!==1||
          (request.mode==='preview'?(!Number.isInteger(request.frame)||request.frame<0):request.frame!==undefined)) {
        throw new Error('Expected a pinned ref or timeline, mode and preview frame');
      }
      const job=reserve();
      active=job;
      const timer=setTimeout(()=>job.controller.abort(),600000);
      timer.unref();
      job.finished=render(structuredClone(request),job).catch(error=>{
        job.state=job.controller.signal.aborted?'cancelled':'failed';
        if (job.state==='failed') job.error=publicError(error);
      }).finally(()=>{clearTimeout(timer);active=undefined;});
      return status(job);
    }
    const job=jobs.get(request.ticket);
    if (!job) throw new Error('Unknown ticket');
    if (op==='cancel') {
      if (job.state==='running') {job.state='cancelling';job.controller.abort();}
      await job.finished;
    }
    if (op!=='artifact') return status(job);
    if (job.state!=='done') throw new Error('Artifact not available');
    const offset=request.offset??0;
    const file=await open(join(output,job.file),'r');
    try {
      const {size,dev,ino,mtimeMs,nlink}=await file.stat();
      if (nlink!==1||job.identity!==[dev,ino,size,mtimeMs].join(':')) throw new Error('Artifact changed');
      if (!Number.isSafeInteger(offset)||offset<0||offset>=size) throw new Error('Invalid byte offset');
      const bytes=Buffer.alloc(Math.min(chunkSize,size-offset));
      const {bytesRead}=await file.read(bytes,0,bytes.length,offset);
      if (!bytesRead) throw new Error('Artifact truncated');
      return {artifact:job.file,offset,size,next:offset+bytesRead<size?offset+bytesRead:null,base64:bytes.toString('base64',0,bytesRead)};
    } finally {await file.close();}
  }
  return {execute,async close() {
    closed=true;
    if (active) {active.controller.abort();await active.finished;}
  }};
}
