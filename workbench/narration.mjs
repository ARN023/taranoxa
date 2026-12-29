// Narration in, scenes out. No model and no network: sentences are split, topics
// are recognised from a small Indonesian and English vocabulary, and every scene is
// ordinary graph/1 data that the studio can edit afterwards.
import {artDirection, looks} from '../src/graph/direction.js';
import {cues} from './acting.mjs';
import {createCompiler} from '../src/graph/compiler.js';
import {validateScene} from '../src/scene/spec.js';
import {readCast, characters, direct, isPlace, tells, together, verbIn, persona, readActors, times, weathers} from './cast.mjs';
import {badge, formats, flatArt, recording, styleOf} from './styles.mjs';
import {film2d, film3d} from './staging.mjs';
import {callouts, closing, hasPlate, isBear, kinds, lettering, painted, painting, phrasesOf, subtitle} from './plates.mjs';
import {sentences, spokenText, weight} from './speech.mjs';
import {plainAra} from './dialogue.mjs';
import {roleOf} from '../src/realm/roster.js';
import {planAra, blockAra} from './ara-director.mjs';
import {directAra, includeAra} from './ara.mjs';
import {cards, castAra, letterRealm, stageRealm} from './realm.mjs';
import {coloursOf, code, dressCast, kinds as settings, readScenery} from './wardrobe.mjs';
import {insideOf, isSpot, standIn, worldOf} from './spots.mjs';
import {readStory, script} from './story.mjs';
import {direct as shoot, handle, joins, motion, moves, shots} from './shots.mjs';

// Plane units. drawPlane covers the surface, so a tall frame shows only the middle.
export const layouts = {
  '9:16': {width: 300, size: 32, caption: 512, centre: 270, scale: 1, distance: 10, lift: 1.15},
  '1:1': {width: 610, size: 38, caption: 574, centre: 285, scale: 1.2, distance: 8, lift: .95},
  '16:9': {width: 960, size: 42, caption: 606, centre: 290, scale: 1.3, distance: 8, lift: .9},
};
export const maxSeconds = 60, maxLength = 1500;

// Order matters: the first topic with the best score wins.
const topics = [
  ['brand', 'taranoxa'],
  ['capsule', 'satelit satellite kapsul wahana orbit mengorbit capsule probe'],
  ['microscope', 'mikroskop milimeter mikroskopis microscope millimeter'],
  ['cell', 'sel sel-sel protein membran cell cells'],
  ['drop', 'air tetes tetesan embun water drop dew'],
  ['system', 'tata-surya solar-system'],
  ['saturn', 'saturnus saturn cincin ring rings planet planets'],
  ['blackhole', 'lubang-hitam black-hole singularitas gravitasi gravity'],
  ['galaxy', 'galaksi galaxy semesta universe bintang star stars nebula angkasa antariksa space kosmos'],
  ['earth', 'bumi earth dunia world benua global negara'],
  ['moon', 'bulan moon lunar purnama'],
  ['flower', 'bunga mawar melati flower flowers rose'],
  ['letter', 'surat amplop pesan letter message'],
  ['cake', 'kue kuenya roti cake bread'],
  ['gift', 'hadiah kado gift present'],
  ['key', 'kunci key'],
  ['lamp', 'cahaya lampu lilin lentera senter light lantern candle'],
  ['fire', 'api asap kebakaran gosong terbakar fire smoke'],
  ['photo', 'foto lukisan kenangan photo picture'],
  ['phone', 'telepon ponsel hp phone'],
  ['boat', 'kapal perahu boat ship'],
  ['umbrella', 'payung umbrella'],
  ['treasure', 'harta-karun harta peti emas treasure gold'],
  ['sun', 'matahari sun solar panas heat energi energy'],
  ['helix', 'dna gen gene genetik virus bakteri biologi molekul'],
  ['ocean', 'laut samudra ocean sea ombak wave waves sungai danau ikan paus'],
  ['rain', 'hujan rain badai storm awan cuaca salju banjir'],
  ['mountain', 'gunung mountain bukit vulkan lembah puncak'],
  ['character', 'kamu aku kita orang manusia anak teman people you human cerita kisah hewan kelinci'],
  ['forest', 'hutan forest pohon tree trees alam nature daun tanaman kebun'],
  ['city', 'kota city gedung building rumah jalan jakarta bisnis business kantor toko'],
  ['growth', 'naik turun tumbuh pertumbuhan growth meningkat uang money harga price untung profit jualan penjualan sales persen percent grafik data angka statistik'],
  ['clock', 'waktu time jam detik menit hari bulan-lalu tahun year cepat lambat sejarah history dulu sekarang'],
  ['network', 'jaringan network internet ai komputer computer teknologi technology digital robot kode code aplikasi app media sosial'],
  ['idea', 'ide idea tips trik rahasia secret belajar learn cara solusi pikir otak brain'],
  ['heart', 'cinta love hati heart sehat health sayang bahagia happy jantung'],
  ['rocket', 'roket rocket terbang fly meluncur launch misi mission mulai start sukses success'],
].map(([name, words]) => ({name, words: words.split(' ')}));
// Things a shot can show on their own, by the name the studio gives them.
export const inserts = Object.entries({capsule: 'Satelit', microscope: 'Mikroskop', cell: 'Sel', drop: 'Tetes air', helix: 'DNA', earth: 'Bumi', moon: 'Bulan', sun: 'Matahari', saturn: 'Saturnus', system: 'Tata surya', galaxy: 'Galaksi', blackhole: 'Lubang hitam', rocket: 'Roket', flower: 'Bunga', letter: 'Surat', cake: 'Kue', gift: 'Hadiah', key: 'Kunci', lamp: 'Lentera', fire: 'Api', photo: 'Foto', phone: 'Ponsel',
  boat: 'Perahu', umbrella: 'Payung', treasure: 'Peti harta', heart: 'Hati', clock: 'Jam', idea: 'Ide', network: 'Jaringan', growth: 'Grafik naik', question: 'Tanda tanya', brand: 'Bintang TARANOXA'}).map(([id, name]) => ({id, name}));
export const concepts = [...topics.map(t => t.name), 'number', 'question', 'nova'];

const tokens = sentence => sentence.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu) ?? [];
const stem = word => word.replace(/(nya|lah|kah|pun)$/, '');

export function understand(sentence) {
  const words = tokens(sentence), stems = words.map(stem), joined = '-' + words.join('-') + '-';
  let best = {concept: 'nova', score: 0, word: ''};
  for (const {name, words: known} of topics) {
    let score = 0, word = '';
    for (const key of known) {
      const phrase = key.includes('-');
      const hit = phrase ? joined.includes('-' + key + '-') : words.find((w, i) => w === key || stems[i] === key);
      if (hit) { score += phrase ? 3 : 1; word ||= phrase ? key.split('-').at(-1) : hit; }
    }
    if (score > best.score) best = {concept: name, score, word};
  }
  const figure = sentence.match(/\d+(?:[.,]\d+)*(?:\s?(?:%|persen|ribu|juta|miliar|triliun|kali|x))?/i)?.[0].trim();
  if (!best.score) {
    if (figure) best = {concept: 'number', score: 1, word: figure.split(/\s/)[0]};
    else if (sentence.trim().endsWith('?')) best = {concept: 'question', score: 1, word: ''};
    else best.word = [...words].sort((a, b) => b.length - a.length)[0] ?? '';
  }
  return {concept: best.concept, keyword: best.word, figure};
}

// Sentences, then clauses, so that one scene carries one short thought.
export function split(text) {
  if (typeof text !== 'string') throw Error('Tulis narasinya dulu.');
  const clean = text.replace(/[{}<>\x00-\x09\x0b-\x1f]/g, ' ').trim();
  if (!clean) throw Error('Tulis narasinya dulu.');
  if (clean.length > maxLength) throw Error('Narasi maksimal ' + maxLength + ' karakter (sekitar satu menit).');
  const parts = [];
  for (const sentence of clean.split(/(?<=[.!?…])\s+|\n+/)) {
    let words = sentence.trim().split(/\s+/).filter(Boolean);
    while (words.length > 16) {
      let cut = 0;
      for (let i = 6; i < 16; i++) if (/[,;:]$/.test(words[i]) ||
        /^(dan|tetapi|tapi|karena|sehingga|yang|lalu|and|but|because|so)$/i.test(words[i + 1] ?? '')) cut = i + 1;
      cut ||= 13;
      parts.push(words.slice(0, cut).join(' '));
      words = words.slice(cut);
    }
    if (!words.length) continue;
    const part = words.join(' ');
    // A stray word or two reads better attached to the line before it.
    if (words.length < 3 && parts.length && (parts.at(-1) + ' ' + part).split(' ').length <= 16 && !/[.!?…]$/.test(parts.at(-1)))
      parts[parts.length - 1] += ' ' + part;
    else parts.push(part);
  }
  return parts.map(p => p.slice(0, 200));
}

// A word or two in a conversation is over sooner than a sentence of the narrator.
export function durations(parts, {talk = false} = {}) {
  const least = p => talk && p.split(/\s+/).length < 3 ? 1.5 : 2, seconds = parts.map(p => Math.min(9, Math.max(least(p), Math.round(p.split(/\s+/).length / 2.6 + .8))));
  let total = seconds.reduce((a, b) => a + b, 0);
  while (total > maxSeconds) {
    const longest = seconds.indexOf(Math.max(...seconds));
    if (seconds[longest] <= 2) { const next = talk ? seconds.findLastIndex(s => s > 1.5) : -1; if (next >= 0) { seconds[next] -= .5; total -= .5; continue; } throw Error('Narasi terlalu panjang untuk satu video ' + maxSeconds + ' detik.'); }
    seconds[longest]--; total--;
  }
  return seconds;
}

const mul = (a, b) => ['*', a, b], add = (a, b) => ['+', a, b];
const sub_ = (a, b) => ['-', a, b];
const sin = x => ['sin', x], cos = x => ['cos', x];
const tau = Math.PI * 2;
const circle = (x, y, radius, color, more = {}) => ({type: 'circle', x, y, radius, color, ...more});
const rect = (x, y, w, h, color, more = {}) => ({type: 'rect', x, y, w, h, color, ...more});
const path = (points, color, more = {}) => ({type: 'path', points, color, ...more});
const stroke = (points, color, lineWidth, more = {}) => path(points, 'none', {stroke: color, lineWidth, ...more});
const many = (count, make) => Array.from({length: count}, (_, i) => make(i));
const ball = (radius, color, more = {}) => ({type: 'sphere', radius, color, roughness: .55, ...more});
const lights = c => [
  {type: 'ambient', color: c.ink, intensity: 1.1},
  {type: 'directional', color: c.key, x: -5, y: 6, z: 6, intensity: 3},
  {type: 'directional', color: c.rim, x: 5, y: 2, z: -5, intensity: 3.2},
];

