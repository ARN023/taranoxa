// The director. It reads a story as an arc, then covers it the way a short film is
// cut: feeling first, then story, then rhythm. A look is followed by what is seen and
// by the face that saw it. Quiet moments are held, and danger is cut faster.
import {heatOf} from './acting.mjs';

export const shots = [
  {id: 'wide', name: 'Lebar (lokasi)'}, {id: 'full', name: 'Seluruh badan'}, {id: 'medium', name: 'Setengah badan'}, {id: 'close', name: 'Wajah'}, {id: 'eyes', name: 'Mata'},
  {id: 'low', name: 'Dari bawah'}, {id: 'high', name: 'Dari atas'}, {id: 'dutch', name: 'Miring (tegang)'}, {id: 'ots', name: 'Lewat bahu'}, {id: 'back', name: 'Dari belakang'},
  {id: 'pov', name: 'Pandangan tokoh'}, {id: 'track', name: 'Mengikuti tokoh'}, {id: 'insert', name: 'Benda (sisipan)'},
];
export const moves = [
  {id: 'still', name: 'Hampir diam'}, {id: 'push', name: 'Mendekat'}, {id: 'pull', name: 'Menjauh'}, {id: 'left', name: 'Geser kiri'}, {id: 'right', name: 'Geser kanan'},
  {id: 'rise', name: 'Naik'}, {id: 'sink', name: 'Turun'}, {id: 'shake', name: 'Tangan goyang'}, {id: 'crash', name: 'Mendekat cepat'},
];
// How long each transition takes, in frames either side of the cut.
export const joins = [
  {id: 'cut', name: 'Potong langsung', frames: 0},
  {id: 'blend', name: 'Kamera terus melaju', frames: 14, group: 'Kamera'}, {id: 'glide', name: 'Geser halus', frames: 10, group: 'Kamera'}, {id: 'zoom', name: 'Maju menembus', frames: 13, group: 'Kamera'}, {id: 'pull', name: 'Mundur menjauh', frames: 13, group: 'Kamera'},
  {id: 'whip', name: 'Menoleh ke kanan', frames: 15, group: 'Kamera'}, {id: 'sweep', name: 'Menoleh ke kiri', frames: 15, group: 'Kamera'}, {id: 'rise', name: 'Mendongak', frames: 15, group: 'Kamera'}, {id: 'descend', name: 'Menunduk', frames: 15, group: 'Kamera'},
  {id: 'orbit', name: 'Mengitari', frames: 15, group: 'Kamera'}, {id: 'focus', name: 'Pindah fokus', frames: 13, group: 'Kamera'}, {id: 'dive', name: 'Menyelam ke dalam', frames: 15, group: 'Kamera'}, {id: 'emerge', name: 'Keluar dari lensa', frames: 15, group: 'Kamera'}, {id: 'fade', name: 'Meredup ke penutup', frames: 15, group: 'Kamera'},
  {id: 'light', name: 'Cahaya', frames: 12, group: 'Efek'}, {id: 'pass', name: 'Objek lewat', frames: 9, group: 'Efek'}, {id: 'ink', name: 'Tinta', frames: 12, group: 'Efek'}, {id: 'slide', name: 'Geser naik', frames: 10, group: 'Efek'}, {id: 'wipe', name: 'Sapu lembut', frames: 11, group: 'Efek'}, {id: 'iris', name: 'Lingkaran', frames: 13, group: 'Efek'},
  {id: 'flash', name: 'Kilat', frames: 6, group: 'Efek'}, {id: 'black', name: 'Gelap sejenak', frames: 14, group: 'Efek'}, {id: 'glitch', name: 'Glitch', frames: 5, group: 'Efek'}, {id: 'dissolve', name: 'Melebur sederhana', frames: 10, group: 'Efek'},
];
// Spare picture either side of a cut, so nothing freezes inside a transition.
export const handle = 15;

