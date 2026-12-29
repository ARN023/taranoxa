// Ara's blocking pass runs after the story reader has assigned names and voices.
// Ownership lives in a single storyboard, never in a global render cache.
import {readCues} from './ara-cues.mjs';
import {perform, pairShot} from './ara-staging.mjs';
import {roleOf} from '../src/realm/roster.js';
import {stageOf} from '../src/realm/setting.js';
import {blinks} from '../src/realm/life.js';
import {limits} from '../src/realm/spec.js';

const nouns = [
  ['wallet','dompet|wallet'], ['ticket','karcis|tiket|ticket|struk|nota|resi'],
  ['money','uang|duit|rupiah|lembaran uang|banknote|cash'],
  ['phone','ponsel|hape|hp|gawai|handphone|smartphone|telepon|telpon|(?:me)?nele?pon|nelpon|menelepon|phone'],
  ['umbrella','payung|umbrella'], ['clock','alarm|arloji|jam weker|jam beker|weker|clock'],
  ['letter','surat|kertas|undangan|letter|amplop|envelope|dokumen'],
  ['bottle','(?:se)?botol|air mineral|bottle'], ['cup','(?:se)?(?:gelas|cangkir|cawan)|kopi|teh|mug|cup'],
  ['book','buku|novel|majalah|book'], ['bag','tas|kantong|belanjaan|bag|kresek'],
  ['onigiri','onigiri|nasi kepal'], ['cloth','kain|sapu tangan|lap|tisu|handuk|cloth'],
  ['tray','nampan|baki|tray'], ['box','kado|kotak|kardus|paket|bingkisan|box'],
  ['key','kunci|key'], ['spoon','sendok|spoon'], ['bowl','(?:se)?mangkuk|mangkok|bowl|bakso'],
  ['apple','apel|apple'], ['pen','pena|pulpen|pensil|spidol|pen'],
].map(([item,source]) => [item,new RegExp('\\b(?:'+source+')(?:nya|mu|ku)?\\b','i')]);
const phoneNoun=nouns.find(([item])=>item==='phone')[1];
const call = /\b(?:menelepon|menelpon|nelpon|nelepon|teleponan|menghubungi|ke telinga|menjawab (?:telepon|panggilan)|mengangkat (?:telepon|panggilan)|angkat (?:telepon|panggilan)|halo|calling)\b/i;
const present = /\b(?:angkat|mengangkat|mengacungkan|menunjukkan|menunjukan|memperlihatkan|memamerkan|menyodorkan|menyerahkan|mengulurkan|nunjukin|tunjuk\w*|angkat\w*|lihat nih|show\w*)\b/i;
const inspect = /\b(?:periksa|memeriksa|cek|mengecek|ngecek|scroll|mengetuk|menatap|melihat|baca|membaca|menghitung|mengamati|mandang|read\w*)\b/i;
const take = /\b(?:memegang|pegang|membawa|bawa|genggam|menggenggam|menenteng|mengambil|ambil|mengeluarkan|ngeluarin|keluarin|meraih|memakai|meminum|minum|menulis|menyodorkan|menerima|memesan|membeli|beli|menemukan|menemukan kembali|membuka|mencatat|menandatangani|holding|taking)\b/i;
const lose = /\b(?:kehilangan|hilang|ketinggalan|tertinggal|mencari|nyari|tanpa|nggak punya|belum punya|tidak (?:ada|membawa|punya)|dicuri|lost)\b/i;
const release = /\b(?:melepas\w*|meletakkan|menaruh|menyimpan|mengantongi|membuang|menjatuhkan|terjatuh|jatuh|melempar|menyerahkan|memberikan|mengembalikan|menutup telepon|menutup panggilan)\b/i;
const transfer = /\b(?:memberikan|menyerahkan|mengembalikan|mengoper|menyodorkan)\b/i;
const shift = /\b(?:keesokan|besok|besoknya|esok|kemarin|malam berikutnya|pindah|keesokan harinya|sehari kemudian|tomorrow)\b/i;
const key = a => a?.name?.toLowerCase();
const reaction = /\b(?:kok|lho|loh|hah|lah|waduh|astaga|apa|siapa|ternyata|serius|aduh|kenapa)\b|[!?]/i;
const strong = new Set(['shocked','scared','panic','angry','laughing','smug','pleading','excited','crying']);
const handFor = text => /\b(?:di |pakai |dengan |ke )?(?:tangan |sebelah )kiri\b/i.test(text) ? 'left' : /\b(?:tangan |sebelah )kanan\b/i.test(text) ? 'right' : null;
function useOf(item,text) {
  if (item === 'phone' && call.test(text)) return 'call';
  if (item === 'phone' && !/menunjuk|nunjukin|memperlihatkan|mengacungkan|tunjuk|pamer|lihat nih|show|menyodorkan|menyerahkan/i.test(text)) return 'inspect';
  if (item === 'umbrella') return 'shelter';
  if ((item === 'bottle' || item === 'cup') && /\b(?:minum|meminum|meneguk|menyeruput)\b/i.test(text)) return 'drink';
  if (item === 'pen' && /tulis/i.test(text)) return 'write';
  return present.test(text) ? 'present' : inspect.test(text) ? 'inspect' : 'carry';
}
const namesIn = (text, actors) => actors.map(a=>[text.toLowerCase().indexOf(key(a)),a]).filter(([at])=>at>=0).sort(([a],[b])=>a-b);