// Each entry returns either {solid} for a 3D world or {flat} for a 2D drawing.
// Solids sit around the origin within a radius of about 1.7.
const art = {
  brand: () => ({flat: [circle(0, -10, 250, '#ffd589', {glow: true, opacity: add(.4, mul(.12, sin(mul('t', 1.6))))}), {type: 'group', y: -10, rz: ['-', 0, mul(.5, ['-', 1, 'enter'])], children: [path([[0, -150], [35, -38], [147, -3], [35, 32], [0, 144], [-35, 32], [-147, -3], [-35, -38]], '#ffd589', {closed: true}), path([[0, -150], [35, -38], [147, -3], [0, -3]], '#fff0c8', {closed: true, opacity: .55})]}, ...many(3, i => circle(0, -10, add(170, mul(26 + i * 20, 'enter')), 'none', {stroke: '#ffd589', lineWidth: 2, opacity: .4 - i * .1}))]}),
  capsule: () => ({flat: [{type: 'group', rz: add(-.16, mul(.05, sin(mul('t', .9)))), children: [...[-1, 1].flatMap(k => [rect(k * 92 - 34, -8, 68, 14, '#aab4c4'), rect(k * 158 - 52, -52, 104, 100, '#2f5fb0', {corner: 6}), ...[-26, 0, 26].map(v => rect(k * 158 + v - 2, -52, 4, 100, '#9fc4ff')), rect(k * 158 - 52, -4, 104, 4, '#9fc4ff')]), path([[-62, 96], [-78, -10, -46, -104, 0, -124], [46, -104, 78, -10, 62, 96]], '#eef2f7', {closed: true}), path([[-62, 96], [62, 96], [50, 122], [-50, 122]], '#7f8aa0', {closed: true}), circle(0, -30, 31, '#23304a'), circle(0, -30, 24, '#7fd0ff'), circle(-8, -38, 7, '#ffffff', {opacity: .8}), rect(-50, 34, 100, 9, '#ff7a59', {corner: 4})]}, ...many(9, i => circle(-190 + (i * 97) % 380, -140 + (i * 71) % 270, 2.6 + i % 3, '#ffffff', {opacity: add(.55, mul(.4, sin(add(mul('t', 2), i))))}))]}),
  microscope: () => ({flat: [circle(20, -6, 190, '#5fe0d0', {glow: true, opacity: .4}), rect(-104, 104, 208, 24, '#3b4256', {corner: 11}), path([[-70, 108], [-118, 20, -96, -92, -18, -104], [-20, -74], [-74, -62, -84, 24, -40, 108]], '#4a5570', {closed: true}), {type: 'group', x: 8, y: -44, rz: .24, children: [rect(-25, -92, 50, 130, '#eef2f7', {corner: 10}), rect(-31, -118, 62, 34, '#3b4256', {corner: 9}), rect(-17, 36, 34, 32, '#8a93a5', {corner: 5})]}, rect(-58, 52, 132, 13, '#6a7690', {corner: 5}), circle(20, 46, add(13, mul(2, sin(mul('t', 3)))), '#7ff0dc', {glow: true}), circle(20, 47, 6, '#ffb870'), circle(-62, 66, 16, '#ffd589')]}),
  cell: () => ({flat: [circle(0, 0, 205, '#5fe0d0', {glow: true, opacity: .4}), ...many(16, i => ({type: 'group', rz: add(i * tau / 16, mul('t', .18)), children: [path([[-15, -166], [0, -150], [15, -166], [10, -132], [-10, -132]], i % 2 ? '#ffb05a' : '#ffd589', {closed: true}), circle(0, -130, 10, i % 2 ? '#ff9a4a' : '#ffc46a')]})),
    circle(0, 0, add(118, mul(4, sin(mul('t', 1.8)))), '#2f8f96'), circle(0, 0, add(108, mul(4, sin(mul('t', 1.8)))), '#7fe0d4', {opacity: .75}), ...many(7, i => circle(mul(64, cos(add(mul('t', .3), i * tau / 7))), mul(58, sin(add(mul('t', .3), i * tau / 7))), 9 + i % 3 * 4, ['#ff9fb8', '#ffe08a', '#a8b8ff'][i % 3], {opacity: .9})), circle(6, -4, 38, '#7a5ac8'), circle(-4, -14, 13, '#b9a4f0'), circle(-52, -58, 17, '#ffffff', {opacity: .45})]}),
  drop: () => ({flat: [circle(0, 6, 200, '#8fe0ff', {glow: true, opacity: .5}), {type: 'group', sy: add(1, mul(.03, sin(mul('t', 3.4)))), sx: sub_(1, mul(.03, sin(mul('t', 3.4)))), children: [path([[0, -160], [28, -92, 104, -30, 104, 44], [104, 104, 56, 142, 0, 142], [-56, 142, -104, 104, -104, 44], [-104, -30, -28, -92, 0, -160]], '#3fa9e0', {closed: true}), path([[0, -118], [22, -66, 78, -14, 78, 44], [78, 88, 42, 116, 0, 116], [-42, 116, -78, 88, -78, 44], [-78, -14, -22, -66, 0, -118]], '#8fdcff', {closed: true, opacity: .6}), path([[-56, 34], [-54, -4, -34, -30, -20, -48], [-32, -8, -38, 18, -34, 58]], '#ffffff', {closed: true, opacity: .8}), circle(-34, 84, 9, '#ffffff', {opacity: .8})]}, ...many(3, i => ({type: 'group', y: 166, sx: add(.6 + i * .3, mul(.12, sin(add(mul('t', 2), i)))), sy: .24, children: [circle(0, 0, 120, 'none', {stroke: '#bfeeff', lineWidth: 5, opacity: .7 - i * .2})]}))]}),
  flower: c => ({flat: [circle(0, -30, 170, '#ffd0dc', {glow: true, opacity: .5}), stroke([[0, 130], [10, 60, -14, 20, 0, -30]], '#4f9a52', 13), path([[2, 74], [60, 20, 98, 40, 104, 66], [70, 92, 30, 96, 2, 74]], '#62b565', {closed: true}), {type: 'group', y: -46, rz: mul(.06, sin(mul('t', 1.4))), children: [...many(7, i => ({type: 'group', rz: i * tau / 7, children: [path([[0, 0], [-44, -34, -34, -96, 0, -104], [34, -96, 44, -34, 0, 0]], i % 2 ? '#ff7f9f' : '#ff96b0', {closed: true})]})), circle(0, 0, 27, '#ffd75e'), circle(-6, -6, 9, '#fff0b0')]}]}),
  letter: () => ({flat: [{type: 'group', rz: -.06, children: [rect(-150, -88, 300, 196, '#f7ecd6', {corner: 10}), path([[-150, -80], [0, 34], [150, -80]], '#ead8b6', {closed: true}), stroke([[-148, -80], [0, 34], [148, -80]], '#c9a878', 6), circle(0, 24, 31, '#c8433f'), {type: 'text', text: '♥', x: 0, y: 37, size: 36, weight: 800, align: 'center', color: '#ffd9d0'}]}]}),
  cake: () => ({flat: [circle(0, -90, 130, '#ffe0a0', {glow: true, opacity: .6}), rect(-140, 104, 280, 16, '#d8dee8', {corner: 8}), rect(-116, 10, 232, 98, '#e8a26a', {corner: 12}), path([[-122, 16], [-122, -26, 122, -26, 122, 16], [122, 44], [96, 72, 70, 30, 44, 44], [16, 66, -8, 34, -34, 46], [-60, 66, -92, 30, -122, 44]], '#fff2ec', {closed: true}), ...[-60, 0, 60].flatMap(x => [rect(x - 6, -78, 12, 62, '#7fc4e8', {corner: 4}), path([[x, -122], [x + 13, -98, x + 9, -84, x, -82], [x - 9, -84, x - 13, -98, x, -122]], '#ffb52e', {closed: true, sy: 1})]), ...[-86, -30, 28, 84].map(x => circle(x, 4, 9, '#e8503f'))]}),
  gift: () => ({flat: [rect(-108, -30, 216, 144, '#e85a6a', {corner: 8}), rect(-122, -66, 244, 44, '#f27a86', {corner: 8}), rect(-18, -66, 36, 180, '#ffe08a'), path([[0, -66], [-60, -140, -118, -96, 0, -66]], '#ffe08a', {closed: true}), path([[0, -66], [60, -140, 118, -96, 0, -66]], '#ffe08a', {closed: true}), circle(0, -70, 15, '#ffc83d')]}),
  key: () => ({flat: [circle(0, 0, 160, '#ffe9a8', {glow: true, opacity: .45}), {type: 'group', rz: add(-.5, mul(.05, sin(mul('t', 1.6)))), children: [circle(-78, 0, 50, 'none', {stroke: '#e8b43a', lineWidth: 24}), rect(-30, -12, 168, 24, '#e8b43a', {corner: 6}), rect(86, 8, 18, 40, '#e8b43a', {corner: 4}), rect(116, 8, 18, 30, '#e8b43a', {corner: 4})]}]}),
  lamp: () => ({flat: [circle(0, 0, 215, '#ffd98a', {glow: true, opacity: add(.7, mul(.12, sin(mul('t', 7))))}), stroke([[-34, -118], [-30, -156, 30, -156, 34, -118]], '#5a4a44', 9), rect(-52, -120, 104, 22, '#5a4a44', {corner: 7}), rect(-46, -100, 92, 152, '#ffe9b0', {corner: 12, opacity: .8}), path([[0, -62], [26, -16, 20, 18, 0, 22], [-20, 18, -26, -16, 0, -62]], '#ff9a2e', {closed: true}), path([[0, -26], [13, -2, 10, 14, 0, 16], [-10, 14, -13, -2, 0, -26]], '#fff2b8', {closed: true}), rect(-58, 50, 116, 28, '#5a4a44', {corner: 7}), ...[-46, 38].map(x => rect(x, -100, 8, 152, '#5a4a44'))]}),
  fire: () => ({flat: [...many(5, i => circle(add(-50 + i * 26, mul(14, sin(add('t', i)))), ['-', -60, ['mod', add(mul('t', 46), i * 31), 130]], 34 + i * 5, '#4a4650', {opacity: .45})), ...[[-58, .8, 0], [0, 1.2, 1], [58, .85, 2]].map(([x, k, i]) => ({type: 'group', x, y: 110, sx: k, sy: mul(k, add(1, mul(.09, sin(add(mul('t', 11), i * 2))))), children: [path([[0, 0], [-70, -20, -50, -110, 0, -178], [50, -110, 70, -20, 0, 0]], '#ff7a2a', {closed: true}), path([[0, 0], [-38, -14, -26, -66, 0, -104], [26, -66, 38, -14, 0, 0]], '#ffd75e', {closed: true})]}))]}),
  photo: () => ({flat: [{type: 'group', rz: .05, children: [rect(-116, -128, 232, 268, '#fdf8ea', {corner: 6}), rect(-98, -110, 196, 176, '#9fd3ee'), circle(48, -66, 23, '#ffe08a'), path([[-98, 66], [-40, -20], [10, 36], [44, 4], [98, 66]], '#6fae6a', {closed: true}), circle(-26, 4, 17, '#e3ac7d'), rect(-44, 20, 36, 46, '#e8503f', {corner: 10}), circle(22, 14, 14, '#f2d0b0'), rect(6, 28, 32, 38, '#4d8fd1', {corner: 9})]}]}),
  phone: () => ({flat: [{type: 'group', rz: mul(.05, sin(mul('t', 34))), children: [rect(-74, -138, 148, 276, '#23242e', {corner: 24}), rect(-62, -116, 124, 226, '#8fe0ff', {corner: 8}), circle(0, -18, 40, '#4fcf6a'), path([[-15, -34], [-2, -28], [-8, -12], [8, 2], [18, -6], [22, 8], [6, 14, -22, -12, -15, -34]], '#ffffff', {closed: true})]}, ...[-1, 1].flatMap(k => [0, 1].map(i => stroke([[k * (96 + i * 26), -50], [k * (112 + i * 30), 0, k * (112 + i * 30), 0, k * (96 + i * 26), 50]], '#ffd75e', 8, {opacity: ['max', 0, sin(add(mul('t', 8), -i))]})))]}),
  boat: c => ({flat: [{type: 'group', rz: mul(.05, sin(mul('t', 1.3))), children: [rect(-5, -150, 10, 196, '#7a4b32'), path([[8, -146], [120, 14], [8, 22]], '#fff6e6', {closed: true}), path([[-10, -118], [-86, 18], [-10, 22]], '#ff9a76', {closed: true}), path([[-140, 40], [140, 40], [96, 104], [-96, 104]], '#a85a3a', {closed: true}), rect(-140, 36, 280, 14, '#c98a57', {corner: 5})]}, ...[0, 1].map(r => stroke(many(27, i => [-190 + i * 14.6, 108 + r * 24 + Math.sin(i * .6 + r) * 8]), r ? c.water : '#5fb8dc', 11, {x: mul(14, sin(add(mul('t', 1.4), r)))}))]}),
  umbrella: () => ({flat: [stroke([[0, -80], [0, 96], [0, 134, 46, 134, 46, 100]], '#7a4b32', 11), path([[-160, 0], [-150, -130, 150, -130, 160, 0], [136, -24, 116, -24, 80, 0], [56, -24, 26, -24, 0, 0], [-26, -24, -56, -24, -80, 0], [-116, -24, -136, -24, -160, 0]], '#e8433f', {closed: true}), ...[-80, 0, 80].map(x => stroke([[x, 0], [x * .7, -60, x * .3, -96, 0, -112]], '#b82f30', 5)), circle(0, -114, 8, '#7a4b32')]}),
  treasure: () => ({flat: [circle(0, -60, 190, '#ffe08a', {glow: true, opacity: add(.6, mul(.15, sin(mul('t', 3))))}), path([[-126, -28], [-118, -124, 118, -124, 126, -28]], '#8a5a34', {closed: true}), ...many(11, i => circle(-92 + i * 18.4, -18 - (i % 3) * 12, 17, i % 2 ? '#ffd23f' : '#ffb52e')), rect(-126, -6, 252, 116, '#a86c40', {corner: 8}), rect(-126, 22, 252, 15, '#6d4630'), rect(-20, -12, 40, 50, '#ffd75e', {corner: 6}), circle(0, 10, 7, '#6d4630')]}),
  saturn: c => ({materials: {gas: {color: '#f0c58c', texture: {type: 'mineral', tile: [2, 5], accent: '#b9805a'}, roughness: .8}},
    solid: [{type: 'group', rx: .42, rz: -.18, children: [
      ball(1, c.accent, {material: 'gas', ry: mul('t', .25)}),
      {type: 'torus', radius: 1.5, tube: .11, rx: Math.PI / 2, sz: .22, color: '#e7cfa6', roughness: .6},
      {type: 'torus', radius: 1.76, tube: .05, rx: Math.PI / 2, sz: .22, color: c.rim, roughness: .6},
      ball(.11, c.ink, {x: mul(1.88, cos(mul('t', .9))), z: mul(1.88, sin(mul('t', .9)))}),
    ]}]}),
  earth: c => ({materials: {sea: {color: '#ffffff', texture: {type: 'oceanic', seed: 9}, roughness: .76}},
    solid: [ball(1.45, '#3f8fd0', {material: 'sea', ry: mul('t', .5), rz: .3}),
      ball(.16, c.ink, {x: mul(2, cos(mul('t', 1.1))), y: .35, z: mul(2, sin(mul('t', 1.1)))})]}),
  moon: () => ({materials: {dust: {color: '#e7e6e1', texture: {type: 'crater', seed: 13}, roughness: .92}},
    solid: [ball(1.45, '#d9d6cc', {material: 'dust', ry: mul('t', .3)})]}),
  sun: () => ({materials: {plasma: {color: '#ffb045', texture: {type: 'plasma', tile: [3, 2], accent: '#361905'}, emissive: '#fc5708', roughness: .9}},
    solid: [ball(1.35, '#ffb045', {material: 'plasma', ry: mul('t', .35)}),
      {type: 'torus', radius: 1.72, tube: .02, color: '#ffcf7a', unlit: true, rx: 1.2, ry: mul('t', .6)}]}),
  blackhole: c => ({solid: [{type: 'group', rx: .35, rz: -.2, children: [
    ball(.82, '#000000', {roughness: 1, unlit: true}),
    ...[['#ffd08a', 1.05, .09], ['#ff8a5c', 1.34, .06], [c.rim, 1.68, .035]].map(([color, radius, tube], i) =>
      ({type: 'torus', radius, tube, color, unlit: true, rx: Math.PI / 2, ry: mul('t', .2 + i * .1)})),
    ball(.06, c.ink, {repeat: 30, unlit: true, x: mul(1.5, cos(add(mul('i', .21), 'spin'))), z: mul(1.5, sin(add(mul('i', .21), 'spin')))}),
  ]}]}),
  system: c => ({solid: [{type: 'group', rx: .55, children: [
    ball(.45, c.accent, {emissive: '#b85e12'}),
    ...[[.78, .13, '#8fd3ff', 1.7], [1.15, .18, '#ff9a76', 1.1], [1.52, .22, c.leaf, .7]].flatMap(([r, size, color, speed], i) => [
      {type: 'torus', radius: r, tube: .008, color: c.mist, unlit: true, rx: Math.PI / 2},
      ball(size, color, {x: mul(r, cos(add(mul('t', speed), i * 2))), z: mul(r, sin(add(mul('t', speed), i * 2)))}),
    ]),
  ]}]}),
  helix: c => ({solid: [{type: 'group', ry: mul('t', .8), rz: .18, children: [
    ...[0, Math.PI].map((phase, strand) => ball(.14, strand ? c.accent : c.rim, {repeat: 22,
      x: mul(.85, cos(add(mul('i', .55), phase))), y: ['-', mul('i', .16), 1.7], z: mul(.85, sin(add(mul('i', .55), phase)))})),
    {type: 'box', repeat: 11, w: 1.6, h: .035, d: .035, color: c.ink, y: ['-', mul('i', .32), 1.7], ry: ['-', 0, mul('i', 1.1)]},
  ]}]}),
  nova: c => ({solid: [
    {type: 'icosahedron', radius: 1.05, color: c.accent, metalness: .4, roughness: .28, rx: mul('t', .5), ry: mul('t', .7)},
    {type: 'torus', radius: 1.6, tube: .025, color: c.rim, unlit: true, rx: 1.25, ry: mul('t', .5)},
    ball(.09, c.ink, {repeat: 9, unlit: true, x: mul(1.6, cos(add(mul('i', tau / 9), 'spin'))), y: mul(.5, sin(add(mul('i', tau / 9), 'spin'))),
      z: mul(1.6, sin(add(mul('i', tau / 9), 'spin')))}),
  ]}),
  galaxy: c => ({flat: [circle(0, 0, 190, c.water, {glow: true, opacity: .7}),
    {type: 'group', rz: mul('u', .9), sy: .72, children: [0, 1, 2].map(arm =>
      circle(0, 0, 3, arm === 1 ? c.accent : c.ink, {repeat: 34, glow: false,
        x: mul(add(14, mul('i', 4.4)), cos(add(mul('i', .17), arm * tau / 3))),
        y: mul(add(14, mul('i', 4.4)), sin(add(mul('i', .17), arm * tau / 3))),
        radius: add(1.4, mul(3.2, 'rand')), opacity: add(.45, mul(.55, 'rand'))}))},
    circle(0, 0, 46, c.accent, {glow: true}), circle(0, 0, 13, '#fff7e6')]}),
  ocean: c => ({flat: [circle(0, -40, 74, c.accent), circle(0, -40, 140, c.accent, {glow: true, opacity: .4}),
    ...[0, 1, 2, 3].map(row => stroke(many(33, i => [-176 + i * 11, 34 + row * 33 + Math.sin(i * .55 + row * 1.7) * 13]),
      row % 2 ? c.rim : c.water, 10 - row, {x: mul(16, sin(add(mul('t', 1.6), row * 1.3))), opacity: 1 - row * .17}))]}),
  rain: c => ({flat: [...[[-70, -52, 56], [-6, -76, 74], [72, -48, 52]].map(([x, y, r]) => circle(x, y, r, c.mist)),
    rect(-126, -52, 250, 54, c.mist, {corner: 27}),
    ...many(21, i => stroke([[0, 0], [-9, 26]], c.rim, 5, {x: -112 + (i % 7) * 40,
      y: add(22, ['mod', add(mul('t', 150), (i * 53) % 130), 130]), opacity: .85}))]}),
  mountain: c => ({flat: [circle(62, -92, 44, c.accent), circle(62, -92, 100, c.accent, {glow: true, opacity: .45}),
    path([[-190, 130], [-70, -52], [40, 130]], c.stone, {closed: true}),
    path([[-70, 130], [52, -108], [192, 130]], c.leaf, {closed: true}),
    path([[52, -108], [86, -42], [64, -54], [46, -34], [22, -50]], c.ink, {closed: true}),
    rect(-200, 128, 400, 7, c.ink, {opacity: .5})]}),
  forest: c => ({flat: [circle(0, -70, 58, c.accent, {opacity: .9}),
    ...[[-128, 1], [-64, 1.35], [6, 1.75], [76, 1.3], [134, 1.05]].map(([x, k], i) => ({type: 'group', x, y: 128, sx: k, sy: k,
      rz: mul(.035, sin(add(mul('t', 1.4), i))), children: [rect(-4, -12, 8, 14, c.stone),
        path([[-34, -10], [0, -66], [34, -10]], c.leaf, {closed: true}),
        path([[-26, -46], [0, -96], [26, -46]], i % 2 ? c.water : c.leaf, {closed: true})]}))]}),
  city: c => ({flat: [circle(84, -104, 34, c.accent),
    ...[[-170, 150], [-112, 225], [-44, 182], [24, 250], [96, 164]].flatMap(([x, h], i) => [
      rect(x, 128 - h, 60, h, i % 2 ? c.stone : c.water, {corner: 4}),
      rect(x + 10, 140 - h, 9, 12, c.accent, {repeat: Math.floor(h / 34), y: add(140 - h, mul('i', 30)), opacity: .9}),
      rect(x + 38, 140 - h, 9, 12, c.key, {repeat: Math.floor(h / 34), y: add(140 - h, mul('i', 30)), opacity: .6}),
    ]), rect(-190, 128, 380, 6, c.ink, {opacity: .6})]}),
  growth: c => ({flat: [...[48, 84, 118, 170, 232].map((h, i) =>
      rect(-160 + i * 68, 0, 48, h, i === 4 ? c.accent : c.rim, {corner: 8, y: add(120, mul(-h, 'enter')), sy: 'enter', opacity: .65 + i * .08})),
    stroke([[-136, 46], [-68, 6], [0, -24], [68, -76], [136, -142]], c.ink, 6, {opacity: 'late'}),
    path([[104, -138], [146, -156], [138, -112]], c.ink, {closed: true, opacity: 'late'}),
    rect(-180, 122, 360, 5, c.mist)]}),
  clock: c => ({flat: [circle(0, 0, 150, c.water), circle(0, 0, 150, 'none', {stroke: c.accent, lineWidth: 9}),
    ...many(12, i => circle(Math.sin(i * tau / 12) * 122, -Math.cos(i * tau / 12) * 122, i % 3 ? 4 : 8, c.ink)),
    {type: 'group', rz: mul('t', 2.4), children: [rect(-4, -104, 8, 112, c.ink, {corner: 4})]},
    {type: 'group', rz: add(1.2, mul('t', .2)), children: [rect(-6, -70, 12, 78, c.accent, {corner: 6})]},
    circle(0, 0, 12, c.accent)]}),
  network: c => {
    const points = [[0, 0], [-120, -84], [96, -112], [148, 26], [50, 118], [-108, 96], [-164, 4]];
    return {flat: [...points.slice(1).flatMap(([x, y], i) => [stroke([[0, 0], [x, y]], c.rim, 3, {opacity: .55}),
      stroke([[x, y], points[1 + (i + 1) % 6]], c.mist, 2, {opacity: .3}),
      circle(0, 0, 6, c.ink, {x: mul(x, ['mod', add(mul('t', .7), i * .17), 1]), y: mul(y, ['mod', add(mul('t', .7), i * .17), 1])})]),
      ...points.map(([x, y], i) => circle(x, y, i ? 17 : 34, i ? c.rim : c.accent)),
      circle(0, 0, 76, c.accent, {glow: true, opacity: .45})]};
  },
  idea: c => ({flat: [circle(0, -28, 170, c.accent, {glow: true, opacity: add(.45, mul(.2, sin(mul('t', 4))))}),
    ...many(10, i => stroke([[0, -122], [0, -152]], c.accent, 7, {y: -28, rz: add(mul(i, tau / 10), mul('t', .3))})),
    circle(0, -28, 82, c.accent), path([[-44, 34], [44, 34], [30, 78], [-30, 78]], c.accent, {closed: true}),
    ...[84, 104, 124].map((y, i) => rect(-32 + i * 3, y, 64 - i * 6, 13, c.ink, {corner: 6})),
    stroke([[-26, -36], [-6, -8], [6, -40], [26, -12]], '#fff8e8', 7)]}),
  heart: c => ({flat: [circle(0, -6, 180, '#ff6f91', {glow: true, opacity: .5}),
    {type: 'group', sx: add(1, mul(.07, sin(mul('t', 6)))), sy: add(1, mul(.07, sin(mul('t', 6)))), children: [
      path([[0, 112], [-150, 18, -150, -112, -70, -112], [-28, -112, -6, -84, 0, -58], [6, -84, 28, -112, 70, -112], [150, -112, 150, 18, 0, 112]], '#ff6f91', {closed: true}),
      circle(-66, -64, 17, c.ink, {opacity: .7})]}]}),
  rocket: c => ({flat: [{type: 'group', y: ['-', 42, mul('u', 92)], rz: .12, children: [
    path([[-30, 58], [0, add(104, mul(26, sin(mul('t', 17))))], [30, 58]], '#ffae4a', {closed: true}),
    path([[-44, 62], [-82, 96], [-44, 4]], c.rim, {closed: true}), path([[44, 62], [82, 96], [44, 4]], c.rim, {closed: true}),
    path([[-44, 60], [-44, -20, -30, -92, 0, -132], [30, -92, 44, -20, 44, 60]], c.ink, {closed: true}),
    circle(0, -34, 23, c.water), circle(0, -34, 23, 'none', {stroke: c.accent, lineWidth: 7})]},
    ...many(14, i => circle(((i * 47) % 130) - 65, 0, 5 + (i % 4) * 3, c.mist, {y: add(100, ['mod', add(mul('t', 190), i * 37), 130]), opacity: .35}))]}),
  question: c => ({flat: [circle(0, 0, 150, c.water, {opacity: .8}), circle(0, 0, 150, 'none', {stroke: c.accent, lineWidth: 8}),
    {type: 'text', text: '?', x: 0, y: 72, size: 210, weight: 800, align: 'center', color: c.accent, rz: mul(.08, sin(mul('t', 3)))}]}),
  number: (c, {figure}) => ({flat: [circle(0, 0, 185, c.water, {glow: true}),
    {type: 'text', text: figure.slice(0, 14), x: 0, y: 40, size: 130, weight: 800, align: 'center', color: c.accent, fit: 320, lines: 1},
    rect(-90, 78, 180, 8, c.ink, {corner: 4, sx: 'late'})]}),
};

