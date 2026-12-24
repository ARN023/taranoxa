import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync} from 'node:fs';
import {directorAI} from '../workbench/director-ai.mjs';
import {interpret,profile,review,contacts} from '../workbench/artistry.mjs';
import {construct} from '../src/graph/recipes.js';
import {catalog} from '../workbench/catalog.mjs';
import {decode} from '../workbench/film.mjs';
import {unpack} from '../workbench/portable.mjs';
import {randomUUID} from 'node:crypto';

const input={concept:'Listen.',seconds:3,mode:'director',ratio:'16:9',style:'jade',provider:'Claude',artistry:{}};
const body=JSON.stringify({version:2,title:'Hills',scenes:[{shared:{subjects:[
  {kind:'landscape',id:'ridge',options:{trees:2,level:0,water:false}},
  {kind:'shape',id:'orb',shape:'sphere',at:[0,1,0]}]},
  beats:[{seconds:1,title:'Near',camera:{shot:'reveal'}},{seconds:2,title:'Far',camera:{shot:'medium',push:.6}}]}]});
test('explicit profile and local instructions stay bounded',()=>{
  assert.throws(()=>profile({language:'invalid'}));
  assert.throws(()=>profile({cost:1}));
  assert.throws(()=>interpret('Build me something arbitrary'));
  assert.deepEqual(interpret('The film feels empty and mechanical. Make the atmosphere richer, the character more expressive, and the camera movement more meaningful.'),{world:true,acting:true,lens:true});
  assert.equal(review([{seconds:1,notes:'a'.repeat(23)}]).issues.length,1);
  assert.equal(decode('Intro\n'+body+'\nEnd').version,2);
  assert.throws(()=>decode(body+body));
  assert.throws(()=>decode('['+body+']'));
});
test('steps fall on half-stride boundaries and remain continuous at the cut',()=>{
  const actor={kind:'actor',act:{arrive:4,to:[1.58,0,0]}};
  assert.deepEqual(contacts(actor,0,2),[35]);
  assert.deepEqual(contacts(actor,2,3),[0,26,60]);
});
test('delay and reciprocal motion respect recipe scope and swept bounds',()=>{
  const part={box:[1,1,1],linkage:['x',2,6],at:[4,0,0]};
  const {bounds}=construct({version:1,parts:[part]});
  assert.deepEqual(bounds.lo,[.5,-.5,-.5]);assert.deepEqual(bounds.hi,[7.5,.5,.5]);
  assert.throws(()=>construct({version:1,parts:[{...part,spin:['x',2,61]}]}));
  assert.throws(()=>construct({version:1,parts:[{...part,linkage:['x',2,500]}]}));
});
test('model adapter never follows redirects, charges a reservation per attempt and does not expose credentials',async()=>{
  const secret=randomUUID(),model='openai/gpt-6-luna';
  let calls=0;
  const ask=directorAI(async x=>x,async (url,opt)=>{
    assert.equal(opt.redirect,'error');assert.equal(opt.headers.Authorization,'Bearer '+secret);
    assert.ok(url.startsWith('https://api.vikey.ai/v1/'));
    calls++;
    if(!opt.body)return {ok:true,body:JSON.stringify({data:[{id:model}]})};
    if(calls===4)throw Error(secret);
    return {ok:true,body:JSON.stringify({choices:[{message:{content:body}}],usage:{prompt_tokens:12,completion_tokens:18}})};
  });
  const q={op:'aiTest',provider:'Vikey',model,requests:2,budget:0,output:2048,timeout:12,key:secret};
  await assert.rejects(ask({...q,model:'unknown'}));assert.equal(calls,0);
  await ask(q);
  await assert.rejects(ask({op:'aiQuote'},'request'));
  await ask({...q,budget:1000});
  const quote=await ask({op:'aiQuote'},'request');
  const send={op:'aiSend',...quote,approve:true};
  await assert.rejects(ask({...send,approve:false},'request'));
  await assert.rejects(ask(send,'changed request'));
  const {result,record}=await ask(send,'request');assert.equal(result,body);assert.equal(record.input,12);
  await assert.rejects(ask(send,'request'),e=>!e.message.includes(secret));
  await assert.rejects(ask(send,'request'));assert.equal(calls,4);
  const status=await ask({op:'aiClear'});assert.equal(status.configured,false);assert.equal(status.history.length,2);
  assert.ok(!JSON.stringify(status).includes(secret));
});
test('offline film envelope, selective local change, detached protection, dedup, restore, no local paths',async()=>{
  mkdirSync('output',{recursive:true});
  const c=catalog(mkdtempSync('output/creative-'));
  try{
    const {id:pid}=await c.action({op:'filmStart',input});
    const ask=(op,rev=0,args={})=>c.action({op,pid,rev,...args});
    await ask('filmApply',0,{body});
    const {refs}=await ask('project');
    await ask('filmRevise',1,{instructions:'Slow down the camera',selection:[1]});
    const after=await ask('project');
    assert.equal(refs[0],after.refs[0]);assert.notEqual(refs[1],after.refs[1]);
    await ask('filmUndo',2);assert.deepEqual((await ask('project')).refs,refs);
    await ask('saveDirection',3,{label:'First'});await ask('saveDirection',3,{label:'Copy'});
    const list=await ask('directions');assert.equal(list.length,1);
    const start=performance.now();
    const second=await c.action({op:'filmStart',input:{...input,artistry:undefined,style:'ink'},direction:list[0].digest});
    const reused=await c.action({op:'project',pid:second.id});
    assert.deepEqual(reused.book.film,after.book.film);
    console.log('profile lookup + create + read ms',Math.round(performance.now()-start));
    const data=await ask('archiveFilm',3);
    assert.ok(!JSON.stringify(data).includes(pid));
    const restored=await c.action({op:'restoreFilm'},JSON.parse(JSON.stringify(data)));
    const copy=await c.action({op:'filmRead',rev:1,pid:restored.id});
    assert.deepEqual(copy.scenes,(await ask('filmRead',3)).scenes);
    await assert.rejects(c.action({op:'filmRevise',rev:1,pid:restored.id,instructions:'camera'}));
    assert.throws(()=>unpack({...data,filename:'file'}));
    data.shots[0].audio.steps=[-1];assert.throws(()=>unpack(data));
    await assert.rejects(c.action({op:'voice',pid},Buffer.from('bad')));
  }finally{await c.close()}
});
