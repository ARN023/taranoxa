import {test} from 'node:test';
import assert from 'node:assert/strict';
import {brief,prompt} from '../workbench/film.mjs';
import {cuttingNotes,assemble,reframe,framingInfo} from '../workbench/essay.mjs';
import {speechPermission,eleven} from '../workbench/eleven.mjs';
import {pack,unpack} from '../workbench/portable.mjs';
import {createCompiler} from '../src/graph/compiler.js';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const draft=(seconds=15)=>brief({provider:'Essay',concept:'Bagaimana arah angin diukur?',seconds,mode:'director',ratio:'9:16',style:'jade'});
const example=()=>({version:3,title:'Angin',objects:{rotor:[
 ['box','brass',0,.43,0,.12,.77,.15,0,0,0,'spin',4],['sphere','ruby',0,0,.1,.34,.34,.21]
]},shots:[
 {beat:'hook',subject:'rotor',line:'Ke mana angin bertiup?'},
 {beat:'cause',subject:'rotor',line:'Lihat putaran baling-baling ini.'},
 {beat:'reaction',subject:'host',line:'Apakah arahnya berubah?',emotion:'surprise'},
 {beat:'evidence',subject:'chart',bars:[['A',2],['B',5]],line:'Perhatikan selisih dua angka ini.'}
]});
test('AI documentary layout chooses different cuts, schedules lines, exports editable cameras',()=>{
 const b=draft(),a=example(),build=createCompiler();
 assert(prompt(b,[]).includes('Angin'.toLowerCase()));
 assert.throws(()=>draft(180));
 const {data,roles}=assemble(b,a);
 assert(cuttingNotes([{direction:roles[0]},{direction:roles[0]}]).length===1);
 assert.deepEqual(cuttingNotes([{direction:roles[0]},{}]),[]);
 assert.notEqual(roles[0].view,roles[1].view);
 assert.notEqual(roles[0].move,roles[1].move);
 assert.equal(roles.reduce((t,r)=>t+r.seconds,0),15);
 assert.deepEqual(roles,assemble(b,a).roles);
 assert.equal(roles.at(-1).beat,'ending');
 const scenes=data.scenes.map(({shared,beats})=>build.intent({...shared,seconds:beats[0].seconds}).scene);
 b.shots=roles.map(d=>({notes:d.line,direction:framingInfo(d),seconds:d.seconds}));
 const restored=unpack(JSON.parse(JSON.stringify(pack('Coba',b,scenes))));
 const copy=structuredClone(restored.scenes[0]);
 const [retake]=reframe(restored.book,[0],{view:'side',move:'still',size:'medium'},i=>restored.scenes[i]);
 const layer=s=>s.graph.layers.find(l=>l.space==='3d');
 assert.notDeepEqual(layer(retake).camera,layer(copy).camera);
 layer(copy).camera=layer(retake).camera;
 assert.deepEqual(retake,copy);
 assert.throws(()=>reframe(restored.book,[0,0],{},()=>copy));
 assert.throws(()=>reframe(restored.book,[3],{},()=>copy));
 assert.throws(()=>reframe(restored.book,[0],{move:'unsafe'},()=>copy));
 assert.equal(assemble(b,{...a,shots:a.shots.slice(0,1)},[1]).roles[0].seconds,b.shots[1].seconds);
});
test('untrusted documentary plans fail closed',()=>{
 for(const corrupt of [
   a=>a.shots[0].world='unknown',a=>a.objects.rotor[0][12]=255,
   a=>a.shots[0].javascript='loop',a=>a.shots[1].subject='missing',a=>a.shots[1].view='eval',
   a=>a.shots[1].line='A'.repeat(99),a=>a.objects.rotor[0][0]='image',a=>a.shots[0].move='file',
   a=>a.shots[3].bars=[['X',0]],a=>a.shots[0].focus=[1,1,Infinity],a=>a.shots=Array(29).fill(a.shots[0])
 ]){const a=example();corrupt(a);assert.throws(()=>assemble(draft(),a))}
});
const book={film:{provider:'Essay',seconds:12},shots:[{notes:'Satu.',seconds:4},{notes:'',seconds:3},{notes:'Dua.',seconds:5}]};
test('speech consent binds project, revision, transcript and one use',()=>{
 const service=speechPermission(),options={key:'testingOnly123',voiceId:'sampleID',approve:true};
 const grant=()=>({...options,...service.quote('film',1,book)});
 const g=grant();
 assert.equal(g.text,'Satu. Dua.');
 assert.throws(()=>service.consume('film',2,book,g));
 assert.throws(()=>service.consume('film',1,book,g));
 assert.throws(()=>service.consume('other',1,book,grant()));
 assert.throws(()=>service.consume('film',1,book,{...grant(),approve:false}));
 assert.throws(()=>service.consume('film',1,book,{...grant(),voiceId:'../host'}));
 assert.throws(()=>service.consume('film',1,{...book,shots:book.shots.slice(0,1)},grant()));
 const ok=grant();const job=service.consume('film',1,book,ok);
 assert.equal(job.cloud.voiceId,options.voiceId);
 assert.throws(()=>service.consume('film',1,book,ok));
});
test('ElevenLabs contract uses original text alignment and redacts credentials on failure',async()=>{
 const path=mkdtempSync(join(tmpdir(),'speech-')),plan=book.shots.map(s=>({line:s.notes,seconds:s.seconds}));
 const secret='placeholder-only',cloud=()=>({voiceId:'sampleID',key:secret}),signal=new AbortController().signal;
 try{
  const v=cloud();let calls=0;
  const ranges=await eleven(path,plan,v,signal,async(url,opts)=>{
    calls++;
    assert.equal(new URL(url).hostname,'api.elevenlabs.io');
    assert.equal(opts.headers['xi-api-key'],secret);
    assert.equal(opts.redirect,'error');
    const characters=Array.from(JSON.parse(opts.body).text);
    return Response.json({audio_base64:'YWJjZA==',alignment:{characters,
     character_start_times_seconds:characters.map((_,i)=>i*.1),character_end_times_seconds:characters.map((_,i)=>(i+1)*.1)}});
  });
  assert.equal(v.key,'');assert.equal(calls,1);assert.equal(ranges.length,2);
  assert(ranges[0].to<=ranges[1].from);
  for(const mock of [()=>{throw Error(secret)},()=>new Response(secret,{status:401}),()=>Response.json({alignment:null}),()=>new Response('x'.repeat(4200000))]){
    await assert.rejects(eleven(path,plan,cloud(),signal,mock),e=>!e.message.includes(secret)&&e.message.includes('ElevenLabs'));
  }
  await assert.rejects(eleven(path,plan,cloud(),AbortSignal.abort(),()=>calls++),{name:'AbortError'});
  assert.equal(calls,1);
 }finally{rmSync(path,{recursive:true,force:true})}
});