export function planAra(list) {
  const cues=readCues(list);
  const hands = new Map();
  const owned = a => {
    if (!hands.has(key(a))) hands.set(key(a),new Map());
    return hands.get(key(a));
  };
  let lastPlace, lastFrame, wideAt = -3, pairCount = 0;
  const lastReply = list.findLastIndex(s=>s.speaker && !s.silent);
  for (const [i,shot] of list.entries()) {
    const {speaker, text='', weather, scenery} = shot, cue=cues[i];
    const marked = Number.isInteger(shot.emphasis) && shot.emphasis>=0 && shot.emphasis<text.trim().split(/\s+/).length;
    if(marked)cue.word=shot.emphasis;
    if(cue.owner && cues[i+1]?.stow===cue.owner)cue.release=true;
    if(cue.stow) {
      const prior=hands.get(cue.stow);
      for(const [hand,g] of prior??[]) if(g.item==='phone')prior.delete(hand);
    }
    const actors = shot.actors = [...(shot.actors ?? [])];
    if (!actors.length) continue;
    const place = scenery?.kind;
    if (cue.reset || shift.test(text) || lastPlace && place && place !== lastPlace) hands.clear();
    // A person mentioned as the recipient of a phone call is off screen.
    if (!speaker && call.test(text) && actors.length > 1 && !/bersama|samping|berdua/i.test(text)) {
      const before = text.slice(0,text.search(call));
      const caller = namesIn(before,actors)[0]?.[1] ?? actors[0];
      actors.splice(0,actors.length,caller);
    }
    const names = namesIn(text,actors);
    const owner = actors.find(a=>cue.owner && key(a)===cue.owner) ?? actors.find(a => a.name === speaker) ?? names[0]?.[1] ?? actors[0];
    const subject = actors.indexOf(owner);
    const found = nouns.map(([id,re]) => [text.search(re),id]).filter(([at])=>at>=0).sort(([a],[b])=>a-b);
    const action = take.test(text) || present.test(text) || inspect.test(text) || call.test(text) || transfer.test(text);
    const active = owned(owner);
    const onCall=[...active.values()].some(g=>g.item==='phone'&&g.use==='call');
    let target;
    // Bare prices, a quoted wish, and a missing item do not materialise in the hand.
    for (const [n,[at,item]] of found.entries()) {
      const clause = text.slice(n ? Math.max(found[n-1][0]+1, text.lastIndexOf(' dan ',at)) : 0, found[n+1]?.[0]);
      const held = [...active.values()].find(g => g.item === item);
      if (lose.test(clause) && !present.test(clause)) {
        if (held && !speaker) active.delete(held.hand);
        continue;
      }
      if (!action && !held && (speaker || !/\b(?:ada|dengan|tangan|muncul|menggunakan|terlihat|tergenggam|dipegang)\b/i.test(text))) continue;
      const use = useOf(item,text);
      const hint = handFor(clause) ?? (found.length===1 && shot.about ? handFor(shot.about) : null);
      const hand = hint ?? held?.hand ?? (active.has('right') && (!active.has('left') || item !== 'phone') ? 'left' : 'right');
      if (held && held.hand !== hand) active.delete(held.hand);
      if (release.test(clause) && !transfer.test(clause)) { if (held) active.delete(held.hand); continue; }
      const grip = {item,hand,use:use==='carry' && action && !['bag','umbrella'].includes(item) ? 'present' : use};
      active.set(hand,grip);
      if (action || !held) target = {hand, item, use, at};
      if (n===1) break;
    }
    if (cue.device && cue.device!=='ring' && !transfer.test(text) && !call.test(text) &&
        ![...active.values()].some(g=>g.item==='phone' && g.use==='present')) {
      const phone=[...active.values()].find(g=>g.item==='phone');
      const hand=handFor(text)??phone?.hand??handFor(shot.about||'')??(active.has('right')?'left':'right');
      if(!active.has(hand)||active.get(hand).item==='phone'){
        const grip={hand,item:'phone',use:'inspect'};
        active.set(hand,grip);
        target={...grip,at:0};
      }
    }
    if(!found.some(([,item])=>item==='phone') && call.test(text) && !lose.test(text) && !release.test(text)){
      const phone=[...active.values()].find(g=>g.item==='phone');
      if(phone || !/\bhalo\b/i.test(text)){
        const hand=handFor(text)??phone?.hand??(active.has('right')?'left':'right');
        if(!active.has(hand)||active.get(hand).item==='phone'){
          const grip={hand,item:'phone',use:'call'};
          if(phone)active.delete(phone.hand);
          active.set(hand,grip);target={...grip,at:0};
        }
      }
    }
    if (!found.length && release.test(text)) {
      if (/panggilan/i.test(text)) { for (const [k,g] of active) if (g.use === 'call') active.delete(k); }
      else if (handFor(text)) active.delete(handFor(text)); else active.clear();
    }
    if (!found.length && (present.test(text) || inspect.test(text)) && active.size) {
      const old = active.get(handFor(text)) ?? [...active.values()].at(-1);
      old.use = useOf(old.item,text); target = {...old,at:0};
    }
    if (weather === 'rain' && !active.size && !lose.test(text)) active.set('right',{item:'umbrella',hand:'right',use:'shelter'});
    const props = actors.map((a,index) => roleOf(a,index) ? [...owned(a).values()].map(v=>({...v})) : []);
    if(target?.item==='phone'){
      if(target.use==='call' && !onCall)cue.answer=true;
      const next=list[i+1];
      if(next && release.test(next.text) && !transfer.test(next.text) &&
          phoneNoun.test(next.text) &&
          (!next.speaker || next.speaker===owner.name) && next.actors?.some(a=>key(a)===key(owner)))cue.release=true;
    }
    if(cue.device==='lower' && target)active.delete(target.hand);
    if (target && transfer.test(text)) {
      const recipient = names.map(([,a])=>a).find(a=>a!==owner) ?? actors.find(a=>a!==owner);
      active.delete(target.hand);
      if (recipient) {
        const next = owned(recipient), hand = next.has('right') ? 'left' : 'right';
        next.set(hand, {hand,item:target.item,use:'carry'});
      }
    }
    for (const g of active.values()) if (g.use !== 'call' && g.use !== 'shelter') g.use = 'carry';
    const walk = ['run','walk'].includes(owner.action);
    const focus = target && !['call','drink','shelter'].includes(target.use);
    const newPlace = lastPlace !== place;
    let frame = focus ? 'detail' : walk ? 'follow' : target ? 'medium'
      : newPlace && i ? 'establish' : reaction.test(text) || i === list.length-1 ? 'reaction'
      : actors.length > 1 && (!speaker || i%4 === 0) ? 'pair' : 'medium';
    if (frame === lastFrame && frame === 'reaction' && i < list.length-1) frame = actors.length > 1 && i%3 === 0 ? 'pair' : 'medium';
    if (actors.length>1 && !target && !walk && (i-wideAt>=5 || newPlace) && i!==list.length-1) frame='pair';
    if(cue.travel)frame='pass';
    else if(cue.vendor&&cue.intro)frame='establish';
    // Hold the listener's view of the face through the payoff. A deferred
    // two-shot is still due on the next ordinary exchange.
    else if(cue.device==='reveal'||speaker && (marked || strong.has(cue.mood) || i===lastReply))frame='reaction';
    else if(cue.device==='read' || cue.device==='hold' || cue.device==='lower')frame='read';
    else if(cue.drivers && !speaker && actors.length>1)frame='pair';
    else if(cue.drivers && cue.observer && speaker && i!==list.length-1)frame='pair';
    else if(speaker && frame==='detail')frame='medium';
    if (frame==='pair' || frame==='establish') wideAt=i;
    const word = target?.at > 0 ? text.slice(0,target.at).trim().split(/\s+/).length : 0;
    shot.araPlan = {frame, subject, props, cue, shot:shot.shot, move:shot.move, word, ...(focus ? {hand:target.hand} : {}),
      ...(frame==='pair'?{pair:pairCount++%4}:{}), ...(marked?{emphasis:shot.emphasis}:{})};
    lastPlace = place; lastFrame = frame;
  }
  return list;
}

