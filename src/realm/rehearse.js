// One person walks through a scene once, and every frame of their cloth is kept.
import * as THREE from 'three';
import {actor, play} from './acts.js';
import {rig} from './body.js';
import {rehearse} from './garments.js';
import {grounds, lanes, local} from './grounds.js';
import {pack} from './sew.js';
import {flutter, swing} from './sway.js';

export const headOf = bytes => { const b = Buffer.from(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength); return JSON.parse(b.toString('utf8', 4, 4 + b.readUInt32LE(0))); };
const reach = 8000;
export function drape(need, body) {
  const meta = headOf(body), bones = meta.bones.map(() => new THREE.Bone()); meta.bones.forEach((b, i) => b.parent >= 0 && bones[b.parent].add(bones[i]));
  const R = rig(bones, meta), ground = local(grounds[need.place], need.act.at), acting = actor(R, ground, play(need, lanes[need.place])), frames = need.seconds * 30 + 1;
  const breeze = (need.act.breeze ?? 1) * (['shop', 'photo', 'indoors'].includes(need.place) ? .25 : 1), film = rehearse(R, meta, acting, ground, frames, {breeze, warm: need.act.walk ? 50 : 36}), parts = [], head = {lamp: film.lamp.map(p => p.map(v => v.toArray().map(x => +x.toFixed(4)))), pouch: film.pouch.map(p => p.map(v => v.toArray().map(x => +x.toFixed(4))))};
  let at = 0; for (const n of ['cloak', 'skirt', 'tail']) {
    if (!film[n].length) continue;
    // Each frame is stored around its own first point, in eighths of a millimetre.
    const m = film[n][0].length, whole = new Int16Array(m * film[n].length), from = film[n].map(x => [x[0], x[1], x[2]]); film[n].forEach((x, f) => { for (let i = 0; i < m; i++) whole[f * m + i] = Math.max(-32767, Math.min(32767, Math.round((x[i] - from[f][i % 3]) * reach))); });
    const bytes = Buffer.from(whole.buffer), rest = (4 - bytes.length % 4) % 4; head[n] = {at, size: m, frames: film[n].length, from: from.map(p => p.map(v => +v.toFixed(5)))}; parts.push(bytes, Buffer.alloc(rest)); at += bytes.length + rest;
  }
  // Hair: where the three joints of every tuft are, measured from the head.
  if (meta.hair) { const {data, size} = swing(R, meta, acting, frames, {breeze}), bytes = Buffer.from(Int16Array.from(data, v => Math.max(-32767, Math.min(32767, Math.round(v * reach)))).buffer); head.hair = {at, size, frames}; parts.push(bytes, Buffer.alloc((4 - bytes.length % 4) % 4)); }
  // The hem of what is worn on top. Clothes of the first people keep still, as they were.
  if (need.person) { const {data, size} = flutter(R, meta, acting, frames, {breeze, heavy: meta.pieces.some(p => p.name === 'jacket')}), bytes = Buffer.from(Int16Array.from(data, v => Math.max(-32767, Math.min(32767, Math.round(v * reach)))).buffer), from = parts.reduce((n, b) => n + b.length, 0); head.hem = {at: from, size, frames}; parts.push(bytes, Buffer.alloc((4 - bytes.length % 4) % 4)); }
  return pack({...head, reach}, Buffer.concat(parts));
}
