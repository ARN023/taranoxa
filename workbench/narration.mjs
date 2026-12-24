// Narration in, scenes out. No model and no network: sentences are split, topics
// are recognised from a small Indonesian and English vocabulary, and every scene is
// ordinary graph/1 data that the studio can edit afterwards.
import {artDirection, looks} from '../src/graph/direction.js';
import {createCompiler} from '../src/graph/compiler.js';
import {validateScene} from '../src/scene/spec.js';
import {characters, direct, isPlace, persona, readActors, times, weathers} from './cast.mjs';
import {badge, formats, flatArt, recording, styleOf} from './styles.mjs';
import {film2d, film3d} from './staging.mjs';
import {direct as shoot, joins, motion, moves, shots} from './shots.mjs';

// Plane units. drawPlane covers the surface, so a tall frame shows only the middle.
export const layouts = {
  '9:16': {width: 300, size: 32, caption: 512, centre: 270, scale: 1, distance: 10, lift: 1.15},
  '1:1': {width: 610, size: 38, caption: 574, centre: 285, scale: 1.2, distance: 8, lift: .95},
  '16:9': {width: 960, size: 42, caption: 606, centre: 290, scale: 1.3, distance: 8, lift: .9},
};
export const maxSeconds = 60, maxLength = 1500;

