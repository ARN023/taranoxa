// Rooms with something in every corner, for toy figures. Patterns, signs and faces are
// drawn on the surfaces. Loose things are marked, so an event can lift or drop them.
import {add, mul, sin} from './acting.mjs';
import {blend} from './locations.mjs';

const tau = Math.PI * 2;
const rect = (x, y, w, h, color, more = {}) => ({type: 'rect', x, y, w, h, color, ...more}), circle = (x, y, radius, color, more = {}) => ({type: 'circle', x, y, radius, color, ...more}), oval = (x, y, rx, ry, color, more = {}) => circle(x, y, rx, color, {sy: ry / rx, ...more});
const shape = (points, color, more = {}) => ({type: 'path', points, color, closed: true, ...more}), line = (points, stroke, lineWidth, more = {}) => ({type: 'path', points, color: 'none', stroke, lineWidth, ...more});
const group = (children, more = {}) => ({type: 'group', children, ...more}), label = (text, x, y, size, color, more = {}) => ({type: 'text', text, x, y, size, color, weight: 800, align: 'center', ...more});

const box = (x, y, z, w, h, d, color, more = {}) => ({type: 'box', x, y, z, w, h, d, color, roughness: .5, ...(Math.min(w, h, d) > .012 ? {round: +Math.min(.09, Math.min(w, h, d) * .26).toFixed(3)} : {}), ...more});
const tube = (x, y, z, radius, height, color, more = {}) => ({type: 'cylinder', x, y, z, radius, height, color, roughness: .45, ...more});
const ball = (x, y, z, radius, color, more = {}) => ({type: 'sphere', x, y, z, radius, color, roughness: .4, ...more});
const sheet = (x, y, z, w, h, pixels, art, more = {}) => ({type: 'panel', x, y, z, w, h, pixels, roughness: .85, art, ...more});
const roll = i => { const v = Math.sin(i * 91.7 + 3) * 43758.5453; return v - Math.floor(v); };
const bright = ['#ff6b5e', '#ffb52e', '#3fb8a8', '#5a8bf0', '#b57bea', '#7cc46b'];

