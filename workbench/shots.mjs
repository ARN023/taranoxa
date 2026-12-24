// The director. It turns sentences into shots the way a short film is cut: show a new
// place first, move closer as feeling rises, follow what moves, and cut on a change.
export const shots = [
  {id: 'wide', name: 'Lebar (lokasi)'}, {id: 'full', name: 'Seluruh badan'}, {id: 'medium', name: 'Setengah badan'}, {id: 'close', name: 'Wajah'},
  {id: 'low', name: 'Dari bawah'}, {id: 'high', name: 'Dari atas'}, {id: 'ots', name: 'Lewat bahu'}, {id: 'track', name: 'Mengikuti tokoh'}, {id: 'insert', name: 'Benda (sisipan)'},
];
export const moves = [
  {id: 'still', name: 'Hampir diam'}, {id: 'push', name: 'Mendekat'}, {id: 'pull', name: 'Menjauh'}, {id: 'left', name: 'Geser kiri'}, {id: 'right', name: 'Geser kanan'},
  {id: 'rise', name: 'Naik'}, {id: 'shake', name: 'Tangan goyang'}, {id: 'crash', name: 'Mendekat cepat'},
];
// How long each transition takes, in frames either side of the cut.
export const joins = [
  {id: 'cut', name: 'Potong langsung', frames: 0}, {id: 'dissolve', name: 'Melebur', frames: 8}, {id: 'whip', name: 'Sapuan cepat', frames: 5}, {id: 'slide', name: 'Geser naik', frames: 6},
  {id: 'wipe', name: 'Sapu miring', frames: 7}, {id: 'zoom', name: 'Zoom tembus', frames: 6}, {id: 'flash', name: 'Kilat', frames: 4}, {id: 'black', name: 'Gelap sejenak', frames: 10},
  {id: 'iris', name: 'Lingkaran', frames: 10}, {id: 'glitch', name: 'Glitch', frames: 4},
];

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

// Shot sizes that suit an action, in the order a scene would use them.
const coverage = {
  run: ['track', 'low', 'close'], walk: ['track', 'medium', 'full'], stagger: ['track', 'low', 'close'], fly: ['track', 'low', 'wide'],
  sad: ['close', 'high', 'medium'], scared: ['close', 'high', 'medium'], think: ['medium', 'close', 'full'], love: ['close', 'medium', 'full'], scold: ['close', 'low', 'medium'],
  fight: ['low', 'close', 'full'], fall: ['full', 'high', 'close'], sleep: ['high', 'full', 'wide'], dance: ['full', 'low', 'medium'], cheer: ['low', 'medium', 'full'], jump: ['low', 'full', 'medium'],
  flex: ['low', 'medium', 'close'], read: ['medium', 'close', 'full'], work: ['medium', 'full', 'close'], eat: ['medium', 'close', 'full'], sit: ['full', 'medium', 'close'],
  point: ['medium', 'full', 'close'], wave: ['full', 'medium', 'close'], talk: ['medium', 'close', 'full'], idle: ['full', 'medium', 'close'],
};
const stirred = {
  run: ['shake', 'still'], stagger: ['shake', 'push'], fight: ['shake', 'crash'], scold: ['crash', 'shake'], scared: ['crash', 'shake'], fall: ['shake', 'pull'],
  sad: ['push', 'pull'], love: ['push', 'right'], think: ['push', 'left'], sleep: ['rise', 'push'], dance: ['right', 'left', 'pull'], cheer: ['pull', 'rise'], fly: ['still', 'rise'], walk: ['still', 'push'],
};
const calm = {wide: ['push', 'right', 'rise', 'left'], full: ['push', 'left', 'right'], medium: ['push', 'still', 'right'], close: ['push', 'still'], low: ['rise', 'push'], high: ['push', 'pull'], ots: ['push', 'right', 'left'], track: ['still'], insert: ['push', 'pull']};
const travel = new Set(['run', 'walk', 'stagger', 'fly']);
const later = /\b(besok|besoknya|esok|keesokan|kemudian|akhirnya|kemarin|setelah|tahun|minggu|suatu|pagi|malam|malamnya|hari \d+|later|next|finally|tomorrow|day \d+)\b/i;

