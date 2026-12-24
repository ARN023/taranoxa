import {validateScene,fields} from '../src/scene/spec.js';
import {dependencies} from '../src/graph/schema.js';
import {readFrame} from './essay.mjs';
import {brief} from './film.mjs';

export const limit=12*1024*1024;
const invalid=()=>{throw Error('Arsip film tidak valid. Gunakan film mandiri tanpa aset eksternal.')};
const line=(v,n)=>{if(typeof v!=='string'||v.length>n)invalid();return v};
function sound(a,end){
  if(!a)return;
  fields(a,['air','pitch','rest','steps','hit','river','ticks'],'cue');
  const time=t=>Number.isInteger(t)&&t>=0&&t<end;
  if(a.river!==undefined&&typeof a.river!=='boolean'||a.ticks!==undefined&&(!Array.isArray(a.ticks)||a.ticks.length>6||!a.ticks.every(time))||!Number.isFinite(a.air)||a.air<0||a.air>.15||!Number.isFinite(a.pitch)||a.pitch<40||a.pitch>800||
     typeof a.rest!=='boolean'||!Array.isArray(a.steps)||a.steps.length>8||!a.steps.every(time)||a.hit!==undefined&&!time(a.hit))invalid();
  return a;
}
export function pack(title,book,scenes){
  if(scenes.some(s=>s.kind!=='graph'||dependencies(s).length))invalid();
  const data={format:'taranoxa-film/1',title,input:{concept:book.concept,...book.film},
    shots:book.shots.map(({caption,notes,purpose,audio,direction},i)=>{
      const {parent,...scene}=scenes[i];
      return {scene,caption,notes,purpose,audio,...(direction?{direction}:{})};
    })};
  if(Buffer.byteLength(JSON.stringify(data))>limit)throw Error('Film melebihi batas arsip 12 MiB.');
  return data;
}
export function unpack(data){
  fields(data,['format','title','input','shots'],'film archive');
  if(data.format!=='taranoxa-film/1'||!Array.isArray(data.shots)||!data.shots.length||data.shots.length>160)invalid();
  const book=brief(data.input);
  let elapsed=0;
  const scenes=data.shots.map(s=>{
    fields(s,['caption','notes','purpose','audio','scene','direction'],'shot');
    const scene=validateScene(s.scene);
    if(scene.kind!=='graph'||scene.parent||dependencies(scene).length)invalid();
    const seconds=scene.params.seconds;
    if((elapsed+=seconds)>book.film.seconds)invalid();
    if(s.direction!==undefined&&(book.film.provider!=='Essay'||!scene.graph.layers.some(l=>l.space==='3d')))invalid();
    book.shots.push({seconds,...(s.direction!==undefined?{direction:readFrame(s.direction)}:{}),caption:line(s.caption??'',64),notes:line(s.notes??'',480),
      purpose:line(s.purpose??'',100),audio:sound(s.audio,seconds*30),detached:true});
    return scene;
  });
  if(elapsed!==book.film.seconds)invalid();
  return {book,scenes};
}
