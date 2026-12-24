import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync} from 'node:fs';
import {catalog} from '../workbench/catalog.mjs';
import {answer,brief,prompt,scope,fromScript,visual} from '../workbench/film.mjs';

const input={concept:'A voyage at night',seconds:60,style:'midnight',ratio:'16:9',provider:'Claude'};
const response=(count,extra={})=>JSON.stringify({version:1,title:'Voyage',shots:Array.from({length:count},(_,i)=>({
  visual:visual[i%visual.length],title:'Chapter '+i,caption:'From sea to sky',...extra}))});
test('strict production text and scope checks',()=>{
  const book=brief(input);
  assert.equal(answer('```json\n'+response(6)+'\n```',book).items.length,6);
  for(const body of [response(6,{code:'invalid'}),response(6,{visual:'unknown'}),response(6,{caption:'{expression}'}),response(7),' '.repeat(49000),'{}'])
    assert.throws(()=>answer(body,book));
  for(const patch of [{seconds:120},{ratio:'2:1'},{style:'__proto__'},{provider:'other'}])assert.throws(()=>brief({...input,...patch}));
  book.shots=answer(response(6),book).items;
  for(const indices of [[1,1],[3,1],[-1],[6],'1'])assert.throws(()=>scope(book,indices));
  assert.deepEqual(answer(response(2),book,[0,5]).positions,[0,5]);
  assert.throws(()=>answer(response(6),book,[0,5]));
});
test('literal text keeps words, refuses undersized scripts',()=>{
  const book=brief({...input,provider:'Script',seconds:30});
  const body=fromScript(book,[],'First light. Blue water. Soft night.');
  assert.equal(answer(body,book).items.map(x=>x.notes).join(' '),'First light. Blue water. Soft night.');
  assert.throws(()=>fromScript(book,[],'Short.'));
});
test('full five minute plan, bounded batches, stale writes, privacy and rollback',async()=>{
  mkdirSync('output',{recursive:true});
  const studio=catalog(mkdtempSync('output/film-test-'));
  try{
    const start=seconds=>studio.action({op:'filmStart',input:{...input,seconds}});
    const {id:pid}=await start(300);
    const send=(op,rev,args={})=>studio.action({op,pid,rev,...args});
    const apply=(rev,count,selection)=>send('filmApply',rev,{body:response(count),selection});
    await apply(0,30);
    const original=await send('project');
    assert.equal(original.refs.length,30);
    assert.equal(original.shots.reduce((s,x)=>s+x.seconds,0),300);
    await assert.rejects(apply(0,30));
    await assert.rejects(apply(1,1,[0,2]));
    await send('journal',1,{concept:'PRIVATE-01'});
    await send('journal',2,{index:2,ref:original.refs[2],caption:'PRIVATE-02',notes:'PRIVATE-03',purpose:'PRIVATE-04'});
    const {prompt:context}=await send('filmPrompt',3,{selection:[2]});
    assert(!context.includes('PRIVATE-'));
    assert(context.includes(input.concept));
    await apply(3,1,[2]);
    await send('filmUndo',4);
    assert.deepEqual((await send('project')).refs,original.refs);
    const partial=await start(180);
    const next=(op,rev)=>studio.action({pid:partial.id,op,rev,body:response(6),batch:true});
    await next('filmApply',0);
    await assert.rejects(next('render',1));
    assert.match((await next('filmPrompt',1)).prompt,/positions 7, 8, 9, 10, 11, 12/);
    await next('filmApply',1);await next('filmApply',2);
    assert.equal((await next('project')).refs.length,18);
    assert.match(prompt(brief({...input,seconds:300}),[],'',true),/exactly 6 shots/);
  }finally{await studio.close()}
});

