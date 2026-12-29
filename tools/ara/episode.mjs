// Script -> voice take -> Ara storyboard -> the same graph renderer as the studio.
// No shot lists, animation keys or episode-specific timings in this entry point.
import {autoScore} from './auto.mjs';
import {readFile, mkdir, writeFile, rename, stat} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {withCanvas,installGraph,installRealm} from '../canvas-render.mjs';
import {bundleCanvas} from '../scene-bundle.mjs';
import {soundtrack, toPCM} from '../../workbench/soundtrack.mjs';
import {assign, plainAra, sameAraScript, script as readLines} from '../../workbench/dialogue.mjs';
import {assemble} from '../../workbench/dub.mjs';
import {estimate} from '../../workbench/speech.mjs';
import {voiceStudio} from '../../workbench/voice.mjs';
import {storyboard} from '../../workbench/narration.mjs';
import {workshop} from '../../src/realm/workshop.js';
import {needsOf,nameOf} from '../../src/realm/spec.js';
import {araOf} from '../../src/realm/roster.js';
import {validateScene} from '../../src/scene/spec.js';

const rate=48000;
const seconds=60;
const ffmpeg=process.env.TARANOXA_FFMPEG || 'ffmpeg';

// Spend spare time on pauses around questions and changes of speaker. Never
// change the playback speed or insert samples inside a recorded word.
export function pace(take,wav,tail=0,pauses=[]) {
  if (!take.turns || wav.toString('ascii',0,4)!=='RIFF' || wav.readUInt32LE(24)!==rate || wav.readUInt16LE(22)!==1 || wav.readUInt16LE(34)!==16) throw Error('Expected a 48 kHz Ara dialogue take');
  const data=wav.subarray(44), length=data.length/2;
  const slack=seconds*rate-length;
  if (slack<0) throw Error('Dialogue exceeds one minute');
  const out=Buffer.alloc(seconds*rate*2);
  const weights=take.turns.map(({start},i)=> !i ? .47 : /[?!]$/.test(take.words[start-1].text)?1.3:1);
  for (const [i,k] of pauses.entries()) {
    if(k===undefined || k===null) continue;
    if(!Number.isFinite(k)||k<=0||i>=weights.length)throw Error('Invalid pause weight');
    weights[i]=k;
  }
  const total=weights.reduce((a,b)=>a+b,0);
  const unit=Math.min(.32*rate,slack/(total+3.5),Math.max(0,slack-tail*rate)/total);
  const words=[];
  let skip=0;
  const boundary=i=>i===0?0:i===take.words.length?length:Math.round(rate*(take.words[i-1].to+take.words[i].from)*.5);
  for (const [i,{start,count}] of take.turns.entries()) {
    skip+=Math.floor(weights[i]*unit);
    const begin=boundary(start),end=boundary(start+count);
    data.copy(out,2*(begin+skip),2*begin,2*end);
    for(const word of take.words.slice(start,start+count)) words.push({text:plainAra(word.text),from:word.from+skip/rate,to:word.to+skip/rate});
  }
  const duration=Math.min(seconds, Math.ceil((length+skip+Math.min(Math.max(.93,tail)*rate,slack-skip))/rate));
  return {audio:out.subarray(0,duration*rate*2),speech:{words,turns:take.turns,seconds:duration,script:take.script}};
}

function subtitles({words,turns}) {
  const stamp=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23).replace('.',',');
  return turns.map(({start,count},i)=>[i+1,stamp(words[start].from)+' --> '+stamp(words[start+count-1].to),words.slice(start,start+count).map(w=>w.text).join(' ')].join('\n')).join('\n\n')+'\n';
}

// Sample the real dialogue at the stage clock. A short window smooths the
// peaks without moving them across a syllable boundary. No voice data is
// sent to the renderer, only one normalised number per frame.
export function scoreVoices(scenes,audio) {
  const step=rate/30;
  for(const {scene,made,inset,frames} of scenes) {
    const layer=scene.graph.layers[0];
    if (!layer.words?.length || !layer.cast?.length) continue;
    const levels=[];
    for(let f=0;f<frames;f++) {
      const at=(made.speech+f)*step,lo=Math.max(0,at-step),hi=Math.min(audio.length/2,at+step);
      let energy=0;
      for(let i=lo;i<hi;i+=4) energy+=(audio.readInt16LE(2*i)/32768)**2;
      levels.push(Math.min(1,Math.round(1000*Math.sqrt(4*energy/Math.max(1,hi-lo))/.13)/1000));
    }
    for(const i of new Set(layer.words.map(w=>w[0]))) {
      if(araOf(layer.cast[i]?.who))layer.cast[i].loudness={offset:inset,samples:levels};
    }
  }
}