// Nature and people use the runtime's own landscape and actor, which frame better
// than anything drawn by hand.
function living(concept, c, {look, seconds, layout, seed, shot, move, win}) {
  const person = concept === 'character';
  const intent = {seconds, seed, art: {look, quality: 'draft', haze: .45},
    subjects: [{id: 'land', kind: 'landscape', options: {grove: person ? 'canopy' : 'pine', trees: person ? 22 : 40, water: false, level: 0, gap: person ? 5 : 3}},
      ...(person ? [{id: 'hero', kind: 'actor', at: [0, 0, 1], options: {species: 'hare'}}] : [])],
    camera: {type: 'perspective', ...{close: {x: .7, y: 1.9, z: 4.6, ty: 1.05}, medium: {x: -.8, y: 2, z: 6, ty: .9}, insert: {x: 0, y: 2.4, z: 7.5, ty: .8}, high: {x: 1, y: 6, z: 7, ty: .6}}[shot] ?? {x: 0, y: 3.4, z: layout.distance * 1.15, ty: .8}, fov: 42}};
  const lens = motion(move, shot, win);
  intent.camera.z = ['/', intent.camera.z, lens.zoom];
  return createCompiler().intent(intent).scene;
}

const fade = (from, to) => ({keys: [[from, 0], [to, 1]], ease: 'smooth'});