// steps: one per sentence with actors, place, time and weather. topicOf says what a sentence is about.
export function direct(sentences, steps, seconds, {topicOf = () => null, tense = false, room = 32} = {}) {
  const list = [], seen = new Map();
  let last = {}, turns = 0, spare = room - sentences.length;
  sentences.forEach((sentence, index) => {
    const step = steps[index], {actors = []} = step, action = actors[0]?.action, topic = topicOf(sentence, step), words = sentence.split(/\s+/).length;
    const arrives = !index || step.place !== last.place, jumped = !arrives && (step.time !== last.time || later.test(sentence));
    // A new cut roughly every second and a half to three seconds.
    const extra = Math.min(spare, words >= 9 && seconds[index] >= 4 ? 2 : words >= (seconds[index] > 2 ? 4 : 5) && seconds[index] >= 2 ? 1 : 0);
    spare -= extra;
    const beats = phrases(sentence, 1 + extra), sizes = [];
    const wanted = !actors.length ? (topic ? ['insert', 'wide', 'insert'] : ['wide', 'high', 'wide']) : [...coverage[action]];
    if (actors.length > 1 && ['talk', 'point', 'scold', 'idle', 'wave', 'love', 'think'].includes(action)) wanted.splice(0, 3, 'ots', 'ots', 'medium');
    if (arrives && actors.length && !(travel.has(action) && index)) wanted.unshift('wide');
    for (const [beat] of beats.entries()) {
      let size = topic && actors.length && beat && beat === beats.length - 1 ? 'insert' : wanted[beat % wanted.length];
      const previous = sizes.at(-1) ?? list.at(-1)?.shot;
      if (size === previous && size !== 'ots') size = wanted.find(w => w !== previous && !sizes.includes(w)) ?? (previous === 'medium' ? 'close' : 'medium');
      // The same speaker from the same side twice would look like a mistake.
      if (size === 'ots' && !beat && list.at(-1)?.shot === 'ots' && list.at(-1).actors[0].name === actors[0].name) size = 'close';
      sizes.push(size);
    }
    beats.forEach((text, beat) => {
      const shot = sizes[beat], options = shot === 'insert' || shot === 'wide' ? calm[shot] : stirred[action] ?? calm[shot];
      const angle = (seen.get(step.place) ?? 0) + (shot === 'ots' ? 0 : beat);
      const total = seconds[index] * 30, share = beats.map(b => b.split(/\s+/).length + 1.5), sum = share.reduce((a, b) => a + b);
      const start = Math.round(total * share.slice(0, beat).reduce((a, b) => a + b, 0) / sum), end = Math.round(total * share.slice(0, beat + 1).reduce((a, b) => a + b) / sum);
      // Shot and reverse shot: the second one looks at the listener.
      const order = shot === 'ots' && beat % 2 ? [actors[1], actors[0], ...actors.slice(2)] : actors;
      let via = 'cut';
      if (index && !beat) {
        if (arrives) via = tense ? ['black', 'glitch', 'flash'][turns++ % 3] : ['whip', 'zoom', 'iris', 'wipe', 'slide'][turns++ % 5];
        else if (jumped) via = tense ? 'flash' : ['black', 'dissolve'][turns++ % 2];
      }
      list.push({...step, actors: order, text, sentence: index, topic: shot === 'insert' || !actors.length ? topic : null, shot, move: options[(index + beat) % options.length], angle: angle % 6, via, frames: end - start});
    });
    seen.set(step.place, (seen.get(step.place) ?? 0) + beats.length);
    last = step;
  });
  return list;
}

// Framing in plane units. Each size keeps the face in the upper third, above the caption.
// zoom scales the world, eye is the world height that lands on screen height at.
const frames = {
  stage: {zoom: 1.25, eye: 0, at: 460, horizon: 66}, wide: {zoom: .74, eye: 0, at: 474, horizon: 74}, full: {zoom: 1.5, eye: 0, at: 494, horizon: 62}, medium: {zoom: 2.25, eye: -162, at: 236, horizon: 60},
  close: {zoom: 3.25, eye: -162, at: 268, horizon: 58}, low: {zoom: 1.95, eye: 0, at: 590, horizon: 8}, high: {zoom: 1.2, eye: 0, at: 440, horizon: 330}, ots: {zoom: 2.1, eye: -162, at: 246, horizon: 60},
  track: {zoom: 1.45, eye: 0, at: 486, horizon: 62}, insert: {zoom: 2.3, eye: -162, at: 236, horizon: 60},
};
export const frameOf = shot => frames[shot] ?? frames.stage;

const mul = (a, b) => ['*', a, b], add = (a, b) => ['+', a, b], sin = a => ['sin', a];
// zoom multiplies, dx and dy are plane units, roll is radians.
export function motion(move, shot, span = 1) {
  // span is how much of the scene the clip shows, so a move finishes inside the cut.
  const u = ['min', 1, mul('u', 1 / span)], reach = shot === 'wide' || shot === 'insert' ? 1 : .7;
  const swing = {still: 0, left: 1, right: -1}[move];
  const calmly = {zoom: add(1, mul(u, .035)), dx: 0, dy: 0, roll: 0};
  switch (move) {
    case 'push': return {...calmly, zoom: add(1, mul(u, .3 * reach))};
    case 'pull': return {...calmly, zoom: add(1 + .34 * reach, mul(u, -.34 * reach))};
    case 'left': case 'right': return {...calmly, dx: mul(swing * 96 * reach, add(-.5, u)), zoom: 1.04};
    case 'rise': return {...calmly, dy: mul(84 * reach, add(-.6, u)), zoom: 1.03};
    case 'crash': return {...calmly, zoom: add(1, {keys: [[0, 0], [Math.min(.9, .28 * span), .3], [1, .36]], ease: 'out'}), dx: mul(2.2, sin(mul('t', 31))), dy: mul(1.8, sin(mul('t', 27)))};
    case 'shake': return {zoom: 1.05, dx: add(mul(4.5, sin(mul('t', 7.3))), mul(2.2, sin(mul('t', 17.1)))), dy: add(mul(3.6, sin(mul('t', 8.9))), mul(1.8, sin(mul('t', 19.7)))), roll: mul(.011, sin(mul('t', 6.1)))};
    default: return calmly;
  }
}
