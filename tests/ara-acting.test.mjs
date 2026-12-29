import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {acting,araBlink} from '../src/realm/ara-acting.js';
import {araFace} from '../src/realm/ara.js';
import {storyboard} from '../workbench/narration.mjs';
import {autoScore} from '../tools/ara/auto.mjs';
import {measure} from '../tools/ara/check-acting.mjs';

test('Turn duration depends on angle, eyes lead, and the final head respects 180 degrees/s at any seek',()=>{
  const a={look:[[-1,0,0],[1,.7,.16],[2,-1.25,.5],[2.14,1.4,-.5]],beats:[[2,'shake',.32,1.5]]};
  const sample=t=>acting(a,t,[],null,{},0);
  const end=1.1+.25+.35*Math.hypot(.7,.16);
  assert(sample(1.07).glance>.2);
  assert.equal(sample(1.1).yaw,0);
  assert(sample(end-.02).yaw<.7);
  assert.equal(sample(end).yaw,.7);
  assert.equal(sample(1.2).follow,0);
  assert(sample(1.3).follow>0);
  const out=sample(2.38);
  for(const fps of [24,30,60]) {
    let last=sample(0).head;
    for(let f=1;f<=4*fps;f++){
      const {head}=sample(f/fps);
      assert(last.angleTo(head)*fps<=Math.PI);
      last=head;
    }
  }
  assert.deepEqual(sample(2.38),out);
});

test('Weight goes through the torso when either or both hands are occupied',()=>{
  const left={hand:'left',use:'inspect',item:'phone'};
  const a={grips:[left],stress:.8,beats:[[.6,'lunge',1,.7]]};
  const sample=()=>acting(a,.8,[[0,.3,1.4,'Saya?']],null,{},0);
  assert.equal(sample().hand,'right');
  assert(sample().gesture>0);
  assert(sample().pitch<=.32);
  a.grips.push({...left,hand:'right'});
  const pose=sample();
  assert.equal(pose.gesture,0);
  assert(Math.abs(pose.chest)>3*Math.PI/180);
  assert(pose.shrug>.05&&pose.shift[2]>0&&pose.shift[1]<0);
});

test('Outer brow and sad mouth reach the mesh. Tired eyes open at the inset and on later cuts',()=>{
  const face={'eyebrows-left-extern-up':.4,'eyebrows-left-up':.5,
    'mouth-depression':.6,'mouth-depression-retraction':.25,'eye-right-closure':.42};
  for(const t of [.5,.77,1.2,1.46]){
    const f={...face};
    const blink=araBlink({openAt:.5,blink:[.5,1.2]},t,2,[{t:0},{t:1.2}],f);
    const shape=Object.fromEntries(araFace(f,blink));
    assert.equal(shape.browOuterUpLeft,.9);
    assert.equal(shape.mouthFrown,.85);
    assert.equal(shape.eyeBlinkRight,0);
    assert.equal(shape.eyeBlinkLeft,0);
  }
});

test('Ojol, all dialogues at 30 fps on the dressed GLBs including seated speakers',async()=>{
  const script=(await readFile(new URL('../tools/ara/ojol.txt',import.meta.url),'utf8')).trim();
  const words=[],turns=[];
  let t=.16;
  for(const row of script.split(/\r?\n/)){
    const [label,phrase]=row.split(/:\s+/);
    const line=(phrase??label).replaceAll('*','').split(/\s+/);
    turns.push({start:words.length,count:line.length,speaker:phrase?label:null});
    for(const text of line){
      words.push({text,from:t,to:t+.32});
      t+=.36;
    }
    t+=.3;
  }
  const speech={words,turns,seconds:t+3,script};
  const board=storyboard(words.map(w=>w.text).join(' '),{style:'ara',ratio:'9:16',speech});
  autoScore(speech).direct(board,speech);
  const results=await measure(board);
  assert.equal(results.filter(r=>r.chest!==null).length,16);
  for(const row of results) {
    const {peak,chest,local,blink,hidden}=row;
    const msg=JSON.stringify(row);
    assert(peak<=180,msg);
    assert.equal(blink,0,msg);
    assert.equal(hidden,0,msg);
    if(chest===null)continue;
    assert(chest>=3&&local>=3&&row.spoken>=3,msg);
  }
});