const round = n => Math.round(n*1000)/1000;
const direction = (yaw,x,y,z) => [x*Math.cos(yaw)+z*Math.sin(yaw), y, z*Math.cos(yaw)-x*Math.sin(yaw)].map(round);
export function blockAra(layer,actors,plan,options) {
  if (!plan) return;
  block(layer,actors,plan,options);
  // A visible shot can start well into the layer. Guard each final cut,
  // including editor overrides, against both closing and reopening lids.
  const {inset=0,frames}=options, start=inset/30, seconds=start+frames/30;
  const cuts=[start,...layer.camera.map(c=>c.t).filter(t=>t>start)];
  for(const a of layer.cast) if(a.who) {
    a.openAt=start;
    a.blink=blinks({...a,seconds}).map(round).filter(t=>t<seconds &&
      cuts.every(c=>t<c-.41 || t>c+.38)).slice(0,limits.marks);
  }
}
function block(layer,actors,plan,{index,shot,move,ratio,said,inset=0,frames}) {
  const {cast} = layer;
  for (const [i,a] of cast.entries()) {
    if (a.who && plan.props?.[i]?.length) a.grips = plan.props[i].map(g=>({...g}));
  }
  // Explicit editor overrides take precedence over the automatic framing.
  if(!cast[plan.subject]?.who)return;
  const manual=(shot!==plan.shot && !(plan.shot==='ots' && shot==='medium')) || move!==plan.move;
  if(manual){
    const original=layer.camera;
    perform(layer,actors,plan,{ratio,said,inset,frames});
    layer.camera=original;
    return;
  }
  const {frame,subject:of} = plan, subject = cast[of];
  if(perform(layer,actors,plan,{ratio,said,inset,frames}))return;
  const moving = cast.some(a=>a.walk);
  if (moving && frame !== 'detail') return;
  const [x,z] = stageOf(layer.place).middle;
  if (!moving && cast.length > 1) {
    const order = cast.map((_,i)=>i).sort((a,b)=>actors[a].name.localeCompare(actors[b].name));
    order.forEach((id,n)=>{
      const side = n - (order.length-1)*.5;
      cast[id].at = [x+side*.89,z+.066*Math.abs(side),-Math.sign(side)*(cast.length>2?.44:.66)];
    });
  }
  // Keep the listener's eyes on the speaker in a reverse angle too.
  if (!moving && cast.length>1) for (const [i,a] of cast.entries()) {
    if (!a.who || a.look || a.grips?.some(g=>['inspect','write','call'].includes(g.use))) continue;
    const partner = i===of ? cast.find(b=>b!==a) : subject;
    const dx=partner.at[0]-a.at[0], dz=partner.at[1]-a.at[1];
    const angle=Math.atan2(dx,dz)-a.at[2];
    const height=roleOf(actors[i],i)?.eyes - roleOf(actors[cast.indexOf(partner)])?.eyes;
    a.look=[[-1,Math.max(-.59,Math.min(.59,angle*.68)),Math.atan2(height||0,Math.max(.7,Math.hypot(dx,dz)))*.68]];
  }
  const scale = roleOf(actors[of]).eyes / 1.61, portrait = ratio === '9:16', yaw = subject.at[2];
  const spin = cast.length === 1 ? (index%2?1:-1) : Math.sign(yaw || 1);
  const lean = (cast.length === 1 ? yaw : .42*yaw) + spin*(index%3)*.064;
  const close = frame === 'reaction';
  const distance = (close ? 1.21 : 1.91)*scale*(portrait?1:.88);
  const cut = {t:0,of,eye:direction(lean,.13*spin,close?.026:-.045,distance),
    look:direction(lean,0,(close?-.064:-.195)*scale,.025),push:direction(lean,-spin*.087,.026,-distance*(close?.13:.096)),fov:close?30:34,soft:close?.92:.7,focus:of};
  if (frame === 'pair' || frame === 'establish') {
    const wide = frame==='establish', d = (wide ? 4.12 : 3.56)+(cast.length-2)*1.31;
    const depth = portrait ? Math.max(wide?3.95:3.13,d*1.17) : wide?3.63:2.17;
    layer.camera=[wide ? {t:0,eye:[x+.225*spin,1.11,z+depth],look:[x,.96,z],fov:37,push:[-.21*spin,.08,-.25],soft:.32}
      : pairShot(cast,plan.pair,x,z,depth)];
  } else if (frame === 'detail' && subject.grips?.some(g => g.hand === plan.hand)) {
    const angle = yaw + (plan.hand === 'left' ? .14 : -.14);
    const detail = {t:0,of,hand:plan.hand,eye:direction(angle,0,.076,portrait?.92:.68),look:[0,0,0],push:direction(angle,.04,0,-.079),fov:34,soft:1};
    const cue = (said?.[plan.word] ?? frames*.4)/30;
    if (frames >= 66 && cue > .74) {
      detail.t = round((inset+Math.min(frames-25, Math.max(14,cue*30-6)))/30);
      layer.camera=[cut,detail];
    } else if (frames >= 65) {
      cut.t = round((inset+frames*.54)/30);
      layer.camera=[detail,cut];
    } else layer.camera=[detail];
  } else layer.camera=[cut];
}