const links = /^(di|ke|dari|dan|tapi|tetapi|karena|untuk|dengan|yang|saat|ketika|sambil|lalu|sampai|supaya|agar|menuju|the|to|in|at|and|but|because|with|from|when|while)$/i;
// Captions follow the cut, so each shot carries the words spoken over it.
export function phrases(text, count) {
  const words = text.split(/\s+/).filter(Boolean), out = [];
  let from = 0;
  for (let part = count; part > 1; part--) {
    const ideal = from + (words.length - from) / part;
    let best = Math.round(ideal), score = -Infinity;
    for (let i = from + 2; i <= words.length - 2 * (part - 1); i++) {
      const natural = /[,;:]$/.test(words[i - 1]) ? 2.4 : links.test(words[i]) ? 1.5 : links.test(words[i - 1]) ? -2 : 0;
      const value = natural - Math.abs(i - ideal) * .75 - (i - from < 3 && /[,;:]$/.test(words[i - 1]) ? 4 : 0);
      if (value > score) { score = value; best = i; }
    }
    out.push(words.slice(from, best).join(' '));
    from = best;
  }
  return [...out, words.slice(from).join(' ')];
}

// The arc -------------------------------------------------------------------------
const turning = /\b(tiba-tiba|mendadak|ternyata|tapi|tetapi|namun|sayangnya|padahal|akhirnya|suddenly|but|however|finally)\b/i;
const later = /\b(besok|besoknya|esok|esoknya|keesokan|kemudian|akhirnya|kemarin|setelah|tahun|minggu|suatu|pagi|paginya|malam|malamnya|hari \d+|later|next|finally|tomorrow|day \d+)\b/i;
const forceful = {fight: .2, run: .12, fall: .18, scold: .1, fly: .08, sleep: -.2, sit: -.05, read: -.1};
// Heat is how strongly a sentence should be felt, from 0 to 1. The peak falls late.
export function arc(sentences, steps) {
  const heat = sentences.map((line, i) => {
    const lead = steps[i].actors?.[0], raw = (lead ? heatOf(lead.mood) : .3) + (forceful[lead?.action] ?? 0) + (/!/.test(line) ? .1 : 0) + (turning.test(line) ? .12 : 0);
    return Math.min(1, Math.max(.1, raw));
  });
  const n = sentences.length, late = heat.map((h, i) => i >= Math.floor(n * .45) && (i < n - 1 || n < 4) ? h + i / n * .2 : -1), peak = n < 3 ? n - 1 : late.indexOf(Math.max(...late));
  return sentences.map((line, i) => ({heat: i === peak ? Math.min(1, heat[i] + .12) : heat[i], turn: turning.test(line), phase: !i ? 'open' : i === peak ? 'peak' : i > peak ? 'after' : 'rise', last: i === n - 1}));
}

