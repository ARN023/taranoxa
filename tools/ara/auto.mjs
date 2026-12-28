import {crossing} from '../../workbench/ara-staging.mjs';

// A silent exit is only possible if the final recorded word left enough room.
// Keep all dialogue and subtitles in the original shot.
export function direct(board,speech) {
  const last=board.scenes.at(-1), sign=last?.made.araPlan?.cue?.depart;
  // Studio can reserve an extra visual hold after a short take. The CLI
  // encodes exactly the audio clock, including its existing trailing pause.
  if(!last)return;
  const remaining=Math.round(speech.seconds*30)-last.made.speech;
  if(remaining>0 && remaining<last.frames)last.frames=last.made.frames=remaining;
  if(!sign)return;
  const at=Math.ceil((speech.words.at(-1).to+.39)*30);
  const frames=last.frames-(at-last.made.speech);
  if(frames<41||at<=last.made.speech)return;
  const exit=structuredClone(last);
  last.frames-=frames;last.made.frames=last.frames;
  const layer=exit.scene.graph.layers[0];
  exit.scene.graph.layers=[layer];
  delete layer.words;
  for(const a of layer.cast) {
    delete a.loudness;
    a.mood=[[-1,'tired']];
  }
  crossing(layer,sign,frames);
  exit.frames=frames;exit.caption='';exit.inset=0;
  Object.assign(exit.made,{frames,speech:at,inset:0,speaker:null,said:[],silent:true,
    araPlan:{frame:'pass',cue:{travel:sign}}});
  board.scenes.push(exit);
}

export function autoScore(take) {
  const pauses=take.turns.map(({start,count},i)=>{
    const words=take.words.slice(start,start+count).map(w=>w.text).join(' ');
    if(!i)return .47;
    if(i===take.turns.length-1&&count<=4)return 3.15;
    if(/kemudian|berlalu|besoknya/i.test(words))return 1.72;
    if(/berbunyi|bergetar|berdering/i.test(words))return .68;
    if(/ternyata|foto|orderan masuk/i.test(words))return 1.37;
    return undefined;
  });
  return {direct,graphics,mix,pauses,fps:30,tail:2.96,ambienceGain:.025};
}

// The renderer serialises this function into the canvas page. Use a previous
// close-up of the person named in a photo reveal, or fall back to their initial.
export function graphics({speech,plan}) {
  const ease=x=>{const a=Math.min(1,Math.max(0,x));return a*a*(3-2*a);};
  const names=new Set(plan.flatMap(p=>p.cue?.photo?[p.cue.photo.toLowerCase()]:[]));
  const portraits=new Map();
  window.araGraphics=(canvas,i,frame)=>{
    const row=plan[i], cue=row.cue??{}, t=(frame-row.inset)/30, left=row.frames/30-t;
    const ctx=canvas.getContext('2d'), scale=canvas.width/720;
    const who=row.speaker?.toLowerCase();
    if(names.has(who)&&!portraits.has(who)&&row.frame==='reaction'&&t>.26){
      const el=document.createElement('canvas');el.width=el.height=184;
      el.getContext('2d').drawImage(canvas,52*scale,242*scale,616*scale,616*scale,0,0,184,184);
      portraits.set(who,el);
    }
    ctx.save();ctx.scale(scale,scale);
    const shade=ctx.createRadialGradient(360,510,270,360,510,862);
    shade.addColorStop(0,'#080b1e00');shade.addColorStop(1,'#07132857');
    ctx.fillStyle=shade;ctx.fillRect(0,0,720,1280);
    function text(message,x,y,size,color,max=440){
      ctx.font='800 '+size+'px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillStyle=color;ctx.fillText(message,x,y,max);
    }
    function box(x,y,w,h,r,color){
      ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=color;ctx.fill();
    }
    function circle(x,y,r,color){
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    }
    if(cue.clock){
      ctx.save();
      ctx.globalAlpha=ease(t/.2)*ease(left/.29)*ease((2.45-t)/.33);
      box(39,72,174,58,29,'#071b28df');
      circle(67,101,7,row.hour==='night'?'#6ceccc':'#ffd66e');
      text(cue.clock,87,112,32,'#fff8e5');ctx.restore();
    }
    if(cue.notice || cue.photo){
      const photo=cue.photo, known=photo&&t>=row.event-.14;
      const order=cue.notice==='order' || !cue.notice&&plan[i-1]?.cue?.notice==='order';
      const dt=t-(photo?0:Math.max(.09,row.event-.12));
      const opacity=(photo&&plan[i-1]?.cue?.notice?1:ease(dt/.21))*(plan[i+1]?.cue?.photo?1:ease(left/.25));
      ctx.save();ctx.globalAlpha=opacity;
      ctx.translate(90, cue.clock?151:90-32*(1-opacity));ctx.scale(.91,.91);
      ctx.shadowColor='#00182068';ctx.shadowBlur=24*scale;ctx.shadowOffsetY=9*scale;
      box(0,0,593,127,29,'#f9fffc');
      ctx.shadowColor='transparent';
      circle(67,63,44,'#0b7859');
      const portrait=known && portraits.get(photo.toLowerCase());
      if(portrait){ctx.save();ctx.clip();ctx.drawImage(portrait,23,19,88,88);ctx.restore();}
      else text(known?photo[0]:'↓',50,80,46,'#ffffff');
      text(order?'ORDER MASUK':'PESAN BARU',136,48,24,'#007451');
      text(known?photo:order?'Penjemputan':'Buka pesan',135,94,42,'#092538',431);
      ctx.restore();
    }
    if(i===plan.length-1&&left<.37){
      ctx.globalAlpha=ease(1-left/.37);
      ctx.fillStyle='#070e18';ctx.fillRect(0,0,720,1280);
    }
    ctx.restore();
  };
}

