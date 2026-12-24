// Matched-output protocol replay. No external provider is called by this test.
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createRuntime} from '../src/graph/runtime.js';
import {createSession} from '../src/graph/session.js';
import {setTimeout as wait} from 'node:timers/promises';
import {mcpDispatcher} from '../tools/agent-server.mjs';
import {sha256} from '../src/scene/assets.js';
import {sampleGraph} from '../src/graph/sample.js';
import {characterScene} from '../src/graph/studio.js';

mkdirSync('output',{recursive:true});
const root=mkdtempSync('output/cost-');
console.log(root);
const op=(op,rest)=>({version:1,op,...rest});
const objective='Show the same amber fox walking in a two-second studio shot at cadence 1.21, seed 35, orthographic span 4, light from upper right.';
const options={species:'fox',seed:35,seconds:2,heading:.72,cadence:1.21};
const full=characterScene(options);
const stage=full.graph.layers[1];
stage.camera={type:'orthographic',span:4,y:2,ty:1.5,z:10};
stage.nodes=[{type:'ambient',intensity:1.1},{type:'directional',x:4,y:8,z:5,intensity:3},stage.nodes.at(-1)];
full.graph.layers=[stage];
const bytes=obj=>Buffer.byteLength(JSON.stringify(obj));
const results=[];
const setup=createRuntime({project:join(root,'templates')});
const source=await setup(op('generate',{id:'actor',character:options}));
const promoted=await setup(op('promote',{ref:source.ref,spec:{name:'amber fox',kind:'character',select:{id:'traveler'},tags:['studio']}}));
const common={camera:stage.camera,lighting:stage.nodes.slice(0,2),background:full.graph.background,seconds:2,seed:35};
const desired={...common,imports:[{library:'catalog',kind:'character',digest:promoted.digest,as:'fox'}],
  subjects:[{kind:'piece',id:'hero',from:'fox',values:{cadence:1.21}}]};
const settings=id=>({project:join(root,id),libraries:new Map([['catalog',join(root,'templates')]]),output:root});
const run=createRuntime(settings('C'));
const existing=structuredClone(desired);
existing.subjects[0].values.cadence=.9;
await run(op('compose',{id:'amber',intent:existing}));
let expected;
for (const mode of ['A','B','C']) {
  const sdk=createRuntime(settings(mode));
  const messages=[{objective}];
  const session=createSession(settings(mode));
  const dispatch=mcpDispatcher(session);
  let id=0;
  async function send(method,params,notification=false) {
    const request={jsonrpc:'2.0',method,params,...(notification?{}:{id:++id})};
    const response=await dispatch(request);
    messages.push(request);
    if (response) messages.push(response);
    assert(!response?.error&&!response?.result?.isError,JSON.stringify(response)?.slice(0,240));
    return response?.result;
  }
  async function call(args) {
    return JSON.parse((await send('tools/call',{name:'taranoxa',arguments:args})).content[0].text);
  }
  await send('initialize',{protocolVersion:'2025-06-18',clientInfo:{name:'cost-replay',version:'1'},capabilities:{}});
  await send('notifications/initialized',{},true);
  await send('tools/list',{});
  await call(op('schema'));
  let request;
  if (mode==='A') {
    await call(op('schema',{topic:'graph'}));
    request=op('generate',{id:'amber',scene:full});
    assert((await call(op('validate',{scene:full}))).valid);
  } else if (mode==='B') {
    await call(op('schema',{topic:'intent'}));
    const [result]=(await call(op('rank',{library:'catalog',criteria:{kind:'character',query:'amber fox',limit:1}}))).results;
    assert.equal(result.digest,promoted.digest);
    request=op('compose',{id:'amber',intent:desired});
    assert((await call(op('validate',{intent:desired}))).valid);
  } else {
    const [found]=(await call(op('search',{query:'amber'}))).results;
    request=op('adapt',{ref:found.ref,patch:{version:1,base:found.revision,set:{hero_cadence:1.21}}});
  }
  const {ref}=await call(request);
  await call(op('diagnose',{ref}));
  const {ticket}=await call(op('submit',{ref,mode:'preview',frame:21}));
  let job;
  do {
    await wait(3000);
    job=await call(op('job',{ticket}));
  } while (job.state==='running');
  await session.close();
  assert.equal(job.state,'done',job.error);
  const pngHash=sha256(readFileSync(join(root,job.artifact)));
  // Verification instrumentation is out-of-band and never enters the requester's context.
  const {scene}=await sdk(op('inspect',{ref}));
  const poses=Array.from({length:60},(_,i)=>{
    const layer=sampleGraph(scene,i)[0];
    const actor=layer.nodes.at(-1);
    const rig=actor.type==='rig'?actor:actor.children[0];
    return rig.bones.map(b=>[b.rotation,b.shift]);
  });
  const check={pngHash,poseHash:sha256(JSON.stringify(poses))};
  expected??=check;
  assert.deepEqual(check,expected);
  const result={mode,requestBytes:bytes(request),totalBytes:bytes(messages),messages:messages.length,retries:0,...check};
  results.push(result);
  writeFileSync(join(root,mode+'.json'),JSON.stringify(messages));
  console.log(result);
}
writeFileSync(join(root,'context.json'),JSON.stringify({type:'local replay',objective,results},null,2));