// Order matters: the first topic with the best score wins.
const topics = [
  ['system', 'tata-surya solar-system orbit mengorbit satelit satellite'],
  ['saturn', 'saturnus saturn cincin ring rings planet planets'],
  ['blackhole', 'lubang-hitam black-hole singularitas gravitasi gravity'],
  ['galaxy', 'galaksi galaxy semesta universe bintang star stars nebula angkasa antariksa space kosmos'],
  ['earth', 'bumi earth dunia world benua global negara'],
  ['moon', 'bulan moon lunar purnama'],
  ['sun', 'matahari sun solar panas heat cahaya api fire energi energy'],
  ['helix', 'dna gen gene genetik sel cell virus bakteri biologi molekul'],
  ['ocean', 'laut samudra ocean sea ombak wave waves air water sungai danau ikan paus'],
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

export function durations(parts) {
  const seconds = parts.map(p => Math.min(9, Math.max(2, Math.round(p.split(/\s+/).length / 2.6 + .8))));
  let total = seconds.reduce((a, b) => a + b, 0);
  while (total > maxSeconds) {
    const longest = seconds.indexOf(Math.max(...seconds));
    if (seconds[longest] <= 2) throw Error('Narasi terlalu panjang untuk satu video ' + maxSeconds + ' detik.');
    seconds[longest]--; total--;
  }
  return seconds;
}

const mul = (a, b) => ['*', a, b], add = (a, b) => ['+', a, b];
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
function living(concept, c, {look, seconds, layout, seed, shot, move, span}) {
  const person = concept === 'character';
  const intent = {seconds, seed, art: {look, quality: 'draft', haze: .45},
    subjects: [{id: 'land', kind: 'landscape', options: {grove: person ? 'canopy' : 'pine', trees: person ? 22 : 40, water: false, level: 0, gap: person ? 5 : 3}},
      ...(person ? [{id: 'hero', kind: 'actor', at: [0, 0, 1], options: {species: 'hare'}}] : [])],
    camera: {type: 'perspective', ...{close: {x: .7, y: 1.9, z: 4.6, ty: 1.05}, medium: {x: -.8, y: 2, z: 6, ty: .9}, insert: {x: 0, y: 2.4, z: 7.5, ty: .8}, high: {x: 1, y: 6, z: 7, ty: .6}}[shot] ?? {x: 0, y: 3.4, z: layout.distance * 1.15, ty: .8}, fov: 42}};
  const lens = motion(move, shot, span);
  intent.camera.z = ['/', intent.camera.z, lens.zoom];
  return createCompiler().intent(intent).scene;
}

const fade = (from, to) => ({keys: [[from, 0], [to, 1]], ease: 'smooth'});

// Topics that a place, a character or a mark already shows.
const cosmic = new Set(['saturn', 'blackhole', 'system', 'galaxy', 'moon', 'sun', 'earth', 'rocket']);
const scenic = new Set(['character', 'forest', 'city', 'mountain', 'ocean', 'question', 'nova']);

const tag = concept => scenic.has(concept) || concept === 'clock' ? null : concept;
// What a sentence shows apart from its people. Hours count as a clock, "every day" does not.
function subject(sentence, step) {
  const {concept, keyword} = understand(sentence), actors = step.actors ?? [];
  if (concept === 'clock') return /^(waktu|jam|detik|menit|time|sejarah|history)/.test(stem(keyword)) ? 'clock' : null;
  if (!actors.length) return ['forest', 'city', 'mountain', 'ocean', 'character'].includes(concept) ? null : concept;
  if (actors.some(a => characters.find(ch => ch.id === a.base).words.includes(stem(keyword)))) return null;
  if (concept === 'rain' && step.weather === 'rain') return null;
  if (concept === 'heart' && actors.some(a => a.action === 'love') || concept === 'rocket' && actors.some(a => a.action === 'fly')) return null;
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
  const {layers, lens} = (style.spatial ? film3d : film2d)({...o, picture, solid, ratio, reserve: marks.reduce((n, m) => n + (m.repeat ?? 1) + 8, 0)});
  if (marks.length) layers.push({space: '2d', nodes: marks});
  return {scene: {version: 1, kind: 'graph', params: {seconds, tone: 'custom'}, graph: {version: 1, seed, background: '#070617', ...(materials ? {materials} : {}),
    bindings: [...base, ...(style.overlay ? [['detik', add(10, ['floor', 't'])]] : []), ['beat', style.step ? ['/', ['floor', mul('t', style.step)], style.step] : 't']],
    direction: artDirection({look, quality: 'draft', haze: 0, ...(lens ? {lens} : {}), ...(style.render ? {finish: style.render} : {})}), layers}}, lens};
}

// Four decimals are far below a pixel and keep saved scenes small.
const compact = scene => JSON.parse(JSON.stringify(scene, (_, v) => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v));

export function compose(part, {ratio = '9:16', look = 'twilight', index = 0, seconds = 4, seed = 1, style: styleId = 'kosmik', actors = [], place = 'park', night = false, time = night ? 'malam' : 'siang', weather = 'clear', shot = 'full', move = 'still', angle = 0, span = 1, topic = null, figure: told, format = 'none', step = 1, steps = 1, day = step} = {}) {
  const layout = layouts[ratio];
  if (!layout) throw Error('Pilih rasio 9:16, 1:1, atau 16:9.');
  if (!looks.includes(look)) throw Error('Pilih nuansa yang tersedia.');
  const style = styleOf(styleId);
  actors = readActors(actors);
  if (!isPlace(place)) throw Error('Pilih tempat yang tersedia.');
  if (!times.some(x => x.id === time) || !weathers.some(x => x.id === weather)) throw Error('Pilih waktu dan cuaca yang tersedia.');
  if (shot !== 'stage' && !shots.some(x => x.id === shot) || !moves.some(x => x.id === move)) throw Error('Pilih shot dan gerak kamera yang tersedia.');
  if (!Number.isInteger(angle) || angle < 0 || angle > 11 || !(span > 0 && span <= 1)) throw Error('Sudut kamera tidak valid.');
  if (topic !== null && !concepts.includes(topic)) throw Error('Gambar sisipan tidak dikenal.');
  // Over the shoulder needs a shoulder, and an insert needs something to show.
  if (shot === 'ots' && actors.length < 2) shot = 'medium';
  if (shot === 'insert' && !topic) shot = actors.length ? 'close' : 'wide';
  if (!formats.some(f => f.id === format)) throw Error('Pilih format yang tersedia.');
  const framing = {format, step, steps, day};
  const seen = understand(part), {keyword} = seen, figure = told ?? seen.figure;
  // A shot may hold only half the sentence, so the sentence decides the picture.
  const concept = topic ?? seen.concept;
  const c = artDirection({look});
  const hook = index === 0;
  const enter = {keys: [[0, 0], [Math.min(.45, .8 / seconds), 1]], ease: 'backOut'};
  const bindings = [['enter', enter], ['late', fade(Math.min(.5, .6 / seconds), Math.min(.8, 1.4 / seconds))], ['spin', mul('t', .7)]];
  const plain = w => stem(w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''));
  const names = actors.map(a => a.name.toLowerCase().split(/\s+/).at(-1));
  const highlight = part.split(/\s+/).find(w => names.includes(plain(w))) ?? part.split(/\s+/).find(w => plain(w) === stem(keyword));
  const {color, accent = c.accent, family, shade} = style.words;
  const many = part.split(/\s+/).length;
  // Outlined words sit on the picture itself. Two shots may share one breath of speech.
  const words = {space: '2d', nodes: [{type: 'text', text: part, x: 640, y: layout.caption, size: Math.round(layout.size * (hook ? 1.12 : 1)), weight: 800,
    align: 'center', color, fit: layout.width, lines: 4, accent, stroke: shade, lineWidth: 9, ...(family ? {family} : {}), ...(highlight ? {highlight} : {}),
    reveal: fade(0, Math.min(.8, Math.max(.2, many / 4.2 / seconds)) )}]};
  if (styleId !== 'kosmik' || actors.length || format !== 'none') {
    const {scene, lens} = filmed({figure}, {ratio, look, style, actors: shot === 'insert' ? [] : actors, place, time: styleId === 'kosmik' || style.dark ? 'malam' : time, weather, shot, move, angle, span, topic: shot === 'insert' ? topic : null, seconds, seed, base: bindings, framing});
    scene.graph.layers.push(words);
    return {concept, keyword, scene: validateScene(compact(scene)), made: {ratio, look, index, seconds, seed, style: styleId, actors, place, time, weather, shot, move, angle, span, topic, ...(told ? {figure: told} : {}), ...(lens ? {lens} : {}), ...framing}};
  }
  const record = {ratio, look, index, seconds, seed, style: styleId, actors, place, time, weather, shot, move, angle, span, topic, ...(told ? {figure: told} : {})};
  if (concept === 'forest' || concept === 'character') {
    const scene = living(concept, c, {look, seconds, layout, seed, shot, move, span});
    scene.graph.direction = artDirection({look, quality: 'draft', haze: .45, lens: {bloom: .3, vignette: .35}});
    scene.graph.bindings = [...(scene.graph.bindings ?? []), ...bindings];
    scene.graph.layers = [...scene.graph.layers, words];
    return {concept, keyword, scene: validateScene(scene), made: record};
  }
  const made = art[concept](c, {figure});
  const sky = {space: '2d', nodes: [
    rect(0, 0, 1280, 720, c.zenith, {gradient: {line: [0, 0, 0, 720], stops: [[0, '#070617'], [.55, c.zenith], [1, c.water]]}}),
    circle(640 - layout.width / 2, 120, 210, c.horizon, {glow: true, opacity: .28}),
    circle(640 + layout.width / 2, 430, 240, c.water, {glow: true, opacity: .55}),
    {type: 'particles', x: 160, y: 0, w: 960, h: 720, count: 260, radius: 1.4, speed: 3, color: '#eef0ff', opacity: .7},
  ]};
  // Each cut finds a new size and side of the subject.
  const lens = motion(move, shot, span), size = {wide: .82, high: .9, close: 1.75, insert: 1.08, medium: 1.3}[shot] ?? 1, side = ({wide: 0, close: .55, medium: -.3}[shot] ?? 0) * (index % 2 ? -1 : 1);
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
    layers: [sky, stage, ...(drift.length ? [{space: '2d', blur: 6, nodes: drift}] : []), words]}};
  return {concept, keyword, scene: validateScene(scene), made: record};
}

