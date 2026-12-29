import {speechPermission} from './eleven.mjs';
import {narrationPlan} from './narrator.mjs';
import {cuttingNotes,assemble,framingInfo,reframe,score as documentaryScore} from './essay.mjs';
import {steadyCamera} from './lens.mjs';
import {documentary} from './documentary.mjs';
import {person} from '../src/graph/person.js';
import {pack,unpack} from './portable.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,lstatSync,mkdirSync,realpathSync,existsSync} from 'node:fs';
import {writeFile,unlink} from 'node:fs/promises';
import {SceneLibrary} from '../src/scene/library.js';
import {compileProject,createProject} from '../src/scene/project.js';
import {createRuntime} from '../src/graph/runtime.js';
import {context} from '../src/scene/bridge.js';
import {dependencies} from '../src/graph/schema.js';
import {editor,change} from './editor.mjs';
import * as Director from './directed.mjs';
import {planProject,ratios,readClips,recast,restyle} from './timeline.mjs';
import {roster} from '../src/realm/roster.js';
import {routes, araKinds} from '../src/realm/setting.js';
import {checkLook} from '../src/realm/look.js';
import {checkFinish,checkShades,knobs,levels,maps,smoothing} from '../src/realm/finish.js';
import {airNames,closetOf,cutNames,cuts,faceFor,familiar,isVeiled,kindsOf,lookFor,readScenery,redress,shuffle,dressCast,spotNames,spotOf,themes} from './wardrobe.mjs';
import {isNear,nameOfSpot,standIn,worldOf} from './spots.mjs';
import {doubts} from './story.mjs';
import {compose,inserts,readSeries,storyboard} from './narration.mjs';
import {actions,characters,persona,places,readCast,times,weathers} from './cast.mjs';
import {joins,moves,shots} from './shots.mjs';
import {moods} from './acting.mjs';
import {soundtrack,toPCM} from './soundtrack.mjs';
import {formats,styles,styleOf,themeOf} from './styles.mjs';
import {stories} from './stories.mjs';
import {shelf} from './takes.mjs';
import {voiceStudio} from './voice.mjs';
import {spokenText} from './speech.mjs';
import {plainAra, sameAraScript} from './dialogue.mjs';
import {tones} from './delivery.mjs';
import {badge} from './badge.mjs';
import * as Film from './film.mjs';
import {fullHD} from './film.mjs';
import {review,interpret} from './artistry.mjs';
import {queue} from './jobs.mjs';