test('sweep follows the visible crop and keeps moving through the edit',()=>{
  for(const [ratio,width] of [['9:16',405],['1:1',720],['16:9',1280]]){
    const [out]=transition('sweep',false,3,ratio),[into]=transition('sweep',true,4,ratio);
    const matte=out.children[0].w;
    assert(matte>width&&matte<width+120);
    const x=[...Array.from({length:14},(_,i)=>evaluate(out.x,{u:1-(13-i)/89})),
      ...Array.from({length:14},(_,i)=>evaluate(into.x,{u:i/119}))];
    assert(x.every((p,i)=>!i||p>x[i-1]));
    assert(Math.abs(x[13]+x[14]-1280)<1e-6);
    assert(x[0]+matte/2<640-width/2&&x.at(-1)-matte/2>640+width/2);
  }
});
import {tracking,steadyCamera,transition} from '../workbench/lens.mjs';
import {evaluate} from '../src/graph/expression.js';
test('a dolly has continuous travel through interior control points and only smooths matching legacy tracks',()=>{
  const camera=tracking([0,1,6],[1,2,4],[0,0,0],37,.12);
  for(const n of [60,90,120,240]){
    const zs=Array.from({length:n},(_,i)=>evaluate(camera.z,{u:i/(n-1)}));
    assert(Math.abs(zs[0]-6)<1e-7&&Math.abs(zs.at(-1)-4)<1e-7);
    const speed=zs.slice(1).map((z,i)=>zs[i]-z);
    assert(speed.every(v=>v>0));
    const core=speed.slice(Math.ceil(n*.2),Math.floor(n*.8));
    assert(Math.min(...core)/Math.max(...core)>.6);
    assert(speed[0]<.1*Math.max(...core)&&speed.at(-1)<.1*Math.max(...core));
  }
  const old={x:{keys:[[0,0],[.25,.15],[.5,.5],[.75,.85],[1,1]],ease:'smooth'},
    y:{keys:[[0,0],[.25,.45],[.5,.5],[.75,.85],[1,1]],ease:'smooth'}};
  const manual=structuredClone(old.y);
  assert(steadyCamera(old));
  assert.deepEqual(old.y,manual);
  assert(!steadyCamera(old));
  assert(Math.abs(evaluate(old.x,{u:.5})-.5)<1e-9);
});

