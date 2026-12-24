import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {catalog} from '../workbench/catalog.mjs';
import {unpack} from '../workbench/portable.mjs';
import {documentary,identify} from '../workbench/documentary.mjs';
import {brief} from '../workbench/film.mjs';
import {describeGraph} from '../src/graph/schema.js';
import {sampleGraph} from '../src/graph/sample.js';

const input=(planet,seconds)=>({concept:'Apa isi cincin '+planet+'?',seconds,mode:'director',provider:'Documentary',ratio:'9:16',style:'midnight'});

test('the offline planner declines unsupported or ambiguous topics and lengths',()=>{
  assert.throws(()=>identify('Gunung',48));
  assert.throws(()=>identify('Cincin Saturnus dan Uranus',48));
  assert.throws(()=>brief(input('Saturnus',47)));
  assert.throws(()=>brief({...input('Uranus',30),mode:'classic'}));
});

test('both editorial tracks time all lines, including the silent signature',()=>{
  for(const planet of ['Saturnus','Uranus'])for(const seconds of [30,48,60]){
    const book=brief(input(planet,seconds)),{roles,data}=documentary(book);
    assert.equal(roles.length,seconds===30?10:16);
    assert.equal(roles.reduce((n,s)=>n+s.seconds,0),seconds);
    assert.deepEqual(data.scenes.map(s=>s.beats[0].seconds),roles.map(s=>s.seconds));
    assert.equal(roles.at(-1).line,'');
    assert(roles.slice(0,-1).every(s=>s.line.length>0&&s.line.length<101));
    assert.deepEqual(documentary(book).data,data);
  }
});

test('offline Workbench persists a complete independent documentary and restores its graph',async()=>{
  const root=mkdtempSync(join(tmpdir(),'taranoxa-doc-'));
  const api=catalog(root,()=>{},()=>{});
  try{
    const {id:pid}=await api.action({op:'filmStart',input:input('Uranus',30)});
    const {rev}=await api.action({op:'filmApply',pid,rev:0,selection:[]});
    const archive=await api.action({op:'archiveFilm',pid,rev});
    const {book,scenes}=unpack(JSON.parse(JSON.stringify(archive)));
    assert.equal(scenes.length,10);
    assert.equal(book.shots.at(-1).purpose,'ending');
    assert(book.shots.every(s=>s.audio.pitch>0));
    assert(describeGraph(scenes[0]).capabilities.includes('studio-mesh'));
    const face=scenes[book.shots.findIndex(s=>s.purpose==='observer')];
    const pose=f=>sampleGraph(face,f).find(l=>l.space==='3d').nodes.find(n=>n.id==='guide');
    assert.notDeepEqual(pose(8),pose(52));
    assert.throws(()=>unpack({...archive,shots:archive.shots.slice(1)}));
  }finally{
    await api.close();
    rmSync(root,{recursive:true,force:true,maxRetries:3});
  }
});