// Coverage ------------------------------------------------------------------------
const coverage = {
  run: ['track', 'low', 'close'], walk: ['track', 'medium', 'back'], stagger: ['track', 'low', 'close'], fly: ['track', 'low', 'wide'],
  sad: ['close', 'back', 'eyes'], scared: ['close', 'dutch', 'eyes'], think: ['medium', 'close', 'eyes'], love: ['close', 'medium', 'eyes'], hug: ['medium', 'close', 'full'], scold: ['low', 'close', 'medium'],
  fight: ['dutch', 'close', 'low'], fall: ['full', 'high', 'close'], sleep: ['high', 'close', 'wide'], dance: ['full', 'low', 'medium'], cheer: ['low', 'medium', 'full'], jump: ['low', 'full', 'medium'],
  flex: ['low', 'medium', 'close'], read: ['medium', 'close', 'full'], work: ['medium', 'close', 'full'], eat: ['medium', 'close', 'full'], sit: ['full', 'close', 'back'],
  point: ['medium', 'close', 'full'], wave: ['full', 'medium', 'close'], talk: ['medium', 'close', 'full'], float: ['medium', 'full', 'close'], shrink: ['medium', 'close', 'high'], ball: ['close', 'high', 'medium'], grow: ['medium', 'low', 'close'], idle: ['full', 'medium', 'close'],
};
const stirred = {
  run: ['shake', 'still'], stagger: ['shake', 'push'], fight: ['shake', 'crash'], scold: ['push', 'shake'], fall: ['shake', 'sink'], sleep: ['sink', 'push'], dance: ['right', 'left', 'pull'], cheer: ['pull', 'rise'], fly: ['still', 'rise'], float: ['left', 'pull', 'right'], shrink: ['push', 'sink'], ball: ['push', 'left'], grow: ['pull', 'rise'], walk: ['still', 'push'],
};
// The camera moves for a reason: toward a feeling, away from loss, unsteady in fear.
const swayed = {sad: ['push', 'still', 'pull'], scared: ['shake', 'crash', 'push'], shocked: ['crash', 'push'], angry: ['push', 'shake'], love: ['push', 'right', 'left'], worried: ['push', 'left'], curious: ['push', 'right'], tired: ['sink', 'still'], proud: ['rise', 'push'], determined: ['push', 'rise']};
const calm = {wide: ['push', 'right', 'sink', 'left'], full: ['push', 'left', 'right'], medium: ['push', 'still', 'right'], close: ['push', 'still'], eyes: ['push'], low: ['rise', 'push'], high: ['sink', 'push'], dutch: ['push', 'shake'], ots: ['push', 'right', 'left'], back: ['push', 'rise'], pov: ['push', 'right'], track: ['still'], insert: ['push', 'pull']};
const travel = new Set(['run', 'walk', 'stagger', 'fly']);
const tempo = {sad: 1.28, love: 1.2, tired: 1.25, calm: 1.05, worried: 1.1, curious: 1.05, proud: 1.1, happy: 1, determined: .95, angry: .94, scared: .92, shocked: .9};
// Joins by feeling. A straight cut stays the rule inside a scene.
// How big the world in a place is. A leap between scales is a journey of its own.
const breadth = {water: 0, moss: 1, lab: 2, orbit: 5, space: 6};
function joinFor({arrives, jumped, heat, mood, previous, tense, comic, from, to}, turns) {
  if (arrives) {
    const leap = (breadth[to] ?? 3) - (breadth[from] ?? 3);
    if (from && leap <= -3) return 'dive';
    if (from && leap >= 3) return 'emerge';
    if (tense) return ['black', 'zoom', 'pass'][turns % 3];
    if (['sad', 'tired'].includes(mood)) return ['blend', 'pull', 'focus'][turns % 3];
    if (['love', 'proud'].includes(mood)) return ['light', 'blend', 'rise'][turns % 3];
    if (heat > .72) return ['whip', 'zoom', 'orbit'][turns % 3];
    if (comic) return ['iris', 'whip', 'wipe', 'sweep'][turns % 4];
    return ['zoom', 'whip', 'orbit', 'rise', 'pull', 'sweep', 'descend'][turns % 7];
  }
  if (jumped) return tense ? 'black' : ['sad', 'tired', 'calm', 'worried'].includes(mood) ? ['blend', 'focus', 'pull'][turns % 3] : ['focus', 'blend', 'light'][turns % 3];
  // A sudden change of heart may dissolve or strike.
  return mood === 'shocked' && previous !== 'shocked' ? 'flash' : 'cut';
}