export async function episode({script,take,wav,directory,mode='film',direct,tail=0,mix,graphics,pauses,fps=24,ambienceGain=.115}) {
  if(![24,30].includes(fps)) throw Error('Expected 24 or 30 fps');
  if (!sameAraScript(take.script,script)) throw Error('Script changed. Select a fresh output folder before creating another voice take.');
  const {audio,speech}=pace(take,wav,tail,pauses), text=speech.words.map(w=>w.text).join(' ');
  const board=storyboard(text,{style:'ara',ratio:'9:16',speech:{...speech,script}});
  if(direct) direct(board,speech);
  scoreVoices(board.scenes,audio);
  const plan=board.scenes.map(({caption,frames,inset,made,scene})=>({
    caption,frames,inset,at:made.speech,speaker:made.speaker,frame:made.araPlan?.frame ?? made.shot,
    cue:made.araPlan?.cue,hour:scene.graph.layers[0].place?.hour,
    event:(made.said?.[made.araPlan?.cue?.deviceWord]??0)/30,
    cast:scene.graph.layers[0].cast.map(a=>({who:a.who,grips:a.grips,ride:a.ride,mood:a.mood,look:a.look,beats:a.beats})),camera:scene.graph.layers[0].camera}));
  await writeFile(join(directory,'shots.json'),JSON.stringify(plan,null,2));
  await writeFile(join(directory,'episode.srt'),subtitles(speech));
  if (mode==='plan') return;
  if (mode==='film' || mode==='mix') {
    const clips=board.scenes.map(({caption,made,frames,inset})=>({start:made.speech,length:frames,inset,made,text:caption}));
    const bed=await soundtrack(clips,{hz:rate,music:false,voices:false,ambience:true});
    for (let i=0;i<bed.left.length;i++) {
      const voice=i*2<audio.length ? audio.readInt16LE(i*2)/32768 : 0;
      bed.left[i]=voice+ambienceGain*bed.left[i]; bed.right[i]=voice+ambienceGain*bed.right[i];
    }
    if(mix) mix(bed,speech,rate,plan);
    await writeFile(join(directory,'track.pcm'),toPCM(bed));
    if(mode==='mix') return;
  }
  const preview=mode==='preview', width=preview?360:720, height=width*16/9;
  const installed=new Set(), loaded=new Set(), bank=workshop(tmpdir());
  await withCanvas(await bundleCanvas(false,true),async page=>{
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200));});
    await page.evaluate(([w,h])=>{const canvas=document.querySelector('canvas');canvas.width=w;canvas.height=h;},[width,height]);
    if(graphics) await page.evaluate(graphics,{speech,plan});
    const render=async (visual,frame)=>{
      const data=await page.evaluate(([visual,frame])=>{
        const canvas=document.querySelector('canvas');
        canvas.getContext('2d').reset();
        window.Taranoxa.drawFrame(canvas,window.sceneGraphs.get(visual),frame);
        window.araGraphics?.(canvas,visual,frame);
        return canvas.toDataURL('image/jpeg',.96).split(',')[1];
      },[visual,frame]);
      if (errors.length) throw Error(errors.join('\n'));
      return Buffer.from(data,'base64');
    };
    const pending=join(directory,'episode-'+process.pid+'.tmp.mp4');
    const encoder=preview?null:spawn(ffmpeg,['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
      '-f','s16le','-ar',String(rate),'-ac','2','-i',join(directory,'track.pcm'),'-af','highpass=f=65,acompressor=threshold=0.19:ratio=1.55:attack=7:release=90:makeup=1.18,alimiter=limit=0.9:level=0:latency=1',
      '-c:v','libx264','-threads','3','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',pending],
      {windowsHide:true,stdio:['pipe','ignore','inherit']});
    const done=encoder&&once(encoder,'close');
    try {
      for(const [i,{scene,made,frames,inset}] of board.scenes.entries()) {
        const layer=scene.graph.layers[0];
        layer.finish={level:preview?'low':'medium',aa:'fine'};
        validateScene(scene);
        for (const need of needsOf(scene)) {
          const id=nameOf(need);
          if (installed.has(id)) continue;
          await installRealm(page,id,await bank.get(need)); installed.add(id);
        }
        await installGraph(page,scene,i,new Map(),loaded);
        const begin=Date.now();
        const start=Math.round(made.speech*fps/30);
        const end=Math.round((plan[i+1]?.at??speech.seconds*30)*fps/30);
        if (preview) {
          const where=layer.camera.find(c=>c.hand);
          const next=where&&layer.camera[layer.camera.indexOf(where)+1];
          const f=where ? Math.round((Math.max(where.t*30,inset)+(next?.t*30||inset+frames))/2) : inset+Math.floor(frames*.5);
          await writeFile(join(directory,'pre'+i+'.jpg'),await render(i,f));
        } else {
          for (let j=start;j<end;j++) {
            const f=inset+Math.min(frames-1,Math.max(0,Math.round(j*30/fps-made.speech)));
            const data=await render(i,f);
            if (j===Math.floor((start+end)/2)) await writeFile(join(directory,'shot'+i+'.jpg'),data);
            if (!encoder.stdin.write(data)) await once(encoder.stdin,'drain');
          }
        }
        console.log(i,plan[i].frame,end-start,((Date.now()-begin)/1000).toFixed(2));
      }
    } finally { encoder?.stdin.end(); }
    if(done && (await done)[0]!==0) throw Error('FFmpeg failed');
    if(done) await rename(pending,join(directory,'episode.mp4'));
  },{width:720,height:1280});
}

