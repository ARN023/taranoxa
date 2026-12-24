import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {appendFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {createSession} from '../src/graph/session.js';
import {startLocal} from '../tools/agent-server.mjs';

function project(t) {
  const dir=mkdtempSync(join(tmpdir(),'agent-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:3}));
  return dir;
}
const op=(op,options)=>({version:1,op,...options});
const intent={seconds:1,subjects:[{kind:'shape',id:'orbit',shape:'circle',at:[610,340],
  props:{radius:55,color:'#ff8353'},actions:[{type:'orbit',amount:122}]}]};

test('real MCP stdio subprocess handshake, tools/list, generation and rejection',t=>{
  const call=(id,method,params)=>({jsonrpc:'2.0',id,method,params});
  const tool=(id,args)=>call(id,'tools/call',{name:'taranoxa',arguments:args});
  const lines=[call(1,'initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'local-test',version:'1'}}),
    call(undefined,'notifications/initialized'),call(2,'tools/list'),tool(3,op('generate',{id:'lamp',intent})),
    tool(4,op('schema')),tool(5,op('generate',{id:'lamp',script:'untrusted'}))];
  const r=spawnSync(process.execPath,['tools/agent-server.mjs','mcp',project(t)],{
    input:lines.map(l=>JSON.stringify(l)).join('\n')+'\n',encoding:'utf8',windowsHide:true,timeout:20000});
  assert.equal(r.status,0,r.stderr);
  const result=r.stdout.trim().split('\n').map(line=>JSON.parse(line).result);
  assert.equal(result.length,5);
  assert.equal(result[0].protocolVersion,'2025-06-18');
  assert.equal(result[1].tools[0].name,'taranoxa');
  assert.equal(JSON.parse(result[2].content[0].text).strategy,'GENERATE');
  assert(JSON.parse(result[3].content[0].text).jobs.submit);
  assert(result[4].isError);
});

test('authenticated loopback, bounded requests, preview, job cancellation and ticket-scoped artifacts',{timeout:120000},async t=>{
  const dir=project(t);
  const session=createSession({project:dir});
  const token=randomBytes(32).toString('hex');
  const server=await startLocal(session,token);
  t.after(async()=>{server.close();await session.close();});
  const endpoint='http://127.0.0.1:'+server.address().port+'/v1';
  const post=(payload,headers={})=>fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',
    authorization:'Bearer '+token,...headers},body:JSON.stringify(payload)});
  const run=async(opName,body)=>{
    const result=await (await post(op(opName,body))).json();
    assert(result.ok,result.error);return result;
  };
  assert.equal((await post(op('schema'),{authorization:'bad'})).status,403);
  assert.equal((await post(op('schema'),{origin:'http://example.invalid'})).status,403);
  assert.equal((await post({value:'a'.repeat(170000)})).status,413);
  assert.equal((await post(op('artifact',{ticket:'../secret'}))).status,400);
  const {ref}=await run('generate',{id:'orb',intent});
  const job=await run('submit',{ref,mode:'preview',frame:7});
  async function finish(ticket) {
    for (let i=0;i<200;i++) {
      const j=await run('job',{ticket});
      if(j.state!=='running') return j;
      await wait(200);
    }
    assert.fail('timeout');
  }
  assert.equal((await finish(job.ticket)).state,'done');
  const png=await run('artifact',{ticket:job.ticket});
  assert.equal(Buffer.from(png.base64,'base64').subarray(1,4).toString(),'PNG');
  const cancelled=await run('submit',{ref,mode:'render'});
  assert.equal((await post(op('submit',{ref,mode:'preview',frame:1}))).status,400);
  assert.equal((await run('cancel',{ticket:cancelled.ticket})).state,'cancelled');
  assert.equal((await post(op('artifact',{ticket:cancelled.ticket}))).status,400);
  const video=await run('submit',{mode:'render',timeline:{version:1,shots:[{ref,in:0,out:8,overlap:0}]}});
  assert.equal((await finish(video.ticket)).state,'done');
  const clip=await run('artifact',{ticket:video.ticket});
  assert.equal(Buffer.from(clip.base64,'base64').subarray(4,8).toString(),'ftyp');
  const archive=await run('export',{ref,name:'out'});
  const zip=await run('artifact',{ticket:archive.ticket});
  assert.equal(Buffer.from(zip.base64,'base64').subarray(0,2).toString(),'PK');
  appendFileSync(join(dir,zip.artifact),'changed');
  assert.equal((await post(op('artifact',{ticket:archive.ticket}))).status,400);
});
