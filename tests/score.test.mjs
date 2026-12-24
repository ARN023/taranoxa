import test from 'node:test';
import assert from 'node:assert/strict';
import {mixScore} from '../tools/art-score.mjs';
test('bounded score is deterministic, frame-aligned and uses explicit audio grants',()=>{
  const note={at:1,length:2,type:'chime',pitch:440,pan:1};
  const score={version:1,frames:3,events:[note]};
  const pcm=mixScore(score);
  assert.deepEqual(pcm,mixScore(score));
  assert.equal(pcm.length,19200);
  assert(!pcm.subarray(0,6400).some(Boolean));
  assert(pcm.subarray(6400).some(Boolean));
  for(let i=0;i<pcm.length;i+=4) assert.equal(pcm.readInt16LE(i),0);
  for(const change of [{length:3},{type:'clip',source:'../x'},{gain:2},{pitch:Infinity},{pan:-2},{filter:'file'}])
    assert.throws(()=>mixScore({...score,events:[{...note,...change}]}));
  assert.throws(()=>mixScore({...score,frames:1801}));
});
