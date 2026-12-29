// Sample the same scored actor, mixer, camera and morphs as the renderer.
// No audio synthesis, browser, GPU or external images are required.
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Vector3,Quaternion,PerspectiveCamera,Raycaster} from 'three';
import {araOf} from '../../src/realm/roster.js';
import {AraActor} from '../../src/realm/ara.js';
import {araSample} from '../../src/realm/stage.js';
import {storyboard} from '../../workbench/narration.mjs';
import {sameAraScript} from '../../workbench/dialogue.mjs';
import {autoScore} from './auto.mjs';

const deg=180/Math.PI;
async function rig(id) {
  const bytes=await readFile(new URL('../../src/realm/'+id+'.glb',import.meta.url));
  const len=bytes.readUInt32LE(12), json=JSON.parse(bytes.toString('utf8',20,len+20));
  json.materials=json.materials.map(({name})=>({name}));
  json.textures=[];json.images=[];
  bytes.fill(32,20,20+len);bytes.write(JSON.stringify(json),20);
  const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  return new AraActor(gltf,araOf(id));
}

function eyesVisible(actor,layer,cut,t,anchor,index) {
  const next=layer.camera[layer.camera.indexOf(cut)+1]?.t??layer.seconds;
  const along=Math.min(1,Math.max(0,(t-cut.t)/Math.max(.5,next-cut.t)));
  const camera=new PerspectiveCamera(cut.fov,9/16,.01,100);
  const base=cut.of===index?anchor:new Vector3();
  camera.position.set(...cut.eye).addScaledVector(new Vector3(...(cut.push??[0,0,0])),along).add(base);
  camera.lookAt(new Vector3(...cut.look).add(base));
  camera.updateMatrixWorld();
  const hat=actor.ride?.hat, props=[...actor.hands.visible.values()];
  if(hat?.visible)props.push(hat);
  for(const eye of [actor.motion.bones.LeftEye,actor.motion.bones.RightEye]) {
    const p=eye.getWorldPosition(new Vector3()), screen=p.clone().project(camera);
    if(!Number.isFinite(screen.x+screen.y+screen.z))throw Error('Invalid projection');
    if(Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))>1)return false;
    const to=p.sub(camera.position);
    const ray=new Raycaster(camera.position,to.clone().normalize(),0,to.length());
    if(ray.intersectObjects(props,true).length)return false;
  }
  return true;
}

export async function measure(board) {
  const rigs=new Map(), result=[];
  for(const [shot,{scene,frames,inset}] of board.scenes.entries()) {
    const layer={...scene.graph.layers[0],seconds:scene.params.seconds};
    for(const [i,a] of layer.cast.entries()) {
      const who=a.who;
      if(!araOf(who))continue;
      if(!rigs.has(who))rigs.set(who,await rig(who));
      const actor=rigs.get(who), {Spine2,Head}=actor.motion.bones;
      const skin=actor.parts.find(m=>m.morphTargetDictionary?.eyeBlinkLeft!==undefined);
      const lines=(layer.words??[]).filter(w=>w[0]===i);
      const reading=a.grips?.some(g=>g.item==='phone'&&g.use==='inspect');
      let last,peak=0,blink=0,hidden=0,checked=0;
      const yaw=[],local=[],talk=[];
      for(let f=0;f<frames;f++) {
        const t=(inset+f)/30;
        const cut=layer.camera.findLast(c=>c.t<=t+1e-6)??layer.camera[0];
        const {face,blink:lid,direction}=araSample(layer,i,t);
        const anchor=actor.show(a,t,()=>0,face,lid,{cast:true,receive:true},[],
          {skin:1,hair:1,detail:1,samples:0},direction);
        actor.group.updateMatrixWorld(true);
        const q=Head.getWorldQuaternion(new Quaternion());
        if(last)peak=Math.max(peak,last.angleTo(q)*30*deg);
        last=q;
        if(f<9||t-cut.t<.3) {
          for(const side of ['Left','Right'])blink=Math.max(blink,skin.morphTargetInfluences[skin.morphTargetDictionary['eyeBlink'+side]]);
        }
        // Deliberate inserts of the phone itself have no face in frame.
        if(lines.length || (reading&&!cut.hand&&cut.of===i)) {
          checked++;
          if(!eyesVisible(actor,layer,cut,t,anchor,i))hidden++;
        }
        if(!lines.length)continue;
        const forward=new Vector3(0,0,1).applyQuaternion(Spine2.getWorldQuaternion(new Quaternion()));
        const angle=Math.atan2(forward.x,forward.z)*deg;
        yaw.push(angle);
        if(t>=lines[0][1]&&t<=lines.at(-1)[2])talk.push(angle);
        const v=new Vector3(0,0,1).applyQuaternion(Spine2.quaternion);
        local.push(Math.atan2(v.x,v.z)*deg);
      }
      const range=values=>values.length?Math.max(...values)-Math.min(...values):null;
      result.push({shot,who,frames,chest:range(yaw),spoken:range(talk),local:range(local),peak,blink,checked,hidden});
    }
  }
  return result;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const [dir,scriptPath='tools/ara/ojol.txt']=process.argv.slice(2);
  const {pace,scoreVoices}=await import('./episode.mjs');
  const take=JSON.parse(await readFile(join(dir,'take.json'),'utf8'));
  const script=(await readFile(scriptPath,'utf8')).trim().replaceAll('\r','');
  if(!sameAraScript(take.script,script))throw Error('This recording belongs to a different script');
  const {tail,pauses,direct}=autoScore(take);
  const {speech,audio}=pace(take,await readFile(join(dir,'suara.wav')),tail,pauses);
  const board=storyboard(speech.words.map(w=>w.text).join(' '),{style:'ara',ratio:'9:16',speech:{...speech,script}});
  direct(board,speech);
  scoreVoices(board.scenes,audio);
  const rows=await measure(board);
  console.table(rows.filter(r=>r.chest!==null).map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(2):v]))));
  console.log('Max head speed',Math.max(...rows.map(r=>r.peak)),'opening lid closure',Math.max(...rows.map(r=>r.blink)));
  console.log('Eye visibility frames',rows.reduce((n,r)=>n+r.checked,0),'occluded',rows.reduce((n,r)=>n+r.hidden,0));
  if(rows.some(r=>r.blink>0||r.peak>180||r.hidden||
    r.chest!==null&&(r.spoken<3||r.local<3)))process.exitCode=1;
}