// Topics that a place, a character or a mark already shows.
const cosmic = new Set(['capsule', 'saturn', 'blackhole', 'system', 'galaxy', 'moon', 'sun', 'earth', 'rocket']);
const scenic = new Set(['character', 'forest', 'city', 'mountain', 'ocean', 'question', 'nova']);

const tag = concept => scenic.has(concept) || concept === 'clock' ? null : concept;
// What a sentence shows apart from its people. Hours count as a clock, "every day" does not.
function subject(sentence, step) {
  const {concept, keyword} = understand(sentence), actors = step.actors ?? [];
  // A year said on its own is worth seeing.
  if (/^\D{0,14}\b[12]\d{3}\b\D?$/.test(sentence.trim())) return 'number';
  if (concept === 'clock') return /^(waktu|jam|detik|menit|time|sejarah|history)/.test(stem(keyword)) ? 'clock' : null;
  if (!actors.length) return ['forest', 'city', 'mountain', 'ocean', 'character'].includes(concept) ? null : concept;
  if (actors.some(a => characters.find(ch => ch.id === a.base).words.includes(stem(keyword)))) return null;
  if (concept === 'rain' && step.weather === 'rain') return null;
  // With people on screen, their faces show love better than a symbol does.
  if (concept === 'heart' || concept === 'rocket' && actors.some(a => a.action === 'fly')) return null;
  return tag(concept);
}

function filmed({figure}, o) {
  const {ratio, look, style, actors, seconds, seed, base, framing, topic} = o, c = artDirection({look});
  let picture, solid, materials;
  if (topic) {
    const drawn = art[topic](c, {figure: figure ?? '?'});
    if (style.spatial && drawn.solid) { solid = {type: 'group', children: drawn.solid}; materials = drawn.materials; }
    else { const k = mul(layouts[ratio].scale * .98, 'enter'); picture = {type: 'group', sx: k, sy: k, children: style.finish((flatArt[topic] ?? (() => drawn.flat))(c), 'art')}; }
  }
  const marks = [...recording(style, framing.step), ...badge(framing, style)];
  const {layers, lens, materials: globe} = (style.spatial ? film3d : film2d)({...o, picture, solid, ratio, reserve: marks.reduce((n, m) => n + (m.repeat ?? 1) + 8, 0)});
  if (marks.length) layers.push({space: '2d', nodes: marks});
  return {scene: {version: 1, kind: 'graph', params: {seconds, tone: 'custom'}, graph: {version: 1, seed, background: '#070617', ...(materials || globe ? {materials: {...materials, ...globe}} : {}),
    bindings: [...base, ...o.cues, ...(style.overlay ? [['detik', add(10, ['floor', 't'])]] : []), ['beat', style.step ? ['/', ['floor', mul('t', style.step)], style.step] : 't']],
    direction: artDirection({look, quality: 'draft', haze: 0, ...(lens ? {lens} : {}), ...(style.render ? {finish: style.render} : {})}), layers}}, lens};
}

