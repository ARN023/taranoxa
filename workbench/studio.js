'use strict';
const $=s=>document.querySelector(s), app=$('#app'),modal=$('#modal'),sheet=$('#sheet');
const token=location.hash.slice(1)||sessionStorage.getItem('workbench');
if(token)sessionStorage.setItem('workbench',token);
history.replaceState({},'',location.pathname);
let pid,project,home,health,clip=0,item,frame=0,playing=false,changes=new Map(),activePanel,rows=[],pieces=[],selected,loop,timeout;
let live,still,opening=0,previewNo=0;
const paths={
 plus:'M12 5v14M5 12h14', home:'M3 10l9-7 9 7v11h-6v-7H9v7H3Z',
 library:'M4 4v16M9 4v16M14 5l5 15',box:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10',
 chat:'M3 4h18v13H9l-6 4Z M8 9h8M8 13h4',arrow:'M5 12h14m-6-6 6 6-6 6',
 code:'M8 6l-6 6 6 6m8-12 6 6-6 6M14 4l-4 16',up:'M12 16V3M6 9l6-6 6 6M4 15v6h16v-6',
 down:'M12 3v13m-6-6 6 6 6-6M4 15v6h16v-6',close:'M6 6l12 12M6 18 18 6',
 play:'M6 4l13 8-13 8Z',pause:'M8 5v14m8-14v14',reset:'M5 5v14m14-14L8 12l11 7Z',
 edit:'M4 20l1-5L17 3l4 4L9 19ZM14 6l4 4',copy:'M8 8h12v13H8ZM4 16V4h12',
 render:'M2 5h20v14H2ZM10 9l5 3-5 3Z',settings:'M3 7h6m4 0h8M3 17h11m4 0h3M9 5h4v4H9Zm5 10h4v4h-4Z',
 queue:'M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15',
 folder:'M3 5h7l2 3h9v12H3Z',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
 star:'M10 3l2 7 7 2-7 2-2 7-2-7-6-2 6-2ZM19 2v6m-3-3h6',image:'M3 3h18v18H3ZM4 17l6-7 5 6 3-3 3 3M16 7v1'
};
const icon=k=>k?'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>':'';
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(op,label,k='',cls='',arg='',tip='')=>'<button class="'+cls+'" data-act="'+op+'" data-arg="'+esc(arg)+'" title="'+esc(tip||label)+'" aria-label="'+esc(label||tip)+'">'+icon(k)+esc(label)+'</button>';
const tool=(op,k,label)=>btn(op,'',k,'small','',label);
const options=(list,chosen)=>list.map(x=>'<option '+(x===chosen?'selected':'')+'>'+esc(x)+'</option>').join('');
const select=(id,label,list,v)=>'<label class="field"><span>'+label+'</span><select id="'+id+'">'+options(list,v)+'</select></label>';
function notify(message){
  clearTimeout(timeout);$('#toast').textContent=message;
  timeout=setTimeout(()=>$('#toast').textContent='',4500);
}
function error(e){
  let message=e.message||'Could not finish. Try again.';
  if(document.body.classList.contains('guided')&&/Graph:|subjects\/|compiler|invalid (node|graph)|Local operation failed|^Error:/i.test(message)){
    const report=message;
    message='Bagian ini belum bisa dibuat. Proyek yang tersimpan tetap aman. Coba sederhanakan adegan atau perbaiki jawaban.';
    const target=modal.open?$('#error'):$('#filmError');
    if(target){
      target.textContent=message+' ';
      const detail=document.createElement('button');
      detail.textContent='Lihat rincian';
      detail.addEventListener('click',()=>detail.replaceWith(document.createTextNode(report)));
      target.append(detail);return;
    }
  }
  if(modal.open)$('#error').textContent=message;
  else if($('#filmError')){$('#filmError').textContent=message;notify(message)}
  else notify(message);
}
const divisions={
  create:'New production',projects:'Project index',concept:'The concept',board:'Storyboard',
  add:'The scenes',manual:'The scenes',all:'Visual collection',assets:'Visual collection',
  recipes:'Construction notes',piece:'Construction notes',tags:'Archive labels',
  render:'Sound & atmosphere',queue:'Final film',export:'Final film',exported:'Final film',
  bridge:'Correspondence',integrated:'Correspondence',settings:'Equipment',dev:'Equipment'
};
function show(key,title,html,large=false){
  stop();activePanel=key;modal.dataset.sheet=key;modal.className=large?'large':'';
  sheet.innerHTML='<div class="folio"><span>TARANOXA &nbsp; / &nbsp; '+esc(divisions[key]||'Studio file')+'</span><span>'+dateMark()+'</span></div><div class="spread"><h2 id="sheet-title">'+esc(title)+'</h2>'+tool('close','close','Close')+'</div>'+html+'<div class="error" id="error" role="alert"></div>';
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
modal.onclose=()=>{if(!modal.open)activePanel=null};
async function call(op,values={},file){
  const r=await fetch(file?'/'+op:'/v1',{method:'POST',headers:{authorization:'Bearer '+token,
    'content-type':file?'application/octet-stream':'application/json','x-project':pid||''},
    body:file||JSON.stringify({pid,op,...values})});
  if(r.status===403)throw Error('Session expired. Reopen TARANOXA from the launcher.');
  const out=await r.json();
  if(!r.ok)throw Error(out.error||'Request failed');
  return out;
}
function download(blob,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
async function fileSave(ticket,name){
  // A closed loopback connection is safe to retry once for the same read-only ticket.
  for(let attempt=0;attempt<2;attempt++){
    try{
      const r=await fetch('/file',{method:'POST',headers:{authorization:'Bearer '+token},body:ticket});
      if(!r.ok)throw Error('Artifact unavailable. Check the project folder.');
      const blob=await r.blob();
      if(!blob.size)throw Error('Output unavailable. Check the project folder.');
      return download(blob,name);
    }catch(e){
      if(!(e instanceof TypeError))throw e;
      if(attempt)throw Error('Unduhan lokal terputus. Buka folder hasil untuk melihat file yang sudah tersimpan.');
      await new Promise(resolve=>setTimeout(resolve,300));
    }
  }
}
const pad=n=>String(n).padStart(2,'0');
const dateMark=()=>new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}).toUpperCase();
const rings='<div class="rings" aria-hidden="true">'+ '<i></i>'.repeat(9)+'</div>';
const photo=(src,alt='')=>'<span class="picture"><img alt="'+esc(alt)+'" draggable="false" src="'+esc(src)+'"></span>';
const exampleCards=()=>'<div class="gallery">'+home.starters.map(([id,title,kind,duration],i)=>
  '<button class="card" data-act="example" data-arg="'+id+'">'+photo('/'+id+'.jpg')+
  '<span class="cardfoot"><strong>'+esc(title)+'</strong><span class="stamp">'+duration+'</span><small>'+esc(kind)+' · № '+pad(i+1)+'</small></span></button>').join('')+'</div>';
