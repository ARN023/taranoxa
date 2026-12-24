// Guided productions are a bounded envelope around Visual Director stories.
// Only the server assigns project ids and commits the assembled timeline.
import {arrange,interpret} from './artistry.mjs';
import {fields} from '../src/scene/spec.js';
import {intentGuide} from '../src/graph/intent.js';
import {recipeGuide} from '../src/graph/recipes.js';
import {registry} from '../src/graph/schema.js';
import {artGuide} from '../src/graph/direction.js';
import {characterInfo} from '../src/graph/character.js';

export const duration=shot=>shot.seconds??10;
export const elapsed=book=>book.shots.reduce((sum,shot)=>sum+duration(shot),0);
export const complete=book=>!!book.film&&elapsed(book)===book.film.seconds;
const looks={midnight:'polar',sunset:'ochre',jade:'jade',ink:'twilight'};
const limit=seconds=>32*Math.ceil(seconds/60);

function request(book,selection=[]){
  const done=complete(book);
  if(!Array.isArray(selection)||selection.length>book.shots.length||selection.some((n,i)=>
    !done||!Number.isInteger(n)||n<0||n>=book.shots.length||i&&n<=selection[i-1]))throw Error('Pilih bagian yang akan direvisi.');
  const seconds=selection.length?selection.reduce((s,i)=>s+duration(book.shots[i]),0):book.film.seconds-(done?0:elapsed(book));
  return {done,seconds,selected:selection.length>0,selection};
}