import {sampleGraph} from '../src/graph/sample.js';
import {pulse} from '../workbench/pulse.mjs';
import {mixScore} from '../tools/art-score.mjs';
import {validateScene} from '../src/scene/spec.js';

function compileShot(shot){
  return createCompiler().intent({...shot.shared,seconds:shot.beats[0].seconds}).scene;
}
function sampleWorld(scene,frame,offset=0){
  return sampleGraph(scene,frame,30,offset).find(l=>l.space==='3d');
}
test('off-axis duplicates and animation rotate in the same translated frame',()=>{
 const a=example(),pivot=[.41,-.32,0];
 a.objects.rotor=[['box','brass',.41,.08,.1,.01,.05,.008,0,0,0,'spin',12,pivot]];
 const shot=compileShot(assemble(draft(),a).data.scenes[0]);
 for(let frame=0;frame<shot.params.seconds*30;frame+=5){
   const part=sampleWorld(shot,frame).nodes.find(v=>v.id==='subject').children[0].children[0];
   assert.deepEqual([part.x,part.y,part.z],pivot);
   const copies=part.children[0].children;
   assert.equal(copies.length,12);
   assert(copies.every(c=>Math.abs(c.children[0].y-.4)<1e-6&&c.children[0].x===0));
 }
 for(const x of [[0],[0,0,4],[Infinity,0,0],null,{}]){
   a.objects.rotor[0][13]=x;
   assert.throws(()=>assemble(draft(),a));
 }
});
test('match cut locks projected size and speed across unequal durations and survives shutter edit',()=>{
 const b=draft(),a=example();
 a.objects.A=[['sphere','lunar',0,0,0,.8,.8,.8]];
 a.objects.B=[['sphere','solar',0,0,0,2,2,2]];
 a.shots[0]={subject:'A',line:'Satu.',beat:'hook',set:'orbit'};
 a.shots[1]={subject:'B',line:'Lalu perhatikan perbedaan antara dua gambar ini.',beat:'turn',match:true,set:'orbit'};
 const {data,roles}=assemble(b,a);
 assert.equal(roles[0].exit,'match');
 assert.equal(roles[1].enter,'match');
 assert.notEqual(roles[0].seconds,roles[1].seconds);
 const [p,q]=data.scenes.slice(0,2).map(compileShot);
 const size=(s,r,n)=>{const {z,fov}=sampleWorld(s,n).camera;return r/(Math.sqrt(z*z-r*r)*Math.tan(fov*Math.PI/360))};
 const n=p.params.seconds*30-1;
 assert(Math.abs(size(p,.4,n)-size(q,1,0))<1e-8);
 assert(Math.abs(size(p,.4,n)/size(p,.4,n-1)-size(q,1,1)/size(q,1,0))<1e-8);
 b.shots=roles.map(d=>({direction:framingInfo(d)}));
 const [edit]=reframe(b,[1],{shutter:180},()=>q);
 assert.deepEqual(sampleWorld(edit,7).camera,{...sampleWorld(q,7).camera,shutter:180});
 a.objects.B[0][2]=.5;
 assert.throws(()=>assemble(b,a));
});
test('arc radius and two exposure samples are bounded even at shot edges',()=>{
 const a=example();
 Object.assign(a.shots[0],{move:'arc',shutter:180});
 const s=compileShot(assemble(draft(),a).data.scenes[0]);
 const r=[];
 for(let t=0;t<s.params.seconds*30;t++){
   const c=sampleWorld(s,t).camera;
   r.push(Math.hypot(c.x-c.tx,c.y-c.ty,c.z-c.tz));
 }
 assert(Math.max(...r)-Math.min(...r)<1e-6);
 assert.deepEqual(sampleWorld(s,0,-.125),sampleWorld(s,0));
 assert.notEqual(sampleWorld(s,26,-.125).camera.x,sampleWorld(s,26,.125).camera.x);
 assert.throws(()=>sampleWorld(s,2,.3));
 for(const v of [-1,181,1.3,'180',[]]){
   s.graph.layers.find(l=>l.camera).camera.shutter=v;
   assert.throws(()=>validateScene(s));
   a.shots[0].shutter=v;
   assert.throws(()=>assemble(draft(),a));
 }
});
test('music beats stay on a global grid through segment boundaries with bounded tails',()=>{
 for(const start of [0,90,210,360,510,630]){
   const events=pulse({pitch:196,hit:0},0,90,start);
   assert(events.some(e=>e.at===0&&e.type==='chime'));
   assert(events.every(e=>(start+e.at)%15===0&&e.at+e.length<=90));
   assert.equal(mixScore({version:1,frames:90,events}).length,90*1600*4);
 }
});

