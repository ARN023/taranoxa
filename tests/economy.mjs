// Replay the operator-provided synthetic MCP recording. Does not contact a model.
// The comparison uses the same current server for both arms.
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {mcpDispatcher} from '../tools/agent-server.mjs';
import {createSession} from '../src/graph/session.js';
import {sha256} from '../src/scene/assets.js';
const records=readFileSync(process.argv[2],'utf8').trim().split('\n').map(JSON.parse);
const brief=readFileSync('tests/live-brief.txt','utf8');
const plans=records.filter(r=>r.request.op==='plan');
const all=op=>records.filter(r=>r.request.op===op).map(r=>r.request);
const op=(op,rest)=>({version:1,op,...rest});
function changes(a,b,path=[],edits=[]) {
  if (JSON.stringify(a)===JSON.stringify(b)) return edits;
  if (a&&b&&typeof a==='object'&&typeof b==='object') {
    for (const k of Object.keys(b)) changes(a[k],b[k],[...path,Array.isArray(b)?Number(k):k],edits);
  } else edits.push({path,value:b});
  return edits;
}
mkdirSync('output',{recursive:true});
const root=mkdtempSync('output/economy-');
console.log(root);
const results=[];
for(const mode of ['full','draft']) {
  const project=join(root,mode);
  execFileSync(process.execPath,['tests/prepare-live.mjs',project]);
  const session=createSession({project});
  const dispatch=mcpDispatcher(session);
  const messages=[brief];
  let id=0,picture;
  async function send(method,params,notify=false) {
    const q={jsonrpc:'2.0',method,params,...(notify?{}:{id:++id})};
    messages.push(q);
    const response=await dispatch(q);
    const content=response?.result?.content?.[0];
    if (content?.type==='image') {
      const bytes=Buffer.from(content.data,'base64');
      picture={bytes:bytes.length,sha256:sha256(bytes)};
      content.data='[image omitted]';
    }
    if(response) messages.push(response);
    return response?.result;
  }
  async function ask(args,expectedError=false) {
    const result=await send('tools/call',{name:'taranoxa',arguments:args});
    assert.equal(!!result.isError,expectedError,result.content[0].text?.slice(0,160));
    if (!expectedError&&result.content[0].type==='text') return JSON.parse(result.content[0].text);
  }
  await send('initialize',{protocolVersion:'2025-06-18',clientInfo:{name:'replay',version:'1'},capabilities:{}});
  await send('notifications/initialized',{},true);
  await send('tools/list',{});
  for(const q of all('schema')) if(mode==='full'||[undefined,'director','intent','graph'].includes(q.topic)) await ask(q);
  for(const q of all('rank')) await ask(q);
  let production;
  if (mode==='full') {
    for(const r of plans) await ask(r.request,!!r.response.error);
    production=await ask(all('direct')[0]);
  } else {
    let previous,base;
    for(const {request,response} of plans) {
      const {id,story}=request;
      const edits=previous?changes(previous,{id,story}):null;
      if(edits&&!edits.length) continue;
      const result=await ask(op('draft',previous?{base,edits}:{id,story}));
      assert.equal(result.valid,!response.error);
      base=result.base;
      previous={id,story};
    }
    production=await ask(op('commit',{base}));
  }
  assert.equal(production.cut,records.find(r=>r.request.op==='direct').response.cut);
  const revisions=all('revise'),inspect=all('diagnose');
  await ask(inspect[0]);
  async function job(req) {
    const {ticket}=await ask(req);
    for(let i=0;i<120;i++){
      await wait(2000);
      const result=await ask(op('job',{ticket}));
      if(result.state==='running')continue;
      assert.equal(result.state,'done',result.error);
      if(req.mode==='preview')await ask(op('picture',{ticket}));
      return sha256(readFileSync(join(project,result.artifact)));
    }
    throw new Error('Job timeout');
  }
  await job(all('submit')[0]);
  await ask(revisions[0]);
  await ask(inspect[1]);
  const final=await ask(revisions[1]);
  assert.equal(final.cut,all('submit')[1].cut);
  const movie=await job(all('submit')[1]);
  const promoted=await ask(all('promote')[0]);
  await session.close();
  const text=JSON.stringify(messages);
  writeFileSync(join(root,mode+'.json'),text);
  results.push({mode,toolCalls:messages.filter(m=>m.method==='tools/call').length,bytes:Buffer.byteLength(text),
    picture,movie,promoted:promoted.digest});
}
for(const key of ['picture','movie','promoted']) assert.deepEqual(results[0][key],results[1][key]);
writeFileSync(join(root,'results.json'),JSON.stringify(results,null,2));
console.log(results);
