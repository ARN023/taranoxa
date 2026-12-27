// One instanced, articulated model for secondary figures and one contact pass.
import * as T from 'three';
import {routes} from './setting.js';
import {citizenGeometry, citizenMaterial} from './citizen.js';

const tops = ['#c46a39','#ddd7c0','#2d6867','#a63835','#735585','#4f5b49','#243548','#ddb564',
  '#779cbd','#ecdcc6','#985945','#5d7f78','#553f42','#445973','#778845','#d59682'];
const bottoms = ['#212933','#445672','#71594e','#5d6a55','#31272a','#968361','#37464b','#292a3a'];
const skins = ['#ad6949','#b97d5a','#d49870','#995633','#dca37e','#c98b63','#975a44','#edbd97'];
const tasks = ['walk','chat','phone','call','coffee','shop','carry','run','wait','sell'];
const pick = (r,list) => list[Math.floor(r()*list.length)];

// Separate the spatial and appearance seeds. Adding a hairstyle must never
// reposition people in a saved shot. Each deck cycles before repeating.
function dress(rows, seed) {
  const r = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const deck = n => {
    const bag = [];
    return () => {
      if (!bag.length) for (let i=0; i<n; i++) bag.push(i);
      return bag.splice(Math.floor(r()*bag.length),1)[0];
    };
  };
  const wardrobe = deck(7), hair = deck(7), colours = deck(tops.length), features = deck(8);
  for (const p of rows) {
    const vendor = p.task === 'sell', sport = p.task === 'run';
    const cut = vendor ? 7 : sport ? 3 : wardrobe();
    const style = hair();
    Object.assign(p, {
      cut, hair:cut === 2 ? 4 : style, face:features(), shirt:colours(), skin:Math.floor(r()*skins.length),
      pants:Math.floor(r()*bottoms.length), bag:vendor || sport ? 0 : pick(r,[0,0,1,2]),
      height:.84+r()*.20, size:.80+.31*r(), phase:r()*Math.PI*2,
      stride:.92+.17*r(), build:r(),
    });
  }
  return rows;
}

export function pedestrians(s, sidewalk, detailed) {
  const route = routes[s.kind];
  if (!route || s.crowd === 'off' || (!detailed && !s.crowd)) return [];
  const [path,y,far,lanes] = route;
  const busy = s.crowd === 'busy' || (!s.crowd && ['bazaar','plaza','halte','station'].includes(s.kind));
  const light = s.crowd === 'light' || (!s.crowd && s.hour === 'night' && !busy);
  const n = light ? 2 : busy ? Math.ceil((far-5)/1.62) : Math.ceil((far-5)/3.44);
  let seed = (s.seed ?? 1) + 2133 + Object.keys(routes).indexOf(s.kind)*1871;
  const r = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const market = s.kind === 'bazaar', stop = s.kind === 'halte' || s.kind === 'station';
  const sports = ['quay','court','park'].includes(s.kind);
  const rows = [];
  for (const side of [-1,1]) {
    const x = side*(path || sidewalk+.78), first = 5.5+r()*1.5;
    const offset = Math.floor(r()*5);
    for (let j=0; j<n; j++) {
      // Slot jitter is bounded. All people in one loop advance together.
      const task = [sports && side<0 ? 'run' : 'walk', market ? 'carry' : 'coffee',
        'walk',stop ? 'call' : 'phone',sports ? 'walk' : 'carry','walk'][(j+offset)%6];
      const speed = sports && side<0 ? 1.56 : side<0 ? 1.16 : .93;
      rows.push({x,y,z:(j+.23+r()*.54)/n,near:first,travel:far-first,speed,yaw:0,task});
    }
    if (lanes < 2 || light) continue;
    for (let j=0; j<(busy ? 3 : 1); j++) {
      const counter = market && (j+side+1)%2 === 0;
      const at = counter ? -6.5-j*3.75 : -6.1-j*4.25-r()*1.42;
      for (const k of [-1,1]) {
        const vendor = counter && k>0;
        // Put the vendor behind the display and the buyer beside it.
        const gap = path ? .90 : .54;
        const spot = counter ? side*(vendor ? 3.92 : 2.15) : x+side*(gap+.19*(r()-.5));
        const task = counter ? (vendor ? 'sell' : 'shop') : stop ?
          pick(r,['wait','call','phone','coffee']) : k<0 ? 'chat' : pick(r,['chat','coffee','wait']);
        const yaw = counter ? -side*k*1.49 : stop ? -1.18+r()*.95 :
          (k>0 ? Math.PI : 0)+side*k*(.25+r()*.59);
        rows.push({x:spot,y,z:at+(counter ? .34 : .53)*k,travel:0,speed:0,yaw,task});
      }
    }
  }
  return dress(rows,seed);
}