// Plan only from text. The CLI, tests and other local callers share the
// studio's quote and single-use approval mechanism.
export async function recordEpisode(studio, script, approved) {
  await studio.connect();
  const {voices}=await studio.voices();
  const clean=plainAra(script), rows=readLines(clean,s=>[s]);
  const solo=!rows.some(l=>l.speaker);
  const speaker=solo ? assign([{key:'narator',speaker:null,base:'narator'}],voices)[0] : null;
  const source=solo ? rows.map(l=>l.text).join('\n') : clean;
  const quote=studio.quote({style:'ara',script:source,voiceId:speaker?.voiceId,settings:{stability:.36}});
  const roles=quote.roles ?? [speaker];
  if (approved===undefined) return {...quote,roles,requests:quote.requests ?? 1};
  if (!/^\d+$/.test(String(approved)) || Number(approved)<quote.cost) throw Error('Quote exceeds the approved credit estimate.');
  const recording=await studio.speak(quote.ticket,true);
  if (!solo) return {...recording,script};
  // A single-speaker response is MP3. Give it the same timed PCM representation
  // as a dialogue and keep the author's line breaks for staging.
  let start=0;
  const turns=rows.map(({text})=>{
    const count=estimate(text).words.length;
    const turn={voiceId:speaker.voiceId,speaker:null,start,count};
    start+=count;
    return turn;
  }).filter(t=>t.count);
  return {...recording,...await assemble({turns},[recording]),script,roles};
}

// Standalone entry point. Running without an amount shows the current quote.
// A saved take is reusable for the same script, even with the network offline.
async function main(args) {
  const ojol=args.at(-1)==='--ojol';
  if(ojol)args=args.slice(0,-1);
  const [input,out,mode='film',approved] = args;
  if (!input || !out || !['plan','preview','film','mix'].includes(mode)) {
    throw Error('node tools/ara/episode.mjs script.txt output [plan|preview|film|mix] [approved-credits] [--ojol]');
  }
  const directory=resolve(out);
  const script=(await readFile(resolve(input),'utf8')).replaceAll('\r','').trim();
  const metadata=join(directory,'take.json'), audio=join(directory,'suara.wav');
  await mkdir(directory,{recursive:true});
  const has=async file=>stat(file).then(()=>true,e=>{if (e.code==='ENOENT') return false; throw e;});
  if (!(await has(metadata))) {
    if (await has(audio)) throw Error('Existing audio without a matching take. Use a new folder.');
    const studio=voiceStudio({key:process.env.ELEVENLABS_API_KEY});
    const answer=await recordEpisode(studio,script,approved);
    if (approved===undefined) {
      console.log(answer.roles.map(r=>(r.speaker ?? 'Narator')+' · '+r.name));
      console.log(answer.requests,'requests, estimated credits',answer.cost);
      return;
    }
    const {bytes,...take}=answer;
    await writeFile(audio,bytes,{flag:'wx'});
    await writeFile(metadata,JSON.stringify({...take,seconds:(bytes.length-44)/(rate*2)}),{flag:'wx'});
  }
  const take=JSON.parse(await readFile(metadata,'utf8')), wav=await readFile(audio);
  const score=autoScore(take);
  await episode({script,take,wav,directory,mode,...score});
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
}