// Non-musical foley. Wheel passes follow the direction and distance of the
// travelling shots. Keep the middle clear for dialogue and the last pause.
export function mix(bed,speech,rate,plan) {
  const {sin,exp,PI}=Math,tau=2*PI;
  const pass=plan.filter(p=>p.cue?.travel).map(p=>[(p.at+p.frames/2)/30,p.cue.travel,p.cast.length]);
  const pings=plan.filter(p=>p.cue?.ping).map(p=>p.at/30+p.event);
  if(!pings.length&&!plan.some(p=>p.cast.some(a=>a.ride)))return;
  const dawnAt=plan.find(p=>p.hour==='morning')?.at/30;
  const chirps=Number.isFinite(dawnAt)?[1.4,1.72,3.9,7.4,11.2].map(t=>t+dawnAt):[];
  let row=0;
  const fade=(a,b,t)=>Math.max(0,Math.min(1,(t-a)/(b-a)));
  let seed=80,bass=0,rumble=0,air=0,spin=0;
  for(let i=0;i<bed.left.length;i++){
    const t=i/rate,random=(seed=seed*16807%2147483647)/1073741824-1;
    air+=.23*(random-air);bass+=.019*(random-bass);rumble+=.012*(bass-rumble);
    let l=0,r=0;
    while(plan[row+1] && t>=plan[row+1].at/30)row++;
    const shot=plan[row], dawn=shot.hour==='night'?0:1;
    const insects=sin(tau*3887*t+.77*sin(88*t))*(.5+.5*sin(t*74))**3*(.48+.49*sin(3*t));
    l+=insects*.0035*(1-dawn);r+=insects*.0022*(1-dawn);
    for(const at of pings){
      const dt=t-at;
      if(dt<=0||dt>.77)continue;
      const click=fade(0,.006,dt)*exp(-9*dt)*(.063*sin(tau*936*dt)+.028*sin(tau*1898*dt)+.016*air);
      l+=click;r+=click;
    }
    // Twin idling four-strokes, then two separate, panned pass-bys.
    const v=shot.cue?.device==='ring' ? fade(0,.46,t-shot.at/30)*fade(0,.65,(shot.at+shot.frames)/30-t):0;
    spin+=tau*(42+42*v+2*sin(8*t)+1.3*sin(19*t))/rate;
    const idle=Number(shot.cast.some(a=>a.ride))*(1-.76*dawn)*(.55*sin(2*spin)+.32*sin(3*spin)+.08*sin(6*spin)+rumble*3)*(.014+.031*v);
    let trackL=0,trackR=0;
    for (const [mid,sign,count] of pass)for(const shift of count===1?[0]:[-.27,.27]){
      const dt=t-mid+shift;
      if(Math.abs(dt)>1.6)continue;
      const amp=.085*exp(-3.6*dt*dt),pan=Math.tanh(dt*2.9)*sign;
      const phase=tau*((shift<0?59:71)*dt-5*dt*dt);
      const motor=amp*(.49*sin(2*phase)+.34*sin(3*phase)+.13*sin(4*phase)+.09*sin(7*phase)+1.7*rumble+.24*air);
      trackL+=motor*(1-pan*.8);trackR+=motor*(1+pan*.8);
    }
    for(const start of chirps){
      const d=t-start;
      if(d<0||d>.19)continue;
      const chirp=.005*sin(Math.PI*d/.19)**2*sin(tau*(2980*d+1810*d*d-3*sin(43*d)));
      l+=chirp;r+=.4*chirp;
    }
    const master=fade(0,.12,t)*fade(speech.seconds,speech.seconds-.4,t);
    bed.left[i]+=master*(idle+l+trackL+.022*rumble);
    bed.right[i]+=master*(idle+r+trackR+.025*bass);
  }
}
