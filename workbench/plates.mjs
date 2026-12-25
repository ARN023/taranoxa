// Sets for the cinematic 2.5D style: which plates stand where, how the lens moves
// through them, and the quiet lettering of a science film. Numbers only. The painting
// lives in src/graph/matte.
import {motion} from './shots.mjs';
import {lookOf} from './cast.mjs';

const add = (a, b) => a === 0 ? b : b === 0 ? a : ['+', a, b], mul = (a, b) => a === 0 || b === 0 ? 0 : a === 1 ? b : b === 1 ? a : ['*', a, b], sin = a => ['sin', a];
const rect = (x, y, w, h, color, more = {}) => ({type: 'rect', x, y, w, h, color, ...more});
const text = (value, x, y, size, color, more = {}) => ({type: 'text', text: value, x, y, size, color, family: 'plex', weight: 500, ...more});

// Two temperatures for each look: the air and the light in it.
const palettes = {
  twilight: {void: '#070816', cool: '#3a3f8f', warm: '#c9785a', glow: '#a9a4e8', water: ['#07061a', '#3a3476'], leaf: ['#4f7f4a', '#c9c27a']},
  jade: {void: '#050a12', cool: '#1f6a7a', warm: '#c08a4a', glow: '#8fd8d0', water: ['#030f0e', '#1d5a50'], leaf: ['#5c7a3a', '#c2cf86']},
  polar: {void: '#050a14', cool: '#2f6aa8', warm: '#9ab4cc', glow: '#b9e2ff', water: ['#04101c', '#1f5a80'], leaf: ['#4a8a6a', '#bfe6c0']},
  ochre: {void: '#0c0806', cool: '#5a4a3a', warm: '#d8924a', glow: '#ffd9a0', water: ['#120b04', '#6a4a1e'], leaf: ['#7a8f3a', '#ecd27a']},
};
const micro = new Set(['bear', 'cell', 'drop', 'dish', 'helix', 'moss']);
// Topics with a plate of their own. at is the size of the subject in a medium shot.
const subjects = {
  galaxy: ({turn, side}) => [{type: 'galaxy', at: 205, tilt: .92 * side, rz: -.42 * side, spin: mul(.10, 't')}],
  saturn: ({side}) => [{type: 'planet', kind: 'gas', at: 88, ring: 1, tilt: .1, lean: .36, sun: -.75 * side, rise: .34, rz: -.32 * side, spin: mul(.05, 't'), color: '#e2c79a', accent: '#a8825a', warm: '#fff0d0'}],
  earth: ({side}) => [{type: 'planet', kind: 'earth', at: 130, y: 6, spin: add(2.0, mul(.045, 't')), sun: -.75 * side}],
  moon: ({side}) => [{type: 'planet', kind: 'moon', at: 132, seed: 2, sun: -1.05 * side, spin: mul(.02, 't')}],
  sun: () => [{type: 'star', at: 120, activity: .6, spin: mul(.03, 't')}],
  blackhole: ({side}) => [{type: 'hole', at: 78, tilt: .15 * side, spin: mul(.35, 't')}],
  system: ({side}) => [{type: 'star', at: 44, x: -112 * side, y: -30, corona: .8}, ...[['mars', 12, -10, 34], ['earth', 20, 52, 2], ['gas', 34, 126, 40]].map(([kind, at, x, y], i) => ({type: 'planet', kind, at, x: x * side, y, seed: i + 2, sun: -1.35 * side, spin: mul(.1, 't'), ...(kind === 'gas' ? {color: '#d9b48a', accent: '#8a4f34', warm: '#f4e6cf'} : {})}))],
  comet: ({side}) => [{type: 'rock', at: 62, x: -40 * side, y: 30, ice: .55, tail: 1, lean: side > 0 ? .62 : 2.5, spin: mul(.12, 't'), seed: 5}],
  rock: ({side}) => [{type: 'rock', at: 150, stretch: 3.4, rz: .42 * side, spin: mul(.16, 't'), sun: -.8 * side}],
  capsule: ({side}) => [{type: 'probe', at: 108, y: 44, yaw: add(.42 * side, mul(.07, sin(mul('t', .42)))), pitch: .30, sun: -.7 * side, open: {keys: [[0, 0], [.22, .02], [.78, .92], [1, 1]], ease: 'smooth'}}],
  cell: ({side}) => [{type: 'cell', at: 70, x: -150 * side, y: -150, z: 5, blur: 5, seed: 4, opacity: .8}, {type: 'cell', at: 92, x: 150 * side, y: 190, z: 3, blur: 3, seed: 8, opacity: .85}, {type: 'cell', at: 116, y: -14, guard: {keys: [[0, 0], [.18, .05], [.8, 1], [1, 1]], ease: 'smooth'}, seed: 2}],
  drop: () => [{type: 'drop', at: 114, ripple: .8, y: add(10, mul(3, sin(mul('t', 1.1))))}],
  microscope: ({side}) => [{type: 'bear', at: 118, yaw: add(+facing(.2, side).toFixed(3), mul(.08, sin(mul('t', .5)))), pitch: .62, walk: mul(1.7, 't'), bend: mul(.25, sin(mul('t', .9))), sun: -.62 * side}],
  helix: ({side}) => [{type: 'helix', at: 130, rz: .34 * side, spin: mul(.7, 't')}],
};
const homes = {galaxy: 'space', saturn: 'space', earth: 'space', moon: 'space', sun: 'space', blackhole: 'space', system: 'space', comet: 'space', rock: 'space', capsule: 'orbit', cell: 'water', drop: 'moss', microscope: 'water', helix: 'water', dish: 'lab'};
export const painted = new Set(['orbit', 'space', 'lab', 'moss', 'water']);
export const hasPlate = topic => Object.hasOwn(subjects, topic);
export const isBear = actor => !!lookOf(actor).grub;