export function instructions(book,selection,change,batch){
  if(typeof change!=='string'||change.length>800)throw Error('Tulis perubahan hingga 800 karakter.');
  const {seconds,selected,done}=request(book,selection);
  const target=batch&&!done?Math.min(60,seconds):seconds;
  const guide=intentGuide;
  const history=book.shots.map(({caption,notes,originalText,seconds,cue},i)=>[i+1,seconds,...(originalText??[caption,notes]),cue]);
  return [
    'Direct a complete original animated film for TARANOXA. Return exactly one JSON object, no markdown. Do not output code, URLs, files, imports or external assets.',
    book.film.artistry?'Art direction '+JSON.stringify(book.film.artistry)+'. Plan a causal sequence. Show the setup, change and consequence. Use pauses, identity, screen direction and motivated cuts. Let the host handle scenery accents, acting nuance and sound.':'',
    'Brief: '+(book.originalConcept??book.concept),
    'Total '+book.film.seconds+' s, '+book.film.ratio+', '+looks[book.film.style]+'. Write titles and optional subtitles in the language of the brief.',
    history.length?'Existing shots [position,seconds,title,subtitle,subjects and framing]: '+JSON.stringify(history):'',
    done?'Revision: '+change:'',
    selected?'Replace ONLY these shots in order, keeping each exact length [position,seconds]: '+JSON.stringify(selection.map(i=>[i+1,duration(book.shots[i])])):
      done?'Rewrite the complete film. Timing and shot count may change.':'Start at '+elapsed(book)+' seconds. '+(target<seconds?'This is a chapter. Continue the same story in the next chapter.':'Build to a clear ending.'),
    'Deliver exactly '+target+' seconds now. Sum all beat seconds. A scene lasts 1 to 60 seconds, with up to 32 beats. A beat is one camera shot of 1 to 10 whole seconds. Vary pacing. For a long action use multiple shots in a shared scene. Max '+(limit(book.film.seconds)-(done?0:book.shots.length))+' shots remaining. Keep under 48 KB.',
    'Structure example only (8 seconds). Invent different objects and staging for this brief.',
    JSON.stringify({version:2,title:'Film title',scenes:[{shared:{seed:31,subjects:[
      {id:'grove',kind:'landscape',options:{grove:'canopy',level:0,water:false,trees:12}},
      {id:'hero',kind:'actor',at:[-1,0,0],options:{species:'hare'},act:{to:[0,0,0],arrive:4,look:[1,1.6,0],react:5}},
      {id:'light',kind:'shape',shape:'sphere',at:[1,1.6,0],tint:'accent',props:{radius:.22},actions:[{type:'float',amount:.12}]}]},
      beats:[{title:'Approach',seconds:5,camera:{shot:'track',focus:'hero'}},{title:'Discovery',seconds:3,camera:{shot:'close',focus:'hero'}}]}]}),
    'Each scene uses a Director story. shared applies across its beats. Additional beat fields: subjects (appended to shared, never duplicate ids), camera, overrides, line (optional short subtitle), reset (restart clock). No overlaps. Unique simple alphanumeric ids starting with a letter. Titles <=52 characters. Shots use center framing, critical action inside the center crop. Clock t spans this scene, u spans this beat, both start at zero. Keep cast appearance, environment seed and screen direction consistent.',
    'Shared fields: '+guide.settings.filter(k=>!['imports','seconds'].includes(k)).join(', ')+'. Use subjects for the action. Each has '+guide.common.join(', ')+'. Required id and kind. Fields by kind '+JSON.stringify(Object.fromEntries(Object.entries(guide.kinds).filter(([k])=>k!=='piece'))),
    'Space 3d uses [x,y,z], Y up. 2d overlays use space "2d" and [x,y] in 1280x720. Shape sizes go inside props. 3d shapes '+JSON.stringify(Object.fromEntries(Object.entries(registry['3d']).filter(([k])=>!['model','use','rig','group'].includes(k))))+'. 2d shapes '+JSON.stringify(registry['2d'])+'. Colors #rrggbb. Primitive grouping, recipes, series and curves are available. Prefer subjects to raw nodes.',
    'Actor options species '+characterInfo.species.join('|')+', heading radians, fur/coat/scarf hex colors. '+artGuide.act+' Landscape options grove pine|canopy|reed, trees 0..64, water boolean, level 0 for actors, relief 0..14. '+artGuide.shots+' Camera also accepts distance, sweep, push, azimuth, elevation. Art look '+artGuide.looks.join('|')+'. Subject tint '+artGuide.colors.join('|')+'.',
    'Layouts and motion '+JSON.stringify(guide.parameters)+'. Example '+JSON.stringify(guide.examples.shape)+'.',
    'For original mechanical or architectural objects use shared.recipes '+JSON.stringify(recipeGuide.recipes)+' with subject '+JSON.stringify(recipeGuide.subject)+'. '+recipeGuide.rules+' '+recipeGuide.solids,
    'For procedural 3D scenery use shared.art e.g. {"world":{"biome":"meadow","light":"golden","wind":1,"seed":41},"finish":"standard","quality":"draft"}. No landscape subject with world. Place a subject on y=0 near z=0, camera towards -Z. '+JSON.stringify(artGuide.world),
    'Optional physical subject '+JSON.stringify(intentGuide.dynamicsGuide)+'. One per shot. Keep scenes small.',
    'Material preset in shared.materials e.g. brass:{finish:"steel",color:"#bc8923"}. Supported: '+intentGuide.finishes.join(', ')+'. Use material name in shape props.',
    '2D label {id:"title",kind:"label",at:[640,100],options:{text:"First steps",size:43,width:330,lines:2,effect:"type",highlight:"steps",accent:"#ffaa33",duration:1}}. effect rise|pop|slide|type|fade|still, family sans|serif|mono, delay and duration local seconds. Optional count:[0,50] replaces #. Animated arrow kind connector options {end:[120,70],width:4,color:"#ffee55"}. Vertical safe x=469..811 y=68..600.',
    'Human presenter: {id:"host",kind:"actor",person:{hair:"curls",face:"round",skin:"#9f583d",glasses:true,expression:"smile",gesture:"present"}}. No species. Hair crop|bob|bun|curls. Face oval|round|long|anime. Colors eyes,hairColor,coat,scarf,pants,shoes. Outfit knit|jacket|shirt. Gesture point|wave|present|explain|rest. Expression neutral|smile|thoughtful|concern|surprise. Optional sculpted boolean for detailed face. Optional speak boolean (illustrative), gaze -1..1. art.finish standard|cinematic.',
    book.part?'Use the selected local '+book.part.kind+' '+JSON.stringify(book.part.name)+' at least once. Add a subject '+JSON.stringify({id:'exhibit',kind:book.part.kind==='recipe'?'assembly':'piece',from:'chosen',space:book.part.space??'3d'})+'. The host links it. No imports field. Optional values keys '+JSON.stringify(book.part.controls):'',
    'Never substitute footage. With unsupported species or objects, construct a stylized representation from shapes and assemblies. No invented shape types. Keep shot count and detail practical.'
  ].filter(Boolean).join('\n');
}

