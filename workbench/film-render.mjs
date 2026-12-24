import {pulse} from './pulse.mjs';
import {eleven} from './eleven.mjs';
import {narrate} from './narrator.mjs';
import {renderProject} from '../tools/project-render.mjs';
import {mixScore} from '../tools/art-score.mjs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {join} from 'node:path';
import {mkdtemp,appendFile,writeFile,rm,link} from 'node:fs/promises';
const run=promisify(execFile);

// Render sequentially under the native project limits. Only publish a verified, complete output.
export async function finishFilm(j,dst,renew){
  const {signal}=j.control,[w,h]=j.format;
  const work=await mkdtemp(join(j.output,'.film-'));
  const opts={windowsHide:true,cwd:work,signal,timeout:180000};
  let note=0,clock=0,voiceAt=0;
  const sound=j.data.sound==='pad',list=[],check={width:w,height:h,lowContrast:0,drawn:0,drawMs:0};
  try{
    if(j.voice?.lines){
      const lines=j.voice.lines;
      const ranges=j.voice.cloud?await eleven(work,lines,j.voice.cloud,signal):undefined;
      j.voice=await narrate(work,lines,signal,ranges);
      check.narrated=lines.filter(s=>s.line).length;
    }
    for(const [i,plan] of j.timeline.entries()){
      signal.throwIfAborted();
      renew();
      const file='part'+i+'.mp4';
      const {report}=await renderProject(j.dir,plan,join(work,file),{signal,surface:{width:w,height:h},crf:18,cacheMiB:768,
        narration:check.narrated&&j.data.essay?{bytes:j.voice.bytes,offset:voiceAt}:undefined,
        onProgress:({hit})=>{j.framesDone++;if(hit)j.cached++}});
      voiceAt+=plan.shots.reduce((n,s)=>n+s.out-s.in,0);
      if(report.voiceFaces)check.voiceFaces=(check.voiceFaces??0)+report.voiceFaces;
      check.lowContrast+=report.quality.lowContrast.length;
      check.drawn+=report.cache.drawn;
      check.drawMs+=Math.round(report.timing.drawMs);
      list.push("file '"+file+"'");
      if(sound){
        let frames=0;
        const events=plan.shots.flatMap(shot=>{
          const at=frames,length=shot.out-shot.in;
          frames+=length;
          const cue=j.score?.[note];
          if(cue){
            note++;
            const clips=[];
            if(j.data.essay){
              clips.push(...pulse(cue,at,length,clock+at));
            }else if(j.data.documentary){
              const p=cue.pitch;
              for(const [factor,gain,pan] of [[.5,.094,-.14],[1.499,.059,.38],[2.008,.046,-.45]])
                clips.push({type:'pad',at,length,gain,pan,pitch:p*factor,fadeIn:15,fadeOut:19});
              for(const [start,ratio] of [[0,3],[18,4],[39,6]]){
                const span=Math.min(49,length-start);
                if(span>4)clips.push({type:'chime',at:at+start,length:span,pitch:p*ratio,gain:.062,pan:start?.41:-.41,fadeIn:1,fadeOut:4});
              }
            }
            if(cue.air)clips.push({type:'air',gain:cue.air,at,length,fadeIn:10,fadeOut:14});
            if(cue.river)clips.push({type:'water',at,length,gain:.074,pan:.31,fadeIn:10,fadeOut:12});
            if(!j.data.essay&&!cue.rest)clips.push({type:'pad',gain:.084,pitch:cue.pitch,at,length,fadeIn:25,fadeOut:25});
            const knock=(t,pitch,len,gain,pan)=>{
              if(length-t>=3)clips.push({type:'chime',at:at+t,pitch,length:Math.min(len,length-t),gain,pan,fadeOut:2});
            };
            for(const [i,t] of cue.steps.entries())knock(t,i%2?93:81,5,.068,-.23);
            for(const t of cue.ticks??[])knock(t,945,4,.026,.26);
            if(!j.data.essay&&cue.hit!==undefined)knock(cue.hit,cue.pitch*3,50,.153,.18);
            return clips;
          }
          return {type:'pad',at,length,gain:.06,pitch:[196,246,294,220,164,196][note++%6],
            fadeIn:Math.min(36,Math.floor(length/3)),fadeOut:Math.min(50,Math.floor(length/3))};
        });
        clock+=frames;
        if(events.length<=96)await appendFile(join(work,'bed.raw'),mixScore({version:1,frames,events}));
        else{
          // Excess event density is split at cuts. No cue spans an edit.
          let cursor=0;
          for(const shot of plan.shots){
            const length=shot.out-shot.in;
            const span=events.filter(e=>e.at>=cursor&&e.at<cursor+length).map(e=>({...e,at:e.at-cursor}));
            await appendFile(join(work,'bed.raw'),mixScore({version:1,frames:length,events:span}));
            cursor+=length;
          }
        }
      }
    }
    signal.throwIfAborted();
    j.state='encoding';
    renew();
    await writeFile(join(work,'list.txt'),list.join('\n')+'\n');
    const args=['-nostdin','-v','error','-n','-f','concat','-safe','1','-i','list.txt'];
    if(sound)args.push('-f','s16le','-ar','48000','-ac','2','-i','bed.raw');
    if(j.voice){
      await writeFile(join(work,'voice.raw'),j.voice.bytes);
      args.push('-f','s16le','-ar','48000','-ac',String(j.voice.channels),'-i','voice.raw');
      const voice=sound?'[2:a]':'[1:a]';
      const mix=sound?'[v];[1:a][v]amix=inputs=2:duration=first:weights=0.55 1:normalize=0':'';
      args.push('-filter_complex',voice+'apad,atrim=duration='+(j.frames/30)+',volume='+(check.narrated?1:.75)+mix+'[mono]','-map','0:v','-map','[mono]');
    }
    if(sound||j.voice)args.push('-c:a','aac','-ar','44100','-b:a','192k');
    args.push('-c:v','copy');
    await run(process.env.TARANOXA_FFMPEG||'ffmpeg',[...args,'-movflags','+faststart','film.mp4'],opts);
    const {stdout}=await run(process.env.TARANOXA_FFPROBE||'ffprobe',['-v','error','-select_streams','v:0','-show_entries',
      'stream=nb_frames,avg_frame_rate,width,height,duration','-of','json','film.mp4'],opts);
    const v=JSON.parse(stdout).streams[0];
    if(v.width!==w||v.height!==h||+v.nb_frames!==j.frames||v.avg_frame_rate!=='30/1'||Math.abs(+v.duration-j.frames/30)>.034)
      throw Error('Durasi atau ukuran film tidak cocok. Coba render ulang.');
    signal.throwIfAborted();
    await link(join(work,'film.mp4'),dst);
    return check;
  }finally{
    await rm(work,{recursive:true,force:true,maxRetries:3});
  }
}
