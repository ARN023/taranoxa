import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCompiler} from '../src/graph/compiler.js';
import {sampleGraph} from '../src/graph/sample.js';
import {directorAI} from '../workbench/director-ai.mjs';
import {person} from '../src/graph/person.js';
import {selectPiece} from '../src/graph/pieces.js';
import {finishes} from '../src/graph/swatches.js';
import {readFileSync} from 'node:fs';
import {unpack} from '../workbench/portable.mjs';
const compile=createCompiler();
const scene=subjects=>compile.intent({seconds:3,subjects}).scene;
const actor={kind:'actor',id:'host',person:{glasses:true,gesture:'point',expression:'smile'}};
test('person on a reusable rig, speech and seek',()=>{
  const s=scene([{...actor,speech:[0,1,.3,1,0]}]);
  const data=selectPiece(s,'character',{id:'host_traveler'});
  assert.equal(data.space,'3d');
  const mid=sampleGraph(s,45);
  assert.notDeepEqual(mid,sampleGraph(s,0));assert.deepEqual(sampleGraph(s,45),mid);
  assert.equal(person(actor.person).glasses,true);
  for(const p of [{skin:'rgb(2,3,4)'},{build:4},{gesture:'unregistered'},{html:'text'}])assert.throws(()=>scene([{...actor,person:p}]));
  assert.throws(()=>scene([{...actor,speech:Array(33).fill(.5)}]));
  assert.throws(()=>scene([{...actor,options:{species:'fox'}}]));
});
test('fitted captions, counter, overlay and animated connector',()=>{
  const title={kind:'label',id:'num',options:{text:'Nilai #',count:[5,45],effect:'type',family:'serif'}};
  const s=scene([actor,title,{id:'link',kind:'connector',options:{end:[80,14]}}]);
  const plane=f=>sampleGraph(s,f).at(-1).nodes;
  assert.equal(plane(0)[0].children[0].text,'Nilai 5');
  assert.equal(plane(89)[0].children[0].text,'Nilai 45');
  assert.equal(plane(89)[1].children[0].sx,1);
  for(const opts of [{width:6000},{effect:'script'},{family:'https'},{lines:100}]){
    assert.throws(()=>scene([{...title,options:{...title.options,...opts}}]));
  }
  assert.throws(()=>scene([{id:'bad',kind:'connector',options:{end:[0,0]}}]));
});
test('material recipes lower into graph v1, previous art omits finish',()=>{
  for(const finish of finishes){
    const s=compile.intent({art:{quality:'draft'},subjects:[{kind:'shape',shape:'box',id:'a',props:{material:'sample'}}],
      materials:{sample:{finish}}}).scene;
    assert(!s.graph.direction.finish);assert(!s.graph.materials.sample.finish);
    assert(sampleGraph(s,0).some(l=>l.space==='3d'));
  }
  assert.throws(()=>compile.intent({art:{finish:'cinematic',exposure:11},subjects:[actor]}));
});
test('offline AI diagnostics and blocked retries',async()=>{
  const model='demo',setup={op:'aiTest',provider:'Ollama',model,budget:0,requests:1,output:4096,timeout:15};
  const local=directorAI(async b=>b,async()=>{throw Object.assign(Error(),{cause:{code:'ECONNREFUSED'}})});
  await assert.rejects(local(setup),/Ollama/);
  const ask=directorAI(async b=>b,async url=>({ok:true,body:JSON.stringify(url.endsWith('models')?{data:[{id:model}]}:{choices:[{finish_reason:'length'}]})}));
  await ask(setup);const q=await ask({op:'aiQuote'},'test');
  await assert.rejects(ask({op:'aiSend',...q,approve:true},'test'),/terpotong/);
  await assert.rejects(ask({op:'aiQuote'},'test'),/Batas/);
});
test('portable sample',()=>{
  const shot=JSON.parse(readFileSync('examples/presenter.json'));
  const s=compile.intent(shot.intent).scene;
  const data={format:'taranoxa-film/1',title:'Studio',input:{concept:'A number',mode:'director',provider:'Local',ratio:'16:9',seconds:3,style:'jade'},shots:[{scene:s}]};
  assert.deepEqual(unpack(data).scenes[0],s);
});