export const starters=[
  ['meridian','Meridian','Kinetic sculpture','2 s'],['sentinel','The keeper','Character study','5 s'],
  ['solar','Solar system','Astronomy','4 s'],['intent','Tidal','Motion design','3 s'],
  ['wind','Angular speed','Physics','4 s'],['helix','Double helix','Science','4 s']
];
const read=file=>JSON.parse(readFileSync(new URL('../examples/'+file+'.json',import.meta.url)));
function starter(name){
  if(!starters.some(([s])=>name===s))throw Error('Unknown example');
  if(['solar','helix'].includes(name))return {scene:read('graph/'+name)};
  if(name==='intent')return {intent:read(name).intent};
  const {shared,beats}=read(name).story;
  return {intent:{...shared,...beats[0]}};
}
const key=()=> 's-'+randomUUID().slice(0,12);
const name=v=>{
  if(typeof v!=='string'||!v.trim()||v.length>64||/[\x00-\x1f]/.test(v))throw Error('Enter a name up to 64 characters.');
  return v.trim();
};
export function folder(dir){
  mkdirSync(dir,{recursive:true,mode:0o700});
  if(!lstatSync(dir).isDirectory())throw Error('Use a regular local directory.');
  return realpathSync(dir);
}
export function catalog(root,register,launch,config,{voiceKey='',request}={}){
  const speech=speechPermission();
  root=folder(root);
  const db=new DatabaseSync(join(root,'workbench.sqlite'));
  db.exec(`CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY,title TEXT NOT NULL,refs TEXT NOT NULL,rev INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS portraits (digest TEXT PRIMARY KEY,label TEXT NOT NULL,payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS directions (digest TEXT PRIMARY KEY,label TEXT,pid TEXT,rev INTEGER,payload TEXT);
    CREATE TABLE IF NOT EXISTS cuts (pid TEXT PRIMARY KEY,content TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS journals (pid TEXT PRIMARY KEY,rev INTEGER NOT NULL,content TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS staging (pid TEXT, ref TEXT, made TEXT NOT NULL, PRIMARY KEY(pid,ref));
    CREATE TABLE IF NOT EXISTS personas (id TEXT PRIMARY KEY, payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS library (pid TEXT, ref TEXT, title TEXT, thumb TEXT, PRIMARY KEY(pid,ref))`);
  const jobs=queue(register,join(root,'realm'));
  const takes=shelf(db,()=>folder(join(root,'Narasi'))),voice=voiceStudio({key:voiceKey,...(request?{request}:{})}),drafts=new Map();
  let checking=false,narration;
  const projects=()=>db.prepare('SELECT * FROM projects ORDER BY rowid DESC').all().map(({refs,...r})=>({...r,refs:JSON.parse(refs)}));
  const locate=pid=>{
    if(!projects().some(p=>p.id===pid))throw Error('Select an existing Workbench project.');
    return folder(join(root,pid));
  };
  const output=pid=>folder(join(locate(pid),'Exports'));
  const meta=(pid,ref)=>db.prepare('SELECT title,thumb FROM library WHERE pid=? AND ref=?').get(pid,ref);
  function remember(pid,ref,title){
    db.prepare('INSERT OR IGNORE INTO library(pid,ref,title) VALUES(?,?,?)').run(pid,ref,title);
  }
  // How a narrated scene was staged, so the studio can restage it later.
  const staged=(pid,ref)=>{const row=db.prepare('SELECT made FROM staging WHERE pid=? AND ref=?').get(pid,ref);return row?JSON.parse(row.made):null};
  const stage=(pid,ref,made)=>{if(made)db.prepare('INSERT OR REPLACE INTO staging VALUES(?,?,?)').run(pid,ref,JSON.stringify(made))};
  const personas=()=>db.prepare('SELECT * FROM personas ORDER BY rowid DESC').all().map(({id,payload})=>({id,...JSON.parse(payload)}));
  // Notes belong to a position in a cut, never to the immutable scene or its render hash.
  // Key them by project revision so that edits in an older client cannot mislabel shots.
  function journal(p){
    const row=db.prepare('SELECT content FROM journals WHERE pid=? AND rev=?').get(p.id,p.rev);
    return row?JSON.parse(row.content):{concept:'',shots:p.refs.map(()=>({}))};
  }
  function commit(p,refs,book,title=p.title){
    if(book.shots.length!==refs.length)throw Error('Journal out of sync.');
    db.exec('BEGIN IMMEDIATE');
    try{
      const result=db.prepare('UPDATE projects SET title=?,refs=?,rev=rev+1 WHERE id=? AND rev=?').run(title,JSON.stringify(refs),p.id,p.rev);
      if(!result.changes)throw Error('Timeline changed. Reopen the project.');
      if(book.film&&Director.complete(journal(p))){
        db.prepare('INSERT OR REPLACE INTO cuts VALUES (?,?)').run(p.id,JSON.stringify({refs:p.refs,title:p.title,book:journal(p)}));
      }
      db.prepare('INSERT OR REPLACE INTO journals VALUES (?,?,?)').run(p.id,p.rev+1,JSON.stringify(book));
      db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');throw e}
    return {rev:p.rev+1};
  }
  async function timeline(p,lib,refs,book=journal(p)){
    if(!book.film&&refs.length>32)throw Error('Up to 32 scenes per timeline');
    if(book.film)await Film.reels(lib,refs,book);
    else if(refs.length)await compileProject(lib,planProject(lib,refs,book));
    if(refs.length>book.shots.length)book.shots.push({});
    return commit(p,refs,book);
  }
  const voiceOf=book=>{if(!book.studio?.take)return null;try{return takes.brief(takes.get(book.studio.take))}catch{return {id:book.studio.take,missing:true}}};
  // Everybody in a list of names, with a small face when the style shows described people.
  const faced=(p,style)=>{const theme=style&&themeOf(style);return theme?{...p,face:badge(lookFor(p,theme))}:p};
  // What a story holds before anything is drawn: who plays, where, how long, and what is unclear.
  function preview(q){
    const film=styleOf(q.style??'kosmik'),world=worldOf(film),board=storyboard(q.text,{ratio:'9:16',look:'twilight',style:film.id,format:'none',cast:readCast(q.cast??[]),bare:true}),found=new Map();
    for(const {spot} of board.scenes)if(spot)found.set(spot,(found.get(spot)??0)+1);
    return {people:board.people.map(({look,...p})=>({...p,...(look&&film.realm?{face:badge(look)}:{})})),scenes:board.scenes.length,seconds:Math.round(board.scenes.reduce((n,x)=>n+x.frames,0)/3)/10,
      places:[...found.keys()].map(spot=>({id:spot,name:nameOfSpot(spot),shown:shownAs(standIn(spot,world),world),near:isNear(spot,world)})),doubts:unclear(board.lines.map((text,i)=>({text,at:i})),board.people)};
  }
  const shownAs=(id,world)=>world==='flat'?places.find(x=>x.id===id)?.name??id:spotNames[id]??id;
  const unclear=(rows,people)=>{const out=[];for(const {text,at} of rows)for(const d of doubts(text,people)){const same=out.find(o=>o.kind===d.kind&&o.word.toLowerCase()===d.word.toLowerCase());if(same)same.at.push(at);else out.push({...d,at:[at]})}return out};
  async function narrate(q){
    const p=q.pid?projects().find(x=>x.id===q.pid):undefined;
    if(q.pid&&!p)throw Error('Select an existing Workbench project.');
    // Added narration keeps the project's own style and cast unless told otherwise.
    const kept=p?journal(p).studio??{}:{},cast=readCast(q.cast??kept.cast??[]);
    const take=q.take?takes.get(q.take):null;
    if(take&&p?.refs.length)throw Error('Narasi bersuara menyusun videonya dari awal. Buat proyek baru dari Beranda.');
    const style=q.style??kept.style??'kosmik';
    const speech=take && {words:take.words,seconds:take.seconds,turns:take.turns};
    if(take){
      const text=take.turns?take.words.map(w=>w.text).join(' '):spokenText(take.script);
      q={...q,text:style==='ara'?plainAra(text):text};
      // An acting-only edit can use the original recording and word clocks.
      if(style==='ara')speech.script=typeof q.araScript==='string' && q.araScript.length<=3000 &&
        sameAraScript(spokenText(q.araScript),spokenText(take.script)) ? q.araScript : take.script;
    }
    const board=storyboard(q.text,{speech,ratio:q.ratio,look:q.look,style,format:q.format??kept.format??'none',from:p?.refs.length?staged(p.id,p.refs.at(-1))?.step??p.refs.length:0,room:32-(p?.refs.length??0),cast,series:readSeries(q.series===undefined?kept.series:q.series)});
    const id=p?.id??randomUUID(),dir=p?locate(id):folder(join(root,id));
    const book=p?journal(p):{concept:q.text.trim().slice(0,1500),shots:[],studio:{ratio:board.ratio,look:board.look,style:board.style,format:board.format,cast}};
    if(take)book.studio={...book.studio,take:take.id};
    if(!p&&q.series&&readSeries(q.series))book.studio={...book.studio,series:readSeries(q.series)};
    const rows=[];
    // Whoever the story brought along joins the cast, so the panel can change them.
    if(book.studio){const all=p?[...cast,...board.people]:board.people.length?board.people:cast,joined=[];for(const {auto,said,...x} of all)if(joined.length<6&&!joined.some(y=>y.name.toLowerCase()===x.name.toLowerCase()))joined.push(x);book.studio.cast=readCast(joined);}
    if(book.film)throw Error('Film terpandu memakai waktu tetap. Buat proyek baru.');
    const refs=p?p.refs.slice():[];
    if(refs.length+board.scenes.length>32)throw Error('Lini masa maksimal 32 klip.');
    const lib=new SceneLibrary(dir,{create:!p});
    try{
      for(const {scene,caption,frames,inset,dissolve,via,made} of board.scenes){
        const saved=await lib.generate(key(),scene);
        rows.push([saved.ref,made]);
        book.shots.push({caption:(caption||'(hening)').slice(0,64),cut:{in:inset,out:inset+frames,dissolve:refs.length?dissolve:0,...(via&&refs.length?{via}:{})}});
        refs.push(saved.ref);
      }
      await compileProject(lib,planProject(lib,refs,book));
    }finally{lib.close()}
    if(!p)db.prepare('INSERT INTO projects VALUES(?,?,?,0)').run(id,board.title,'[]');
    // Earlier scenes are already listed, and some have no caption to bind.
    refs.slice(p?.refs.length??0).forEach((ref,i)=>remember(id,ref,(board.scenes[i].caption||'(hening)').slice(0,64)));
    rows.forEach(([ref,made])=>stage(id,ref,made));
    commit(p??{id,title:board.title,refs:[],rev:0},refs,book);
    return {id};
  }
  async function action(q,upload){
    if(q.op==='narrate')return narrate(q);
    if(q.op==='readStory')return preview(q);
    // Voices. The key goes in and never comes out.
    if(q.op==='voiceStatus')return {...voice.status(),tones:tones.map(({id,name,about,settings})=>({id,name,about,settings})),takes:takes.list()};
    if(q.op==='voiceConnect')return voice.connect(q.key);
    if(q.op==='voiceClear')return voice.clear();
    if(q.op==='voiceList')return voice.voices(q.search);
    if(q.op==='voiceSample')return voice.sample(q.voiceId);
    if(q.op==='voiceQuote')return voice.quote(q);
    if(q.op==='voiceSpeak'){
      const made=await voice.speak(q.ticket,q.approve);
      return takes.brief(await takes.keep(made.bytes,{script:made.script,words:made.words,turns:made.turns,exact:made.exact,label:q.label,source:'elevenlabs',voice:{id:made.voiceId,name:made.voice,...(made.roles?{roles:made.roles}:{})},settings:made.settings}));
    }
    if(q.op==='takeDraft'){
      if(typeof q.script!=='string'||!spokenText(q.script)||q.script.length>3000)throw Error('Tulis dulu teks yang diucapkan di rekaman itu.');
      if(drafts.size>8)drafts.delete(drafts.keys().next().value);
      const id=randomUUID();drafts.set(id,{script:q.script,label:q.label});
      return {id};
    }
    if(q.op==='takeKeep'){
      const draft=drafts.get(q.draft);drafts.delete(q.draft);
      if(!draft)throw Error('Pilih ulang berkas suaranya.');
      return takes.brief(await takes.keep(upload,{...draft,source:'file'}));
    }
    if(q.op==='takeSound')return takes.pcm(q.id);
    if(q.op==='takeRetime')return takes.retime(q.id,q.script);
    if(q.op==='takeDrop'){
      const user=projects().find(x=>journal(x).studio?.take===q.id);
      if(user)throw Error('Rekaman ini masih dipakai proyek “'+user.title+'”.');
      return takes.drop(q.id);
    }
    if(q.op==='studioKit')return {roster,araSpots:[...kindsOf('kota'),...Object.keys(araKinds)].map(id=>({id,name:spotNames[id],crowd:Object.hasOwn(routes,id)})),styles:styles.map(({id,name,about,look,big,picture,theme})=>({id,name,about,look,...(big?{big}:{}),...(typeof theme==='string'?{theme}:{}),...(picture?{picture}:{})})),worlds:Object.fromEntries(Object.keys(themes).map(t=>[t,{outfits:closetOf(t).map(({id,name,sex})=>({id,name,sex})),spots:kindsOf(t).map(id=>({id,name:spotNames[id]})),mood:themes[t].mood,ready:t==='kabut'?familiar.map(({id,name})=>({id,name})):[]}])),cuts:Object.keys(cuts).map(id=>({id,name:cutNames[id]})),airs:Object.keys(airNames).map(id=>({id,name:airNames[id]})),actions,places,times,weathers,moods,shots,moves,joins,inserts,stories,formats,finish:{levels:Object.keys(levels),knobs,shadows:Object.keys(maps),smoothing},personas:personas(),
      characters:characters.map(({id,label,name,group,look:{skin,hair,top,bottom}})=>({id,label,name,group,colors:{skin,hair,top,bottom}}))};
    if(q.op==='castPreview'){
      // Small sample scenes that the page draws itself as pictures for its pickers.
      const {look}=styleOf(q.style);
      if(!Array.isArray(q.people)||q.people.length>48)throw Error('Terlalu banyak karakter.');
      // The people of the realm are photographed once. Sewing seven of them for a menu would take too long.
      if(themeOf(q.style))return {pictures:q.people.map(entry=>'/press/realm/'+faceFor(persona(entry).base,themeOf(q.style))+'.jpg')};
      return {scenes:q.people.map(entry=>compose('',{ratio:'1:1',seconds:1,index:1,silent:true,seed:5,style:q.style,look:q.look??look,place:'plain',shot:'stage',actors:[{...persona(entry),action:'idle'}]}).scene)};
    }
    if(q.op==='stylePreview')return {scenes:styles.filter(s=>!s.picture).map(({id,look,home})=>compose('',{ratio:'1:1',seconds:1,index:1,silent:true,seed:5,style:id,look,place:home??(id==='kosmik'?'space':'park'),shot:'stage',
      actors:[{...persona('boy'),action:'wave'},{...persona('cat'),action:'cheer'}]}).scene)};
    if(q.op==='savePersona'){
      const saved=persona(q.persona),list=personas();
      if(!q.id&&list.length>=60)throw Error('Simpan maksimal 60 karakter.');
      if(list.some(x=>x.id!==q.id&&x.name.toLowerCase()===saved.name.toLowerCase()))throw Error('Nama itu sudah dipakai karakter lain.');
      const id=q.id??randomUUID();
      if(q.id&&!list.some(x=>x.id===q.id))throw Error('Karakter tidak ditemukan.');
      db.prepare('INSERT INTO personas VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload').run(id,JSON.stringify(saved));
      return {id,...saved};
    }
    if(q.op==='deletePersona'){db.prepare('DELETE FROM personas WHERE id=?').run(String(q.id));return {}}
    if(q.op==='planNote'){
      const labels={acting:'Reaksi tokoh',lens:'Gerak kamera',world:'Detail dan angin',warm:'Cahaya hangat',pace:'Tempo kamera',mood:'Emosi',form:'Tujuan',language:'Bahasa visual'};
      const plan=interpret(q.instructions);
      return {labels:Object.keys(plan).map(k=>labels[k]+(typeof plan[k]==='string'?' · '+plan[k]:''))};
    }
    if(q.op==='portraits')return db.prepare('SELECT * FROM portraits ORDER BY rowid DESC LIMIT 100').all().map(({payload,...r})=>({...r,person:JSON.parse(payload)}));
    if(q.op==='savePortrait'){
      const label=name(q.label),payload=JSON.stringify(person(q.person));
      const digest=createHash('sha256').update(JSON.stringify([label,payload])).digest('hex');
      db.prepare('INSERT OR IGNORE INTO portraits VALUES (?,?,?)').run(digest,label,payload);
      return {digest};
    }
    if(q.op==='directions')return db.prepare('SELECT digest,label,pid,rev,payload FROM directions ORDER BY rowid DESC LIMIT 100').all().map(({payload,...r})=>({...r,...JSON.parse(payload)}));
    if(q.op==='restoreFilm'){
      const {book,scenes}=unpack(upload),title=name(upload.title);
      const id=randomUUID(),dir=folder(join(root,id)),library=new SceneLibrary(dir,{create:true});
      try{
        const refs=[];
        for(const scene of scenes)refs.push((await library.generate(key(),scene)).ref);
        await Film.reels(library,refs,book);
        db.exec('BEGIN IMMEDIATE');
        try{
          db.prepare('INSERT INTO projects VALUES(?,?,?,1)').run(id,title,JSON.stringify(refs));
          db.prepare('INSERT INTO journals VALUES (?,1,?)').run(id,JSON.stringify(book));
          refs.forEach((ref,i)=>remember(id,ref,book.shots[i].caption));
          db.exec('COMMIT');
        }catch(e){db.exec('ROLLBACK');throw e}
        return {id};
      }finally{library.close()}
    }
    if(q.op==='home')return {projects:projects().map(p=>({...p,film:journal(p).film,elapsed:Director.elapsed(journal(p)),...(p.refs[0]?{thumb:meta(p.id,p.refs[0])?.thumb}:{})})),starters};
    if(q.op==='create'||q.op==='filmStart'){
      if(q.op==='filmStart'&&q.direction){
        const row=db.prepare('SELECT payload FROM directions WHERE digest=?').get(q.direction);
        if(!row)throw Error('Arahan tidak ditemukan.');
        Object.assign(q.input,JSON.parse(row.payload).settings);
      }
      const id=randomUUID(),book=q.op==='filmStart'?Film.brief(q.input):null;
      if(book?.film.mode==='director'&&q.part){
        const {pid,digest}=q.part;
        if(typeof digest!=='string'||['Stage','Script','Documentary','Essay'].includes(book.film.provider))throw Error('Pilih komponen untuk film dengan AI.');
        const source=new SceneLibrary(locate(pid));
        try{
          const [piece]=source.pieces({digest});
          if(!piece||!['recipe','geometry','character','environment','fragment'].includes(piece.kind))throw Error('Komponen tidak ditemukan.');
          const {kind,name,controls,space}=piece;
          book.part={pid,digest,kind,name,controls,space};
        }finally{source.close()}
      }
      const title=name(book?book.concept.replace(/\s+/g,' ').slice(0,56):q.title);
      db.prepare('INSERT INTO projects VALUES(?,?,?,0)').run(id,title,'[]');
      if(book)db.prepare('INSERT INTO journals VALUES (?,0,?)').run(id,JSON.stringify(book));
      new SceneLibrary(locate(id),{create:true}).close();
      return {id};
    }
    const p=projects().find(x=>x.id===q.pid),dir=locate(q.pid),pid=p.id;
    if(q.op==='voice'){
      if(!upload?.length){if(narration?.pid===pid)narration=undefined;return {}}
      if(!journal(p).film||!Buffer.isBuffer(upload)||upload.length<46||upload.length>11520044||
        upload.toString('ascii',0,4)!=='RIFF'||upload.toString('ascii',8,16)!=='WAVEfmt '||
        upload.readUInt32LE(16)!==16||upload.readUInt16LE(20)!==1||![1,2].includes(upload.readUInt16LE(22))||
        upload.readUInt32LE(24)!==48000||upload.readUInt16LE(34)!==16||upload.toString('ascii',36,40)!=='data'||
        upload.readUInt32LE(40)!==upload.length-44||(upload.length-44)%(upload.readUInt16LE(22)*2))
        throw Error('Gunakan WAV PCM standar tanpa metadata, 16-bit 48 kHz mono atau stereo hingga 11,52 MB.');
      narration={pid,bytes:upload.subarray(44),channels:upload.readUInt16LE(22)};
      return {seconds:narration.bytes.length/96000/narration.channels};
    }
    if(q.op==='jobs')return jobs.list(pid);
    if(q.op==='cancel')return jobs.cancel(pid,q.id);
    if(q.op==='folder'){launch(output(pid));return {}}
    if(q.op==='config'){
      const connected=readdirSync(root).some(f=>{
        if(!f.startsWith('.mcp-'+pid+'-'))return false;
        try{const s=lstatSync(join(root,f));return s.isFile()&&Date.now()-s.mtimeMs<12000}catch{return false}
      });
      return {connected,config:config(dir)};
    }
    const lib=new SceneLibrary(dir);
    const runtime=createRuntime({project:dir});
    const run=(op,args)=>runtime({version:1,op,...args});
    const get=ref=>{
      const item=lib.get(ref);
      if(item.review==='rejected')throw Error('Scene has been rejected');
      return item;
    };
    async function append(saved,title,replace=false){
      if(journal(p).film&&!replace)throw Error('Guided films have fixed timing. Add scenes in a manual project.');
      const ref=saved.ref;
      remember(pid,ref,title);
      const refs=p.refs.slice();
      if(replace){
        if(refs[q.index]!==q.ref)throw Error('Select the current timeline version.');
        refs[q.index]=ref;
      }else refs.push(ref);
      const book=journal(p);
      if(replace&&book.film)book.shots[q.index].detached=true;
      if(replace)stage(pid,ref,staged(pid,q.ref));
      await timeline(p,lib,refs,book);
      return {ref,index:replace?q.index:refs.length-1};
    }
    try{
      switch(q.op){
        case 'filmFocus':{
          const book=journal(p);
          if(!Director.complete(book)||q.rev!==p.rev||!Number.isInteger(q.index)||!p.refs[q.index])throw Error('Buka ulang film sebelum memeriksa fokus.');
          if(book.film.ratio!=='16:9')throw Error('Pemeriksaan fokus saat ini untuk format lebar.');
          if(checking||jobs.list(pid).some(j=>!['failed','done','cancelled'].includes(j.state)))throw Error('Tunggu proses yang sedang berjalan selesai.');
          const ref=p.refs[q.index];
          const roots=get(ref).scene.graph.layers.filter(l=>l.space==='3d').flatMap(l=>l.nodes.map(n=>n.id).filter(Boolean));
          if(!roots.includes(q.subject)||q.obstacle&&!roots.includes(q.obstacle))throw Error('Pilih subjek 3D pada shot aktif.');
          checking=true;
          try{
            const {cut}=lib.recordCut(createProject(lib,[ref]));
            const result=await run('refine',{cut,shot:0,subject:q.subject,obstacle:q.obstacle||undefined,dryRun:q.apply!==true});
            if(result.applied){
              const refs=p.refs.slice();
              refs[q.index]=result.timeline.shots[0].ref;
              book.shots[q.index].detached=true;
              await timeline(p,lib,refs,book);
              remember(pid,refs[q.index],book.shots[q.index].caption);
            }
            const {before,attempts,accepted,obstacle}=result.evidence;
            return {applied:result.applied,accepted,obstacle,coverage:before.coverage,warnings:before.warnings,after:attempts.find(t=>t.accepted)?.after.coverage};
          }finally{checking=false}
        }
        case 'saveDirection':
        case 'archiveFilm':
        case 'filmSmooth':
        case 'filmRevise':
        case 'filmRead':
        case 'filmPrompt':
        case 'filmUndo':
        case 'filmApply':{
          const book=journal(p);
          if(!book.film||q.rev!==p.rev)throw Error('Buka ulang versi terbaru film Anda.');
          if(q.op==='archiveFilm'||q.op==='saveDirection'){
            if(!Director.complete(book))throw Error('Selesaikan film terlebih dahulu.');
            if(q.op==='archiveFilm')return pack(p.title,book,p.refs.map(ref=>get(ref).scene));
            const {artistry,style}=book.film;
            if(!artistry)throw Error('Film ini belum memiliki profil awal.');
            const payload=JSON.stringify({version:1,license:'local only',settings:{artistry,style}});
            const digest=createHash('sha256').update(payload).digest('hex');
            db.prepare('INSERT OR IGNORE INTO directions VALUES (?,?,?,?,?)').run(digest,name(q.label),pid,p.rev,payload);
            return {digest};
          }
          if(q.op==='filmRead'){
            const scenes=p.refs.map(ref=>get(ref).scene),files=new Map();
            for(const [i,scene] of scenes.entries()){
              const needed=dependencies(scene).filter(a=>!files.has(a.hash));
              if(!needed.length)continue;
              const assets=await lib.asset(p.refs[i]);
              for(const {hash,kind} of needed)files.set(hash,[hash,kind,assets.get(hash).toString('base64')]);
            }
            const blends=book.film.provider==='Essay'?(await Film.reels(lib,p.refs,book)).flatMap(r=>r.shots.map(s=>s.dissolve??0)):[];
            const legacyTracks=scenes.flatMap((scene,i)=>scene.graph?.layers.some(l=>l.camera&&steadyCamera({...l.camera}))?[i]:[]);
            return {scenes,legacyTracks,blends,cuts:cuttingNotes(book.shots),analysis:review(book.shots),files:[...files.values()],undo:!!db.prepare('SELECT 1 FROM cuts WHERE pid=?').get(pid)};
          }
          if(q.op==='filmSmooth'){
            if(!Director.complete(book)||!Array.isArray(q.selection)||q.selection.some(i=>!Number.isInteger(i)||!p.refs[i]))throw Error('Pilih shot pada film yang sudah lengkap.');
            const refs=p.refs.slice(),changed=[];
            for(const [i,ref] of refs.entries()){
              if(q.selection.length&&!q.selection.includes(i))continue;
              const prior=get(ref),scene=structuredClone(prior.scene);
              let edited=false;
              for(const l of scene.graph?.layers??[])if(l.camera&&steadyCamera(l.camera))edited=true;
              if(!edited)continue;
              refs[i]=(await lib.generate(prior.id,scene,await lib.asset(ref))).ref;
              book.shots[i].detached=true;
              changed.push(i);
            }
            if(!changed.length)throw Error('Tidak ada lintasan lama yang cocok di bagian ini.');
            await Film.reels(lib,refs,book);
            const result=commit(p,refs,book);
            changed.forEach(i=>remember(pid,refs[i],book.shots[i].caption));
            return {...result,changed};
          }
          if(q.op==='filmRevise'){
            const renderer=book.part?createRuntime({project:dir,libraries:new Map([['chosen',locate(book.part.pid)]]),allow:['direct']}):runtime;
            const result=await Director.revise(book,p.refs.slice(),q.selection,q.instructions,(op,args)=>renderer({version:1,op,...args}),key);
            if(!result.positions.some(i=>JSON.stringify(get(p.refs[i]).scene)!==JSON.stringify(get(result.refs[i]).scene)))
              throw Error('Tidak ada perubahan visual yang cocok. Coba arahan lain atau pilih shot yang berbeda.');
            await Film.reels(lib,result.refs,book);
            const saved=commit(p,result.refs,book);
            result.positions.forEach(i=>remember(pid,result.refs[i],book.shots[i].caption));
            return saved;
          }
          if(q.op==='filmPrompt')return {prompt:Film.prompt(book,q.selection,q.instructions,q.batch)};
          if(q.op==='filmUndo'){
            const previous=db.prepare('SELECT content FROM cuts WHERE pid=?').get(pid);
            if(!previous)throw Error('Belum ada versi sebelumnya.');
            const old=JSON.parse(previous.content);
            await Film.reels(lib,old.refs,old.book);
            return commit(p,old.refs,old.book,old.title);
          }
          if(book.film.mode==='director'){
            const stage=book.film.provider==='Stage';
            const local=book.film.provider==='Documentary';
            if(local&&q.selection?.length)throw Error('Gunakan Catatan sutradara untuk revisi terpilih.');
            const concept=(local&&q.instructions?.trim())||book.concept;
            const feature=book.film.provider==='Essay';
            if(local)book.concept=Film.brief({...book.film,concept}).concept;
            if(feature&&q.camera){
              const refs=p.refs.slice();
              const retakes=reframe(book,q.selection,q.camera,i=>get(refs[i]).scene);
              for(const [n,scene] of retakes.entries()){
                const i=q.selection[n],prior=get(refs[i]);
                refs[i]=(await lib.generate(prior.id,scene,await lib.asset(refs[i]))).ref;
              }
              await Film.reels(lib,refs,book);
              const saved=commit(p,refs,book);
              q.selection.forEach(i=>remember(pid,refs[i],book.shots[i].caption));
              return saved;
            }
            const doc=local?documentary(book):feature?assemble(book,Film.decode(q.body),q.selection):null;
            const data=doc?doc.data:stage?Director.stageFilm(book,q.selection,q.instructions??book.concept):Film.decode(q.body);
            if(data?.version===2){
              const renderer=book.part?createRuntime({project:dir,libraries:new Map([['chosen',locate(book.part.pid)]]),allow:['direct']}):runtime;
              const result=await Director.build(data,book,p.refs.slice(),q.selection,(op,args)=>renderer({version:1,op,...args}),key);
              const {refs,positions,title}=result;
              if(feature){
                  positions.forEach((pos,j)=>{
                    const d=doc.roles[j];
                    Object.assign(book.shots[pos],{direction:framingInfo(d),purpose:d.beat,notes:d.line,audio:documentaryScore(d,pos)});
                  });
                }else if(doc){
                  book.concept=concept;
                book.shots.forEach((s,i)=>{
                  const {line,role}=doc.roles[i];
                  s.notes=line;s.purpose=role;
                  s.audio={air:.033,pitch:[146.83,116.54,174.61,130.81][Math.floor(i/2)%4],rest:false,steps:[],
                    ticks:['machine','ending'].includes(role)?[7,16,28]:[],hit:['ending','field','reveal','measure'].includes(role)?4:undefined};
                });
              }
              if(Director.complete(book))await Film.reels(lib,refs,book);
              const saved=commit(p,refs,book,title);
              positions.forEach(i=>remember(pid,refs[i],book.shots[i].caption));
              return saved;
            }
            if(data?.version!==1||p.refs.length||book.film.seconds%10)throw Error('Gunakan jawaban film versi 2 dari instruksi ini.');
            book.film.mode='classic';
          }
          const body=book.film.provider==='Script'?Film.fromScript(book,q.selection,q.instructions||book.concept):q.body;
          const {title,items,positions}=Film.answer(body,book,q.selection);
          const refs=p.refs.slice();
          for(let i=0;i<items.length;i+=6){
            const section=items.slice(i,i+6);
            const result=await run('direct',Film.production(book,section,positions.slice(i,i+6),key()));
            section.forEach((shot,j)=>{
              const pos=positions[i+j];
              refs[pos]=result.timeline.shots[j].ref;
              book.shots[pos]=shot;
            });
          }
          if(refs.length===book.film.seconds/10)await Film.reels(lib,refs,book);
          const saved=commit(p,refs,book,!p.refs.length||items.length===refs.length?title:p.title);
          positions.forEach(i=>remember(pid,refs[i],book.shots[i].caption));
          return saved;
        }
        case 'journal':{
          if(q.rev!==p.rev)throw Error('The project changed. Reopen it before saving.');
          const book=journal(p);
          const text=(key,n)=>{
            const value=q[key];
            if(typeof value!=='string'||value.length>n||/[\x00-\x08\x0B-\x1F]/.test(value))throw Error('Check the length and formatting of your notes.');
            return value.trim();
          };
          if(q.index===undefined){
            if(book.film)book.originalConcept??=book.concept;
            book.concept=text('concept',1500);
          }
          else{
            if(!Number.isInteger(q.index)||!p.refs[q.index]||q.ref!==p.refs[q.index])throw Error('Choose a current shot.');
            const shot=book.shots[q.index];
            if(book.film)shot.originalText??=[shot.caption,shot.notes];
            book.shots[q.index]={...shot,caption:text('caption',64),purpose:text('purpose',100),notes:text('notes',480)};
          }
          return commit(p,p.refs,book);
        }
        case 'clips':{
          const book=journal(p),spec=p.refs.length?planProject(lib,p.refs,book):{shots:[]};
          return {rev:p.rev,title:p.title,film:!!book.film,narration:book.concept??'',
            ratio:book.studio?.output??book.studio?.ratio??'16:9',composed:book.studio?.ratio??null,look:book.studio?.look??'twilight',style:book.studio?.style??'kosmik',cast:(book.studio?.cast??[]).map(p=>faced(p,book.studio?.style)),take:voiceOf(book),series:book.studio?.series??null,finish:book.studio?.finish??null,
            doubts:unclear(p.refs.flatMap((ref,i)=>{const m=staged(pid,ref);return m&&!m.silent?[{text:m.about??book.shots[i].caption??'',at:i}]:[]}),[...(book.studio?.cast??[]),...p.refs.flatMap(ref=>staged(pid,ref)?.actors??[])]),
            stand:Object.values(p.refs.reduce((o,ref,i)=>{const m=staged(pid,ref),w=m&&worldOf(styleOf(m.style));if(m?.spot&&isNear(m.spot,w)){const shown=shownAs(m.scenery?.kind??m.place,w);(o[m.spot+shown]??={name:nameOfSpot(m.spot),shown,at:[]}).at.push(i)}return o},{})),
            clips:spec.shots.map((shot,i)=>{
              const {scene}=get(shot.ref),{caption='',purpose='',notes=''}=book.shots[i];
              return {ref:shot.ref,in:shot.in,out:shot.out,dissolve:shot.dissolve??0,via:shot.via??null,caption,purpose,notes,made:staged(pid,shot.ref),
                frames:scene.params.seconds*30,thumb:meta(pid,shot.ref)?.thumb??null,title:meta(pid,shot.ref)?.title??''};
            })};
        }
        case 'compose':{
          const book=journal(p);
          if(book.film)throw Error('Film terpandu memakai waktu tetap.');
          if(q.rev!==p.rev)throw Error('Timeline changed. Reopen the project.');
          const next=readClips(q.clips);
          next.refs.forEach(get);
          if(next.refs.length)await compileProject(lib,next.spec);
          if(q.ratio!==undefined){
            if(!ratios.includes(q.ratio))throw Error('Pilih rasio 9:16, 1:1, atau 16:9.');
            book.studio={...book.studio,ratio:book.studio?.ratio??q.ratio};
            book.studio.output=q.ratio;
          }
          next.refs.forEach((ref,i)=>remember(pid,ref,next.shots[i].caption));
          return commit(p,next.refs,{...book,shots:next.shots});
        }
        case 'style':{
          if(q.rev!==p.rev||p.refs[q.index]!==q.ref)throw Error('Timeline changed. Reopen the project.');
          if(journal(p).film)throw Error('Film terpandu memakai waktu tetap.');
          const item=get(q.ref),scene=restyle(item,q);
          const saved=await lib.generate(item.id,scene,await lib.asset(q.ref));
          return await append(saved,meta(pid,q.ref)?.title??item.id,true);
        }
        case 'setCast':{
          if(q.rev!==p.rev)throw Error('Timeline changed. Reopen the project.');
          const book=journal(p);
          if(book.film)throw Error('Film terpandu punya pemeran sendiri.');
          book.studio={...book.studio,cast:readCast(q.cast)};
          return commit(p,p.refs,book);
        }
        case 'restage':{
          // Redraw narrated scenes with another style, cast, action or place.
          if(q.rev!==p.rev)throw Error('Timeline changed. Reopen the project.');
          const book=journal(p),refs=p.refs.slice(),{index,set}=q;
          if(book.film)throw Error('Film terpandu memakai waktu tetap.');
          if(!set||typeof set!=='object'||Object.keys(set).some(k=>!['style','look','actors','place','time','weather','shot','move','angle','format','topic','label','series','text','scenery'].includes(k)))throw Error('Perubahan adegan tidak dikenal.');
          if(set.text!==undefined&&(index===undefined||typeof set.text!=='string'||!set.text.trim()||set.text.length>240||/[<>{}\x00-\x1F]/.test(set.text)))throw Error('Teks satu klip berisi 1 sampai 240 karakter tanpa tanda khusus.');
          const chosen=index===undefined?refs.map((_,i)=>i).filter(i=>staged(pid,refs[i])):[index];
          if(!chosen.length||chosen.some(i=>!refs[i]||!staged(pid,refs[i])))throw Error('Hanya adegan dari naskah yang bisa digambar ulang.');
          const theme=set.style?themeOf(set.style):null,dressed=theme&&index===undefined?dressCast(chosen.flatMap(i=>staged(pid,refs[i]).actors),theme):null;
          for(const i of chosen){
            const before=staged(pid,refs[i]),item=get(refs[i]),next=recast(item,before,dressed?{...set,actors:before.actors.map(a=>({...a,look:a.look??dressed.get(a.name)}))}:set);
            const saved=await lib.generate(item.id,next.scene);
            remember(pid,saved.ref,meta(pid,refs[i])?.title??item.id);
            stage(pid,saved.ref,next.made);
            refs[i]=saved.ref;
          }
          if(index===undefined&&book.studio)for(const k of ['style','look','series'])if(set[k])book.studio[k]=k==='series'?readSeries(set[k]):set[k];
          await compileProject(lib,planProject(lib,refs,book));
          return commit(p,refs,book);
        }
        // One person changes clothes, hair or everything, in every clip they play in.
        case 'dress':{
          if(q.rev!==p.rev)throw Error('Timeline changed. Reopen the project.');
          const book=journal(p),refs=p.refs.slice(),{name:who}=q;let found=null,count=0;
          if(book.film)throw Error('Film terpandu punya pemeran sendiri.');
          for(const [i,ref] of refs.entries()){
            const made=staged(pid,ref),actor=made?.actors?.find(a=>a.name===who),theme=made?themeOf(made.style):null;
            if(!actor||!theme)continue;
            const now=lookFor(actor,theme);
            found??=q.ready?checkLook(familiar.find(x=>x.id===q.ready)?.look??(()=>{throw Error('Pilih tampilan yang tersedia.')})()):q.look?checkLook(q.look):q.shuffle!==undefined?shuffle(Number(q.shuffle),{sex:now.sex,age:now.age,role:now.figure==='lead'?'lead':'side',veil:isVeiled(now),theme}):redress(now,{outfit:q.outfit,cut:q.cut,dye:q.dye,top:q.top,sex:q.sex,seed:Number(q.seed??1),theme});
            const item=get(ref),next=recast(item,made,{actors:made.actors.map(a=>a.name===who?{...a,look:found}:a)}),saved=await lib.generate(item.id,next.scene);
            remember(pid,saved.ref,meta(pid,ref)?.title??item.id);stage(pid,saved.ref,next.made);refs[i]=saved.ref;count++;
          }
          if(!count)throw Error('Tokoh ini tidak ada di adegan dengan pemain manusia.');
          if(book.studio?.cast)book.studio.cast=book.studio.cast.map(c=>c.name===who?{...c,look:found}:c);
          await compileProject(lib,planProject(lib,refs,book));
          return commit(p,refs,book);
        }
        // How finely every 3D scene of this film is drawn, in the preview and in the export.
        case 'finish':{
          if(q.rev!==p.rev)throw Error('Timeline changed. Reopen the project.');
          const book=journal(p);
          if(book.film)throw Error('Film terpandu memakai mutu tetap.');
          let finish=null;
          if(q.finish!==null)try{finish=checkFinish(q.finish)}catch{throw Error('Pengaturan mutu tidak dikenal.')}
          // Only what differs from the usual is kept.
          finish=finish&&Object.fromEntries(Object.entries(finish).filter(([k,v])=>k==='level'?v!=='high':v!==knobs[k]?.[2]));
          book.studio={...book.studio};if(finish&&Object.keys(finish).length)book.studio.finish=finish;else delete book.studio.finish;
          await (p.refs.length&&compileProject(lib,planProject(lib,p.refs,book)));
          return commit(p,p.refs,book);
        }
        // Who has a shadow. A person keeps the choice in every clip, unless only one is meant.
        case 'shades':{
          if(q.rev!==p.rev)throw Error('Timeline changed. Reopen the project.');
          const book=journal(p),refs=p.refs.slice(),who=q.name??null;let count=0;
          if(book.film)throw Error('Film terpandu memakai bayangan tetap.');
          if(who!==null&&typeof who!=='string')throw Error('Tokoh tidak dikenal.');
          if(q.set!==null)try{checkShades(q.set,'shades')}catch{throw Error('Pengaturan bayangan tidak dikenal.')}
          for(const [i,ref] of refs.entries()){
            const made=staged(pid,ref);
            if(!made||!styleOf(made.style).realm||q.index!==undefined&&i!==q.index||who!==null&&!made.actors.some(a=>a.name===who))continue;
            const {all,people={}}=made.shades??{},own=Object.fromEntries(Object.entries({...people,...(who!==null?{[who]:q.set}:{})}).filter(([,v])=>v&&Object.keys(v).length)),whole=who===null?q.set:all,shades={...(whole&&Object.keys(whole).length?{all:whole}:{}),...(Object.keys(own).length?{people:own}:{})};
            const item=get(ref),next=recast(item,{...made,shades:null},Object.keys(shades).length?{shades}:{}),saved=await lib.generate(item.id,next.scene);
            remember(pid,saved.ref,meta(pid,ref)?.title??item.id);stage(pid,saved.ref,next.made);refs[i]=saved.ref;count++;
          }
          if(!count)throw Error('Bayangan hanya bisa diatur pada adegan dengan pemain manusia.');
          await compileProject(lib,planProject(lib,refs,book));
          return commit(p,refs,book);
        }
        // The same street everywhere it appears: new buildings, colours or air for all its clips.
        case 'redecorate':{
          if(q.rev!==p.rev)throw Error('Timeline changed. Reopen the project.');
          const book=journal(p),refs=p.refs.slice(),home=refs[q.index]&&staged(pid,refs[q.index]);
          if(!home||!themeOf(home.style))throw Error('Pilih adegan dengan pemain manusia dulu.');
          const kindOf=made=>made.scenery?.kind??spotOf(made.place,themeOf(made.style)),change=readScenery(Object.fromEntries(['seed','mood','full','wall','accent','signs'].filter(k=>q[k]!==undefined).map(k=>[k,q[k]])));
          for(const [i,ref] of refs.entries()){
            const made=staged(pid,ref);
            if(!made||!themeOf(made.style)||kindOf(made)!==kindOf(home)||(made.scenery?.seed??1)!==(home.scenery?.seed??1))continue;
            const item=get(ref),next=recast(item,made,{scenery:{...made.scenery,kind:kindOf(made),...change}}),saved=await lib.generate(item.id,next.scene);
            remember(pid,saved.ref,meta(pid,ref)?.title??item.id);stage(pid,saved.ref,next.made);refs[i]=saved.ref;
          }
          await compileProject(lib,planProject(lib,refs,book));
          return commit(p,refs,book);
        }
        case 'studioRender':{
          const book=journal(p);
          if(!p.refs.length||p.rev!==q.rev)throw Error('Open the latest non-empty project before rendering.');
          if(book.film)throw Error('Film terpandu dirender dari Studio klasik.');
          const surface=fullHD[book.studio?.output??book.studio?.ratio??'16:9'];
          const plan=planProject(lib,p.refs,book);
          const compiled=await compileProject(lib,plan);
          if(compiled.shots.some(s=>!s.scene.graph))throw Error('Kartu PNG belum bisa diekspor di sini. Pakai Studio klasik.');
          // The sound follows the same shots, so it is made from the compiled cut.
          const wanted=Object.fromEntries(['music','ambience','voices'].map(k=>[k,q.sound===true?k!=='voices':!!q.sound?.[k]]));
          const clips=compiled.shots.map((s,i)=>({start:s.start,length:s.end-s.start,inset:s.in,via:s.via,dissolve:s.dissolve??0,made:staged(pid,s.ref)??{},text:book.shots[i].caption??''}));
          const take=q.sound?.narration===false?null:book.studio?.take;
          const speech=take?await takes.samples(take):null;
          const track=speech||Object.values(wanted).some(Boolean)?async()=>Buffer.from(toPCM(await soundtrack(clips,{...wanted,speech,pause:()=>new Promise(setImmediate)}))):undefined;
          return jobs.submit(pid,dir,output(pid),plan,compiled.total,{height:720,fps:30,quality:'Balanced',
            sound:track?'film':'silent',volume:18,surface:{width:surface[0],height:surface[1]}},undefined,p.rev,track);
        }
        case 'project':return {...p,book:journal(p),shots:p.refs.map(ref=>{
          const {id,scene}=get(ref);
          return {ref,title:id,variant:!!scene.parent,seconds:scene.params.seconds,...meta(pid,ref)};
        })};
        case 'search':{
          const query=q.query??'',kind=q.kind??'',skip=q.offset??0;
          if(typeof query!=='string'||query.length>128||!Number.isSafeInteger(skip)||skip<0)throw Error('Check your search.');
          // Page the Workbench index first. A broad query never loads the whole collection of thumbnails.
          const batch=db.prepare(`SELECT library.pid,ref,library.title,projects.title AS project
            FROM library JOIN projects ON projects.id=library.pid
            WHERE (? OR library.pid=?) ORDER BY library.rowid DESC LIMIT 101 OFFSET ?`).all(+!!q.all,pid,skip);
          const found=[],shelves=new Map();
          let used=0;
          try{
            for(const row of batch.slice(0,100)){
              if(!shelves.has(row.pid))shelves.set(row.pid,new SceneLibrary(locate(row.pid)));
              const {id,tags,kind:type,revision,parent,review}=shelves.get(row.pid).revisionSummary(row.ref);
              used++;
              if(review==='rejected'||kind&&kind!==type||
                ![row.title,id,row.project,revision,...tags].join(' ').toLowerCase().includes(query.toLowerCase()))continue;
              const {thumb}=meta(row.pid,row.ref);
              found.push({...row,thumb,id,tags,kind:type,revision,parent});
              if(found.length===24)break;
            }
          }finally{for(const s of shelves.values())s.close()}
          return {found,next:batch.length>used?skip+used:null};
        }
        case 'tags':{
          lib.review(q.ref,{tags:q.tags});
          return {};
        }
        case 'scene':{
          const item=get(q.ref),{scene}=item;
          const asset=await lib.asset(item.ref);
          const files=scene.graph?dependencies(scene).map(({hash,kind})=>[hash,kind,asset.get(hash).toString('base64')]):[];
          return {scene,files,image:scene.asset?asset.toString('base64'):null,fields:editor(scene),
            bridge:context(scene),revision:item.revision,tags:item.tags,source:scene.parent??null};
        }
        case 'thumb':{
          get(q.ref);
          if(typeof q.thumb!=='string'||q.thumb.length>54000||!/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(q.thumb))throw Error('Invalid thumbnail');
          db.prepare('UPDATE library SET thumb=? WHERE pid=? AND ref=?').run(q.thumb,pid,q.ref);return {};
        }
        case 'starter':{
          const saved=await run('generate',{id:key(),...starter(q.name)});
          return await append(saved,starters.find(s=>s[0]===q.name)[1]);
        }
        case 'new':{
          const id=key(),title=name(q.title);
          if(q.kind==='blank')return await append(await run('generate',{id,intent:{seconds:3,subjects:[
            {id:'title',kind:'shape',space:'2d',shape:'text',at:[640,375],props:{align:'center',color:'#e3ff70',text:title,size:58}}]}}),title);
          if(!['sphere','torus','box','icosahedron'].includes(q.kind))throw Error('Choose a shape.');
          return await append(await run('generate',{id,intent:{seconds:3,art:{look:q.look},controls:{speed:[.85,0,4,.05]},
            subjects:[{kind:'shape',shape:q.kind,id:'hero',at:[0,1.25,0],props:{color:q.color,metalness:.32,roughness:.3},
              actions:[{type:'spin',axis:'ry',rate:'speed'}]}],camera:{type:'perspective',x:1,y:2,z:5.4,ty:1.25}}}),title);
        }
        case 'upload':{
          const id=key(),file=join(dir,id+(q.png?'.png':'.tscene'));
          await writeFile(file,upload,{flag:'wx'});
          try{
            const item=q.png?await lib.card(id,file):await SceneLibrary.importPack(dir,file);
            return await append(item,q.png?'Image card':item.id);
          }finally{await unlink(file)}
        }
        case 'reuse':{
          const source=locate(q.from),other=new SceneLibrary(source);
          try{
            const item=await other.reuse(q.ref,dir);
            return await append(item,meta(q.from,item.ref)?.title??item.id);
          }finally{other.close()}
        }
        case 'arrange':{
          if(p.rev!==q.rev)throw Error('Timeline changed. Reopen the project.');
          const a=p.refs.slice(),i=q.index,book=journal(p);
          if(!Number.isInteger(i)||!a[i])throw Error('Select a scene.');
          const to=q.move==='place'?q.to:[1,-1].includes(q.move)?i+q.move:null;
          for(const list of [a,book.shots]){
            if(q.move==='copy')list.splice(i+1,0,list[i]);
            else if(q.move==='remove')list.splice(i,1);
            else if(Number.isInteger(to)&&to>=0&&to<list.length)list.splice(to,0,...list.splice(i,1));
            else throw Error('Cannot move this scene.');
          }
          return await timeline(p,lib,a,book);
        }
        case 'edit':{
          const item=get(q.ref),scene=change(item,q.edits);
          if(journal(p).film&&scene.params.seconds!==item.scene.params.seconds)throw Error('Keep this shot’s planned duration.');
          if(q.preview)return {scene};
          const saved=scene.graph?await lib.generate(item.id,scene,await lib.asset(q.ref)):lib.adapt(q.ref,{version:1,base:item.revision,set:scene.params});
          return await append(saved,meta(pid,q.ref)?.title??item.id,true);
        }
        case 'response':{
          const data=q.data;
          if(!data||typeof data!=='object')throw Error('Expected a JSON object.');
          if(data.base){
            const item=get(q.ref);
            if(data.base!==item.revision)throw Error('This patch belongs to a different revision. Copy fresh context.');
            const saved=lib.adapt(item.ref,data);
            return await append(saved,meta(pid,item.ref)?.title??item.id,true);
          }
          if(data.op&&data.op!=='generate'||data.version!==1||(!data.intent&&!data.scene)||data.intent?.imports)throw Error('Use version 1 with a standalone intent or scene. No imports.');
          const body=data.intent?{intent:data.intent}:{scene:data.scene};
          const result=await run('validate',body);
          if(!result.valid)throw Error(result.issues[0].message);
          return await append(await run('generate',{id:key(),...body}),'Chat scene');
        }
        case 'pieces':return lib.pieces({query:q.query??''});
        case 'promote':{
          const item=get(q.ref);
          if(q.recipe)return lib.promote(q.ref,{kind:'recipe',name:q.recipe,select:{name:q.recipe}});
          return lib.promote(item.ref,{kind:'geometry',name:name(q.node),select:{id:q.node}});
        }
        case 'build':{
          const {piece}=await lib.resolvePiece({digest:q.digest});
          const recipe=piece.kind==='recipe';
          const intent={seconds:3,art:{look:q.look},imports:[{as:'part',digest:piece.digest,kind:piece.kind}],
            subjects:[{id:'study',kind:recipe?'assembly':'piece',from:'part',values:q.values}]};
          if(recipe)intent.stage={order:['study'],view:'inspect'};
          return await append(await run('compose',{id:key(),intent}),piece.name);
        }
        case 'export':{
          const item=get(q.ref),file=join(output(pid),key()+(q.html?'.html':'.tscene'));
          if(q.html)await lib.render(item.ref,file,'interactive');else await lib.exportPack(item.ref,file);
          return {artifact:await register(file)};
        }
        case 'speechQuote':{
          const book=journal(p);
          if(!book.film||!Director.complete(book)||q.rev!==p.rev)throw Error('Tinjau versi terbaru.');
          return speech.quote(pid,p.rev,book);
        }
        case 'render':{
          if(!p.refs.length||p.rev!==q.rev)throw Error('Open the latest non-empty project before rendering.');
          const book=journal(p);
          if(q.single&&(!Number.isInteger(q.index)||!p.refs[q.index]))throw Error('Select a scene.');
          if(book.film&&!q.single){
            if(q.eleven&&(q.voice||q.narrate))throw Error('Pilih satu sumber narasi.');
            const voice=q.eleven?speech.consume(pid,p.rev,book,q.eleven):q.voice&&narration?.pid===pid?narration:q.narrate&&!q.voice?{lines:narrationPlan(book)}:undefined;
            if(q.voice&&!voice)throw Error('Pilih ulang berkas narasi.');
            const plans=await Film.reels(lib,p.refs,book);
            return jobs.submit(pid,dir,output(pid),plans,book.film.seconds*30,
              {height:720,fps:30,quality:'Balanced',essay:book.film.provider==='Essay',documentary:['Documentary','Essay'].includes(book.film.provider),sound:q.sound?'pad':'silent',volume:18},Film.filmSize(book.film.ratio,q.definition),p.rev,book.shots.map(s=>s.audio),voice);
          }
          const plan=planProject(lib,q.single?[p.refs[q.index]]:p.refs,q.single?{shots:[book.shots[q.index]]}:book);
          const {total}=await compileProject(lib,plan);
          return jobs.submit(pid,dir,output(pid),plan,total,q.settings);
        }
        default: throw Error('Unknown action.');
      }
    }finally{lib.close()}
  }
  return {action,async close(){await jobs.close();db.close()}};
}