function label(x){
  if(typeof x!=='string'||!x.trim()||x.length>52||/[{}\x00-\x1f]/.test(x))throw Error('Gunakan judul singkat, maksimal 52 karakter.');
  return x.trim();
}
function checkTree(value,depth=0){
  if(depth>40)throw Error('Struktur jawaban terlalu dalam.');
  if(!value||typeof value!=='object')return;
  for(const [key,item] of Object.entries(value)){
    if(['__proto__','prototype','constructor'].includes(key))throw Error('Nama properti tidak diizinkan.');
    checkTree(item,depth+1);
  }
}

// Center the subtitle inside the delivery crop. The surrounding graphic remains an ordinary Canvas layer.
function subtitle(line,ratio){
  if(typeof line!=='string'||line.length>94||!line.trim()||/[{}\x00-\x1f]/.test(line))throw Error('Gunakan teks layar 1–94 karakter.');
  const width={'16:9':1100,'1:1':650,'9:16':360}[ratio];
  let rows,size;
  for(size=30;size>=14;size--){
    const cap=Math.floor(width/(size*.69));
    rows=[''];
    for(const word of line.trim().split(/\s+/)){
      if(rows.at(-1)&&rows.at(-1).length+1+word.length>cap)rows.push('');
      rows[rows.length-1]+=(rows.at(-1)?' ':'')+word;
    }
    if(rows.length<=3&&rows.every(r=>r.length<=cap))break;
  }
  if(size<14)throw Error('Persingkat teks layar untuk format ini.');
  const step=size*1.23,h=step*rows.length+20;
  return {id:'subtitle',kind:'raw',space:'2d',nodes:[
    {type:'rect',x:640-width/2-12,y:678-h,w:width+24,h,corner:10,color:'#0c1019',opacity:.68},
    ...rows.map((text,i)=>({type:'text',x:640,y:678-h+10+step*(i+.5),size,align:'center',text,color:'#fff7e7',weight:600}))
  ]};
}