const movie=(...scenes)=>JSON.stringify({version:2,title:'Journey',scenes});
const graphic=seconds=>({beats:seconds.map(n=>({seconds:n,subjects:[{id:'knot',kind:'shape',shape:'torus',actions:[{type:'spin',axis:'rx'}]}]}))});
test('Director film honors the beat clock and rejects wrong duration, code, unapproved grants and stale revisions',async()=>{
  mkdirSync('output',{recursive:true});
  const app=catalog(mkdtempSync('output/phase8-'));
  try{
    const {id:pid}=await app.action({op:'filmStart',input:{...input,mode:'director',seconds:11}});
    const ask=(op,rev,args)=>app.action({op,pid,rev,...args});
    const apply=(rev,body,selection)=>ask('filmApply',rev,{body,selection});
    for(const bad of [graphic([11]),graphic([1,3]),{...graphic([4,7]),shared:{imports:[{library:'other'}]}},
      {...graphic([4,7]),code:'return 1'},{beats:[{seconds:2,subjects:[{kind:'unrecognized'}]},...graphic([9]).beats]}]){
      await assert.rejects(apply(0,movie(bad)));
      assert.equal((await ask('project')).refs.length,0);
    }
    await apply(0,movie(graphic([1,7,3])));
    const before=await ask('project');
    assert.deepEqual((await ask('filmRead',1)).scenes.map(s=>s.graph.startFrame??0),[0,30,240]);
    await assert.rejects(apply(1,movie(graphic([3,1])),[0,2]));
    await apply(1,movie(graphic([5,6])));
    const after=await ask('project');
    assert.deepEqual(after.shots.map(s=>s.seconds),[5,6]);
    await assert.rejects(apply(1,movie(graphic([1,10]))));
    await ask('filmUndo',2);
    assert.deepEqual((await ask('project')).refs,before.refs);
  }finally{await app.close()}
});
test('Director uses only the pinned recipe from another project and keeps original references',async()=>{
  mkdirSync('output',{recursive:true});
  const app=catalog(mkdtempSync('output/phase8-part-'));
  try{
    const {id:source}=await app.action({op:'create',title:'Source'});
    const {ref}=await app.action({op:'starter',pid:source,name:'meridian'});
    const piece=await app.action({op:'promote',pid:source,ref,recipe:'orbit'});
    const {id:pid}=await app.action({op:'filmStart',input:{...input,mode:'director',seconds:4},part:{pid:source,digest:piece.digest}});
    const {prompt}=await app.action({pid,op:'filmPrompt',rev:0});
    assert(prompt.includes('chosen')&&!prompt.includes(source)&&!prompt.includes(piece.digest));
    const shot=from=>movie({beats:[{seconds:4,subjects:[{id:'clock',kind:'assembly',from}]}]});
    await assert.rejects(app.action({pid,op:'filmApply',rev:0,body:shot('other')}));
    await app.action({pid,op:'filmApply',rev:0,body:shot('chosen')});
    const {scenes}=await app.action({op:'filmRead',pid,rev:1});
    assert.equal(scenes[0].graph.credits[0].digest,piece.digest);
    assert.deepEqual((await app.action({op:'project',pid:source})).refs,[ref]);
  }finally{await app.close()}
});
test('continued Director batches count actual seconds and preserve completed sections',async()=>{
  mkdirSync('output',{recursive:true});
  const app=catalog(mkdtempSync('output/phase8-batch-'));
  try{
    const {id:pid}=await app.action({op:'filmStart',input:{...input,mode:'director',seconds:67}});
    await app.action({pid,op:'filmApply',rev:0,body:movie(graphic([10,8,9,10,10,10,3]))});
    await assert.rejects(app.action({pid,op:'render',rev:1}));
    const {prompt}=await app.action({pid,op:'filmPrompt',rev:1});
    assert(prompt.includes('exactly 7 seconds'));
    await app.action({pid,op:'filmApply',rev:1,body:movie(graphic([7]))});
    assert.equal((await app.action({pid,op:'project'})).shots.length,8);
  }finally{await app.close()}
});