const thumb=s=>s?.thumb?'<img alt="" draggable="false" src="'+esc(s.thumb)+'">':'<span class="thumb">'+icon('image')+'</span>';
function tile(s,op,arg,sub,cls=''){
  return '<button class="tile '+cls+'" data-act="'+op+'" data-arg="'+esc(arg)+'">'+thumb(s)+'<span class="truncate">'+esc(s.title)+'<small>'+esc(sub)+'</small></span></button>';
}
const ok=()=>health.browser&&health.ffmpeg&&health.ffprobe;
async function archive(){
  document.documentElement.lang='en';
  clearTimeout(timeout);$('#toast').textContent='';
  stop();++opening;modal.close();pid=null;project=null;item=null;changes.clear();
  document.body.className='desk';
  app.innerHTML='<p class="loading" role="status">Opening the journal…</p>';
  home=await call('home');health=await call('system');
  $('#current').textContent='';$('#top').innerHTML='';
  const recent=home.projects.length?'<div class="section-head"><h2>Recent projects</h2>'+btn('projects','All projects','arrow','quiet')+'</div><div class="projects">'+
    home.projects.slice(0,3).map(p=>tile(p,'open',p.id,p.refs.length+(p.refs.length===1?' scene':' scenes'))).join('')+'</div>':'';
  app.innerHTML='<div class="home"><aside><div class="mast"><img src="/press/camera.svg" alt=""><b>TARANOXA</b><span>Community Workbench</span></div>'+
    '<nav aria-label="Workspace">'+btn('home','My journal','home','active')+btn('all','Scene library','library')+btn('openImport','Import ScenePack','up')+
    btn('toolbox','Tools','queue','compact')+'<div class="eyebrow">Studio tools</div>'+btn('create','Manual studio','edit')+btn('openChat','Chat bridge','chat')+btn('openAI','Integrated AI','star')+btn('dev','Developer','code')+'</nav>'+
    '<div class="bottom">'+btn('settings',ok()?'System ready':'Setup required','settings',ok()?'mint':'warning')+'</div>'+rings+'</aside>'+
    '<section class="content"><div class="folio"><span>Vol. 01 &nbsp; / &nbsp; Film production</span><span>'+dateMark()+'</span></div>'+
    '<div class="heading spread"><div><h1>Production Journal</h1><p>Collect scenes, arrange a story and make a film on your computer.</p></div>'+
    btn('create','New project','plus','action')+'</div>'+
    (!ok()?btn('settings','Check missing tools before rendering','settings','outline warning'):'')+recent+
    '<div class="section-head"><h2>Example scenes</h2><span class="pencil">Pick a photograph to start a project <svg width="40" height="22" viewBox="0 0 40 22" aria-hidden="true"><path d="M1 3Q18 0 32 17l-11 -3m11 3 -2 -12" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></span></div>'+
    exampleCards()+'<footer><span>Local collection</span><i>✧</i><span>Page 01</span></footer></section></div>';
}

