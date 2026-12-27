// The pattern table. A sewn shirt is laid out flat again, the way a tailor cuts it: one panel for the
// front and one for the back. Prints and threads are drawn on the flat panels, so they keep their size
// over the chest and the shoulders and only break where a real shirt has a seam.
import * as THREE from 'three';
import {neighbours} from './drape.js';
const {hypot, atan2, sign, abs, max} = Math;
export const SIDE = .004;
// arm(p) is below nought on the trunk. Every point gets four numbers: its place on the front panel and
// its place on the back one. Each panel reaches a little past its own seam, so no triangle is left open.
export function panels(g, arm, {wide = .036, rounds = 160} = {}) {
  const P = g.attributes.position.array, R = g.attributes.rest.array, I = g.index.array, n = P.length / 3, cut = new Float32Array(n * 4), trunk = Uint8Array.from({length: n}, (_, i) => arm([R[i * 3], R[i * 3 + 1], R[i * 3 + 2]]) < .034 ? 1 : 0);
  for (const [way, at] of [[1, 0], [-1, 2]]) {
    const inside = i => trunk[i] && (R[i * 3 + 2] - SIDE) * way > -wide, uv = new Float32Array(n * 2), edges = new Map(), A = [], L = [], K = [], far = (a, b) => hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
    for (let i = 0; i < n; i++) { const x = P[i * 3], z = (P[i * 3 + 2] - .010) * way, turn = atan2(x, z + .05); uv[i * 2] = turn * (.9 * hypot(x, z + .05) + .012); uv[i * 2 + 1] = P[i * 3 + 1]; }
    for (let t = 0; t < I.length; t += 3) { if (!inside(I[t]) || !inside(I[t + 1]) || !inside(I[t + 2])) continue; for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3], c = I[t + (k + 2) % 3], key = a < b ? a * n + b : b * n + a, other = edges.get(key); if (other === undefined) { edges.set(key, c); A.push(a, b); L.push(far(a, b)); K.push(.5); } else if (other !== c) { A.push(c, other); L.push(far(c, other)); K.push(.16); } } }
    // Threads keep their length: every edge is pulled back to what it measures on the body.
    const ends = Int32Array.from(A, i => i * 2), long = Float32Array.from(L), pull = Float32Array.from(K), many = long.length;
    for (let r = 0; r < rounds; r++) for (let e = 0; e < many; e++) { const a = ends[e * 2], b = ends[e * 2 + 1], x = uv[b] - uv[a], y = uv[b + 1] - uv[a + 1], l = Math.sqrt(x * x + y * y) + 1e-9, m = (l - long[e]) / l * pull[e]; uv[a] += x * m; uv[a + 1] += y * m; uv[b] -= x * m; uv[b + 1] -= y * m; }
    // The middle of the panel is the middle of the body, and both panels start at the same height.
    let u = 0, v = 0, s = 0, t = 0; for (let i = 0; i < n; i++) { if (!inside(i) || R[i * 3 + 1] > 1.18) continue; if (abs(R[i * 3]) < .012) { u += uv[i * 2]; s++; } if (abs(R[i * 3]) < .10) { v += uv[i * 2 + 1] - P[i * 3 + 1]; t++; } } u /= max(1, s); v /= max(1, t);
    for (let i = 0; i < n; i++) { cut[i * 4 + at] = uv[i * 2] - u; cut[i * 4 + at + 1] = uv[i * 2 + 1] - v; }
  }
  g.setAttribute('cut', new THREE.BufferAttribute(cut, 4)); return g;
}
// How far the panels are from being true to size, from the waist up: the worst and the usual stretch of an edge.
export function stretch(g, arm) { const P = g.attributes.position.array, R = g.attributes.rest.array, C = g.attributes.cut.array, I = g.index.array, all = []; for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3], z = [R[a * 3 + 2] - SIDE, R[b * 3 + 2] - SIDE]; if (R[a * 3 + 1] < 1.0 || arm([R[a * 3], R[a * 3 + 1], R[a * 3 + 2]]) > 0 || sign(z[0]) !== sign(z[1])) continue; const o = z[0] > 0 ? 0 : 2; all.push(hypot(C[a * 4 + o] - C[b * 4 + o], C[a * 4 + o + 1] - C[b * 4 + o + 1]) / (hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) || 1)); } all.sort((x, y) => x - y); return {low: all[Math.floor(all.length * .02)], mid: all[all.length >> 1], high: all[Math.floor(all.length * .98)]}; }

// Cloth does not follow a joint the way skin does. Its pull is shared out among its neighbours, so a
// raised arm lifts the whole shoulder of a shirt instead of one line of it. where(p) says how much, from
// nought to one, and neck(p) how much of the neck's own turning may reach the cloth there.
export function share(g, names, {where, neck, passes = 24}) {
  const R = g.attributes.rest.array, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, n = R.length / 3, used = [...new Set(si)], slot = new Map(used.map((b, i) => [b, i])), spine = names.indexOf('spine01'); if (!slot.has(spine)) { slot.set(spine, used.length); used.push(spine); }
  const m = used.length, W = new Float32Array(n * m), {at, to} = neighbours(g.index.array, n), throat = used.map(b => /^(neck|head)/.test(names[b])), root = slot.get(spine), soft = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = [R[i * 3], R[i * 3 + 1], R[i * 3 + 2]]; soft[i] = at[i + 1] > at[i] ? where(p) : 0; for (let k = 0; k < 4; k++) W[i * m + slot.get(si[i * 4 + k])] += sw[i * 4 + k]; let sum = 0; for (let b = 0; b < m; b++) if (throat[b]) sum += W[i * m + b]; const most = neck(p); if (sum > most) for (let b = 0; b < m; b++) if (throat[b]) { const w = W[i * m + b], keep = w * most / sum; W[i * m + b] = keep; W[i * m + root] += w - keep; } }
  // Only the joints that pull somewhere in this part take part, in one flat table per pass.
  const list = Int32Array.from([...soft.keys()].filter(i => soft[i] > 0)), live = used.map((_, b) => b).filter(b => list.some(i => W[i * m + b] > 0)), wide = live.length; let was = new Float32Array(n * wide), now = new Float32Array(n * wide); for (let i = 0; i < n; i++) for (let b = 0; b < wide; b++) was[i * wide + b] = now[i * wide + b] = W[i * m + live[b]];
  const sum = new Float32Array(wide); for (let r = 0; r < passes; r++) { for (let q = 0; q < list.length; q++) { const i = list[q], many = at[i + 1] - at[i], k = .75 * soft[i] / many, keep = 1 - .75 * soft[i]; sum.fill(0); for (let e = at[i]; e < at[i + 1]; e++) { const j = to[e] * wide; for (let b = 0; b < wide; b++) sum[b] += was[j + b]; } for (let b = 0, j = i * wide; b < wide; b++) now[j + b] = was[j + b] * keep + sum[b] * k; } [was, now] = [now, was]; }
  for (const i of list) for (let b = 0; b < wide; b++) W[i * m + live[b]] = was[i * wide + b];
  for (let i = 0; i < n; i++) { const top = used.map((b, k) => [b, W[i * m + k]]).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0) || 1; for (let k = 0; k < 4; k++) { si[i * 4 + k] = top[k]?.[0] ?? 0; sw[i * 4 + k] = (top[k]?.[1] ?? 0) / sum; } }
  return g;
}