function story(input,book,items){
  fields(input,['shared','beats','captions','budget','script'],'scene');
  const {shared={},beats,script}=input;
  fields(shared,intentGuide.settings.filter(k=>!['seconds','imports'].includes(k)),'shared');
  if(!Array.isArray(beats)||!beats.length||beats.length>32||script!==undefined&&(!Array.isArray(script)||script.length!==beats.length))
    throw Error('Setiap adegan memerlukan 1–32 shot. Periksa panjang naskah.');
  const art=shared.art===undefined?{look:looks[book.film.style],quality:'draft'}:shared.art;
  let time=0;
  const normalized=beats.map((beat,i)=>{
    fields(beat,['seconds','title','subjects','line','camera','watch','requires','reset','overrides'],'shot '+(i+1));
    const {title,seconds,line,...rest}=beat;
    if(!Number.isInteger(seconds)||seconds<1||seconds>10)throw Error('Shot '+(i+1)+' harus 1–10 detik bulat. Bagi aksi panjang menjadi beberapa shot.');
    time+=seconds;
    if(time>60)throw Error('Pisahkan adegan di atas 60 detik.');
    if(line!==undefined&&script)throw Error('Pilih script atau line.');
    const notes=script?script[i]:line;
    const subjects=[...(shared.subjects??[]),...(rest.subjects??[])];
    if(!subjects.length)throw Error('Shot '+(i+1)+' belum memiliki subjek.');
    if(notes!==undefined){
      if(input.captions===undefined)rest.subjects=[...(rest.subjects??[]),subtitle(notes,book.film.ratio)];
      else rest.line=notes;
    }
    const camera=rest.camera??shared.camera;
    const cue=subjects.slice(0,6).map(s=>[s.id,s.options?.species??s.shape??s.from??s.kind]).concat([camera?.shot??camera?.type??'auto']);
    items.push({caption:label(title??'Shot '+(items.length+1)),seconds,notes:notes??'',cue});
    return {...rest,seconds};
  });
  const assembled={...shared,art};
  const uses=subjects=>subjects?.some(s=>s.kind==='group'?uses(s.children):['assembly','piece'].includes(s.kind)&&s.from==='chosen');
  if(book.part&&(uses(assembled.subjects)||normalized.some(b=>uses(b.subjects)))){
    const {kind,digest}=book.part;
    assembled.imports=[{as:'chosen',library:'chosen',kind,digest}];
  }
  return {shared:assembled,beats:normalized,...input.captions!==undefined?{captions:input.captions}:{},...input.budget!==undefined?{budget:input.budget}:{}};
}

export function plan(data,book,selected){
  checkTree(data);
  fields(data,['version','title','scenes'],'film v2');
  const {seconds,selection,done}=request(book,selected);
  const max=limit(book.film.seconds);
  if(data.version!==2||!Array.isArray(data.scenes)||!data.scenes.length||data.scenes.length>max)throw Error('Gunakan jawaban film versi 2 dengan daftar scenes.');
  const items=[];
  const stories=data.scenes.map((s,i)=>{
    try{return story(s,book,items)}catch(e){throw Error('Adegan '+(i+1)+' · '+e.message)}
  });
  if(book.part&&!done&&!book.shots.length&&!stories.some(s=>s.shared.imports))throw Error('Gunakan komponen pilihan Anda dengan nama chosen di adegan pertama.');
  const total=items.reduce((sum,s)=>sum+s.seconds,0);
  if(total!==seconds&&!(seconds>60&&!done&&total===60))throw Error('Durasi jawaban '+total+' detik. Diperlukan '+seconds+' detik'+(seconds>60&&!done?' atau satu batch 60 detik':'')+'.');
  if(selection.length&&(selection.length!==items.length||selection.some((n,i)=>items[i].seconds!==duration(book.shots[n]))))
    throw Error('Pertahankan durasi setiap shot terpilih. Gunakan revisi seluruh film untuk mengubah urutan waktu.');
  if(items.length+(done?0:book.shots.length)+Math.ceil((seconds-total)/10)>max)throw Error('Terlalu banyak shot. Gabungkan bagian pendek.');
  return {title:label(data.title),items,stories,selection,replace:done&&!selection.length};
}

export async function build(data,book,refs,selected,run,key){
  const {title,items,stories,selection,replace}=plan(data,book,selected);
  const created=[];
  if(replace){book.shots=[];refs=[]}
  const start=refs.length;
  for(const [i,story] of stories.entries()){
    try{
      const source=key(),directed=arrange(story,book.film.artistry,book.film.ratio);
      const result=await run('direct',{id:source,story:directed.story});
      (book.sources??={})[source]=story;
      for(let n=0;n<story.beats.length;n++)Object.assign(items[created.length+n],{source,slot:n},directed.notes[n]);
      created.push(...result.timeline.shots.map(x=>x.ref));
    }catch(e){
      throw Error('Adegan '+(i+1)+' · '+e.message.replace(/Beat (\d+)/,(_,n)=>'Shot '+(+n+1)));
    }
  }
  const positions=created.map((ref,i)=>{
    const pos=selection[i]??start+i;
    book.shots[pos]=items[i];
    refs[pos]=ref;
    return pos;
  });
  for(const k of Object.keys(book.sources))if(!book.shots.some(s=>s.source===k))delete book.sources[k];
  if(Buffer.byteLength(JSON.stringify(book.sources))>1500000)throw Error('Sederhanakan film sebelum melanjutkan.');
  return {refs,positions,title:start&&!replace?undefined:title};
}