const scale = {wide: .62, full: .86, medium: 1.12, close: 1.75, eyes: 2.5, low: 1.05, high: .82, dutch: 1.2, ots: 1.1, back: .82, pov: .8, track: 1, insert: 1.14, stage: .9};
const lens = {wide: .10, full: .18, medium: .34, close: .6, eyes: .8, insert: .3, low: .22, high: .16, dutch: .36, back: .14, track: .24};

const settled = place => [...place].reduce((n, ch) => n * 31 + ch.charCodeAt(0) >>> 0, 7) % 997;
function backdrop(place, c, {seed, side, time, shot}) {
  const night = time === 'malam', dusk = time === 'sore', dawn = time === 'pagi', sky = {type: 'cosmos', color: c.void, accent: c.cool, warm: c.warm, glow: c.glow, seed: seed % 23 + 1, z: 40, size: 360};
  switch (place) {
    case 'orbit': return {back: [{...sky, density: .22, stars: .9}, {type: 'planet', kind: 'earth', x: 640 - 150 * side, y: 850, size: 430, z: 15, blur: 1.2, spin: add(1.15, mul(.018, 't')), sun: -.62 * side, rise: .62}], front: []};
    case 'space': return {back: [{...sky, density: .5, dust: .8, band: .30}], front: []};
    // A pool of work light over a dark bench, with glass on it.
    case 'lab': return {back: [{type: 'fluid', color: '#05080c', accent: '#2b4a58', warm: '#6a5a3a', glow: '#b9d8e0', shafts: .35, web: 0, matter: .12, seed: seed % 17, z: 20, size: 360}, {type: 'dish', x: 640 - 128 * side, y: 566, size: 74, z: 4, blur: 3.4, opacity: .55, seed: 3}, {type: 'dish', x: 640, y: 392, size: 176, tilt: 1.06, z: .3}], front: []};
    case 'moss': {
      const leaf = night ? ['#1f4a44', '#6fa8a0'] : dusk ? ['#7a7a30', '#f0b85a'] : dawn ? ['#62803c', '#dcdc96'] : c.leaf, water = night ? ['#02070c', '#12303c'] : dusk ? ['#0e0a04', '#5a4416'] : dawn ? ['#0b1007', '#4c5c2c'] : ['#080d05', '#384a24'];
      return {back: [{type: 'fluid', color: water[0], accent: water[1], warm: dusk ? '#b87a34' : '#7a7a3a', glow: leaf[1], shafts: night ? .15 : .9, web: 0, matter: .45, seed: seed % 13, z: 24, size: 360}, {type: 'moss', x: 640, y: 440, size: 215, z: 12, count: 13, spread: 5, soft: 3, focus: 2, color: leaf[0], accent: leaf[1], opacity: .5, seed: seed % 9 + 5, sun: -.6 * side}, {type: 'moss', x: 640, y: 596, size: 330, z: 3.4, count: 9, spread: 2.7, soft: 1.5, focus: .8, color: leaf[0], accent: leaf[1], seed: seed % 9 + 1, sun: -.6 * side}],
        front: [{type: 'moss', x: 640 + 168 * side, y: 716, size: 330, z: -1.6, count: 3, spread: .7, soft: 2.6, focus: 0, color: leaf[0], accent: leaf[1], seed: seed % 7 + 11, sun: -.6 * side}, ...(shot === 'close' || shot === 'eyes' ? [] : [{type: 'drop', x: 640 - 128 * side, y: 402, size: 21, z: .4, ripple: .5}, {type: 'drop', x: 640 + 158 * side, y: 236, size: 12, z: 1, ripple: .4}])]};
    }
    case 'water': default: return {back: [{type: 'fluid', color: c.water[0], accent: c.water[1], warm: c.warm, glow: c.glow, seed: seed % 19 + 1, z: 22, size: 360, web: .35, shafts: .7}], front: [{type: 'dust', count: 12, z: -2, drift: .03, spark: .2, color: c.glow, accent: c.warm, opacity: .26, size: 360}]};
  }
}