export function storyboard(text, {ratio = '9:16', look = 'twilight', style = 'kosmik', cast = [], format = 'none', from = 0, room = 32} = {}) {
  const parts = split(text), seconds = durations(parts);
  if (parts.length > room) throw Error('Lini masa maksimal 32 klip.');
  // "Hari 3" in the narration sets the counter. Without any, each sentence is a day.
  const ordinal = ['', 'pertama', 'kedua', 'ketiga', 'keempat', 'kelima', 'keenam', 'ketujuh'];
  const told = parts.map(p => { const found = p.toLowerCase().match(/\b(?:hari(?: ke)?|day)[ -](\d{1,4}|pertama|kedua|ketiga|keempat|kelima|keenam|ketujuh)\b/)?.[1]; return found && (Number(found) || ordinal.indexOf(found)); });
  let today = 1;
  const days = parts.map((_, i) => told.some(Boolean) ? today = told[i] || today : from + i + 1);
  // The cosmic style without a cast keeps its own pictures for every topic.
  const cosmicOnly = style === 'kosmik' && !cast.length && format === 'none';
  const steps = cosmicOnly ? parts.map(() => ({place: 'space', time: 'malam', weather: 'clear', actors: []})) : direct(parts, cast);
  if (!cosmicOnly) for (const [i, step] of steps.entries()) {
    if (style === 'kosmik' && step.place === 'park') step.place = 'space';
    if (!step.actors.length && understand(parts[i]).concept === 'character') step.actors = [{...persona('boy'), action: 'wave'}];
    // With nobody on stage the picture is the subject, so the place follows it.
    if (!step.actors.length) {
      const {concept} = understand(parts[i]);
      step.place = cosmic.has(concept) ? 'space' : {forest: 'forest', city: 'city', mountain: 'mountain', ocean: 'beach'}[concept] ?? step.place;
    }
  }
  const list = shoot(parts, steps, seconds, {room, tense: ['horor', 'cctv'].includes(style), topicOf: cosmicOnly ? sentence => understand(sentence).concept : subject});
  const scenes = list.map(({text: caption, sentence, via, frames, topic, ...step}, index) => {
    const length = Math.ceil(frames / 30), {figure} = understand(parts[sentence]), join = joins.find(j => j.id === via);
    return {caption, frames, seconds: length, dissolve: join.frames, ...(join.frames && via !== 'dissolve' ? {via} : {}),
      ...compose(caption, {ratio, look, style, index: index ? from + index : from, seconds: length, seed: 101 + index, ...step, topic, ...(figure ? {figure} : {}), span: frames / (length * 30),
        ...(format === 'none' ? {} : {format, day: days[sentence]}), step: from + sentence + 1, steps: from + parts.length})};
  });
  const title = parts[0].replace(/[.!?…]+$/, '').slice(0, 56);
  return {title, ratio, look, style, format, scenes};
}