// Four decimals are far below a pixel and keep saved scenes small.
const compact = scene => JSON.parse(JSON.stringify(scene, (_, v) => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v));

// The name on the header and on the closing card. Every part is optional.
export function readSeries(value) {
  if (value === null || value === undefined) return null;
  const out = {};
  for (const [key, most] of [['tag', 22], ['name', 18], ['line', 40]]) {
    const v = value[key];
    if (v === undefined || v === '') continue;
    if (typeof v !== 'string' || v.length > most || /[<>{}\x00-\x1f]/.test(v)) throw Error('Identitas seri terlalu panjang atau memuat tanda khusus.');
    out[key] = v.trim();
  }
  return Object.keys(out).length ? out : null;
}
export function compose(part, {ratio = '9:16', look = 'twilight', index = 0, seconds = 4, seed = 1, style: styleId = 'kosmik', actors = [], place = 'park', night = false, time = night ? 'malam' : 'siang', weather = 'clear', shot = 'full', move = 'still', angle = 0, topic = null, figure: told, inset = 0, frames = seconds * 30 - inset, start = 0, heat = .3, phase = 'rise', fresh = false, silent = false, outro = false, said = null, speech = null, series = null, label = null, event = null, speaker = null, card = null, about = null, scenery = null, shades = null, spot = null, town = null, araPlan = null, classic = false, format = 'none', step = 1, steps = 1, day = step} = {}) {
  const layout = layouts[ratio];
  if (!layout) throw Error('Pilih rasio 9:16, 1:1, atau 16:9.');
  if (!looks.includes(look)) throw Error('Pilih nuansa yang tersedia.');
  const style = styleOf(styleId);
  actors = readActors(actors);
  if (spot !== null && !isSpot(spot) || town !== null && !(Number.isInteger(town) && town >= 0 && town < 99999)) throw Error('Tempat dalam cerita tidak dikenal.');
  let emphasis;
  if (styleId === 'ara') {
    if (typeof part === 'string' && part !== plainAra(part)) {
      emphasis = part.trim().split(/\s+/).findIndex(word => word !== plainAra(word));
      part = plainAra(part);
      if (araPlan) araPlan = {...araPlan, emphasis, cue: {...araPlan.cue, word: emphasis}};
    }
    if (typeof about === 'string') about = plainAra(about);
    if (actors.length) actors[0].ara = roleOf(actors[0]).id;
    // Early Ara projects used the same ID as Pasar Kabut.
    if (scenery?.kind === 'bazaar') scenery = {...scenery, kind: 'pasar'};
  }
  if (!isPlace(place)) throw Error('Pilih tempat yang tersedia.');
  if (!times.some(x => x.id === time) || !weathers.some(x => x.id === weather)) throw Error('Pilih waktu dan cuaca yang tersedia.');
  if (shot !== 'stage' && !shots.some(x => x.id === shot) || !moves.some(x => x.id === move)) throw Error('Pilih shot dan gerak kamera yang tersedia.');
  if (!Number.isInteger(angle) || angle < 0 || angle > 11 ) throw Error('Sudut kamera tidak valid.');
  if (![inset, frames, start].every(Number.isInteger) || inset < 0 || start < 0 || start > 1799 || !(heat >= 0 && heat <= 1)) throw Error('Waktu adegan tidak valid.');
  if (topic !== null && !concepts.includes(topic)) throw Error('Gambar sisipan tidak dikenal.');
  // Over the shoulder needs a shoulder, and an insert needs something to show.
  if (shot === 'ots' && actors.length < 2) shot = 'medium';
  if (shot === 'pov' && !actors.length) shot = 'wide';
  if (shot === 'insert' && !topic) shot = actors.length ? 'close' : 'wide';
  if (!formats.some(f => f.id === format)) throw Error('Pilih format yang tersedia.');
  const framing = {format, step, steps, day}, told_ = {...(spot ? {spot} : {}), ...(town !== null ? {town} : {}), ...(speaker ? {speaker} : {}), ...(about && about !== part ? {about} : {})};
  // Someone dressed for a style with human actors keeps their colours when they are drawn.
  const drawnAs = actors.map(a => a.look && !a.colors ? {...a, colors: coloursOf(a.look)} : a);
  const seen = understand(part), {keyword} = seen, figure = told ?? seen.figure;
  // A shot may hold only half the sentence, so the sentence decides the picture.
  const concept = topic ?? seen.concept;
  const c = artDirection({look});
  const hook = index === 0, end = seconds * 30 - 1, many = part.split(/\s+/).filter(Boolean).length;
  frames = Math.max(1, Math.min(frames, seconds * 30 - inset));
  silent ||= !many;
  if (said !== null && (!Array.isArray(said) || said.length > 40 || said.some((f, i) => !Number.isInteger(f) || f < 0 || f > 300 || i && f < said[i - 1]))) throw Error('Waktu kata tidak valid.');
  if (label !== null && (typeof label !== 'string' || label.length > 60 || /[{}\x00-\x1f]/.test(label))) throw Error('Label di layar maksimal 60 huruf.');
  if (series !== null) series = readSeries(series);
  if (speech !== null && (!Number.isInteger(speech) || speech < 0 || speech > 1800)) throw Error('Waktu suara tidak valid.');
  // The clip shows part of its scene. The rest lets the picture keep moving in a join.
  const win = {from: inset / end, to: Math.min(1, (inset + frames) / end)}, at = frame => Math.min(1, Math.max(0, (inset + frame) / end));
  // Words arrive at the speed of speech and leave a breath at the end.
  const spoken = Math.min(frames * .8, Math.max(10, many / 3.4 * 30));
  // With a voice, every word appears as it is heard.
  const heard = () => {
    const keys = [], push = (frame, value) => { const u = Math.min(1, Math.max(at(frame), (keys.at(-1)?.[0] ?? -1) + .0008)); if (u < 1) keys.push([+u.toFixed(5), +(value / (many + .15)).toFixed(4)]); };
    said.forEach((frame, i) => { if (many <= 15) push(Math.max(0, frame - 2), i); push(frame + 3, i + 1); });
    if (keys.length < 2) return 1;
    keys.at(-1)[1] = 1;
    return {keys};
  };
  const timed = said?.length === many && many > 0;
  const enter = {keys: [[at(0), 0], [Math.max(at(0) + .01, at(15)), 1]], ease: 'backOut'};
  const bindings = [['enter', enter], ['late', fade(at(12), Math.max(at(12) + .01, at(32)))], ['spin', mul('t', .7)]];
  const plain = w => stem(w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''));
  const names = actors.map(a => a.name.toLowerCase().split(/\s+/).at(-1));
  const highlight = part.split(/\s+/).find(w => names.includes(plain(w))) ?? part.split(/\s+/).find(w => tells(plain(w)) || concept !== 'nova' && plain(w) === stem(keyword));
  const {color, accent = c.accent, family, shade} = style.words;
  // Outlined words sit on the picture itself. Two shots may share one breath of speech.
  const veil = (keys) => rect(0, 0, 1280, 720, '#04040a', {opacity: {keys, ease: 'smooth'}});
  const chant = () => {
    const list = part.split(/\s+/).filter(Boolean), when = list.map((_, i) => timed ? Math.max(0, said[i] - 2) : Math.round(1 + spoken * i / many)), groups = [], room = {'9:16': 13, '1:1': 18, '16:9': 24}[ratio];
    list.forEach((w, i) => { const g = groups.at(-1); if (g && g.length < 3 && g.reduce((n, k) => n + list[k].length + 1, w.length) <= room && !/[.,!?…:;]$/.test(list[g.at(-1)])) g.push(i); else groups.push([i]); });
    const step = (from, to) => ({keys: [[Math.min(.99, at(from)), 0], [Math.min(.992, at(from) + .001), 1], [Math.min(.996, Math.max(at(to), at(from) + .002)), 1], [Math.min(1, Math.max(at(to), at(from) + .002) + .001), 0]]});
    return groups.flatMap((g, k) => {
      const until = groups[k + 1] ? when[groups[k + 1][0]] : frames + 4, pop = {keys: [[Math.min(.98, at(when[g[0]])), .82], [Math.min(.99, at(when[g[0]] + 4) + .0005), 1]], ease: 'backOut'};
      return g.map((i, n) => ({type: 'text', text: g.map(q => list[q]).join(' '), x: 640, y: layout.caption - 26, size: Math.round(layout.size * 1.42), weight: 800, align: 'center', color, fit: layout.width + 60, lines: 2, accent, stroke: shade, lineWidth: 12, highlight: list[i], sx: pop, sy: pop,
        opacity: step(when[i], n < g.length - 1 ? when[g[n + 1]] : until), ...(n ? {} : {reveal: 1})}));
    });
  };
  // Whoever speaks is named above the words, and a notice hangs at the top of the picture.
  const line_ = Math.round(layout.size * (style.big ? 1.42 : hook ? 1.12 : 1)), naming = speaker && !silent ? [{type: 'text', text: speaker, x: 640, y: layout.caption - (style.big ? 26 : 0) - Math.round(line_ * 1.12), size: Math.round(line_ * .66), weight: 800, align: 'center', color: accent, fit: layout.width, stroke: shade, lineWidth: 7, ...(family ? {family} : {}), opacity: {keys: [[at(0), 0], [Math.max(at(0) + .004, at(5)), 1], [Math.min(.99, Math.max(at(0) + .01, at(frames - 1))), 1], [Math.min(1, Math.max(at(frames - 1) + .005, at(frames + 4))), 0]], ease: 'smooth'}}] : [];
  const notice = () => { if (!label || format !== 'none') return []; const [big, note = ''] = label.split('|').map(x => x.trim()).filter(Boolean).slice(-2), size = Math.round(layout.size * .86), wide = Math.min(layout.width + 20, Math.max(big.length * size * .56, note.length * size * .4) + 44), top = {'9:16': 116, '1:1': 88, '16:9': 78}[ratio], tall = size * (note ? 2.05 : 1.35) + 14, shown = {keys: [[at(Math.min(8, frames * .2)), 0], [Math.max(at(Math.min(8, frames * .2)) + .01, at(20)), 1]], ease: 'smooth'}, own = {weight: 800, align: 'center', fit: layout.width, ...(family ? {family} : {}), opacity: shown};
    return [rect(640 - wide / 2, top, wide, tall, shade, {corner: 10, opacity: mul(.72, shown)}), {type: 'text', text: big, x: 640, y: top + size * 1.12, size, color, ...own}, ...(note ? [{type: 'text', text: note, x: 640, y: top + size * 1.84, size: Math.round(size * .66), color: accent, ...own}] : [])]; };
  const words = {space: '2d', overlay: true, nodes: [...notice(), ...naming, ...(silent ? [] : style.big ? chant() : [{type: 'text', text: part, x: 640, y: layout.caption, size: Math.round(layout.size * (hook ? 1.12 : 1)), weight: 800,
    align: 'center', color, fit: layout.width, lines: 4, accent, stroke: shade, lineWidth: 9, ...(family ? {family} : {}), ...(highlight ? {highlight} : {}),
    opacity: {keys: [[Math.min(.99, at(frames - 1)), 1], [Math.min(1, Math.max(at(frames - 1) + .005, at(frames + 4))), 0]], ease: 'smooth'}, reveal: timed ? heard() : fade(at(hook ? 9 : 1), Math.max(at(hook ? 9 : 1) + .02, at(spoken + (hook ? 8 : 0))))}]),
    // The film opens out of darkness and leaves the same way.
    ...(hook && !style.locked ? [veil([[at(0), 1], [Math.max(at(0) + .01, at(13)), 0]])] : []), ...(outro ? [veil([[Math.min(.98, at(frames - 20)), 0], [Math.min(1, at(frames - 2)), 1]])] : [])]};
  const timing = {inset, frames, start, heat, phase, ...(fresh ? {fresh} : {}), ...(silent ? {silent} : {}), ...(outro ? {outro} : {}), ...(said ? {said} : {}), ...(speech !== null ? {speech} : {}), ...(series ? {series} : {}), ...(label ? {label} : {}), ...(event ? {event} : {})};
  if (event !== null && !(event.kind === 'float' && ['start', 'on', 'end'].includes(event.part))) throw Error('Kejadian tidak dikenal.');
  // How far things have left the floor.
  if (event) bindings.push(['lift', event.part === 'on' ? 1 : event.part === 'start' ? {keys: [[Math.min(.4, at(4)), 0], [Math.min(.98, Math.max(at(4) + .05, at(Math.min(frames * .8, 54)))), 1]], ease: 'smooth'} : {keys: [[Math.min(.4, at(8)), 1], [Math.min(.98, Math.max(at(8) + .05, at(38))), 0]], ease: 'bounceOut'}]);
  if (speaker !== null && (typeof speaker !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} .'-]{0,23}$/u.test(speaker)) || card !== null && (typeof card !== 'string' || card.length > 30) || about !== null && (typeof about !== 'string' || about.length > 400)) throw Error('Data dialog tidak valid.');
  if (style.realm) {
    const theme = classic ? null : style.theme ?? null;
    // People, clothes and the town are drawn by the realm. Only lettering is added here.
    const layer = stageRealm({actors, part, sentence: about ?? part, place, shot, move, angle, seed, seconds, inset, frames, start, said: timed ? said : null, spoken: Math.round(spoken), speaker, ratio, silent, theme, scenery: theme ? readScenery(scenery) : null, time, weather, title: !!(label || card && !silent)});
    if (styleId === 'ara') {
      castAra(layer, actors, shot, seconds);
      const plan = araPlan ?? planAra([{text:about ?? part,actors,shot,move,speaker,weather,emphasis}])[0].araPlan;
      if (emphasis !== undefined) araPlan = plan;
      blockAra(layer,actors,plan,{index,shot,move,ratio,said,inset,frames});
    }
    // Shadows can be part of the story: each person, or everyone in the scene, may lose or keep them.
    if (shades) { if (shades.all) layer.shades = shades.all; layer.cast.forEach((a, i) => { const own = shades.people?.[actors[i]?.name]; if (own) a.shades = own; }); }
    const nodes = [...letterRealm({ara: styleId === 'ara' && ratio === '9:16' && !!araPlan && timed, theme, part, silent, said: timed ? said : null, spoken: Math.round(spoken), frames, ratio, at, speaker, label, card: silent ? null : card}), ...(hook ? [veil([[at(0), 1], [Math.max(at(0) + .01, at(18)), 0]])] : []), ...(outro ? [veil([[Math.min(.98, at(frames - 20)), 0], [Math.min(1, at(frames - 2)), 1]])] : [])];
    const scene = {version: 1, kind: 'graph', params: {seconds, tone: 'custom'}, graph: {version: 1, seed, background: '#05070b', layers: [layer, ...(nodes.length ? [{space: '2d', overlay: true, nodes}] : [])]}};
    return {concept, keyword, scene: validateScene(compact(scene)), made: {ratio, look, index, seconds, seed, style: styleId, ...(styleId === 'ara' && araPlan ? {araPlan} : {}), actors, place, time, weather, shot, move, angle, topic, ...timing, ...(told ? {figure: told} : {}), ...told_, ...(card ? {card} : {}), ...(scenery ? {scenery} : {}), ...(shades ? {shades} : {}), ...framing}};
  }
  if (style.matte) {
    // A plate for what can be painted. Everything else is drawn flat and given relief.
    const brand = topic === 'brand', matte = brand || !!topic && hasPlate(topic) && (shot === 'insert' || !actors.length) || painted.has(place) && !(topic && !hasPlate(topic) && topic !== 'number'), mood = actors[0]?.mood ?? 'calm', move_ = brand ? 'push' : move, clock = cues(seconds, inset, Math.round(spoken));
    const common = {place: brand ? 'space' : place, look, time, weather, shot: topic === 'number' ? 'wide' : shot, move: move_, angle, seen: win, seed, mood, heat, ratio}, drawn = matte ? painting({...common, actors: topic === 'number' || brand ? [] : drawnAs, topic: brand || topic === 'number' || !(shot === 'insert' || !actors.length) ? null : topic, year: topic === 'number'}) : null;
    const flat = {ratio, look, style, weather, move, angle, seen: win, from: start / 30, cues: clock, mood, heat, fresh, silent: silent || !!said, seconds, seed, base: bindings, framing};
    const cast = drawn?.people.length ? filmed({figure}, {...flat, actors: drawn.people, place: 'plain', time, shot, topic: null}).scene.graph.layers.filter(l => l.relief).slice(-1) : [];
    const {scene} = matte ? {scene: {version: 1, kind: 'graph', params: {seconds, tone: 'custom'}, graph: {version: 1, seed, background: '#05070b', bindings: [...bindings, ...clock, ['beat', 't']], layers: [drawn.layer, ...cast]}}} : filmed({figure}, {...flat, actors: shot === 'insert' ? [] : drawnAs, place, time, shot, topic: shot === 'insert' ? topic : null});
    if (brand) { const {layer} = drawn; layer.nodes = layer.nodes.slice(0, 1).map(n => ({...n, color: '#04080f', accent: '#1b5068', warm: '#173c52', glow: '#4d8ba3', density: .7, dust: .35, band: 0, stars: .5})); layer.grade.exposure = 1.05; layer.grade.warmth = 0; }
    const half = {'9:16': 172, '1:1': 320, '16:9': 580}[ratio], term = part.match(/\b(?:namanya adalah|dinamai|menamainya|dikenal sebagai|disebut|bernama)(?:\.\.\.)?\s+(?:sebagai\s+)?([^,.!?]{3,28})[.!?]$/i)?.[1], at_ = term && timed ? at(said[Math.max(0, many - term.split(/\s+/).length)]) : at(8);
    const nodes = brand ? closing({series: series ?? undefined, at}) : [
      ...(shot === 'insert' && drawn?.main && typeof drawn.main.y === 'number' ? callouts(drawn.main, label ? 1 : 2, {ink: '#f1ece0', quiet: '#cfc4a4', limit: half}) : []),
      ...lettering({ratio, series: series ?? undefined, kind: (shot === 'insert' || !actors.length) && kinds[topic] || (matte ? 'ILUSTRASI ARTISTIK' : 'ILUSTRASI'), from: at_, ...(label ? (([big, note]) => /^[\d<>~±+-]/.test(big) ? {figure: big, note} : {label: big, note, ...(term ? {title: term.toUpperCase()} : {})})(label.toUpperCase().split('|').map(x => x.trim())) : term ? {title: term.toUpperCase()} : topic === 'number' && figure ? {figure} : {}), lensed: drawn?.set === 'water' && !(shot === 'insert' && topic === 'cell'), ...(shot === 'insert' && topic === 'microscope' ? {bar: +(drawn.main.size * .436).toFixed(1)} : {})}),
      ...(silent ? [] : phrasesOf(part, timed ? said : Array.from({length: many}, (_, i) => Math.round(1 + spoken * i / many)), {ratio, end: frames + 3}).flatMap(p => { const a = at(Math.max(0, p.at - 2)), b = Math.min(1, Math.max(at(p.at + 2), a + .006)), c = Math.max(b + .002, at(p.to - 3)), d = Math.min(1, Math.max(at(p.to), c + .004)); return subtitle(p.text, {ratio, y: layout.caption, width: layout.width, opacity: {keys: [[a, 0], [b, 1], ...(c < 1 && d > c ? [[c, 1], [d, 0]] : [])], ease: 'smooth'}}); })
      )];
    scene.graph.layers.push({space: '2d', overlay: true, nodes: [...nodes, ...(hook ? [veil([[at(0), 1], [Math.max(at(0) + .01, at(13)), 0]])] : []), ...(outro ? [veil([[Math.min(.98, at(frames - 20)), 0], [Math.min(1, at(frames - 2)), 1]])] : [])]});
    if (start) scene.graph.startFrame = start;
    return {concept, keyword, scene: validateScene(compact(scene)), made: {ratio, look, index, seconds, seed, style: styleId, actors, place, time, weather, shot, move, angle, topic, ...timing, ...(told ? {figure: told} : {}), ...told_, ...framing}};
  }
  const subject_ = shot === 'insert' ? topic : styleId === 'kosmik' && !actors.length ? concept : null, wantsPlate = format === 'none' && (styleId === 'kosmik' || style.spatial && !style.tint && !style.overlay);
  if (wantsPlate && (subject_ && hasPlate(subject_) || styleId === 'kosmik' && actors.length && painted.has(place) && shot !== 'insert')) {
    const picture = painting({place: subject_ ? painted.has(place) && place !== 'lab' ? place : 'space' : place, look, time, shot: subject_ && shot !== 'insert' ? {close: 'medium', high: 'wide', back: 'wide'}[shot] ?? 'insert' : shot, move, angle, actors: drawnAs, topic: subject_, seen: win, seed, mood: actors[0]?.mood ?? 'calm', heat, ratio, drawn: true}), clock = cues(seconds, inset, Math.round(spoken));
    const cast = picture.people.length ? filmed({figure}, {ratio, look, style, weather, move, angle, seen: win, from: start / 30, cues: clock, mood: actors[0]?.mood ?? 'calm', heat, fresh, silent: silent || !!said, seconds, seed, base: bindings, framing, actors: picture.people, place: 'plain', time, shot, topic: null}).scene.graph.layers.filter(l => l.relief && l.nodes.some(n => n.type === 'group')).slice(-1) : [];
    const scene = {version: 1, kind: 'graph', params: {seconds, tone: 'custom'}, graph: {version: 1, seed, background: '#05070b', ...(start ? {startFrame: start} : {}), bindings: [...bindings, ...clock, ['beat', 't']], layers: [picture.layer, ...cast, ...(words.nodes.length ? [words] : [])]}};
    return {concept, keyword, scene: validateScene(compact(scene)), made: {ratio, look, index, seconds, seed, style: styleId, actors, place, time, weather, shot, move, angle, topic, ...timing, ...(told ? {figure: told} : {}), ...told_, ...framing}};
  }
  if (styleId !== 'kosmik' || actors.length || format !== 'none') {
    const {scene, lens} = filmed({figure}, {event, ratio, look, style, actors: shot === 'insert' ? [] : drawnAs, place, time: styleId === 'kosmik' || style.dark ? 'malam' : time, weather, shot, move, angle, seen: win, from: start / 30, cues: cues(seconds, inset, Math.round(spoken)),
      mood: actors[0]?.mood ?? 'calm', heat, fresh, silent: silent || !!said, topic: shot === 'insert' ? topic : null, seconds, seed, base: bindings, framing});
    if (words.nodes.length) scene.graph.layers.push(words);
    if (start) scene.graph.startFrame = start;
    return {concept, keyword, scene: validateScene(compact(scene)), made: {ratio, look, index, seconds, seed, style: styleId, actors, place, time, weather, shot, move, angle, topic, ...timing, ...(told ? {figure: told} : {}), ...told_, ...(lens ? {lens} : {}), ...framing}};
  }
  const record = {ratio, look, index, seconds, seed, style: styleId, actors, place, time, weather, shot, move, angle, topic, ...timing, ...(told ? {figure: told} : {}), ...told_};
  if (concept === 'forest' || concept === 'character') {
    const scene = living(concept, c, {look, seconds, layout, seed, shot, move, win});
    scene.graph.direction = artDirection({look, quality: 'draft', haze: .45, lens: {bloom: .3, vignette: .35}});
    scene.graph.bindings = [...(scene.graph.bindings ?? []), ...bindings];
    scene.graph.layers = [...scene.graph.layers, words];
    return {concept, keyword, scene: validateScene(scene), made: record};
  }
  const made = art[concept](c, {figure});
  const paintedSky = made.solid || made.flat ? painting({place: 'space', look, time: 'malam', shot, move, angle: 0, actors: [], topic: null, seen: win, seed, mood: 'calm', heat, ratio}).layer : null;
  const sky = paintedSky ?? {space: '2d', nodes: [
    rect(0, 0, 1280, 720, c.zenith, {gradient: {line: [0, 0, 0, 720], stops: [[0, '#070617'], [.55, c.zenith], [1, c.water]]}}),
    circle(640 - layout.width / 2, 120, 210, c.horizon, {glow: true, opacity: .28}),
    circle(640 + layout.width / 2, 430, 240, c.water, {glow: true, opacity: .55}),
    {type: 'particles', x: 160, y: 0, w: 960, h: 720, count: 260, radius: 1.4, speed: 3, color: '#eef0ff', opacity: .7},
  ]};
  // Each cut finds a new size and side of the subject.
  const lens = motion(move, shot, win), size = {wide: .82, high: .9, close: 1.75, insert: 1.08, medium: 1.3}[shot] ?? 1, side = ({wide: 0, close: .55, medium: -.3}[shot] ?? 0) * (index % 2 ? -1 : 1);
  const drift = index % 2 ? [] : [-1, 1].map((k, i) => ({type: 'path', closed: true, color: '#1a1838', points: [[-120, 0], [-84, -92], [-8, -120], [84, -72], [122, 6], [70, 78], [-52, 84]], x: add(640 + k * (layout.width / 2 + 88), mul(k * 24, 'u')), y: i ? 640 : 70, rz: mul(.08 * k, 't')}));
  const stage = made.solid
    ? {space: '3d', camera: {type: 'perspective', fov: 40, x: add(side, mul(.012, lens.dx)), y: add(-layout.lift / size + ({high: 3.2, low: -1.6}[shot] ?? 0), mul(-.012, lens.dy)), z: ['/', layout.distance / size, lens.zoom],
      tx: side, ty: -layout.lift / size, tz: 0},
      nodes: [...lights(c), {type: 'group', sx: add(.001, 'enter'), sy: add(.001, 'enter'), sz: add(.001, 'enter'), children: made.solid}]}
    : {space: '2d', nodes: [{type: 'group', x: add(640 - side * 90, lens.dx), y: add(layout.centre, lens.dy), rz: lens.roll, sx: mul(mul(layout.scale * .92 * Math.min(1.35, size), lens.zoom), 'enter'),
      sy: mul(mul(layout.scale * .92 * Math.min(1.35, size), lens.zoom), 'enter'), children: made.flat}]};
  const scene = {version: 1, kind: 'graph', params: {seconds, tone: 'custom'}, graph: {version: 1, seed,
    background: '#070617', bindings, ...(made.materials ? {materials: made.materials} : {}),
    direction: {look, quality: 'draft', haze: 0, lens: {bloom: .3, vignette: .25}},
    layers: [sky, stage, ...(drift.length && !paintedSky ? [{space: '2d', blur: 6, nodes: drift}] : []), words]}};
  return {concept, keyword, scene: validateScene(scene), made: record};
}