// The water bear as it is: no costume, no eyebrows. It acts with its whole body.
// Head toward the lens. Facing left the turn is negative, facing right it starts from behind.
const facing = (turn, side) => side > 0 ? -turn : Math.PI + turn;
function animal(actor, {side, shot, single, angle}) {
  const view = Math.floor(angle / 2) % 3, turned = {close: .62, eyes: .82, back: 2.5, high: .25, low: .45}[shot] ?? [.42, .95, 1.28][view], tip = {high: .9, low: -.24, back: .3, close: .12, eyes: .08}[shot] ?? [.20, .10, .30][view], a = actor.action, live = {walk: 2.3, run: 4.4, cheer: 3.4, dance: 3.6, grow: 2.6, float: 1.1, sleep: .15}[a] ?? .95;
  const dry = a === 'shrink' ? 'dry' : a === 'ball' ? 1 : a === 'grow' ? ['-', 1, 'dry'] : 0;
  return {type: 'bear', at: single ? 131 : 100, x: dry === 0 ? {close: 74, eyes: 92}[shot] * side || 0 : 0, yaw: add(+facing(turned, side).toFixed(3), mul(.09, sin(mul('t', .5)))), pitch: add(tip, mul(.05, sin(mul('t', .37)))), walk: mul(live, 't'), dry, bend: mul(a === 'cheer' ? .5 : .28, sin(mul('t', .8 * Math.min(2, live)))), sun: -.62 * side,
    rz: a === 'float' ? mul(.13, sin(mul('t', .44))) : a === 'cheer' ? .16 * side : 0, y: a === 'float' ? mul(9, sin(mul('t', .7))) : dry === 0 ? 0 : 8, wet: a === 'ball' ? .1 : .6};
}

// Callouts point at real parts of a plate, in the units of the plate itself.
const parts = {
  cell: [['INTI SEL', .05, .05, .95, -1.02], ['MEMBRAN', -.86, .5, -.98, 1.12]], probe: [['RUANG SAMPEL', .12, -.3, 1.0, -1.35], ['FOIL PELINDUNG PANAS', -.60, .52, -1.5, .30]],
  galaxy: [['INTI', 0, 0, .62, -.92], ['LENGAN SPIRAL', -.5, .2, -.92, .82]], hole: [['CAKRAM GAS', 1.55, .02, 1.5, -1.7], ['BAYANGAN', -.25, .4, -1.7, 1.7]], star: [['PERMUKAAN BERGOLAK', .3, .35, .5, 1.5]],
};
export function callouts(node, most, {ink, quiet, limit}) {
  const list = parts[node?.type]?.slice(0, most);
  if (!list || typeof node.x !== 'number') return [];
  return list.flatMap(([label, px, py, tx, ty], i) => {
    const x0 = node.x + px * node.size, y0 = node.y + py * node.size, right = tx > 0, y1 = Math.min(470, Math.max(116, node.y + ty * node.size * .92)), wide = label.length * 5.35, x1 = Math.min(640 + limit, Math.max(640 - limit, node.x + tx * node.size)), end = right ? Math.max(640 - limit, Math.min(x1, 640 + limit - wide)) : Math.max(640 - limit, x1 - wide * .2), shown = {keys: [[Math.min(.9, .16 + i * .1), 0], [Math.min(.97, .3 + i * .1), 1]], ease: 'smooth'};
    return [{type: 'path', points: [[x0, y0], [end + (right ? 0 : wide), y1 + 5], [right ? end + wide : end, y1 + 5]], color: 'none', stroke: quiet, lineWidth: .8, opacity: mul(.75, shown)}, {type: 'circle', x: x0, y: y0, radius: 2, color: ink, opacity: shown}, text(label, end, y1, 8.6, ink, {opacity: shown})];
  });
}