// Patterns.
const planks = (a, b) => [rect(0, 0, 2048, 2048, a), {type: 'rect', repeat: 72, x: ['-', ['*', 128, ['mod', 'i', 4]], ['*', 64, ['mod', ['floor', ['/', 'i', 4]], 2]]], y: ['*', 32, ['floor', ['/', 'i', 4]]], w: 126, h: 30, color: b, opacity: mul(.42, 'rand')}, {type: 'rect', repeat: 18, x: 0, y: mul('i', 32), w: 512, h: 2, color: blend(b, '#2a1608', .45), opacity: .5}];
const tiles = (a, b) => [rect(0, 0, 2048, 2048, a), {type: 'rect', repeat: 36, x: ['+', ['*', 128, ['mod', 'i', 4]], ['*', 64, ['mod', ['floor', ['/', 'i', 4]], 2]]], y: ['*', 64, ['floor', ['/', 'i', 4]]], w: 64, h: 64, color: b}, {type: 'rect', repeat: 8, x: 0, y: mul('i', 64), w: 512, h: 2, color: '#ffffff', opacity: .5}, {type: 'rect', repeat: 8, x: mul('i', 64), y: 0, w: 2, h: 512, color: '#ffffff', opacity: .5}];
const stripes = (a, b) => [rect(0, 0, 1024, 1024, a), {type: 'rect', repeat: 13, x: mul('i', 20), y: 0, w: 9, h: 256, color: b, opacity: .5}];
const view = night => [rect(0, 0, 256, 256, night ? '#1d2a5e' : '#8fd6ff'), ...(night ? [circle(190, 60, 24, '#fff3c0'), {type: 'circle', repeat: 14, x: ['mod', mul('i', 71), 256], y: ['mod', mul('i', 43), 140], radius: 2, color: '#ffffff'}] : [circle(196, 58, 26, '#fff0a0'), oval(70, 74, 40, 15, '#ffffff'), oval(96, 64, 26, 15, '#ffffff')]), oval(60, 262, 130, 74, night ? '#24506a' : '#7ccb6a'), oval(220, 268, 110, 60, night ? '#1c4058' : '#5fb35a')];
const flags = [line([[0, 10], [128, 44, 384, 44, 512, 10]], '#8a6a4a', 3), ...Array.from({length: 13}, (_, i) => { const u = (i + .5) / 13, y = 10 + 102 * u * (1 - u); return shape([[u * 512 - 15, y], [u * 512 + 15, y], [u * 512, y + 38]], bright[i % 6]); })];
const posters = {
  sky: [rect(0, 0, 160, 200, '#26306e', {corner: 8}), circle(80, 96, 26, '#ffc83d'), ...[42, 58, 74].map(r => oval(80, 96, r, r * .46, 'none', {stroke: '#8f9be0', lineWidth: 2})), circle(38, 96, 7, '#7fd0ff'), circle(136, 104, 9, '#ff9a76'), circle(92, 62, 6, '#9fe06a'), label('PLANET', 80, 180, 22, '#ffffff')],
  letters: [rect(0, 0, 160, 200, '#fff6df', {corner: 8}), label('A', 46, 84, 64, '#e8503f'), label('b', 112, 88, 64, '#3f7fd0'), label('C', 78, 164, 66, '#3fa06a')],
  plant: [rect(0, 0, 160, 200, '#e6f5da', {corner: 8}), line([[80, 172], [84, 120, 76, 90, 80, 52]], '#4f9a4a', 7), shape([[80, 110], [40, 96, 30, 70, 34, 60], [66, 62, 80, 84, 80, 110]], '#6fc05a'), shape([[80, 92], [118, 80, 130, 54, 124, 44], [94, 48, 80, 66, 80, 92]], '#5fb04a'), circle(80, 44, 17, '#ff8fb1'), circle(80, 44, 7, '#ffd84a')],
  star: [rect(0, 0, 160, 200, '#ff9f6b', {corner: 8}), circle(80, 86, 46, '#ffd84a'), oval(64, 80, 5, 9, '#3a2418'), oval(96, 80, 5, 9, '#3a2418'), line([[58, 100], [70, 118, 90, 118, 102, 100]], '#3a2418', 5), label('HEBAT!', 80, 176, 26, '#ffffff')],
};
const clockFace = [circle(64, 64, 62, '#ffffff'), circle(64, 64, 60, 'none', {stroke: '#39405a', lineWidth: 7}), ...Array.from({length: 12}, (_, i) => rect(-2, -50, 4, 9, '#39405a', {x: 64, y: 64, rz: i * tau / 12})).map(n => group([{...n, x: -2, y: -50, rz: 0}], {x: 64, y: 64, rz: n.rz})), group([rect(-3, -28, 6, 32, '#39405a', {corner: 3})], {x: 64, y: 64, rz: 1.1}), group([rect(-2, -42, 4, 46, '#e8503f', {corner: 2})], {x: 64, y: 64, rz: mul('t', .5)}), circle(64, 64, 5, '#39405a')];

