// Background pedestrians share a single mesh, shader and gait. No skeleton,
// animation mixer, shadow map pass or individual draw per person.
import * as T from 'three';

import {routes} from './setting.js';

export function pedestrians(s, sidewalk, detailed) {
  const route = routes[s.kind];
  if (!route || s.crowd === 'off' || (!detailed && !s.crowd)) return [];
  const [path, y, far, lanes] = route;
  const busy = s.crowd === 'busy' || (!s.crowd && ['bazaar','plaza','halte','station'].includes(s.kind));
  const light = s.crowd === 'light' || (!s.crowd && s.hour === 'night' && !busy);
  const n = light ? 2 : busy ? Math.ceil((far - 5) / 1.62) : Math.ceil((far - 5) / 3.44);
  let seed = (s.seed ?? 1) + 2133 + Object.keys(routes).indexOf(s.kind)*1871;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const rows = [];
  const person = p => rows.push({...p, y, height: .85 + random() * .19, size: .80 + random() * .26,
    phase: random()*6, look: random()});
  for (const side of [-1, 1]) {
    const x = side * (path || sidewalk + .78);
    const first = 5.9 + random()*2;
    for (let j = 0; j < n; j++) {
      // Two directions, with a gap down the middle for the lead actor.
      const speed = side < 0 ? 1.16 : .97;
      person({x, z:(j+.16+random()*.69)/n, near:first, travel:far-first, speed, yaw:0});
    }
    // Groups stop to talk, shop, or wait at the bus stop.
    if (lanes > 1 && !light) for (let j = 0; j < (busy ? 3 : 1); j++) {
      const shop = s.kind === 'bazaar' && random()<.6;
      const start = -6.5 - j*4.12 - random()*2;
      for (const k of [-1, 1]) {
        person({x:x + side*((path ? .86 : .47) + .23*(random()-.5)), z:start + .51*k,
          travel:0, speed:0, yaw:s.kind === 'halte' ? -1.35 : shop ? side*1.5 :
            (k>0 ? Math.PI : 0) + side*k*(.1+random()*.75)});
      }
    }
  }
  return rows;
}

// Oval cross sections, with the same skeleton encoded at each vertex.
// Rig.x is the signed limb number, rig.y the colour slot.
function figure() {
  const coords = [], rig = [], faces = [], sides = 8;
  function section(part, dye, x, rings) {
    for (const [i, [y, width, depth, z = 0, dx = 0]] of rings.entries()) {
      const start = coords.length / 3;
      for (let j = 0; j < sides; j++) {
        const a = 2 * Math.PI * j / sides;
        coords.push(x + dx + width * Math.sin(a), y, z + depth * Math.cos(a));
        rig.push(part, dye);
        const p = start + j, q = start + (j + 1) % sides;
        if (i) faces.push(p - sides, q - sides, p, q - sides, q, p);
        if (j > 0 && j < sides - 1) {
          if (!i) faces.push(start, q, p);
          if (i === rings.length - 1) faces.push(start, p, q);
        }
      }
    }
  }
  section(0, 0, 0, [[.86,.206,.157],[.91,.211,.157],[1.025,.181,.14],[1.11,.168,.131],
    [1.31,.19,.14,.012],[1.405,.213,.108],[1.464,.102,.087],[1.466,.075,.082]]);
  section(0, 2, 0, [[1.43,.062,.064],[1.55,.068,.065,.01]]);
  section(0, 2, 0, [[1.51,.048,.065,.063],[1.58,.086,.108,.035],[1.666,.092,.108,.021],[1.724,.065,.08,.016]]);
  section(0, 3, 0, [[1.532,.078,.066,-.028],[1.648,.105,.111,.016],[1.711,.094,.112,.027],[1.758,.046,.058,.01]]);
  section(0, 4, 0, [[1.016,.118,.06,-.123],[1.086,.142,.087,-.129],[1.306,.125,.074,-.141],[1.403,.076,.047,-.118]]);
  section(0, 2, 0, [[1.572,.021,.019,.139],[1.627,.011,.011,.134]]);
  for (const d of [-1, 1]) {
    section(0, 2, d*.092, [[1.564,.011,.012,.017],[1.612,.018,.019,.026],[1.628,.009,.012,.024]]);
    section(d, 1, d*.087, [[.084,.068,.073],[.35,.073,.08,-.01],[.515,.076,.093,.017],[.78,.09,.108],[.93,.083,.107]]);
    section(d, 3, d*.087, [[0,.060,.134,.055],[.058,.068,.136,.056],[.136,.056,.077]]);
    section(2*d, 0, d*.202, [[1.106,.061,.067,0,.031*d],[1.34,.077,.086],[1.4,.060,.064,0,-.016*d],[1.441,.034,.044,0,-.04*d]]);
    section(2*d, 2, d*.235, [[.78,.025,.035,.105],[.849,.034,.046,.103],[.902,.027,.029,.067],[1.04,.052,.053],[1.16,.052,.061]]);
  }
  const g = new T.BufferGeometry().setIndex(faces);
  g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  g.setAttribute('rig', new T.Float32BufferAttribute(rig, 2));
  g.computeVertexNormals();
  return g;
}