// A recorded voice divided into thoughts: sentences first, then clauses long enough to
// carry a picture of their own. Times are in frames of the finished film.
export function clauses({words, seconds, turns = null}) {
  // Each turn is an independent cut, even for one-word replies without punctuation.
  if (turns) {
    const groups = turns.map(({speaker, start, count}) => ({speaker, line: words.slice(start, start + count)}));
    const list = groups.flatMap(({speaker, line}) => {
      const cuts = [];
      for (let i = 0; i < line.length; i += 16) cuts.push({speaker, line: line.slice(i, i + 16)});
      return cuts;
    });
    return clockLines(list.map(c => c.line), seconds).map((c,i) => ({...c, speaker:list[i].speaker}));
  }
  const list = [];
  for (const sentence of sentences(words)) {
    let from = 0;
    sentence.forEach((w, i) => {
      const count = i - from + 1, left = sentence.length - i - 1, long = w.to - sentence[from].from;
      const comma = /[,;:—–]$/.test(w.text) && count >= 3 && long >= 1 && (left >= 3 || !left), link = count >= 6 && left >= 4 && long >= 3.4 && /^(dan|tetapi|tapi|karena|sehingga|untuk|agar|supaya|lalu|and|but|because|so|to)$/i.test(sentence[i + 1].text);
      if (left && !comma && !link && count < 16) return;
      list.push(sentence.slice(from, i + 1)); from = i + 1;
    });
  }
  // A word or two alone cannot hold a picture, unless it closes the film.
  for (let i = list.length - 2; i >= 0; i--) if (list[i].length < 3 && list[i].at(-1).to - list[i][0].from < 1.1 && list[i].length + list[i + 1].length <= 16) list.splice(i, 2, [...list[i], ...list[i + 1]]);
  return clockLines(list, seconds);
}

