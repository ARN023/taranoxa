// The stage draws one moment of a realm scene. It keeps a few places and people ready, so a
// cut or a transition between two scenes does not build them again.
import * as THREE from 'three';
import {blinks as flutter, glance, lid} from './life.js';
import {actor, lips, play} from './acts.js';
import {S} from './body.js';
import {shapes} from './feel.js';
import {Person, open} from './cast.js';
import {acting,araBlink} from './ara-acting.js';
import {araSpeech,speechLevel} from './ara-speech.js';
import {AraActor} from './ara.js';
import {araOf} from './roster.js';
import {grounds, lanes, local} from './grounds.js';
import {builders} from './places.js';
import {scenery} from './scenery.js';
import {patch} from './world.js';
import {lens} from './post.js';
import {water} from './puddle.js';
import {LAYER, look, mix, tones} from './ink.js';
import {finishOf, shadesOf} from './finish.js';
import {identity, levelOf, moods, nameOf, rehearsal} from './spec.js';

const {sin, cos, min, max} = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), skies = {}, places = new Map(), people = new Map(), acts = new Map(), lenses = new Map();
let R, stage, camera, key, rim, fill;
function begin() {
  const canvas = document.createElement('canvas'); R = new THREE.WebGLRenderer({canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; stage = new THREE.Scene(); camera = new THREE.PerspectiveCamera(24, 1, .05, 200); camera.layers.enable(2);
  // Light for skin and metal comes from a painted sky, bright on the side of the dawn.
  for (const back of [false, true]) { const dome = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.10,.085,.06),vec3(.42,.52,.62),smoothstep(-.25,.35,n.y));c=mix(c,vec3(.95,1.05,1.15),smoothstep(.35,.95,n.y));c+=vec3(2.8,1.8,1.0)*pow(max(0.,dot(n,normalize(vec3(.35,.38,${back ? '.85' : '-.85'})))),10.);c+=vec3(.7,.8,.95)*pow(max(0.,dot(n,normalize(vec3(.8,.5,.6)))),6.);gl_FragColor=vec4(c,1.);}`})); dome.add(ball); const maker = new THREE.PMREMGenerator(R); skies[back] = maker.fromScene(dome, .02).texture; maker.dispose(); }
  const light = (color, size, bias) => { const l = new THREE.DirectionalLight(color); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.radius = 3.1; l.shadow.bias = bias; l.shadow.normalBias = .004; stage.add(l, l.target); l.layers.enable(LAYER); return l; }; key = light('#fff0dc', 4096, -.0003); rim = light('#ffb070', 3072, -.0006); fill = new THREE.HemisphereLight('#9fb6c6', '#5a5338'); fill.layers.enable(LAYER); stage.add(fill);
}
// The least recently used go first.
const keep = (map, name, make, most, free) => { let v = map.get(name); if (v) map.delete(name); else v = make(); map.set(name, v); while (map.size > most) { const [old, gone] = map.entries().next().value; map.delete(old); free?.(gone); } return v; };
const clear = root => root.traverse(o => {
  o.geometry?.dispose();
  if (o.isInstancedMesh) o.dispose();
  if (o.material?.userData.localBatch) o.material.dispose();
  if (o.material?.userData.localSign) {
    o.material.map?.dispose();
    o.material.dispose();
  }
});
// Reflections for a described place: its own sky, its sun on one side and its lamps on the other.
function gleam({top, low, sun, lamps, fill}) { const dome = new THREE.Scene(), v = a => new THREE.Vector3(...a), ground = new THREE.Color(fill[1]), ball = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({side: THREE.BackSide, uniforms: {top: {value: v(top)}, low: {value: v(low)}, sun: {value: v(sun)}, base: {value: new THREE.Vector3(ground.r, ground.g, ground.b)}, k: {value: lamps}}, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform vec3 top,low,sun,base;uniform float k;void main(){vec3 n=normalize(d);vec3 c=mix(base*.55,low*.8+.06,smoothstep(-.30,.12,n.y));c=mix(c,top*1.1+.05,smoothstep(.15,.8,n.y));c+=sun*.8*pow(max(0.,dot(n,normalize(vec3(-.45,.35,-.82)))),9.);c+=vec3(1.5,1.15,.8)*(.35+.65*k)*pow(max(0.,dot(n,normalize(vec3(.62,.42,.66)))),7.);gl_FragColor=vec4(c,1.);}'})); dome.add(ball); const maker = new THREE.PMREMGenerator(R), t = maker.fromScene(dome, .02).texture; maker.dispose(); ball.geometry.dispose(); ball.material.dispose(); return t; }
const keyOf = place => typeof place === 'object' ? JSON.stringify(place) : place;
function placeOf(place, detailed) { return keep(places, (detailed ? 'ara:' : '') + keyOf(place), () => { const scene = new THREE.Scene(), info = typeof place === 'object' ? scenery(scene, place, detailed) : builders[place](scene); if (info.air) info.env = gleam(info.air); info.root = new THREE.Group(); info.fog = scene.fog; info.root.add(...scene.children); return info; }, 3, p => { clear(p.root); p.env?.dispose(); }); }
const feel = (list, t) => { const out = {}; list.forEach(([at, mood], i) => { const from = i ? S(at, at + .35, t) : 1, next = list[i + 1], left = next ? 1 - S(next[0], next[0] + .35, t) : 1; if (from * left > 0) for (const [k, v] of Object.entries(moods[mood])) { if (!shapes[k]) { out[k] = (out[k] ?? 0) + v * from * left; continue; } for (const s of shapes[k].includes('?') ? ['left', 'right'] : ['']) { const name = shapes[k].replace('?', s); out[name] = (out[name] ?? 0) + v * from * left; } } }); return out; };
// A value that glides from key to key: how flat, how dark or how far down someone is.
const glide = (list, t, idle) => { if (!list) return idle; let v = list[0][1]; for (const [i, [at, to]] of list.entries()) if (i) v += (to - v) * S(at, at + .7, t); return v; };
const looks = {forest: {}, home: {key: [2.2, 2.0, 3.2], rim: [-2.5, 4.0, -5]}, gate: {key: [2.4, 1.9, 3.3], rim: [-2.6, 4.6, -5]}, market: {key: [2.2, 1.9, 3.5]}, photo: {key: [1.9, 1.7, 3.2], rim: [-2.2, 3.4, -2.6], rimPower: 2.6, fill: 1.0, env: .50}, shop: {key: [1.7, 1.2, 3.4], rim: [-2.4, 3.6, -3.4], env: .46, fill: 1.05, rimPower: 2.4}};

export function araSample(layer,i,t) {
  const a=layer.cast[i], face=feel(a.mood??[],t);
  const lines=(layer.words??[]).filter(q=>q[0]===i);
  const speech=araSpeech(lines)(t,speechLevel(a.loudness,t+.023));
  if(speech.active) Object.assign(face,speech.face);
  const blink=araBlink(a,t,layer.seconds,layer.camera,face);
  return {face,blink,direction:acting(a,t,lines,speech,face,i)};
}

function arrange(canvas, layer, resources) {
  R ?? begin();
  const {time: t, place, cast} = layer, W = placeOf(place, cast.some(a => araOf(a.who))), level = levelOf(place), ground = grounds[level], F = finishOf(layer, canvas.width, canvas.height), w = Math.round(canvas.width * F.scale), h = Math.round(canvas.height * F.scale);
  if (R.domElement.width !== w || R.domElement.height !== h) R.setSize(w, h, false);
  // A light changes the size of its shadow picture only when the finish asks for another one.
  for (const [l, size] of [[key, F.shadow], [rim, Math.round(F.shadow * .75)]]) { if (l.shadow.mapSize.x !== size) { l.shadow.mapSize.set(size, size); l.shadow.map?.dispose(); l.shadow.map = null; } l.shadow.radius = F.soft; }
  const count = {}, crew = [], feet = [], quiet = [], heads = {};
  for (const [i, a] of cast.entries()) {
    const id = identity(a), body = resources.get('body-' + id); if (!body) continue;
    const slot = id + (layer.drawn ? '~' : '') + '#' + (count[id] = (count[id] ?? 0) + 1);
    const model = araOf(id);
    const P = keep(people, slot, () => model ? new AraActor(body, model) : new Person(body, {drawn: layer.drawn}), 9, p => clear(p.group));
    if (model) {
      const shades=shadesOf(layer,a), {face,blink,direction}=araSample(layer,i,t);
      const eyes=P.show(a,t,ground,face,blink,shades,feet,F,direction);
      if (!shades.ao) quiet.push([eyes.x, .05, eyes.z, .75]);
      crew[i] = {P, eyes};
      continue;
    }
    const need = rehearsal(layer, i, layer.seconds), name = nameOf(need);
    const act = keep(acts, name + slot, () => actor(P.body, local(ground, a.at), play(need, lanes[level])), 40), film = resources.get(name) ?? null, pose = act.pose(t), mouth = lips((layer.words ?? []).filter(q => q[0] === i), !!(layer.drawn && P.drawn));
    P.hold(a.prop); P.give(a.hold, a.glow); P.both = !a.prop; P.dye(a.dye); P.age(a.aged ?? 0); P.carry(a.thing); P.group.position.set(a.at[0], 0, a.at[1]); P.group.rotation.y = a.at[2]; const down = glide(a.lie, t, 0), flat = glide(a.thin, t, 1); P.group.rotation.x = -Math.PI / 2 * down; P.group.position.y = .012 * down; P.group.scale.z = flat;
    // Whoever lies down or turns flat does so around their own feet, wherever they have walked to.
    if (down || flat < 1) { const far = pose.root.z, back = far - far * flat * cos(Math.PI / 2 * down); P.group.position.x += back * sin(a.at[2]); P.group.position.z += back * cos(a.at[2]); P.group.position.y -= far * flat * sin(Math.PI / 2 * down); } P.darken(glide(a.dusk, t, 0));
    // Where a head really is when somebody leans, for a picture over a shoulder. Measured once a cut, a
    // moment after it begins, so the camera does not follow every breath.
    for (const c of layer.camera) if (c.over !== undefined && (i === c.over || i === c.of)) { P.body.solve(act.pose(min(layer.seconds, c.t + .7))); P.group.updateMatrixWorld(true); (heads[c.t] ??= [])[i] = V(0, .10, .02).applyMatrix4(P.anchor.head.matrixWorld); }
    const alive = layer.drawn && P.drawn, seed = a.seed ?? 0, blinks = a.blink ?? (alive ? flutter({seed, seconds: layer.seconds, look: a.look, mood: a.mood}) : Array.from({length: Math.ceil(layer.seconds / 2) + 1}, (_, n) => .7 + seed * .43 + n * (2.3 + .17 * (seed % 5)) + .5 * sin(n * 5 + seed))), blink = alive ? lid(blinks, t, a.mood) : max(0, ...blinks.map(b => { const d = t - b; return d < 0 ? 1 + d / .06 : 1 - d / .13; })), face = feel(a.mood ?? [[-10, 'calm']], t); for (const [k, v] of Object.entries(mouth.face(t))) face[k] = (face[k] ?? 0) * (/^mouth-(corner|upward|depression)/.test(k) ? .8 : .5) + v;
    // Brows underline what is said, and no face is ever quite still.
    if (a.person) { const say = mouth.active(t), lift = say * .30 * max(0, sin(t * 5.3 + seed) * sin(t * 2.1 + seed * 2)); for (const s of ['left', 'right']) { face[`eyebrows-${s}-up`] = (face[`eyebrows-${s}-up`] ?? 0) + lift * (s === 'left' ? 1 : .8) + .03 * sin(t * .9 + seed + (s === 'left' ? 0 : .7)); } face['mouth-corner-puller'] = (face['mouth-corner-puller'] ?? 0) * (1 + .08 * sin(t * 1.3 + seed)); }
    if (alive) pose.glance = glance(t, seed, a.look, mouth.active(t)); const shades = shadesOf(layer, a); P.show(pose, film, t * 30, face, min(1, blink), F); P.shade(shades.cast); P.takes.value.set(shades.receive ? 1 : 0, shades.ao ? 1 : 0, 0, 0); P.receive(shades.receive);
    if ((layer.drawn || layer.finish?.contact) && shades.contact && flat > .5) { if (down < .5) feet.push(...P.soles(ground, (1 - down) * flat)); else feet.push({x: P.group.position.x, y: ground(P.group.position.x, P.group.position.z), z: P.group.position.z, yaw: a.at[2], wide: .30, long: .85, k: .8 * down}); }
    if (!shades.ao) quiet.push([P.group.position.x + pose.root.x * cos(a.at[2]) + pose.root.z * sin(a.at[2]), .05, P.group.position.z - pose.root.x * sin(a.at[2]) + pose.root.z * cos(a.at[2]), .75]);
    // Loose hair is pulled by how the head speeds up, a moment late, and by the air.
    const [p0, p1, p2] = [0, .09, .18].map(d => act.pose(t - .04 - d)), pull = p0.root.clone().sub(p1.root.clone().multiplyScalar(2)).add(p2.root), turnBack = (p1.yaw ?? 0) - (p0.yaw ?? 0), air = (a.breeze ?? 1) * (['shop', 'photo', 'indoors'].includes(level) ? .25 : 1); P.drift.value.set(-pull.x * 1.6 + turnBack * .10 + .012 * air * sin(t * 1.7 + 1), 0, -pull.z * 1.6 - (a.walk ? .030 : .008) * air + .010 * air * sin(t * 2.3)); if (!P.flutter(film, t * 30, F.cloth)) for (const h of P.hem.value) h.copy(P.drift.value).multiplyScalar(.34 * F.cloth).clampLength(0, .011); if (P.drawn && film?.head.hair) P.drift.value.set(0, 0, 0);
    // Eyes stay at one height while someone walks, so the camera does not bob.
    const [x, z, turn] = a.at, u = pose.root.x * (a.walk ? .4 : 1), v = pose.root.z, wx = x + u * cos(turn) + v * sin(turn), wz = z - u * sin(turn) + v * cos(turn), tall = P.tall ??= P.body.tall - P.body.P1[P.body.id['upperleg01.L']].y + P.body.P1[P.body.id.head].y + .055; const bent = a.person ? P.meta.manner?.stoop ?? 0 : 0; crew[i] = {P, eyes: V(wx + bent * 1.15 * sin(turn), ground(wx, wz) + tall - (a.who === 'elder' ? .05 : 0) - bent * .22, wz + bent * 1.15 * cos(turn))};
  }
  const cut = layer.camera.findLast(c => c.t <= t + 1e-6) ?? layer.camera[0], next = layer.camera[layer.camera.indexOf(cut) + 1]?.t ?? layer.seconds, along = min(1, max(0, (t - cut.t) / max(.5, next - cut.t))), detail = cut.hand && crew[cut.of]?.P.hands?.point(cut.hand), base = detail || crew[cut.of]?.eyes || V(), push = cut.push ?? [0, 0, 0], eye = V(...cut.eye).add(V(...push).multiplyScalar(along)).add(base), look = V(...cut.look).add(crew[cut.aim]?.eyes ?? base); if (cut.over !== undefined && heads[cut.t]?.[cut.over] && heads[cut.t][cut.of]) beside(eye, look, heads[cut.t][cut.of], heads[cut.t][cut.over], Math.tan(cut.fov * Math.PI / 360) * w / h, w / h);
  const {zoom = 1, roll = 0} = layer.lens ?? {}; camera.fov = 2 * Math.atan(Math.tan(cut.fov * Math.PI / 360) / zoom) * 180 / Math.PI; camera.aspect = w / h; camera.position.copy(eye); camera.lookAt(look); if (roll || cut.roll) camera.rotateZ(roll + (cut.roll ?? 0)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  stage.add(W.root); const marks = []; for (const [i, c] of crew.entries()) if (c) { stage.add(c.P.group); if (cast[i].emote && c.P.signal) marks.push(...c.P.signal(cast[i].emote, t, camera)); } stage.fog = W.fog; W.time.value = t; if (W.wet) water.sky.value.set(...W.air.low.map((v, i) => v * .55 + W.air.top[i] * .40)); patch.snow.value = W.snow ?? 0; if (W.hero) W.hero.value = crew.find(Boolean)?.eyes.z ?? 0; W.tick?.(t);
  // The key light is tight around whoever is seen, so its shadows stay sharp.
  const air = W.air, L = {...(air ? {key: [2.2, 1.9, 3.5], rim: air.side ?? [-2.4, 4.2, -5], power: air.key[1], rimPower: air.rim[1], fill: air.fill[2], env: air.env} : looks[place]), ...layer.light}; key.color.set(air?.key[0] ?? '#fff0dc'); rim.color.set(air?.rim[0] ?? '#ffb070'); fill.color.set(air?.fill[0] ?? '#9fb6c6'); fill.groundColor.set(air?.fill[1] ?? '#5a5338');
  // In a close picture the lamp stands where the face is turned to, as on a film set, and stays there for
  // the whole shot. The side of the face towards the camera keeps its shape in the shade.
  if (air && !layer.drawn && crew[cut.of] && !layer.light?.key && Math.hypot(...cut.eye) < 2.6 && cast[cut.of]) { const a = cast[cut.of], turned = a.at[2] + ((a.look ?? []).findLast(l => l[0] <= cut.t + .5)?.[1] ?? 0), seen = Math.atan2(cut.eye[0], cut.eye[2]), off = ((turned - seen + Math.PI * 3) % (Math.PI * 2)) - Math.PI, side = Math.abs(off) < .12 ? 1 : Math.sign(off), from = seen + side * Math.min(1.15, Math.max(.55, Math.abs(off) * .85 + .30)); L.key = [Math.sin(from) * 3.5, 2.0, Math.cos(from) * 3.5]; L.fill = (L.fill ?? .85) * 1.12;
    // Whoever stands beside the picture steps out of the light.
    for (const [i, c] of crew.entries()) if (c && i !== cut.of) { const p = c.eyes.clone().project(camera); if (Math.abs(p.x) > 1.2 || p.z > 1) c.P.shade(false); } }
  // Light the reader below the helmet brim, near the screen. Reuse the key
  // instead of adding a light (and another shader variant) per handset.
  const reader=cast[cut.of];
  if(!cut.hand && !layer.light?.key && reader?.ride && araOf(reader.who) &&
     reader.grips?.some(g=>g.item==='phone'&&g.use==='inspect'&&g.motion?.lower===undefined)) {
    const from=reader.at[2]+(reader.grips.find(g=>g.item==='phone').hand==='left'?.36:-.36);
    L.key=[sin(from)*3.5,-.38,cos(from)*3.5];
    L.fill=(L.fill??.85)*1.32;
    key.color.lerp(new THREE.Color('#e0f3ff'),.65);
  }
  const middle = crew[cut.of] ? base.clone().add(V(0, -.75, 0)) : look.clone().setY(.9), kd = V(...(L.key ?? [-2, 1.6, 3.4])), rd = V(...(L.rim ?? [1.9, 4.6, -8])), wide = L.reach ?? 1.6, size = (l, box, near, far) => { Object.assign(l.shadow.camera, {left: -box, right: box, top: box, bottom: -box, near, far}); l.shadow.camera.updateProjectionMatrix(); };
  key.position.copy(middle).add(kd); key.target.position.copy(middle); key.intensity = L.power ?? 3; size(key, wide, max(.3, kd.length() - (wide > 2 ? 5 : 1.55)), kd.length() + 8); rim.position.copy(middle).add(rd); rim.target.position.copy(middle); rim.intensity = L.rimPower ?? 4.2; size(rim, 4.6, .3, 40); fill.intensity = L.fill ?? .85; for (const l of [key, rim]) l.target.updateMatrixWorld(); stage.environment = W.env ?? skies[!!L.back]; stage.environmentIntensity = L.env ?? .40;
  // What the place gives back: the ground tints light from below, the sky and the leaves tint it from above.
  if (W.near) { const [, , up, down] = W.near, blend = (l, c, k) => { const g = .2126 * l.r + .7152 * l.g + .0722 * l.b; l.r += (c.r * g - l.r) * k; l.g += (c.g * g - l.g) * k; l.b += (c.b * g - l.b) * k; }; blend(fill.color, up.tint, .22); blend(fill.groundColor, down.tint, .55); tones.touch.value = .50; W.near.forEach(({tint}, i) => tones.around.value[i].set(...['r', 'g', 'b'].map(k => min(1.7, max(.45, tint[k]))))); } else tones.touch.value = 0;
  const drawn = !!layer.drawn && crew.some(c => c?.P.drawn); if (drawn) { mix(key, fill, rim, F); for (const c of crew) c?.P.aim?.(kd, camera); }
  const view = keep(lenses, w + 'x' + h + 'x' + F.samples, () => lens(R, stage, camera, w, h, F), 2, v => v.free()), focus = detail ? eye.distanceTo(detail) - .012 : Number.isInteger(cut.focus) && crew[cut.focus] ? eye.distanceTo(crew[cut.focus].P.eyes()) - .02 : cut.focus || eye.distanceTo(look);
  const mist = W.fog?.color; return {view, finish: F, feet, quiet, ...(mist ? {mist: V(mist.r, mist.g, mist.b)} : {}), wet: W.wet ?? 0, falls: W.falls ?? 0, sun: W.sun ?? null, focus, blur: cut.soft ?? .5, time: t, grade: air, drawn, creases: drawn ? .9 : crew.some(c => c?.P.meta.cute) ? .42 : 1, W, marks, people: crew.filter(Boolean).map(c => c.P)};
}
// Over a shoulder: the camera slides sideways until whoever stands in front takes only the edge of the
// picture, however they lean, and the one they listen to has the rest of it.
function beside(eye, look, far, near, half, wide) {
  const [edge, room] = wide < .8 ? [1.04, .24] : wide < 1.2 ? [.86, .16] : [.62, .10], f = far.clone().sub(eye).setY(0), d = f.length(); f.normalize(); const r = V(-f.z, 0, f.x), n = near.clone().sub(eye), ahead = max(.35, n.dot(f)), side = n.dot(r), s = side < 0 ? -1 : 1, goal = Math.atan(half * edge) + Math.atan(half * room);
  let lo = -.30, hi = .62; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (Math.atan((s * side + m) / ahead) - Math.atan(m / d) < goal) lo = m; else hi = m; }
  eye.addScaledVector(r, -s * lo); eye.y += max(0, near.y - far.y) * .45; const g = far.clone().sub(eye).setY(0), l = g.length(); g.normalize(); const to = far.clone().addScaledVector(V(-g.z, 0, g.x), s * room * half * l); look.x = to.x; look.z = to.z;
}
const strike = ({W, people, marks}) => { stage.remove(W.root, ...marks); for (const p of people) stage.remove(p.group); };
export function drawRealm(canvas, layer, resources) {
  const shot = arrange(canvas, layer, resources), {view, W, people: crew} = shot;
  // Every new material is handed to the driver at once, so it can prepare them side by side.
  view.draw({...shot, fresh: !W.ready || crew.some(p => !p.ready)}); W.ready = true; for (const p of crew) p.ready = true;
  strike(shot);
  const g = canvas.getContext('2d'); g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, canvas.width, canvas.height); g.restore();
}
// Prepares materials without holding up the page. The first picture then comes quickly.
export async function warmRealm(canvas, layer, resources) {
  const shot = arrange(canvas, layer, resources), {view, W, people: crew} = shot; if (W.ready && crew.every(p => p.ready)) { strike(shot); return; }
  R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace; look(false); R.setRenderTarget(view.target); const ready = R.compileAsync(stage, camera); R.setRenderTarget(null); strike(shot); await ready; W.ready = true; for (const p of crew) p.ready = true;
}
export {open as openRealm};