export async function revise(book,refs,selection,text,run,key){
  if(!complete(book))throw Error('Selesaikan film terlebih dahulu.');
  const scope=request(book,selection).selection;
  const patch=interpret(text),cache=new Map(),positions=[];
  for(const [i,item] of book.shots.entries()){
    if(scope.length&&!scope.includes(i))continue;
    const story=book.sources?.[item.source];
    if(!story||item.detached)throw Error('Shot ini sudah disunting langsung atau tidak memiliki arahan asli. Gunakan revisi naskah atau Studio.');
    const updates={...item.patch,...patch};
    const choice=book.film.artistry?{...book.film.artistry}:null;
    const extra=Object.fromEntries(Object.entries(updates).filter(([k])=>['pace','mood','form','warm','language'].includes(k)));
    const token=item.source+JSON.stringify(updates);
    if(!cache.has(token)){
      const revised=arrange(story,choice?{...choice,...extra}:updates.language||updates.mood?extra:null,book.film.ratio,updates);
      const {timeline}=await run('direct',{id:key(),story:revised.story});
      cache.set(token,{timeline,notes:revised.notes});
    }
    const {timeline,notes}=cache.get(token);
    refs[i]=timeline.shots[item.slot].ref;
    const {purpose,...metadata}=notes[item.slot]??{};
    Object.assign(item,metadata,{patch:updates});
    positions.push(i);
  }
  return {refs,positions};
}

