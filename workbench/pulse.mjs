// 30 fps, 48 kHz. Half-second beats land on integer samples and frames.
// Keep absolute phase across render chunks; local event times stay shot-bounded.
export const beatFrames=15;
export function pulse(cue,at,length,start){
 const clips=[],root=Math.max(82,Math.min(375,cue.pitch));
 const push=(type,pitch,gain,pan,offset,duration,attack,tail)=>{
  const n=Math.min(duration,length-offset);
  if(n<3)return;
  clips.push({type,pitch,gain,pan,at:at+offset,length:n,fadeIn:Math.min(attack,n),fadeOut:Math.min(tail,n)});
 };
 push('pad',root*.5,cue.rest?.047:.115,0,0,length,8,13);
 if(!cue.rest)push('pad',root*1.498,.062,.26,0,length,13,15);
 for(let t=(beatFrames-start%beatFrames)%beatFrames;t<length;t+=beatFrames){
  const beat=(start+t)/beatFrames;
  // A half-time low string with occasional upper responses. Leave reaction space.
  if(!cue.rest&&beat%2===0)push('pad',root*.5,beat%4===0?.124:.079,-.12,t,14,1,11);
  if(!cue.rest&&(beat%8===3||beat%8===6))
    push('chime',root*(beat%2?3:2),.039,beat%2?.39:-.39,t,24,1,9);
 }
 if(cue.hit!==undefined){
  push('chime',root*2,.116,-.1,0,48,1,11);
  push('pad',root*.5,.155,0,0,24,1,17);
 }
 return clips;
}
