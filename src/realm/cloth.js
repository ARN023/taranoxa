// Hoods, scarves and collars, drawn as surfaces around the common body.
import * as THREE from 'three';
// Hood, cowl and cloak are drawn as surfaces: across is u, away from the opening is v.
export function sheet(bones, nu, nv, place, weigh, cuv = (u, v) => [u, v]) {
  const pos = [], si = [], sw = [], lo = [], idx = [], at = n => bones.findIndex(b => b.name === n);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = place(i / nu, j / nv), w = Object.entries(weigh(i / nu, j / nv, p)).slice(0, 4), t = w.reduce((s, x) => s + x[1], 0); pos.push(...p); for (let k = 0; k < 4; k++) { si.push(w[k] ? at(w[k][0]) : 0); sw.push(w[k] ? w[k][1] / t : 0); } lo.push(...cuv(i / nu, j / nv)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setAttribute('cuv', new THREE.Float32BufferAttribute(lo, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const {sin, cos, PI, max, min, exp, abs, sqrt} = Math, mix = (a, b, t) => a + (b - a) * t, S = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const hood = bones => sheet(bones, 72, 40, (u, v) => {
  const a = (u - .5) * 2 * 2.86, back = v ** .85, close = sqrt(max(0, 1 - max(0, (v - .52) / .48) ** 2.2)), lip = exp(-((v / .05) ** 2)) * .010, w = (mix(.100, .116, S(0, .45, v)) + lip) * mix(.10, 1, close), h = (mix(.100, .152, S(0, .32, v)) + lip) * mix(.12, 1, close);
  const fold = .0045 * sin(a * 6 + v * 9) * S(.05, .3, v) + .004 * sin(a * 3 - v * 14), peak = .022 * exp(-((a / .55) ** 2)) * S(0, .3, v), droop = -.030 * back * back;
  return [(w + fold) * sin(a) * (1 + .10 * S(1.6, 2.5, abs(a))), 1.545 + droop + (h + fold + peak) * cos(a) * (cos(a) < 0 ? 1.12 : 1), mix(.150, -.118, back) + .030 * max(0, cos(a)) * (1 - back) - .012 * S(1.5, 2.5, abs(a))];
}, (u, v, p) => { const k = S(1.40, 1.50, p[1]); return {head: k, neck02: 1 - k, spine01: .25 * (1 - k)}; }, (u, v) => [u * .64, v * .42]);
export const cowl = bones => sheet(bones, 96, 26, (u, v) => {
  const a = u * 2 * PI, t = v * 2 * PI, wave = .010 * sin(a * 3 + 1) + .007 * sin(a * 7 + 2.2) + .005 * sin(a * 13 + t * 2), R = .108 + .012 * cos(2 * a), r = .036 + wave + .008 * sin(t * 3 + a * 4);
  return [(R * 1.12 + r * cos(t) * 1.05) * sin(a), 1.392 + r * sin(t) * .95 + .010 * cos(a) - .030 * S(.2, 1, cos(a)), .012 + (R + r * cos(t)) * cos(a) * .98];
}, () => ({neck01: .45, spine01: .55}), (u, v) => [u * .80, v * .24]);

export function finer(g, nu, nv, f = 2) {
  const cat = t => [-.5 * t ** 3 + t * t - .5 * t, 1.5 * t ** 3 - 2.5 * t * t + 1, -1.5 * t ** 3 + 2 * t * t + .5 * t, .5 * t ** 3 - .5 * t * t], NU = nu + 1, NV = nv + 1, U = nu * f + 1, W = nv * f + 1, p0 = g.attributes.position.array, p = new Float32Array(p0), loop = Math.hypot(p0[0] - p0[nu * 3], p0[1] - p0[nu * 3 + 1], p0[2] - p0[nu * 3 + 2]) < .02, cu = i => loop ? (i % nu + nu) % nu : min(nu, max(0, i)), cv = j => min(nv, max(0, j));
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) for (let d = 0; d < 3; d++) { const q = (a, b) => p0[(cv(b) * NU + cu(a)) * 3 + d]; p[(j * NU + i) * 3 + d] = .5 * q(i, j) + .125 * (q(i - 1, j) + q(i + 1, j) + q(i, j - 1) + q(i, j + 1)); }
  const out = {position: [p, 3, []], ...(g.attributes.rest ? {rest: [g.attributes.rest.array, 3, []]} : {}), cuv: [g.attributes.cuv.array, 2, []], skinWeight: [g.attributes.skinWeight.array, 4, []]}, si = [], idx = []; for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const a = min(nu - 1, Math.floor(i / f)), b = min(nv - 1, Math.floor(j / f)), s = i / f - a, t = j / f - b, A = cat(s), B = cat(t); for (let d = 0; d < 3; d++) { let v = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) v += A[x] * B[y] * p[(cv(b + y - 1) * NU + cu(a + x - 1)) * 3 + d]; out.position[2].push(v); } for (const n of ['cuv', 'skinWeight', ...(out.rest ? ['rest'] : [])]) { const [q, z, o] = out[n]; for (let d = 0; d < z; d++) { const e = (x, y) => q[((b + y) * NU + a + x) * z + d]; o.push((e(0, 0) * (1 - s) + e(1, 0) * s) * (1 - t) + (e(0, 1) * (1 - s) + e(1, 1) * s) * t); } } for (let d = 0; d < 4; d++) si.push(g.attributes.skinIndex.array[(b * NU + a) * 4 + d]); }
  for (let j = 0; j < W - 1; j++) for (let i = 0; i < U - 1; i++) { const a = j * U + i, b = a + 1, c = a + U, d = c + 1; idx.push(a, c, b, b, c, d); } const h = new THREE.BufferGeometry(); for (const [n, [, z, o]] of Object.entries(out)) h.setAttribute(n, new THREE.Float32BufferAttribute(o, z)); h.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); h.setIndex(idx); h.computeVertexNormals(); return h;
}

