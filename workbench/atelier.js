'use strict';
const languages={cinema:'Sinematik',paper:'Buku kertas',diagram:'Diagram ruang',original:'Arahan asli'};
const moods={wonder:'Takjub',solitude:'Sunyi',suspense:'Tegang',gentle:'Lembut'};
const forms={story:'Cerita',explain:'Penjelasan',portrait:'Potret objek'};
const details={balanced:'Standar',light:'Draf cepat',film:'Sinematik · lebih berat'};
function artLabel(){
  const profile=guide.artistry;
  const lang=profile?.language??($('#writer').value==='Stage'?'cinema':'original');
  const b=$('[data-act="artPanel"]');
  b.hidden=$('#writer').value==='Script';
  b.textContent='Arahan seni · '+languages[lang]+(lang==='original'?'':' · '+moods[profile?.mood??'wonder']);
  b.title=b.textContent;b.setAttribute('aria-label',b.title);
}
async function artPanel(){
  const options=await call('directions');
  const active=guide.artistry??{language:$('#writer').value==='Stage'?'cinema':'original'};
  show('artPanel','Arahan seni',
    '<p>Pilih bagaimana penonton melihat cerita Anda. Arahan asli mempertahankan gaya dari naskah atau AI.</p>'+
    '<div class="atelier">'+choice('artLanguage','Bahasa visual',languages)+choice('artMood','Emosi',moods)+
    choice('artForm','Tujuan',forms)+choice('artDetail','Detail lingkungan',details)+'</div>'+
    '<p id="artHint"></p>'+btn('useArt','Gunakan arahan','star','action')+
    (options.length?'<h3>Koleksi pribadi</h3><p>Profil awal dan palet dari proyek sebelumnya. Hanya di komputer ini.</p>'+
    options.map((r,i)=>btn('reuseArt',r.label+' · '+languages[r.settings.artistry.language]+' · v'+r.rev,'copy','outline',i)).join(''):''));
  guide.options=options;
  for(const k of ['Language','Mood','Form','Detail'])if(active[k.toLowerCase()])$('#art'+k).value=active[k.toLowerCase()];
  $('#artLanguage').onchange=()=>{
    const lang=$('#artLanguage').value;
    for(const id of ['Mood','Form','Detail'])$('#art'+id).disabled=lang==='original';
    $('#artHint').textContent=({cinema:'Perspektif dan gerak kamera mengikuti aksi.',diagram:'Tampak miring ortografis untuk membaca hubungan antarbagian.',
      paper:'Pepohonan pipih, warna matte, kamera depan.',original:'Tanpa tambahan artistik lokal.'})[lang]+' Pengaruh paling jelas pada adegan 3D.';
  };
  $('#artLanguage').onchange();
}
function directorSettings(state){
  const {adapters,conf,ready,history,spent}=state;
  const numeric=(k,title,min,max)=>'<label class="field">'+title+'<input type="number" min="'+min+'" max="'+max+'" id="ai'+k+'" value="'+conf[k]+'"></label>';
  show('aiSettings','Pengaturan AI',
    '<p>Opsional. Kunci hanya di memori sampai layanan ditutup atau kunci dihapus. Uji koneksi meminta daftar model tanpa mengirim cerita.</p>'+
    '<div class="atelier">'+choice('aiProvider','Penyedia',{Vikey:'Vikey',Ollama:'Ollama lokal'})+
    '<label class="field">Alamat layanan<input id="aiBase" readonly></label>'+
    choice('aiModel','Model',Object.fromEntries(Object.keys(adapters.Vikey.rates).map(k=>[k,k])))+
    '<label class="field">Kunci API<input id="aiKey" type="password" autocomplete="off" maxlength="512"></label>'+
    '<label class="field">Nama model lokal<input id="aiLocal" maxlength="90"></label>'+
    numeric('budget','Batas sesi · Rp',0,1000000)+numeric('requests','Permintaan sesi · 1–24',1,24)+
    numeric('output','Token keluaran · 2048–12288',2048,12288)+numeric('timeout','Waktu tunggu · 10–240 dtk',10,240)+'</div>'+
    '<p>Cadangan biaya perkiraan, bukan tagihan. Anggaran Rp0 memblokir pembuatan berbayar. Tanpa pengulangan otomatis.</p>'+
    '<div class="row wrap">'+btn('testAI','Uji & gunakan','star','action')+btn('clearAI','Hapus kunci & putuskan','close','quiet')+'</div>'+
    '<p role="status" id="aiResult">'+(ready?'Model ditemukan · '+esc(conf.model)+(conf.provider==='Vikey'&&!conf.budget?' · Kirim diblokir hingga anggaran diatur.':' · Pembuatan belum diuji oleh pemeriksaan ini.'):'Belum terhubung · Anda tetap bisa membuat film tanpa AI.')+'</p>'+
    '<h3>Sesi ini · cadangan Rp'+spent+'</h3>'+
    (history.map(x=>'<p>'+esc(x.model)+' · '+x.state+' · '+(x.input??'?')+' masuk ('+(x.cached??'?')+' cache) · '+(x.output??'?')+' keluar · '+x.ms+' ms · Rp'+x.reserve+'</p>').join('')||'<small>Belum ada permintaan cerita.</small>'));
  $('#aiProvider').value=conf.provider;
  if(conf.provider==='Vikey')$('#aiModel').value=conf.model;else $('#aiLocal').value=conf.model;
  if(state.configured)$('#aiKey').placeholder='Tersimpan selama sesi';
  $('#aiProvider').onchange=()=>{
    const p=$('#aiProvider').value;
    $('#aiBase').value=adapters[p].base;
    for(const id of ['aiModel','aiKey'])$('#'+id).parentElement.hidden=p!=='Vikey';
    $('#aiLocal').parentElement.hidden=p!=='Ollama';
    $('#aibudget').parentElement.hidden=p!=='Vikey';
    $('#aiKey').value='';
  };
  $('#aiProvider').onchange();
  modal.addEventListener('close',()=>{if($('#aiKey'))$('#aiKey').value=''},{once:true});
}
const askFilm=()=>({rev:guide.rev,selection:guide.selection,instructions:guide.instructions,batch:guide.batch});
async function atelierAction(op,arg,button){
  switch(op){
    case 'artPanel':return artPanel();
    case 'useArt':
      guide.artistry={language:$('#artLanguage').value,mood:$('#artMood').value,form:$('#artForm').value,detail:$('#artDetail').value};
      guide.direction=undefined;
      modal.close();artLabel();return;
    case 'reuseArt':{
      const r=guide.options[+arg];
      guide.artistry=r.settings.artistry;guide.direction=r.digest;
      $('#lookFilm').value=r.settings.style;modal.close();artLabel();return;
    }
    case 'endingFilm':{
      pauseFilm();
      show(op,'Penutup film','<p>Simpan shot terakhir sebagai penutup yang bisa dipakai lagi, atau tambahkan satu penutup dari arsip .tarfilm ke salinan baru. Film asli tetap ada.</p>'+
        '<p>Gunakan rasio '+esc(project.book.film.ratio)+' dan durasi total hingga 5 menit. Pilih ulang narasi setelah membuka salinan.</p>'+
        btn('loadEnding','Tambahkan ke salinan','up','action')+btn('saveEnding','Simpan shot terakhir','down','outline'));
      return;
    }
    case 'saveEnding':{
      const archive=await call('archiveFilm',{rev:guide.rev});
      const shot=archive.shots.at(-1);
      archive.shots=[shot];
      archive.input={concept:archive.input.concept,provider:'Local',mode:'director',style:archive.input.style,
        ratio:archive.input.ratio,seconds:shot.scene.params.seconds};
      download(new Blob([JSON.stringify(archive)],{type:'application/octet-stream'}),'penutup.tarfilm');
      return;
    }
    case 'loadEnding':{
      const file=document.createElement('input');file.type='file';file.accept='.tarfilm';
      const active=guide;
      file.onchange=async()=>{
        try{
          const input=file.files[0];if(!input||active!==guide)return;
          if(input.size>12582912)throw Error('Arsip terlalu besar.');
          let tail;
          try{tail=JSON.parse(await input.text())}catch{throw Error('Berkas penutup tidak terbaca.')}
          if(tail?.format!=='taranoxa-film/1'||!Array.isArray(tail.shots)||tail.shots.length!==1||
             !Number.isInteger(tail.input?.seconds)||tail.input.seconds!==tail.shots[0]?.scene?.params?.seconds)
            throw Error('Gunakan arsip penutup berisi tepat satu shot.');
          if(active!==guide)return;
          const archive=await call('archiveFilm',{rev:active.rev});
          if(tail.input.ratio!==archive.input.ratio)throw Error('Rasio penutup dan film harus sama.');
          const seconds=archive.input.seconds+tail.input.seconds;
          if(seconds>300||archive.shots.length>=160)throw Error('Film melebihi batas 300 detik atau 160 shot.');
          archive.title=archive.title.slice(0,52)+' + penutup';
          archive.input={concept:archive.input.concept,ratio:archive.input.ratio,style:archive.input.style,seconds,provider:'Local',mode:'director'};
          archive.shots.push(tail.shots[0]);
          const upload=new Blob([JSON.stringify(archive)],{type:'application/octet-stream'});
          if(upload.size>12582912)throw Error('Salinan film melebihi 12 MiB.');
          if(active!==guide)return;
          // The normal archive endpoint checks every shot and saves a separate project.
          const {id}=await call('restoreFilm',{},upload);
          if(active===guide)await openFilm(id);
        }catch(e){modal.close();error(e)}
      };
      file.click();return;
    }
    case 'openArchive':{
      const input=document.createElement('input');input.type='file';input.accept='.tarfilm';
      input.onchange=async()=>{
        try{
          const f=input.files[0];if(!f)return;
          if(f.size>12582912)throw Error('Arsip terlalu besar.');
          $('#filmError').textContent='Memeriksa dan membuka salinan film…';
          await openFilm((await call('restoreFilm',{},f)).id);
        }catch(e){error(e)}
      };input.click();return;
    }
    case 'archiveFilm':{
      const data=await call('archiveFilm',{rev:guide.rev});
      download(new Blob([JSON.stringify(data)],{type:'application/octet-stream'}),'film.tarfilm');return;
    }
    case 'notebook':{
      pauseFilm();
      const {issues,time}=guide.analysis;
      const active=guide.selection.length?'shot '+guide.selection.map(n=>n+1).join(', '):'seluruh film';
      show(op,'Catatan sutradara',
        '<p>'+time+' detik · '+project.shots.length+' shot. Pemeriksaan ritme dan teks bersifat perkiraan.</p>'+
        '<p>'+esc(issues.join(' • ')||'Tidak ada peringatan ritme atau teks.')+'</p>'+
        '<p>'+esc(project.book.shots.slice(0,8).map(s=>s.purpose).filter(Boolean).join(' → '))+'</p>'+
        (project.book.sources?'<label class="field">Ubah '+active+' tanpa AI<textarea id="localNote" maxlength="800" placeholder="Suasana lebih kaya, karakter ekspresif, kamera lebih pelan"></textarea></label>'+
        '<p>Arahan lokal mengenali kata kunci untuk suasana, karakter, gaya dan kamera. Periksa hasilnya dan kembali ke versi sebelumnya bila perlu.</p>'+
        btn('planNote','Tinjau perubahan','edit','action')+'<div id="notePlan"></div>':'')+
        (project.book.film.artistry?'<h3>Koleksi</h3><label class="field">Nama profil awal<input id="artName" maxlength="64" value="'+esc(project.title)+'"></label>'+
        btn('saveArt','Simpan profil awal','copy','outline'):'')+
        '<h3>Pindahkan film</h3><p>Arsip mencakup konsep, teks, shot dan musik prosedural. Hanya film tanpa berkas aset luar. Narasi lokal dan riwayat tetap di komputer ini.</p>'+
        btn('archiveFilm','Unduh arsip film','down','outline'));
      return;
    }
    case 'planNote':{
      const plan=await call('planNote',{instructions:$('#localNote').value});
      guide.note=$('#localNote').value;
      $('#notePlan').innerHTML='<p>'+esc(plan.labels.join(' · '))+'</p>'+btn('localChange','Terapkan dan simpan versi','star','action');
      $('#localNote').oninput=()=>$('#notePlan').replaceChildren();
      return;
    }
    case 'localChange':{
      const id=pid;
      button.textContent='Menyusun ulang shot…';
      await call('filmRevise',{rev:guide.rev,selection:guide.selection,instructions:guide.note});
      if(id===pid)await openFilm(id);
      return;
    }
    case 'saveArt':
      await call('saveDirection',{rev:guide.rev,label:$('#artName').value});button.textContent='Profil tersimpan ✓';return;
    case 'aiSettings':return directorSettings(await call('aiStatus'));
    case 'clearAI':return directorSettings(await call('aiClear'));
    case 'testAI':{
      const provider=$('#aiProvider').value;
      const q={provider,model:provider==='Vikey'?$('#aiModel').value:$('#aiLocal').value,key:$('#aiKey').value};
      $('#aiKey').value='';
      for(const k of ['budget','requests','output','timeout'])q[k]=$('#ai'+k).valueAsNumber;
      $('#aiResult').textContent='Memeriksa model…';
      try{directorSettings(await call('aiTest',q))}catch(e){$('#aiResult').textContent='Uji gagal.';throw e}
      return;
    }
    case 'quoteAI':{
      const state=await call('aiStatus');
      if(!state.ready||state.conf.provider==='Vikey'&&!state.conf.budget)return directorSettings(state);
      const quote=await call('aiQuote',askFilm());guide.quote=quote;
      show(op,'Kirim satu permintaan?',
        '<p>Bagikan konsep, arahan, ringkasan shot dan petunjuk produksi dengan '+esc(quote.model)+'. '+quote.bytes+' byte teks. Tidak ada gambar.</p><p>Cadangan Rp'+quote.reserve+' berdasarkan ukuran teks, batas keluaran dan tarif perkiraan. Tagihan sebenarnya dapat berbeda.</p>'+
        btn('sendAI','Setujui & kirim sekali','arrow','action'));
      return;
    }
    case 'sendAI':{
      const active=guide;
      modal.close();$('#filmError').textContent='Menunggu jawaban model…';
      let result;
      try{({result}=await call('aiSend',{...askFilm(),...active.quote,approve:true}))}
      finally{if(active===guide)$('#filmError').textContent=''}
      if(!$('#filmReply'))return;
      if(active!==guide)return;
      $('#filmReply').oninput.call(Object.assign($('#filmReply'),{value:result}));
      if(project.book.film.provider==='Essay')return guideAction('applyFilm');
      return;
    }
    case 'saveReply':return download(new Blob([guide.body],{type:'text/plain'}),'response.txt');
    case 'correctFilm':await navigator.clipboard.writeText(guide.correct);button.textContent='Koreksi tersalin ✓';return;
  }
}