// steps: one per sentence with actors, place, time and weather. topicOf says what a sentence is about.
export function direct(sentences, steps, seconds, {topicOf = () => null, wordOf = () => '', verbOf = () => null, together = () => false, tense = false, comic = false, room = 32, limit = 60, clocks = null, flowing = false} = {}) {
  const list = [], seen = new Map(), shape = arc(sentences, steps);
  const closeness = size => ({wide: 0, back: 0, high: 1, pov: 1, full: 1, track: 1, low: 2, medium: 2, ots: 2, dutch: 3, close: 4, eyes: 5}[size] ?? 2);
  let last = {}, turns = 0, views = 0, spare = room - sentences.length, quiet = clocks ? 0 : Math.min(3, Math.floor(sentences.length / 2));
  sentences.forEach((sentence, index) => {
    const step = steps[index], {actors = []} = step, lead = actors[0], action = lead?.action, mood = lead?.mood ?? 'calm', {heat, turn, phase, last: ends} = shape[index];
    const topic = topicOf(sentence, step), words = sentence.split(/\s+/).length, still = ['sad', 'love', 'tired'].includes(mood) && !travel.has(action);
    const arrives = !index || step.place !== last.place, jumped = !arrives && (step.time !== last.time || later.test(sentence));
    // Danger is cut faster and tenderness is held longer.
    const eager = heat > .7 ? 3 : still ? 6 : 4, clock = clocks?.[index], extra = clock ? Math.min(spare, clock.words.length >= 7 ? 2 : clock.words.length >= 4 ? 1 : 0, Math.max(clock.to - clock.at > 240 ? 1 : 0, Math.round((clock.to - clock.at) / 30 / (heat > .7 ? 1.9 : still ? 3.2 : 2.6)) - 1)) : Math.min(spare, words >= 9 && seconds[index] >= 4 && !still ? 2 : words >= (topic && lead ? 4 : seconds[index] > 2 ? eager : 5) ? 1 : 0);
    spare -= extra;
    const beats = phrases(sentence, 1 + extra), sizes = [];
    let wanted = !actors.length ? (topic ? ['insert', 'wide', 'insert'] : ['wide', 'high', 'wide']) : [...coverage[action]];
    if (actors.length > 1 && ['talk', 'point', 'scold', 'idle', 'wave', 'love', 'think'].includes(action)) wanted = ['ots', 'ots', 'close'];
    if (actors.length && !travel.has(action) && heat > .84 && beats.length > 1 && !arrives) wanted = ['scared', 'shocked'].includes(mood) ? ['dutch', 'eyes', 'close'] : [wanted[0] === 'low' ? 'low' : 'close', 'eyes', 'low'];
    if (action === 'point' && actors.length > 1) wanted = ['medium', 'pov', 'close'];
    if (action === 'idle' && actors.length === 1 && heat > .4) wanted = ['close', 'medium', 'eyes'];
    if (arrives && actors.length && !(travel.has(action) && index)) wanted.unshift('wide');
    const last_ = () => sizes.at(-1) ?? list.at(-1)?.shot;
    for (const [beat] of beats.entries()) {
      // Someone looks, then we see what they see.
      // The thing is shown while it is being named, but never before a new place is.
      const spoken = topic ? beats.findIndex(b => b.toLowerCase().includes(wordOf(sentence))) : -1, cue = spoken < 0 ? beats.length - 1 : arrives ? Math.max(1, spoken) : spoken;
      const shows = topic && actors.length && beats.length > 1 && beat === cue;
      let size = shows ? 'insert' : wanted[beat % wanted.length];
      if (size === last_() && size !== 'ots') size = wanted.find(w => w !== last_() && !sizes.includes(w)) ?? (last_() === 'medium' ? 'close' : 'medium');
      // The same speaker from the same side twice would look like a mistake.
      if (size === 'ots' && !beat && list.at(-1)?.shot === 'ots' && list.at(-1).actors[0].name === lead.name) size = 'close';
      if (size === 'insert' && last_() === 'insert') size = 'close';
      sizes.push(size);
    }
    const total = Math.round(seconds[index] * 30 * (tempo[mood] ?? 1) + (phase === 'peak' ? 8 : 0)), share = beats.map(b => b.split(/\s+/).length + 1.6), sum = share.reduce((a, b) => a + b);
    // With a voice, each cut falls just before the word that opens the next shot.
    let spoken = 0;
    const spans = clock && beats.map(b => { const from = spoken, count = b.split(/\s+/).length; spoken += count; return {from: from ? Math.max(clock.at + 8, clock.words[from] - 3) : clock.at, words: clock.words.slice(from, from + count)}; });
    let spent = 0;
    const base = {...step, sentence: index, heat, phase, topic: null};
    beats.forEach((text, beat) => {
      const shot = sizes[beat], options = ['insert', 'wide', 'pov', 'back', 'eyes'].includes(shot) ? calm[shot] : stirred[action] ?? swayed[mood] ?? calm[shot], frames = spans ? Math.max(6, (spans[beat + 1]?.from ?? clock.to) - spans[beat].from) : Math.max(24, Math.round(total * share[beat] / sum)), voice = spans && {speech: spans[beat].from, said: spans[beat].words.map(f => Math.max(0, f - spans[beat].from))};
      let angle = (seen.get(step.place) ?? 0) + (shot === 'ots' ? 0 : beat);
      // Odd and even views look from opposite sides. A subject on screen is not turned around.
      if (flowing && list.length && actors[0] && actors[0].base === list.at(-1).actors?.[0]?.base && angle % 2 !== list.at(-1).angle % 2) angle++;
      // Shot and reverse shot: the second one looks at the listener.
      const change = beat && lead ? verbOf(text) : null, doing = change && change !== action && !(change === 'hug' && actors.length < 2) ? actors.map((a, i) => !i || together(change) ? {...a, action: change, mood: ['hug', 'love'].includes(change) ? 'love' : a.mood, prior: undefined} : a) : actors;
      const order = shot === 'ots' && beat % 2 ? [doing[1], doing[0], ...doing.slice(2)] : doing;
      let via = index && !beat ? joinFor({arrives, jumped, heat, mood, previous: last.actors?.[0]?.mood, tense, comic, from: last.place, to: step.place}, turns) : 'cut';
      if (via !== 'cut') turns++;
      // In a flowing film the camera never lets go. Small steps lead between views of one place.
      const passed = list.at(-1);
      // A new subject is reached by travelling to it.
      if (flowing && via === 'cut' && !beat && topic && passed?.topic && topic !== passed.topic) via = ['zoom', 'orbit', 'whip', 'pull', 'rise', 'sweep'][turns++ % 6];
      if (flowing && via === 'cut' && list.length) { const before = passed.shot; via = shot === 'insert' || before === 'insert' ? ['blend', 'focus'][views++ % 2] : closeness(shot) > closeness(before) ? 'blend' : 'glide'; }
      if (flowing && topic === 'brand') via = 'fade';
      // Performances begin where the last shot left them, except when a new feeling arrives.
      const fresh = doing !== actors || !beat && !!lead && (last.actors?.find(a => a.name === lead.name)?.action !== action || !!lead.prior);
      list.push({...base, actors: order, text, topic: shot === 'insert' || !actors.length ? topic : null, shot, move: !index && !beat ? 'sink' : options[(index + beat) % options.length], angle: angle % 6, via, frames, start: spent, fresh, ...voice});
      spent += frames;
    });
    // After a strong or turning line, hold on a face and let it land.
    if (lead && spare > 0 && quiet > 0 && !ends && action !== 'sleep' && (phase === 'peak' || turn || heat > .8 && ['sad', 'scared', 'shocked', 'love', 'angry'].includes(mood)) && action !== 'run' && (sizes.at(-1) === 'insert' || !['close', 'eyes'].includes(sizes.at(-1)))) {
      const other = actors.length > 1 && !['ots'].includes(sizes.at(-1)) ? [actors[1], actors[0], ...actors.slice(2)] : actors;
      list.push({...base, actors: other, text: '', shot: 'close', move: 'push', angle: ((seen.get(step.place) ?? 0) + beats.length) % 6, via: flowing ? 'blend' : 'cut', frames: heat > .8 ? 32 : 40, start: spent, fresh: false, silent: true});
      spare--; quiet--;
    }
    seen.set(step.place, (seen.get(step.place) ?? 0) + beats.length);
    last = step;
  });
  // Leave the story from a distance, slowly.
  const final = steps.at(-1);
  if (clocks) {
    // The voice sets the length. The last picture stays a little longer, then goes dark.
    const end = list.at(-1), tail = Math.min(50, limit * 30 - end.speech - end.frames, 270 - end.frames);
    end.frames += Math.max(0, tail); end.outro = true;
    return list;
  }
  if (spare > 0 && sentences.length > 2 && final.actors?.length) list.push({...final, sentence: sentences.length - 1, heat: .3, phase: 'after', topic: null, text: '', shot: ['sleep', 'fall'].includes(final.actors[0].action) || list.at(-1).shot === 'back' ? 'wide' : 'back', move: 'pull', angle: (seen.get(final.place) ?? 0) % 6, via: flowing ? 'pull' : 'cut', frames: 54, start: 0, fresh: false, silent: true, outro: true});
  else if (list.length) list.at(-1).outro = true;
  // Never run past the limit. Trim evenly, and drop silent holds first.
  const length = () => list.reduce((n, x) => n + x.frames, 0);
  for (let i = list.length - 1; i > 0 && length() > limit * 30; i--) if (list[i].silent && !list[i].outro) list.splice(i, 1);
  if (length() > limit * 30) { const k = limit * 30 / length(); for (const x of list) x.frames = Math.max(20, Math.floor(x.frames * k)); }
  return list;
}