const paper = '#f1ece0', gold = '#e8c78a', grey = '#b7c0c4';
// A header that says what kind of picture this is, so an illustration never passes for
// a photograph.
export function lettering({ratio, series = {}, kind, title, note, figure, label, from, bar, lensed}) {
  const half = {'9:16': 178, '1:1': 330, '16:9': 590}[ratio], left = 640 - half, top = ratio === '9:16' ? 78 : 44, shown = {keys: [[from, 0], [Math.min(1, from + .09), 1]], ease: 'smooth'}, tag = (series.tag || 'TARANOXA').toUpperCase(), wide = tag.length * 6.6;
  const star = {type: 'path', closed: true, color: gold, points: [[0, -7], [1.7, -1.7], [7, 0], [1.7, 1.7], [0, 7], [-1.7, 1.7], [-7, 0], [-1.7, -1.7]], x: left + 6, y: top - 4};
  const nodes = [star, text(tag, left + 18, top, 11, paper, {weight: 600, track: .3}), rect(left + 28 + wide, top - 4.4, 16, .8, gold, {opacity: .7}), text(kind, left + 51 + wide, top, 9.2, gold, {track: .5}), rect(left, top + 12, half * 2, .7, grey, {opacity: .42})];
  // The edge of an eyepiece, with its ticks.
  if (lensed) nodes.push({type: 'group', x: 640, y: 292, rz: mul(.02, 't'), children: [{type: 'circle', x: 0, y: 0, radius: half * 1.04, color: 'none', stroke: grey, lineWidth: .7, opacity: .2}, {type: 'circle', x: 0, y: 0, radius: half * 1.1, color: 'none', stroke: grey, lineWidth: .5, opacity: .1}, ...[0, 1, 2, 3].map(i => ({type: 'path', points: [[half * .99, 0], [half * 1.09, 0]], color: 'none', stroke: gold, lineWidth: .9, opacity: .42, rz: i * Math.PI / 2 + .4}))]});
  if (label) nodes.push(text(label, left, 452, 11.6, gold, {weight: 600, track: .8, opacity: shown}), ...(note ? [text(note, left, 467, 7.8, paper, {track: .4, opacity: mul(.86, shown)})] : []));
  if (bar) nodes.push(rect(left + 4, 446, bar, 1.2, paper, {opacity: shown}), rect(left + 4, 442, 1.2, 9, paper, {opacity: shown}), rect(left + 2.8 + bar, 442, 1.2, 9, paper, {opacity: shown}), text('0,1 mm', left + 4, 464, 9, paper, {opacity: shown}), text('SKALA ILUSTRASI', left + 4, 475, 6.6, gold, {opacity: shown}));
  if (figure) nodes.push(text(figure, left, top + 62, 40, paper, {family: 'grotesk', weight: 700, opacity: shown}), rect(left + 1, top + 74, 38, 1, gold, {opacity: shown}), ...(note ? [text(note, left + 1, top + 90, 8.8, gold, {track: .8, opacity: shown})] : []));
  if (title) nodes.push({...text(title, 640, top + 62, Math.min(31, half * 2.7 / Math.max(6, title.length)), paper, {family: 'grotesk', weight: 700, align: 'center', track: .6, opacity: shown})}, rect(622, top + 74, 36, 1, gold, {opacity: shown}), ...(note ? [text(note, 640, top + 90, 8.6, gold, {align: 'center', opacity: shown})] : []));
  return nodes;
}
// Captions sit on a soft band of shadow instead of an outline.
export function phrasesOf(part, said, {ratio, end}) {
  const words = part.split(/\s+/).filter(Boolean), most = {'9:16': 40, '1:1': 46, '16:9': 56}[ratio], out = [];
  let from = 0;
  words.forEach((w, i) => {
    const line = words.slice(from, i + 1).join(' '), next = words[i + 1];
    // A phrase ends at a comma, before a linking word, or when two lines are full.
    if (next && !(/[,;:.!?…]$/.test(w) && line.length > 9) && !(line.length > most * .55 && /^(yang|untuk|dan|dengan|di|ke|dari|agar|karena|saat|ketika|to|and|with|in|of|that)$/i.test(next)) && line.length + next.length < most) return;
    out.push({text: line, at: said[from]}); from = i + 1;
  });
  if (out.length > 1 && out.at(-1).text.length < 15 && out.at(-2).text.length + out.at(-1).text.length < most + 12) { const last = out.pop(); out.at(-1).text += ' ' + last.text; }
  return out.map((p, i) => ({...p, to: out[i + 1]?.at ?? end}));
}
export function subtitle(part, {ratio, y, reveal = 1, opacity, width}) {
  const size = {'9:16': 21, '1:1': 25, '16:9': 27}[ratio], long = part.length * size * .515, lines = Math.max(1, Math.ceil(long / width)), fit = Math.round(lines > 1 ? Math.min(width, Math.max(160, long / lines * 1.34)) : width), tall = lines * size * 1.14 + 13;
  return [rect(640 - width * .56, y - size - 6, width * 1.12, tall, '#060b10', {opacity: mul(.74, opacity), gradient: {line: [0, 0, width * 1.12, 0], stops: [[0, '#060b1000'], [.24, '#060b10d8'], [.76, '#060b10d8'], [1, '#060b1000']]}}),
    {type: 'text', text: part, x: 640, y, size, weight: 600, align: 'center', family: 'grotesk', color: paper, fit, lines: 4, reveal, opacity}];
}
export function closing({series = {}, at}) {
  // Frames count from the cut. Joins show a little before it, and the star is born there.
  const name = (series.name || 'TARANOXA').toUpperCase(), rise = (a, b, low = 0, high = 1) => ({keys: [[Math.min(.98, at(a)), low], [Math.min(.99, Math.max(at(b), at(a) + .01)), high]], ease: 'smooth'}), wide = Math.min(178, name.length * 21.5);
  return [{type: 'circle', x: 640, y: 288, radius: 96, sy: .52, rz: add(-.36, mul(.06, rise(-6, 70))), color: 'none', stroke: grey, lineWidth: .7, opacity: mul(.34, rise(6, 44))}, {type: 'circle', x: 726, y: 252, radius: 2, color: gold, opacity: rise(20, 46)}, {type: 'circle', x: 552, y: 330, radius: 1.5, color: paper, opacity: rise(24, 50)},
    {type: 'circle', x: 652, y: 318, radius: 250, sy: 1.25, color: '#2a6f8e', glow: true, opacity: mul(.30, rise(-15, 14))}, {type: 'circle', x: 640, y: 288, radius: 58, color: gold, glow: true, opacity: mul(.22, rise(-14, 12))},
    rect(598, 286.6, 84, 2.8, paper, {corner: 1.4, x: add(640, mul(-42, rise(-6, 16))), sx: add(.001, rise(-6, 16)), opacity: rise(-8, 2)}), rect(638.6, 288, 2.8, 62, paper, {corner: 1.4, sy: add(.001, rise(-4, 16)), opacity: rise(-6, 2)}),
    {type: 'path', closed: true, color: gold, points: [[0, -15], [3.6, -3.6], [15, 0], [3.6, 3.6], [0, 15], [-3.6, 3.6], [-15, 0], [-3.6, -3.6]], x: 640, y: 288, rz: mul(.5, ['-', 1, rise(-14, 14)]), sx: rise(-14, 6), sy: rise(-14, 6), opacity: rise(-14, -2)},
    // The name draws together as it appears.
    ...Array.from(name).map((letter, i, all) => { const x = (i - (all.length - 1) / 2) * wide / all.length * 1.06; return text(letter, add(640, mul(x, rise(-8, 30, 1.14, 1))), 402, 25, paper, {family: 'grotesk', weight: 700, align: 'center', opacity: rise(-7 + Math.abs(i - (all.length - 1) / 2) * 1.1, 10 + Math.abs(i - (all.length - 1) / 2) * 1.1)}); }),
    ...(series.line ? [text(series.line.toUpperCase(), 640, 426, 8.6, gold, {align: 'center', track: .8, opacity: rise(6, 26)})] : [])];
}