import {voicePose,performVoice} from '../src/scene/voice-pose.js';
import {subtitleLayout} from '../src/graph/subtitle.js';
test('measured caption centers the visible glyph box and balances rows',()=>{
 const g={measureText:s=>({actualBoundingBoxLeft:-1,actualBoundingBoxRight:[...s].reduce((n,c)=>n+(c==='W'?17:6),0),actualBoundingBoxDescent:s.includes('p')?5:1,actualBoundingBoxAscent:13})};
 for(const text of ['WWW iii','Matahari tampak lebih besar dari Bumi','WWW '.repeat(15),'i'.repeat(70)]){
   const p=subtitleLayout(g,text,18,313,600);
   assert(p.width<=339);
   assert(p.rows.length<=2);
   const first=p.rows[0],last=p.rows.at(-1);
   assert(Math.abs(first.y-first.ascent+last.y+last.descent)<1e-8);
   for(const m of p.rows)assert(Math.abs(m.x-m.left+m.x+m.right)<1e-8);
 }
});
test('cel face tracks motion, accepts only bounded parameters and never changes original on narration',()=>{
 const input=example(),s=compileShot(assemble(draft(),input).data.scenes[2]);
 const locate=scene=>JSON.stringify(scene).includes('"cel"');
 assert(locate(s));
 const n=s.params.seconds*30;
 const bytes=Buffer.alloc((n+30)*3200);
 for(let j=(30+8)*3200;j<(30+24)*3200;j+=2)bytes.writeInt16LE(11000,j);
 const track=voicePose(bytes,30,n);
 assert.equal(track.keys[0][1],0);
 assert(track.keys.some(k=>k[1]>.7));
 assert.equal(track.keys.at(-1)[1],0);
 assert.throws(()=>voicePose(bytes,31,n));
 const copy=structuredClone(s);
 const plan={shots:[{scene:s,in:0,out:n,start:0,visual:'old'}]};
 assert.equal(performVoice(plan,bytes,30),1);
 assert.deepEqual(s,copy);
 assert.notEqual(plan.shots[0].visual,'old');
 assert.notDeepEqual(sampleWorld(s,0),sampleWorld(s,Math.floor(n*.28)));
 function find(n){return n.cel??[...(n.bones??[]),...(n.children??[]),...(n.nodes??[])].map(find).find(Boolean)}
 const face=s.graph.layers.map(find).find(Boolean);
 assert(face);
 face.eyes='bad';assert.throws(()=>validateScene(s));
});
