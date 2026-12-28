// Finer meshes from the coarse body. New points are mixes of old ones, so weights and face
// shapes follow, and each point also knows where it is on the common body.
import {W, names, scale as S, shapes} from './mix.js';

// One Catmull-Clark step. New points are mixes of old ones, so weights and face shapes follow.
function refine(quads) {
  const edges = new Map(), faces = [], star = new Map(), key = (a, b) => a < b ? a + '_' + b : b + '_' + a, touch = (v, f) => { if (!star.has(v)) star.set(v, {f: [], e: new Set()}); if (f !== undefined) star.get(v).f.push(f); return star.get(v); };
  quads.forEach((q, f) => { faces.push(q); q.forEach((v, i) => { const w = q[(i + 1) % q.length], k = key(v, w); if (!edges.has(k)) edges.set(k, {v: [v, w], f: []}); edges.get(k).f.push(f); touch(v, f).e.add(k); touch(w).e.add(k); }); });
  const mixes = [], put = m => mixes.push(m) - 1, add = (m, o, k) => { for (const [i, w] of o) m.set(i, (m.get(i) ?? 0) + w * k); return m; }, one = v => new Map([[v, 1]]);
  const fp = faces.map(q => { const m = new Map(); q.forEach(v => m.set(v, (m.get(v) ?? 0) + 1 / q.length)); return m; }), F = fp.map(put), E = new Map(), P = new Map();
  for (const [k, e] of edges) { const m = new Map(); if (e.f.length === 2) { e.v.forEach(v => add(m, one(v), .25)); e.f.forEach(f => add(m, fp[f], .25)); } else e.v.forEach(v => add(m, one(v), .5)); E.set(k, put(m)); }
  for (const [v, s] of star) { const m = new Map(), n = s.f.length, rim = [...s.e].map(k => edges.get(k)).filter(e => e.f.length !== 2); if (rim.length) { add(m, one(v), .75); rim.slice(0, 2).forEach(e => add(m, one(e.v[0] === v ? e.v[1] : e.v[0]), .125)); } else { add(m, one(v), (n - 3) / n + 1 / n); s.f.forEach(f => add(m, fp[f], 1 / n / n)); s.e.forEach(k => { const e = edges.get(k); add(m, one(e.v[0] === v ? e.v[1] : e.v[0]), 1 / n / n); }); } const total = [...m.values()].reduce((a, b) => a + b); for (const [i, w] of m) m.set(i, w / total); P.set(v, put(m)); }
  return {mixes, quads: quads.flatMap((q, f) => q.map((v, i) => [P.get(v), E.get(key(v, q[(i + 1) % q.length])), F[f], E.get(key(q[(i + q.length - 1) % q.length], v))]))};
}
const plain = quads => { const map = new Map(), mixes = []; return {quads: quads.map(q => q.map(v => { if (!map.has(v)) { map.set(v, mixes.length); mixes.push(new Map([[v, 1]])); } return map.get(v); })), mixes}; };
const chain = (inner, outer) => outer.map(m => { const o = new Map(); for (const [i, w] of m) for (const [j, u] of inner[i]) o.set(j, (o.get(j) ?? 0) + w * u); return o; });
const kept = new Map();
// One mesh for one person. "rest" is the same point on the common body.
export function knit(me, common, quads, {levels = 0, faces = null, push = null, key = ''} = {}) {
  let part = key && kept.get(key); if (!part) { part = plain(quads); for (let k = 0; k < levels; k++) { const r = refine(part.quads); part = {quads: r.quads, mixes: chain(part.mixes, r.mixes)}; } if (key) kept.set(key, part); }
  const n = part.mixes.length, position = new Float32Array(n * 3), rest = new Float32Array(n * 3), skinIndex = new Uint16Array(n * 4), skinWeight = new Float32Array(n * 4), index = [], P = new Map(), at = v => { if (!P.has(v)) P.set(v, [me.at(v), common.at(v)]); return P.get(v); };
  part.mixes.forEach((m, i) => { const w = new Map(); for (const [v, k] of m) { const [p, r] = at(v); for (let a = 0; a < 3; a++) { position[i * 3 + a] += p[a] * k; rest[i * 3 + a] += r[a] * k; } for (const [b, u] of W[v]) w.set(b, (w.get(b) ?? 0) + u * k); } const top = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0) || 1; top.forEach(([b, u], j) => { skinIndex[i * 4 + j] = b; skinWeight[i * 4 + j] = u / sum; }); });
  for (const q of part.quads) { index.push(q[0], q[1], q[2]); if (q[3] !== undefined && q[3] !== q[0]) index.push(q[0], q[2], q[3]); }
  if (push) { const nor = new Float32Array(n * 3), p = position; for (let i = 0; i < index.length; i += 3) { const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3, u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const k of [a, b, c]) for (let d = 0; d < 3; d++) nor[k + d] += x[d]; } for (let i = 0; i < n; i++) { const j = i * 3, l = Math.hypot(nor[j], nor[j + 1], nor[j + 2]) || 1, k = push([rest[j], rest[j + 1], rest[j + 2]]); for (let d = 0; d < 3; d++) p[j + d] += nor[j + d] / l * k; } }
  const morphs = {}; if (faces) for (const name of names.filter(faces)) { const t = shapes[name], out = new Float32Array(n * 3); let most = 0; part.mixes.forEach((m, i) => { for (const [v, k] of m) { const d = t.get(v); if (d) for (let a = 0; a < 3; a++) { out[i * 3 + a] += d[a] * k * S; most = Math.max(most, Math.abs(out[i * 3 + a])); } } }); if (most > 1e-4) morphs[name] = out; }
  return {position, rest, skinIndex, skinWeight, index: new Uint32Array(index), morphs};
}