// Framing -------------------------------------------------------------------------
// Each size keeps the face in the upper third, above the caption. zoom scales the
// world, eye is the world height that lands on screen height at.
const frames = {
  stage: {zoom: 1.25, eye: 0, at: 460, horizon: 66}, wide: {zoom: .78, eye: 0, at: 478, horizon: 74}, full: {zoom: 1.5, eye: 0, at: 494, horizon: 62}, medium: {zoom: 2.25, eye: -162, at: 236, horizon: 60},
  close: {zoom: 3.25, eye: -162, at: 268, horizon: 58}, eyes: {zoom: 5.6, eye: -164, at: 300, horizon: 58}, low: {zoom: 1.95, eye: 0, at: 590, horizon: 8}, high: {zoom: 1.2, eye: 0, at: 440, horizon: 330},
  dutch: {zoom: 2.5, eye: -150, at: 262, horizon: 40}, ots: {zoom: 2.1, eye: -162, at: 246, horizon: 60}, back: {zoom: 1.12, eye: 0, at: 520, horizon: 96}, pov: {zoom: 1.3, eye: 0, at: 470, horizon: 80},
  track: {zoom: 1.45, eye: 0, at: 486, horizon: 62}, insert: {zoom: 2.3, eye: -162, at: 236, horizon: 60},
};
export const frameOf = shot => frames[shot] ?? frames.stage;
export const cantOf = shot => shot === 'dutch' ? .1 : 0;

