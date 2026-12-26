// Hair that swings. Every tuft hangs on three joints. Springs pull the joints back to where the
// hair was combed, their own weight keeps them behind the head for a moment, and the head, the neck
// and the shoulders keep them out. It is played once, together with the cloth, and every frame is
// kept, so any frame can be drawn on its own.
import * as THREE from 'three';
import {MIDDLE} from './doll.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), {sin, cos, PI, min, max, sqrt, exp} = Math, SUB = 6, G = 9.81;
// How fast a tuft of this length swings, in turns a second. Short ones are quick and barely move.
export const pace = long => min(5, .90 + .155 / max(.02, long));
export function swing(R, meta, acting, frames, {breeze = 1, warm = 36} = {}) {
  const {id, at, R: turn, P0, SC, slim} = R, H = id.head, big = SC[H].elements[0], own = V(...MIDDLE).sub(V(...meta.common[H].head)).multiplyScalar(big), wide = V(.0925, .1165, .1050).multiplyScalar(big);
  const strands = meta.hair.map((c, n) => { const rest = c.at.map(p => V(...p).sub(P0[H]).multiplyScalar(big)), len = [1, 2, 3].map(k => rest[k].distanceTo(rest[k - 1])), long = len[0] + len[1] + len[2]; return {rest, len, long, tail: !!c.tail, w: 2 * PI * pace(long) * (c.tail ? .92 : 1), deep: rest.map(p => min(1, sqrt(((p.x - own.x) / wide.x) ** 2 + ((p.y - own.y) / wide.y) ** 2 + ((p.z - own.z) / wide.z) ** 2))), phase: n * 1.7, p: [], v: []}; });
  const out = new Float32Array(frames * strands.length * 9), h = 1 / 30 / SUB, bone = n => at[id[n]].clone(), cloth = .020, body = () => ['L', 'R'].map(L => ({a: bone('spine01').add(V(0, -.02, 0)), b: bone('upperarm01.' + L), r: .050 * slim.arms + cloth})).concat([{a: bone('spine03'), b: bone('spine01'), r: .088 * slim.chest[1] + cloth}, {a: bone('neck01'), b: bone('head'), r: .050}]);
  let was = null; const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), d = V(), t_ = V(), pull = V(), hang = V();
  for (let f = -warm; f < frames; f++) {
    R.solve(acting.pose(f / 30)); const now = {p: at[H].clone(), q: turn[H].clone(), solid: body()}; was ??= now;
    for (let k = 1; k <= SUB; k++) {
      const u = k / SUB, time = f / 30 + u / 30, head = was.p.clone().lerp(now.p, u); q.copy(was.q).slerp(now.q, u); qi.copy(q).invert(); const solid = now.solid.map((s, i) => ({a: was.solid[i].a.clone().lerp(s.a, u), b: was.solid[i].b.clone().lerp(s.b, u), r: s.r}));
      // Combed hair already hangs. Only a head that leans adds weight to one side.
      hang.set(0, -1, 0).sub(d.set(0, -1, 0).applyQuaternion(q)).multiplyScalar(G * .55); const gust = (.55 + .45 * sin(time * .9) + .30 * sin(time * 2.3 + 1)) * breeze;
      for (const s of strands) {
        const goal = s.rest.map(p => p.clone().applyQuaternion(q).add(head)), root = goal[0]; if (!s.p.length) { s.p = goal.slice(1).map(p => p.clone()); s.v = s.p.map(() => V()); s.g = goal.slice(1).map(p => p.clone()); }
        for (let j = 0; j < 3; j++) {
          const p = s.p[j], v = s.v[j], g = goal[j + 1], w = s.w * [1.45, 1.12, .90][j], along = t_.copy(g).sub(s.g[j]).divideScalar(h); s.g[j].copy(g);
          pull.copy(g).sub(p).multiplyScalar(w * w).addScaledVector(d.copy(along).sub(v), 2 * w * (s.tail ? .17 : .24)).addScaledVector(v, -.9).add(hang); const air = (.25 + j * .35) * min(1, s.long / .10); pull.x += air * gust * .55 * sin(time * 1.7 + p.z * 5 + s.phase * .15); pull.z -= air * gust * .75 * (1 + .6 * sin(time * 2.6 + p.x * 7 + s.phase * .2));
          v.addScaledVector(pull, h); p.addScaledVector(v, h);
          // Never further from its place than a comb would allow.
          d.copy(p).sub(g); const most = s.long * [.16, .34, .52][j] * (s.tail ? 1.5 : 1), l = d.length(); if (l > most) { p.copy(g).addScaledVector(d, most / l); v.lerp(along, .4); }
        }
        for (let r = 0; r < 2; r++) for (let j = 0; j < 3; j++) {
          const p = s.p[j], base = j ? s.p[j - 1] : root; d.copy(p).sub(base); const l = d.length() || 1; p.copy(base).addScaledVector(d, s.len[j] / l);
          // Out of the head: no deeper than where it was combed.
          t_.copy(p).sub(head).applyQuaternion(qi).sub(own); const deep = sqrt((t_.x / wide.x) ** 2 + (t_.y / wide.y) ** 2 + (t_.z / wide.z) ** 2), least = s.deep[j + 1]; if (deep < least) p.add(t_.multiplyScalar(least / max(.05, deep) - 1).applyQuaternion(q));
          for (const {a, b, r: thick} of solid) { d.copy(b).sub(a); const m = min(1, max(0, t_.copy(p).sub(a).dot(d) / d.lengthSq())); t_.copy(a).addScaledVector(d, m); const out_ = d.copy(p).sub(t_), l2 = out_.length(), goalIn = t_.distanceTo(goal[j + 1]), least_ = min(thick, goalIn); if (l2 < least_ && l2 > 1e-5) p.addScaledVector(out_, (least_ / l2 - 1) * .8); }
        }
      }
    }
    was = now; if (f < 0) continue; qi.copy(now.q).invert(); strands.forEach((s, n) => s.p.forEach((p, j) => { const o = d.copy(p).sub(now.p).applyQuaternion(qi); out.set([o.x, o.y, o.z], (f * strands.length + n) * 9 + j * 3); }));
  }
  return {data: out, size: strands.length * 9, frames};
}
// The hem of a shirt or a jacket, and a hood on the back. Eight weights hang in a ring where the cloth
// ends and one more at the nape. Each lags when the body starts, swings on when it stops, lifts in the
// air and never goes into the hips. What is kept is how far each one is from where it hangs at rest.
export const RING = 8;
export function flutter(R, meta, acting, frames, {breeze = 1, warm = 36, heavy = false} = {}) {
  const {id, at, R: turn, P0, SC} = R, ride = (n, p) => p.clone().sub(P0[id[n]]).applyMatrix3(SC[id[n]]).applyQuaternion(turn[id[n]]).add(at[id[n]]), way = Array.from({length: RING}, (_, i) => i / RING * 2 * PI), rest = way.map(a => V(sin(a) * .172, .885, .010 + cos(a) * .128)), pins = [...way.map(() => 'root'), 'spine01'], places = [...rest, V(0, 1.375, -.105)], all = places.length;
  const speed = places.map((_, i) => 2 * PI * (i === RING ? 3.1 : (heavy ? 1.75 : 2.35) * (1 + .06 * sin(i * 2.4)))), damp = heavy ? .20 : .26, out = new Float32Array(frames * all * 3), h = 1 / 30 / SUB, p = [], v = [], d = V(), a = V(), side = V(); let was = null;
  for (let f = -warm; f < frames; f++) {
    R.solve(acting.pose(f / 30)); const now = places.map((q, i) => ride(pins[i], q)), core = ride('root', V(0, .885, .010)); was ??= now; if (!p.length) for (const q of now) { p.push(q.clone()); v.push(V()); }
    for (let k = 1; k <= SUB; k++) { const u = k / SUB, time = f / 30 + u / 30, gust = (.5 + .5 * sin(time * .9) + .35 * sin(time * 2.3 + 1)) * breeze;
      for (let i = 0; i < all; i++) { const goal = was[i].clone().lerp(now[i], u), along = now[i].clone().sub(was[i]).multiplyScalar(30), w = speed[i]; a.copy(goal).sub(p[i]).multiplyScalar(w * w).addScaledVector(d.copy(along).sub(v[i]), 2 * w * damp).addScaledVector(v[i], -.55); a.x += .32 * gust * sin(time * 1.7 + i); a.z -= .45 * gust * (1 + .6 * sin(time * 2.6 + i * .8)); v[i].addScaledVector(a, h); p[i].addScaledVector(v[i], h);
        d.copy(p[i]).sub(goal); const most = i === RING ? .014 : heavy ? .036 : .026; if (d.length() > most) { d.setLength(most); v[i].lerp(along, .35); } if (i < RING) { side.copy(goal).sub(core).setY(0).normalize(); const deep = d.dot(side); if (deep < -.0035) { d.addScaledVector(side, -.0035 - deep); const into = v[i].clone().sub(along).dot(side); if (into < 0) v[i].addScaledVector(side, -into); } d.y = Math.max(-.004, Math.min(.016, d.y + Math.max(0, d.dot(side)) * .25 * h)); } p[i].copy(goal).add(d); } }
    was = now; if (f >= 0) p.forEach((q, i) => { d.copy(q).sub(now[i]); out.set([d.x, d.y, d.z], (f * all + i) * 3); });
  }
  return {data: out, size: all * 3, frames};
}