const attribute = values => new T.InstancedBufferAttribute(new Float32Array(values.flat()), values[0].length);
const dye = (rows, palette, key) => attribute(rows.map(p=>new T.Color(palette[p[key]]).toArray()));

export function populate(K, s, sidewalk, detailed) {
  const rows = pedestrians(s,sidewalk,detailed);
  if (!rows.length) return;
  const g = citizenGeometry(), mat = citizenMaterial();
  g.setAttribute('coat', dye(rows,tops,'shirt'));
  g.setAttribute('denim', dye(rows,bottoms,'pants'));
  g.setAttribute('skinTone', dye(rows,skins,'skin'));
  g.setAttribute('style', attribute(rows.map(p=>[p.cut,p.hair,p.face,p.bag])));
  g.setAttribute('profile', attribute(rows.map(p=>[tasks.indexOf(p.task),p.phase,p.build,p.stride])));
  const phase = new T.InstancedBufferAttribute(new Float32Array(rows.length*4),4);
  phase.setUsage(T.DynamicDrawUsage);
  g.setAttribute('gait',phase);
  const contact = new T.MeshBasicMaterial({color:'#1a1018', transparent:true, opacity:.37, depthWrite:false});
  contact.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 foot;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n foot=uv*2.-1.;');
    shader.fragmentShader = 'varying vec2 foot;\n' + shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n diffuseColor.a *= 1.-smoothstep(.05,1.,dot(foot,foot));');
  };
  const people = new T.InstancedMesh(g, mat, rows.length);
  const shadows = new T.InstancedMesh(new T.PlaneGeometry(.82, 1.14).rotateX(-Math.PI/2), contact, rows.length);
  for (const batch of [people, shadows]) {
    batch.name = batch === people ? 'Pedestrians' : 'Footprints';
    batch.material.userData.localBatch = true;
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    K.G.add(batch);
  }
  const q = new T.Object3D();
  function tick(t) {
    rows.forEach(({x,y,z,near,travel,speed,yaw,height,size,phase:offset,task,stride},i) => {
      const a = t*speed*5.05/height*stride+offset;
      // Absolute time, so scrubbing and offline export produce identical poses.
      const talk = task === 'chat' || task === 'sell';
      const gesture = Math.sin(t*(talk ? 3.18 : 1.42)+offset);
      phase.setXYZW(i, travel ? Math.sin(a) : 0, travel ? Math.cos(a) : 0,
        gesture, Math.sin(t*.91+offset*2.7));
      if (travel) {
        // A capsule-shaped return path avoids teleporting at either end.
        const radius = .36, arc = Math.PI*radius, half = travel+arc;
        const distance = T.MathUtils.euclideanModulo(z*2*half+t*speed,2*half);
        const returning = distance >= half, direction = returning ? -1 : 1;
        const run = distance % half;
        const angle = Math.max(0,run-travel)/radius;
        const along = Math.min(run,travel) + radius*Math.sin(angle);
        q.position.set(x-direction*radius*Math.cos(angle)+.06*Math.sin(t*.71+offset),
          y+.002, -near-(returning ? along : travel-along));
        q.rotation.y = (returning ? Math.PI : 0)+angle+.043*Math.sin(a);
      } else {
        q.position.set(x,y+.002,z);
        q.rotation.y = yaw + (talk ? .129 : .043)*gesture;
      }
      q.scale.set(size,height,height);
      q.updateMatrix();
      people.setMatrixAt(i, q.matrix);
      shadows.setMatrixAt(i, q.matrix);
    });
    phase.needsUpdate = people.instanceMatrix.needsUpdate = shadows.instanceMatrix.needsUpdate = true;
  }
  tick(0);
  return tick;
}