// Small things.
const book = (c, open) => open ? group([box(-.17, .02, 0, .34, .04, .46, c, {rz: .1}), box(.17, .02, 0, .34, .04, .46, c, {rz: -.1}), sheet(-.17, .05, 0, .3, .42, 64, [rect(0, 0, 64, 90, '#fffaf0'), {type: 'rect', repeat: 8, x: 8, y: ['+', 12, mul('i', 9)], w: 46, h: 3, color: '#9aa3b8'}], {rx: -Math.PI / 2, ry: .1}), sheet(.17, .05, 0, .3, .42, 64, [rect(0, 0, 64, 90, '#fffaf0'), rect(10, 12, 44, 30, '#9fd8f0'), {type: 'rect', repeat: 4, x: 8, y: ['+', 50, mul('i', 9)], w: 46, h: 3, color: '#9aa3b8'}], {rx: -Math.PI / 2, ry: -.1})]) : group([box(0, .05, 0, .36, .1, .48, c), box(.02, .05, 0, .35, .07, .45, '#fffaf0', {round: .01})]);
const pencil = c => group([tube(0, 0, 0, .025, .36, c), {type: 'cone', y: .22, radius: .025, height: .08, color: '#f0d0a0'}, tube(0, -.19, 0, .027, .05, '#ff9fb0')]);
const pack = (c, d) => group([box(0, .3, 0, .5, .6, .3, c, {round: .12}), box(0, .2, .17, .36, .28, .1, d, {round: .05}), box(0, .54, .1, .44, .12, .16, d, {round: .05}), {type: 'torus', y: .62, radius: .07, tube: .02, color: d}]);
const desk = top => group([box(0, .74, 0, 1.2, .09, .72, top), box(0, .62, -.02, 1.06, .14, .6, blend(top, '#5a3418', .25)), ...[[-.52, -.28], [.52, -.28], [-.52, .28], [.52, .28]].map(([x, z]) => tube(x, .35, z, .035, .7, '#8f9bb0', {metalness: .3}))]);
const chair = c => group([box(0, .46, 0, .52, .08, .5, c), box(0, .86, -.24, .52, .44, .07, c), ...[[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].map(([x, z]) => tube(x, .22, z, .026, .44, '#8f9bb0', {metalness: .3}))]);
const cupOf = c => group([tube(0, .1, 0, .09, .2, c), ...[0, 1, 2].map(i => group([pencil(bright[i + 1])], {x: (i - 1) * .04, y: .26, rz: (1 - i) * .18}))]);
const globe = group([tube(0, .03, 0, .16, .05, '#7a5238'), tube(0, .12, 0, .025, .18, '#d8a94a'), ball(0, .42, 0, .25, '#4fa3e0'), ...[[-.1, .5, .19, .13], [.12, .36, .2, .1], [-.2, .34, .1, .09], [.02, .62, .12, .08]].map(([x, y, z, r]) => ({type: 'sphere', x, y, z, radius: r, sz: .45, color: '#7ccb6a', roughness: .5})), {type: 'torus', y: .42, radius: .3, tube: .016, color: '#d8a94a', rx: .3}]);
const apple = group([ball(0, .12, 0, .12, '#e8432f'), tube(0, .26, 0, .012, .08, '#6a4a2e'), {type: 'sphere', x: .05, y: .27, radius: .05, sy: .35, color: '#6fc05a'}]);
const bowl = group([ball(0, .24, 0, .27, '#bfe9ff', {opacity: .34, roughness: .05}), ball(0, .2, 0, .23, '#5fb8f0', {opacity: .55, roughness: .05, sy: .8}), group([ball(0, 0, 0, .075, '#ff8a2a', {sx: 1.35}), {type: 'cone', x: -.13, radius: .06, height: .1, rz: -Math.PI / 2, color: '#ffb05a'}], {y: add(.22, mul(.02, sin(mul('t', 2)))), ry: mul('t', .9)})]);
const football = group([ball(0, .2, 0, .2, '#ffffff'), ...[[0, .2, .19], [.16, .28, .08], [-.15, .3, .1], [.04, .38, -.02], [-.05, .08, .15]].map(([x, y, z]) => ball(x, y, z, .055, '#2a2d3a'))]);
const plant = c => group([tube(0, .2, 0, .24, .4, '#e07a5f', {top: .28}), tube(0, .4, 0, .25, .03, '#5a3b28'), ...Array.from({length: 7}, (_, i) => group([{type: 'sphere', y: .34, radius: .3, sx: .34, sz: .16, color: i % 2 ? c : blend(c, '#ffffff', .16), roughness: .5}], {y: .4, rz: Math.sin(i * tau / 7) * .75, rx: Math.cos(i * tau / 7) * .75}))]);
const lampOf = lit => group([tube(0, .5, 0, .012, 1, '#5a6070'), {type: 'cylinder', y: -.06, radius: .34, top: .14, height: .24, color: '#ffffff', roughness: .4}, ball(0, -.16, 0, .13, '#fff3c0', {emissive: lit ? '#ffcf70' : '#8a7a50'})]);
const sash = (w, h, night) => group([sheet(0, 0, .02, w, h, 256, view(night), {unlit: true}), ...[[0, h / 2, w + .22, .13], [0, -h / 2, w + .34, .16], [0, 0, w, .06]].map(([x, y, a, b]) => box(x, y, .06, a, b, .16, '#ffffff')), ...[-w / 2, 0, w / 2].map(x => box(x, 0, .06, x ? .13 : .06, h, .16, '#ffffff'))]);
const curtain = (w, h, c) => group([-1, 1].flatMap(s => [0, 1, 2].map(i => ({type: 'cylinder', x: s * (w / 2 + .02 + i * .11), z: .14, radius: .075, height: h, color: i % 2 ? c : blend(c, '#ffffff', .18), roughness: .8}))));

// Shell: floor, three walls with a dado, skirting and a ceiling.
function shell({floor, wall, dado, trim, half = 4.9, back = -4.4, front = 6}) {
  const deep = front - back, mid = (front + back) / 2, list = [sheet(0, .012, mid, half * 2, deep, 512, floor, {rx: -Math.PI / 2, roughness: .55}), sheet(0, 5.6, mid, half * 2, deep, 64, [rect(0, 0, 1024, 1024, '#fffaf0'), {type: 'rect', repeat: 6, x: ['+', 4, ['*', 11, 'i']], y: 0, w: 1, h: 80, color: '#e6d8c0'}], {rx: Math.PI / 2})];
  for (const [x, z, ry, w] of [[0, back, 0, half * 2], [-half, mid, tau / 4, deep], [half, mid, -tau / 4, deep], [0, front, Math.PI, half * 2]]) list.push(group([sheet(0, 2.8, 0, w, 5.6, 256, wall.art ?? [rect(0, 0, 1024, 1024, wall.color)]), ...(z === front ? [] : [box(0, .66, .03, w, 1.32, .08, dado, {round: 0, roughness: .7}), box(0, 1.34, .07, w, .09, .14, trim), box(0, .1, .08, w, .2, .12, trim), {type: 'box', repeat: Math.round(w / .8), x: add(-w / 2 + .4, mul('i', .8)), y: .72, z: .075, w: .04, h: 1.1, d: .02, color: blend(dado, '#000000', .14)}])], {x, z, ry}));
  return list.map(node => ({x: 99, z: 99, r: 0, node}));
}

export const rooms = {
  school({s, guest, chalk = ['HARI INI', 'IPA']}) {
    const list = shell({floor: planks('#e0a868', '#b9763c'), wall: {color: '#fdeecb'}, dado: '#7cc4b4', trim: '#fff8ea'}), put = (x, z, r, node, more = {}) => list.push({x, z, r, node: group([node], {x, z}), ...more});
    const fixed = (x, z, node) => put(x, z, .05, node);
    fixed(0, -4.3, group([box(0, 2.62, .04, 4.3, 2.0, .12, '#c98a4e'), sheet(0, 2.62, .12, 4.04, 1.76, 512, [rect(0, 0, 512, 224, '#2f6b55'), rect(20, 30, 150, 90, '#3a7a62', {opacity: .5}), rect(300, 120, 180, 70, '#3a7a62', {opacity: .5}), label(chalk[0], 256, 74, 50, '#f4f8ee'), label(chalk[1] ?? '', 256, 150, 72, '#ffe28a'), circle(62, 168, 24, 'none', {stroke: '#ffb0a8', lineWidth: 5}), line([[62, 144], [66, 132]], '#a8e0a0', 5), line([[104, 190], [104, 146]], '#ffffff', 5), line([[92, 158], [104, 144], [116, 158]], '#ffffff', 5), ...[0, 1, 2].map(i => circle(420 + i * 30, 180 - i * 16, 7, '#f4f8ee')), line([[396, 40], [420, 24, 440, 56, 470, 36]], '#9fd8ff', 5)]), box(0, 1.58, .2, 4.2, .08, .2, '#c98a4e'), ...[0, 1, 2].map(i => box(-1.4 + i * .3, 1.65, .22, .18, .05, .05, ['#ffffff', '#ffe28a', '#ffb0a8'][i])), box(1.5, 1.68, .22, .34, .1, .12, '#5a6fb8')]));
    fixed(-3.35, -4.3, sheet(0, 2.7, .06, .95, 1.19, 160, posters.sky)); fixed(3.35, -4.3, group([sheet(0, 3.0, .06, .95, 1.19, 160, posters.letters), sheet(-.05, 1.95, .07, .62, .78, 160, posters.star)]));
    fixed(0, -4.28, sheet(0, 4.2, .1, 9.4, .95, 512, flags)); fixed(2.55, -4.28, sheet(0, 4.05, .16, .74, .74, 128, clockFace));
    for (const [x, ry] of [[-4.78, tau / 4], [4.78, -tau / 4]]) for (const z of [-2.2, 1.4]) list.push({x: 99, z: 99, r: 0, node: group([sash(2, 1.9, s.night), curtain(2.1, 2.2, '#ff8f7a')], {x, y: 2.75, z, ry})});
    fixed(-4.1, -3.5, group([box(0, .95, 0, 1.3, 1.9, .5, '#d9935a'), ...[0, 1, 2].flatMap(j => [box(0, .42 + j * .56, .06, 1.14, .5, .44, '#8a5530'), ...[0, 1, 2, 3, 4, 5, 6].map(k => box(-.46 + k * .15, .4 + j * .56, .16, .11, .34 + roll(j * 7 + k) * .1, .3, bright[(j * 3 + k) % 6], {rz: k === 6 ? -.22 : 0}))]), ball(.3, 2.08, 0, .18, '#ffd84a')]));
    put(3.7, -3.2, .8, group([box(0, .5, 0, 1.7, 1, .8, '#d08a52'), box(0, 1.04, 0, 1.86, .1, .92, '#e8a868'), ...[-.5, 0, .5].map(x => box(x, .56, .41, .42, .66, .04, '#b9743f'))])); put(3.35, -3.1, .3, globe, {y: 1.09, loose: 1.1}); put(4.05, -3.1, .2, apple, {y: 1.09, loose: 1.5}); put(3.75, -2.95, .2, book('#5a8bf0'), {y: 1.09, loose: .8});
    const tops = [[-2.6, -1.9], [0, -2.3], [2.4, -1.4], [-3.1, .9], [3, 1.5], [-1.4, 2.8], [1.5, 3.2]];
    tops.forEach(([x, z], i) => {
      put(x, z, .75, desk(i % 2 ? '#f0b870' : '#eaa85e'), {loose: .55 + roll(i) * .5}); put(x + .1, z + .75, .4, group([chair(bright[(i + 2) % 6])], {ry: Math.PI + (roll(i + 5) - .5) * .5}), {loose: .35 + roll(i + 3) * .9});
      put(x - .25, z, .2, group([book(bright[i % 6], i % 3 === 0)], {ry: (roll(i) - .5) * .8}), {y: .79, loose: 1.1 + roll(i + 9) * .9}); if (i % 2) put(x + .35, z - .1, .15, cupOf(bright[(i + 3) % 6]), {y: .79, loose: 1.3 + roll(i + 12) * .8});
    });
    put(.38, -2.25, .2, bowl, {y: .79, loose: 1.35}); put(-3.9, -1.2, .3, pack('#5a8bf0', '#ffd84a'), {loose: 1.7}); put(3.9, .1, .3, pack('#ff6b5e', '#fff0d0'), {loose: 1.2}); put(1.2, -.4, .2, football, {loose: 1.9}); put(4.3, -1.6, .35, plant(s.leaf), {loose: .4}); put(-4.35, 2.6, .35, plant('#5fb04a'), {loose: .5});
    for (const [i, c] of bright.entries()) put(-2 + i * .8, -.9 + (i % 3) * .7, .1, group([pencil(c)], {rz: Math.PI / 2, ry: i, y: .03}), {loose: 1.2 + roll(i + 30) * 1.6});
    for (let i = 0; i < 6; i++) put(-2.4 + i * .95, -1.2 + roll(i + 40) * 2, .1, sheet(0, .02, 0, .34, .46, 64, [rect(0, 0, 64, 87, '#ffffff'), {type: 'rect', repeat: 7, x: 9, y: ['+', 14, mul('i', 9)], w: 44, h: 3, color: '#8fa3c8'}], {rx: -Math.PI / 2}), {loose: 1.5 + roll(i + 50) * 1.5});
    for (const x of [-2.4, 2.4]) list.push({x: 99, z: 99, r: 0, node: group([lampOf(s.night)], {x, y: 4.7, z: -1.4})});
    // Classmates watch from their places.
    for (const [i, [x, z]] of [[-1.95, -2.75], [2.35, -2.45], [-3.3, -.2]].entries()) put(x, z, .45, guest(i), {loose: .75 + i * .28});
    return list;
  },
};
const cushion = c => box(0, 0, 0, .56, .44, .2, c, {round: .1}), frame = (w, h, art, c = '#c98a4e') => group([box(0, 0, 0, w + .12, h + .12, .07, c), sheet(0, 0, .04, w, h, 160, art)]);
const mug = c => group([tube(0, .09, 0, .08, .18, c), {type: 'torus', x: .1, y: .09, radius: .05, tube: .016, color: c}, tube(0, .175, 0, .066, .01, '#6a3f28')]), bottle = (c, h = .34) => group([tube(0, h / 2, 0, .07, h, c, {roughness: .15}), tube(0, h + .05, 0, .028, .12, c), tube(0, h + .12, 0, .034, .04, '#ffffff')]);
const pan = c => group([tube(0, .06, 0, .22, .1, c, {top: .24}), box(.42, .08, 0, .4, .05, .07, '#3a3f4d'), {type: 'sphere', y: .1, radius: .15, sy: .22, color: '#ffffff'}, {type: 'sphere', y: .135, radius: .06, sy: .5, color: '#ffc83d'}]);
const cactus = group([tube(0, .13, 0, .15, .26, '#ff9f6b', {top: .18}), box(0, .48, 0, .2, .52, .2, '#5fb04a', {round: .1}), box(.17, .5, 0, .12, .24, .12, '#5fb04a', {round: .06}), ball(0, .77, 0, .06, '#ff8fb1')]);
Object.assign(rooms, {
  house({s, guest}) {
    const list = shell({floor: planks('#d79a62', '#a86a38'), wall: {art: stripes('#ffe6c4', '#ffd3a6')}, dado: '#f4f0e6', trim: '#ffffff'}), put = (x, z, r, node, more = {}) => list.push({x, z, r, node: group([node], {x, z}), ...more}), fixed = (x, z, node) => put(x, z, .05, node);
    fixed(.1, .3, sheet(0, .02, 0, 4.6, 3.3, 512, [oval(256, 184, 250, 178, '#e8605a'), oval(256, 184, 222, 154, '#ffe2b8'), oval(256, 184, 204, 138, '#3fa8a0'), oval(256, 184, 120, 76, '#ffe2b8'), oval(256, 184, 100, 60, '#e8605a')], {rx: -Math.PI / 2}));
    fixed(-1.15, -3.35, group([box(0, .42, 0, 2.7, .42, 1.1, '#4f7fd8', {round: .14}), box(0, .92, -.42, 2.7, .95, .36, '#5f8ee6', {round: .16}), ...[-1.32, 1.32].map(x => box(x, .66, .02, .34, .74, 1.12, '#4672c8', {round: .15})), ...[-.62, .62].map(x => box(x, .68, .08, 1.2, .22, .86, '#6b9af0', {round: .1})), ...[-1.1, 1.1].flatMap(x => [-.4, .4].map(z => tube(x, .1, z, .05, .2, '#7a5238')))]));
    put(-1.95, -3.2, .3, group([cushion('#ffc83d')], {rz: .2}), {y: 1.02, loose: 1.3}); put(-.35, -3.2, .3, group([cushion('#ff7f6b')], {rz: -.24}), {y: 1.02, loose: 1.6});
    for (const [x, y, w, h, art] of [[-2.1, 2.9, .8, 1, posters.plant], [-1.05, 3.1, .66, .82, posters.star], [-.15, 2.8, .8, 1, posters.sky]]) fixed(x, -4.34, group([frame(w, h, art)], {y}));
    fixed(2.2, -4.36, group([sash(1.9, 1.9, s.night), curtain(2, 2.3, '#3fa8a0')], {y: 2.8}));
    fixed(2.35, -3.7, group([box(0, .45, 0, 2.1, .7, .7, '#c98a4e'), box(0, .84, 0, 2.2, .08, .78, '#e0a868'), ...[-.68, 0, .68].map(x => group([box(x, .46, .36, .6, .5, .04, '#b37240'), ball(x, .46, .4, .035, '#ffe08a')]))])); put(2.35, -3.65, .4, group([box(0, .46, 0, 1.3, .82, .12, '#23262f'), sheet(0, .47, .065, 1.2, .7, 160, [rect(0, 0, 160, 94, '#58c4f0'), circle(80, 60, 30, '#ffd84a'), oval(30, 24, 20, 8, '#ffffff'), rect(0, 74, 160, 20, '#6fc05a')], {unlit: true}), box(0, .03, .05, .5, .05, .28, '#23262f')]), {y: .88, loose: .9});
    fixed(-4.2, -2.6, group([box(0, 1.15, 0, .6, 2.3, 1.7, '#c98a4e'), ...[0, 1, 2, 3].flatMap(j => [box(.06, .34 + j * .54, 0, .54, .46, 1.54, '#80502c'), ...[0, 1, 2, 3, 4, 5].map(k => box(.16, .3 + j * .54, -.62 + k * .2, .32, .32 + roll(j * 7 + k) * .08, .14, bright[(j * 2 + k) % 6]))])]));
    put(.2, .15, .7, group([box(0, .42, 0, 1.4, .09, .8, '#e0a868', {round: .04}), ...[[-.56, -.28], [.56, -.28], [-.56, .28], [.56, .28]].map(([x, z]) => tube(x, .2, z, .04, .4, '#a86c40'))]), {loose: .5}); put(-.1, .1, .2, mug('#ff7f6b'), {y: .47, loose: 1.4}); put(.45, .2, .2, book('#5a8bf0', true), {y: .47, loose: 1.1}); put(.1, .32, .2, group([box(0, .03, 0, .14, .04, .34, '#2f3340')], {ry: .5}), {y: .47, loose: 1.8});
    put(3.9, -1.9, .4, group([tube(0, .05, 0, .24, .06, '#5a4a40'), tube(0, 1, 0, .025, 1.9, '#5a4a40'), {type: 'cylinder', y: 2.05, radius: .38, top: .22, height: .5, color: '#ffe6b0', emissive: s.night ? '#c98a30' : '#6a4a18'}]), {loose: .5}); put(-3.9, .4, .4, plant(s.leaf), {loose: .6}); put(4.1, 1.2, .3, cactus, {loose: 1.2});
    for (const [i, [x, z]] of [[-2.5, .9], [-2.1, 1.25], [-2.35, 1.1]].entries()) put(x, z, .2, box(0, .15, 0, .3, .3, .3, bright[i * 2], {round: .05, ry: i}), {y: i === 2 ? .3 : 0, loose: 1.2 + i * .5}); put(2.4, .9, .25, football, {loose: 1.8}); put(-1.4, 1.5, .2, group([box(0, .08, 0, .2, .16, .42, '#ff6b5e', {round: .07})], {ry: .6}), {loose: 1.5}); put(-1, 1.7, .2, group([box(0, .08, 0, .2, .16, .42, '#ff6b5e', {round: .07})], {ry: 1.4}), {loose: 2.1});
    list.push({x: 99, z: 99, r: 0, node: group([lampOf(s.night)], {x: 0, y: 4.7, z: -1.4})}); return list;
  },
  kitchen({s}) {
    const list = shell({floor: tiles('#fff4e0', '#8fd0c8'), wall: {color: '#ffe9c8'}, dado: '#ffffff', trim: '#ff8f6b'}), put = (x, z, r, node, more = {}) => list.push({x, z, r, node: group([node], {x, z}), ...more}), fixed = (x, z, node) => put(x, z, .05, node);
    const unit = (x, w, c) => group([box(x, .5, 0, w - .03, 1, .9, c), box(x, .52, .46, w - .2, .76, .04, blend(c, '#ffffff', .16)), box(x + w * .28, .74, .5, .05, .2, .04, '#ffffff'), box(x, .06, .02, w - .06, .12, .84, '#5a4a48', {round: 0})]);
    fixed(.4, -3.8, group([...[-1.85, -.95, .95, 1.85].map(x => unit(x, .9, '#ff7f6b')), box(0, 1.05, 0, 4.7, .1, 1, '#fff6e8'), box(0, .5, .02, .96, 1, .9, '#e9eef4'), box(0, .44, .48, .74, .5, .04, '#2f3340'), sheet(0, .44, .505, .62, .38, 64, [rect(0, 0, 64, 40, '#ff9a3a'), circle(32, 44, 26, '#ffd84a')], {unlit: true}), ...[-.3, -.1, .1, .3].map(x => ball(x, .86, .48, .045, '#2f3340')), ...[[-.22, -.2], [.22, -.2], [-.22, .2], [.22, .2]].map(([x, z]) => tube(x, 1.12, z, .15, .03, '#2f3340'))]));
    fixed(.4, -4.34, sheet(0, 1.75, .03, 4.7, 1.24, 512, [rect(0, 0, 512, 135, '#ffffff'), {type: 'rect', repeat: 48, x: ['+', 3, ['*', 32, ['mod', 'i', 16]]], y: ['+', 3, ['*', 45, ['floor', ['/', 'i', 16]]]], w: 27, h: 39, corner: 4, color: '#9fded4'}]));
    fixed(.4, -4.05, group([...[-1.75, 1.75].flatMap(x => [box(x, 3.1, 0, 1.2, 1.15, .6, '#ff7f6b'), box(x - .3, 3.1, .31, .54, 1, .04, '#ff9a88'), box(x + .3, 3.1, .31, .54, 1, .04, '#ff9a88')]), box(0, 2.75, .1, 1.1, .3, .8, '#e9eef4'), box(0, 3.3, 0, .6, .9, .5, '#e9eef4')]));
    fixed(-3.6, -3.75, group([box(0, 1.35, 0, 1.3, 2.7, 1, '#dff1f6', {round: .12}), box(0, 1.75, .51, 1.22, .03, .02, '#a9bcc8'), ...[2.1, 1.3].map(y => box(.45, y, .56, .07, .5, .07, '#8fa3b0')), ...[['#ffc83d', -.3, 2.2], ['#5a8bf0', .05, 2.35], ['#7cc46b', -.2, 1.9]].map(([c, x, y], i) => box(x, y, .53, .14, .14, .03, c, {rz: i * .3})), sheet(-.1, 1.15, .52, .5, .62, 96, [rect(0, 0, 96, 119, '#ffffff'), circle(48, 52, 26, '#ffd84a'), line([[36, 58], [42, 68, 54, 68, 60, 58]], '#3a2418', 4), circle(40, 46, 3, '#3a2418'), circle(56, 46, 3, '#3a2418')])]));
    for (const [x, z, node, h] of [[.38, -3.62, pan('#3a3f4d'), 1.2], [-1.6, -3.7, bottle('#7cc46b'), 1.5], [-1.35, -3.85, bottle('#ffc83d', .28), 1.9], [-1.1, -3.65, mug('#5a8bf0'), 1.3], [2.1, -3.7, group([box(0, .14, 0, .5, .28, .34, '#b57bea', {round: .08}), box(0, .3, 0, .36, .03, .1, '#3a2f4a')]), 1], [1.5, -3.65, group([tube(0, .05, 0, .26, .1, '#ffffff', {top: .32}), apple, group([apple], {x: .16, z: .08}), {type: 'sphere', x: -.13, y: .17, radius: .12, color: '#ffb52e'}]), 1.6]]) put(x, z, .2, node, {y: 1.12, loose: h});
    put(-.2, .1, .9, group([tube(0, .78, 0, .95, .09, '#ffffff'), tube(0, .4, 0, .08, .76, '#d8dee8'), tube(0, .04, 0, .42, .06, '#d8dee8')]), {loose: .5}); for (const [i, [x, z]] of [[-1.35, .4], [1, .5], [-.3, -1.05]].entries()) put(x, z, .4, group([chair(bright[i * 2 + 1])], {ry: [1.4, -1.3, 0][i]}), {loose: .5 + i * .45});
    put(-.45, .1, .2, group([tube(0, .02, 0, .2, .03, '#ffffff', {top: .22}), box(0, .09, 0, .26, .12, .2, '#e8b070', {round: .05})]), {y: .84, loose: 1.2}); put(.1, .25, .2, mug('#ffc83d'), {y: .84, loose: 1.7}); put(.05, -.2, .2, bottle('#ff7f6b', .24), {y: .84, loose: 1.4});
    for (const [x, ry] of [[-4.78, tau / 4], [4.78, -tau / 4]]) list.push({x: 99, z: 99, r: 0, node: group([sash(2, 1.8, s.night), curtain(2.1, 2.1, '#ffd84a')], {x, y: 2.8, z: -1, ry})}); put(4.05, -2.6, .4, plant(s.leaf), {loose: .6}); put(3.9, 1, .35, group([tube(0, .3, 0, .26, .6, '#8fa3b0', {top: .3}), tube(0, .62, 0, .31, .05, '#5a6b7a')]), {loose: .9});
    fixed(-2.35, -4.34, group([sheet(0, 0, .06, .72, .72, 128, clockFace)], {y: 3.35})); for (const x of [-1.2, 1.2]) list.push({x: 99, z: 99, r: 0, node: group([lampOf(s.night)], {x, y: 4.7, z: -.6})}); return list;
  },
});
// Sets built from plain boxes get the same soft edges.
export const soften = node => node.children ? {...node, children: node.children.map(soften)} : node.type === 'box' && node.round === undefined && [node.w, node.h, node.d].every(v => typeof v === 'number') && Math.min(node.w, node.h, node.d) > .05 ? {...node, roughness: .55, round: +Math.min(.09, Math.min(node.w, node.h, node.d) * .2).toFixed(3)} : node;

// Things leave the floor, turn over slowly and bob. lift runs from 0, resting, to 1.
export function drifting(list, lift) {
  return list.map((q, i) => {
    const y = q.y ?? 0;
    if (!q.loose) return y ? {...q, node: {...q.node, y}} : q;
    const phase = roll(i + 70) * tau, slow = .5 + roll(i + 80) * .7, spin = (roll(i + 90) - .5) * 1.5;
    return {...q, node: {...q.node, y: +(y).toFixed(3) || 0, ...(lift === 0 ? {} : {y: add(y, mul(lift, add(+(q.loose * 1.25).toFixed(3), mul(.14, sin(add(mul('t', +slow.toFixed(3)), +phase.toFixed(3))))))), rx: mul(lift, add(+(spin * .5).toFixed(3), mul(+(.12 + Math.abs(spin) * .16).toFixed(3), sin(add(mul('t', +(slow * .8).toFixed(3)), i))))), rz: mul(lift, add(+(spin * .45).toFixed(3), mul(.2, sin(add(mul('t', +(slow * .6).toFixed(3)), i * 2))))), ry: mul(lift, mul(+(spin * .3).toFixed(3), 't'))})}};
  });
}