// Rings from the edge at the face to the back of the head: half width, reach up, reach down, depth.
const RINGS = [[0, .0725, .0740, .121, 0], [.10, .0860, .1060, .125, -.012], [.38, .0965, .1365, .124, 1], [.66, .0925, .1270, .114, 2], [.86, .0600, .0760, .092, 3], [1, .0100, .0140, .030, 4]], along = (v, i) => { let k = 0; while (k < RINGS.length - 2 && v > RINGS[k + 1][0]) k++; const [a, b] = [RINGS[k], RINGS[k + 1]], t = (v - a[0]) / (b[0] - a[0]); return a[i] + (b[i] - a[i]) * t * t * (3 - 2 * t); };
export const scarf = bones => sheet(bones, 84, 44, (u, v) => {
  const a = (u - .5) * 2 * PI, c = cos(a), s = sin(a), open = .084 + (c > 0 ? .068 * c ** .8 : .038 * (-c) ** .8), deep = [open, open - .012, .046, -.036, -.076, -.084]; let k = 0; while (k < 4 && v > RINGS[k + 1][0]) k++; const e = (v - RINGS[k][0]) / (RINGS[k + 1][0] - RINGS[k][0]), z = deep[k] + (deep[k + 1] - deep[k]) * e, f = (.0014 * sin(a * 7 + v * 9) + .0010 * sin(a * 15 - v * 8)) * S(.05, .35, v) * S(1, .8, v);
  return [(along(v, 1) + f) * s, 1.541 + (c > 0 ? along(v, 2) + f : along(v, 3) + f) * c, z];
}, (u, v, p) => { const k = S(1.40, 1.47, p[1]); return {head: k, neck02: 1 - k, spine01: .2 * (1 - k)}; }, (u, v) => [u * .58, v * .30]);
export const headband = bones => sheet(bones, 96, 10, (u, v) => { const a = u * 2 * PI, k = (v - .5) * 2, lift = 1 - .5 * k ** 4 + .10 * sin(a * 11 + k * 3), up = max(0, cos(a)); return [(.0790 + .0060 * lift - .003 * k) * sin(a), 1.590 + .019 * k + .024 * cos(a), .044 + (.0985 + .0070 * lift - .009 * k * up) * cos(a)]; }, () => ({head: 1}), (u, v) => [u * .60, v * .040]);
