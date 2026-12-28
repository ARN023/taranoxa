// The small things that keep a face alive when nobody asks for them: blinks that come unevenly,
// eyes that dart a little while they rest on something, and lips that glide from sound to sound.
// Everything is worked out from the time and a seed, so any picture can be drawn on its own, and
// whatever a scene asks for by name always goes first.
const {sin, max, min, abs, exp, floor} = Math, S = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// A number from 0 to 1 that looks like chance and is always the same.
const luck = (n, seed) => { const x = sin(n * 127.1 + seed * 311.7 + 74.7) * 43758.5453; return x - floor(x); };
// How long someone waits between blinks, and how slowly the lids move, in each mood.
const pace = {scared: 1.5, panic: 1.6, shocked: 2.2, angry: 1.4, curious: 1.2, crying: .55, sad: .8, tired: .6, sleepy: .55, shy: .65, worried: .7, pleading: 1.3, laughing: .8}, heavy = {tired: 1.7, sleepy: 2.2, sad: 1.35, crying: 1.2, love: 1.2, shocked: .8, panic: .75};
const at = (mood, t) => { let m = 'calm'; for (const [from, name] of mood ?? []) if (from <= t) m = name; return m; };
export function blinks({seed = 0, seconds, look = [], mood}) {
  // People blink when they turn their eyes a long way. Those come first.
  const out = []; look.forEach(([t, yaw, pitch = 0], i) => { if (!i || t < 0) return; const [, y0, p0 = 0] = look[i - 1]; if (abs(yaw - y0) + abs(pitch - p0) > .30 && luck(i, seed + 5) < .8) out.push(t + .03); });
  let t = .5 + 2.2 * luck(0, seed); for (let n = 1; t < seconds + 1; n++) { if (out.every(b => abs(b - t) > .8)) { out.push(t); if (luck(n, seed + 1) < .18) out.push(t + .27); } t += (1.5 + 3.6 * luck(n, seed + 2) ** 1.4) * (pace[at(mood, t)] ?? 1); }
  return out.sort((a, b) => a - b);
}
// The lid falls fast, rests for a moment and rises slowly. 1 is shut.
export function lid(list, t, mood) { let v = 0; for (const b of list) { const d = t - b; if (d < -.09 || d > .6) continue; const k = heavy[at(mood, b)] ?? 1; v = max(v, d < 0 ? S(-.075, -.005, d) : 1 - S(.025 * k, .185 * k, d) ** .85); } return v; }
// Eyes rest on a point and jump to another one close by. A jump takes a twentieth of a second.
export function glance(t, seed = 0, look = [], talking = 0) {
  const spot = n => { const k = luck(n, seed + 9), far = .55 + .45 * talking; return [(.026 + .034 * k) * (luck(n, seed + 11) < .5 ? -1 : 1) * far * (luck(n, seed + 12) < .3 ? 0 : 1), (luck(n, seed + 13) - .55) * .040 * far]; };
  const step = 1.15, x = (t + seed * .37) / step, n = floor(x), start = n * step - seed * .37 + .75 * luck(n, seed + 7) * step, before = t < start, a = spot(before ? n - 2 : n - 1), b = spot(before ? n - 1 : n), k = before ? 1 : S(0, .05, t - start), y = a[0] + (b[0] - a[0]) * k, p = a[1] + (b[1] - a[1]) * k;
  // A look that the scene asks for is not disturbed while it happens.
  const last = look.findLast(q => q[0] <= t && q[0] > 0)?.[0] ?? -9, calm = S(.15, .7, t - last); return [y * calm, p * calm];
}
// Lips. Every sound has a shape and a strength, and the strongest sounds near a moment decide the
// mouth together. That is why a vowel already shows in the consonant before it, as in real speech.
const sounds = {
  a: {k: 1.25, 'mouth-open': .46, 'mouth-depression': .05}, e: {k: 1.1, 'mouth-open': .28, 'mouth-retraction': .34}, i: {k: 1.1, 'mouth-open': .17, 'mouth-retraction': .55}, o: {k: 1.2, 'mouth-open': .36, 'mouth-pursing': .46}, u: {k: 1.15, 'mouth-open': .18, 'mouth-pursing': .66, 'mouth-protusion': .35},
  m: {k: 2.6, 'mouth-compression': .30}, f: {k: 1.5, 'mouth-open': .06, 'mouth-compression': .16}, s: {k: .55, 'mouth-open': .10, 'mouth-retraction': .30}, l: {k: .40, 'mouth-open': .17, 'mouth-retraction': .10}, w: {k: .9, 'mouth-open': .12, 'mouth-pursing': .50}, k: {k: .28, 'mouth-open': .20},
};
const heard = c => 'aeiou'.includes(c) ? c : 'mbp'.includes(c) ? 'm' : 'fv'.includes(c) ? 'f' : 'szcjxy'.includes(c) ? 's' : 'tdnlr'.includes(c) ? 'l' : 'wq'.includes(c) ? 'w' : 'k', names = ['mouth-open', 'mouth-depression', 'mouth-retraction', 'mouth-pursing', 'mouth-protusion', 'mouth-compression'];
export function speech(words) {
  const keys = []; words.forEach(([, from, to, text], n) => { const chars = [...text.toLowerCase()].filter(c => /[a-z]/.test(c)), size = chars.map(c => 'aeiou'.includes(c) ? 1.6 : .75), sum = size.reduce((x, y) => x + y, 0) || 1, loud = .88 + .26 * luck(n, 3); let t = from; chars.forEach((c, i) => { const long = size[i] / sum * (to - from), kind = heard(c); keys.push({t: t + long / 2, long, kind, loud: 'aeiou'.includes(c) ? loud * (i > chars.length - 3 ? 1.06 : 1) : 1}); t += long; }); });
  return t => {
    const out = Object.fromEntries(names.map(n => [n, 0])); let sum = 0, on = 0; for (const {t: mid, long, kind, loud} of keys) { const d = abs(t - mid); if (d > long / 2 + .22) continue; const s = sounds[kind], reach = long * .45 + (kind === 'm' ? .012 : .030), w = s.k * exp(-((d / reach) ** 2) * .9); sum += w; on = max(on, 1 - S(long / 2, long / 2 + .13, d)); for (const n of names) if (s[n]) out[n] += w * s[n] * loud; }
    if (sum < 1e-4 || on <= 0) return {}; const lift = on * min(1, sum / .25); for (const n of names) { out[n] = out[n] / sum * lift; if (out[n] < .001) delete out[n]; } return out;
  };
}
