import {finishFilm} from './film-render.mjs';
import {renderProject} from '../tools/project-render.mjs';
import {mixScore} from '../tools/art-score.mjs';
import {randomUUID} from 'node:crypto';
import {availableParallelism,freemem} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {unlink} from 'node:fs/promises';
import {publicError} from '../src/graph/session.js';

function transcode(src,dst,frames,{height,fps,sound,volume,quality,surface},signal,track){
  const args=['-nostdin','-v','error','-n','-i',src];
  if(sound!=='silent')args.push('-f','s16le','-ar','48000','-ac','2','-i','pipe:0','-c:a','aac');
  if(surface||height===720&&fps===30)args.push('-c:v','copy');
  else args.push('-vf','scale=-2:'+height+',fps='+fps,'-c:v','libx264','-preset','veryfast','-crf',String({Draft:26,Balanced:20,Film:15}[quality]),'-pix_fmt','yuv420p');
  args.push('-movflags','+faststart',dst);
  const pcm=sound==='silent'?null:sound==='film'?track:mixScore({version:1,frames,events:[{type:sound,at:0,length:frames,gain:volume/300,pitch:196,fadeIn:5,fadeOut:12}]});
  return new Promise((resolve,reject)=>{
    const child=execFile(process.env.TARANOXA_FFMPEG||'ffmpeg',args,{windowsHide:true,signal,timeout:120000},
      error=>error?reject(Error('Output conversion failed. Check FFmpeg with libx264 and AAC.')):resolve());
    child.stdin.on('error',()=>{});
    child.stdin.end(pcm);
  });
}

// Full-size films use a few cores at once, but leave room for the rest of the computer.
const crew=()=>Math.max(1,Math.min(3,Math.floor(availableParallelism()/2.6),Math.floor(freemem()/1.1e9)));

export function queue(register,atelier){
  const jobs=new Map();
  let current;
  function pump(){
    if(current)return;
    const next=[...jobs.values()].find(j=>j.state==='queued');
    if(!next)return;
    current=next;
    next.promise=run(next).finally(()=>{current=null;pump()});
  }
  async function run(j){
    const {signal}=j.control,timer=setTimeout(()=>j.control.abort(),600000);
    const {dir,output,data,frames}=j;
    const dst=join(output,j.file),convert=data.height!==720||data.fps!==30||data.sound!=='silent';
    const src=convert?join(output,'.source-'+j.id+'.mp4'):dst;
    try{
      j.state='rendering';
      if(j.format){
        const stats=await finishFilm(j,dst,()=>timer.refresh());
        signal.throwIfAborted();
        j.artifact=await register(dst);
        j.check={...stats,seconds:Math.round((Date.now()-j.started)/100)/10};
        j.state='done';
        return;
      }
      const {report}=await renderProject(dir,j.timeline,src,{signal,crf:{Draft:26,Balanced:18,Film:15}[data.quality],cacheMiB:768,
        surface:data.surface,lanes:data.surface?crew():1,atelier,onProgress:({hit,preparing})=>{timer.refresh();if(preparing)return;j.framesDone++;if(hit)j.cached++}});
      signal.throwIfAborted();
      if(convert){
        j.state='encoding';
        await transcode(src,dst,frames,data,signal,data.sound==='film'?await j.score():undefined);
        signal.throwIfAborted();
      }
      j.artifact=await register(dst);
      j.check={lowContrast:report.quality.lowContrast.length,drawn:report.cache.drawn,
        seconds:Math.round((Date.now()-j.started)/100)/10,drawMs:Math.round(report.timing.drawMs)};
      j.state='done';
    }catch(e){
      j.state=signal.aborted?'cancelled':'failed';
      j.error=signal.aborted?'':publicError(e);
      if(convert||j.format)await unlink(dst).catch(()=>{});
    }finally{
      clearTimeout(timer);delete j.voice;
      if(convert&&!j.format)for(const f of [src,src+'.json'])await unlink(f).catch(()=>{});
    }
  }
  function cancel(j){
    if(j.state==='queued'){j.state='cancelled';delete j.voice}
    if(['encoding','rendering'].includes(j.state)){j.state='cancelling';j.control.abort()}
  }
  return {
    submit(pid,dir,output,timeline,frames,data,format,revision,score,voice){
      if(![360,540,720].includes(data.height)||![15,24,30].includes(data.fps)||
          !['silent','air','pad','chime',...(typeof score==='function'?['film']:[])].includes(data.sound)||!Number.isInteger(data.volume)||data.volume<0||data.volume>100||
          !['Draft','Balanced','Film'].includes(data.quality))throw Error('Check output settings');
      if([...jobs.values()].filter(j=>['queued','rendering','encoding'].includes(j.state)).length>=4)throw Error('Queue full. Wait for a render.');
      if(jobs.size>=64)throw Error('Session limit reached. Restart Workbench.');
      const id=randomUUID();
      jobs.set(id,{id,pid,dir,output,timeline,frames,data,format,revision,score,voice,control:new AbortController(),started:Date.now(),
        file:'film-'+id.slice(0,12)+'.mp4',state:'queued',framesDone:0,cached:0});
      pump();
      return {id};
    },
    list(pid){return [...jobs.values()].filter(j=>j.pid===pid).reverse().map(({dir,output,control,promise,timeline,score,voice,...j})=>j)},
    cancel(pid,id){const j=jobs.get(id);if(j?.pid!==pid)throw Error('Unknown job');cancel(j);return {}},
    async close(){for(const j of jobs.values())cancel(j);await current?.promise}
  };
}