const mul = (a, b) => ['*', a, b], add = (a, b) => ['+', a, b], sin = a => ['sin', a];
// zoom multiplies, dx and dy are plane units, roll is radians. seen is the part of the
// scene that ends up on screen, so a move spans the clip and coasts through its joins.
export function motion(move, shot, seen = {from: 0, to: 1}) {
  const {from, to} = seen, u = ['clamp', ['/', ['-', 'u', from], Math.max(.05, to - from)], -.35, 1.35];
  // Mostly even, a little eased, so cuts land on movement and holds settle.
  const glide = add(mul(.62, u), mul(.38, {keys: [[Math.max(0, from), 0], [Math.min(1, Math.max(from + .05, to)), 1]], ease: 'smooth'}));
  const reach = shot === 'wide' || shot === 'insert' || shot === 'back' ? 1 : shot === 'eyes' ? .4 : .7, cant = cantOf(shot);
  // Nobody holds a camera perfectly still.
  const float = {dx: add(mul(1.5, sin(mul('t', .83))), mul(.8, sin(mul('t', 1.9)))), dy: add(mul(1.3, sin(mul('t', .71))), mul(.7, sin(mul('t', 2.3))))};
  const calmly = {zoom: add(1, mul(glide, .04)), dx: float.dx, dy: float.dy, roll: cant};
  const swing = {left: 1, right: -1}[move];
  switch (move) {
    case 'push': return {...calmly, zoom: add(1, mul(glide, .3 * reach))};
    case 'pull': return {...calmly, zoom: add(1 + .36 * reach, mul(glide, -.36 * reach))};
    case 'left': case 'right': return {...calmly, dx: add(float.dx, mul(swing * 96 * reach, add(-.5, glide))), zoom: 1.04};
    case 'rise': return {...calmly, dy: add(float.dy, mul(84 * reach, add(-.6, glide))), zoom: 1.03};
    case 'sink': return {...calmly, dy: add(float.dy, mul(-96 * reach, add(-.75, glide))), zoom: add(1.02, mul(glide, .1))};
    case 'crash': return {...calmly, zoom: add(1, {keys: [[Math.max(0, from), 0], [Math.min(.95, from + (to - from) * .3), .3], [1, .37]], ease: 'out'}), dx: mul(2.2, sin(mul('t', 31))), dy: mul(1.8, sin(mul('t', 27)))};
    case 'shake': return {zoom: 1.06, dx: add(mul(5.5, sin(mul('t', 7.3))), mul(2.6, sin(mul('t', 17.1)))), dy: add(mul(4.4, sin(mul('t', 8.9))), mul(2.1, sin(mul('t', 19.7)))), roll: add(cant, mul(.013, sin(mul('t', 6.1))))};
    default: return calmly;
  }
}
