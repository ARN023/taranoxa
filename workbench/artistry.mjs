// Artistic choices compile to existing Director instructions. No new render path.
import {fields} from '../src/scene/spec.js';
import {artDirection} from '../src/graph/direction.js';

const moods={
  wonder:{temper:'eager',wind:1,wait:.28,air:.073,haze:.68,pitch:196},
  solitude:{temper:'wary',wind:.38,wait:.71,air:.105,haze:.94,pitch:130.8},
  suspense:{temper:'wary',wind:1.5,wait:.58,air:.12,haze:.83,pitch:110},
  gentle:{temper:'gentle',wind:.63,wait:.4,air:.066,haze:.56,pitch:174.6}
};
const colors={
  paper:{zenith:'#de834d',horizon:'#ffdfa3',leaf:'#49746b',stone:'#83554b',mist:'#f8c99a',accent:'#ffdf89'},
  diagram:{zenith:'#c1d6db',horizon:'#ebefeb',leaf:'#719fa2',mist:'#d8e9e6',stone:'#427984',accent:'#ff953a'}
};
export function profile(input){
  fields(input,['language','mood','form','detail','pace','warm'],'artistry');
  const {language='cinema',mood='wonder',form='story',detail='balanced',pace=1,warm=false}=input;
  if(!['cinema','diagram','paper'].includes(language)||!Object.hasOwn(moods,mood)||typeof mood!=='string'||
    !['story','explain','portrait'].includes(form)||!['light','balanced','film'].includes(detail)||
    ![.5,1].includes(pace)||typeof warm!=='boolean')throw Error('Periksa arahan visual.');
  return {language,mood,form,detail,pace,warm};
}
export function interpret(text){
  if(typeof text!=='string'||!text.trim()||text.length>800)throw Error('Tulis satu permintaan singkat.');
  const t=text.toLowerCase(),patch={};
  if(/empty|atmospher|atmosfer|richer|hidup|kaya|kosong|suasana|detail/.test(t))patch.world=true;
  if(/express|ekspres|mechanical|kaku|character|tokoh|karakter/.test(t))patch.acting=true;
  if(/camera|kamera/.test(t))patch.lens=true;
  if(/slower|slow down|lambat|pelan/.test(t)){patch.pace=.5;patch.lens=true}
  if(/warm|hangat/.test(t))patch.warm=true;
  if(/myster|misteri|tegang/.test(t))patch.mood='suspense';
  if(/solitude|lonely|sepi/.test(t))patch.mood='solitude';
  if(/storybook|paper|kertas|buku/.test(t))patch.language='paper';
  if(/diagram|teknis|jelas|explanation/.test(t)){patch.language='diagram';patch.form='explain'}
  if(/cinema|sinem/.test(t))patch.language='cinema';
  if(!Object.keys(patch).length)throw Error('Arahan lokal belum mengenali perubahan ini. Coba “kamera lebih pelan”, “suasana hangat” atau gunakan chat eksternal.');
  return patch;
}
export function purpose(form,i,n){
  const arc={story:['Ruang','Pendekatan','Keraguan','Penemuan','Jawaban'],
    explain:['Sistem','Sumber','Proses','Dampak','Kesimpulan'],portrait:['Siluet','Gerak','Detail','Fungsi','Keseluruhan']};
  return arc[form][n===1?2:Math.round(4*i/(n-1))];
}
function lens(camera,hero,plan,beat,index,n,wide){
  const paper=plan.language==='paper',diagram=plan.language==='diagram';
  if(camera?.type||camera?.span!==undefined)return camera;
  const finish=index===n-1;
  if(!camera&&!hero)return;
  const c={...(camera??{shot:index===0?'reveal':finish?'medium':'track',focus:hero.id})};
  if(!c.shot)return c;
  const span=c.distance??({establishing:16,medium:5,close:3,shoulder:4,track:7,reveal:10})[c.shot];
  if(!span)return c;
  if(diagram||paper){
    return {target:c.target??[0,c.shot==='close'?2:1.36,0],...(c.focus?{focus:c.focus}:{}),
      distance:14,span:Math.max(2.35,span*(paper?.72:.82)),elevation:paper?1.38:10,
      azimuth:paper?.02:.79,sweep:paper&&index===0?.084:0};
  }
  const hold=plan.form==='explain'||finish&&plan.mood==='solitude';
  if(wide&&plan.mood==='solitude'&&!index&&!c.third)c.third='left';
  if(c.shot==='reveal')c.elevation??=1.92;
  c.sweep=hold?0:Math.max(-.11*beat.seconds,Math.min(.11*beat.seconds,c.sweep??(c.shot==='reveal'?.37:0)))*plan.pace;
  c.push=hold?0:(c.push??(c.shot==='reveal'?1.2:c.shot==='close'?.18:0))*plan.pace;
  return c;
}
function finish(parts,language){
  for(const p of parts){
    if(Array.isArray(p.parts)){finish(p.parts,language);continue}
    if(p.metal!==undefined&&typeof p.metal!=='number'||p.matte!==undefined&&typeof p.matte!=='number')continue;
    if(language==='paper'){p.metal=0;p.matte=1}
    if(language==='diagram'){p.metal=.18;p.matte=.46}
  }
}
// Invert the rig's trapezoidal journey to locate half-stride ground contacts.
// Explicit act on a studio actor only. Imported rigs can have different gait parameters.
export function contacts(hero,from,length){
  const a=hero?.act;
  if(!a||!Array.isArray(a.to)||hero.kind!=='actor')return [];
  const start=a.start??0,stop=a.arrive??start+1;
  const distance=Math.hypot(...a.to.map((v,i)=>v-(hero.at?.[i]??0)));
  const cycles=Math.max(1,Math.round(distance/Math.max(.1,hero.options?.stride??.79)));
  if(!(distance>0&&cycles<=180&&stop>start))return [];
  const times=[];
  for(let k=1;k<=2*cycles&&times.length<8;k++){
    const d=k/(2*cycles)*.85;
    const f=d<.075?Math.sqrt(.3*d):d>.775?1-Math.sqrt(.3*(.85-d)):d+.075;
    const frame=Math.round((start+(stop-start)*f)*30+1e-8)-from*30;
    if(frame>=0&&frame<length*30)times.push(frame);
  }
  return times;
}
function mechanisms(parts){
  for(const p of parts??[]){
    if(Array.isArray(p.spin)&&typeof p.spin[1]==='number'&&p.spin[1]!==0)return {rate:Math.abs(p.spin[1]),start:p.spin[2]??0};
    if(Array.isArray(p.parts)){
      const sub=mechanisms(p.parts);
      if(sub)return sub;
    }
  }
}
export function arrange(original,choice,ratio,patch={}){
  const story=structuredClone(original);
  const {shared,beats}=story,notes=[];
  const p=profile(choice??{pace:patch.pace,warm:patch.warm}),m=moods[p.mood],paper=p.language==='paper',diagram=p.language==='diagram';
  const sets=[shared,...beats],subjects=sets.flatMap(s=>s.subjects??[]);
  const world=subjects.find(s=>s.kind==='landscape');
  const active=!!choice||Object.keys(patch).length>0;
  if(!active)return {story,notes};
  const all=!!choice||patch.language||patch.mood;
  const look=artDirection({...shared.art,...colors[p.language],...(!paper&&!diagram&&p.detail!=='light'?{finish:p.detail==='film'?'cinematic':'standard'}:{}),quality:p.detail==='film'?'film':'draft',
    haze:m.haze,...(p.mood==='solitude'?{zenith:'#131d48',horizon:'#816b99',rim:'#aacbff',mist:'#aa99bb'}:{}),
    ...(p.mood==='suspense'?{zenith:'#081d29',horizon:'#597987',rim:'#62bfc4',key:'#ffc277'}:{}),
    ...(p.warm?{key:'#ffbe76',horizon:'#ff996c'}:{})});
  if(look.world){
    if(patch.world){
      look.world.detail=Math.min(1,look.world.detail+.2);
      look.world.wind=Math.min(2,Math.max(look.world.wind,m.wind)*1.16);
    }
    if(patch.warm&&!look.light)look.world.light='golden';
  }
  if(all||patch.world||patch.warm)shared.art=look;
  if(world&&(all||patch.world)){
    if(!shared.backdrop&&!diagram){
      const x=p.mood==='solitude'?963:347;
      shared.backdrop=[{type:'circle',x,y:137,radius:paper?89:49,color:look.ink,opacity:.94,glow:!paper},
        ...[0,1,2,3].map(i=>({type:'circle',x:['+',119+i*328,['*',2.3,'t']],y:144+i%3*43,
          sx:4.6,sy:.39,radius:23,color:look.ink,opacity:paper?.62:.16}))];
    }
    if(!shared.lighting)shared.lighting=paper?{ambient:2.49,key:1.45,rim:.48,tint:'#ffe3af'}:
      diagram?{ambient:2.1,key:2.1,rim:1.42,tint:'#ffffff'}:
      [{type:'ambient',color:look.ink,intensity:p.mood==='solitude'?.68:1.01},
       {type:'directional',color:look.key,x:6*look.side,y:6,z:3,intensity:3.17,shadow:p.detail!=='light'},
       {type:'directional',color:look.rim,x:-5*look.side,y:5,z:-7,intensity:4.6}];
  }
  if((paper||diagram)&&all)for(const recipe of Object.values(shared.recipes??{}))finish(recipe.parts,p.language);
  for(const set of sets){
    for(const s of [...(set.subjects??[])]){
      if(s.kind==='landscape'&&(all||patch.world)){
        s.options={...s.options,breeze:diagram?0:patch.world?Math.min(2,m.wind*1.4):m.wind,...(p.detail==='light'?{}:{treatment:p.language})};
      }
      if(s.kind==='actor'&&s.act&&(all||patch.acting)){
        const act=s.act;
        act.temper=patch.acting&&m.temper==='eager'?'wary':m.temper;
        if(act.start===undefined&&act.arrive>1){
          const wait=patch.acting?m.wait+.27:m.wait;
          const distance=Array.isArray(act.to)?Math.hypot(...act.to.map((v,k)=>v-(s.at?.[k]??0))):0;
          const strides=Math.max(1,Math.round(distance/Math.max(.1,s.options?.stride??.79)));
          act.start=Math.max(0,Math.min(wait,act.arrive*.27,act.arrive-strides/2.55-.001));
        }
      }
      if((all||patch.world)&&world?.options?.water===false&&['actor','assembly'].includes(s.kind)&&!s.layout&&!s.actions&&!s.window&&
        (s.at?.[1]??0)===(world.options.level??-.85)&&!s.relative){
        set.subjects.push({id:'shade'+set.subjects.length,kind:'raw',relative:{to:s.id,offset:[0,.009,0]},
          nodes:[{type:'sphere',radius:1,sx:.62,sz:.39,sy:.009,opacity:paper?.42:.34,color:'#071824',unlit:true}]});
      }
    }
  }
  let at=0;
  for(const [i,beat] of beats.entries()){
    const hero=[...(shared.subjects??[]),...(beat.subjects??[])].find(s=>s.kind==='actor');
    if(all||patch.lens){
      const c=lens(beat.camera??shared.camera,hero,p,beat,i,beats.length,ratio==='16:9');
      if(c){
        if(patch.lens&&c.shot&&Number.isFinite(c.push)&&!patch.pace){
          if(i===beats.length-1){c.sweep*=.32;c.push=-.82}
          else if(c.shot==='track'){c.push=.11;c.sweep*=.42}
          else c.sweep*=.78;
        }
        beat.camera=c;
      }
    }
    const start=beat.reset?0:at;
    const act=hero?.act;
    const audio={air:(world||look.world)&&!diagram?m.air:0,pitch:m.pitch*[1,1.12,1.5,1.33,2][Math.round(i*4/Math.max(1,beats.length-1))],
      rest:p.mood==='solitude'&&!i||p.form==='explain',steps:contacts(hero,start,beat.seconds)};
    if((world&&world.options?.water!==false||look.world?.biome==='river')&&!diagram)audio.river=true;
    const part=[...(shared.subjects??[]),...(beat.subjects??[])].find(s=>s.kind==='assembly');
    const drive=part&&mechanisms(shared.recipes?.[part.from]?.parts);
    if(drive&&Number.isFinite(drive.start)&&Number.isFinite(drive.rate)){
      const interval=Math.max(9,Math.min(54,Math.round(30/(drive.rate*2))));
      const first=Math.round(30*(Math.max(0,Math.min(60,drive.start))-start));
      audio.ticks=[];
      for(let i=first+interval*Math.max(0,Math.ceil(-first/interval));i<beat.seconds*30&&audio.ticks.length<6;i+=interval)
        if(i>=0)audio.ticks.push(i);
    }
    const hit=act?.reach===undefined?act?.react:act.reach+.48;
    if(hit>=start&&hit<start+beat.seconds)audio.hit=Math.floor((hit-start)*30);
    notes.push({...(choice?{purpose:purpose(p.form,i,beats.length),audio}:{}),lens:beat.camera?.shot??(beat.camera?.span?'ortho':'still')});
    at+=beat.seconds;
  }
  return {story,notes};
}
export function review(shots){
  const issues=[],lenses=new Set();
  let time=0;
  for(const [i,s] of shots.entries()){
    const length=s.seconds??10;
    if((s.notes?.length??0)>length*19)issues.push('Shot '+(i+1)+' · teks cepat dibaca');
    if(s.lens)lenses.add(s.lens);
    if(i>=2&&s.lens&&shots.slice(i-2,i).every(x=>x.lens===s.lens&&x.seconds===length))issues.push('Shot '+(i+1)+' · periksa pengulangan ritme dan bingkai');
    time+=length;
  }
  return {time,angles:lenses.size,issues:issues.slice(0,12)};
}