// Offline stage: a literal script and explicit casting choices. No keyword classifier.
export function stageFilm(book,selection,script){
  const {cast,grove,ratio}=book.film;
  const {seconds,selected}=request(book,selection);
  if(![...characterInfo.species,'human'].includes(cast)||!['pine','canopy','reed'].includes(grove))throw Error('Pilih tokoh dan lokasi.');
  if(typeof script!=='string'||!script.trim()||script.length>1500)throw Error('Tulis teks untuk film Anda.');
  const portrait=ratio==='9:16';
  const words=script.trim().split(/\s+/);
  const sentences=script.trim().split(/(?<=[.!?])\s+|\n+/);
  const score=[];
  if(selected)score.push(...selection.map(i=>duration(book.shots[i])));
  else{
    const rhythm=book.film.artistry?.mood==='solitude'?[6,3,3,5,7,4]:[5,4,3,6,4,7];
    let left=seconds;
    while(left>0){
      const t=Math.min(left,rhythm[score.length%rhythm.length]);
      score.push(left-t===1?t+1:t);
      left-=score.at(-1);
    }
  }
  const scenes=[];
  const seed=[...book.concept].reduce((n,c)=>(n*31+c.codePointAt(0))%65536,17);
  const types=['reveal','track','medium','close','shoulder','establishing'];
  let cursor=0;
  while(cursor<score.length){
    const segment=score.slice(cursor,cursor+6);
    const shared={seed,recipes:{orrery:{version:1,parts:[
      {drum:[.5,.19,.42],at:[0,.095,0],paint:'stone'},
      {drum:[.24,.94,.11],at:[0,.64,0],paint:'accent',metal:.72},
      {drum:[.36,.1],at:[0,1.11,0],paint:'stone'},
      {ball:.21,at:[0,1.65,0],paint:'#ffd880',glow:true},
      {hoop:[.44,.025],at:[0,1.65,0],spin:['y',1.1],paint:'accent',metal:.67},
      {hoop:[.54,.02],at:[0,1.65,0],spin:['x',.59],paint:'#8ce4d8'},
      {at:[0,1.65,0],spin:['y',1.4],parts:[{ball:.065,at:[.48,0,0],paint:'#e47d51'}]}
    ]}},subjects:[
      {id:'place',kind:'landscape',options:{trees:16,level:0,relief:6,water:false,gap:6,grove}},
      {id:'instrument',kind:'assembly',from:'orrery',at:[.96,0,0]},
      {id:'lead',kind:'actor',at:[cursor?-.52:-1.96,0,.1],options:{species:cast,seed:99,heading:1.08,coat:'#243f5a',scarf:'#c9442e'},
        act:{to:[-.52,0,.1],arrive:cursor ? .55 :Math.min(3.6,segment[0]*.8),look:[.94,1.65,0],react:cursor?1:3.7,reach:cursor?2:5.4,mood:'curious'}}
    ]};
    if(cast==='human'){
      const hero=shared.subjects.at(-1);
      hero.options={heading:.67,seed:99};
      hero.person=book.film.person;
    }
    if(book.film.artistry){
      const trigger=Math.min(segment[0]+.89,segment.reduce((a,b)=>a+b,0)*.65);
      const actor=shared.subjects.at(-1);
      actor.act.reach=Math.max(.1,trigger-.48);
      actor.act.react=Math.max(.1,Math.min(actor.act.arrive+.18,trigger-.6));
      if(!cursor)for(const part of shared.recipes.orrery.parts)if(part.spin)part.spin.push(trigger);
      shared.recipes.orrery.parts.push({drum:[.065,.31],at:[0,1.29,0],paint:'accent',metal:.63},
        {at:[0,1.65,0],turn:[1.57,0,0],parts:[{box:[.022,.028,.085],radial:[16,.61],paint:'accent'}]});
      if(book.film.artistry.language==='cinema')shared.subjects.push({kind:'raw',id:'pulse',nodes:[
        {type:'point',x:.54,y:1.68,z:.56,color:'#ffb058',intensity:['+',.42,['*',5,['clamp',['*',3,['-','t',cursor?0:trigger]],0,1]]]}]});
    }
    const beats=segment.map((length,k)=>{
      const i=cursor+k,shot=types[k];
      const from=Math.floor(i*words.length/score.length),end=Math.floor((i+1)*words.length/score.length);
      const line=sentences.length===score.length?sentences[i]:words.slice(from,end).join(' ');
      const camera={shot,target:[0,1.4,0],distance:(portrait?1.67:1)*[9.4,6.6,5.3,3.6,6.8,12][k],
        azimuth:[-.48,.13,.54,.85,2.25,-.5][k],sweep:[.59,.3,-.17,.13,-.35,.42][k],push:[1.6,.48,-.4,.14,.4,-1][k],elevation:[1.35,.34,.42,.26,.83,2.2][k]};
      if(book.film.artistry&&k===2)Object.assign(camera,{azimuth:.7,sweep:-.31,distance:portrait?9:6.2,push:-1.7,elevation:1.13});
      if(k===1||k===3){camera.focus='lead';camera.target=k===3?[.25,1.84,0]:[.51,1.3,0]}
      return {title:['Pembuka','Mengikuti','Pertemuan','Reaksi','Sudut pandang','Panorama'][k],seconds:length,camera,...(line?{line}:{})};
    });
    const style=book.film.artistry;
    if(style?.language==='cinema'&&style.detail!=='light'){
      shared.subjects.shift();
      shared.art={world:{biome:grove==='canopy'?'forest':'meadow',seed,wind:style.mood==='solitude'?.35:1,
        light:style.warm?'golden':style.mood==='solitude'?'night':'morning',detail:style.detail==='film'?1:.64}};
    }
    scenes.push({shared,beats});
    cursor+=segment.length;
  }
  return {version:2,title:script.trim().split(/[.!?\n]/)[0].trim().slice(0,50)||'Perjalanan',scenes};
}
