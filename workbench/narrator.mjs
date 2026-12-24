// The host grants both files. Projects and HTTP clients can never name them.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {join,isAbsolute} from 'node:path';
import {existsSync} from 'node:fs';
import {writeFile} from 'node:fs/promises';
const run=promisify(execFile);
export function hasNarrator(){
  const {TARANOXA_PIPER:exe,TARANOXA_VOICE:model}=process.env;
  return [exe,model].every(s=>typeof s==='string'&&isAbsolute(s)&&existsSync(s))&&existsSync(model+'.json');
}
export function narrationPlan(book,remote=false){
  if((!remote&&!hasNarrator())||!['Documentary','Essay'].includes(book.film.provider)||book.film.seconds>60||book.shots.length>32)
    throw Error('Suara lokal tidak tersedia. Pilih WAV atau matikan narasi lokal.');
  return book.shots.map(({notes,seconds})=>{
    if(!Number.isInteger(seconds)||seconds<1||seconds>10||typeof notes!=='string'||notes.length>100||
      /[\x00-\x1F\[\]<>]/.test(notes))throw Error('Teks narasi tidak valid.');
    return {line:notes.trim(),seconds};
  });
}
export async function narrate(work,plan,signal,ranges){
  const options={cwd:work,signal,windowsHide:true,timeout:90000,maxBuffer:2097152};
  const lines=plan.filter(s=>s.line);
  if(!lines.length)throw Error('Tidak ada teks narasi.');
  try{
    const track=Buffer.alloc(plan.reduce((n,s)=>n+s.seconds,0)*96000);
    let at=0,j=0;
    for(const shot of plan){
      if(shot.line){
        // Some Piper CLIs in directory mode repeat the entire input on every line.
        const range=ranges?.[j],file='take-'+j+'.wav',input=join(work,'take-'+j+'.txt'),limit=shot.seconds-.19;
        j++;
        if(range){
          await run(process.env.TARANOXA_FFMPEG||'ffmpeg',['-v','error','-nostdin','-n','-protocol_whitelist','file','-f','mp3','-i','speech.mp3',
            '-ss',String(range.from),'-t',String(range.to-range.from),'-ac','1','-ar','48000',file],options);
        }else{
        await writeFile(input,shot.line,{flag:'wx'});
        await run(process.env.TARANOXA_PIPER,['-m',process.env.TARANOXA_VOICE,'-i',input,'-f',join(work,file),
          '--length-scale','1.045','--noise-scale','.42','--noise-w-scale','.29'],options);
        }
        const {stdout}=await run(process.env.TARANOXA_FFPROBE||'ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',file],options);
        if(!(Number(stdout)>.03)||range&&Number(stdout)<range.to-range.from-.13)throw Error('Missing voice');
        const pace=Math.max(1,Number(stdout)/limit);
        if(!Number.isFinite(pace)||pace>1.6)throw Error('Phrase too long');
        const pcm=await run(process.env.TARANOXA_FFMPEG||'ffmpeg',['-v','error','-i',file,'-af',
          'highpass=f=85,atempo='+pace+',acompressor=threshold=.13:ratio=2:attack=8:release=74:makeup=1.6,alimiter=limit=.91:level=false',
          '-ar','48000','-ac','1','-f','s16le','pipe:1'],{...options,encoding:'buffer'});
        if(pcm.stdout.length>(shot.seconds-.08)*96000)throw Error('Narration exceeds slot');
        pcm.stdout.copy(track,at+7680);
      }
      at+=shot.seconds*96000;
    }
    return {bytes:track,channels:1};
  }catch(e){
    signal.throwIfAborted();
    if(ranges)throw Error('Narasi ElevenLabs tidak sesuai durasi shot. Kredit mungkin terpakai. Periksa naskah sebelum mengirim ulang.');
    throw Error('Narasi lokal gagal. Periksa Piper dan model suara, atau nonaktifkan narasi lalu render ulang.');
  }
}

