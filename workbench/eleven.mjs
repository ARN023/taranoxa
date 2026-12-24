// One confirmed request per job. Only the narration text leaves the host.
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {narrationPlan} from './narrator.mjs';

export const model='eleven_multilingual_v2';
const transcript=plan=>plan.map(s=>s.line).filter(Boolean).join(' ');
export function speechPermission(){
 const grants=new Map();
 return {
  quote(pid,rev,book){
   const lines=narrationPlan(book,true),text=transcript(lines);
   if(!text)throw Error('Tidak ada narasi.');
   const ticket=randomUUID();
   if(grants.size>=12)grants.delete(grants.keys().next().value);
   grants.set(ticket,{pid,rev,text,until:Date.now()+300000});
   return {ticket,text,characters:Array.from(text).length,model};
  },
  consume(pid,rev,book,options){
   const {ticket,voiceId,key,approve}=options;
   const grant=grants.get(ticket);
   grants.delete(ticket);
   const lines=narrationPlan(book,true);
   if(!grant||grant.pid!==pid||grant.rev!==rev||grant.until<Date.now()||grant.text!==transcript(lines)||approve!==true)
     throw Error('Tinjau naskah dan setujui satu permintaan suara.');
   if(typeof voiceId!=='string'||!/^[a-zA-Z0-9_-]{6,80}$/.test(voiceId)||typeof key!=='string'||!/^[!-~]{12,512}$/.test(key))
     throw Error('Periksa Voice ID dan kunci API ElevenLabs.');
   return {lines,cloud:{voiceId,key}};
  }
 };
}

function spans(plan,a){
 const text=transcript(plan),letters=Array.from(text);
 const {characters:c,character_start_times_seconds:start,character_end_times_seconds:end}=a;
 if(![c,start,end].every(v=>Array.isArray(v)&&v.length===letters.length)||
   letters.some((ch,i)=>ch!==c[i]||!Number.isFinite(start[i])||!Number.isFinite(end[i])||
   start[i]<0||end[i]<start[i]||end[i]>110||i>0&&(start[i]<start[i-1]||end[i]<end[i-1])))throw Error();
 let k=0;
 const ranges=plan.filter(s=>s.line).map(({line})=>{
   const from=start[k];k+=Array.from(line).length;
   const to=end[k-1];k++;
   if(!(to>from))throw Error();
   return {from,to};
 });
 return ranges.map(({from,to},i)=>({
   from:Math.max(0,from-.04,i?(ranges[i-1].to+from)/2:0),
   to:Math.min(to+.08,ranges[i+1]?(to+ranges[i+1].from)/2:110)
 }));
}

export async function eleven(work,plan,cloud,signal,request=fetch){
 let res;
 try{
  signal.throwIfAborted();
  res=await request('https://api.elevenlabs.io/v1/text-to-speech/'+cloud.voiceId+'/with-timestamps?output_format=mp3_44100_128',{
   method:'POST',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(90000)]),
   headers:{'xi-api-key':cloud.key,'Content-Type':'application/json',Accept:'application/json'},
   body:JSON.stringify({text:transcript(plan),model_id:model})
  });
  if(!res.ok){await res.body?.cancel();throw Error()}
  const chunks=[];let bytes=0;
  for await(const chunk of res.body){
    bytes+=chunk.length;
    if(bytes>4194304)throw Error();
    chunks.push(chunk);
  }
  const {audio_base64:encoded,alignment}=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if(typeof encoded!=='string'||!encoded.length||encoded.length>2700000||/[^a-zA-Z0-9+/=]/.test(encoded))throw Error();
  const ranges=spans(plan,alignment);
  await writeFile(join(work,'speech.mp3'),Buffer.from(encoded,'base64'),{flag:'wx'});
  return ranges;
 }catch{
  signal.throwIfAborted();
  const reason=[401,403].includes(res?.status)?'Periksa kunci dan izin suara.':res?.status===429?'Periksa kuota akun.':'Periksa jaringan, Voice ID dan data waktu suara.';
  throw Error('ElevenLabs gagal. '+reason+' Tidak ada percobaan ulang otomatis.');
 }finally{cloud.key=''}
}