function stop(){
  playing=false;cancelAnimationFrame(loop);
  if($('#play'))$('#play').innerHTML=icon('play');
  if($('#runFilm'))$('#runFilm').innerHTML=icon('play')+' Putar';
}
const current=()=>project?.refs[clip];
const selectedRef=()=>({ref:current(),index:clip});
function tc(n){return pad(Math.floor(n/30))+':'+pad(n%30)}
function shotTitle(i){return project.book.shots[i]?.caption||project.shots[i].title}
function boardCard(s,i,expanded=false){
  const note=project.book.shots[i],title=shotTitle(i);
  const caption=note.purpose||note.notes||'';
  return '<button draggable="true" class="shot '+(i===clip?'active':'')+'" data-act="shot" data-arg="'+i+'" '+
    'aria-label="Shot '+(i+1)+' · '+esc(title)+'" aria-current="'+(i===clip)+'">'+
    '<span class="shot-top"><span>Shot '+pad(i+1)+'</span><span>'+pad(s.seconds)+' s</span></span>'+
    '<span class="print">'+thumb(s)+'</span><strong class="truncate">'+esc(title)+'</strong>'+
    '<small class="revision">'+(s.variant?'Revision':'Original')+' · '+s.ref.split('@')[1].slice(0,7)+'</small>'+
    (caption?'<span class="annotation">'+esc(caption)+'</span>':'')+
    (expanded&&note.purpose&&note.notes?'<span class="annotation handwriting">'+esc(note.notes)+'</span>':'')+'</button>';
}
function storyboard(){
  stop();
  show('board','Storyboard','<p>Drag a photograph to a new position, or focus it and press Alt + ← or →. Select a shot to edit its notes.</p>'+
    '<div class="boards">'+project.shots.map((s,i)=>'<div class="mounted">'+boardCard(s,i,true)+
    '<div class="board-controls">'+(i?btn('shift','Left','left','small',i+'/-1'):'')+
    btn('annotate','Notes','edit','small',i)+(i+1<project.refs.length?btn('shift','Right','right','small',i+'/1'):'')+
    '</div></div>').join('')+'</div>'+(project.book.film?'':btn('add','Add scene','plus','outline')),true);
  $('.boards .active')?.scrollIntoView({block:'nearest'});
}
function concept(){
  show('concept','The concept','<p>Keep the idea behind this film here. Journal entries stay in this project and never appear in the picture.</p>'+
    '<label>Story notes<textarea class="lined" id="concept" maxlength="1500" placeholder="What should the audience take away?">'+esc(project.book.concept)+'</textarea></label>'+
    btn('writeConcept','Save story notes','edit','action'));
}
let moving=false,drag=null;
async function reorder(from,to,board){
  if(moving||from===to||!project?.shots[to])return;
  if(changes.size||writing)throw Error('Save or reset your changes first.');
  moving=true;
  try{
    const id=pid,rev=project.rev;
    const selector=board?'.boards .shot':'.stack .shot';
    const positions=[...document.querySelectorAll(selector)].map(el=>el.getBoundingClientRect());
    positions.splice(to,0,...positions.splice(from,1));
    stop();
    await call('arrange',{rev,index:from,move:'place',to});
    if(pid!==id)return;
    const keep=board&&modal.open&&activePanel==='board';
    await openProject(id,to,keep);
    if(pid!==id)return;
    if(keep&&modal.open&&activePanel==='board')storyboard();
    const card=$((board?'.boards':'.left')+' .active');
    card?.focus({preventScroll:true});
    if(board)card?.scrollIntoView({block:'nearest'});
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      document.querySelectorAll(selector).forEach((el,index)=>{
        const prev=positions[index],next=el.getBoundingClientRect();
        if(!prev||!next.width)return;
        const x=prev.left-next.left,y=prev.top-next.top;
        if(Math.abs(x)+Math.abs(y)<900)el.animate([{translate:x+'px '+y+'px'},{translate:'0px 0px'}],{duration:190,easing:'ease-out'});
      });
    }
    if(!board)notify('Moved to shot '+pad(to+1));
  }finally{moving=false}
}
function dropTarget(e){return e.target.closest('.shot,.clip')}
function endDrag(){document.querySelectorAll('.lifted,.target').forEach(el=>el.classList.remove('lifted','target'));drag=null}
document.addEventListener('dragstart',e=>{
  const source=dropTarget(e);
  if(!source||changes.size||writing||moving)return e.preventDefault();
  stop();
  drag={from:+source.dataset.arg,board:!!source.closest('.boards')};
  e.dataTransfer.effectAllowed='move';
  e.dataTransfer.setData('text/plain','Shot '+(drag.from+1));
  source.classList.add('lifted');
});
document.addEventListener('dragover',e=>{
  const target=dropTarget(e);
  if(!drag||!target)return;
  e.preventDefault();e.dataTransfer.dropEffect='move';
  document.querySelectorAll('.target').forEach(el=>el.classList.remove('target'));
  target.classList.add('target');
});
document.addEventListener('dragend',endDrag);
document.addEventListener('drop',e=>{
  const target=dropTarget(e);
  if(!drag||!target)return;
  e.preventDefault();
  const {from,board}=drag;endDrag();
  reorder(from,+target.dataset.arg,board).catch(error);
});
document.addEventListener('keydown',e=>{
  const shot=dropTarget(e);
  if(!shot||!e.altKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();
  const i=+shot.dataset.arg;
  reorder(i,i+(e.key==='ArrowRight'?1:-1),!!shot.closest('.boards')).catch(error);
});

function draw(f){
  if(!live||!$('#canvas'))return;
  const max=live.params.seconds*30-1;
  frame=Math.min(Math.max(f,0),max);
  $('#scrub').max=max;$('#scrub').value=frame;
  $('#clock').textContent=tc(frame)+' / '+tc(max+1);
  window.Taranoxa.drawFrame($('#canvas'),live,frame,still);
}
async function openProject(id,index=0,keepBoard=false){
  stop();if(!keepBoard)modal.close();changes.clear();
  const seq=++opening;
  pid=id;
  const p=await call('project');
  if(seq!==opening)return;
  project=p;clip=Math.max(0,Math.min(index,p.refs.length-1));item=live=still=null;
  document.body.className='editing';document.documentElement.lang='en';
  writing=false;
  $('#current').textContent=p.title;
  $('#top').innerHTML=btn('concept','Story notes','edit','quiet')+btn('bridge','Chat bridge','chat','quiet')+btn('queue','Queue','queue','quiet')+btn('export','Export','down','outline')+btn('render','Render','render','action');
  app.innerHTML='<div class="studio"><section class="panel left"><div class="spread"><h3>Storyboard</h3><small>'+p.refs.length+' / 32</small></div>'+
    '<div class="stack">'+p.shots.map((s,i)=>boardCard(s,i)).join('')+'</div>'+
    '<div class="row shottools">'+btn('add','Add scene','plus','outline')+btn('board','All shots','library','quiet')+btn('toolbox','Tools','queue','compact')+'</div>'+
    '<nav class="subnav" aria-label="Film tools">'+btn('all','Scene library','library')+btn('recipes','Recipes & parts','box')+btn('assets','Assets','image')+btn('bridge','External chat','chat')+btn('integrated','Integrated AI','star')+btn('dev','Developer','code')+btn('settings','Settings','settings')+'</nav></section>'+
    '<section class="viewer"><div class="spread viewtop"><span class="eyebrow">'+(p.refs.length?'Shot '+pad(clip+1)+' / Preview':'Scene preview')+'</span><span class="mono">1280 × 720 &nbsp; 30 fps</span></div>'+
    (p.refs.length?'<div class="frame"><canvas width="1280" height="720" id="canvas" aria-label="Scene preview"></canvas></div><div class="transport row">'+tool('reset','reset','Restart')+'<button id="play" aria-label="Play or pause" data-act="play">'+icon('play')+'</button><input type="range" aria-label="Preview frame" id="scrub" min="0" value="0"><span id="clock" class="mono"></span></div>':
    '<div class="empty"><img src="/press/camera.svg" alt=""><h2>Your first scene</h2><p>Choose an example, import a pack or start with a shape.</p><div class="row">'+btn('add','Add scene','plus','action')+btn('pack','Import ScenePack','up','outline')+'</div></div>')+
    '</section><section class="panel inspector" id="inspector"><h2>Inspector</h2><p class="loading">'+(p.refs.length?'Developing the preview…':'Select a scene to edit.')+'</p></section>'+
    '<section class="timeline"><div class="spread"><div class="row"><h3>Timeline</h3><span class="mono">'+p.shots.reduce((a,s)=>a+s.seconds,0)+' s</span></div><div class="row">'+
    (p.refs.length>1?btn('playAll','Play all','play','small'):'')+(p.refs.length?tool('back','left','Move left')+tool('next','right','Move right')+btn('duplicate','Duplicate','copy','small')+tool('remove','trash','Remove from timeline'):'')+'</div></div><div class="track">'+p.shots.map((s,i)=>
      '<button draggable="true" data-act="shot" data-arg="'+i+'" class="clip '+(i===clip?'active':'')+'" style="width:'+Math.min(240,92+s.seconds*21)+'px">'+thumb(s)+'<small class="truncate">'+pad(i+1)+' · '+esc(shotTitle(i))+' · '+s.seconds+'s</small></button>').join('')+
    btn('add','Add','plus','outline')+'</div></section></div>';
  if(p.book.film){
    $('.left .spread small').textContent=p.refs.length+' shots';
    $('#top').insertAdjacentHTML('afterbegin',btn('returnFilm','Review','left'));
    for(const el of app.querySelectorAll('[data-act="duplicate"],[data-act="remove"],[data-act="add"]'))el.remove();
  }
  if(!p.refs.length)return;
  const info=await call('scene',selectedRef());
  if(seq!==opening)return;
  for(const args of info.files)await window.Taranoxa.installResource(...args);
  if(info.image){
    const img=new Image();img.src='data:image/png;base64,'+info.image;await img.decode();still=img;
  }
  if(seq!==opening)return;
  item=info;live=info.scene;
  inspector();
  draw(Math.floor(live.params.seconds*15));
  $('#scrub').oninput=e=>{stop();draw(Number(e.target.value))};
  const image=document.createElement('canvas');image.width=240;image.height=135;
  image.getContext('2d').drawImage($('#canvas'),0,0,240,135);
  const src=image.toDataURL('image/jpeg',.78);
  for(const [i,s] of p.shots.entries())if(s.ref===current()){
    s.thumb=src;
    for(const node of document.querySelectorAll('[data-act="shot"][data-arg="'+i+'"] .thumb'))node.outerHTML=thumb(s);
  }
  if(src.startsWith('data:image/jpeg'))await call('thumb',{ref:current(),thumb:src});
  const stack=$('.stack'),shot=$('.stack .active');
  if(stack&&shot)stack.scrollTop=shot.offsetTop-stack.offsetTop-10;
  const track=$('.track'),active=$('.track .active');
  if(active)track.scrollLeft=active.offsetLeft-track.offsetLeft-(track.clientWidth-active.clientWidth)/2;
}
let writing=false;
function inspector(){
  const groups=new Map(),note=project.book.shots[clip];
  const base=new Set(['Scene','Lights','Atmosphere','Camera']);
  item.fields.forEach((f,i)=>{
    if(project.book.film&&f.label==='Duration (s)')return;
    if(!groups.has(f.group))groups.set(f.group,[]);
    groups.get(f.group).push('<label class="field"><span>'+esc(f.label)+'</span><input type="'+f.type+'" data-field="'+i+'" value="'+esc(f.value)+'" '+(f.type==='number'?'min="'+f.min+'" max="'+f.max+'" step="'+f.step+'"':'')+'></label>');
  });
  const parts=[...groups.keys()].filter(g=>!base.has(g));
  const fields=[...groups].map(([g,f])=>'<section class="fieldset" data-group="'+esc(g)+'"><h4>'+esc(g)+'</h4>'+f.join('')+'</section>').join('');
  const tabs=['Scene',...(parts.length?['Objects']:[]),'Notes'];
  $('#inspector').innerHTML='<div class="sticky"><div class="spread"><h3>Inspector</h3><small class="mono">'+item.revision.slice(0,8)+'</small></div>'+
    '<div class="paperTabs" role="group" aria-label="Inspector sections">'+tabs.map(t=>'<button data-pane="'+t+'">'+t+'</button>').join('')+'</div>'+
    '<div id="actions" class="row"><button class="action small" data-act="apply" disabled id="apply">Save version</button>'+btn('revert','Reset','','small quiet')+'</div>'+
    '<input id="filterFields" type="search" placeholder="Find an object or control" aria-label="Filter inspector">'+
    '<label id="objects">Selected object<select id="parts">'+options(parts)+'</select></label></div>'+
    '<div id="fieldList">'+fields+'<p id="none" hidden>No matching controls.</p>'+
    '<div class="controls">'+btn('tags','Edit tags','edit','outline')+btn('recipes','Save as recipe or part','box','outline')+'</div></div>'+
    '<div id="notes" hidden><span class="eyebrow">Shot '+pad(clip+1)+'</span>'+
    '<label>Shot title<input id="caption" maxlength="64" value="'+esc(note.caption)+'" placeholder="'+esc(project.shots[clip].title)+'"></label>'+
    '<label>Narrative purpose<input id="purpose" maxlength="100" placeholder="Introduce the setting" value="'+esc(note.purpose)+'"></label>'+
    '<label>Creative notes<textarea class="lined" id="annotation" maxlength="480" placeholder="A detail to remember…">'+esc(note.notes)+'</textarea></label>'+
    '<div class="row">'+btn('write','Save notes','edit','action small')+btn('revert','Reset','','small')+'</div>'+
    '<small>Private to this project. Notes stay out of renders, chat context and ScenePacks.</small></div>';
  const search=$('#filterFields'),buttons=[...document.querySelectorAll('[data-pane]')];
  let pane='Scene';
  function filter(){
    const q=search.value.trim().toLowerCase(),notes=pane==='Notes';
    $('#objects').hidden=!!q||pane!=='Objects';
    $('#actions').hidden=search.hidden=$('#fieldList').hidden=notes;
    $('#notes').hidden=!notes;
    let count=0;
    for(const el of document.querySelectorAll('.fieldset')){
      const g=el.dataset.group;
      const match=q?el.textContent.toLowerCase().includes(q):(pane==='Scene'?base.has(g):g===$('#parts').value);
      el.hidden=!match;
      if(match)count++;
    }
    $('#none').hidden=!!count;
    for(const b of buttons)b.setAttribute('aria-pressed',String(pane===b.dataset.pane));
    $('#inspector').scrollTop=0;
  }
  for(const b of buttons)b.onclick=()=>{
    if((changes.size&&b.dataset.pane==='Notes')||(writing&&b.dataset.pane!=='Notes'))return error(Error('Save or reset before switching to another sheet.'));
    search.value='';pane=b.dataset.pane;filter();
  };
  $('#notes').oninput=()=>{writing=true;stop()};
  search.oninput=filter;
  $('#parts').onchange=filter;
  filter();
  for(const el of document.querySelectorAll('[data-field]'))el.onchange=async()=>{
    stop();
    const i=Number(el.dataset.field),v=el.type==='number'?el.valueAsNumber:el.value;
    if(v===item.fields[i].value)changes.delete(i);else changes.set(i,v);
    const seq=++previewNo,rev=opening;
    $('#apply').disabled=true;
    try{
      const scene=changes.size?(await call('edit',{...selectedRef(),preview:true,edits:[...changes]})).scene:item.scene;
      if(seq!==previewNo||rev!==opening)return;
      live=scene;draw(frame);$('#apply').disabled=!changes.size;
    }catch(e){error(e)}
  };
}
function createDialog(next=''){
  selected=next;
  show('create','New project','<p>Saved locally as you work. You can reopen it from Home.</p><label>Project name<input id="title" value="My project" maxlength="64"></label><div class="controls">'+btn('confirm','Create project','plus','action')+'</div>');
  $('#title').select();
}
function addPanel(){
  show('add','Add to timeline','<div class="tabs">'+btn('manual','Shape or title','edit')+btn('pack','Import ScenePack','up')+btn('all','Library','library')+btn('bridge','Chat bridge','chat')+'</div>'+exampleCards(),true);
}
function settings(){
  show('settings','Settings & setup','<p>Local projects and exports are stored in your home folder under Taranoxa Workbench.</p>'+
  [['Node.js '+health.node,true,''],['Chromium',health.browser,'Install Chrome or Edge, or set TARANOXA_CHROMIUM.'],['FFmpeg with libx264',health.ffmpeg,'Install it with "winget install Gyan.FFmpeg" on Windows or "sudo apt install ffmpeg" on Ubuntu and Debian, or set TARANOXA_FFMPEG.'],['FFprobe',health.ffprobe,'FFprobe is included with FFmpeg. Add it to PATH or set TARANOXA_FFPROBE.']].map(([label,ready,help])=>'<div class="line"><div class="spread"><b>'+label+'</b><span class="'+(ready?'mint':'warning')+'">'+(ready?'Ready':'Missing')+'</span></div>'+(!ready?'<p>'+help+' Then close the Workbench terminal and start it again.</p>':'')+'</div>').join('')+
  '<p>Configured chat endpoint (optional)</p><pre>'+esc(health.provider)+'</pre><p>Preview runs in this browser. Rendering uses the installed Chromium and local media tools. Output settings are in Render.</p>'+(pid?btn('folder','Open output folder','folder','outline'):''));
}
async function library(){
  if(!pid)return createDialog('all');
  show('all','Scene library','<div class="row" style="margin:16px 0"><input id="search" placeholder="Search titles, tags or IDs"><select id="category">'+options(['All types','graph','image-card','gear-pair','triangle-angles'])+'</select>'+btn('pack','Import','up','outline')+'</div><p>All projects · Select a version to add it to your timeline. Local packs carry no redistribution grant.</p><div id="results"></div>',true);
  const panel=$('#results'),search=$('#search'),category=$('#category');
  let generation=0,delay;
  const refresh=async(offset=0)=>{
    const seq=++generation;
    const page=await call('search',{all:true,query:search.value,kind:category.selectedIndex?category.value:'',offset});
    if(seq!==generation||!panel.isConnected)return;
    if(!offset){rows=[];panel.innerHTML=''}
    panel.querySelector('#more')?.remove();
    for(const s of page.found){
      const i=rows.push(s)-1;
      panel.insertAdjacentHTML('beforeend','<div class="line spread">'+tile(s,'reuse',i,s.project+' · '+s.kind+' · '+s.revision.slice(0,8))+
        '<small>'+esc(s.tags.join(' · '))+'<br>'+(s.parent?'From '+esc(s.parent.slice(0,8))+' · ':'')+'Local only · NOASSERTION</small>'+btn('reuse','Add version','plus','outline',i)+'</div>');
    }
    if(page.next!==null){
      const more=document.createElement('button');
      more.id='more';more.className='outline';more.textContent='Search more versions';
      more.onclick=()=>{more.disabled=true;refresh(page.next).catch(error)};
      panel.append(more);
    }else if(!rows.length)panel.textContent='No matching scenes yet.';
  };
  search.maxLength=128;
  search.oninput=category.onchange=()=>{
    clearTimeout(delay);generation++;
    delay=setTimeout(()=>refresh().catch(error),200);
  };
  await refresh();
}
async function recipes(){
  const data=item?.scene.graph,keys=Object.keys(data?.recipes??{}),ids=data?.layers.flatMap(l=>l.nodes.map(n=>n.id).filter(Boolean))??[];
  pieces=await call('pieces');
  show('recipes','Recipes & parts','<p>Save a construction rule for a fresh assembly, or a finished object for reuse. The source version stays intact.</p>'+
    keys.map(k=>'<div class="spread line">'+esc(k)+btn('promote','Save recipe','plus','outline',k)+'</div>').join('')+
    (ids.length?'<div class="row line"><select id="node">'+options(ids)+'</select>'+btn('part','Save part','box','outline')+'</div>':'')+
    '<div class="eyebrow" style="margin-top:20px">Project library</div>'+
    (pieces.map((p,i)=>'<div class="line spread"><div>'+esc(p.name)+'<br><small>'+esc(p.kind+' · '+p.author+' · '+p.license+' · '+p.digest.slice(0,8))+'</small></div>'+btn('piece','Use','plus','outline',i)+'</div>').join('')||'<p>Open Meridian or Wind to try reusable recipes.</p>'));
}
async function piece(i){
  selected=pieces[i];
  let controls='';
  if(selected.kind==='recipe'){
    const src=await call('scene',{ref:selected.ref});
    const params=src.scene.graph.recipes[selected.select.name].params??{};
    controls=Object.entries(params).map(([k,[value,min,max]])=>'<label class="field"><span>'+esc(k)+'</span><input type="number" step="any" min="'+min+'" max="'+max+'" data-value="'+esc(k)+'" value="'+value+'"></label>').join('');
  }
  show('piece',selected.name,'<p>Source version '+esc(selected.ref.split('@')[1].slice(0,12))+'</p>'+controls+select('look','Palette',['jade','twilight','ochre','polar'])+'<div class="controls">'+btn('build','Build a new scene','plus','action')+'</div>');
}
const template={version:1,intent:{seconds:3,art:{look:'polar'},subjects:[{id:'orbit',kind:'shape',shape:'torus',props:{color:'#ff9944'},actions:[{type:'spin',axis:'ry',rate:1}]}],camera:{distance:5}}};
const promptText=()=> 'Create a new TARANOXA visual. Return only JSON, without code fences. Use version 1 with intent. Seconds 1 to 10. Use unique alphanumeric subject IDs starting with a letter. Use shape with box, sphere, torus, cylinder or icosahedron, colors #rrggbb. Positions are at [x,y,z]. Art look jade, twilight, ochre or polar. No code or external assets. Example '+JSON.stringify(template)+
  (item?'\nFor revisions return only version, base and set or nodes using the current context '+JSON.stringify(item.bridge):'');
function bridge(ai=false){
  const note=ai?'Only the displayed instructions and your request go to '+health.provider+'. Your provider may charge for a request. Review the result before applying it.':'Copy these instructions into your preferred chat, describe the visual, then paste the JSON reply below. Conversations are never synchronized.';
  show(ai?'integrated':'bridge',ai?'Integrated AI · Optional':'External Chat Bridge',
    '<p>'+esc(note)+'</p><textarea id="prompt" aria-label="AI instructions">'+esc(promptText())+'</textarea>'+
    (ai?'<div class="controls"><label>Model<input id="model" placeholder="Model installed on your endpoint"></label>'+btn('ask','Send displayed prompt','star','outline')+'</div>':
      '<div class="row wrap">'+btn('copyPrompt','Copy instructions','copy','outline')+btn('context','Export AI context','down')+'</div>')+
    '<div class="spread line"><b>JSON response</b>'+btn('response','Open JSON','up','small')+'</div><textarea id="answer" aria-label="JSON response" placeholder="Paste your chat reply here or try the sample below."></textarea>'+
    '<div class="row wrap">'+btn('validate','Validate & preview','play','action')+btn('sample','Try sample reply','','quiet')+'</div><small>New scenes append to the timeline. A valid patch creates a new version of the selected scene.</small>');
}
function renderPanel(){
  if(!project.refs.length)throw Error('Add at least one scene.');
  show('render','Render timeline','<p>'+project.shots.length+' scenes · '+project.shots.reduce((n,x)=>n+x.seconds,0)+' seconds · MP4 / H.264</p>'+
    select('quality','Quality',['Draft','Balanced','Film'],'Balanced')+select('height','Resolution',['1280 × 720','960 × 540','640 × 360'])+select('fps','Frames per second',[30,24,15])+
    select('sound','Generated audio',['silent','air','pad','chime'])+
    '<label class="field">Volume<input id="volume" type="range" min="0" max="100" value="32"></label><p>Frames are drawn at 720p and 30 fps. Other sizes and rates are converted locally. Quality affects encoding.</p><div class="controls">'+
    (ok()?(project.book.film?btn('returnFilm','Full film in Review','render','outline'):btn('submit','Start render','render','action'))+btn('single','Render selected scene','image','outline'):btn('settings','Resolve missing tools','settings','outline'))+'</div>');
  $('#quality').onchange=()=>{$('#height').selectedIndex=$('#quality').value==='Draft'?2:0;$('#fps').selectedIndex=$('#quality').value==='Draft'?2:0};
}
let timer;
async function queue(){
  clearTimeout(timer);
  const list=await call('jobs');
  if(activePanel!=='queue'||!modal.open)return;
  $('#jobs').innerHTML=list.map(j=>'<div class="line"><div class="spread"><b>'+esc(j.file)+'</b><span class="mint">'+esc(j.state)+'</span></div>'+
    '<progress max="'+j.frames+'" value="'+j.framesDone+'"></progress><small>'+j.framesDone+' / '+j.frames+' frames · '+j.cached+' reused · '+j.data.height+'p · '+j.data.fps+' fps</small>'+
    (j.check?'<p>Source check · '+j.check.lowContrast+' low-contrast frames · '+j.check.drawn+' drawn · '+j.check.seconds+' s elapsed</p>'+btn('download','Save MP4','down','action',j.artifact.ticket+'|'+j.artifact.name):j.state==='cancelled'?'<p>Render stopped. Your edit is safe.</p>':j.state==='failed'?'<p class="warning">'+esc(j.error)+'</p>'+btn('render','Retry current timeline','render','outline'):btn('cancel','Cancel','close','outline',j.id))+'</div>').join('')||'<p>No jobs in this session. Use Render to export a timeline.</p>';
  if(list.some(x=>!['done','failed','cancelled'].includes(x.state)))timer=setTimeout(()=>queue().catch(error),750);
}
async function changed(result){
  await openProject(pid,result.index);
}
async function command(op,arg,button){
  if((changes.size||writing)&&!['write','apply','revert','play','reset','settings','close','folder','queue','cancel','download'].includes(op))
    throw Error('Save your version or reset the inspector first.');
  switch(op){
    case 'home':return dashboard();
    case 'board':return storyboard();
    case 'toolbox':{
      const choices=pid?btn('concept','Story notes','edit')+$('.subnav').innerHTML:
        btn('create','Manual studio','edit')+btn('openChat','Chat bridge','chat')+btn('openAI','Integrated AI','star')+btn('dev','Developer','code');
      show('toolbox','Studio tools','<nav class="controls">'+choices+'</nav>');
      return;
    }
    case 'concept':return concept();
    case 'shift':{
      const [i,delta]=arg.split('/').map(Number);
      return reorder(i,i+delta,true);
    }
    case 'annotate':{
      await openProject(pid,+arg);
      $('[data-pane="Notes"]').click();
      $('#caption').focus();return;
    }
    case 'writeConcept':{
      const concept=$('#concept').value;
      const {rev}=await call('journal',{rev:project.rev,concept});
      project.rev=rev;project.book.concept=concept;
      modal.close();notify('Story notes saved.');return;
    }
    case 'write':{
      const entry={caption:$('#caption').value.trim(),purpose:$('#purpose').value.trim(),notes:$('#annotation').value.trim()};
      const {rev}=await call('journal',{...selectedRef(),rev:project.rev,...entry});
      project.rev=rev;project.book.shots[clip]=entry;writing=false;
      const shot=project.shots[clip];
      $('.stack .active').outerHTML=boardCard(shot,clip);
      $('.clip.active small').textContent=pad(clip+1)+' · '+shotTitle(clip)+' · '+shot.seconds+'s';
      notify('Shot notes saved.');return;
    }
    case 'close':modal.close();return;
    case 'create':return createDialog();
    case 'confirm':{
      const id=(await call('create',{title:$('#title').value})).id;
      const next=selected;await openProject(id);
      if(next)return command(next);
      return addPanel();
    }
    case 'projects':show(op,'Projects','<div class="controls">'+home.projects.map(p=>tile(p,'open',p.id,p.refs.length+' scenes')).join('')+'</div>');return;
    case 'open':return openFilm(arg);
    case 'shot':{
      const keyboard=button?.matches(':focus-visible');
      await openProject(pid,+arg);
      if(keyboard)$(window.innerWidth<=920?'.clip.active':'.stack .active')?.focus({preventScroll:true});
      return;
    }
    case 'add':return addPanel();
    case 'manual':show(op,'Create a scene','<div class="controls"><label>Title<input id="title" maxlength="64" value="My scene"></label></div>'+select('kind','Object',['torus','sphere','box','icosahedron','blank'])+select('look','Palette',['jade','twilight','ochre','polar'])+'<label class="field">Object color<input type="color" id="color" value="#ffac51"></label><p>Choose blank to start with a title card.</p>'+btn('make','Create scene','plus','action'));return;
    case 'make':return changed(await call('new',{title:$('#title').value,kind:$('#kind').value,look:$('#look').value,color:$('#color').value}));
    case 'example':
      if(!pid)pid=(await call('create',{title:home.starters.find(x=>x[0]===arg)[1]})).id;
      return changed(await call('starter',{name:arg}));
    case 'settings':return settings();
    case 'playAll':{
      const target=+arg||0,id=pid,seq=opening+1;
      await openProject(id,target);
      if(opening!==seq||pid!==id||!live)return;
      draw(0);
      return command('play','sequence');
    }
    case 'play':{
      if(!live)return;
      if(playing)return stop();
      if(frame>=live.params.seconds*30-1)frame=0;
      playing=true;$('#play').innerHTML=icon('pause');
      const t=performance.now()-frame*1000/30;
      const tick=now=>{
        if(!playing)return;
        try{draw(Math.floor((now-t)*.03))}catch(e){stop();error(e);return}
        if(frame===live.params.seconds*30-1){
          stop();
          if(arg==='sequence'&&!modal.open&&clip+1<project.refs.length)command('playAll',clip+1).catch(error);
        }else loop=requestAnimationFrame(tick);
      };
      loop=requestAnimationFrame(tick);return;
    }
    case 'reset':stop();draw(0);return;
    case 'duplicate':case 'remove':case 'back':case 'next':
      await call('arrange',{index:clip,rev:project.rev,move:{duplicate:'copy',remove:'remove',back:-1,next:1}[op]});
      return openProject(pid,clip+({back:-1,next:1,duplicate:1}[op]??0));
    case 'apply':await changed(await call('edit',{...selectedRef(),edits:[...changes]}));notify('New version saved. The original is in your library.');return;
    case 'revert':return openProject(pid,clip);
    case 'assets':show(op,'Project assets','<p>Import a local PNG as an image card. Bring embedded model dependencies in a ScenePack.</p><div class="row">'+btn('png','Import PNG','image','outline')+btn('pack','Import ScenePack','up','outline')+'</div><p>Selected scene dependencies</p><pre>'+esc(item?.files.map(([hash,k])=>k+' · '+hash.slice(0,16)).join('\n')||(item?.image?'PNG image':'No external assets'))+'</pre><small>PNG limit 2 MiB. Use RGB or RGBA without metadata.</small>');return;
    case 'openImport':return createDialog('pack');
    case 'pack':case 'png':$('#upload').accept=op==='png'?'.png':'.tscene';$('#upload').click();return;
    case 'export':if(!item)throw Error('Select a scene first.');
      show(op,'Export selected scene','<p>Share the current version of '+esc(project.shots[clip].title)+'. For a movie of the full timeline, use Render.</p><div class="controls">'+btn('savePack','ScenePack · .tscene','box','outline')+
        (item.image?'':btn('html','Interactive player · .html','play','outline'))+btn('folder','Open output folder','folder')+'</div>');return;
    case 'savePack':case 'html':{
      const {artifact}=await call('export',{ref:current(),html:op==='html'});
      show('exported','Export saved','<p>'+esc(artifact.name)+' is in your project’s Exports folder.</p>'+btn('download','Download a copy','down','action',artifact.ticket+'|'+artifact.name)+btn('folder','Open folder','folder'));return;
    }
    case 'download':return fileSave(...arg.split('|'));
    case 'folder':return call('folder');
    case 'all':return library();
    case 'reuse':return changed(await call('reuse',{from:rows[arg].pid,ref:rows[arg].ref}));
    case 'tags':show(op,'Scene tags','<p>Comma-separated words with lowercase letters, numbers and hyphens.</p><input id="tags" value="'+esc(item.tags.join(', '))+'"><div class="controls">'+btn('saveTags','Save tags','','action')+'</div>');return;
    case 'saveTags':await call('tags',{ref:current(),tags:$('#tags').value.split(',').map(s=>s.trim()).filter(Boolean)});return openProject(pid,clip);
    case 'recipes':return recipes();
    case 'part':case 'promote':await call('promote',{ref:current(),...op==='part'?{node:$('#node').value}:{recipe:arg}});return recipes();
    case 'piece':return piece(arg);
    case 'build':return changed(await call('build',{digest:selected.digest,look:$('#look').value,values:Object.fromEntries([...document.querySelectorAll('[data-value]')].map(el=>[el.dataset.value,el.valueAsNumber]))}));
    case 'openChat':return createDialog('bridge');
    case 'openAI':return createDialog('integrated');
    case 'bridge':case 'integrated':return bridge(op==='integrated');
    case 'copyPrompt':await navigator.clipboard.writeText($('#prompt').value);button.textContent='Copied';return;
    case 'context':download(new Blob([JSON.stringify({instructions:$('#prompt').value,revision:item?.bridge},null,2)],{type:'application/json'}),'taranoxa-context.json');return;
    case 'ask':{
      const response=await call('chat',{prompt:$('#prompt').value,model:$('#model').value});
      if(button.isConnected)$('#answer').value=response.text;return;
    }
    case 'sample':$('#answer').value=JSON.stringify(template,null,2);$('#answer').focus();return;
    case 'response':$('#response').click();return;
    case 'validate':{
      let data;
      try{data=JSON.parse($('#answer').value)}catch{throw Error($('#answer').value.trim()?'Paste only the JSON response, without code fences or commentary.':'Paste your chat reply here, or choose Try sample reply first.')}
      return changed(await call('response',{...selectedRef(),data}));
    }
    case 'dev':{
      const config=pid?await call('config'):null;
      show(op,'MCP & developer mode','<p>The studio runs independently. A compatible client can launch a separate stdio server for one project. This view has no connection to your chat account.</p>'+
        (config?'<p>'+ (config.connected?'Connected · recent MCP heartbeat':'No active MCP session detected')+' · reopen to refresh.</p><p>Read-only access · search, inspect, validate and diagnose. Add this configuration in your client, then ask it to call schema. Keep local paths private.</p><pre id="config">'+esc(JSON.stringify(config.config,null,2))+'</pre>'+btn('copyConfig','Copy MCP configuration','copy','outline'):'<p>Open a project first to get a scoped configuration.</p>'));return;
    }
    case 'copyConfig':await navigator.clipboard.writeText($('#config').textContent);button.textContent='Copied';return;
    case 'render':return renderPanel();
    case 'single':
    case 'submit':await call('render',{rev:project.rev,index:clip,single:op==='single',settings:{quality:$('#quality').value,height:+$('#height').value.split(' × ')[1],fps:+$('#fps').value,sound:$('#sound').value,volume:+$('#volume').value}});return command('queue');
    case 'queue':show(op,'Render queue','<div id="jobs"><p>Loading jobs…</p></div>'+btn('folder','Open output folder','folder','outline'));return queue();
    case 'cancel':await call('cancel',{id:arg});return queue();
    default:return guideAction(op,arg,button);
  }
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]');
  if(!b||b.disabled||moving)return;
  if($('#error'))$('#error').textContent='';
  const op=b.dataset.act;
  const entitled=['example','open','make','validate','build','submit','html','savePack','ask','apply','write','reuse','beginFilm','applyFilm','finishFilm','rewriteFilm'].includes(op);
  if(entitled)b.classList.add('busy');
  b.disabled=true;
  try{await command(op,b.dataset.arg,b)}catch(e){error(e)}finally{b.classList.remove('busy');b.disabled=false}
});
$('#upload').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';
  if(!f)return;
  try{await changed(await call(e.target.accept==='.png'?'png':'pack',{},f))}catch(e){error(e)}
};
$('#response').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';
  if(!f)return;
  if(f.size>160*1024)return error(Error('JSON response is too large.'));
  $('#answer').value=await f.text();
};
window.addEventListener('beforeunload',e=>{if(changes.size||writing){e.preventDefault();e.returnValue=''}});
dashboard().catch(error);
