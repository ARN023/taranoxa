// The bundled Ara character has its own rig, clothes and motion clips. Only the
// workshop's named body uses this path. User imports still go through inspectModel.
import {AnimationMixer, LoadingManager, TextureLoader, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {surface} from './weave.js';
import {apron,temples} from './ara-apron.js';
import {Ride} from './ara-ride.js';
import {AraHands} from './ara-perform.js';
import {peci} from './ara-props.js';
import {AraMotion} from './ara-motion.js';
import {paces} from './spec.js';

export async function openAra(bytes) {
  const manager = new LoadingManager();
  manager.setURLModifier(url => {
    if (!url.startsWith('blob:')) throw Error('Ara requires embedded textures');
    return url;
  });
  const loader = new GLTFLoader(manager);
  loader.register(parser => {
    // TextureLoader decodes the embedded images through img-src, even offline.
    parser.textureLoader = new TextureLoader(manager);
    return {name: 'TARANOXA_embedded_textures'};
  });
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
}

const facial = {
  jawOpen: 'mouth-open', mouthSmile: 'mouth-corner-puller', mouthFrown: 'mouth-depression-retraction',
  mouthPucker: 'mouth-pursing', mouthPress: 'mouth-compression', mouthStretch: 'mouth-retraction',
  mouthUpperUp: 'mouth-upward-retraction', browInnerUp: 'eyebrows-left-inner-up',
};
for (const side of ['Left', 'Right']) {
  const s = side.toLowerCase();
  facial['eyeWide' + side] = 'eye-' + s + '-opened-up';
  facial['eyeSquint' + side] = 'eye-' + s + '-slit';
  facial['browDown' + side] = 'eyebrows-' + s + '-down';
  facial['browOuterUp' + side] = 'eyebrows-' + s + '-up';
  facial['noseSneer' + side] = 'nose-' + s + '-elevation';
}

// Ara has a single frown and only one outer brow target per side.
export function araFace(face,blink) {
  const out={};
  for(const [key,name] of Object.entries(facial)) out[key]=face[name]??0;
  out.mouthFrown+=face['mouth-depression']??0;
  out.browInnerUp=Math.max(out.browInnerUp,face['eyebrows-right-inner-up']??0);
  for(const side of ['Left','Right']) {
    const s=side.toLowerCase();
    out['browOuterUp'+side]+=face['eyebrows-'+s+'-extern-up']??0;
    out['eyeBlink'+side]=Math.max(blink,face['eye-'+s+'-closure']??0);
  }
  return Object.entries(out).map(([key,value])=>[key,Math.min(1,Math.max(0,value))]);
}

export class AraActor {
  constructor({scene, animations}, model) {
    this.model=model.id;
    this.height = model.eyes;
    this.scale = model.eyes / 1.67;
    this.group = clone(scene);
    this.meta = {};
    this.parts = [];
    this.group.traverse(o => {
      if (o.isSkinnedMesh) {
        o.frustumCulled = false;
        this.parts.push(o);
        o.userData.finishMaterial = surface(o.material);
      }
    });
    if (model.id === 'surya') this.cap = peci(this.group.getObjectByName('Head'));
    if (model.id === 'dimas') this.temples = temples(this.group.getObjectByName('Head'));
    this.motion = new AraMotion(this.group);
    this.hands = new AraHands(this);
    this.eye = this.group.getObjectByName('LeftEye');
    this.feet = ['LeftFoot', 'RightFoot'].map(name => this.group.getObjectByName(name));
    this.mixer = new AnimationMixer(this.group);
    this.clips = Object.fromEntries(animations.map(c => [c.name, this.mixer.clipAction(c).play()]));
  }
  eyes() { return this.eye.getWorldPosition(new Vector3()); }
  // The stage can suppress an off-camera partner's shadow for a close-up.
  // Restore the requested shadow flags at the next sample.
  shade(cast) {
    this.hands.shade(cast);
    this.uniform?.shade(cast);
    this.temples?.shade(cast);
    for (const mesh of this.parts) mesh.castShadow = cast && !mesh.material.transparent;
    if (this.cap) for (const layer of this.cap.children) layer.castShadow = cast;
  }
  show({at: [x, z, yaw], walk, grips, thing, ride, apron:serving}, t, ground, face, blink, shades, feet, finish, direction) {
    if(ride) this.ride ??= new Ride(this);
    this.ride?.dress(!!ride);
    if(serving && this.model==='naya') this.uniform ??= apron(this);
    this.uniform?.dress(!!serving && !ride);
    this.temples?.dress(!!ride);
    if(this.cap) this.cap.visible=!ride;
    this.motion.restore();
    // Sample absolute clip times so seeking and out-of-order exports agree.
    // One walk cycle covers 1.55 metres. The clips themselves stay in place.
    const pace = walk && paces[walk.pace], speed = pace ? pace.len / pace.time : 0;
    const elapsed = walk ? t - (walk.t ?? 0) : 0, running = walk?.pace === 'run';
    const end = walk?.to === undefined ? Infinity : (walk.to - walk.from) / speed;
    const distance = walk ? walk.from + speed * Math.max(0, Math.min(elapsed, end)) : 0;
    const motion = walk ? Math.max(0, Math.min(1, 1 + elapsed / .2, (end - elapsed) / .25)) : 0;
    const {Walk, Run, Idle} = this.clips;
    Walk.setEffectiveWeight(running ? 0 : motion);
    Run.setEffectiveWeight(running ? motion : 0);
    Idle.setEffectiveWeight(1 - motion);
    Idle.time = ((t % Idle.getClip().duration) + Idle.getClip().duration) % Idle.getClip().duration;
    for (const clip of [Walk, Run]) {
      const cycles = distance / (this.scale * (clip === Walk ? 1.55 : 2.3));
      clip.time = (cycles - Math.floor(cycles)) * clip.getClip().duration;
    }
    this.mixer.update(0);
    this.shade(shades.cast);
    if (this.cap) for (const layer of this.cap.children) layer.receiveShadow = shades.receive;
    const expression=araFace(face,blink);
    for (const mesh of this.parts) {
      mesh.userData.finishMaterial(finish);
      mesh.receiveShadow = shades.receive;
      const weights = mesh.morphTargetInfluences, index = mesh.morphTargetDictionary;
      if (!weights) continue;
      for (const [key,value] of expression) if(index[key]!==undefined) weights[index[key]]=value;
    }
    const travel=ride ? ride.speed*t : 0;
    x += Math.sin(yaw)*travel;
    z += Math.cos(yaw)*travel;
    x += Math.sin(yaw) * distance;
    z += Math.cos(yaw) * distance;
    this.group.rotation.y = yaw;
    this.group.position.set(x, ground(x, z), z);
    if(ride) {
      direction={...direction,gesture:0,lean:(direction?.lean??0)+.078+.009*Math.sin(travel*6)};
    }
    this.motion.apply(t, motion, direction);
    this.group.updateMatrixWorld(true);
    const items = grips ?? (thing ? [{item:thing.item ?? thing, hand:thing.hand ?? 'right', use:'carry'}] : []);
    if(ride) this.ride.sit(this,travel,items,ride,t);
    this.hands.show(items,t,shades,direction?.speech?.accent);
    if (shades.contact && !ride) for (const foot of this.feet) {
      const p = foot.getWorldPosition(new Vector3()), y = ground(p.x, p.z);
      feet.push({x: p.x, y, z: p.z, yaw, wide: .10 * this.scale, long: .185 * this.scale, k: Math.max(0, 1 - ((p.y - y) / this.scale - .1) * 6)});
    }
    // Track the root at standing eye level, keeping the natural sway in the pose.
    return new Vector3(x, this.group.position.y + this.height - .045 * motion * this.scale, z);
  }
}
