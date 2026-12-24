// Optional local mastering. Scene JSON never supplies paths or FFmpeg filters.
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {fields} from '../src/scene/spec.js';
import {readBounded,parseJSON} from '../src/scene/files.js';
import {random} from '../src/graph/expression.js';

const hz=48000,frame=hz/30;
function inRange(x,min,max) {
  if (!Number.isFinite(x)||x<min||x>max) throw new Error('Invalid score value');
  return x;
}
function frames(x,min,max) {
  if(!Number.isInteger(x)) throw new Error('Expected frame count');
  return inRange(x,min,max);
}
function pcm(bytes) {
  // A small, predictable subset of WAV for host-granted narration and music.
  if (!Buffer.isBuffer(bytes)||bytes.length<46||bytes.length>hz*4*60+44||
    bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,16)!=='WAVEfmt '||
    bytes.readUInt32LE(16)!==16||bytes.readUInt16LE(20)!==1||bytes.readUInt32LE(24)!==hz||
    bytes.readUInt16LE(34)!==16||bytes.toString('ascii',36,40)!=='data'||bytes.readUInt32LE(40)!==bytes.length-44)
    throw new Error('Expected canonical PCM WAV 48 kHz 16-bit');
  const channels=bytes.readUInt16LE(22);
  if (![1,2].includes(channels)||(bytes.length-44)%(2*channels)) throw new Error('Invalid audio channels');
  return (i,c)=>{
    const at=44+(i*channels+Math.min(c,channels-1))*2;
    return at+1<bytes.length?bytes.readInt16LE(at)/32768:0;
  };
}
export function mixScore(score,grants=new Map()) {
  fields(score,['version','frames','events'],'score');
  const n=frames(score.frames,1,1800);
  if (score.version!==1||!Array.isArray(score.events)||score.events.length>96) throw new Error('Invalid score');
  const mix=new Float32Array(n*frame*2);
  let work=0;
  for (const event of score.events) {
    fields(event,['type','at','length','gain','pan','pitch','fadeIn','fadeOut','source'],'audio event');
    const {type,at,length,gain=.1,pan=0,pitch=440,fadeIn=1,fadeOut=2,source}=event;
    frames(at,0,n-1);frames(length,1,n-at);frames(fadeIn,0,length);frames(fadeOut,0,length);
    inRange(gain,0,1);inRange(pan,-1,1);inRange(pitch,36,4000);
    if (!['air','pad','chime','clip','water'].includes(type)||(type==='clip'?
      typeof source!=='string'||!grants.has(source):source!==undefined)) throw new Error('Invalid sound or missing audio grant');
    if ((work+=length)>10800) throw new Error('Audio mix budget');
    const clip=type==='clip'?pcm(grants.get(source)):null;
    const left=Math.sqrt((1-pan)/2),right=Math.sqrt((1+pan)/2);
    let noise=0;
    for (let i=0;i<length*frame;i++) {
      const t=i/hz,p=2*Math.PI*pitch*t;
      const amp=gain*Math.min(1,i/Math.max(1,fadeIn*frame),(length*frame-1-i)/Math.max(1,fadeOut*frame));
      let sample=0;
      if(type==='water'){
        noise=.89*noise+.11*(2*random(i+at*frame+417)-1);
        sample=noise*(.8+.14*Math.sin(4*t))+.063*Math.sin(2411*t+Math.sin(t*12)*108)*Math.max(0,Math.sin(t*8))**16;
      }
      if(type==='air') {
        noise=.985*noise+.015*(2*random(i+at*frame)-1);
        sample=4*noise*(.64+.22*Math.sin(t*1.23)+.13*Math.sin(t*3.17));
      }
      if(type==='pad') sample=(.56*Math.sin(p)+.27*Math.sin(1.502*p)+.17*Math.sin(2.003*p))*(.76+.21*Math.cos(2*t));
      if(type==='chime') sample=Math.exp(-1.84*t)*(.67*Math.sin(p)+.23*Math.sin(2.014*p)+.1*Math.sin(3.01*p));
      const j=2*(at*frame+i);
      mix[j]+=amp*left*(clip?clip(i,0):sample);
      mix[j+1]+=amp*right*(clip?clip(i,1):sample);
    }
  }
  const bytes=Buffer.alloc(mix.length*2);
  for(let j=0;j<mix.length;j++) bytes.writeInt16LE(Math.round(30000*Math.tanh(mix[j])),2*j);
  return bytes;
}
export async function master([movie,file,dest,...args]) {
  if(!movie?.endsWith('.mp4')||!file||!dest?.endsWith('.mp4')||args.length>12) throw new Error('score input.mp4 score.json output.mp4 [--wav ALIAS FILE]');
  const grants=new Map();
  while(args.length) {
    const [flag,key,source]=args.splice(0,3);
    if(flag!=='--wav'||!source||!key||!/^[a-z][a-z0-9_-]{0,30}$/.test(key)||grants.has(key)) throw new Error('Invalid local audio grant');
    grants.set(key,await readBounded(source,44+60*hz*4));
  }
  const score=parseJSON(await readBounded(file,32768));
  const buffer=mixScore(score,grants);
  const input=['-v','error','-protocol_whitelist','file','-f','mov'];
  const meta=JSON.parse(execFileSync(process.env.TARANOXA_FFPROBE||'ffprobe',[...input,'-select_streams','v:0','-show_entries','stream=nb_frames,avg_frame_rate','-of','json',resolve(movie)],{windowsHide:true,timeout:15000}));
  if (+meta.streams[0]?.nb_frames!==score.frames||meta.streams[0]?.avg_frame_rate!=='30/1') throw new Error('Expected matching 30 fps film');
  execFileSync(process.env.TARANOXA_FFMPEG||'ffmpeg',[...input,'-n','-i',resolve(movie),'-f','s16le','-ar',String(hz),'-ac','2','-i','pipe:0',
    '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',resolve(dest)],
    {input:buffer,timeout:90000,windowsHide:true});
}
if (process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) await master(process.argv.slice(2));
