// The same restricted, versioned contract drives the prompt, input check and Director conversion.
import {pitch} from './essay.mjs';
import {identify} from './documentary.mjs';
import {person} from '../src/graph/person.js';
import {profile} from './artistry.mjs';
import * as Director from './directed.mjs';
import {fields} from '../src/scene/spec.js';
import {parseJSON} from '../src/scene/files.js';
import {createProject,compileProject} from '../src/scene/project.js';
import {illustrate} from './illustrate.mjs';

export const visual=['earth','moon','sun','stars','planet','orbit','mountains','forest','sea','city','waves','network','growth','cycle','clock','diamond','spiral'];
export const palettes={
  midnight:['#081127','#183661','#74d7d7','#f6bc65','#f6f5e9'],
  sunset:['#29162e','#974145','#ffbb78','#ffd899','#fff4da'],
  jade:['#092d32','#155955','#9ad2a8','#f9cb73','#fff8dc'],
  ink:['#19181d','#51483c','#d6b890','#efdaa0','#fff7e7']
};
export const fullHD={'16:9':[1920,1080],'1:1':[1080,1080],'9:16':[1080,1920]};
export function filmSize(ratio,definition='hd'){
  if(!Object.hasOwn(formats,ratio)||!['hd','fullhd'].includes(definition))throw Error('Ukuran film tidak didukung.');
  return (definition==='fullhd'?fullHD:formats)[ratio];
}
export const formats={'16:9':[1280,720],'1:1':[720,720],'9:16':[720,1280]};
const member=(s,set)=>typeof s==='string'&&Object.hasOwn(set,s);
export function brief(input){
  fields(input,['concept','seconds','style','ratio','provider','mode','cast','grove','artistry','person'],'film');
  const {concept,seconds,style,ratio,provider}=input;
  if(typeof concept!=='string'||!concept.trim()||concept.length>1500)throw Error('Ceritakan ide film Anda dalam 1–1500 karakter.');
  const directed=input.mode==='director'&&provider!=='Script';
  if((input.mode!==undefined&&!['director','classic'].includes(input.mode))||
    (directed?(!Number.isInteger(seconds)||seconds<1||seconds>300):![30,60,180,300].includes(seconds))||!member(style,palettes)||!member(ratio,formats)||
    !['ChatGPT','Claude','Gemini','Local','Script','Stage','Documentary','Essay'].includes(provider))throw Error('Periksa pengaturan film.');
  const film={seconds,style,ratio,provider};
  if(directed)film.mode='director';
  if(directed&&input.artistry!==undefined)film.artistry=profile(input.artistry);
  if(provider==='Essay'&&(!directed||seconds<12||seconds>60))throw Error('Dokumenter AI perlu 12–60 detik.');
  if(provider==='Documentary'){
    if(!directed)throw Error('Pilih mode dokumenter.');
    identify(concept,seconds);
    if(input.person)film.person=person(input.person);
  }
  if(provider==='Stage'){
    if(!directed||!['fox','hare','bear','human'].includes(input.cast)||!['pine','canopy','reed'].includes(input.grove))throw Error('Pilih tokoh dan lokasi.');
    if(input.cast==='human')film.person=person(input.person);
    film.cast=input.cast;film.grove=input.grove;
  }
  return {concept:concept.trim(),film,shots:[]};
}
export function scope(book,selection){
  const total=book.film.seconds/10,n=book.shots.length;
  const next=Array.from({length:total},(_,i)=>i);
  if(selection!==undefined&&!Array.isArray(selection))throw Error('Pilih bagian yang akan diubah.');
  if(n<total){
    if(selection?.length)throw Error('Selesaikan film sebelum melakukan revisi.');
    return next.slice(n);
  }
  if(selection===undefined||Array.isArray(selection)&&!selection.length)return next;
  if(!Array.isArray(selection)||selection.length>total||
    selection.some((i,n)=>!Number.isInteger(i)||i<0||i>=total||n>0&&i<=selection[n-1]))throw Error('Pilih bagian yang akan diubah.');
  return selection;
}
const text=(maxLength)=>({type:'string',minLength:1,maxLength});
export function schema(count){
  const record=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
  return record({version:{const:1},title:text(52),shots:{type:'array',minItems:count,maxItems:count,
    items:record({visual:{type:'string',enum:visual},title:text(36),caption:text(108)})}});
}
export function prompt(book,selection,instructions='',batch=false){
  if(book.film.provider==='Essay')return pitch(book,selection,instructions);
  if(book.film.mode==='director')return Director.instructions(book,selection,instructions,batch);
  if(typeof instructions!=='string'||instructions.length>800)throw Error('Gunakan maksimal 800 karakter untuk perubahan.');
  const {seconds,style,ratio}=book.film;
  let positions=scope(book,selection);
  const revising=book.shots.length===seconds/10;
  if(batch&&!revising)positions=positions.slice(0,6);
  // Inspector annotations are private. Only include the production text in external prompts.
  const history=book.shots.map(({caption,notes,visual,originalText},i)=>[i+1,...(originalText??[caption,notes]),visual]);
  const s=schema(positions.length),shot=s.properties.shots.items.properties;
  return [
    'You are the writer and visual director of a short illustrated film. Reply with exactly one JSON object, no markdown.',
    'Film brief: '+(book.originalConcept??book.concept),
    'Duration '+seconds+' seconds, '+ratio+', '+style+' palette. Each shot is 10 seconds. Output exactly '+positions.length+' shots, in order, covering positions '+positions.map(i=>i+1).join(', ')+' of '+seconds/10+'.',
    history.length?'Existing film [number,title,caption,visual]: '+JSON.stringify(history):'',
    revising?'Rewrite only those positions. Preserve the surrounding story. Requested change: '+instructions:'',
    'Use this format: {"version":1,"title":"Film title","shots":[{"visual":"earth","title":"Short headline","caption":"One specific sentence."}]}',
    'Choose each visual from this exact list: '+shot.visual.enum.join(', ')+'. Use symbolic illustrations for ideas without an exact match. Do not describe unsupported footage.',
    'Title limit '+s.properties.title.maxLength+' characters. Each shot title up to '+shot.title.maxLength+' characters. Each caption up to '+shot.caption.maxLength+' characters. No extra keys, braces in text, URLs or code.',
    'Write in the language of the brief. Give each shot a distinct message and a relevant visual. Connect the opening to the ending. Avoid repetition.'
  ].filter(Boolean).join('\n');
}
function plain(value,max,key){
  if(typeof value!=='string'||!value.trim()||value.trim().length>max||/[{}\x00-\x1f]/.test(value.trim()))throw Error(key+' perlu teks 1–'+max+' karakter.');
  return value.trim();
}
export function decode(body){
  let data;
  try{
    if(typeof body!=='string'||Buffer.byteLength(body)>48000)throw Error();
    const start=body.indexOf('{'),end=body.lastIndexOf('}');
    if(start<0||end<start||/[\[\]}]/.test(body.slice(0,start)+body.slice(end+1)))throw Error();
    data=parseJSON(Buffer.from(body.slice(start,end+1)));
    if(data?.version==='2')data.version=2;
  }catch{throw Error('Salin seluruh jawaban AI, tanpa pengantar, lalu tempel kembali.')}
  return data;
}
export function answer(body,book,selection){
  const data=decode(body);
  const positions=scope(book,selection),count=positions.length;
  if(!data||data.version!==1||!Array.isArray(data.shots))throw Error('Gunakan jawaban dari instruksi film ini. Jawaban satu adegan tidak cukup.');
  const partial=book.shots.length<book.film.seconds/10&&count>6&&data.shots.length===6;
  if(!partial&&data.shots.length!==count)throw Error('Diperlukan '+count+' bagian'+(book.shots.length<book.film.seconds/10&&count>6?' atau enam bagian untuk satu menit':'')+'. AI mengirim '+data.shots.length+'.');
  const s=schema(data.shots.length),keys=s.properties.shots.items.properties;
  fields(data,s.required,'film');
  const title=plain(data.title,s.properties.title.maxLength,'Judul film');
  const items=data.shots.map((part,i)=>{
    const label='Bagian '+(positions[i]+1);
    fields(part,Object.keys(keys),label);
    if(!keys.visual.enum.includes(part.visual))throw Error(label+' memerlukan ilustrasi dari daftar di instruksi.');
    return {caption:plain(part.title,keys.title.maxLength,label+' • judul'),notes:plain(part.caption,keys.caption.maxLength,label+' • teks'),visual:part.visual};
  });
  return {title,items,positions:positions.slice(0,items.length)};
}
// A literal script stays literal. This mode performs no language-model inference.
export function fromScript(book,selection,script){
  const n=scope(book,selection).length;
  if(typeof script!=='string'||script.length>3200)throw Error('Naskah terlalu panjang.');
  const tokens=script.trim().split(/\s+/);
  if(tokens.length<n)throw Error('Tulis minimal '+n+' kata untuk '+n+' bagian film.');
  const motifs=['waves','diamond','spiral','network','growth','cycle'];
  const shots=Array.from({length:n},(_,i)=>{
    const words=tokens.slice(Math.floor(i*tokens.length/n),Math.floor((i+1)*tokens.length/n));
    const caption=words.join(' ');
    if(caption.length>108)throw Error('Persingkat naskah atau pilih durasi lebih panjang.');
    return {title:'№ '+String(i+1).padStart(2,'0'),caption,visual:motifs[i%motifs.length]};
  });
  return JSON.stringify({version:1,title:book.concept.slice(0,48).replace(/\s+/g,' '),shots});
}
export function production(book,items,positions,id){
  const beats=items.map((shot,i)=>({seconds:10,reset:true,subjects:[
    {id:'illustration',kind:'raw',space:'2d',nodes:illustrate(shot,positions[i],book.film,palettes[book.film.style])}
  ]}));
  return {id,story:{shared:{background:palettes[book.film.style][0]},beats}};
}
export async function reels(lib,refs,book){
  if(!Director.complete(book)||refs.length!==book.shots.length||refs.length>160)throw Error('Selesaikan seluruh film terlebih dahulu.');
  const plans=[];
  let first=0;
  while(first<refs.length){
    let end=first,seconds=0,max=book.film.provider==='Essay'?12:60;
    while(end<refs.length&&end-first<32){
      const {scene}=lib.get(refs[end]);
      const length=Director.duration(book.shots[end]);
      if(scene.params.seconds!==length)throw Error('Durasi shot tidak sesuai dengan storyboard.');
      // Small WebGL segments bound work under the existing per-job timeout.
      if(scene.graph?.layers.some(l=>l.space==='3d'))max=12;
      if(seconds+length>max)break;
      seconds+=length;end++;
    }
    if(first===end)throw Error('Periksa durasi shot.');
    const spec=createProject(lib,refs.slice(first,end));
    if(book.film.provider==='Essay')spec.shots.forEach((shot,i)=>{
      if(i&&book.shots[first+i].direction?.enter==='dissolve')shot.dissolve=9;
    });
    await compileProject(lib,spec);
    plans.push(spec);first=end;
  }
  return plans;
}
