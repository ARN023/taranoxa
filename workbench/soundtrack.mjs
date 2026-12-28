// Sound for a story, made from the same clips the picture is cut from: the air of each
// place, a score that follows the feeling, effects on the action and on the cuts, and
// an optional wordless voice. Everything is synthesised here, so no recording is used
// and the same story always sounds the same. Runs in Node and in the browser.
import {standIn} from './spots.mjs';
import {paceOf, syllable} from './acting.mjs';

const tau = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const hash = text => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function dice(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// Places ---------------------------------------------------------------------------
// Each bed names its layers and how loud they are.
const beds = {
  park: {wind: .5, birds: .8}, village: {wind: .5, birds: 1}, forest: {wind: .8, birds: .9}, mountain: {wind: 1.2, birds: .3}, plain: {wind: .7}, beach: {sea: 1.2, wind: .4}, villa: {sea: .5, wind: .2}, city: {city: 1, wind: .2}, town: {city: .25, wind: .3, birds: .7}, shop: {crowd: 1, city: .3},
  castle: {wind: .7, fire: .7}, egypt: {wind: 1.1}, ruins: {wind: 1.2, fire: .8}, space: {drone: 1}, orbit: {drone: .9}, water: {sea: .22, drone: .5, simmer: .3}, moss: {wind: .3, simmer: .3, birds: .3}, lab: {room: 1, simmer: .5, keys: .12}, house: {room: 1, clock: .7}, kitchen: {room: 1, simmer: .8}, school: {room: 1, clock: .5, crowd: .22}, office: {room: 1, keys: .7},
};
const indoor = new Set(['house', 'kitchen', 'school', 'office', 'lab']);

// Feeling to harmony. Degrees are steps of the scale. A story keeps one home note.
const score = {
  calm: {mode: 'major', chords: [0, 5, 3, 4], bpm: 70, feel: 'arp'}, happy: {mode: 'major', chords: [0, 3, 4, 0], bpm: 108, feel: 'pluck'}, sad: {mode: 'minor', chords: [0, 5, 2, 6], bpm: 56, feel: 'sparse'}, angry: {mode: 'minor', chords: [0, 0, 5, 4], bpm: 112, feel: 'pulse'},
  scared: {mode: 'minor', chords: [0, 0], bpm: 60, feel: 'dread'}, shocked: {mode: 'minor', chords: [0, 0], bpm: 60, feel: 'dread'}, love: {mode: 'major', chords: [3, 4, 2, 5], bpm: 66, feel: 'arp'}, worried: {mode: 'minor', chords: [0, 3], bpm: 68, feel: 'sparse'},
  determined: {mode: 'minor', chords: [0, 5, 2, 6], bpm: 104, feel: 'pulse'}, tired: {mode: 'minor', chords: [0, 3], bpm: 52, feel: 'sparse'}, curious: {mode: 'major', chords: [0, 1], bpm: 86, feel: 'pluck'}, proud: {mode: 'major', chords: [0, 4, 5, 3], bpm: 82, feel: 'swell'},
};
const scales = {major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10]};

// Which part of a narration each clip carries. Clips that follow each other in the
// recording are joined, so an untouched film plays it whole, without a single edit.
export function spoken(clips) {
  const list = [];
  for (const c of clips) {
    if (!Number.isInteger(c.made?.speech)) continue;
    const from = c.made.speech + (c.inset ?? 0) - (c.made.inset ?? 0), last = list.at(-1);
    if (last && last.at + last.length === c.start && last.from + last.length === from) last.length += c.length;
    else list.push({at: c.start, from, length: c.length});
  }
  return list;
}
// Lays the voice over the bed and lowers the bed under it, a little ahead of each word.
function narrate({left, right, hz}, clips, {samples, rate}, solo) {
  const voice = new Float32Array(left.length), ratio = rate / hz, edge = Math.round(hz * .006);
  for (const {at, from, length} of spoken(clips)) {
    const start = Math.round(at / 30 * hz), source = from / 30 * rate, n = Math.round(length / 30 * hz);
    for (let i = 0; i < n && start + i < voice.length; i++) {
      const x = source + i * ratio, k = Math.floor(x);
      if (k < 0 || k + 1 >= samples.length) continue;
      let v;
      if (ratio === 1) v = samples[k];
      // Averaging first keeps a lower preview rate free of false tones.
      else if (ratio > 1) { let sum = 0, count = 0; for (let j = k; j < k + ratio && j < samples.length; j++) { sum += samples[j]; count++; } v = sum / count; }
      else v = samples[k] + (samples[k + 1] - samples[k]) * (x - k);
      voice[start + i] = v * Math.min(1, (i + 1) / edge, (n - i) / edge);
    }
  }
  const step = Math.round(hz / 100), count = Math.ceil(voice.length / step), level = new Float32Array(count);
  let loud = 0, heard = 0;
  for (let i = 0; i < count; i++) { let sum = 0; for (let k = i * step; k < Math.min(voice.length, (i + 1) * step); k++) sum += voice[k] ** 2; level[i] = Math.sqrt(sum / step); }
  const top = Math.max(1e-4, ...level), gate = top * .06;
  for (const v of level) if (v > gate) { loud += v * v; heard++; }
  // Bring the voice to one level. Its pitch, pace and pauses are never touched.
  const gain = heard ? Math.min(5, .135 / Math.sqrt(loud / heard)) : 0, duck = new Float32Array(count);
  let hold = 0;
  for (let i = 0; i < count; i++) { let near = 0; for (let k = i; k < Math.min(count, i + 14); k++) if (level[k] > gate) { near = 1; break; } hold = near > hold ? Math.min(1, hold + .1) : Math.max(0, hold - .018); duck[i] = hold; }
  for (let i = 0; i < left.length; i++) {
    const p = i / step, k = Math.min(count - 1, Math.floor(p)), d = duck[k] + ((duck[Math.min(count - 1, k + 1)] ?? 0) - duck[k]) * (p - k), under = solo ? 0 : .74 - .47 * smooth(d), v = voice[i] * gain;
    const limit = x => Math.abs(x) < .8 ? x : Math.sign(x) * (.8 + .16 * Math.tanh((Math.abs(x) - .8) / .16));
    left[i] = limit(left[i] * under + v); right[i] = limit(right[i] * under + v);
  }
}