async function portraitPanel(){
  const saved=await call('portraits');
  const profiles=[
  {
    "person": {
      "hair": "bun",
      "skin": "#a65e43",
      "coat": "#057a77",
      "scarf": "#ffc466",
      "glasses": true,
      "face": "oval",
      "hairColor": "#321e31",
      "outfit": "jacket"
    },
    "label": "Nara"
  },
  {
    "person": {
      "hair": "curls",
      "skin": "#764530",
      "hairColor": "#251625",
      "coat": "#ba4d39",
      "scarf": "#fdc453",
      "outfit": "knit",
      "beard": true,
      "face": "long",
      "build": 1.15,
      "height": 1.07
    },
    "label": "Leo"
  },
  {
    "person": {
      "hair": "bob",
      "skin": "#f1ac81",
      "hairColor": "#803239",
      "coat": "#5366b7",
      "scarf": "#addbf7",
      "outfit": "shirt",
      "face": "round",
      "height": 0.93,
      "build": 0.91
    },
    "label": "Mia"
  }
];
  profiles.push(...saved.map((v,i)=>({...v,label:v.label+' · koleksi '+(saved.length-i)})));
  if(guide.person)profiles.unshift({label:'Pilihan saat ini',person:guide.person});
  show('portrait','Buku tokoh',
    choice('portraitSource','Mulai dari',Object.fromEntries(profiles.map(({label},i)=>[i,label])))+
    '<div id="portraitFields" class="atelier"></div>'+
    '<label class="field">Simpan salinan sebagai<input id="portraitName" maxlength="64" placeholder="Nama tokoh (opsional)"></label>'+
    '<p>Kosongkan nama untuk film ini saja. Koleksi tersimpan di komputer Anda.</p>'+
    btn('wearPortrait','Gunakan tokoh','star','action'));
  const select=$('#portraitSource');
  select.onchange=()=>{
    const p=guide.draftPerson=profiles[Number(select.value)].person;
    $('#portraitName').value='';
    const selects={
      hair:['Rambut',{crop:'Pendek',bun:'Sanggul',bob:'Bob',curls:'Keriting'}],
      face:['Wajah',{oval:'Oval',long:'Panjang',round:'Bulat',anime:'Anime 3D'}],
      outfit:['Pakaian',{jacket:'Jaket',knit:'Rajut',shirt:'Kemeja'}],
      expression:['Ekspresi',{neutral:'Tenang',smile:'Senyum',surprise:'Kaget',thoughtful:'Berpikir',concern:'Khawatir'}],
      gesture:['Gerakan',{rest:'Santai',point:'Menunjuk',wave:'Menyapa',explain:'Menjelaskan',present:'Memperkenalkan'}]
    };
    $('#portraitFields').innerHTML=Object.entries(selects).map(([k,[name,options]])=>choice('cast'+k,name,options)).join('')+
      Object.entries({skin:'Kulit',hairColor:'Warna rambut',coat:'Baju',scarf:'Aksen'}).map(([k,title])=>'<label>'+title+'<input id="cast'+k+'" type="color" value="'+esc(p[k])+'"></label>').join('')+
      '<label>Tinggi<input type="range" id="castheight" min=".85" max="1.18" step=".01" value="'+(p.height??1)+'"></label>'+
      '<label><span><input type="checkbox" id="castnatural" '+(p.natural?'checked':'')+'> Proporsi dewasa</span></label>'+
      '<label><span><input type="checkbox" id="castglasses" '+(p.glasses?'checked':'')+'> Kacamata</span></label>'+
      '<label><span><input type="checkbox" id="castbeard" '+(p.beard?'checked':'')+'> Janggut</span></label>';
    for(const k of Object.keys(selects))if(p[k])$('#cast'+k).value=p[k];
    $('#castface').onchange=()=>{
      const fixed=$('#castface').value==='anime';
      for(const k of ['hair','natural','glasses','beard'])$('#cast'+k).disabled=fixed;
      $('#castface').title=fixed?'Anime 3D memakai model bob dan rig khusus tanpa aksesori wajah.':'';
    };
    $('#castface').onchange();
  };
  select.onchange();
}
