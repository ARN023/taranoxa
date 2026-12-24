// Local, scripted MCP traffic. No inference or hidden paid services.
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {mcpDispatcher} from '../tools/agent-server.mjs';
import {createSession} from '../src/graph/session.js';
import {createRuntime} from '../src/graph/runtime.js';
import {createCompiler} from '../src/graph/compiler.js';
import {sha256} from '../src/scene/assets.js';
mkdirSync('output',{recursive:true});
const root=mkdtempSync('output/author-');
console.log(root);
const {story:{shared,beats}}=JSON.parse(readFileSync('examples/meridian.json'));
const {seconds,camera,subjects}=beats[1];
const original={...shared,seconds,camera,subjects:[...shared.subjects,...subjects]};
const graph=createCompiler().intent(original).scene;
delete graph.graph.recipes;
const catalog=join(root,'catalog');
const seed=createRuntime({project:catalog});
const {ref}=await seed({version:1,op:'generate',id:'study',intent:original});
for(const kind of ['recipe','geometry']){
  await seed({version:1,op:'promote',ref,spec:{kind,name:'Orbital dial',select:kind==='recipe'?{name:'orbit'}:{id:'dial'}}});
}
const results=[];
for(const mode of ['A','B','C','D']){
  const project=join(root,mode);
  mkdirSync(project);
  const session=createSession({project,libraries:new Map([['stock',catalog]])});
  const send=mcpDispatcher(session);
  const messages=[{role:'input',data:'A three-second twilight orbital dial on a lake, foreground post on the right. Inspect and clear any obstruction before exporting.'}];
  let id=0,calls=0,corrections=0,photo;
  const start=Date.now();
  async function rpc(method,params,notification=false){
    const request={jsonrpc:'2.0',method,params,...notification?{}:{id:++id}};
    messages.push({role:'output',data:request});
    const result=await send(request);
    if(!result)return;
    const block=result.result?.content?.[0];
    if(block?.type==='image'){
      photo=sha256(Buffer.from(block.data,'base64'));
      block.data='[preview omitted]';
    }
    messages.push({role:'input',data:result});
    assert(!result.error&&!result.result?.isError,block?.text?.slice(0,120));
    if(block?.type==='text')return JSON.parse(block.text);
  }
  function ask(op,args={}){
    calls++;
    return rpc('tools/call',{name:'taranoxa',arguments:{version:1,op,...args}});
  }
  async function job(target,mode){
    let j=await ask('submit',{...target,mode,...mode==='preview'?{frame:43}:{}});
    for(let i=0;j.state==='running'&&i<180;i++){
      await wait(1000);
      j=await ask('job',{ticket:j.ticket});
    }
    assert.equal(j.state,'done');
    if(mode==='preview')await ask('picture',{ticket:j.ticket});
    return sha256(readFileSync(join(project,j.artifact)));
  }
  await rpc('initialize',{protocolVersion:'2025-06-18',clientInfo:{name:'example',version:'1'},capabilities:{}});
  await rpc('notifications/initialized',{},true);
  await rpc('tools/list',{});
  await ask('schema');
  await ask('schema',{topic:mode==='A'?'graph':mode==='B'?'components':'recipes'});
  const draft=structuredClone(original);
  delete draft.recipes;
  if(mode!=='A'){
    const kind=mode==='B'?'geometry':'recipe';
    const candidates=await ask('rank',{library:'stock',criteria:{kind,query:'orbital'}});
    const {digest}=candidates.results[0];
    draft.imports=[{library:'stock',kind,digest,as:'orbit'}];
    if(mode==='B')draft.subjects[2]={kind:'piece',id:'dial',from:'orbit'};
  }
  const input=mode==='A'?{scene:graph}:{intent:draft};
  const data=mode==='D'?{id:'lake',story:{shared:{...draft},beats:[{seconds}]}}:{id:'lake',...input};
  if(mode==='D')delete data.story.shared.seconds;
  const body=JSON.stringify(data);
  const validated=await ask(mode==='D'?'plan':'validate',mode==='D'?data:input);
  assert(validated.valid,JSON.stringify(validated.issues));
  const created=await ask(mode==='D'?'direct':'generate',data);
  const target=created.cut?{cut:created.cut}:{ref:created.ref};
  const prepareMs=Date.now()-start;
  await job(target,'preview');
  const editStart=Date.now();
  let revised;
  if(mode==='D'){
    const r=await ask('refine',{...target,shot:0,subject:'dial'});
    assert(r.applied);
    revised={cut:r.cut};
  }else{
    await ask('diagnose',{...target,watch:['dial']});
    // Fixed one-field correction, scripted rather than chosen by a human reviewer.
    corrections++;
    const edit=await ask('adapt',{ref:created.ref,patch:{version:1,base:created.ref.split('@')[1],nodes:{post:{x:1.504032}}}});
    revised={ref:edit.ref};
  }
  const renderStart=Date.now();
  const digest=await job(revised,'render');
  const done=Date.now();
  const finalRef=revised.ref??(await ask('cut',revised)).timeline.shots[0].ref;
  await ask('export',{ref:finalRef,name:'lake'});
  await session.close();
  const report={mode,bodyBytes:Buffer.byteLength(body),messages:messages.length,calls,corrections,failures:0,
    prepareMs,repairMs:renderStart-editStart,renderJobMs:done-renderStart,totalMs:Date.now()-start,
    nodes:validated.usage?.nodes??validated.cost.nodeFrames/90,photo,digest};
  console.log(report);
  results.push(report);
  writeFileSync(join(root,mode+'.json'),JSON.stringify({messages,body}));
  writeFileSync(join(root,'results.json'),JSON.stringify(results,null,2));
}
assert.equal(new Set(results.map(r=>r.photo)).size,1);
assert.equal(new Set(results.map(r=>r.digest)).size,1);
