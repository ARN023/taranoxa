// The director. It reads a story as an arc, then covers it the way a short film is
// cut: feeling first, then story, then rhythm. A look is followed by what is seen and
// by the face that saw it. Quiet moments are held, and danger is cut faster.
import {heatOf} from './acting.mjs';

export const shots = [
  {id: 'wide', name: 'Lebar (lokasi)'}, {id: 'full', name: 'Seluruh badan'}, {id: 'medium', name: 'Setengah badan'}, {id: 'two', name: 'Berdua'}, {id: 'close', name: 'Wajah'}, {id: 'eyes', name: 'Mata'},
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
  {id: 'blend', name: 'Melebur film', frames: 12, group: 'Lembut'}, {id: 'halo', name: 'Lingkaran cahaya', frames: 14, group: 'Lembut'}, {id: 'light', name: 'Sorot cahaya', frames: 14, group: 'Lembut'}, {id: 'mist', name: 'Kabut', frames: 15, group: 'Lembut'}, {id: 'focus', name: 'Pindah fokus', frames: 12, group: 'Lembut'}, {id: 'fade', name: 'Meredup ke penutup', frames: 15, group: 'Lembut'}, {id: 'black', name: 'Gelap sejenak', frames: 14, group: 'Lembut'}, {id: 'dissolve', name: 'Melebur sederhana', frames: 10, group: 'Lembut'},
  {id: 'ripple', name: 'Riak air', frames: 15, group: 'Unik'}, {id: 'ink', name: 'Tinta', frames: 14, group: 'Unik'}, {id: 'dust', name: 'Debu bintang', frames: 15, group: 'Unik'}, {id: 'star', name: 'Bintang', frames: 13, group: 'Unik'}, {id: 'paper', name: 'Sobekan kertas', frames: 12, group: 'Unik'}, {id: 'burn', name: 'Film terbakar', frames: 14, group: 'Unik'}, {id: 'strips', name: 'Bilah', frames: 13, group: 'Unik'}, {id: 'blocks', name: 'Balok', frames: 12, group: 'Unik'},
  {id: 'wipe', name: 'Sapu lembut', frames: 11, group: 'Seru'}, {id: 'iris', name: 'Lingkaran kartun', frames: 13, group: 'Seru'}, {id: 'slide', name: 'Geser naik', frames: 10, group: 'Seru'}, {id: 'pass', name: 'Objek lewat', frames: 9, group: 'Seru'}, {id: 'flash', name: 'Kilat', frames: 6, group: 'Seru'}, {id: 'glitch', name: 'Glitch', frames: 5, group: 'Seru'},
  {id: 'drift', name: 'Kamera melaju pelan', frames: 14, group: 'Kamera'}, {id: 'glide', name: 'Geser halus', frames: 11, group: 'Kamera'}, {id: 'zoom', name: 'Maju', frames: 14, group: 'Kamera'}, {id: 'pull', name: 'Mundur', frames: 14, group: 'Kamera'}, {id: 'whip', name: 'Menoleh ke kanan', frames: 15, group: 'Kamera'}, {id: 'sweep', name: 'Menoleh ke kiri', frames: 15, group: 'Kamera'}, {id: 'rise', name: 'Mendongak', frames: 15, group: 'Kamera'}, {id: 'descend', name: 'Menunduk', frames: 15, group: 'Kamera'}, {id: 'orbit', name: 'Mengitari', frames: 15, group: 'Kamera'}, {id: 'dive', name: 'Menyelam ke dalam', frames: 15, group: 'Kamera'}, {id: 'emerge', name: 'Keluar dari lensa', frames: 15, group: 'Kamera'},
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
const calm = {wide: ['push', 'right', 'sink', 'left'], full: ['push', 'left', 'right'], medium: ['push', 'still', 'right'], two: ['push', 'left', 'right', 'still'], close: ['push', 'still'], eyes: ['push'], low: ['rise', 'push'], high: ['sink', 'push'], dutch: ['push', 'shake'], ots: ['push', 'right', 'left'], back: ['push', 'rise'], pov: ['push', 'right'], track: ['still'], insert: ['push', 'pull']};
const travel = new Set(['run', 'walk', 'stagger', 'fly']);
const tempo = {sad: 1.28, love: 1.2, tired: 1.25, calm: 1.05, worried: 1.1, curious: 1.05, proud: 1.1, happy: 1, determined: .95, angry: .94, scared: .92, shocked: .9};
// Joins are chosen once the whole film is planned. Each world has a small family of them,
// so a film looks like one film, and the one used longest ago comes next, so it never
// repeats itself. Pictures stay still in most of them. The camera moves only now and then.
const families = {
  sea: ['ripple', 'light', 'halo', 'ink', 'blend', 'focus'], sky: ['dust', 'light', 'halo', 'star', 'blend', 'focus'], land: ['light', 'mist', 'ink', 'halo', 'blend', 'focus'], lab: ['focus', 'light', 'strips', 'halo', 'blend', 'paper'],
  story: ['light', 'halo', 'paper', 'blend', 'strips', 'mist'], tender: ['blend', 'light', 'mist', 'halo', 'focus'], tense: ['black', 'ink', 'mist', 'burn', 'focus'], comic: ['star', 'paper', 'slide', 'strips', 'wipe', 'iris'], town: ['blocks', 'wipe', 'black', 'strips'],
  // Human actors are filmed like a film: nothing torn, drawn or thrown.
  fable: ['mist', 'light', 'halo', 'blend', 'focus', 'black'],
};
const worlds = {water: 'sea', beach: 'sea', river: 'sea', villa: 'sea', sea: 'sea', ocean: 'sea', space: 'sky', orbit: 'sky', moon: 'sky', moss: 'land', forest: 'land', park: 'land', mountain: 'land', field: 'land', lab: 'lab', office: 'lab'};
// These show both pictures at once. Two views of one subject would look like a double.
const doubling = new Set(['blend', 'light', 'wipe']);
const travelling = new Set(['drift', 'glide', 'zoom', 'pull', 'whip', 'sweep', 'rise', 'descend', 'orbit', 'dive', 'emerge']);
// How big the world in a place is. A leap between scales deserves a journey.
const breadth = {water: 0, moss: 1, lab: 2, orbit: 5, space: 6};
function join(list, {tense, comic, flowing, locked, played}) {
  const used = new Map(), start = Array.from(list[0]?.text ?? '').reduce((n, ch) => n * 31 + ch.charCodeAt(0) >>> 0, 7);
  let rested = 0, moves = 0;
  const next = (family, twice) => {
    const deck = families[family], fit = deck.filter(id => !(twice && doubling.has(id))), age = id => used.get(id) ?? -100 + (deck.indexOf(id) - start % deck.length + deck.length) % deck.length;
    return fit.reduce((best, id) => age(id) < age(best) ? id : best);
  };
  list.forEach((shot, i) => {
    const {link, mood, heat, topic} = shot, place = shot.spot ?? shot.place, before = list[i - 1], lead = shot.actors?.[0]?.base, twice = !!before && (topic ? topic === before.topic : !!lead && lead === before.actors?.[0]?.base && !before.topic);
    delete shot.link;
    const leap = before ? (breadth[place] ?? 3) - (breadth[before.spot ?? before.place] ?? 3) : 0;
    let via = 'cut';
    if (i && topic === 'brand' && flowing) via = 'fade';
    else if (i && link === 'struck' && !flowing && !locked && !played) via = 'flash';
    else if (i && (link === 'arrives' || link === 'jumped' || flowing)) {
      // Three things must hold for a camera move: a real journey, a long rest and few before it.
      const journey = link === 'arrives' && (Math.abs(leap) >= 3 || heat > .6), closer = flowing && twice && link !== 'arrives';
      if ((journey || closer) && !locked && !played && !tense && rested >= 5 && moves < list.length / 9) via = closer ? 'drift' : leap <= -3 ? 'dive' : leap >= 3 ? 'emerge' : ['drift', 'pull', 'zoom'][moves % 3];
      else via = next(played ? 'fable' : locked ? 'town' : tense ? 'tense' : comic ? 'comic' : ['sad', 'tired', 'love'].includes(mood) ? 'tender' : worlds[place] ?? 'story', twice);
    }
    if (via !== 'cut') used.set(via, i);
    if (travelling.has(via)) { rested = 0; moves++; } else rested++;
    shot.via = via;
  });
  return list;
}

// A conversation is covered in turns: both in the picture, one over the other's shoulder, a face, and
// now and then the one who listens. Strong lines come closer.
const talks = [['two', 'ots', 'close', 'medium'], ['ots', 'close', 'medium', 'two'], ['close', 'ots', 'two', 'medium'], ['medium', 'ots', 'close', 'low'], ['two', 'close', 'ots', 'eyes'], ['ots', 'medium', 'close', 'two']];
const alone = [['medium', 'close', 'low', 'full'], ['close', 'medium', 'eyes', 'low'], ['low', 'close', 'medium', 'full'], ['full', 'medium', 'close', 'eyes']];
// What a viewer takes for the same picture: the same people doing the same thing, in the same place,
// at the same size, at any hour. A size that was not used for them lately goes first.
const here = step => step.spot ?? step.place, sameView = (step, size, actors) => [here(step), size, actors.map(a => a.name).join('+'), actors[0]?.action].join('|');
const others = {wide: ['full', 'high', 'back'], full: ['medium', 'wide', 'low'], medium: ['close', 'full', 'low'], close: ['medium', 'eyes', 'dutch'], eyes: ['close', 'medium'], low: ['medium', 'full', 'close'], high: ['wide', 'full'], dutch: ['close', 'medium', 'low'], ots: ['close', 'two', 'medium'], two: ['ots', 'full', 'medium'], back: ['wide', 'medium', 'full'], pov: ['wide', 'medium'], track: ['medium', 'low', 'back'], insert: ['insert']};

// steps: one per sentence with actors, place, time and weather. topicOf says what a sentence is about.
export function direct(sentences, steps, seconds, {topicOf = () => null, wordOf = () => '', verbOf = () => null, together = () => false, tense = false, comic = false, room = 32, limit = 60, clocks = null, flowing = false, locked = false, played = false, voices = null, holdReplies = false} = {}) {
  const list = [], seen = new Map(), shape = arc(sentences, steps), views = [], least = 42; let exchange = 0;
  const worn = view => { let n = 0; for (let i = Math.max(0, views.length - 14); i < views.length; i++) if (views[i] === view) n += i >= views.length - 5 ? 2 : 1; return n; };
  let last = {}, spare = room - sentences.length, quiet = clocks ? 0 : Math.min(3, Math.floor(sentences.length / 2));
  sentences.forEach((sentence, index) => {
    const step = steps[index], {actors = []} = step, lead = actors[0], action = lead?.action, mood = lead?.mood ?? 'calm', {heat, turn, phase, last: ends} = shape[index];
    const topic = topicOf(sentence, step), words = sentence.split(/\s+/).length, still = ['sad', 'love', 'tired'].includes(mood) && !travel.has(action);
    const arrives = !index || here(step) !== here(last), jumped = !arrives && (step.time !== last.time || later.test(sentence));
    // Danger is cut faster and tenderness is held longer.
    const eager = heat > .7 ? 3 : still ? 6 : 4, clock = clocks?.[index]; let extra = clock ? Math.min(spare, clock.words.length >= 7 ? 2 : clock.words.length >= 4 ? 1 : 0, Math.max(clock.to - clock.at > 240 ? 1 : 0, Math.round((clock.to - clock.at) / 30 / (heat > .7 ? 1.9 : still ? 3.2 : 2.6)) - 1)) : Math.min(spare, words >= 9 && seconds[index] >= 4 && !still ? 2 : words >= (topic && lead ? 4 : seconds[index] > 2 ? eager : 5) ? 1 : 0);
    // People who play a scene need time to be seen. Their lines are cut only at a breath, and never
    // into pieces shorter than a glance.
    if ((played || voices) && !clock) { const long = seconds[index] * 30 * (tempo[mood] ?? 1), fits = n => { const b = phrases(sentence, n), share = b.map(x => x.split(/\s+/).length + 1.6), sum = share.reduce((a, c) => a + c); return Math.min(...share) / sum * long >= least && (!voices?.[index] || b.slice(0, -1).every((x, k) => /[,;:.!?…]$/.test(x) || links.test(b[k + 1].split(' ')[0]))); }; while (extra && !fits(1 + extra)) extra--; }
    // Preserve the phrasing of a recorded reply. A cut inside the shot can
    // still reveal a prop, without restarting the actor's gesture or gaze.
    if (holdReplies && clock && voices?.[index] && clock.to-clock.at<=150) extra=0;
    spare -= extra;
    const beats = phrases(sentence, 1 + extra), sizes = [];
    let wanted = !actors.length ? (topic ? ['insert', 'wide', 'insert'] : ['wide', 'high', 'wide']) : [...coverage[action]];
    if (actors.length > 1 && ['talk', 'point', 'scold', 'idle', 'wave', 'love', 'think'].includes(action)) wanted = ['ots', 'ots', 'close'];
    if (actors.length && !travel.has(action) && heat > .84 && beats.length > 1 && !arrives) wanted = ['scared', 'shocked'].includes(mood) ? ['dutch', 'eyes', 'close'] : [wanted[0] === 'low' ? 'low' : 'close', 'eyes', 'low'];
    if (action === 'point' && actors.length > 1) wanted = ['medium', 'pov', 'close'];
    if (action === 'idle' && actors.length === 1 && heat > .4) wanted = ['close', 'medium', 'eyes'];
    const said = voices?.[index]; exchange = said ? arrives || !voices[index - 1] ? 0 : exchange + 1 : 0;
    if (said && lead && ['talk', 'idle', 'point', 'wave', 'think', 'love', 'sad', 'scared', 'scold', 'cheer'].includes(action)) { wanted = [...(actors.length > 1 ? talks[exchange ? 1 + (exchange - 1) % (talks.length - 1) : 0] : alone[(exchange + index) % alone.length])]; if (heat > .84 || ['shocked', 'scared', 'angry'].includes(mood) && exchange) wanted = [...new Set([exchange % 2 ? 'close' : 'dutch', ...wanted.filter(w => w !== 'two'), 'eyes'])]; }
    if (arrives && actors.length && !(travel.has(action) && index)) wanted.unshift('wide');
    const last_ = () => sizes.at(-1) ?? list.at(-1)?.shot;
    if (locked) wanted = wanted.map(size => ({dutch: 'close', eyes: 'close', high: 'full', ots: 'medium', two: 'full', track: 'full', low: 'medium'}[size] ?? size));
    for (const [beat] of beats.entries()) {
      // Someone looks, then we see what they see.
      // The thing is shown while it is being named, but never before a new place is.
      const spoken = topic ? beats.findIndex(b => b.toLowerCase().includes(wordOf(sentence))) : -1, cue = spoken < 0 ? beats.length - 1 : arrives ? Math.max(1, spoken) : spoken;
      const shows = topic && actors.length && beats.length > 1 && beat === cue;
      let size = shows ? 'insert' : wanted[beat % wanted.length];
      if (!shows && actors.length) {
        // The size that suits the moment, unless these people were just seen like that.
        const first_ = beat % wanted.length, choices = [...new Set([...wanted.slice(first_), ...wanted.slice(0, first_), ...(locked ? ['medium', 'close', 'full'] : others[size] ?? [])])].filter(w => w !== 'insert' && (actors.length > 1 || !['ots', 'two', 'pov'].includes(w))), opening = arrives && !beat && size === 'wide';
        const cost = (w, k) => k + 3 * worn(sameView(step, w, actors)) + (w === last_() && w !== 'ots' ? 60 : 0) + (sizes.includes(w) ? 6 : 0);
        if (!opening || size === last_()) size = choices.map((w, k) => [cost(w, k), k, w]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0]?.[2] ?? size;
      } else if (size === last_() && size !== 'ots') size = wanted.find(w => w !== last_() && !sizes.includes(w)) ?? (last_() === 'medium' ? 'close' : 'medium');
      // The same speaker from the same side twice would look like a mistake.
      if (size === 'ots' && !beat && list.at(-1)?.shot === 'ots' && list.at(-1).actors[0].name === lead.name) size = 'close';
      if (size === 'insert' && last_() === 'insert') size = 'close';
      sizes.push(size); views.push(sameView(step, size, actors));
    }
    const total = Math.round(seconds[index] * 30 * (tempo[mood] ?? 1) + (phase === 'peak' ? 8 : 0)), share = beats.map(b => b.split(/\s+/).length + 1.6), sum = share.reduce((a, b) => a + b);
    // With a voice, each cut falls just before the word that opens the next shot.
    let spoken = 0;
    const spans = clock && beats.map(b => { const from = spoken, count = b.split(/\s+/).length; spoken += count; return {from: from ? Math.max(clock.at + 8, clock.words[from] - 3) : clock.at, words: clock.words.slice(from, from + count)}; });
    let spent = 0;
    const base = {...step, sentence: index, heat, phase, topic: null};
    beats.forEach((text, beat) => {
      const shot = sizes[beat], options = ['insert', 'wide', 'pov', 'back', 'eyes', 'two'].includes(shot) ? calm[shot] : stirred[action] ?? swayed[mood] ?? calm[shot], frames = spans ? Math.max(6, (spans[beat + 1]?.from ?? clock.to) - spans[beat].from) : Math.max(24, Math.round(total * share[beat] / sum)), voice = spans && {speech: spans[beat].from, said: spans[beat].words.map(f => Math.max(0, f - spans[beat].from))};
      let angle = (seen.get(here(step)) ?? 0) + (shot === 'ots' ? 0 : beat);
      // Odd and even views look from opposite sides. A subject on screen is not turned around.
      if (flowing && list.length && actors[0] && actors[0].base === list.at(-1).actors?.[0]?.base && angle % 2 !== list.at(-1).angle % 2) angle++;
      // Shot and reverse shot: the second one looks at the listener.
      const change = beat && lead ? verbOf(text) : null, doing = change && change !== action && !(change === 'hug' && actors.length < 2) && !(locked && change === 'sleep') ? actors.map((a, i) => !i || together(change) ? {...a, action: change, mood: ['hug', 'love'].includes(change) ? 'love' : a.mood, prior: undefined} : a) : actors;
      const order = shot === 'ots' && beat % 2 ? [doing[1], doing[0], ...doing.slice(2)] : doing;
      const link = !index || beat ? 'step' : arrives ? 'arrives' : jumped ? 'jumped' : mood === 'shocked' && last.actors?.[0]?.mood !== 'shocked' ? 'struck' : 'next';
      // Performances begin where the last shot left them, except when a new feeling arrives.
      const fresh = doing !== actors || !beat && !!lead && (last.actors?.find(a => a.name === lead.name)?.action !== action || !!lead.prior);
      list.push({...base, actors: order, text, topic: shot === 'insert' || !actors.length ? topic : null, shot, move: locked ? heat > .8 && !beat ? 'push' : 'still' : !index && !beat ? 'sink' : options[(index + beat) % options.length], angle: angle % 6, link, frames, start: spent, fresh, ...voice});
      spent += frames;
    });
    // After a strong or turning line, hold on a face and let it land.
    if (lead && spare > 0 && quiet > 0 && !ends && action !== 'sleep' && (phase === 'peak' || turn || heat > .8 && ['sad', 'scared', 'shocked', 'love', 'angry'].includes(mood)) && action !== 'run' && (sizes.at(-1) === 'insert' || !['close', 'eyes'].includes(sizes.at(-1)))) {
      const other = actors.length > 1 && !['ots'].includes(sizes.at(-1)) ? [actors[1], actors[0], ...actors.slice(2)] : actors;
      list.push({...base, actors: other, text: '', shot: 'close', move: 'push', angle: ((seen.get(here(step)) ?? 0) + beats.length) % 6, link: 'step', frames: (heat > .8 ? 32 : 40) + (played || voices ? 8 : 0), start: spent, fresh: false, silent: true});
      spare--; quiet--;
    }
    seen.set(here(step), (seen.get(here(step)) ?? 0) + beats.length);
    last = step;
  });
  // Leave the story from a distance, slowly.
  const final = steps.at(-1);
  if (clocks) {
    // The voice sets the length. The last picture stays a little longer, then goes dark.
    const end = list.at(-1), tail = Math.min(50, limit * 30 - end.speech - end.frames, 270 - end.frames);
    end.frames += Math.max(0, tail); end.outro = true;
    return join(list, {tense, comic, flowing, locked, played});
  }
  if (spare > 0 && sentences.length > 2 && final.actors?.length) list.push({...final, sentence: sentences.length - 1, heat: .3, phase: 'after', topic: null, text: '', shot: ['sleep', 'fall'].includes(final.actors[0].action) || list.at(-1).shot === 'back' ? 'wide' : 'back', move: 'pull', angle: (seen.get(here(final)) ?? 0) % 6, link: 'step', frames: 54, start: 0, fresh: false, silent: true, outro: true});
  else if (list.length) list.at(-1).outro = true;
  // Never run past the limit. Trim evenly, and drop silent holds first.
  const length = () => list.reduce((n, x) => n + x.frames, 0);
  for (let i = list.length - 1; i > 0 && length() > limit * 30; i--) if (list[i].silent && !list[i].outro) list.splice(i, 1);
  if (length() > limit * 30) { const k = limit * 30 / length(); for (const x of list) x.frames = Math.max(20, Math.floor(x.frames * k)); }
  return join(list, {tense, comic, flowing, locked, played});
}

// Framing -------------------------------------------------------------------------
// Each size keeps the face in the upper third, above the caption. zoom scales the
// world, eye is the world height that lands on screen height at.
const frames = {
  stage: {zoom: 1.25, eye: 0, at: 460, horizon: 66}, wide: {zoom: .78, eye: 0, at: 478, horizon: 74}, full: {zoom: 1.5, eye: 0, at: 494, horizon: 62}, medium: {zoom: 2.25, eye: -162, at: 236, horizon: 60}, two: {zoom: 1.92, eye: -158, at: 244, horizon: 60},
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
  const float = {dx: mul(1.1, sin(mul('t', .83))), dy: mul(.9, sin(mul('t', .71)))};
  const calmly = {zoom: add(1, mul(glide, .04)), dx: float.dx, dy: float.dy, roll: cant};
  const swing = {left: 1, right: -1}[move];
  switch (move) {
    case 'push': return {...calmly, zoom: add(1, mul(glide, .13 * reach))};
    case 'pull': return {...calmly, zoom: add(1 + .15 * reach, mul(glide, -.15 * reach))};
    case 'left': case 'right': return {...calmly, dx: add(float.dx, mul(swing * 38 * reach, add(-.5, glide))), zoom: 1.04};
    case 'rise': return {...calmly, dy: add(float.dy, mul(34 * reach, add(-.6, glide))), zoom: 1.03};
    case 'sink': return {...calmly, dy: add(float.dy, mul(-40 * reach, add(-.75, glide))), zoom: add(1.02, mul(glide, .05))};
    case 'crash': return {...calmly, zoom: add(1, {keys: [[Math.max(0, from), 0], [Math.min(.95, from + (to - from) * .34), .17], [1, .21]], ease: 'smooth'})};
    case 'shake': return {zoom: 1.06, dx: add(mul(2.6, sin(mul('t', 4.7))), mul(.8, sin(mul('t', 11.3)))), dy: add(mul(2, sin(mul('t', 5.3))), mul(.7, sin(mul('t', 12.7)))), roll: add(cant, mul(.005, sin(mul('t', 3.9))))};
    default: return calmly;
  }
}
