import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {eleven} from '../workbench/eleven.mjs';
import {narrate} from '../workbench/narrator.mjs';
// Sine bursts exercise real MP3 decoding and timing. Never contact a speech service.
const work=mkdtempSync(join(tmpdir(),'voice-'));
try{
 const plan=[{line:'Satu.',seconds:2},{line:'',seconds:1},{line:'Dua.',seconds:2}];
 let calls=0;
 const request=async(url,q)=>{
  calls++;
  const {text}=JSON.parse(q.body);
  assert.equal(text,'Satu. Dua.');
  const characters=Array.from(text);
  const audio=execFileSync(process.env.TARANOXA_FFMPEG||'ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=440:duration=2','-f','mp3','pipe:1'],{windowsHide:true});
  return Response.json({audio_base64:audio.toString('base64'),alignment:{characters,
   character_start_times_seconds:characters.map((_,i)=>i*.2),character_end_times_seconds:characters.map((_,i)=>i*.2+.19)}});
 };
 const signal=new AbortController().signal;
 const ranges=await eleven(work,plan,{key:'test',voiceId:'test'},signal,request);
 const {bytes}=await narrate(work,plan,signal,ranges);
 assert.equal(calls,1);
 assert.equal(bytes.length,5*96000);
 assert(bytes.subarray(0,96000).some(Boolean));
 assert(bytes.subarray(2*96000,3*96000).every(b=>b===0));
 assert(bytes.subarray(3*96000,4*96000).some(Boolean));
 console.log('PASS simulated ElevenLabs timing, MP3 to PCM and silent gap');
}finally{rmSync(work,{recursive:true,force:true})}