const shirts = ['#c08a56','#406474','#ebdaba','#763837','#548471','#45404f','#cfb49c','#8e9cac','#435053','#a25539'];
const pants = ['#202937','#4c5b68','#534940','#242226','#877158'];
const skins = ['#b2704a','#995839','#df9d71','#edbc93'];
const sample = (colors, t) => new T.Color(colors[Math.floor(t * colors.length) % colors.length]).toArray();
const dye = (rows, palette, scale) => new T.InstancedBufferAttribute(new Float32Array(rows.flatMap(p => sample(palette, p.look * scale))), 3);

export function populate(K, s, sidewalk, detailed) {
  const rows = pedestrians(s, sidewalk, detailed);
  if (!rows.length) return;
  const g = figure(), phase = new T.InstancedBufferAttribute(new Float32Array(rows.length * 3), 3);
  g.setAttribute('coat', dye(rows, shirts, 1));
  g.setAttribute('denim', dye(rows, pants, 7));
  g.setAttribute('skinTone', dye(rows, skins, 3));
  g.setAttribute('gait', phase);
  const mat = new T.MeshLambertMaterial();
  mat.onBeforeCompile = shader => {
    shader.vertexShader = `attribute vec2 rig;
      attribute vec3 gait, coat, denim, skinTone;
      varying vec3 cloth, rest;
      varying vec2 slot;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      slot = vec2(rig.y,gait.z); rest = position;
      float limb = abs(rig.x), side = sign(rig.x);
      cloth = rig.y < .5 ? coat : (rig.y < 1.5 ? denim : (rig.y < 2.5 ? skinTone : vec3(.023,.017,.016)));
      if (rig.y > 3.5) {
        cloth = denim * .55;
        if(gait.z < .61) transformed *= .001;
      }
      if (rig.y == 3. && position.y > 1.5 && gait.z < .40) {
        transformed.y -= (.125+.39*gait.z) * (1. - smoothstep(1.53,1.67,position.y));
        transformed.z -= .063;
      }
      if (limb == 0. && rig.y == 0.) {
        transformed.x *= 1.-.08*smoothstep(.82,1.05,position.y)*(1.-smoothstep(1.1,1.36,position.y));
      }
      if (limb == 2. && rig.y == 0. && fract(gait.z*9.)<.4) {
        float cuff = 1.-smoothstep(1.106,1.34,position.y);
        transformed.y -= cuff*.227;
        transformed.z += cuff*.068;
      }
      if (limb == 1.) {
        float stride = side*gait.x;
        transformed.z += .009;
        float knee = clamp((.49-position.y)*2.3,0.,1.);
        float bend = max(0.,-side*gait.y);
        transformed.z += (.93-position.y)*.34*stride - .14*bend*knee;
        transformed.y += knee*(.08*bend+.017*stride*stride);
      } else if (limb == 2.) {
        transformed.z -= side*gait.x*(1.40-position.y)*.40;
        transformed.x += side*.01*gait.y;
      }
      transformed.y += smoothstep(.12,.94,position.y)*(.024*abs(gait.x)+.006*gait.y);
    `);
    shader.fragmentShader = 'varying vec3 cloth, rest; varying vec2 slot;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 base = cloth;
      float y = rest.y, x = abs(rest.x);
      if (slot.x < .5) {
        float creases = sin(83.*y+22.*rest.x+slot.y*17.) + .5*cos(56.*y-31.*rest.x);
        base *= .87+.042*creases;
        if (y<.883 || y>1.45) base*=.6;
        if (slot.y>.61 && abs(x-.108)<.018 && y>1.116) base=vec3(.048,.034,.028);
        if (fract(slot.y*13.)>.82 && y>1.08 && y<1.38 && fract(y*23.)<.34) base*=.55;
      } else if (slot.x < 1.5) {
        base *= .77+.055*sin(y*64.+x*26.);
      } else if (slot.x < 2.5 && y>1.49 && rest.z>.095) {
        float eye = length(vec2(x-.039,(y-1.612)*1.78));
        base *= .16 + .84*smoothstep(.014,.026,eye);
        if(abs(y-1.543)<.006 && x<.028) base*=vec3(.62,.38,.32);
        if(y<1.541) base*=.73;
      } else if (slot.x>2.5 && y<.021) base+=vec3(.24);
      diffuseColor.rgb *= base;
    `);
  };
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
    rows.forEach(({x,y,z,near,travel,speed,yaw,height,size,phase:offset,look}, i) => {
      const a = t * (speed ? Math.abs(speed) * 5.19 / height : 1.75) + offset;
      phase.setXYZ(i, Math.sin(a) * (speed ? 1 : .073), Math.cos(a) * (speed ? 1 : .10), look);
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
        q.rotation.y = yaw + .13*Math.sin(a);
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
