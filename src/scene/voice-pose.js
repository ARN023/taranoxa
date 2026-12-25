import {validateScene} from './spec.js';
import {sha256} from './assets.js';

// A smoothed energy envelope, not phoneme recognition. Keep the source PCM
// local to the host. Only the coarsened scalar keys reach the browser.
export function voicePose(pcm,firstFrame,frames){
 if(!Buffer.isBuffer(pcm)||!Number.isInteger(firstFrame)||firstFrame<0||
   !Number.isInteger(frames)||frames<1||frames>300||(firstFrame+frames)*3200>pcm.length)throw Error('Invalid voice timing');
 const levels=[];
 for(let i=0;i<frames;i++){
  let sum=0;
  const start=3200*(firstFrame+i);
  for(let offset=start;offset<start+3200;offset+=2)sum+=(pcm.readInt16LE(offset)/32768)**2;
  levels.push(Math.sqrt(sum/1600));
 }
 const high=Math.max(.032,...levels);
 const n=Math.min(32,Math.max(2,Math.ceil(frames/2)));
 return {ease:'smooth',keys:Array.from({length:n},(_,j)=>{
   const t=j/(n-1),i=Math.round(t*(frames-1));
   const e=.27*(levels[i-1]??0)+.49*levels[i]+.24*(levels[i+1]??0);
   return [t,Math.round(1000*Math.min(.96,Math.max(0,(e-.009)/high)**.64))/1000];
 })};
}
export function performVoice(plan,pcm,offset){
 let faces=0;
 for(const shot of plan.shots){
  if(!shot.scene.graph||shot.in!==0||shot.out!==shot.scene.params.seconds*30)continue;
  const scene=structuredClone(shot.scene);
  let track;
  function visit(node){
   if(node.cel?.speech){
    track??=voicePose(pcm,offset+shot.start,shot.out);
    node.cel.open=track;faces++;
   }
   node.children?.forEach(visit);
   node.bones?.forEach(b=>b.children?.forEach(visit));
  }
  for(const layer of scene.graph.layers)layer.nodes?.forEach(visit);
  if(track){
   shot.scene=validateScene(scene);
   shot.visual=sha256(JSON.stringify(['voice-1',shot.visual,track]));
  }
 }
 return faces;
}