export async function soundtrack(clips, {hz = 48000, music = true, ambience = true, voices = false, speech = null, pause} = {}) {
  if (speech) voices = false;
  const frames = clips.reduce((n, c) => Math.max(n, c.start + c.length), 0), seconds = frames / 30, size = Math.max(1, Math.round(seconds * hz));
  const left = new Float32Array(size), right = new Float32Array(size), send = new Float32Array(size), rest = pause ?? (() => {});
  // One place where every sound is written. at and length are seconds.
  // bus balances whole layers against each other: air under music, music under speech.
  let bus = 1;
  const play = (at, length, gain, pan, wet, make) => {
    gain *= bus;
    const from = Math.round(at * hz), n = Math.round(length * hz), l = gain * Math.sqrt((1 - pan) / 2) * 1.414, r = gain * Math.sqrt((1 + pan) / 2) * 1.414;
    for (let i = Math.max(0, -from); i < n && from + i < size; i++) { const v = make(i / hz, i); left[from + i] += v * l; right[from + i] += v * r; if (wet) send[from + i] += v * gain * wet; }
  };
  const edges = (t, length, a, b) => smooth(t / a) * smooth((length - t) / b);
  const hiss = seed => { const next = dice(seed); return () => next() * 2 - 1; };
  const lowpass = cut => { const k = 1 - Math.exp(-tau * cut / hz); let y = 0; return x => y += k * (x - y); };
  const highpass = cut => { const low = lowpass(cut); return x => x - low(x); };
  // Band-pass with a movable centre. It passes nothing at zero hertz, so nothing rumbles.
  const band = () => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (x, centre, q) => { const w = tau * Math.min(centre, hz * .42) / hz, a = Math.sin(w) / (2 * q), y = (a * (x - x2) + 2 * Math.cos(w) * y1 - (1 - a) * y2) / (1 + a); x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };

  const made = c => c.made ?? {}, moodOf = c => made(c).actors?.[0]?.mood ?? 'calm', placeOf = c => made(c).spot ? standIn(made(c).spot, 'flat') : made(c).place ?? 'plain';
  const second = f => f / 30;

  // Air -------------------------------------------------------------------------------
  if (ambience) {
    bus = 1.75;
    const runs = [];
    for (const c of clips) { const key = [placeOf(c), made(c).time, made(c).weather].join(), last = runs.at(-1); if (last?.key === key) last.to = c.start + c.length; else runs.push({key, place: placeOf(c), time: made(c).time, weather: made(c).weather, from: c.start, to: c.start + c.length}); }
    for (const [n, run] of runs.entries()) {
      // A place is heard a moment before it is seen, and lingers a little after.
      const at = Math.max(0, second(run.from) - (n ? .42 : 0)), length = second(run.to) - at + (n < runs.length - 1 ? .5 : 0), fadeIn = n ? .7 : .9, fadeOut = .8, seed = hash(run.key + n), next = dice(seed), level = {...beds[run.place] ?? {}}, night = run.time === 'malam', inside = indoor.has(run.place);
      const shape = t => edges(t, length, fadeIn, fadeOut);
      if (night) { level.birds = 0; if (!inside && !['space', 'city', 'beach'].includes(run.place)) level.crickets = .8; if (run.place === 'city') level.crickets = .15; }
      if (run.weather === 'rain') { level.rain = inside ? .45 : 1; level.birds = 0; level.crickets = 0; }
      if (run.weather === 'snow') { level.birds = 0; level.wind = (level.wind ?? 0) + .5; }
      const bed = (gain, pan, make) => play(at, length, gain, pan, .06, t => make(t) * shape(t));
      if (level.wind) for (const side of [-1, 1]) { const x = hiss(seed + side + 2), a = lowpass(420), b = lowpass(700), h = highpass(70); bed(.24 * level.wind, side * .7, t => h(b(a(x()))) * (.62 + .3 * Math.sin(t * .7 + side) + .16 * Math.sin(t * 1.9 + side * 2))); }
      if (level.sea) for (const side of [-1, 1]) { const x = hiss(seed + side + 9), a = lowpass(900), h = highpass(120); bed(.34 * level.sea, side * .8, t => h(a(x())) * (.28 + .72 * Math.max(0, Math.sin(t * .92 + side * .5)) ** 2)); }
      if (level.rain) for (const side of [-1, 1]) { const x = hiss(seed + side + 5), h = highpass(inside ? 300 : 1100), a = lowpass(inside ? 1500 : 7000); bed(.12 * level.rain, side * .8, () => a(h(x()))); }
      if (level.rain) for (let t = .1; t < length - .2; t += .05 + next() * .16) { const f = 1500 + next() * 2600, g = .012 + next() * .03; play(at + t, .03, g * level.rain, next() * 1.6 - .8, .2, s => Math.sin(tau * f * s * (1 - s * 6)) * Math.exp(-s * 160)); }
      if (level.city) { const x = hiss(seed + 3), a = lowpass(150), b = lowpass(150); bed(.62 * level.city, 0, () => b(a(x())));
        for (let t = .4 + next(); t < length; t += 2.2 + next() * 3) { const y = hiss(seed + t * 99), c = band(), way = next() > .5 ? 1 : -1, l = 2.4; play(at + t, Math.min(l, Math.max(.1, length - t)), .3 * level.city, 0, .1, s => { const p = s / l; return c(y(), 520 - 190 * p, 1.1) * Math.sin(Math.PI * p) ** 2 * (1 + way * 0); }); } }
      if (level.crowd) for (let v = 0; v < 6; v++) { const x = hiss(seed + v * 31), c = band(), f = 330 + v * 130; bed(.16 * level.crowd, (v % 3 - 1) * .7, t => c(x(), f * (1 + .25 * Math.sin(t * (2.1 + v * .37) + v)), 3.2) * Math.max(0, Math.sin(t * (4.6 + v * .53) + v * 2)) * (.6 + .4 * Math.sin(t * .8 + v))); }
      if (level.room) { const x = hiss(seed + 4), a = lowpass(240), b = lowpass(240); bed(.13 * level.room, 0, () => b(a(x()))); bed(.0035 * level.room, 0, t => Math.sin(tau * 100 * t) + .4 * Math.sin(tau * 150 * t)); }
      if (level.clock) for (let t = .5, k = 0; t < length - .1; t += 1, k++) play(at + t, .05, .034 * level.clock * shape(t), .35, .3, s => Math.sin(tau * (k % 2 ? 1750 : 2150) * s) * Math.exp(-s * 150));
      if (level.keys) for (let t = .3; t < length - .1; t += .09 + next() * (next() > .85 ? 1.1 : .16)) { const y = hiss(seed + t * 777), h = highpass(1800); play(at + t, .025, .035 * level.keys * shape(t), next() * .8 - .1, .1, s => h(y()) * Math.exp(-s * 190)); }
      if (level.simmer) { const x = hiss(seed + 6), h = highpass(2600); bed(.022 * level.simmer, .4, t => h(x()) * (.7 + .3 * Math.sin(t * 7))); }
      if (level.fire) { const x = hiss(seed + 7), a = lowpass(500); bed(.09 * level.fire, -.2, t => a(x()) * (.7 + .3 * Math.sin(t * 5.1))); for (let t = .1; t < length; t += .04 + next() * .3) { const y = hiss(seed + t * 555), h = highpass(1200), g = next() ** 3; play(at + t, .02, .14 * g * level.fire, next() - .5, .15, s => h(y()) * Math.exp(-s * 260)); } }
      if (level.birds) for (let t = .3 + next(); t < length - .5; t += .7 + next() * 2.1) { const f = 2500 + next() * 1900, notes = 2 + Math.floor(next() * 4), pan = next() * 1.6 - .8, bend = next() * 900 - 300, g = (.016 + next() * .02) * level.birds; for (let k = 0; k < notes; k++) play(at + t + k * .1, .085, g * shape(t), pan, .5, s => Math.sin(tau * (f * s + bend * Math.sin(s * 37) * .02)) * Math.sin(Math.PI * clamp(s / .085)) ** 1.5); }
      if (level.crickets) for (const [f, rate, pan] of [[4250, 15.7, -.6], [4720, 13.1, .7]]) bed(.0085 * level.crickets, pan, t => Math.sin(tau * f * t) * Math.max(0, Math.sin(tau * rate * t)) * (Math.sin(t * 1.9 + pan * 3) > -.2 ? 1 : .1));
      if (level.drone) for (const [f, pan] of [[49, -.4], [73.6, .4], [98.3, 0]]) bed(.075 * level.drone, pan, t => Math.sin(tau * f * t + Math.sin(t * .4)) * (.7 + .3 * Math.sin(t * .31 + f)));
      await rest();
    }
  }

  // Score -------------------------------------------------------------------------------
  const lead = clips.find(c => made(c).actors?.length), identity = hash(made(lead ?? {}).actors?.[0]?.name ?? 'taranoxa'), home = 48 + [0, 2, 3, 5, 7][identity % 5];
  const pitch = (mode, degree, octave = 0) => { const s = scales[mode], k = ((degree % 7) + 7) % 7; return 440 * 2 ** ((home + s[k] + 12 * (Math.floor(degree / 7) + octave) - 69) / 12); };
  const piano = (at, f, length, gain, pan = 0) => play(at, length, gain, pan, .5, t => (Math.sin(tau * f * t) + .42 * Math.sin(tau * f * 2.001 * t) * Math.exp(-t * 2.2) + .16 * Math.sin(tau * f * 3.004 * t) * Math.exp(-t * 4)) * Math.exp(-t * (1.1 + f / 900)) * smooth(t / .012) * smooth((length - t) / .2));
  const pluck = (at, f, gain, pan = 0) => play(at, .5, gain, pan, .35, t => (Math.sin(tau * f * t) + .5 * Math.sin(tau * f * 2 * t) * Math.exp(-t * 9)) * Math.exp(-t * 7.5) * smooth(t / .004));
  const pad = (at, f, length, gain, pan = 0, bright = .2) => play(at, length, gain, pan, .45, t => (Math.sin(tau * f * 1.0025 * t) + Math.sin(tau * f * .9975 * t + 1) + bright * Math.sin(tau * f * 2.002 * t) + bright * .5 * Math.sin(tau * f * 3 * t + 2)) * (.86 + .14 * Math.sin(t * 2.1 + f)) * edges(t, length, Math.min(.7, length * .35), Math.min(.9, length * .4)));
  const thump = (at, gain, deep = 52) => play(at, .42, gain, 0, .12, t => Math.sin(tau * (deep * t + 26 * (1 - Math.exp(-t * 26)) / 13)) * Math.exp(-t * 9) * smooth(t / .003));
  const motif = [[0, 2, 4, 3, 2], [4, 2, 0, 1, 2], [0, 4, 5, 4, 2], [2, 3, 4, 2, 0]][identity % 4];
  if (music) {
    bus = voices ? .5 : .6;
    const runs = [];
    for (const c of clips) { const mood = moodOf(c), last = runs.at(-1); if (last && last.mood === mood && last.outro === !!made(c).outro) { last.to = c.start + c.length; last.heat = Math.max(last.heat, made(c).heat ?? .3); last.hush &&= !!made(c).silent; } else runs.push({mood, from: c.start, to: c.start + c.length, heat: made(c).heat ?? .3, phase: made(c).phase, outro: !!made(c).outro, hush: !!made(c).silent}); }
    for (const [n, run] of runs.entries()) {
      const at = second(run.from), end = second(run.to), {mode, chords, bpm, feel} = score[run.mood] ?? score.calm, beat = 60 / (bpm * (.94 + run.heat * .14)), bar = beat * 2, force = .55 + run.heat * .6, tail = Math.min(1.2, seconds - end);
      if (run.outro) {
        // Come home, slowly.
        const last = ['sad', 'worried', 'tired', 'scared', 'angry'].includes(run.mood) ? 'minor' : 'major', length = Math.max(1, seconds - at);
        for (const d of [0, 2, 4]) pad(at, pitch(last, d), length, .05, (d - 2) * .3); pad(at, pitch(last, 0, -1), length, .07);
        motif.slice(0, 4).concat(0).forEach((d, i) => { const when = at + .1 + i * .36; if (when < seconds - .3) piano(when, pitch(last, d, 1), Math.min(2.4, seconds - when), .12 - i * .008, .15); });
        continue;
      }
      if (['shocked'].includes(run.mood)) {
        // A hit, then almost nothing. Silence does the work.
        thump(at, .75, 42); play(at, 1.5, .2, 0, .8, t => (Math.sin(tau * pitch('minor', 0, -1) * t) + Math.sin(tau * pitch('minor', 0, -1) * 1.06 * t)) * Math.exp(-t * 2.4) * smooth(t / .004));
        pad(at + .4, pitch('minor', 0, -1), Math.max(.6, end - at), .045, 0, .1);
        continue;
      }
      for (let t = at, k = 0; t < end - .15; t += bar, k++) {
        const chord = chords[k % chords.length], length = Math.min(bar + .5, end - t + tail * .6), tones = [0, 2, 4].map(d => chord + d), quiet = run.hush ? .5 : 1;
        if (feel === 'dread') { for (const [d, detune] of [[0, 1], [0, 1.0595], [4, 1]]) pad(t, pitch(mode, d, -1) * detune, length, .045 * force, detune > 1 ? .5 : -.4, .35); if (run.heat > .6) for (const b of [0, .28]) thump(t + b, .42 * force * (b ? .7 : 1), 46); continue; }
        const soft = {arp: .03, pluck: .02, sparse: .038, pulse: .034, swell: .046}[feel] * force * quiet;
        tones.forEach((d, i) => pad(t, pitch(mode, d), length, soft, (i - 1) * .5, feel === 'swell' || run.heat > .75 ? .45 : .18));
        play(t, length, .11 * force * quiet, 0, .1, s => { const f = pitch(mode, chord, -1); return (Math.sin(tau * f * s) + .25 * Math.sin(tau * f * 2 * s)) * edges(s, length, .05, .35); });
        const sing = [1, 0, 2, 1];
        if (feel === 'arp') [0, 1, 2, 3].forEach(i => { const when = t + i * beat / 2; if (when < end - .1) piano(when, pitch(mode, tones[[0, 1, 2, 1][i]], 1), 1.5, .075 * quiet, (i % 2 - .5) * .5); });
        if (feel === 'pluck') [0, 1, 2, 3].forEach(i => { const when = t + i * beat / 2; if (when < end - .1) pluck(when, pitch(mode, tones[[0, 2, 1, 2][i]], 1), .1 * quiet, (i % 2 - .5) * .7); });
        if (feel === 'sparse') [0, 1].forEach(i => { const when = t + i * beat * 1.1; if (when < end - .2) piano(when, pitch(mode, tones[sing[(k * 2 + i) % 4]], 1), 2.4, .1 * quiet, i ? .3 : -.2); });
        if (feel === 'pulse') { [0, 1].forEach(i => thump(t + i * beat, .34 * force)); [0, 1, 2, 3].forEach(i => pluck(t + i * beat / 2, pitch(mode, chord, i % 2 ? 0 : -1), .1 * force, (i % 2 - .5) * .4)); }
        if (feel === 'swell') piano(t, pitch(mode, tones[2], 1), 2, .1, .1);
      }
      // The lead has a tune. It opens the film and returns, higher, at the peak.
      if (n === 0 || run.phase === 'peak') motif.forEach((d, i) => { const when = at + .35 + i * beat * .75; if (when < end - .2) piano(when, pitch(mode, d, run.phase === 'peak' ? 2 : 1), 1.8, run.phase === 'peak' ? .1 : .085, .2); });
      if (run.phase === 'peak' && run.heat > .65 && at > 1.3) { const x = hiss(identity + n), c = band(); play(at - 1.2, 1.2, .3, 0, .4, t => c(x(), 300 + 3600 * (t / 1.2) ** 2, 2.4) * (t / 1.2) ** 2.4); thump(at, .5, 44); }
      await rest();
    }
  }

  // Action and cuts ------------------------------------------------------------------------
  if (ambience) {
    bus = 1.15;
    const whoosh = (at, length, gain, low, high, pan = 0) => { const x = hiss(hash(at.toFixed(3))), c = band(); play(at, length, gain, pan, .25, t => { const p = t / length; return c(x(), low + (high - low) * Math.sin(Math.PI * p), 1.5) * Math.sin(Math.PI * p) ** 2; }); };
    const knock = (at, gain, f = 210, decay = 38) => { const x = hiss(hash('k' + at.toFixed(3))), a = lowpass(1800); play(at, .16, gain, .1, .35, t => (Math.sin(tau * f * t) + .5 * a(x())) * Math.exp(-t * decay)); };
    const step = (at, gain, place, pan) => { const x = hiss(hash('s' + at.toFixed(3))), hard = indoor.has(place) || ['city', 'castle', 'shop'].includes(place), a = lowpass(hard ? 2400 : 1000), h = highpass(hard ? 160 : 260); play(at, hard ? .07 : .12, gain * (hard ? .75 : .95), pan, hard ? .22 : .08, t => (h(a(x())) + (hard ? .35 * Math.sin(tau * 150 * t) : 0)) * Math.exp(-t * (hard ? 60 : 30)) * smooth(t / .004)); };
    const chime = (at, gain, f) => play(at, 1.3, gain, .3, .7, t => (Math.sin(tau * f * t) + .4 * Math.sin(tau * f * 2.76 * t) * Math.exp(-t * 5)) * Math.exp(-t * 3.4));
    for (const [n, c] of clips.entries()) {
      const m = made(c), at = second(c.start), length = second(c.length), text = (c.text ?? '').toLowerCase(), actor = m.actors?.[0], place = placeOf(c), pace = paceOf(moodOf(c)), near = {close: .7, eyes: .4, wide: .5, high: .6, insert: .3}[m.shot] ?? 1;
      if (m.event?.part === 'start') { whoosh(at + .1, Math.min(1.8, length), .4, 140, 1300); for (let i = 0; i < 6; i++) chime(at + .25 + i * .17, .012, 520 * 1.19 ** i); }
      if (m.event?.part === 'end') for (let i = 0; i < 11; i++) { const h = hash('land' + n + i); knock(at + .42 + h * .75 + (i % 3) * .05, .34 - i * .016, 80 + h * 260, 20 + h * 26); if (i < 2) thump(at + .46 + i * .3, .6 - i * .25, 46); }
      // Hard breathing, as in training videos.
      const said = text.split(/\s+/).filter(Boolean), talk = Math.min(length * .8, said.length / 3.4);
      said.forEach((word, i) => { if (/^h[ua]s+[!.,]*$/.test(word)) whoosh(at + .04 + i / said.length * talk, .24, .5, 420, 1250); });
      if (c.dissolve && n) {
        const half = c.dissolve / 30, join = at - half;
        const side = {whip: .5, sweep: -.5}[c.via] ?? 0;
        if (['whip', 'sweep', 'pass', 'slide'].includes(c.via)) whoosh(join - .06, half * 2 + .2, .46, 220, c.via === 'pass' ? 800 : 1500, side);
        if (['rise', 'descend', 'orbit'].includes(c.via)) whoosh(join - .06, half * 2 + .24, .34, 180, 1100);
        if (['zoom', 'pull'].includes(c.via)) whoosh(join - .1, half * 2 + .24, .42, 140, 1500);
        if (['dive', 'emerge'].includes(c.via)) { whoosh(join - .12, half * 2 + .4, .44, 110, 980); thump(at, .22, 42); }
        if (c.via === 'fade') { thump(at - .1, .3, 36); for (const [i, f] of [880, 1318, 1760].entries()) chime(at - .2 + i * .16, .016, f); }
        // Still joins have a quiet voice of their own.
        if (c.via === 'ripple') for (const [i, f] of [620, 830, 1100].entries()) play(join + .06 + i * .13, .22, .09, (i - 1) * .3, .6, t => Math.sin(tau * (f + 900 * t) * t) * Math.exp(-t * 17));
        if (c.via === 'halo') { whoosh(join, half * 2 + .2, .16, 240, 900); chime(join + half * .8, .010, 1760); }
        if (c.via === 'mist') whoosh(join - .1, half * 2 + .4, .22, 160, 620);
        if (c.via === 'dust' || c.via === 'star') for (let i = 0; i < 9; i++) chime(join + i * half * .17, .007, 1500 + hash(c.via + i + n) % 2400);
        if (c.via === 'paper') { const x = hiss(hash('paper' + n)), h = highpass(1500); play(join + half * .3, half * 1.5, .30, .15, .12, t => h(x()) * (.35 + .65 * Math.abs(Math.sin(t * 61) * Math.sin(t * 23))) * Math.sin(Math.PI * Math.min(1, t / (half * 1.5)))); }
        if (c.via === 'burn') { whoosh(join, half * 2 + .2, .34, 120, 700); const x = hiss(hash('burn' + n)), h = highpass(2200); play(join, half * 2, .22, 0, .15, t => (x() > .92 ? 1 : 0) * h(x()) * Math.sin(Math.PI * Math.min(1, t / (half * 2)))); }
        if (c.via === 'strips') for (let i = 0; i < 6; i++) knock(join + .05 + i * half * .22, .05, 520 + i * 40, 70);
        if (c.via === 'blocks') for (let i = 0; i < 8; i++) knock(join + .04 + i * half * .19, .09, 170 + hash('b' + i + n) % 160, 46);
        if (c.via === 'light') for (const [i, f] of [1318, 1760, 2093, 2637].entries()) chime(join + i * .08, .022, f);
        if (['black', 'iris'].includes(c.via)) thump(join, .3, 40);
        if (c.via === 'flash') { thump(at, .6, 48); whoosh(at, .5, .4, 900, 5200); }
        if (c.via === 'glitch') for (let k = 0; k < 7; k++) play(join + k * .035, .025, .05, k % 2 ? .6 : -.6, .1, t => Math.sign(Math.sin(tau * (300 + hash(k + '' + n) % 2400) * t)) * .6);
        if (c.via === 'ink') whoosh(join, half * 2 + .2, .28, 140, 620);
      }
      // t is the clock the figures move to, so feet and fists land where they are drawn.
      const clock = ((m.start ?? 0) + (c.inset ?? 0)) / 30, beats = (speed, shift, make) => { const w = speed * pace; for (let k = Math.ceil((clock * w - shift) / Math.PI); ; k++) { const t = (k * Math.PI + shift) / w - clock; if (t > length - .02) break; if (t >= 0) make(at + t, k); } };
      if (actor && m.shot !== 'insert') switch (actor.action) {
        case 'walk': beats(6.4, Math.PI / 2, (t, k) => step(t, .32 * near, place, k % 2 ? .2 : -.2)); break;
        case 'run': beats(11, Math.PI / 2, (t, k) => step(t, .5 * near, place, k % 2 ? .25 : -.25)); break;
        case 'stagger': beats(3.2, Math.PI / 2, (t, k) => { step(t, .3 * near, place, k % 2 ? .3 : -.3); whoosh(t + .1, .4, .1, 160, 420); }); break;
        case 'jump': beats(3.4, 0, t => { step(t, .5 * near, place, 0); whoosh(t, .3, .14, 260, 900); }); break;
        case 'dance': beats(4.6, Math.PI / 2, (t, k) => { step(t, .3 * near, place, k % 2 ? .3 : -.3); if (k % 2) play(t, .09, .1 * near, .1, .3, (x => s => x() * Math.exp(-s * 70))(hiss(k + n * 17))); }); break;
        case 'fight': beats(8, Math.PI / 2, (t, k) => { if (k % 2 === 0) { whoosh(Math.max(0, t - .12), .16, .4 * near, 500, 2600); knock(t, .5 * near, 120, 30); } }); break;
        case 'work': { const next = dice(n + 91); for (let t = .05; t < length - .05; t += .07 + next() * .13) { const x = hiss(t * 999 + n), h = highpass(1500); play(at + t, .03, .07 * near, .15, .1, s => h(x()) * Math.exp(-s * 170)); } break; }
        case 'read': for (let t = .5; t < length - .3; t += 1.7) whoosh(at + t, .26, .22 * near, 1400, 4200, .2); break;
        case 'eat': beats(6, Math.PI / 2, t => knock(t, .08 * near, 420, 60)); break;
        case 'fall': { const u = p => ((m.seconds ?? 3) * 30 - 1) * p / 30 - (c.inset ?? 0) / 30; for (const [p, g] of [[.315, 1], [.45, .45], [.52, .2]]) { const t = u(p); if (t > 0 && t < length) { knock(at + t, .8 * g, 82, 17); step(at + t, .5 * g, place, 0); } } break; }
        case 'sleep': for (let t = .2; t < length - .8; t += 2.1) whoosh(at + t, 1.1, .1, 240, 520); break;
        case 'cheer': beats(6, 0, t => step(t, .3 * near, place, 0)); break;
        case 'fly': whoosh(at, length, .42, 320, 760); break;
        case 'love': case 'hug': [1046, 1318, 1568].forEach((f, i) => chime(at + .2 + i * .14, .026, f)); break;
      }
      // Fear is heard from the inside when we are close.
      if (['scared', 'shocked'].includes(moodOf(c)) && ['close', 'eyes', 'dutch', 'medium'].includes(m.shot)) for (let t = .15; t < length - .2; t += 60 / 104) { thump(at + t, .36, 50); thump(at + t + .17, .22, 44); }
      if (/mengetuk|ketukan|knock/.test(text)) [0, .24, .48].forEach(t => knock(at + .25 + t, .7, 190, 30));
      if (/petir|badai|guntur|kilat|thunder/.test(text)) { const x = hiss(n + 5), a = lowpass(140); play(at + .2, Math.min(2.6, seconds - at - .2), 1.5, 0, .5, t => a(x()) * Math.exp(-t * 1.5) * (1 + .6 * Math.sin(t * 23)) * smooth(t / .03)); }
      if (/\bbel\b|lonceng|bell/.test(text)) for (const t of [0, .5]) chime(at + .2 + t, .09, 1180);
      if (/pintu|door/.test(text) && !/mengetuk|knock/.test(text)) play(at + .3, .6, .05, .2, .4, t => Math.sin(tau * (190 + 130 * Math.sin(t * 9)) * t) * Math.sin(Math.PI * t / .6) * .8);
      if (n % 6 === 5) await rest();
    }
  }

  // Wordless speech, in time with the drawn mouth ---------------------------------------------
  bus = 5.4;
  if (voices) for (const [n, c] of clips.entries()) {
    const m = made(c), actor = m.actors?.[0], words = (c.text ?? '').split(/\s+/).filter(Boolean).length;
    if (!actor || !words || m.silent || m.shot === 'insert' || !['talk', 'scold', 'wave', 'point'].includes(actor.action)) continue;
    const base = {boy: 270, girl: 330, teen: 190, teengirl: 270, woman: 230, hijab: 230, grandma: 215, teacher: 225, queen: 260, singer: 265, cat: 390, dog: 300, rabbit: 410, bear: 105, fox: 320, robot: 170, alien: 350, ghost: 290, zombie: 82, skeleton: 150, strawberry: 330, banana: 210, avocado: 180, tomato: 235, orange: 290, watermelon: 140, eggplant: 125, chili: 280, durian: 95, pineapple: 255}[actor.base] ?? 135;
    const mood = moodOf(c), lift = {happy: 1.12, angry: 1.08, scared: 1.2, sad: .9, tired: .85, love: 1.04}[mood] ?? 1, asks = /\?/.test(c.text), clock = ((m.start ?? 0) + (c.inset ?? 0)) / 30, length = Math.min(second(c.length) * .8, Math.max(.35, words / 3.4)), a = band(), b = band(), noise = hiss(n + 77);
    const vowels = [[730, 1090], [530, 1840], [390, 1990], [570, 840], [440, 1020]], size = clamp(base / 190, .75, 1.55);
    let phase = 0;
    play(second(c.start), length, mood === 'angry' ? .2 : .155, .05, .14, t => {
      const p = t / length, open = syllable(t + clock) * smooth((length - t) / .12) * smooth(t / .04), k = hash(Math.floor((t + clock) * 2.77) + actor.name) % vowels.length, [f1, f2] = vowels[k];
      const f = base * lift * (1.08 - .16 * p + (asks && p > .75 ? (p - .75) * 1.3 : 0)) * (1 + .035 * Math.sin((t + clock) * 5.3) + .06 * open);
      phase += f / hz; phase -= Math.floor(phase);
      const buzz = (actor.base === 'robot' ? Math.sign(phase - .5) * .5 : 1 - 2 * phase) + noise() * (mood === 'angry' || actor.base === 'zombie' ? .3 : .06);
      return (a(buzz, f1 * size, 4.5) + b(buzz, f2 * size, 7) * .75) * open * 2.4;
    });
  }

  await rest();
  // A small hall for everything that asked for one.
  const combs = [1116, 1188, 1277, 1356].map(n => Math.round(n * hz / 44100)), passes = [556, 441].map(n => Math.round(n * hz / 44100));
  for (const [out, spread] of [[left, 0], [right, Math.round(23 * hz / 44100)]]) {
    const lines = combs.map(n => ({buffer: new Float32Array(n + spread), at: 0, low: 0})), alls = passes.map(n => ({buffer: new Float32Array(n + spread), at: 0}));
    for (let i = 0; i < size; i++) {
      let sum = 0;
      for (const line of lines) { const y = line.buffer[line.at]; line.low = y * .74 + line.low * .26; line.buffer[line.at] = send[i] * .24 + line.low * .8; if (++line.at === line.buffer.length) line.at = 0; sum += y; }
      for (const line of alls) { const y = line.buffer[line.at]; line.buffer[line.at] = sum + y * .5; sum = y - sum * .5; if (++line.at === line.buffer.length) line.at = 0; }
      out[i] += sum * .5;
    }
    await rest();
  }
  for (const out of [left, right]) { const a = highpass(48), b = highpass(48); for (let i = 0; i < size; i++) out[i] = b(a(out[i])); }
  // Bring the whole film to one level, then keep peaks inside it.
  let power = 0; for (let i = 0; i < size; i += 7) power += left[i] ** 2 + right[i] ** 2;
  const loud = Math.sqrt(power / Math.max(1, size / 7) / 2), gain = loud > 1e-6 ? Math.min(6, .115 / loud) : 1, fade = Math.min(size, Math.round(hz * .5));
  for (let i = 0; i < size; i++) { const g = gain * Math.min(1, i / (hz * .02)) * Math.min(1, (size - 1 - i) / fade); left[i] = Math.tanh(left[i] * g * 1.1) * .92; right[i] = Math.tanh(right[i] * g * 1.1) * .92; }
  if (speech) narrate({left, right, hz}, clips, speech, !music && !ambience);
  return {left, right, hz, seconds, loud};
}

export function toPCM({left, right}) {
  const bytes = new Uint8Array(left.length * 4), view = new DataView(bytes.buffer);
  for (let i = 0; i < left.length; i++) { view.setInt16(i * 4, Math.round(clamp(left[i], -1, 1) * 32767), true); view.setInt16(i * 4 + 2, Math.round(clamp(right[i], -1, 1) * 32767), true); }
  return bytes;
}
