import test from 'node:test';
import assert from 'node:assert/strict';
import {storyboard,compose} from '../workbench/narration.mjs';
import {planAra} from '../workbench/ara-director.mjs';
import {checkRealm} from '../src/realm/spec.js';
import {autoScore} from '../tools/ara/auto.mjs';
import {readFile} from 'node:fs/promises';

function script(rows,interval=.34,tail=.73){
  const words=[],turns=[];
  let t=.16;
  for(const row of rows){
    const [label,phrase]=row.split(/:\s+/);
    const line=(phrase??label).split(/\s+/);
    turns.push({start:words.length,count:line.length,speaker:phrase?label:null});
    for(const text of line){
      words.push({text,from:t,to:t+interval*.89});
      t+=interval;
    }
    t+=.28;
  }
  const speech={words,turns,seconds:t+tail};
  const board=storyboard(words.map(w=>w.text).join(' '),{style:'ara',speech});
  autoScore(speech).direct(board,speech);
  for(const {scene} of board.scenes)checkRealm(scene.graph.layers[0]);
  return board.scenes;
}
const layer=scene=>scene.scene.graph.layers[0];
const rows=['HP Jati berbunyi.','Ada pesan masuk.','Foto pengirimnya Naya!','Jati: Kok kamu?','Naya: Iya.'];
test('A notification belongs to its reader across the photo reveal and the return to dialogue',()=>{
  const shots=script(rows);
  const ring=layer(shots[0]),check=layer(shots[1]),photo=layer(shots[2]),answer=layer(shots[3]);
  assert.equal(ring.cast[0].grips,undefined);
  assert.equal(check.cast[0].who,'jati');
  assert.ok(check.cast[0].grips[0].motion.lift);
  assert.equal(shots[2].made.araPlan.cue.photo,'Naya');
  assert.equal(photo.cast[0].who,'jati');
  assert.equal(photo.cast[0].grips[0].motion.lift,false);
  assert.equal(photo.cast[0].beats[0][1],'gasp');
  const reader=answer.cast.find(a=>a.who==='jati');
  assert.ok(reader.grips[0].motion.lower>0);
  assert.deepEqual(reader.look[0].slice(1),photo.cast[0].look.at(-1).slice(1));
  assert.ok(layer(shots[4]).cast.every(a=>!a.grips));
  assert.ok(script(['Jati: Kenapa?']).every(s=>layer(s).cast.every(a=>!a.grips)));
});
test('A spoken action retimes the lift and the cut. Left hand persists until release',()=>{
  const text='Di halte Naya mengecek ponsel di tangan kiri.';
  const slow=script([text,'Naya mengangkat telepon.','Naya menunjukkan layar HP.','Naya menyimpan ponsel.'],.42);
  const fast=script([text],.3);
  const lift=s=>layer(s).cast[0].grips[0].motion.start;
  assert.ok(lift(slow[0])>lift(fast[0]));
  const cut=layer(slow[0]).camera.find(c=>c.hand);
  assert.equal(cut.hand,'left');assert.ok(cut.t>lift(slow[0]));
  for(const [keyword,use] of [['mengangkat','call'],['menunjukkan','present']]){
    const shot=slow.find(s=>s.caption.includes(keyword));
    const grip=layer(shot).cast[0].grips[0];
    assert.equal(grip.hand,'left');assert.equal(grip.use,use);
    if(use==='call')assert.ok(grip.motion.lift);
    if(use==='present')assert.ok(grip.motion.lower>0);
  }
  assert.equal(layer(slow.at(-1)).cast[0].grips,undefined);
  const invalid=structuredClone(layer(slow[0]));
  invalid.cast[0].grips[0].motion.start=-4;
  assert.throws(()=>checkRealm(invalid),/phone/);
  const override=compose(slow[0].caption,{...slow[0].made,shot:'eyes'});
  assert.ok(layer(override).camera.every(c=>!c.hand));
  assert.equal(layer(override).cast[0].grips[0].hand,'left');
});
test('Travel, gestures, direction and sunrise follow a different cast and number of lines',()=>{
  const shots=script(['Jam empat pagi, Raka naik motor bersama Jati.',
    'Raka: Ayo berangkat!','Jati: Tidak.','Mereka melaju.','Dua jam kemudian.','Raka: Sampai!']);
  const ride=shots.find(s=>s.caption.includes('naik'));
  assert.deepEqual(layer(ride).cast.map(a=>a.who),['raka','jati']);
  assert.equal(layer(ride).place.hour,'night');
  const reply=layer(shots.find(s=>s.caption==='Tidak.'));
  assert.equal(reply.cast[reply.words[0][0]].who,'jati');
  assert.equal(reply.cast.find(a=>a.who==='jati').beats[0][1],'shake');
  const moving=shots.filter(s=>s.made.araPlan.cue.travel);
  assert.deepEqual(moving.map(s=>s.made.araPlan.cue.travel),[1,-1]);
  assert.equal(layer(moving[1]).place.hour,'morning');
  for(const s of moving)for(const a of layer(s).cast){
    assert.ok(a.ride.speed>0);assert.equal(a.ride.signal,undefined);
    assert.ok(Math.abs(a.at[0]+Math.sin(a.at[2])*a.ride.speed*(s.inset+s.frames*.5)/30)<1.4);
  }
});
test('An order or an item merely mentioned in a negative sentence stays off screen',()=>{
  for(const text of ['Belum ada orderan masuk.','Raka kehilangan HP.','Raka menunggu ojol.']){
    const [{araPlan:p}]=planAra([{text,actors:[{name:'Raka',ara:'raka'}]}]);
    assert.equal(p.props[0].length,0);
    assert.equal(p.cue.drivers,undefined);
  }
});
test('The example still plays after changing its ending and inserting dialogue',async()=>{
  const source=await readFile(new URL('../tools/ara/ojol.txt',import.meta.url),'utf8');
  const lines=source.trim().split(/\r?\n/);
  lines.splice(3,0,'Dimas: Serius?');
  lines[lines.length-1]='Dimas: Nunggu sarapan.';
  const shots=script(lines,.26,2.7);
  const final=shots.at(-1);
  assert.equal(final.made.araPlan.frame,'pass');
  assert.ok(!layer(final).words);
  assert.ok(shots.at(-2).caption.includes('sarapan'));
  assert.equal(final.made.speech,shots.at(-2).made.speech+shots.at(-2).frames);
});
