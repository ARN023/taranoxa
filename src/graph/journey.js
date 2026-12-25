// Passing from one shot to the next as a camera would. Both shots share one movement:
// the lens speeds up in the first, the pictures change while it is fastest, and it comes
// to rest in the second. The move happens inside each scene, so near and far things part
// from each other. u runs evenly from 0 to 1 across the join.
const tau = Math.PI * 2, clamp = x => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// Distance and speed of a move that starts and stops without a jolt.
export const glide = u => u - Math.sin(tau * u) / tau;
const speed = u => 1 - Math.cos(tau * u);
const still = {zoom: 1, x: 0, y: 0, roll: 0, focus: 0};
const at = change => ({...still, ...change});
// reach is a natural logarithm: moving in by reach, twice, multiplies the size twice.
const dolly = reach => ({out: u => at({zoom: Math.exp(reach * glide(u))}), in: u => at({zoom: Math.exp(-reach * (1 - glide(u)))}), radial: u => reach * speed(u), mix: u => smooth(.38, .64, u)});
const pan = (x, y, mixed = [.32, .68]) => ({out: (u, f) => at({x: x * f.w * glide(u), y: y * f.h * glide(u)}), in: (u, f) => at({x: -x * f.w * (1 - glide(u)), y: -y * f.h * (1 - glide(u))}), shift: (u, f) => [x * f.w * speed(u), y * f.h * speed(u)], mix: u => smooth(...mixed, u)});

export const journeys = {
  // One slow push that never stops.
  blend: {...dolly(.13), mix: u => smooth(.14, .86, u), gentle: true},
  // A short step sideways, for a new view of the same thing.
  glide: {...pan(.12, 0, [.16, .84]), gentle: true},
  zoom: dolly(.78), pull: dolly(-.62),
  whip: pan(1.05, 0), sweep: pan(-1.05, 0), rise: pan(0, -.86, [.36, .64]), descend: pan(0, .86, [.36, .64]),
  orbit: {out: (u, f) => at({roll: .30 * glide(u), x: .42 * f.w * glide(u), zoom: 1 + .22 * glide(u)}), in: (u, f) => at({roll: -.30 * (1 - glide(u)), x: -.42 * f.w * (1 - glide(u)), zoom: 1 + .22 * (1 - glide(u))}), shift: (u, f) => [.42 * f.w * speed(u), 0], spin: u => .30 * speed(u), mix: u => smooth(.3, .7, u)},
  // The lens lets go of one subject and finds the next.
  focus: {out: u => at({focus: 1.25 * glide(clamp(u * 1.25)), zoom: 1 + .035 * glide(u)}), in: u => at({focus: 1.25 * (1 - glide(clamp(u * 1.25 - .25))), zoom: 1.035 - .035 * glide(u)}), soft: u => Math.sin(Math.PI * u) ** 1.6, mix: u => smooth(.32, .68, u), gentle: true, breath: u => at({focus: 1.1 * Math.sin(Math.PI * u) ** 2})},
  // Into the subject, where another world opens. The way out runs backwards.
  dive: {out: u => at({zoom: Math.exp(1.5 * smooth(0, .92, u) ** 1.5)}), in: u => at({zoom: .56 + .44 * smooth(.18, 1, u) ** .8}), radial: u => 1.1 * speed(u) * (1 - smooth(.5, .95, u)), opens: 1, hole: u => smooth(.08, .94, u), mix: u => smooth(.02, .3, u)},
  emerge: {out: u => at({zoom: 1 - .52 * smooth(0, .86, u)}), in: u => at({zoom: Math.exp(.85 * (1 - smooth(.08, 1, u)))}), radial: u => -.55 * speed(u) * smooth(.05, .5, u), opens: -1, hole: u => .62 * (1 - smooth(.04, .94, u)), mix: u => smooth(.02, .22, u)},
  // A warm beam crosses the frame and leaves the next picture behind it.
  light: {...dolly(.09), radial: () => 0, mix: u => u, beam: u => u},
  // The light goes down on the last picture while the closing card is already there.
  fade: {out: u => at({zoom: 1 + .07 * glide(u)}), in: u => at({zoom: 1.05 - .05 * glide(u)}), dim: u => 1 - smooth(0, .66, u), mix: u => smooth(.24, .8, u)},
};
// Words never travel with the lens. The old line leaves before the new one arrives.
export const lettering = (via, u) => via === 'fade' ? [1 - smooth(.04, .42, u), smooth(.1, .5, u)] : [1 - smooth(.2, .5, u), smooth(.46, .78, u)];

