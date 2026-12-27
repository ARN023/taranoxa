// Negeri Kabut: the same reading of a story, played by people in a misty fantasy town. The
// studio decides who is here, what they feel and how close the camera is. This file turns
// that into marks on the ground, gestures, looks and lens numbers for the realm layer.
import {roleOf} from '../src/realm/roster.js';
import {stageOf} from '../src/realm/setting.js';
import {moods, paces} from '../src/realm/spec.js';
import {direct, persona} from './cast.mjs';
import {phrasesOf} from './plates.mjs';
import {stageTroupe} from './troupe.mjs';
import {guess, lookFor, namesIn, spotIn, spotOf} from './wardrobe.mjs';

const round = v => +v.toFixed(3), {sin, cos, PI, tan, atan, min, max} = Math;
// Who plays whom. The town has seven people, so animals and robots become townsfolk.
const roles = {boy: 'farmer', farmer: 'farmer', worker: 'farmer', chef: 'farmer', cat: 'farmer', dog: 'farmer', rabbit: 'woman', grandpa: 'elder', wizard: 'elder', scientist: 'elder', skeleton: 'elder', knight: 'guard', police: 'guard', robot: 'guard', woman: 'mother', grandma: 'mother', teacher: 'mother', girl: 'woman', teengirl: 'woman', hijab: 'woman', queen: 'woman', singer: 'woman', merchant: 'seller'};
const stand_ins = {hero: ['farmer', 'guard', 'elder'], farmer: ['hero', 'guard', 'elder'], guard: ['hero', 'farmer', 'elder'], elder: ['hero', 'farmer', 'guard'], mother: ['woman', 'seller'], woman: ['mother', 'seller'], seller: ['woman', 'mother']};
const carries = {hero: 'lantern', guard: 'spear', elder: 'cane'};
// In the other styles everyone is described: the same name always looks the same.
const manners = {woman: 'mother', grandma: 'mother', teacher: 'mother', merchant: 'seller', grandpa: 'elder', wizard: 'elder', girl: 'woman', teengirl: 'woman', hijab: 'woman', singer: 'woman', queen: 'woman', police: 'guard'};
export function castRealm(actors, theme = null) {
  if (theme) return actors.map(actor => { const person = lookFor(actor, theme); return {...actor, who: manners[actor.base] ?? (person.sex === 'f' ? 'woman' : 'farmer'), person}; });
  const taken = new Set();
  return actors.map(actor => { const wanted = roles[actor.base] ?? 'hero', who = taken.has(wanted) ? stand_ins[wanted].find(w => !taken.has(w)) ?? wanted : wanted; taken.add(who); return {...actor, who, dye: actor.colors?.top}; });
}
const grounds = {forest: 'forest', mountain: 'forest', plain: 'forest', space: 'forest', orbit: 'forest', beach: 'forest', egypt: 'forest', ruins: 'forest', moss: 'forest', water: 'forest', park: 'home', house: 'home', kitchen: 'home', village: 'home', villa: 'home', school: 'home', lab: 'home', city: 'market', town: 'market', office: 'market', castle: 'gate', shop: 'shop'};
export const placeIn = place => grounds[place] ?? 'forest';
// Words the shared reading does not tell apart.
export const placeFor = (sentence, place) => /\b(pasar|bazar|alun-alun)\b/i.test(sentence) ? 'town' : /\b(gerbang|benteng)\b/i.test(sentence) ? 'castle' : /\b(warung|kedai|toko|kios)(nya)?\b/i.test(sentence) ? 'shop' : place;

