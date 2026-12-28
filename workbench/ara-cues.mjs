// Resolve events across a single script. Keep word indices until compose knows
// the actual cut handles and word timings, so replacing a take retimes the acting.
const actions = [
  [/\b(?:menertawakan|tertawa|ketawa|mengejek|ngakak|segede gini|haha+)\b/i,'laughing','laugh'],
  [/\b(?:nggak|tidak|gak|ngga|tak) takut\b/i,'smug','tilt'],
  [/\b(?:takut|gemetar|ketakutan|merinding|ngeri)\b/i,'scared','shiver'],
  [/\b(?:panik|tolong|awas|kabur)\b/i,'panic','gasp'],
  [/\b(?:terkejut|kaget|terperanjat|ternyata|rupanya|astaga|hah|anehnya)\b/i,'shocked','gasp'],
  [/\b(?:menggeleng|menolak|nggak|enggak|bukan|jangan|gak|tidak)\b/i,'calm','shake'],
  [/\b(?:mengangguk|setuju|siap|oke|betul|benar|iya)\b/i,'proud','nod'],
  [/\b(?:makasih|terima kasih|bersyukur|senang|tersenyum)\b/i,'happy','nod'],
  [/\b(?:menghela|lelah|capek|mengantuk|ngantuk|letih)\b/i,'tired','sigh'],
  [/\b(?:memohon|mohon|minta maaf|maaf|anterin|antarkan)\b/i,'pleading','shrink'],
  [/\b(?:marah|membentak|membalas|berteriak|tadi kan)\b/i,'angry','lunge'],
  [/\b(?:mengajak|duluan|ikut|ngikut|silakan|ayo)\b/i,'curious','nod'],
  [/\b(?:bingung|heran|memperhatikan|bertanya|kenapa|kok|apa|terus|mana|nyari)\b|\?/i,'curious','tilt'],
  [/!/, 'excited','perk'],
];
const device=/\b(?:hp|ponsel|hape|gawai|handphone|smartphone|telepon|telpon)(?:nya|ku|mu)?\b/i;
const bell=/\b(?:berbunyi|berdering|bunyi|bergetar|berdenting)\b/i;
const message=/\b(?:orderan?|notifikasi|pesan|chat|sms|wa|panggilan)\s+(?:baru|masuk)|\b(?:dapet|dapat|menerima|ada|masuk)\s+(?:sebuah )?(?:orderan?|notifikasi|chat|sms|wa|panggilan)\b/i;
const read=/\b(?:cek|ngecek|mengecek|membaca|baca|melihat|melirik|menatap|menggeser|scroll|mengetuk|membuka)\b/i;
const screen=/\b(?:layar|chat|pesan|wa|aplikasi|notifikasi|sms|orderan)(?:nya|ku|mu)?\b/i;
const leave=/\b(?:simpan|menyimpan|mengantongi|menaruh|meletakkan|menutup|menurunkan|menjatuhkan|memberikan|menyerahkan|hilang|kehilangan|tanpa)\b/i;
const driver=/\b(?:ojol|ojek online|tukang ojek|pengemudi ojek|(?:naik|mengendarai|mengendarai sepeda|memacu|menunggangi|membawa|mengemudikan) (?:sepeda )?motor(?:nya)?)\b/i;
const gate=/\b(?:makam|kuburan|pemakaman|tpu)\b/i;
const travel=/\b(?:melintas\w*|melewati|melaju|meluncur|menyeberang|memacu|ngebut|berangkat|berkendara)\b/i;
const repeat=/\b(?:bolak[- ]balik|mondar[- ]mandir|berulang kali|hilir mudik)\b/i;
const jump=/\b(?:jam|menit|hari|tahun) (?:kemudian|berlalu)|\b(?:besoknya|keesokan|esok|pindah)\b/i;
const timeWords=['nol','satu','dua','tiga','empat','lima','enam','tujuh','delapan','sembilan','sepuluh','sebelas','dua belas'];
const number=s=>Number.isFinite(+s)?+s:timeWords.indexOf(s.toLowerCase());
const hourRE=new RegExp('\\b(?:jam|pukul) (\\d{1,2}|'+[...timeWords].reverse().join('|')+')(?:[.:](\\d\\d))?\\s*(pagi|malam|siang|sore)?\\b','i');
const laterRE=new RegExp('\\b(\\d+|'+[...timeWords].reverse().join('|')+') (jam|menit) (?:kemudian|berlalu)\\b','i');
const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+'.'+String(t%60).padStart(2,'0');
function word(text,re) {
  const at=typeof re==='number'?re:text.search(re);
  return at<=0 ? 0 : text.slice(0,at).trim().split(/\s+/).length-(/^\s*[?!]/.test(text.slice(at))?1:0);
}
const id=a=>a?.name?.toLowerCase();
export function readCues(list) {
  const people=new Map();
  for(const {actors=[]} of list) for(const a of actors) if(a.name && (!people.has(id(a))||a.ara))people.set(id(a),a);
  const roster=[...people.keys()].map(name=>[name,new RegExp('\\b'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i')]);
  const voices=list.map(s=>s.speaker?.toLowerCase());
  const riders=new Set();
  let phone, display, glance, incoming=false, shop, road, crossed=false, loop=false, now, passed=false;
  return list.map((shot,i)=>{
    const {text=''}=shot, speaking=voices[i], narration=!speaking;
    const future=voices.slice(i+1).filter(v=>people.has(v));
    const mentioned=roster.map(([n,pattern])=>[n,text.search(pattern)])
      .filter(([,at])=>at>=0).sort((a,b)=>a[1]-b[1]).map(([n])=>n);
    const lead=speaking||mentioned[0]||id(shot.actors?.[0]);
    const select=names=>{
      const cast=names.map(name=>shot.actors?.find(a=>id(a)===name) ?? people.get(name)).filter(Boolean);
      if(cast.length)shot.actors=cast.map(a=>({...a,action:speaking===id(a)?'talk':'idle'}));
    };
    const skip=narration&&jump.test(text), when=narration&&text.match(hourRE), later=narration&&text.match(laterRE);
    if(skip || /\b(?:turun dari motor|masuk (?:ke )?(?:rumah|kantor|kelas|toko))\b/i.test(text))phone=undefined;
    if(when && number(when[1])<24 && +(when[2]||0)<60) {
      let h=number(when[1]);
      if(/^(?:malam|sore|siang)$/i.test(when[3])&&h<12)h+=12;
      if(h===12&&/malam|pagi/i.test(when[3])) h=0;
      now=h*60+ +(when[2]||0);
    } else if(later&&now!=null)now=(now+number(later[1])*(later[2].toLowerCase()==='jam'?60:1))%1440;
    else if(skip||narration && /\b(?:pagi|malam|sore|siang|fajar|senja)\b/i.test(text))now=undefined;
    if(now!=null)shot.time=now<300||now>=1080?'malam':now<660?'pagi':now<900?'siang':'sore';
    const cue={};
    if((when||later)&&now!=null)cue.clock=clock(now);
    if(skip)cue.reset=true;
    const action=actions.find(([re])=>re.test(text));
    if(action) {
      const [re,mood,beat]=action;
      Object.assign(cue,{mood,beat,word:Math.max(0,word(text,re))});
    }
    if(/(?:[?]|duluan|ikut|menunjuk|silakan|ayo|tadi kan)/i.test(text))cue.gesture=true;
    if(narration && (/\b(?:turun dari motor|masuk (?:ke )?(?:rumah|kantor|kelas|toko)|parkir|keesokan)\b/i.test(text)||skip&&!later)){
      riders.clear();road=shop=undefined;loop=crossed=passed=false;
    }
    if(narration && driver.test(text) && !/\b(?:menunggu|memesan|pesan|memanggil|menanti|menyetop) (?:ojol|ojek)\b/i.test(text)){
      if(!road) {
        const route=list.slice(i).find(s=>gate.test(s.text)||/\b(?:turun dari motor|keesokan)\b/i.test(s.text));
        road=route && gate.test(route.text)?{kind:'makam',seed:route.scenery?.seed||710,mood:'plain'}:shot.scenery??{kind:'depot',seed:710};
      }
      if(lead && riders.size<2 && (!riders.size||mentioned.length))riders.add(lead);
      if(/\b(?:berdua|juga|bersama|sama|masing-masing|dua pengemudi)\b/i.test(text)){
        const other=[...mentioned,...future].find(n=>!riders.has(n));
        if(other && riders.size<2)riders.add(other);
      }
    }
    if(road && narration && /\b(?:penjual|pedagang|pemilik warung)\b/i.test(text))shop=mentioned.find(n=>!riders.has(n)&&people.get(n)?.ara)??future.find(n=>!riders.has(n));
    const ring=device.test(text)&&bell.test(text);
    const alert=message.test(text)&&!/\b(?:belum|tidak|nggak|gak) (?:ada |dapat |dapet )?(?:pesan|order|orderan|notifikasi)\b/i.test(text);
    const photo=phone && /\b(?:foto|profil|nama|pengirim|pelanggan|pemesan|di layar|isinya)\w*\b/i.test(text) && !speaking;
    const reading=(device.test(text)||screen.test(text))&&read.test(text)&&!leave.test(text);
    const who=photo?phone:!speaking && !mentioned.length && phone && (alert||reading)?phone:lead;
    if(ring||alert||photo||reading){
      const previous=phone;
      if(incoming && previous && previous!==who)cue.stow=previous;
      if(!photo){incoming=ring||alert;glance=undefined;}
      phone=who;
      if(narration && phone && (ring||alert||photo))select([phone]);
      cue.device=ring?'ring':photo?'reveal':'read';
      cue.owner=phone;
      cue.deviceWord=word(text,ring?bell:photo&&mentioned.length?text.toLowerCase().lastIndexOf(mentioned.at(-1)):alert?message:read);
      if(alert)cue.notice=/order/i.test(text)?'order':'message';
      if(cue.notice||!photo)display=cue.notice??'message';
      cue.screen=display;
      if(ring||alert&&previous!==phone)cue.ping=true;
      if(photo && mentioned.length) {
        const name=mentioned.at(-1);
        cue.photo=people.get(name).name;
        cue.glance=glance=phone.localeCompare(name)<=0?1:-1;
      }
      if(ring||photo)Object.assign(cue,{mood:'shocked',beat:'gasp',word:cue.deviceWord});
      else if(!action)Object.assign(cue,{mood:'curious',beat:'tilt',word:cue.deviceWord});
    } else if(device.test(text)&&leave.test(text))phone=undefined;
    else if(speaking&&speaking===phone && /\b(?:foto|layar|pelanggan|pengirim)\w*\b/i.test(list[i-1]?.text||'')){
      cue.device='lower';cue.owner=phone;cue.screen=display;cue.glance=glance;phone=undefined;
    } else if(phone && !screen.test(text) && !device.test(text)){
      if(shot.sentence!=null && shot.sentence===list[i-1]?.sentence && shot.actors?.some(a=>id(a)===phone)) {
        cue.owner=phone;cue.device='hold';cue.screen=display;
      }else if(!shot.silent){
        if(incoming)cue.stow=phone;
        phone=undefined;
      }
    }
    if(!road)return cue;
    const drivers=[...riders].slice(0,2);
    const vendor=shop && (speaking===shop || narration && /\b(?:penjual|pedagang|warung)\b/i.test(text));
    if(speaking&&!riders.has(speaking)&&!vendor)return cue;
    if(!drivers.length)return cue;
    shot.scenery={...road};
    if(repeat.test(text))loop=true;
    const pass=narration && !cue.device && (travel.test(text)||later||repeat.test(text));
    if(vendor) {
      select([shop]);cue.vendor=true;
      if(narration)cue.intro=true;
    }else{
      if(cue.device && cue.device!=='lower')select([cue.owner]);
      else select(drivers);
      cue.drivers=drivers;
      cue.mark=road.kind==='makam'?(passed?0:crossed?4.5:-5.25):0;
      if(gate.test(text)&&!crossed&&!pass)cue.landmark=word(text,gate);
      if(pass){
        cue.travel=crossed?-1:1;
        crossed=!crossed;
        passed=!!later;
      }
      if(shop)cue.observer=true;
      if(passed&&!pass&&!cue.mood)Object.assign(cue,{mood:'tired',beat:'sigh',word:0});
      if(loop&&i===list.length-1&&!pass)cue.depart=crossed?-1:1;
    }
    return cue;
  });
}