// Gives a sampled layer the position of the moving lens. Backdrops stay with the frame.
export function aim(layer, lens) {
  if (!lens) return layer;
  if (layer.space === 'matte') {
    const v = layer.view;
    return {...layer, view: {...v, zoom: Math.min(12, v.zoom * lens.zoom), x: v.x + lens.x, y: v.y + lens.y, roll: v.roll + lens.roll, focus: v.focus + 11 * lens.focus, aperture: v.aperture + .9 * lens.focus}};
  }
  return {...layer, lens};
}
// Only a painted world goes on beyond the frame, so only there the camera itself can move.
export const roomy = scene => scene.graph.layers.some(l => l.space === 'matte') && !scene.graph.layers.some(l => l.space === '3d');

// Two painted scenes that show the same thing: what they share is carried from one framing
// to the other in both pictures, so the camera travels and only the surroundings dissolve.
const turning = new Set(['yaw', 'rz', 'roll', 'pitch', 'walk', 'lean']), full = Math.PI * 2;
// A turn takes the short way round. Each picture counts whole turns as its own shot does.
const between = (key, a, b, s, last) => { if (!turning.has(key)) return a + (b - a) * s; const way = ((b - a + Math.PI) % full + full) % full - Math.PI; return last ? b - way * (1 - s) : a + way * s; };
const tint = (a, b, s) => '#' + [1, 3, 5].map(i => Math.round(between('', parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), s)).toString(16).padStart(2, '0')).join('');
// own keeps what cannot be halfway: the painting it is, and its random seed.
const carry = (own, a, b, s) => Object.fromEntries(Object.entries(own).map(([key, value]) => { const [p, q] = [a[key], b[key]]; return [key, typeof p === 'number' && typeof q === 'number' && key !== 'seed' ? between(key, p, q, s, own === b) : /^#[0-9a-f]{6}$/i.test(p ?? '') && /^#[0-9a-f]{6}$/i.test(q ?? '') ? tint(p, q, s) : value]; }));
const subjects = new Set(['bear', 'planet', 'galaxy', 'star', 'hole', 'rock', 'cell', 'probe', 'drop', 'dish', 'helix']);
export function meet(before, after, s) {
  const i = before.findIndex(l => l.space === 'matte'), j = after.findIndex(l => l.space === 'matte');
  if (i < 0 || j < 0) return null;
  const [a, b] = [before[i], after[j]], left = [...a.nodes], right = [...b.nodes], taken = new Set();
  let shared = 0;
  const pairs = left.map(node => {
    // The lead is matched by what it is. Everything else must also be the same painting.
    const lead = subjects.has(node.type) && node.z === 0, k = right.findIndex((other, n) => !taken.has(n) && other.type === node.type && other.kind === node.kind && (lead ? other.z === 0 : other.seed === node.seed));
    if (k < 0) return null;
    taken.add(k); if (lead) shared++;
    return k;
  });
  if (!shared) return null;
  const view = carry(a.view, a.view, b.view, s), grade = carry(a.grade, a.grade, b.grade, s);
  const put = (layers, at, nodes) => layers.map((l, n) => n === at ? {...l, view, grade, nodes} : l);
  return {before: put(before, i, left.map((node, n) => pairs[n] === null ? node : carry(node, node, right[pairs[n]], s))),
    after: put(after, j, right.map((node, k) => { const n = pairs.indexOf(k); return n < 0 ? node : carry(node, left[n], node, s); }))};
}
