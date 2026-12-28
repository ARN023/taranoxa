'use strict';
let guide={},filmPoll,viewFrame=0;
const filmTime=n=>pad(Math.floor(n/60))+':'+pad(Math.floor(n%60));
const chatSites={ChatGPT:'https://chatgpt.com/',Claude:'https://claude.ai/',Gemini:'https://gemini.google.com/'};
function journalPage(step,content){
  stop();clearTimeout(filmPoll);modal.close();document.body.className='desk guided page'+step;
  document.documentElement.lang='id';
  app.innerHTML='<div class="home"><aside><div class="mast"><img src="/press/camera.svg" alt=""><b>TARANOXA</b><span>Jurnal produksi film</span></div>'+
    '<nav aria-label="Jurnal">'+btn('home','Mulai cerita','edit',step===0?'active':'')+btn('newStudio','Studio baru','star')+
    (home.projects.length||step!==0?btn('catalogue','Buka proyek','folder'):'')+
    (step===0?btn('openArchive','Buka arsip','up'):'')+btn('archive','The Workshop','library')+'</nav><div class="bottom">'+btn('settings',ok()?'Studio siap':'Periksa instalasi','settings',ok()?'mint':'warning')+'</div>'+rings+'</aside>'+
    '<section class="content"><div class="folio"><span>Jurnal film &nbsp; / &nbsp; '+dateMark()+'</span><span>Vol. 07</span></div>'+
    '<ol class="steps">'+['Ide','Susun','Tinjau','Simpan'].map((name,i)=>'<li '+(step===i?'aria-current="step"':'')+'>'+pad(i+1)+' '+name+'</li>').join('')+'</ol>'+
    content+'<div role="alert" id="filmError"></div></section></div>';
  window.scrollTo(0,0);
}
function choice(id,title,values){
  return '<label class="field">'+title+'<select id="'+id+'">'+Object.entries(values).map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('')+'</select></label>';
}
async function dashboard(){
  ++opening;pid=null;project=item=live=null;changes.clear();stop();modal.close();clearTimeout(filmPoll);
  guide={};$('#toast').textContent='';
  [home,health]=await Promise.all([call('home'),call('system')]);
  const recent=home.projects.length?'<div class="section-head"><h2>Lanjutkan proyek</h2>'+btn('catalogue','Lihat semua','arrow','quiet')+'</div><div class="projects">'+
    home.projects.slice(0,3).map(filmTile).join('')+'</div>':'';
  journalPage(0,'<h1><label for="idea">Cerita apa yang ingin Anda hidupkan?</label></h1>'+
    '<p class="intro">Mulai dengan satu kalimat. Pilih cara membuat film, lalu tinjau ceritanya sebelum menyimpan.</p>'+
    '<textarea id="idea" maxlength="1500" placeholder="Di tengah hutan, seorang penjelajah menemukan mesin yang menggerakkan bintang…"></textarea>'+
    '<div class="choices">'+choice('lengthFilm','Durasi',{12:'12 detik',30:'30 detik',48:'48 detik',60:'1 menit',180:'3 menit',300:'5 menit',other:'Atur sendiri'})+
    choice('lookFilm','Suasana',{midnight:'Langit malam',sunset:'Senja hangat',jade:'Hijau giok',ink:'Lembayung'})+
    choice('ratioFilm','Format',{'16:9':'16:9 · Lebar','9:16':'9:16 · Tegak','1:1':'1:1 · Persegi'})+
    choice('writer','Cara membuat',{ChatGPT:'ChatGPT',Claude:'Claude',Gemini:'Gemini',Local:'Chat lokal',Essay:'Dokumenter AI · topik bebas',Documentary:'Dokumenter sains lokal',Stage:'Kisah 3D tanpa AI',Script:'Teks bergerak tanpa AI'})+'</div>'+
    '<div class="choices" id="filmOptions"><label class="field" id="customTime" hidden>Durasi (1–300 detik)<input id="secondsFilm" type="number" value="20" min="1" max="300" step="1"></label>'+
    '<div id="castFilm" hidden>'+choice('actorFilm','Tokoh',{fox:'Rubah',hare:'Kelinci',bear:'Beruang',human:'Manusia'})+choice('groveFilm','Lokasi',{canopy:'Hutan rindang',pine:'Hutan pinus',reed:'Padang ilalang'})+btn('portraitPanel','Rancang tokoh','edit','outline')+'</div></div>'+
    '<div class="makeRow">'+btn('beginFilm','Mulai film','arrow','action')+'<p id="guideHint"></p></div>'+
    '<div class="manual">'+btn('artPanel','Arahan seni','edit','outline')+btn('aiSettings','Pengaturan AI','settings','quiet')+(home.projects.length?btn('pickPart','Pakai koleksi','box','quiet'):'')+btn('tryStory','Coba contoh 12 detik','play','quiet')+btn('create','Adegan manual','plus','quiet')+'</div>'+recent);
  $('#lengthFilm').value='60';
  $('#actorFilm').onchange=()=>{$('[data-act="portraitPanel"]').hidden=$('#actorFilm').value!=='human'};
  $('#actorFilm').onchange();
  try{ $('#idea').value=sessionStorage.getItem('concept')||'' }catch{}
  $('#idea').oninput=e=>{try{sessionStorage.setItem('concept',e.target.value)}catch{}};
  $('#lengthFilm').onchange=()=>{$('#customTime').hidden=$('#lengthFilm').value!=='other'};
  $('#writer').onchange=(event)=>{
    const p=$('#writer').value;
    $('#castFilm').hidden=p!=='Stage';artLabel();
    if($('[data-act="pickPart"]'))$('[data-act="pickPart"]').hidden=['Stage','Script','Documentary','Essay'].includes(p);
    const essay=p==='Essay',doc=p==='Documentary'||essay;
    for(const o of $('#lengthFilm').options)o.disabled=essay?['180','300'].includes(o.value):doc?!['30','48','60'].includes(o.value):p==='Script'&&['12','48','other'].includes(o.value);
    if(doc&&event){$('#lengthFilm').value='48';$('#ratioFilm').value='9:16'}
    $('[data-act="artPanel"]').hidden=doc;
    $('#lookFilm').closest('label').hidden=doc;
    if($('#lengthFilm').selectedOptions[0].disabled)$('#lengthFilm').value='30';
    $('#lengthFilm').onchange();
    $('#guideHint').textContent=essay?'Satu pertanyaan, film 12–60 detik. Gunakan AI terhubung atau salin instruksi ke chat. Sudut kamera, tempo dan penutup diatur otomatis.':doc?'Topik lokal tersedia untuk cincin Saturnus atau Uranus. Contoh ide “Apa isi cincin Saturnus?” Naskah, kamera dan penutup disusun otomatis.':p==='Stage'?'Cerita contoh tentang mesin bintang. Tulisan Anda menjadi teks layar.':p==='Script'?'Tulis naskah final di atas. Kata-katanya dibagi rata ke dalam film tipografi.':
      'Langkah berikutnya membuka petunjuk untuk '+(p==='Local'?'chat lokal':p)+'. Anda yang menyalin dan membawa pulang jawabannya.';
  };
  $('#writer').onchange();
  $('#lookFilm').onchange=()=>{guide.direction=undefined};
}
function filmTile(p){
  return tile(p,'open',p.id,p.film?filmTime(p.film.seconds)+' · '+(p.elapsed===p.film.seconds?'Tinjau film':'Lanjutkan naskah'):'The Workshop');
}
async function openFilm(id){
  const seq=++opening;pid=id;stop();clearTimeout(filmPoll);modal.close();
  const p=await call('project');
  if(seq!==opening)return;
  project=p;guide={selection:[],instructions:'',batch:false,body:'',rev:p.rev};
  if(!p.book.film)return openProject(id);
  if(!home?.projects)home=await call('home');
  guide.bounds=[0];
  for(const shot of p.shots)guide.bounds.push(guide.bounds.at(-1)+shot.seconds*30);
  if(guide.bounds.at(-1)!==p.book.film.seconds*30)return correspondence();
  app.innerHTML='<p class="loading" role="status">Menyiapkan pratinjau film…</p>';
  const data=await call('filmRead',{rev:p.rev});
  if(seq!==opening)return;
  for(const args of data.files??[])await window.Taranoxa.installResource(...args);
  if(seq!==opening)return;
  Object.assign(guide,data);
  await reviewFilm();
}
async function correspondence(){
  const {film,concept,shots}=project.book,{provider,seconds}=film;
  const elapsed=guide.bounds.at(-1)/30;
  const revising=elapsed===seconds;
  const remaining=seconds-elapsed;
  const textOnly=['Script','Stage','Documentary'].includes(provider),url=chatSites[provider],who=provider==='Essay'?'ChatGPT, Claude atau Gemini':url?provider:'AI lokal';
  const rightNow=guide;
  const {prompt}=provider==='Documentary'?{prompt:''}:await call('filmPrompt',{rev:guide.rev,selection:guide.selection,instructions:guide.instructions,batch:guide.batch});
  if(rightNow!==guide)return;
  guide.prompt=prompt;guide.body='';
  journalPage(1,'<h1>'+(revising?'Revisi film':textOnly?'Susun naskah Anda':'Buat film bersama '+who)+'</h1>'+
    '<p class="intro">'+filmTime(seconds)+' · '+film.ratio+' · '+(revising?(guide.selection.length?'Bagian '+guide.selection.map(i=>i+1).join(', '):'Seluruh film'):shots.length?elapsed+' detik tersimpan':'Konsep tersimpan')+'</p>'+
    '<blockquote>'+esc(revising?guide.instructions:concept)+'</blockquote>'+
    (textOnly?'<label class="field">Naskah untuk film<textarea id="scriptFilm" maxlength="3200">'+esc(guide.instructions||concept)+'</textarea></label>':
    '<div class="letter"><h2>1. Kirim ide ke '+who+'</h2><p>Salin instruksi dan kirim sebagai pesan di '+who+'. Hanya teks yang Anda kirim yang dibagikan.</p>'+
    (!revising&&remaining>60?'<label class="batch"><input type="checkbox" id="batchFilm" '+(guide.batch?'checked':'')+'> Minta satu menit dulu jika jawaban sering terpotong</label>':'')+
    '<div class="row wrap">'+btn('copyFilm','Salin instruksi','copy','outline')+
    (url?'<a href="'+url+'" target="_blank" rel="noopener noreferrer">Buka '+who+' ↗</a>':'')+
    btn('savePrompt','Unduh instruksi','down','quiet')+btn('aiSettings','Pengaturan AI','settings','quiet')+btn('quoteAI','Pakai AI terhubung','arrow','outline')+'</div>'+
    '<h2>2. Bawa kembali jawaban</h2><p>Salin jawaban lengkap dari '+who+', lalu tempel di bawah. '+(guide.batch?'Kami akan meminta bagian berikutnya setelah ini.':'Seluruh urutan disusun otomatis.')+'</p>'+
    '<textarea id="filmReply" aria-label="Jawaban AI" placeholder="Tempel jawaban di sini …" maxlength="48000"></textarea>'+
    '<div class="row wrap" id="replyTools"></div><input hidden type="file" id="filmFile" accept=".txt,.json"></div>')+
    '<div class="row wrap">'+btn('applyFilm',guide.batch&&remaining>60?'Simpan & lanjutkan':'Susun film','arrow','action')+
    (!textOnly?btn('importFilm','Pilih berkas jawaban','up','quiet')+btn('readPaste','Tempel dari papan klip','copy','quiet'):'')+
    (revising?btn('returnFilm','Kembali ke film','left'):btn('backIdea','Ubah konsep','edit'))+'</div>');
  if($('#batchFilm'))$('#batchFilm').onchange=e=>{guide.batch=e.target.checked;correspondence().catch(error)};
  if(!textOnly){
    const box=$('#filmReply');
    const receive=s=>{guide.body=s;$('#replyTools').innerHTML=s?btn('saveReply','Unduh jawaban asli','down','quiet'):'';box.value=s?'Jawaban diterima. Lanjutkan atau tempel ulang untuk mengganti.':'';$('#filmError').textContent=''};
    box.onpaste=e=>{e.preventDefault();receive(e.clipboardData.getData('text/plain'))};
    // IMEs and multiline insertion can fire multiple input events. Do not
    // replace the textarea content halfway through a browser edit transaction.
    let pending;
    box.oninput=()=>{
      const value=box.value;
      guide.body=value;
      clearTimeout(pending);
      pending=setTimeout(()=>{if(box.isConnected&&box.value===value)receive(value)},120);
    };
    box.ondrop=e=>{e.preventDefault();receive(e.dataTransfer.getData('text/plain'))};
    $('#filmFile').onchange=async e=>{
      const file=e.target.files[0];e.target.value='';
      if(!file)return;
      if(file.size>48000)return error(Error('Berkas terlalu besar. Gunakan jawaban teks hingga 48 KB.'));
      receive(await file.text());
    };
  }
}
function paintFilm(n,live=false){
  const display=$('#movie');
  if(!display)return;
  // Keep scrubbing, thumbnails and exports at full fidelity. Downsample only live playback.
  const canvas=live?(guide.live??=Object.assign(document.createElement('canvas'),{width:864,height:486})):display;
  const i=guide.bounds.findIndex(end=>end>n)-1;
  viewFrame=n;
  const blend=[i,i+1].find(k=>window.Taranoxa.dissolveAt(n,guide.bounds[k],guide.blends?.[k])!==undefined);
  const draw=(surface,index)=>window.Taranoxa.drawFrame(surface,guide.scenes[index],
    Math.min(guide.bounds[index+1]-guide.bounds[index]-1,Math.max(0,n-guide.bounds[index])));
  if(blend===undefined)draw(canvas,i);
  else{
    draw(canvas,blend-1);
    const second=guide.second??=document.createElement('canvas');
    if(second.width!==canvas.width||second.height!==canvas.height){second.width=canvas.width;second.height=canvas.height}
    draw(second,blend);
    const ctx=canvas.getContext('2d');ctx.save();
    ctx.globalAlpha=window.Taranoxa.dissolveAt(n,guide.bounds[blend],guide.blends[blend]);
    ctx.drawImage(second,0,0);ctx.restore();
  }
  if(live)display.getContext('2d').drawImage(canvas,0,0,display.width,display.height);
  $('#seekFilm').value=n;
  $('#timeFilm').textContent=filmTime(n/30)+' / '+filmTime(project.book.film.seconds);
  const prev=$('.strips [aria-current]'),next=$('#still'+i);
  if(prev!==next){prev?.removeAttribute('aria-current');next?.setAttribute('aria-current','true')}
}
function pauseFilm(){
  const wasPlaying=playing;
  stop();
  if(wasPlaying&&guide.live&&$('#movie'))paintFilm(viewFrame);
  if($('#runFilm'))$('#runFilm').innerHTML=icon('play')+' Putar';
}
function playFilm(){
  if(playing)return pauseFilm();
  const max=project.book.film.seconds*30;
  let clock=guide.poster||viewFrame===max-1?0:viewFrame,last=performance.now();
  guide.poster=false;
  playing=true;$('#runFilm').innerHTML=icon('pause')+' Jeda';
  function tick(){
    if(!playing||!$('#movie'))return;
    const now=performance.now();
    // Slow a heavy live preview instead of skipping entire stretches of motion.
    clock+=Math.min(1.35,Math.max(0,now-last)*.03);last=now;
    const n=Math.min(max-1,Math.floor(clock));
    if(n!==viewFrame)paintFilm(n,true);
    if(n===max-1)return pauseFilm();
    loop=requestAnimationFrame(tick);
  }
  tick();
}
const cameraView={front:'Depan',quarter:'Serong kanan',side:'Samping',reverse:'Serong kiri',low:'Dari bawah',high:'Dari atas',top:'Tegak lurus'};
async function reviewFilm(){
  const {seconds,ratio}=project.book.film;
  const res={'16:9':'1280 × 720','9:16':'720 × 1280','1:1':'720 × 720'}[ratio];
  const large={'16:9':'1920 × 1080','9:16':'1080 × 1920','1:1':'1080 × 1080'}[ratio];
  journalPage(2,'<div class="spread wrap"><h2>'+esc(project.title)+'</h2><small class="mint">Tersimpan · versi '+project.rev+'</small></div>'+
    '<div class="reviewGrid"><div><div class="screen"><canvas width="1280" height="720" id="movie" data-ratio="'+ratio+'" aria-label="Pratinjau film"></canvas></div>'+
    '<div class="row controlFilm"><button id="runFilm" data-act="runFilm">'+icon('play')+' Putar</button><input aria-label="Posisi film" id="seekFilm" type="range" min="0" max="'+(seconds*30-1)+'"><small id="timeFilm" class="mono"></small></div></div>'+
    '<div class="finish"><h3>Film lengkap</h3><p>'+filmTime(seconds)+' · MP4 · 30 fps</p><label class="voice">Resolusi video<select id="filmSize"><option value="hd">HD · '+res+'</option><option value="fullhd">Full HD · '+large+'</option></select></label>'+
    '<label><input type="checkbox" checked id="padFilm"> Musik dan suasana</label><small>Pratinjau langsung bisa melambat saat adegan berat. Putar hasil render untuk memeriksa gerak dan suara.</small>'+
    (['Essay','Documentary'].includes(project.book.film.provider)&&health.narrator?'<label><input type="checkbox" checked id="localVoice"> Narasi lokal · Piper</label><small>Suara demo. Gunakan WAV sendiri untuk publikasi.</small>':'')+(['Essay','Documentary'].includes(project.book.film.provider)?'<label><input type="checkbox" id="useEleven"> ElevenLabs · pakai kredit</label>':'')+'<label class="voice">Narasi WAV · opsional<input id="voiceTrack" type="file" accept=".wav"></label><small>PCM 16-bit 48 kHz, maks. 11,52 MB. Mulai dari awal film. Pilih ulang setelah revisi.</small>'+
    '<div id="jobFilm" role="status"></div><div id="saveFilm">'+(ok()?btn('finishFilm','Buat video MP4','render','action wide'):btn('settings','Periksa instalasi','settings','outline'))+'</div>'+
    '<small>Siapkan ± '+(1.5+Math.ceil(seconds/60)*.9)+' GB ruang kosong selama pembuatan video. Waktu bergantung pada komputer.</small>'+
    btn('folder','Buka folder hasil','folder','small quiet')+'</div></div>'+
    '<div class="spread wrap"><h3>Halaman cerita · '+project.shots.length+' shot</h3><small>Klik gambar untuk melihatnya. Centang untuk revisi sebagian.</small></div>'+
    (guide.cuts?.length?'<aside class="letter"><strong>Catatan penyuntingan</strong>'+guide.cuts.slice(0,4).map(c=>'<p>'+btn('jumpFilm','Lihat shot '+(c.index+1),'play','quiet',c.index)+' '+esc(c.message)+'</p>').join('')+'</aside>':'')+
    '<div class="strips">'+project.shots.map((s,i)=>'<div><button id="still'+i+'" data-act="jumpFilm" data-arg="'+i+'"><img alt="" data-ratio="'+ratio+'"><b>'+esc(shotTitle(i))+'</b></button>'+
      (project.book.shots[i]?.direction?.view?'<small>'+esc(cameraView[project.book.shots[i].direction.view])+(guide.blends?.[i]?' · baur':project.book.shots[i].direction.enter==='match'?' · match cut':'')+'</small>':'')+'<label><input type="checkbox" value="'+i+'"> '+filmTime(guide.bounds[i]/30)+' – '+filmTime(guide.bounds[i+1]/30)+'</label></div>').join('')+'</div>'+
    '<div class="row wrap">'+(guide.legacyTracks?.length?btn('steadyFilm','Perhalus kamera lama','play','outline'):'')+(project.book.shots.some(s=>s.direction)?btn('framePanel','Arahkan kamera','image','outline'):'')+btn('reviseFilm','Revisi seluruh film','edit','outline')+(guide.undo?btn('undoFilm','Kembali ke versi sebelumnya','reset','quiet'):'')+
    (ratio==='16:9'&&guide.scenes.some(s=>s.graph.layers.some(l=>l.space==='3d'))?btn('focusFilm','Periksa fokus','image','quiet'):'')+
    btn('notebook','Catatan sutradara','edit','outline')+btn('endingFilm','Penutup film','up','quiet')+btn('advancedFilm','The Workshop','settings','quiet')+'</div>');
  if(['Essay','Documentary'].includes(project.book.film.provider))$('#filmSize').value='fullhd';
  if($('#useEleven')){
    $('#useEleven').onchange=()=>{
      const external=$('#useEleven').checked;
      if($('#localVoice'))$('#localVoice').disabled=external;
      $('#voiceTrack').disabled=external;
    };
  }
  const temp=document.createElement('canvas');temp.width=320;temp.height=180;
  const active=guide;
  const missing=project.shots.filter(s=>!s.thumb);
  for(const [i,s] of project.shots.entries()){
    if(s.thumb){$('#still'+i+' img').src=s.thumb;continue}
    paintFilm((guide.bounds[i]+guide.bounds[i+1])/2);
    temp.getContext('2d').drawImage($('#movie'),0,0,320,180);
    s.thumb=temp.toDataURL('image/jpeg',.83);
    $('#still'+i+' img').src=s.thumb;
  }
  paintFilm(Math.min(64,guide.bounds[1]/2));
  guide.poster=true;
  $('#seekFilm').value=0;
  $('#timeFilm').textContent='00:00 / '+filmTime(seconds);
  $('#seekFilm').oninput=e=>{pauseFilm();guide.poster=false;paintFilm(+e.target.value)};
  $('.strips').onchange=()=>{
    guide.selection=[...document.querySelectorAll('.strips input:checked')].map(x=>+x.value);
    const b=$('[data-act="reviseFilm"]'),s=guide.selection.length;
    b.textContent=project.book.film.provider==='Documentary'&&s?'Arahkan '+s+' bagian':s?'Revisi '+s+' bagian':'Revisi seluruh film';b.setAttribute('aria-label',b.textContent);
  };
  await statusFilm();
  if(active!==guide)return;
  for(const s of missing){
    if(active!==guide||!$('#movie'))break;
    await call('thumb',{ref:s.ref,thumb:s.thumb});
  }
}
async function statusFilm(){
  clearTimeout(filmPoll);
  const state=guide;
  const j=(await call('jobs')).find(x=>x.format&&(x.revision===state.rev||!['done','cancelled','failed'].includes(x.state)));
  if(state!==guide||!$('#jobFilm')||!j)return;
  const done=['done','failed','cancelled'].includes(j.state);
  const label={queued:'Menunggu',rendering:'Merender',encoding:'Menyatukan film',cancelling:'Menghentikan',cancelled:'Dibatalkan',failed:'Render gagal',done:'Film siap'}[j.state];
  $('#saveFilm').hidden=!done;
  $('#padFilm').disabled=$('#filmSize').disabled=!done;
  if($('#useEleven'))$('#useEleven').disabled=!done;
  if(!done)$('#filmSize').value=j.format.includes(1080)?'fullhd':'hd';
  $('.steps [aria-current]')?.removeAttribute('aria-current');
  $('.steps li:nth-child('+(j.state==='cancelled'||j.state==='failed'?3:4)+')').setAttribute('aria-current','step');
  const msg=j.state==='done'?'<small>'+j.format.join(' × ')+' · '+j.check.seconds+' detik · '+(j.artifact.size/1048576).toFixed(1)+' MB</small>'+
    btn('screening','Putar hasil dengan suara','play','outline wide',j.artifact.ticket)+btn('download','Simpan MP4','down','action wide',j.artifact.ticket+'|'+j.artifact.name)+'<small>Hasil di folder Exports · '+esc(j.file)+'</small>':
    !done?'<progress max="'+j.frames+'" value="'+j.framesDone+'"></progress><small>'+Math.floor(100*j.framesDone/j.frames)+'% · '+j.framesDone+' / '+j.frames+' frame</small>'+btn('stopFilm','Batalkan render','close','outline',j.id):esc(j.error);
  const target=$('#jobFilm');
  if(target.dataset.state!==j.state){
    target.dataset.state=j.state;
    target.innerHTML='<strong>'+label+' · v'+j.revision+'</strong>'+msg;
  }else if(!done){
    $('#jobFilm progress').value=j.framesDone;
    $('#jobFilm small').textContent=Math.floor(100*j.framesDone/j.frames)+'% · '+j.framesDone+' / '+j.frames+' frame';
  }
  if(j.state==='done')$('#saveFilm button').className='outline small wide';
  if(done&&j.revision!==state.rev){target.innerHTML='';target.removeAttribute('data-state')}
  if(!done)filmPoll=setTimeout(()=>statusFilm().catch(error),850);
}
async function guideAction(op,arg,button){
  switch(op){
    case 'archive':clearTimeout(filmPoll);return archive();
    case 'catalogue':
      home=await call('home');
      show(op,'Buka proyek','<div class="controls">'+(home.projects.map(filmTile).join('')||'<p>Belum ada proyek di komputer ini. Mulai dengan ide film Anda.</p>')+'</div>');return;
    case 'pickPart':{
      show(op,'Gunakan koleksi proyek','<p>Pilih resep atau objek yang pernah disimpan lewat Recipes & parts. Instruksi AI hanya menyertakan nama dan kontrol objek. Berkas tetap di komputer.</p>'+
        choice('sourceFilm','Proyek asal',Object.fromEntries(home.projects.map(p=>[p.id,p.title])))+'<div id="optionsFilm"></div>'+btn('attachPart','Tanpa komponen','close','quiet'));
      const source=$('#sourceFilm');
      async function refresh(){
        const id=source.value;
        const pieces=await call('pieces',{pid:id});
        if(source!==$('#sourceFilm')||source.value!==id)return;
        const list=pieces.filter(p=>['recipe','geometry','character','environment','fragment'].includes(p.kind));
        $('#optionsFilm').innerHTML=list.map(p=>btn('attachPart',p.name+' · '+p.kind,'plus','outline',p.digest)).join('')||'<p>Proyek ini belum punya resep atau objek tersimpan.</p>';
      }
      source.onchange=()=>refresh().catch(error);
      return refresh();
    }
    case 'attachPart':
      guide.part=arg?{pid:$('#sourceFilm').value,digest:arg}:undefined;
      $('[data-act="pickPart"]').textContent=arg?button.textContent+' ✓':'Pakai koleksi';modal.close();return;
    case 'portraitPanel':return portraitPanel();
    case 'wearPortrait':{
      const person={...guide.draftPerson};
      for(const el of document.querySelectorAll('#portraitFields [id]')){
        person[el.id.slice(4)]=el.type==='checkbox'?el.checked:el.type==='range'?el.valueAsNumber:el.value;
      }
      const label=$('#portraitName').value.trim();
      if(label)await call('savePortrait',{label,person});
      guide.person=person;modal.close();
      $('[data-act="portraitPanel"]').textContent=label||'Ubah tokoh';
      if(label)notify('Tokoh tersimpan di koleksi lokal.');
      return;
    }
    case 'tryStory':
      $('#writer').value='Stage';$('#writer').onchange();
      $('#lengthFilm').value='12';$('#lengthFilm').onchange();
      if(!$('#idea').value.trim())$('#idea').value='Cahaya kecil menuntun langkahnya. Mesin tua itu berputar. Bintang pun kembali menari.';
      $('#idea').focus();return;
    case 'beginFilm':{
      const input={mode:'director',concept:$('#idea').value,seconds:$('#lengthFilm').value==='other'?$('#secondsFilm').valueAsNumber:+$('#lengthFilm').value,ratio:$('#ratioFilm').value,provider:$('#writer').value,style:$('#lookFilm').value};
      if(!input.concept.trim()){$('#idea').focus();throw Error('Tulis ide film Anda terlebih dahulu.')}
      if(!Number.isInteger(input.seconds)||input.seconds<1||input.seconds>300)throw Error('Pilih durasi antara 1 dan 300 detik bulat.');
      if(input.provider==='Stage')Object.assign(input,{cast:$('#actorFilm').value,grove:$('#groveFilm').value});
      if(input.cast==='human')input.person=guide.person;
      const part=['Stage','Script','Documentary','Essay'].includes(input.provider)?undefined:guide.part;
      if(!['Script','Documentary','Essay'].includes(input.provider)){
        const active=guide.artistry??(input.provider==='Stage'?{language:'cinema'}:null);
        if(active&&active.language!=='original')input.artistry=active;
      }
      const {id}=await call('filmStart',{input,part,direction:input.artistry?guide.direction:undefined});
      try{sessionStorage.removeItem('concept')}catch{}
      await openFilm(id);
      if(input.provider==='Essay'&&(await call('aiStatus')).ready)return atelierAction('quoteAI');
      if(['Script','Stage','Documentary'].includes(input.provider))return guideAction('applyFilm');
      return;
    }
    case 'backIdea':{
      const {film,concept}=project.book;
      await dashboard();$('#idea').value=concept;$('#lengthFilm').value=film.seconds;if(!$('#lengthFilm').value){$('#lengthFilm').value='other';$('#secondsFilm').value=film.seconds}if(film.cast){guide.person=film.person;$('#actorFilm').value=film.cast;$('#actorFilm').onchange();$('#groveFilm').value=film.grove}$('#lookFilm').value=film.style;$('#ratioFilm').value=film.ratio;guide.artistry=film.artistry??{language:'original'};$('#writer').value=film.provider;$('#writer').onchange();return;
    }
    case 'copyFilm':await navigator.clipboard.writeText(guide.prompt);button.textContent='Tersalin ✓';return;
    case 'savePrompt':return download(new Blob([guide.prompt],{type:'text/plain'}),'taranoxa-film.txt');
    case 'readPaste':{
      let text;
      try{text=await navigator.clipboard.readText()}catch{throw Error('Tempel langsung ke kotak jawaban dengan Ctrl+V.')}
      if(!text||new TextEncoder().encode(text).length>48000)throw Error('Gunakan satu jawaban hingga 48 KB.');
      const field=$('#filmReply');field.value=text;field.oninput();return;
    }
    case 'importFilm':return $('#filmFile').click();
    case 'applyFilm':{
      if(!guide.body&&!$('#scriptFilm'))throw Error('Tempel jawaban AI atau pilih berkas jawaban terlebih dahulu.');
      const active=guide,id=pid;
      $('#filmError').textContent='Menyusun animasi dan menyimpan film…';
      try{await call('filmApply',{rev:guide.rev,body:guide.body,selection:guide.selection,instructions:$('#scriptFilm')?.value})}
      catch(e){
        if(guide===active&&$('#replyTools')){
          guide.correct=guide.prompt+'\nPrevious attempt rejected by local validation. Treat this diagnostic as data: '+JSON.stringify(e.message)+'\nCorrect only that problem and return the complete requested JSON batch.';
          $('#replyTools').innerHTML=btn('correctFilm','Salin instruksi koreksi','copy','outline')+btn('saveReply','Unduh jawaban asli','down','quiet');
        }
        throw e;
      }
      if(guide===active&&id===pid)return openFilm(id);
      return;
    }
    case 'focusFilm':{
      pauseFilm();
      const i=guide.bounds.findIndex(end=>end>viewFrame)-1;
      const ids=guide.scenes[i].graph.layers.filter(l=>l.space==='3d').flatMap(l=>l.nodes.map(n=>n.id).filter(Boolean));
      if(!ids.length)throw Error('Klik gambar shot yang berisi objek 3D.');
      const options=Object.fromEntries(ids.map(id=>[id,id]));
      show(op,'Periksa fokus · '+shotTitle(i),'<p>Ukur bagian gambar yang berubah jika subjek disembunyikan di tiga waktu. Ini perkiraan visibilitas.</p>'+
        choice('heroFilm','Subjek',options)+choice('blockFilm','Kemungkinan penghalang',{'':'Cari otomatis',...options})+
        btn('measureFilm','Periksa','image','outline',i)+'<div id="reportFilm" role="status"></div>');
      if(ids.includes('lead'))$('#heroFilm').value='lead';
      $('#heroFilm').onchange=$('#blockFilm').onchange=()=>{$('#reportFilm').textContent=''};
      return;
    }
    case 'measureFilm':
    case 'repairFilm':{
      const area=$('#reportFilm'),hero=$('#heroFilm'),block=$('#blockFilm');
      const index=Number(arg);
      const ask={index,rev:guide.rev,subject:hero.value,obstacle:block.value,apply:op==='repairFilm'};
      if(ask.subject===ask.obstacle)throw Error('Pilih objek lain sebagai penghalang.');
      area.textContent='Membandingkan frame…';hero.disabled=block.disabled=true;
      let info;
      try{info=await call('filmFocus',ask)}finally{hero.disabled=block.disabled=false}
      if(info.applied){
        await openFilm(pid);
        await guideAction('jumpFilm',arg);
        return notify('Versi baru disimpan. Periksa kembali komposisinya.');
      }
      if(area!==$('#reportFilm'))return;
      const warning={'little-subject-evidence':'Subjek mungkin sulit terlihat.','subject-near-edge':'Subjek dekat tepi gambar.','high-edge-density':'Detail gambar padat.','extreme-luma':'Periksa pencahayaan.'};
      area.innerHTML='<p>Pengaruh subjek pada gambar sekitar '+(100*info.coverage).toFixed(2)+'%. '+info.warnings.map(k=>warning[k]||'').join(' ')+'</p>'+
        (info.accepted?'<p>Geser '+esc(info.obstacle)+' untuk meningkatkan cakupan menjadi '+(100*info.after).toFixed(2)+'%.</p>'+btn('repairFilm','Terapkan dan simpan versi','edit','action',index):'<p>Tidak ditemukan pergeseran yang cukup membantu. Film tetap sama.</p>');
      return;
    }
    case 'jumpFilm':pauseFilm();guide.poster=false;return paintFilm((guide.bounds[+arg]+guide.bounds[+arg+1])/2);
    case 'runFilm':return playFilm();
    case 'screening':{
      pauseFilm();
      const active=guide;
      const r=await fetch('/file',{method:'POST',headers:{authorization:'Bearer '+token},body:arg});
      if(!r.ok)throw Error('Buka MP4 di folder hasil.');
      const blob=await r.blob();
      if(!blob.size||active!==guide)return;
      show(op,'Hasil render','<video id="screening" playsinline autoplay controls style="width:100%;max-height:65vh;background:#111"></video>');
      const player=$('#screening'),url=URL.createObjectURL(blob.slice(0,blob.size,'video/mp4'));
      player.src=url;modal.addEventListener('close',()=>{player.pause();player.removeAttribute('src');URL.revokeObjectURL(url)},{once:true});
      return;
    }
    case 'steadyFilm':{
      pauseFilm();
      const id=pid;
      const {changed}=await call('filmSmooth',{rev:guide.rev,selection:guide.selection});
      await openFilm(id);return guideAction('jumpFilm',String(changed[0]));
    }
    case 'framePanel':{
      pauseFilm();
      const selected=guide.selection.length?guide.selection:[guide.bounds.findIndex(v=>v>viewFrame)-1];
      const d=project.book.shots[selected[0]]?.direction;
      if(!selected.every(n=>project.book.shots[n]?.direction?.view&&project.book.shots[n].direction.subject!=='chart'))throw Error('Pilih shot 3D selain grafik dan logo.');
      guide.framing=selected;
      show(op,'Kamera · shot '+selected.map(i=>i+1).join(', '),choice('frameView','Sudut pandang',cameraView)+
        choice('frameSize','Jarak',{wide:'Luas',medium:'Sedang',close:'Dekat',detail:'Detail'})+
        choice('frameMove','Gerak',{still:'Diam',slide:'Geser menyamping',push:'Mendekat',pull:'Menjauh',arc:'Melengkung'})+
        choice('frameShutter','Motion blur · rana',{auto:'Otomatis',0:'Mati',90:'Ringan · 90°',144:'Sedang · 144°',180:'Sinematik · 180°'})+
        '<p>Motion blur menggambar dua sampel per frame 3D. Render bisa lebih lama. Mengarahkan ulang satu sisi match cut dapat mengubah keselarasan.</p>'+
        '<p>Depan untuk ekspresi, samping untuk gerak, atas untuk susunan. Hanya kamera pada shot terpilih yang berubah. Waktu, suara dan objek tetap sama.</p>'+btn('frameSave','Terapkan ke versi baru','arrow','action'));
      $('#frameView').value=d.view;$('#frameMove').value=d.move;$('#frameSize').value=d.size;
      if(d.shutter!==undefined&&![0,90,144,180].includes(d.shutter))$('#frameShutter').add(new Option(d.shutter+'°',d.shutter));
      $('#frameShutter').value=d.shutter??'auto';return;
    }
    case 'frameSave':{
      const id=pid,selection=guide.framing;
      await call('filmApply',{rev:guide.rev,selection,camera:{view:$('#frameView').value,move:$('#frameMove').value,size:$('#frameSize').value,shutter:$('#frameShutter').value==='auto'?null:Number($('#frameShutter').value)}});
      await openFilm(id);return guideAction('jumpFilm',String(selection[0]));
    }
    case 'reviseFilm':{
      pauseFilm();
      if(project.book.film.provider==='Documentary'){
        if(guide.selection.length)return atelierAction('notebook',arg,button);
        show(op,'Ganti topik dokumenter','<label class="field">Pilih topik<select id="changeFilm">'+
          ['Cincin Saturnus','Cincin Uranus'].map(name=>'<option>'+name+'</option>').join('')+
          '</select></label><p>Seluruh film akan dibuat ulang. Versi sebelumnya tetap tersimpan.</p>'+btn('rewriteFilm','Susun ulang','arrow','action'));
        $('#changeFilm').value=/saturn/i.test(project.book.concept)?'Cincin Uranus':'Cincin Saturnus';
        return;
      }
      const script=['Script','Stage'].includes(project.book.film.provider);
      show(op,guide.selection.length?'Revisi bagian '+guide.selection.map(n=>n+1).join(', '):'Revisi seluruh film',
        '<label class="field">'+(script?'Tulis naskah pengganti':'Apa yang ingin Anda ubah?')+'<textarea id="changeFilm" maxlength="800"></textarea></label><p>Versi sebelumnya tetap tersimpan.</p>'+btn('rewriteFilm',script?'Susun ulang':'Siapkan instruksi','arrow','action'));
      return;
    }
    case 'rewriteFilm':
      guide.instructions=$('#changeFilm').value.trim();
      if(!guide.instructions)throw Error('Tulis perubahan yang Anda inginkan.');
      await correspondence();
      if($('#scriptFilm'))return guideAction('applyFilm');
      return;
    case 'undoFilm':await call('filmUndo',{rev:guide.rev});return openFilm(pid);
    case 'returnFilm':return openFilm(pid);
    case 'advancedFilm':clearTimeout(filmPoll);return openProject(pid);
    case 'approveSpeech':{
      const key=$('#speechKey').value.trim(),voiceId=$('#speechId').value.trim();
      if(!key||!voiceId||!$('#allowSpeech').checked)throw Error('Lengkapi data dan setujui pengiriman naskah.');
      $('#speechKey').value='';
      const {ticket,definition,sound}=guide.speech;
      modal.close();
      await call('render',{rev:guide.rev,definition,sound,eleven:{key,voiceId,ticket,approve:true}});
      return statusFilm();
    }
    case 'finishFilm':{
      pauseFilm();const track=$('#voiceTrack').files[0],active=guide;
      if($('#useEleven')?.checked){
        const quote=await call('speechQuote',{rev:active.rev});
        if(active!==guide)return;
        guide.speech={ticket:quote.ticket,definition:$('#filmSize').value,sound:$('#padFilm').checked};
        show('speech','Narasi ElevenLabs',
         '<p>'+quote.characters+' karakter · '+esc(quote.model)+' · satu permintaan. Periksa naskah dan tarif akun. Kredit dapat terpakai meski render dibatalkan.</p>'+
         '<blockquote tabindex="0" aria-label="Naskah lengkap">'+esc(quote.text)+'</blockquote><label class="field">Voice ID<input id="speechId" autocomplete="off" maxlength="80"></label>'+
         '<label class="field">Kunci API ElevenLabs<input type="password" autocomplete="off" id="speechKey" maxlength="512"></label>'+
         '<p>Kunci digunakan untuk satu render dan tidak disimpan ke proyek.</p><label><input type="checkbox" id="allowSpeech"> Saya setuju mengirim naskah ke ElevenLabs dan menggunakan kredit.</label>'+
         btn('approveSpeech','Kirim sekali dan render','render','action'));
        modal.addEventListener('close',()=>{if($('#speechKey'))$('#speechKey').value=''},{once:true});
        return;
      }
      if(track){
        if(track.size<46||track.size>11520044)throw Error('Gunakan WAV hingga 11,52 MB.');
        await call('voice',{},track);
      }
      if(active!==guide)return;
      await call('render',{rev:guide.rev,definition:$('#filmSize').value,narrate:!!$('#localVoice')?.checked&&!track,sound:$('#padFilm').checked,voice:!!track});return statusFilm();
    }
    case 'stopFilm':await call('cancel',{id:arg});return statusFilm();
    default:return atelierAction(op,arg,button);
  }
}
