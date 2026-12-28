// The shadow map of a drawn face. A real face catches light in patches that look harsh on a simple
// one, so the edge of shade is planned beforehand, as animators do it: for a dozen positions of the
// lamp a mask says what is lit, distances to the edges of those masks are measured, and between two
// masks the edge slides evenly. The result is one picture: the red channel says how far round the
// lamp may go before a point turns dark, and the other three hold a calm normal for the whole face.
// Everything is worked out here from a few numbers, so no picture has to be shipped.
const {sin, cos, sqrt, exp, max, min, abs, PI, hypot} = Math, S = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const SPAN = [.22, .25], LOWEST = -.125;
const N = 96, STEPS = 14, HEIGHT = .34;
const bell = (x, w) => exp(-((x / w) ** 2));
// An egg with a nose, soft cheeks and shallow sockets. a runs round the head, v is the height.
const wide = v => { const k = (v - .012) / (v < .012 ? .1215 : .110); return .0885 * sqrt(max(.0004, 1 - k * k)); };
const relief = (u, v, {cheek = 0, nose = 0, old = 0} = {}) => .0100 * (1 + .22 * nose) * bell(u, .0072) * S(.002, -.040, v) * S(-.0585, -.0500, v) + .0042 * (1 + .55 * cheek) * bell(abs(u) - .043, .021) * bell(v + .047, .021) - .0020 * old * bell(abs(u) - .030, .010) * bell(v + .064, .016) - .0030 * bell(abs(u) - .036, .019) * bell(v + .014, .015) + .0026 * bell(u, .016) * bell(v + .094, .012) - .0016 * bell(u, .020) * bell(v + .080, .007);
// The outline follows the jaw and the chin of the head it is for.
const girth = (v, {jaw = 0, chin = 0} = {}) => wide(v / (1 + .05 * chin * S(-.05, -.10, v))) * (1 + .070 * jaw * S(-.018, -.064, v));
const farOf = F => (a, v) => girth(v, F) + relief(a * .09, v, F), point = (a, v, f) => { const r = f(a, v); return [sin(a) * r, v, cos(a) * r * 1.02]; };
function normal(a, v, f) { const e = .0035, p = point(a + e / .09, v, f), q = point(a - e / .09, v, f), s = point(a, v + e, f), t = point(a, v - e, f), x = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], y = [s[0] - t[0], s[1] - t[1], s[2] - t[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = hypot(...n) || 1; return n.map(c => c / l); }
// The distance of every cell to the nearest marked one, in two sweeps along rows and columns.
function distances(mark) {
  const big = 1e6, d = Float64Array.from(mark, m => m ? 0 : big), line = new Float64Array(N), out = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
  const pass = () => { let k = 0; v[0] = 0; z[0] = -big * 9; z[1] = big * 9; for (let q = 1; q < N; q++) { let s; do { const r = v[k]; s = (line[q] + q * q - line[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = big * 9; } k = 0; for (let q = 0; q < N; q++) { while (z[k + 1] < q) k++; out[q] = (q - v[k]) ** 2 + line[v[k]]; } };
  for (let x = 0; x < N; x++) { for (let y = 0; y < N; y++) line[y] = d[y * N + x]; pass(); for (let y = 0; y < N; y++) d[y * N + x] = out[y]; }
  for (let y = 0; y < N; y++) { for (let x = 0; x < N; x++) line[x] = d[y * N + x]; pass(); for (let x = 0; x < N; x++) d[y * N + x] = out[x]; }
  return d.map(sqrt);
}
export function faceMap(features = {}) {
  const far = farOf(features ?? {});
  const at = Array.from({length: N * N}, (_, i) => [((i % N + .5) / N - .5) * SPAN[0] / .09, LOWEST + (Math.floor(i / N) + .5) / N * SPAN[1]]), rough = at.map(([a, v]) => normal(a, v, far)), spot = at.map(([a, v]) => point(a, v, far)), calm = at.map(([a, v]) => normal(a, v, (_, y) => girth(y, features ?? {})));
  // Lit masks, for a lamp that goes round from the front to the back. What is dark once stays dark.
  const masks = []; let last = new Uint8Array(N * N).fill(1);
  for (let k = 1; k < STEPS; k++) {
    const turn = k / STEPS * PI, L = [sin(turn) * cos(HEIGHT), sin(HEIGHT), cos(turn) * cos(HEIGHT)];
    last = last.map((was, i) => { if (!was) return 0; const n = rough[i], o = spot[i]; if (n[0] * L[0] + n[1] * L[1] + n[2] * L[2] < .02) return 0; for (let s = 1; s <= 9; s++) { const x = o[0] + L[0] * s * .0032 + n[0] * .0012, y = o[1] + L[1] * s * .0032 + n[1] * .0012, z = (o[2] + L[2] * s * .0032 + n[2] * .0012) / 1.02, r = sqrt(x * x + z * z); if (abs(y) < .11 && r < .104 && r < far(Math.atan2(x, z), y)) return 0; } return 1; }); masks.push(last);
  }
  const signed = masks.map(m => { const inn = distances(m.map(v => 1 - v)), out = distances(m), d = inn.map((v, i) => v - out[i]); return soften(d, 3); });
  const T = new Float64Array(N * N); for (let i = 0; i < N * N; i++) { let v = 1; for (let k = 0; k < signed.length; k++) if (signed[k][i] <= 0) { const now = signed[k][i], was = k ? signed[k - 1][i] : abs(now) + 4; v = (k + was / max(1e-6, was - now)) / STEPS; break; } T[i] = min(1, max(0, v)); }
  const even = soften(T, 2), out = new Float32Array(N * N * 4); for (let i = 0; i < N * N; i++) { out[i * 4] = even[i]; for (let d = 0; d < 3; d++) out[i * 4 + 1 + d] = calm[i][d]; }
  return {data: out, size: N};
}
function soften(d, times) { let q = d; for (let r = 0; r < times; r++) { const p = q; q = new Float64Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, t = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= N || b >= N) continue; const w = (2 - abs(i)) * (2 - abs(j)); s += p[b * N + a] * w; t += w; } q[y * N + x] = s / t; } } return q; }
