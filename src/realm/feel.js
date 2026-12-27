// What a feeling does to a whole body: how it stands, breathes and trembles, and the short
// things it makes people do, such as a hop, a sigh or a sob. Only curves over time live here.
const {sin, cos, PI, max, min, abs, exp} = Math, S = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, bump = (x, a, b) => x <= a || x >= b ? 0 : sin(PI * (x - a) / (b - a)), swell = (x, up, hold, down) => S(0, up, x) * (1 - S(up + hold, up + hold + down, x));
// lean: chest forward. bend: head down. tilt: head to one side. shrug: shoulders up. low: knees soft.
// energy: how much speech moves them. quake: trembling. bob: small bounce. turn: away from the other.
export const bearing = {
  calm: {}, happy: {lean: -.025, bend: -.03, tilt: .05, bob: .008, rate: 1.2, energy: 1.5, shrug: .02}, excited: {lean: .04, bend: -.05, bob: .022, rate: 1.8, energy: 2.2, shrug: .07}, laughing: {lean: -.02, bend: -.07, rate: 1.5, energy: 1.6, shrug: .06},
  sad: {lean: .09, bend: .20, tilt: .05, shrug: -.06, low: .012, rate: .7, energy: .5}, crying: {lean: .14, bend: .20, shrug: .08, low: .02, rate: 1.6, energy: .7, quake: .25}, tired: {lean: .12, bend: .17, tilt: .07, shrug: -.08, low: .02, rate: .6, energy: .4}, sleepy: {lean: .08, bend: .16, tilt: .12, shrug: -.07, rate: .5, energy: .3},
  angry: {lean: .09, bend: .07, shrug: .08, rate: 1.9, energy: 2.4, quake: .18}, stern: {lean: -.02, bend: .03, shrug: .03, energy: .8}, determined: {lean: .06, bend: .02, shrug: .03, rate: 1.2, energy: 1.4}, proud: {lean: -.07, bend: -.10, shrug: .02, energy: 1.1}, smug: {lean: -.05, bend: -.07, tilt: .10, energy: .9},
  scared: {lean: -.07, bend: .05, shrug: .16, low: .035, rate: 2.2, energy: 1.2, quake: .55}, panic: {lean: .04, shrug: .13, low: .02, rate: 2.6, energy: 2.4, quake: .45, bob: .012}, shocked: {lean: -.08, bend: -.05, shrug: .11, energy: 1.4, rate: 1.6}, worried: {lean: .05, bend: .06, tilt: .06, shrug: .06, rate: 1.3},
  love: {lean: .02, tilt: .11, bob: .005, energy: .9, shrug: .03}, shy: {lean: .04, bend: .15, tilt: .09, shrug: .10, turn: .20, energy: .5}, curious: {lean: .11, bend: -.03, tilt: .13, energy: 1.1}, pleading: {lean: .10, bend: -.06, tilt: .06, shrug: .09, low: .03, energy: 1.3}, disgust: {lean: -.09, bend: .02, tilt: -.08, shrug: .05, turn: .14},
};
// A new feeling starts with a reaction.
const onset = {shocked: 'gasp', scared: 'recoil', panic: 'gasp', happy: 'perk', excited: 'hop', laughing: 'laugh', sad: 'sigh', crying: 'sob', angry: 'lunge', tired: 'sigh', disgust: 'recoil', curious: 'perk', proud: 'perk', shy: 'shrink', love: 'melt'};
// Each beat adds to the channels for a while. d is the time since it began, k its strength, l its length.
// A beat that does not read l is stretched to the length asked for, so none is ever cut short.
export const beats = {
  hop: {l: .85, f: (d, k, o) => { o.y -= k * (.055 * bump(d, 0, .22) + .050 * bump(d, .54, .84)); const u = (d - .17) / .36; if (u > 0 && u < 1) o.air += k * .115 * 4 * u * (1 - u); o.shrug += k * .10 * bump(d, .1, .6); o.bend -= k * .06 * bump(d, .1, .6); }},
  bounce: {l: 1.6, f: (d, k, o, l) => { const e = swell(d, .1, l - .35, .25); o.y -= k * e * .030 * (1 - cos(2 * PI * 2.3 * d)) / 1; o.tilt += k * e * .07 * sin(2 * PI * 1.15 * d); o.shrug += k * e * .04 * (1 + sin(2 * PI * 2.3 * d)); }},
  perk: {l: .7, f: (d, k, o) => { const e = swell(d, .10, .10, .5); o.y += k * .012 * e; o.lean -= k * .05 * e; o.bend -= k * .07 * e; o.shrug += k * .06 * e; }},
  gasp: {l: 1.0, f: (d, k, o) => { const e = swell(d, .16, .16, .67); o.lean -= k * .13 * e; o.bend -= k * .05 * e; o.shrug += k * .17 * e; o.y += k * .012 * e; o.z -= k * .045 * e; }},
  recoil: {l: 1.2, f: (d, k, o) => { const e = swell(d, .17, .40, .6); o.lean -= k * .17 * e; o.shrug += k * .15 * e; o.z -= k * .085 * e; o.y -= k * .030 * e; o.twist += k * .10 * e; }},
  lunge: {l: 1.0, f: (d, k, o) => { const w = bump(d, 0, .20), e = S(.14, .26, d) * (1 - S(.50, 1.0, d)); o.lean += k * (.17 * e - .06 * w); o.z += k * .080 * e; o.bend -= k * .05 * e; o.shrug += k * .08 * e; o.y -= k * .020 * e; }},
  stomp: {l: .7, f: (d, k, o) => { o.kick += k * .13 * bump(d, .05, .34); const e = S(.24, .36, d) * exp(-max(0, d - .36) * 9) * (1 - S(.6, .7, d)); o.y -= k * .035 * e; o.lean += k * .07 * e; o.shrug += k * .10 * bump(d, 0, .5); }},
  sigh: {l: 2.0, f: (d, k, o) => { const a = bump(d, 0, .85), b = S(.55, 1.1, d) * (1 - S(1.5, 2.0, d)); o.shrug += k * (.13 * a - .08 * b); o.lean += k * (-.05 * a + .10 * b); o.bend += k * (-.05 * a + .14 * b); o.y -= k * .012 * b; }},
  sob: {l: 2.4, f: (d, k, o, l) => { const e = swell(d, .15, l - .6, .45), p = max(0, sin(2 * PI * (2.1 * d + .25 * sin(3.1 * d)))) ** 2; o.lean += k * e * .055 * p; o.shrug += k * e * .10 * p; o.bend += k * e * .05 * p; o.y -= k * e * .010 * p; }},
  laugh: {l: 1.8, f: (d, k, o, l) => { const e = swell(d, .12, l - .55, .43), p = .5 + .5 * sin(2 * PI * 4.4 * d); o.lean += k * e * (.045 * p - .05 + .10 * sin(2 * PI * .55 * d)); o.shrug += k * e * (.05 + .07 * p); o.bend -= k * e * (.09 - .05 * p); o.y -= k * e * .010 * p; o.tilt += k * e * .06 * sin(2 * PI * .8 * d); }},
  nod: {l: .95, f: (d, k, o) => { const e = swell(d, .05, .5, .4); o.bend += k * e * .15 * (.4 + sin(2 * PI * 2.3 * d - .6)); }}, shake: {l: 1.25, f: (d, k, o) => { const e = swell(d, .08, .6, .55); o.twist += k * e * .30 * sin(2 * PI * 2.0 * d); }},
  tilt: {l: 1.6, f: (d, k, o) => { o.tilt += k * .20 * swell(d, .18, .9, .5); o.lean += k * .04 * swell(d, .2, .8, .5); }}, shrink: {l: 1.4, f: (d, k, o) => { const e = swell(d, .2, .6, .6); o.shrug += k * .12 * e; o.bend += k * .12 * e; o.y -= k * .022 * e; }}, melt: {l: 1.8, f: (d, k, o) => { const e = swell(d, .35, .7, .7); o.tilt += k * .12 * e; o.y -= k * .016 * e; o.side += k * .025 * sin(2 * PI * .6 * d) * e; }},
  bow: {l: 1.7, f: (d, k, o) => { const e = swell(d, .38, .55, .6); o.lean += k * .62 * e; o.bend += k * .20 * e; o.z -= k * .05 * e; }}, slump: {l: 2.6, f: (d, k, o, l) => { const e = swell(d, .3, l - 1.0, .7); o.lean += k * .30 * e; o.bend += k * .38 * e; o.shrug -= k * .10 * e; o.y -= k * .05 * e; }}, shiver: {l: 1.2, f: (d, k, o, l) => { const e = swell(d, .08, l - .5, .42); o.twist += k * e * .026 * sin(2 * PI * 6.8 * d); o.side += k * e * .005 * sin(2 * PI * 5.9 * d); o.shrug += k * e * .10; }},
};
export const beatNames = Object.keys(beats);
// One curve for everything: the slow part follows the mood by springs, the quick part is beats.
export function performer({mood = [], beats: asked = []}, {track, to, seed = 0}) {
  const list = mood.length ? mood : [[-10, 'calm']], key = (t, k) => { let v = 0; for (const [at, m] of list) if (at <= t) v = bearing[m]?.[k] ?? 0; return v; }, used = ['lean', 'bend', 'tilt', 'shrug', 'low', 'quake', 'bob', 'turn'].filter(k => list.some(([, m]) => bearing[m]?.[k])), slow = Object.fromEntries(used.map(k => [k, track(t => key(t, k), {to, freq: k === 'quake' ? 2 : 1.35, damp: .82})])), energy = track(t => list.some(([, m]) => bearing[m]?.energy) ? (key(t, 'energy') || 1) : 1, {to, freq: 2, damp: 1});
  // Breath speeds up and slows down without a jump, so its phase is added up.
  const step = 1 / 30, from = -3, phase = []; let p = seed; for (let t = from; t <= to + 1; t += step) { phase.push(p); p += 1.75 * (key(t, 'rate') || 1) * step; } const breath = t => { const x = min(phase.length - 2, max(0, (t - from) / step)), i = Math.floor(x); return sin(phase[i] + (phase[i + 1] - phase[i]) * (x - i)); };
  const events = [...list.slice(1).filter(([, m], i) => onset[m] && m !== list[i][1]).map(([t, m]) => ({t: t + .02, name: onset[m], k: .85})), ...asked.map(([t, name, l, k = 1]) => ({t, name, l, k}))].map(e => ({...e, l: e.l ?? beats[e.name].l}));
  const at = t => {
    const o = {y: 0, z: 0, side: 0, air: 0, kick: 0, lean: 0, bend: 0, tilt: 0, twist: 0, shrug: 0}; for (const k of ['lean', 'bend', 'tilt', 'shrug']) if (slow[k]) o[k] += slow[k](t); if (slow.tilt) o.tilt *= seed % 2 ? 1 : -1; if (slow.low) o.y -= slow.low(t); if (slow.turn) { o.twist += slow.turn(t) * (seed % 2 ? 1 : -1); } if (slow.bob) { const b = slow.bob(t); o.y -= b * (1 - cos(t * 6.6 + seed)); o.tilt += b * 1.6 * sin(t * 3.3 + seed); }
    // Fear shakes hardest when it comes and then settles. It is slow enough to be seen as trembling and
    // never as a picture that jumps.
    o.quake = 0; if (slow.quake) { const since = max(0, t - (list.findLast(([at]) => at <= t)?.[0] ?? -10)), q = o.quake = slow.quake(t) * (.18 + .82 * exp(-since / .9)) * (.72 + .28 * sin(t * 2.3 + seed)); o.side += q * .0035 * sin(t * 39 + seed); o.twist += q * .010 * sin(t * 43 + 1); o.lean += q * .006 * sin(t * 36 + 2); o.shrug += q * .016 * sin(t * 41); }
    for (const e of events) { const d = t - e.t; if (d <= 0 || d >= e.l) continue; const {f, l} = beats[e.name]; f(f.length > 3 ? d : d * l / e.l, e.k, o, e.l); }
    o.breath = breath(t); o.energy = energy(t); return o;
  };
  return {at, still: !used.length && !events.length};
}
// Faces: mixes of a few shapes on both sides. blush, wet and dark are painted, not moved.
export const faces = {
  calm: {}, happy: {smile: .62, squint: .34, up: .22, grin: .04, blush: .25}, excited: {smile: .66, grin: .26, up: .55, wide: .35, open: .30, blush: .45}, laughing: {smile: .76, grin: .42, squint: 1.0, up: .35, open: .46, blush: .5},
  sad: {worry: 1.0, sad: .60, frown: .25, shut: .16, down: .08}, crying: {worry: 1.0, frown: .85, squint: .65, open: .30, sad: .4, wrinkle: .2, blush: .55, wet: 1}, tired: {worry: .35, shut: .42, sad: .22}, sleepy: {shut: .62, sad: .08, up: .18},
  angry: {down: 1.0, wrinkle: .55, squint: .30, press: .25, frown: .30, outer: .35}, stern: {down: .55, press: .30}, determined: {down: .55, press: .30, outer: .20}, proud: {smile: .5, up: .25, shut: .18}, smug: {smile: .55, shut: .28, outer: .55, down: .15},
  scared: {worry: 1.0, up: .5, wide: .85, frown: .50, open: .14}, panic: {worry: .9, up: .7, wide: 1.0, frown: .45, open: .30}, shocked: {up: 1.0, wide: 1.05, open: .34}, worried: {worry: .95, press: .22, frown: .12},
  love: {smile: .65, worry: .22, squint: .22, blush: .9}, shy: {smile: .32, worry: .45, shut: .20, press: .12, blush: 1}, curious: {up: .5, wide: .38, outer: .3}, pleading: {worry: 1.0, wide: .5, sad: .22, blush: .3, wet: .35}, disgust: {wrinkle: .9, squint: .4, down: .35, frown: .4},
};
export const shapes = {up: 'eyebrows-?-up', outer: 'eyebrows-?-extern-up', worry: 'eyebrows-?-inner-up', down: 'eyebrows-?-down', wide: 'eye-?-opened-up', shut: 'eye-?-closure', squint: 'eye-?-slit', wrinkle: 'nose-?-elevation', smile: 'mouth-corner-puller', grin: 'mouth-upward-retraction', frown: 'mouth-depression-retraction', open: 'mouth-open', press: 'mouth-compression', sad: 'mouth-depression'};
