import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {mkdirSync,mkdtempSync} from 'node:fs';
import assert from 'node:assert/strict';
import {startWorkbench} from '../workbench/server.mjs';
import {starters} from '../workbench/catalog.mjs';

mkdirSync('output',{recursive:true});
const root=mkdtempSync('output/studio-api-');
const mock=createServer(async(req,res)=>{
  let body='';
  for await(const data of req)body+=data;
  const {messages}=JSON.parse(body);
  res.end(JSON.stringify({choices:[{message:{content:messages[0].content}}]}));
});
mock.listen(0,'127.0.0.1');
await once(mock,'listening');
delete process.env.TARANOXA_CHAT_KEY;
process.env.TARANOXA_CHAT_URL='http://127.0.0.1:'+mock.address().port+'/v1/chat/completions';
const app=await startWorkbench({root});
const {origin,hash}=new URL(app.url);
let client;
async function call(op,params={}){
  const r=await fetch(origin+'/v1',{method:'POST',body:JSON.stringify({op,...params}),
    headers:{origin,'content-type':'application/json',authorization:'Bearer '+hash.slice(1)}});
  const body=await r.json();
  assert(r.ok,op+' '+body.error);
  return body;
}
try{
  assert.equal((await call('chat',{model:'local',prompt:'echo'})).text,'echo');
  const {id:pid}=await call('create',{title:'Museum'});
  for(const [name,,,duration] of starters){
    const {ref}=await call('starter',{pid,name});
    const {scene,fields}=await call('scene',{pid,ref});
    assert.equal(scene.params.seconds,parseInt(duration));
    assert(fields.length>0);
  }
  for(const kind of ['blank','torus','sphere','box','icosahedron'])
    await call('new',{pid,title:'Object',look:'jade',kind,color:'#ff8822'});
  const first=(await call('search',{pid,query:'meridian'})).found[0];
  await call('tags',{pid,ref:first.ref,tags:['museum-piece']});
  assert.equal((await call('search',{pid,query:'museum-piece',kind:'graph'})).found.length,1);
  assert.equal((await call('search',{pid,query:'museum-piece',kind:'image-card'})).found.length,0);
  const {config,connected}=await call('config',{pid});
  assert(!connected);
  const {command,args}=config.mcpServers.taranoxa;
  client=spawn(command,args,{windowsHide:true,stdio:['pipe','pipe','inherit']});
  const lines=createInterface({input:client.stdout})[Symbol.asyncIterator]();
  const send=(id,method,params)=>client.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');
  const reply=async()=>JSON.parse((await lines.next()).value).result;
  send(1,'initialize',{protocolVersion:'2025-06-18'});
  assert.equal((await reply()).serverInfo.name,'taranoxa-local');
  send(undefined,'notifications/initialized');
  send(2,'tools/list');
  assert.match((await reply()).tools[0].description,/Read-only/);
  assert((await call('config',{pid})).connected);
  send(3,'tools/call',{name:'taranoxa',arguments:{version:1,op:'schema'}});
  assert((await reply()).content.length);
  const closed=once(client,'exit');client.stdin.end();
  assert.equal((await closed)[0],0);
  assert(!(await call('config',{pid})).connected);
  console.log('PASS six starters, manual cards and shapes, loopback chat mock, MCP handshake and status');
}finally{
  if(client&&client.exitCode===null)client.kill();
  mock.close();
  await app.close();
}