function clockLines(list, seconds) {
  if (list.length > 32) throw Error('Narasi ini terlalu banyak kalimat untuk 32 klip. Gabungkan beberapa kalimat pendek.');
  // Cut in the breath, closer to the word that follows.
  const starts = list.map((c, i) => i ? Math.round((c[0].from - Math.min(.1, Math.max(0, c[0].from - list[i - 1].at(-1).to) * .5)) * 30) : 0), end = Math.max(Math.round(seconds * 30), Math.round(list.at(-1).at(-1).to * 30) + 2);
  return list.map((c, i) => ({text: c.map(w => w.text).join(' ').slice(0, 200), at: starts[i], to: starts[i + 1] ?? end, words: c.map(w => Math.max(starts[i], Math.round(w.from * 30)))}));
}

// Map by spoken position, not by word value. A repeated "saya" or a line
// split over two shots must still hit the exact syllable the author marked.
function markAraWords(shots, source, speech) {
  if (!source?.includes('*')) return;
  const lines = speech && !speech.turns ? source : script(source, s => [s]).map(l => l.text).join(' ');
  const words = speech ? spokenText(lines).split(/\s+/).filter(w => weight(w) > 0) : lines.trim().split(/\s+/);
  let offset = 0;
  for (const shot of shots) {
    if (shot.silent || !shot.text) continue;
    const local = shot.text.split(/\s+/);
    const index = local.findIndex((_, i) => {
      const word = words[offset + i];
      return word && word !== plainAra(word);
    });
    if (index >= 0) shot.emphasis = index;
    offset += local.length;
  }
}