const mood_ = {sad: {exposure: .84, warmth: -.35, saturation: .82}, scared: {exposure: .72, warmth: -.45, saturation: .78, vignette: .55}, tired: {exposure: .86, saturation: .82}, worried: {exposure: .88, warmth: -.2}, happy: {exposure: 1.1, warmth: .18}, love: {exposure: 1.05, warmth: .3}, proud: {exposure: 1.1, warmth: .22}, determined: {exposure: 1, warmth: .12}, angry: {exposure: .92, warmth: .35, contrast: 1.14}, shocked: {exposure: 1.12, contrast: 1.14}};
export const gradeFor = (mood, heat) => { const m = mood_[mood] ?? {}; return {bloom: .42, contrast: 1.09, vignette: .48 + heat * .16, grain: .34, ...m, exposure: +((m.exposure ?? 1) * .86).toFixed(3), saturation: +((m.saturation ?? 1) * .82).toFixed(3)}; };

// One shot. Returns the matte layer, the main plate for callouts, and what is left to draw.
export function painting({place, look, time, shot, move, angle, actors, topic, seen, seed, mood, heat, ratio, year, drawn = false}) {
  const c = palettes[look] ?? palettes.jade, side = angle % 2 ? -1 : 1, bears = topic || drawn ? [] : actors.filter(isBear), people = topic ? [] : actors.filter(a => drawn || !isBear(a)), home = topic ? painted.has(place) && !(micro.has(subjects[topic]?.({side, turn: 0})[0].type) && ['space', 'orbit'].includes(place)) ? place : homes[topic] ?? 'space' : place;
  // A specimen fills its own frame, so the bench gives way to clear water.
  const set = topic && home === 'lab' && topic !== 'dish' ? 'water' : home, M = motion(move, shot, seen), k = (scale[shot] ?? 1) * {'9:16': 1, '1:1': 1.12, '16:9': 1.22}[ratio], {back, front} = backdrop(set, c, {seed: settled(set), side, time, shot});
  const list = topic ? subjects[topic]({side, turn: angle}) : bears.map((a, i) => ({...animal(a, {side, shot, angle, single: bears.length < 2 && !people.length}), ...(bears.length > 1 ? {x: (i ? 92 : -92) * side} : people.length ? {x: -84 * side} : {})}));
  if (topic === 'drop' && actors.some(isBear)) list.push({type: 'bear', at: 58, y: 8, rz: mul(.1, sin(mul('t', .8))), yaw: +facing(.4, side).toFixed(3), pitch: .2, walk: mul(2.4, 't'), dry: ['-', 1, 'dry'], sun: -.62 * side});
  if (year && set === 'orbit') list.push({type: 'probe', at: 92, x: 62 * side, y: -22, yaw: add(.5 * side, mul(.05, 't')), pitch: .26, sun: -.7 * side});
  const off = shot === 'wide' ? 34 * side : 0, base = topic ? 278 : set === 'moss' ? 300 : set === 'lab' ? 338 : 288, grounded = set === 'lab';
  const placed = list.map(({at, x = 0, y = 0, ...node}) => ({...node, ...(grounded && node.type === 'bear' ? {floor: .9} : {}), size: +(at * k * (grounded && node.type === 'bear' ? .86 : 1)).toFixed(2), x: +(640 + off + x * Math.min(1.25, k)).toFixed(2), y: typeof y === 'number' ? +(base + y * Math.min(1.25, k)).toFixed(2) : add(base, y)}));
  // Objects in front would hide a subject held close.
  const near = ['close', 'eyes'].includes(shot) ? front.filter(n => n.type === 'dust') : topic === 'drop' ? [] : front;
  const nodes = [...back, ...placed, ...near].slice(0, 16), cant = shot === 'dutch' ? .09 : 0;
  return {layer: {space: 'matte', view: {x: mul(-1, M.dx), y: mul(-1, M.dy), zoom: M.zoom, roll: add(typeof M.roll === 'number' ? 0 : M.roll, cant), focus: 0, aperture: lens[shot] ?? .25}, grade: gradeFor(mood, heat), nodes}, main: topic ? placed.findLast(n => n.type === subjects[topic]({side, turn: 0}).at(-1).type) : placed.at(-1), people, set, look: c, side};
}
export const kinds = {galaxy: 'ILUSTRASI ILMIAH', capsule: 'REKONSTRUKSI', cell: 'ILUSTRASI MEKANISME', drop: 'ILUSTRASI', microscope: 'DI BAWAH LENSA', helix: 'ILUSTRASI MEKANISME', blackhole: 'SIMULASI ARTISTIK', system: 'SKEMA'};