// Dialogue is written like a play, one line per speaker: "Ibu: Beli telur!". A line without a
// name belongs to the narrator. "[MISI BARU | Beli Telur | Kesabaran +1]" shows a notice over
// the sentence before it.
export function script(text, split) {
  const lines = [];
  for (const raw of text.split(/\n+/)) {
    let line = raw.trim(), label = null; if (!line) continue;
    line = line.replace(/\[([^\[\]|]{1,40}(?:\|[^\[\]|]{1,40}){1,2})\]/g, (_, found) => { label = found.split('|').map(s => s.trim()).join(' | ').slice(0, 60); return ' '; }).trim();
    if (!line) { if (label && lines.length) lines.at(-1).label = label; continue; }
    const found = line.match(/^(\p{L}[\p{L} .'-]{1,22}):\s+(\S.*)$/u), narrator = found && /^(narator|narrator)$/i.test(found[1]), speaker = found && !narrator ? found[1].trim() : null, said = split(found ? found[2] : line);
    said.forEach((part, i) => lines.push({text: part, speaker, label: i === said.length - 1 ? label : null}));
  }
  return lines;
}
// Who is on stage in each line. The one the story follows answers to "ia", keeps their side of
// every meeting, and people speak where they belong.
const homes = {woman: 'house', grandma: 'house', knight: 'castle', police: 'castle', merchant: 'shop'};
// What someone can do while they talk. Other verbs in a line are what they talk about.
const aloud = ['point', 'scold', 'wave', 'cheer', 'think', 'love', 'hug', 'sad', 'scared'], greeting = /\b(melambai\w*|halo|hai|dadah|salam|sampai jumpa|wav\w+|hello|goodbye)\b/i, telling = /\b(ber(kata|bicara|cerita)|bilang|menjawab|bertanya|said|says|ask\w*|tell\w*)\b/i;
const leaving = /\b(pulang|keluar|berjalan|jalan kaki|berlari|bergegas|pergi ke|walk\w*|leaves?|heads? home)\b/i;
export function dramatize(lines, steps, cast, theme = null) {
  const named = new Map(), meet = name => { const key = name.toLowerCase(); if (!named.has(key)) { const own = cast.find(p => p.name.toLowerCase() === key || p.name.toLowerCase().split(' ').includes(key)), seen = own ?? direct([name + ' berkata: halo'], [])[0].actors[0]; named.set(key, {...(seen ? {base: seen.base, ...(seen.colors ? {colors: seen.colors} : {})} : persona(theme ? guess(name) : 'traveler')), name: name[0].toUpperCase() + name.slice(1)}); } return named.get(key); };
  const speakers = lines.map(l => l.speaker && meet(l.speaker)), clear = lines.map((l, i) => { if (l.speaker) return []; const found = direct([l.text], [])[0].actors, here = theme ? cast.filter(p => new RegExp('(^|[^\\p{L}])' + p.name.replace(/[^\p{L} ]/gu, '.') + '(?!\\p{L})', 'iu').test(l.text)) : [], own = theme ? [...here.map(p => meet(p.name)), ...namesIn(l.text).filter(n => !cast.some(p => p.name.toLowerCase() === n.toLowerCase()) && !found.some(a => a.name === n)).map(meet)] : []; return own.length ? [...found.filter(a => !own.some(o => o.name === a.name) && new RegExp('\\b' + a.name + '\\b', 'i').test(l.text)), ...own].sort((x, y) => l.text.toLowerCase().indexOf(x.name.toLowerCase()) - l.text.toLowerCase().indexOf(y.name.toLowerCase())).slice(0, 2).map((a, k) => ({...a, action: k ? 'idle' : steps[i].actors[0]?.action ?? 'idle', mood: steps[i].actors[0]?.mood ?? 'calm', own: true})) : found; }), told = clear.flat()[0], rename = a => { const known = named.get(a.name?.toLowerCase()) ?? [...named.values()].find(p => p.base === a.base); return known ? {...a, name: known.name} : a; };
  const lead = rename(cast[0] ?? speakers.find(p => p?.base === 'traveler') ?? (told && {base: told.base, name: told.name}) ?? persona(theme ? 'boy' : 'traveler'));
  let place = null, spoke = null, met = null, air = null;
  return steps.map((step, i) => {
    // What people talk about does not move them, and does not change the hour. Only the narrator does.
    if (theme) { const {text, speaker} = lines[i], seen = direct([text], [])[0], hour = !speaker && (seen.time !== 'siang' || /\b(siang|hari ini|noon|today)\b/i.test(text)) ? seen.time : null, sky = !speaker && (seen.weather !== 'clear' || /\b(cerah|reda|sunny)\b/i.test(text)) ? seen.weather : null; air = {time: hour ?? air?.time ?? (speaker ? 'siang' : step.time), weather: sky ?? air?.weather ?? 'clear'}; step = {...step, ...air}; }
    const {speaker, text} = lines[i], mine = step.actors[0];
    if (speaker) {
      const who = speakers[i], was = place; place = theme ? place ?? spotIn(text) ?? spotOf(step.place === 'park' ? 'city' : step.place) : homes[who.base] ?? place ?? 'house'; if (place !== was) spoke = null;
      const other = spoke && spoke.name !== who.name ? spoke : who.name === lead.name ? null : lead; spoke = who; if (who.name !== lead.name) met = who;
      return {...step, place, actors: [{...who, action: aloud.includes(mine?.action) ? mine.action : 'talk', mood: mine?.mood ?? 'calm'}, ...(other ? [{base: other.base, name: other.name, ...(other.colors ? {colors: other.colors} : {}), action: 'idle', mood: 'calm'}] : [])]};
    }
    spoke = null; const wanted = theme ? spotIn(text) ?? (step.place === 'park' ? place ?? 'street' : spotOf(step.place)) : placeFor(text, step.place), before = i ? steps[i - 1].place : null; place = theme ? leaving.test(text) && !spotIn(text) && ['cafe', 'room', 'school', 'rooftop'].includes(place) ? 'street' : !spotIn(text) && step.place === before && place ? place : wanted : i && step.place === before && wanted === step.place && place ? place : wanted === 'park' ? 'forest' : wanted;
    const both = !clear[i].length && met && /\b(mereka|keduanya|berdua|they|both)\b/i.test(text), actors = both ? [lead, met].map(p => ({base: p.base, name: p.name, ...(p.colors ? {colors: p.colors} : {}), action: 'idle', mood: 'calm'})) : clear[i].some(a => a.own) ? clear[i].map(({own, ...a}) => rename(a)) : clear[i].length ? step.actors.map(rename) : [{base: lead.base, name: lead.name, ...(lead.colors ? {colors: lead.colors} : {}), action: mine?.action ?? 'idle', mood: mine?.mood ?? 'calm'}];
    if (theme) for (const a of actors) if (a.name !== lead.name) met = a;
    // The narrator is talking, so the person in the picture only greets or speaks when told to.
    for (const [k, a] of actors.entries()) if (a.action === 'wave' && !greeting.test(text) || a.action === 'talk' && !telling.test(text)) actors[k] = {...a, action: 'idle', mood: a.action === 'wave' ? 'calm' : a.mood};
    // Someone alone on a road is on their way.
    if (actors.length === 1 && (theme ? ['street', 'alley', 'park', 'shore', 'village'] : ['forest', 'town']).includes(place) && actors[0].action === 'idle') actors[0] = {...actors[0], action: 'walk'};
    return {...step, place, actors};
  });
}

// Marks: x, z and the way someone faces. Two people who meet stand on "one" and "two".
const marks = {
  forest: {one: [.30, -3.0, -.12], two: [-.35, -1.35, PI + .25], far: 9}, home: {one: [.05, .55, .10], two: [-.18, 2.35, PI], far: 1.55}, gate: {one: [-.30, 1.15, .04], two: [.12, 3.0, PI], far: 1.6},
  market: {one: [.40, -1.6, -.30], two: [-.85, -.25, 2.45], far: 1.9}, shop: {one: [0, -.62, .02], two: [-.10, 1.45, PI], far: 1.55},
};
const middles = {forest: [0, -3], home: [0, 1.5], gate: [0, 2.2], market: [0, -2.4]};
// How much of the frame a person fills, as metres of height at their distance.
const heights = {eyes: .36, close: .72, dutch: .82, insert: .95, ots: 1.18, medium: 1.24, pov: 1.24, low: 1.9, track: 1.5, full: 2.35, high: 2.6, back: 2.6, wide: 3.1, stage: 2.35}, lenses = {eyes: 22, close: 26, dutch: 27, insert: 28, ots: 30, medium: 30, pov: 30, low: 37, track: 32, full: 34, high: 36, back: 36, wide: 40, stage: 34}, shapes = {'9:16': 1, '1:1': .84, '16:9': .70};
const travel = {walk: 'stroll', run: 'hurry', stagger: 'stroll', fly: 'hurry'};
// Pushes and drifts of the camera, small enough to be felt rather than noticed.
const drifts = {push: [0, 0, -1], crash: [0, 0, -1.8], pull: [0, 0, 1], left: [-.7, 0, 0], right: [.7, 0, 0], rise: [0, .5, 0], sink: [0, -.4, -.5], still: [0, 0, -.35], shake: [0, 0, -.5]};

// What the hands, the eyes and the back do. from and to frame the words, in seconds.
// Hands follow the words that are said.
function say(who, text, later) {
  const has = pattern => pattern.test(text), firm = ['mother', 'seller'].includes(who);
  if (has(/\b(silakan|silahkan|mari|please|welcome)\b/i)) return 'usher';
  if (has(/\b(berhenti|stop|awas|tunggu|dilarang|jangan|halt|wait|don't)\b/i)) return firm ? 'scold' : 'stop';
  if (has(/\b(\w*ingat\w*|\w*pikir\w*|sebentar|lupa|entah|tidak tahu|think|remember|forgot)\b/i)) return 'chin';
  if (has(/\b(cari|beli|ambil|bawa|pergi|cepat|sana|lihat|buy|find|go|look)\b/i)) return firm ? 'scold' : 'point';
  if (has(/\?|\b(mana|siapa|kenapa|mengapa|berapa|bagaimana)\b/i)) return 'aside';
  if (has(/\b(aku|saya|maaf|terima kasih|sorry|thank)\b/i)) return 'heart';
  return later ? 'aside' : 'offer';
}
function perform({who, action, mood}, {from, to, speaking, seed, eggs, prize, text = '', later = false, silent = false}) {
  if (silent && action === 'talk') action = 'idle';
  const busy = !!carries[who], beat = from + .35, half = from + (to - from) * .55, out = {left: [[-3, 'hang']], look: [[-3, round(.08 * (seed % 2 ? 1 : -1)), -.03]], mood: [[-3, Object.hasOwn(moods, mood) ? mood : 'calm']]}, both = (l, r = l) => { out.left = l; if (!busy) out.right = r; };
  const hips = [[-3, 'hips']], one = g => busy ? both([[-3, 'hang'], [beat, g]]) : both(seed % 2 ? [[-3, 'hips']] : [[-3, 'hang']], [[-3, 'hang'], [beat, g]]);
  if (eggs) { out.hold = 'eggs'; if (prize) out.glow = true; both([[-3, prize || busy ? 'lift' : 'carry']]); out.look = [[-3, .12, .34], [round(half), .05, -.02]]; }
  else if (who === 'guard' && speaking && say(who, text) === 'stop' && ['angry', 'determined', 'calm', 'stern'].includes(mood)) { out.left = [[-3, 'hang'], [round(max(from - .4, -2)), 'stop'], [round(half + .3), 'hips']]; out.slant = [[-3, .34]]; out.mood = [[-3, 'stern'], [round(from), 'angry']]; }
  else if (action === 'scold') { if (busy) one('scold'); else both(hips, [[-3, 'hang'], [round(max(from - .25, -2)), 'scold'], [round(to + .2), 'hips']]); out.bow = [[-3, 0], [round(from), .06]]; }
  else if (['wave', 'cheer', 'dance', 'jump'].includes(action)) both([[-3, 'hang'], [round(beat - .2), action === 'wave' && !busy ? 'hang' : 'wave']], [[-3, 'hang'], [round(beat - .2), 'wave']]);
  else if (action === 'point') one('aside'); else if (['think', 'read'].includes(action)) one('chin'); else if (['love', 'hug', 'sad'].includes(action) || ['sad', 'love'].includes(mood)) one('heart'); else if (action === 'eat') one('cup');
  else if (['scared', 'fall', 'fight'].includes(action)) { one('stop'); out.bow = [[-3, 0], [round(beat), -.05]]; } else if (['work', 'sit', 'sleep', 'ball'].includes(action)) both([[-3, busy ? 'hang' : 'carry']]);
  else if (speaking || action === 'talk') { const g = say(who, text, later); if (who === 'elder' && g !== 'chin') both([[-3, 'chin'], [round(beat), g], [round(to + .3), 'chin']]); else if (busy) both([[-3, 'hang'], [round(beat - .15), g], [round(to + .3), 'hang']]); else both(hips, [[-3, 'hips'], [round(beat - .15), g], [round(to + .3), 'hips']]); if (who === 'guard') out.mood = [[-3, 'stern']]; }
  else if (['mother', 'seller'].includes(who)) both(hips);
  if (['sad', 'tired'].includes(mood) || ['sleep', 'sit', 'ball'].includes(action)) { out.bow = [[-3, .05], [round(beat), .14]]; out.look = [[-3, .04, .22]]; }
  // A sentence told in several shots keeps its gesture from one to the next.
  if (later && !eggs && !speaking) for (const side of ['left', 'right']) { const g = out[side]?.find(m => !['hang', 'hips'].includes(m[1])); if (g) out[side] = [[-3, g[1]], [round(half), out[side][0][1]]]; }
  if (mood === 'curious' && !eggs) out.look = [[-3, .05, 0], [round(beat), seed % 2 ? .45 : -.45, -.04], [round(to), .02, 0]];
  if (['shocked', 'scared'].includes(mood)) out.mood = [[-3, 'calm'], [round(max(from - .05, -2)), mood]];
  return out;
}
const things = /\b(telur|keranjang|belanja\w*|roti|buah|apel|jeruk)\b/i, prized = /\b(akhirnya|harta|langka|berharga|berhasil|didapat|dapat)\b/i;

// Ara can share a shot with a city extra. Place the camera relative to the
// actual rig height, including the shorter stride and eye line of a child.
export function castAra(layer, actors, shot, seconds) {
  if (actors.length > 2 && layer.cast.length === 2) {
    layer.cast.push({person: lookFor(actors[2], 'kota'), at: [0, 0, 0], mood: [[-3, actors[2].mood]], seed: 7});
  }
  const cast = layer.cast, lead = roleOf(actors[0]), scale = lead.eyes / 1.67;
  for (const [i, a] of cast.entries()) {
    const role = roleOf(actors[i], i);
    if (!role) continue;
    const {at, walk, mood, seed} = a;
    cast[i] = {who: role.id, at, ...(walk ? {walk} : {}), mood, seed};
  }
  const {at, walk} = cast[0], full = ['stage', 'full', 'wide'].includes(shot);
  if (cast.length > 1) {
    if (cast.length === 3 || full) {
      const [x, z] = stageOf(layer.place).middle;
      cast.forEach((a, i) => {
        const side = i - (cast.length - 1) / 2;
        a.at = [x + side * .78, z, -side * .34];
      });
      if (walk) {
        cast[0].at[2] = 0;
        Object.assign(walk, {from: -1.45, to: 0, t: 0});
      }
      const depth = cast.length === 3 ? 5.9 : 4.45;
      layer.camera = [{t: 0, eye: [x, 1.29, z + depth], look: [x, .9, z], fov: 34, soft: .26}];
      layer.light = {reach: 2.2};
    }
    return;
  }
  if (walk && walk.to === undefined && shot !== 'back') {
    const pace = paces[walk.pace], span = seconds * pace.len / pace.time;
    // Keep the path inside the pavement. Avoid crossing the buildings on a long take.
    at[2] = Math.sign(at[2]) * Math.min(Math.abs(at[2]), .72, 2.7 / span);
    walk.from = Math.max(-39, (-.52 * seconds + (walk.t ?? 0)) * pace.len / pace.time);
  }
  if (full) {
    const back = (shot === 'wide' ? 4.85 : 3.85) * scale;
    layer.camera = [{t: 0, of: 0, eye: [0, -.50 * scale, back], look: [0, (walk ? -.73 : -.77) * scale, 0], fov: 32, soft: .4, focus: 0}];
  } else if (shot === 'close' || shot === 'eyes') {
    const tight = shot === 'eyes', turn = at[2] + .22;
    layer.camera = [{t: 0, of: 0, eye: [1.7 * Math.sin(turn), 0, 1.7 * Math.cos(turn)], look: [0, tight ? -.015 : -.105, 0], fov: tight ? 12 : 22, soft: .85, focus: 0}];
  }
}

export function stageRealm({actors: given, part, sentence = part, place: named, shot, move, angle = 0, seed = 1, seconds, inset, frames, start = 0, said = null, spoken, speaker = null, ratio, silent, theme = null, scenery = null, time = 'siang', weather = 'clear'}) {
  // A described place has its own marks. Old names below only say how people may move there.
  if (theme) return stageTroupe({people: castRealm(given.length ? given : [{base: 'boy', name: 'Ia', action: 'walk', mood: 'calm'}], theme), part, sentence, place: named, shot, move, angle, seed, seconds, inset, start, said, spoken, speaker, ratio, silent, theme, scenery, time, weather});
  const place = placeIn(named), M = marks[place], cast_ = castRealm(given.length ? given : [{base: 'traveler', action: ['forest', 'market'].includes(place) ? 'walk' : 'idle', mood: 'calm'}]), lead = cast_[0], other = cast_[1], view = heights[shot] * shapes[ratio], fov = lenses[shot], reach = view / (2 * tan(fov * PI / 360));
  const from = (inset + (said?.[0] ?? 2)) / 30, count = part.split(/\s+/).filter(Boolean).length, to = max(from + .4, min(seconds, (inset + (said?.at(-1) ?? spoken)) / 30 + .3)), told = !!speaker && speaker === lead.name, eggs = things.test(sentence) && !['wide', 'high', 'back'].includes(shot);
  const kept = a => carries[a.who], named_ = a => ({who: a.who}), pace = place !== 'shop' && !eggs && travel[lead.action], pair = !!other && !pace && place !== 'shop' && ['wide', 'full', 'high', 'back', 'stage'].includes(shot), acting = (a, i) => perform(a, {from, to, speaking: told && !i, seed: seed + i, eggs: eggs && !i, prize: prized.test(sentence), text: part, later: start > 0, silent});
  const actor = (a, at, i) => ({...named_(a), at: at.map(round), ...(kept(a) ? {prop: kept(a)} : {}), ...acting(a, i), ...(a.dye ? {dye: a.dye} : {}), seed: (seed * 3 + i * 5) % 12}), drift = drifts[move] ?? drifts.still, soft = {eyes: .95, close: .85, dutch: .8, insert: .8, ots: .65, medium: .6, pov: .6, low: .45, track: .5, full: .35, high: .3, back: .3, wide: .2, stage: .3}[shot];
  let cast, camera, light = {};
  if (pace) {
    // Someone on the way walks toward us. Shots of one sentence go on where the last one ended.
    const {len, time} = paces[pace], speed = len / time, wide = ['wide', 'back', 'high', 'full', 'stage'].includes(shot), z0 = {forest: wide ? -12 : -6.5, market: wide ? -12 : -8, home: 1.2, gate: -4.2}[place] + speed * (start / 30), begin = z0 - len * ((inset / 30 + 2.4) / time + .55), end = z0 + speed * frames / 30, x = place === 'gate' ? 0 : place === 'home' ? .25 : 0;
    const {left, bow, look, mood} = acting(lead, 0); cast = [{...named_(lead), at: [x, 0, 0], ...(kept(lead) ? {prop: kept(lead)} : {}), walk: {from: round(max(-39, begin)), pace}, look: shot === 'close' || mood ? look : undefined, ...(pace === 'hurry' ? {bow: [[-3, .11]], breeze: 2.2} : bow ? {bow} : {}), mood, ...(lead.dye ? {dye: lead.dye} : {}), seed: (seed * 3) % 12}];
    if (left.some(m => m[1] !== 'hang') && ['wave', 'chin'].includes(left.at(-1)[1])) cast[0].left = left;
    if (wide) { const away = 3.3 * shapes[ratio], near = max(end + away, -30), aside = .30 + .1 * (angle % 2); camera = [{t: 0, eye: [round(aside), 1.50, round(near)], look: [round(aside * (1 - 7 / away)), 1.02, round(near - 7)], push: [0, .02, -.22], fov: ratio === '9:16' ? 43 : 36, soft: .18, focus: 0}]; light = {reach: 2.6}; }
    // A swinging lantern hides the face from the other side.
    else { const low = shot === 'low' || pace === 'hurry' && shot !== 'close', lit = kept(lead) === 'lantern', side = angle % 2 && !lit ? -1 : 1, d = reach * (low ? 1.25 : 1), turn = lit && angle % 2 ? .16 : .30; camera = [{t: 0, of: 0, eye: [round(side * d * turn), low ? -1.05 : -.06, round(d)], look: [round(-side * .05 * view), round(low ? -.42 : -.17 * view), 0], push: drift.map(v => round(v * .12 * d * .5)), fov, soft, focus: 0}]; }
    if (place === 'market' && wide) cast.push({who: lead.who === 'farmer' ? 'elder' : 'farmer', at: [-1.9, -5.42, .62], left: [[-3, 'offer'], [round(seconds * .5), 'wave']], look: [[-3, .3, 0]], mood: [[-3, 'happy']], seed: 5}, {who: lead.who === 'woman' ? 'seller' : 'woman', at: [1.94, -7.72, -.62], right: [[-3, 'offer'], [round(seconds * .35), 'wave']], look: [[-3, -.2, 0]], mood: [[-3, 'happy']], seed: 6});
  } else if (pair) {
    const [x, z] = middles[place]; cast = [actor(lead, [x - .54, z, 1.05], 0), actor(other, [x + .54, z + .02, -1.05], 1)]; const d = reach * 1.10; camera = [{t: 0, eye: [round(x + (angle % 2 ? -.35 : .35)), shot === 'high' ? 2.7 : 1.45, round(z + d)], look: [round(x), 1.06, round(z)], push: drift.map(v => round(v * .16)), fov, soft, focus: 0}]; light = {reach: 2.0};
  } else {
    // One face at a time. The other one answers from the opposite mark.
    const second = place === 'shop' ? lead.who !== 'seller' : place === 'gate' ? lead.who !== 'guard' && (!!other || lead.who === 'hero') : lead.who === 'hero' ? !!other || place === 'home' : other?.who === 'hero' || lead.who === 'mother' ? false : !!other && [...lead.name].reduce((n, c) => n + c.charCodeAt(0), 0) > [...other.name].reduce((n, c) => n + c.charCodeAt(0), 0), at = second ? M.two : M.one, turn = at[2], spin = [.20, -.20, .30, -.30, .12, -.12][angle % 6], d = second || place === 'shop' ? min(reach, second ? M.far : 3) : reach, zoomed = 2 * atan(view / 2 / d) * 180 / PI, a = turn + spin;
    cast = [actor(lead, at, 0)]; const forward = [sin(a), cos(a)], side = [cos(a), -sin(a)], level = {low: -.75, high: .85, eyes: 0}[shot] ?? -.02, drop = {eyes: 0, close: -.10 * view, dutch: -.10 * view, low: -.30, full: -.30 * view, wide: -.26 * view, high: -.34 * view, back: -.30 * view, stage: -.30 * view}[shot] ?? -.17 * view;
    camera = [{t: 0, of: 0, eye: [forward[0] * d, level, forward[1] * d].map(round), look: [round(-side[0] * spin * .10 * view), round(drop), round(-side[1] * spin * .10 * view)], push: [round((drift[0] * side[0] + drift[2] * forward[0]) * .07 * d), round(drift[1] * .1), round((drift[0] * side[1] + drift[2] * forward[1]) * .07 * d)], fov: round(min(60, max(18, zoomed))), soft, focus: 0}];
    if (second) light = {key: [-1.8, 1.45, -3.5], rim: [2.4, 4.2, 6], back: true}; if (['wide', 'full', 'high', 'back', 'stage'].includes(shot)) light.reach = 1.9;
  }
  // Short lines can crowd their gestures. Each keeps its place in the order, a breath apart.
  const spaced = list => { let last = -10; return list.map(([t, ...more], i) => { last = i ? max(last + .06, t) : t; return [round(min(59, last)), ...more]; }); };
  for (const a of cast) for (const k of Object.keys(a)) if (a[k] === undefined) delete a[k]; else if (['left', 'right', 'look', 'bow', 'slant', 'mood'].includes(k)) a[k] = spaced(a[k]);
  const list = part.split(/\s+/).filter(Boolean), when = i => (inset + (said?.[i] ?? 2 + spoken * i / max(1, count))) / 30, words = told && !silent ? list.slice(0, 40).map((w, i) => [0, round(min(seconds, when(i))), round(min(seconds, max(when(i) + .08, i < list.length - 1 ? min(when(i + 1), when(i) + .7) : when(i) + .45))), w.slice(0, 40)]) : [];
  return {space: 'realm', place, cast, camera, ...(Object.keys(light).length ? {light} : {}), ...(words.length ? {words} : {})};
}

// Lettering in the manner of an adventure game: a thin gold rule, a star and quiet serif words.
const gold = '#d9b36c', ink = '#efe6d2', quiet = '#cfc6b0', dark = '#08080a', desk = {'9:16': {y: 566, size: 20, width: 318, k: 1, top: 122}, '1:1': {y: 612, size: 27, width: 640, k: 1.28, top: 96}, '16:9': {y: 642, size: 31, width: 900, k: 1.42, top: 92}};
const text = (words, x, y, size, color, more = {}) => ({type: 'text', text: words, x: round(x), y: round(y), size: round(size), weight: 700, align: 'center', family: 'fable', color, stroke: '#060605', lineWidth: round(size * .10), ...more}), star = (x, y, r, more = {}) => ({type: 'path', closed: true, color: gold, x, y, points: Array.from({length: 8}, (_, i) => { const a = i * PI / 4, q = i % 2 ? r * .3 : r; return [round(sin(a) * q), round(-cos(a) * q)]; }), ...more});
const shade = (y, wide, tall, opacity) => ({type: 'circle', x: 640, y, radius: tall, sx: round(wide / tall), color: dark, glow: true, opacity});
export function letterRealm({part, silent, said, spoken, frames, ratio, at, speaker, label, card, theme = null}) {
  const soft = theme === 'imut', words_ = soft ? {family: 'grotesk', weight: 800, color: '#fffdf8', stroke: '#3a2436'} : {}, name_ = soft ? {...words_, color: '#ffc2d0'} : {};
  const base = desk[ratio], D = soft ? {...base, size: round(base.size * 1.16), y: base.y - 6} : base, nodes = [], many = part.split(/\s+/).filter(Boolean).length;
  if (!silent) for (const p of phrasesOf(part, said ?? Array.from({length: many}, (_, i) => Math.round(1 + spoken * i / many)), {ratio, end: frames + 3})) {
    const a = at(max(0, p.at - 2)), b = min(1, max(at(p.at + 2), a + .006)), c = max(b + .002, at(p.to - 3)), d = min(1, max(at(p.to), c + .004)), opacity = {keys: [[a, 0], [b, 1], ...(c < 1 && d > c ? [[c, 1], [d, 0]] : [])], ease: 'smooth'};
    nodes.push(...(soft ? [] : [shade(D.y - D.size * .3, D.width * .62, D.size * 3.2, ['*', .62, opacity])]), ...(speaker ? [text(speaker, 640, D.y - D.size * (soft ? 1.35 : 1.2), D.size * .72, gold, {opacity, ...name_, ...(soft ? {lineWidth: round(D.size * .15), gap: round(D.size * .10)} : {})})] : []), text(p.text, 640, D.y, D.size, ink, {fit: D.width, lines: 3, reveal: 1, opacity, ...words_, ...(soft ? {lineWidth: round(D.size * .22), gap: round(D.size * .17)} : {})}));
  }
  const appear = (from, more = 0) => ({keys: [[at(from + more), 0], [min(1, max(at(from + 13 + more), at(from + more) + .01)), 1]], ease: 'smooth'}), leave = until => ({keys: [[at(until - 9), 1], [min(1, max(at(until), at(until - 9) + .01)), 0]], ease: 'smooth'});
  if (label) {
    const bits = label.split('|').map(s => s.trim()).filter(Boolean), [kicker, title, note] = bits.length > 2 ? bits : bits.length === 2 ? ['MISI BARU', ...bits] : ['MISI BARU', bits[0]], k = D.k, y = D.top, from = min(10, Math.floor(frames * .2)), shown = appear(from), grow = appear(from, 2);
    nodes.push(shade(y + 24 * k, 200 * k, 84 * k, ['*', .74, shown]), ...[-1, 1].map(s => ({type: 'rect', x: 640 + (s < 0 ? -13 * k : 13 * k), y: round(y - 19 * k), w: round(140 * k), h: 1, color: gold, ...(s < 0 ? {sx: ['*', -1, grow]} : {sx: grow}), opacity: shown})), star(640, round(y - 18.5 * k), 8.4 * k, {opacity: shown}), text(kicker.toUpperCase(), 640, y + 8 * k, 16 * k, gold, {opacity: shown}), text(title, 640, y + 40 * k, min(31, 330 / max(8, title.length) * 2.05) * k, ink, {opacity: shown}), ...(note ? [text(note, 640, y + 62 * k, 14.5 * k, quiet, {opacity: appear(from, 16)})] : []));
  } else if (card) {
    const k = D.k, y = D.top + 14 * k, until = min(frames - 4, 100), opacity = ['*', appear(8), leave(until)], grow = appear(10); nodes.push(shade(y - 4 * k, 190 * k, 78 * k, ['*', .70, opacity]), ...[-35, 17].flatMap(dy => [-1, 1].map(s => ({type: 'rect', x: 640, y: round(y + dy * k), w: round(107 * k), h: .9, color: gold, sx: s < 0 ? ['*', -1, grow] : grow, opacity}))), star(640, round(y - 34.5 * k), 6.4 * k, {opacity}), text(card.toUpperCase(), 640, y + 3 * k, min(32, 330 / max(8, card.length) * 1.5) * k, ink, {track: 2.4 * k, opacity}));
  }
  return nodes;
}
export const cards = {town: 'Kota Embun', castle: 'Gerbang Kota Embun', forest: 'Hutan Kabut'};