export function storyboard(text, {ratio = '9:16', look = 'twilight', style = 'kosmik', cast = [], format = 'none', from = 0, room = 32, speech = null, series = null, bare = false} = {}) {
  let source;
  if (style === 'ara' && typeof text === 'string') {
    source = speech?.script ?? text;
    text = plainAra(text);
    if (speech?.words.some(w => w.text.includes('*'))) {
      source = speech.script ?? speech.words.map(w => w.text).join(' ');
      speech = {...speech, words: speech.words.map(w => ({...w, text: plainAra(w.text)}))};
    }
  }
  const film = styleOf(style), world = worldOf(film), dub = style === 'ara' && speech?.turns, clocks = speech && clauses({...speech, turns:dub || null}), asked = readCast(cast);
  if (style === 'ara') includeAra(dub ? dub.map(t => t.speaker).join(' ') + ' ' + text : text, asked);
  // The story is read before any style is thought of. Two films need no reader: the cosmic pictures
  // without a cast, and a recorded voice in a drawn style, where the narrator tells it all.
  const spoken = !clocks && typeof text === 'string' && script(text, split).some(l => l.speaker), cosmicOnly = style === 'kosmik' && !cast.length && format === 'none' && !spoken;
  const story = cosmicOnly || clocks && !film.realm ? null : readStory(text, {cast: asked, split, parts: clocks ? clocks.map(c => c.text) : null, speakers: dub ? clocks.map(c => c.speaker) : null, voiceover: !!film.matte}), told_ = story && (!clocks || dub) ? story.lines : null;
  const parts = clocks ? clocks.map(c => c.text) : told_ ? told_.map(l => l.text) : split(text), seconds = clocks ? clocks.map(c => (c.to - c.at) / 30) : durations(parts, {talk: !!story?.played});
  if (parts.length > room) throw Error('Lini masa maksimal 32 klip.');
  // "Hari 3" in the narration sets the counter. Without any, each sentence is a day.
  const ordinal = ['', 'pertama', 'kedua', 'ketiga', 'keempat', 'kelima', 'keenam', 'ketujuh'];
  const told = parts.map(p => { const found = p.toLowerCase().match(/\b(?:hari(?: ke)?|day)[ -](\d{1,4}|pertama|kedua|ketiga|keempat|kelima|keenam|ketujuh)\b/)?.[1]; return found && (Number(found) || ordinal.indexOf(found)); });
  let today = 1;
  const days = parts.map((_, i) => told.some(Boolean) ? today = told[i] || today : from + i + 1);
  // The cosmic style without a cast keeps its own pictures for every topic.
  const drama = !!film.realm, people = (story?.people ?? []).map(p => drama && p.auto ? {...p, colors: undefined} : p), own = code(parts.join(' ')) % 9000;
  const steps = cosmicOnly ? parts.map(() => ({place: 'space', time: 'malam', weather: 'clear', actors: []}))
    // Nobody in a play of people is an animal or a fruit unless they speak or were asked for.
    : story ? story.beats.map(b => ({place: drama ? 'plain' : standIn(b.spot, 'flat'), spot: b.spot, time: b.time, weather: insideOf(b.spot) ? 'clear' : b.weather, felt: b.felt, speaker: b.speaker, actors: drama ? b.actors.filter(a => { const p = people.find(q => q.name === a.name); return !p?.auto || p.said || characters.find(c => c.id === a.base)?.group !== 'Buah dan sayur' && characters.find(c => c.id === a.base)?.group !== 'Hewan' && p.base !== 'robot'; }).map(({colors, ...a}) => people.find(p => p.name === a.name)?.auto || !colors ? a : {...a, colors}) : b.actors}))
    : direct(parts, cast, {voiceover: true});
  const districts = style === 'ara' ? directAra(parts, steps, asked) : null;
  if (!cosmicOnly && !drama) for (const [i, step] of steps.entries()) {
    if (style === 'kosmik' && step.place === 'park' && step.spot !== 'park') step.place = 'space';
    // Some styles have a home. It stands in wherever the text names no other place.
    const {home} = styleOf(style);
    if (home) {
      if (['park', 'city'].includes(step.place)) step.place = home;
      // The first line is told out in the street. Later, people sleep in their own beds.
      const asleep = step.actors[0]?.action === 'sleep';
      if (!i) { step.place = home; if (asleep) step.actors = step.actors.map(a => ({...a, action: 'idle'})); }
      else if (asleep && step.place === home) step.place = 'house';
    }
    if (styleOf(style).matte && step.actors.some(isBear) && !painted.has(step.place)) step.place = 'water';
    if (understand(parts[i]).concept === 'brand' && parts[i].split(/\s+/).length < 3) { step.actors = []; step.place = 'orbit'; }
    else if (clocks && subject(parts[i], step) === 'number') step.actors = [];
    if (!step.actors.length && understand(parts[i]).concept === 'character') step.actors = [{...persona('boy'), action: 'wave'}];
    // With nobody on stage the picture is the subject, so the place follows it.
    if (!step.actors.length) {
      const {concept} = understand(parts[i]);
      step.place = concept === 'brand' ? 'orbit' : cosmic.has(concept) ? step.place === 'orbit' ? 'orbit' : 'space' : {forest: 'forest', city: 'city', mountain: 'mountain', ocean: 'beach'}[concept] ?? step.place;
    }
  }
  // Between two subjects the last one stays in view, seen from elsewhere.
  let held = null;
  const inView = (sentence, step) => { const topic = subject(sentence, step); if (styleOf(style).locked && step.actors?.length) return null; if (!styleOf(style).matte || step.actors?.length || topic === 'number' || topic === 'brand') return topic; if (topic && hasPlate(topic)) return held = topic; return painted.has(step.place) && held ? held : topic; };
  const list = shoot(parts, steps, seconds, {room, clocks, holdReplies:style==='ara', voices: told_ && story.played ? told_.map(l => l.speaker) : null, flowing: !!styleOf(style).matte, locked: !!styleOf(style).locked, played: !!styleOf(style).realm, wordOf: sentence => understand(sentence).keyword, verbOf: styleOf(style).realm ? () => null : verbIn, together, tense: ['horor', 'cctv'].includes(style), comic: ['stickman', 'polos', 'komik', 'piksel', 'retro'].includes(style), topicOf: cosmicOnly ? sentence => understand(sentence).concept : inView});
  // When the narrator says both, both are in the picture.
  if (drama) for (const [i, item] of list.entries()) if (!item.speaker && item.actors?.length > 1 && /\b(mereka|keduanya|berdua|they|both)\b/i.test(item.text) && !['wide', 'high', 'back', 'two', 'full'].includes(item.shot)) item.shot = (item.actors[0].action === 'idle' ? ['two', 'full', 'wide'] : ['full', 'two', 'wide']).find(size => size !== list[i - 1]?.shot && size !== list[i + 1]?.shot) ?? 'two';
  // A short shot shares its length between the join before it and the one after.
  const fit = index => Math.min(joins.find(j => j.id === list[index].via).frames, ...[list[index - 1], list[index]].map(s => s ? Math.floor(s.frames / 2) : 0));
  if (styleOf(style).toy) {
    let floating = false, last = -1;
    for (const shot of list) {
      const line = parts[shot.sentence].toLowerCase(), first = shot.sentence !== last; last = shot.sentence;
      if (first && floating && /gravitasi\b.*\b(kembali|balik|masuk|nyala)|semua\w*\b.*\bjatuh/.test(line)) { shot.event = {kind: 'float', part: 'end'}; floating = false; }
      else if (first && !floating && /\b(semua|barang|meja|kursi|benda)\w*\b.*\b(melayang|terbang|mengapung)/.test(line)) { shot.event = {kind: 'float', part: 'start'}; floating = true; }
      else if (floating) shot.event = {kind: 'float', part: 'on'};
      if (shot.event) shot.actors = shot.actors.map((a, i) => shot.event.part === 'end' ? {...a, action: 'fall', mood: 'shocked'} : ['float', 'fly', 'hug'].includes(a.action) ? a : {...a, action: 'float', mood: shot.event.part === 'start' ? 'shocked' : a.mood ?? 'happy'});
    }
  }
  // Someone the voice does not call by name is still dressed once and stays dressed.
  const dressed = drama ? dressCast([...asked, ...people, ...list.flatMap(s => s.actors ?? [])], film.theme) : null, entered = new Set(); let line = -1;
  if (story) for (const shot of list) {
    const first = shot.sentence !== line, {speaker = null, label = null} = told_?.[shot.sentence] ?? {}, said = steps[shot.sentence].speaker; line = shot.sentence;
    shot.town = own; if (!shot.spot) delete shot.spot;
    if (told_ && parts[shot.sentence] !== shot.text) shot.about = parts[shot.sentence].slice(0, 400);
    if (drama) {
      // One story keeps one number, so a place looks the same each time.
      const kind = districts?.[shot.sentence] ?? standIn(shot.spot, world);
      shot.scenery = {kind, seed: own + Math.max(0, Object.keys(settings).indexOf(kind))};
      if (districts) Object.assign(shot.scenery, {full:.94, mood:roleOf(shot.actors[0]).mood});
      shot.place = 'plain'; shot.actors = shot.actors.map(a => ({...a, look: a.look ?? dressed.get(a.name)}));
      shot.about = parts[shot.sentence].slice(0, 400);
      if (film.theme === 'kabut' && !label && !speaker && !shot.silent && cards[kind] && !entered.has(kind) && first) { shot.card = cards[kind]; entered.add(kind); }
    }
    // People who are talking are cut like a conversation: nothing dissolves between two lines.
    const before = list[list.indexOf(shot) - 1]; if (speaker && before && told_[before.sentence]?.speaker && (before.spot ?? before.place) === (shot.spot ?? shot.place) && before.time === shot.time) shot.via = 'cut';
    // A silent face still answers the one who spoke.
    if (speaker) shot.speaker = said ?? speaker[0].toUpperCase() + speaker.slice(1); else delete shot.speaker;
    if (label && first) shot.label = label;
  }
  if (style === 'ara') {
    markAraWords(list, source, speech);
    planAra(list);
  }
  const joined = () => (story?.people ?? []).map((p, i) => ({...people[i], own_: p.look})).map(({base, name, colors, own_, auto}) => ({base, name, ...(colors ? {colors} : {}), ...(dressed?.get(name) ? {look: dressed.get(name)} : own_ ? {look: own_} : {}), auto}));
  // Only the reading: who, where and how long, without a single picture.
  if (bare) return {people: joined(), notes: story?.notes ?? [], lines: parts, scenes: list.map(({spot, frames, actors}) => ({spot, frames, actors}))};
  const scenes = list.map(({text: caption, sentence, via, frames, topic, ...step}, index) => {
    // Spare picture on both sides keeps moving through a transition.
    const length = Math.min(10, Math.ceil((frames + handle * 2) / 30)), inset = Math.min(handle, length * 30 - frames), {figure} = understand(parts[sentence]), dissolve = fit(index);
    return {caption, frames, inset, seconds: length, dissolve, ...(dissolve && via !== 'dissolve' ? {via} : {}),
      ...compose(caption, {ratio, look, style, index: index ? from + index : from, seconds: length, seed: 101 + index, ...step, topic, ...(series ? {series} : {}), ...(figure ? {figure} : {}), frames, inset,
        ...(format === 'none' ? {} : {format, day: days[sentence]}), step: from + sentence + 1, steps: from + parts.length})};
  });
  const title = parts[0].replace(/[.!?…]+$/, '').slice(0, 56);
  return {title, ratio, look, style, format, scenes, people: joined(), notes: story?.notes ?? []};
}
