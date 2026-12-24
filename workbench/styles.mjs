// Visual styles. Every style draws the same pose, so any character can perform any
// action in any style. All shapes here are original and drawn from graph primitives.
import {lookOf} from './cast.mjs';

const num = Number.isFinite, tau = Math.PI * 2;
// Constant folding keeps saved scenes small.
const add = (a, b) => num(a) && num(b) ? a + b : a === 0 ? b : b === 0 ? a : ['+', a, b];
const sub = (a, b) => num(a) && num(b) ? a - b : b === 0 ? a : ['-', a, b];
const mul = (a, b) => num(a) && num(b) ? a * b : a === 0 || b === 0 ? 0 : a === 1 ? b : b === 1 ? a : ['*', a, b];
const neg = a => num(a) ? -a : ['neg', a];
const sin = a => num(a) ? Math.sin(a) : ['sin', a], cos = a => num(a) ? Math.cos(a) : ['cos', a];
const abs = a => ['abs', a], max = (a, b) => ['max', a, b], min = (a, b) => ['min', a, b];

const circle = (x, y, radius, color, more = {}) => ({type: 'circle', x, y, radius, color, ...more});
const oval = (x, y, rx, ry, color, more = {}) => ({type: 'circle', x, y, radius: rx, sy: ry / rx, color, ...more});
const rect = (x, y, w, h, color, more = {}) => ({type: 'rect', x, y, w, h, color, ...more});
const shape = (points, color, more = {}) => ({type: 'path', points, color, closed: true, ...more});
const line = (points, stroke, lineWidth, more = {}) => ({type: 'path', points, color: 'none', stroke, lineWidth, ...more});
const group = (children, more = {}) => ({type: 'group', children, ...more});
const label = (text, x, y, size, color, more = {}) => ({type: 'text', text, x, y, size, color, weight: 800, align: 'center', ...more});

const channels = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const hex = list => '#' + list.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
export const blend = (a, b, f) => { const x = channels(a), y = channels(b); return hex(x.map((v, i) => v + (y[i] - v) * f)); };
const luma = c => { const [r, g, b] = channels(c); return (r * .3 + g * .59 + b * .11) / 255; };
const dark = '#241c22';

// Poses ---------------------------------------------------------------------
// Limbs are [swing forward, out from the body, bend, bend outward] in radians.
// time is a binding, so a style can step it for stop motion.
export function pose(action, phase = 0) {
  const wave = (speed, shift = 0) => sin(add(mul('beat', speed), shift + phase));
  const rest = {armL: [.05, .14, .15], armR: [.05, .14, .15], legL: [0, .06, 0], legR: [0, .06, 0], x: 0, up: 0,
    lean: mul(.02, wave(1.8)), nod: mul(.03, wave(1.3)), roll: 0, mouth: 'smile', eyes: 'open', turn: .3, breath: mul(.012, wave(2.6))};
  const stride = (speed, reach, knee, arm, elbow) => ({
    legL: [mul(reach, wave(speed)), .03, mul(knee, max(0, wave(speed, Math.PI / 2)))],
    legR: [mul(-reach, wave(speed)), .03, mul(-knee, min(0, wave(speed, Math.PI / 2)))],
    armL: [mul(-arm, wave(speed)), .1, elbow], armR: [mul(arm, wave(speed)), .22, elbow],
    up: mul(.045 * reach, abs(wave(speed))), turn: 1.15});
  const chatter = mul(.85, abs(wave(9.5)));
  const poses = {
    idle: {},
    walk: {...stride(6.4, .55, .8, .5, .3), lean: .05, travel: 1},
    run: {...stride(11, .95, 1.5, .95, 1.4), lean: .24, mouth: 'open', open: .5, travel: 2.2},
    jump: {up: mul(.62, abs(wave(3.4))), armL: [.2, 2.3, .2], armR: [.2, 2.3, .2], legL: [mul(.5, abs(wave(3.4))), .1, mul(.9, abs(wave(3.4)))],
      legR: [mul(.2, abs(wave(3.4))), .1, mul(1.2, abs(wave(3.4)))], mouth: 'open', open: .8},
    wave: {armR: [0, 2.45, 0, mul(.45, wave(9))], mouth: 'open', open: .45, nod: mul(.06, wave(3))},
    talk: {armR: [add(.55, mul(.2, wave(3.1))), .2, add(1.1, mul(.35, wave(4.3)))], armL: [mul(.2, add(1, wave(2.3))), .16, add(.5, mul(.3, wave(2.9, 1)))],
      mouth: 'open', open: chatter, nod: mul(.05, wave(4))},
    think: {armR: [.62, -.12, 2.15], armL: [.5, -.1, 1.35], nod: add(.1, mul(.04, wave(1.4))), mouth: 'flat', eyes: 'up', emote: 'question', turn: .5},
    sad: {armL: [.1, .05, .1], armR: [.1, .05, .1], lean: .14, nod: .3, mouth: 'sad', eyes: 'closed', emote: 'tear', up: -.01},
    cheer: {armL: [0, add(2.55, mul(.22, wave(9))), .1], armR: [0, add(2.55, mul(-.22, wave(9))), .1], up: mul(.16, abs(wave(6))), mouth: 'open', open: .95, emote: 'spark', eyes: 'happy'},
    dance: {x: mul(.12, wave(4.6)), roll: mul(.09, wave(4.6)), armL: [0, add(1.45, mul(.85, wave(4.6))), .2, mul(.5, wave(4.6))], armR: [0, add(1.45, mul(-.85, wave(4.6))), .2, mul(-.5, wave(4.6))],
      legL: [mul(.3, max(0, wave(4.6))), .12, mul(.7, max(0, wave(4.6)))], legR: [mul(-.3, min(0, wave(4.6))), .12, mul(-.7, min(0, wave(4.6)))], up: mul(.05, abs(wave(4.6))), mouth: 'open', open: .5, emote: 'note', eyes: 'happy'},
    sleep: {lying: true, mouth: 'flat', eyes: 'closed', emote: 'sleep', breath: mul(.03, wave(1.5)), armL: [.1, .1, .1], armR: [.3, 0, .9], lean: 0, nod: 0},
    sit: {seat: true, up: -.34, legL: [1.45, .06, 1.45], legR: [1.45, .1, 1.45], armL: [.55, .06, .5], armR: [.55, .06, .5], turn: .7},
    point: {armR: [1.5, -.02, .05], lean: .04, mouth: 'open', open: .4, turn: .75, eyes: 'wide', emote: 'alert'},
    fight: {turn: 1, lean: .1, legL: [.5, .05, .3], legR: [-.45, .05, .1], armL: [1.1, 0, 1.35], armR: [add(1, mul(.5, max(0, wave(8)))), 0, sub(1.5, mul(1.4, max(0, wave(8))))], mouth: 'flat', eyes: 'angry', emote: 'impact', x: mul(.05, wave(8))},
    fall: {tumble: true, armL: [0, 2.1, .3], armR: [.2, .7, .3], legL: [.6, .1, .5], legR: [-.1, .1, .7], mouth: 'open', open: 1, eyes: 'wide', emote: 'alert'},
    scared: {x: mul(.012, wave(46)), armL: [1.1, -.15, 1.75], armR: [1.1, -.15, 1.75], legL: [.15, .02, .4], legR: [.05, .02, .4], up: -.05, lean: -.08, mouth: 'open', open: add(.6, mul(.2, wave(20))), eyes: 'wide', emote: 'sweat'},
    read: {armL: [.85, -.12, 1], armR: [.85, -.12, 1], nod: .2, prop: 'book', eyes: 'down', mouth: 'smile', turn: .55},
    work: {desk: true, armL: [.8, 0, add(.75, mul(.12, wave(13)))], armR: [.8, 0, add(.75, mul(.12, wave(13, 1.6)))], nod: .12, eyes: 'down', mouth: 'flat', turn: .8},
    fly: {hover: true, up: add(.55, mul(.09, wave(2.2))), roll: 1.05, armR: [2.95, 0, .05], armL: [-.2, .1, .1], legL: [-.1, .04, .15], legR: [-.25, .04, .3], nod: -.65, mouth: 'open', open: .4, turn: 1.3, travel: 1.6},
    scold: {armL: [.2, .95, 1.55, -1.1], armR: [add(1.35, mul(.22, wave(9))), .1, .35], lean: .1, up: mul(.03, abs(wave(9))), nod: mul(.07, wave(9)), eyes: 'angry', mouth: 'open', open: add(.55, mul(.4, abs(wave(11)))), emote: 'steam', turn: .55},
    stagger: {legL: [mul(.34, wave(3.2)), .05, .12], legR: [mul(-.34, wave(3.2)), .05, .12], armL: [add(1.35, mul(.1, wave(3.2))), .02, .12], armR: [add(1.5, mul(-.1, wave(3.2))), .02, .05], roll: mul(.07, wave(1.6)), nod: add(.16, mul(.1, wave(1.6))), eyes: 'wide', mouth: 'open', open: .6, travel: 1, turn: .8},
    flex: {armL: [0, 1.5, 0, 1.75], armR: [0, 1.5, 0, 1.75], up: mul(.03, abs(wave(4))), lean: -.05, nod: mul(.08, wave(2)), eyes: 'happy', emote: 'spark'},
    eat: {armR: [add(.75, mul(.12, wave(3))), -.1, add(1.75, mul(.2, wave(3)))], armL: [.2, .1, .4], prop: 'cup', mouth: 'open', open: mul(.7, abs(wave(6))), eyes: 'happy', turn: .5},
    love: {armL: [.95, -.35, 1.7], armR: [.95, -.35, 1.7], up: mul(.03, abs(wave(3))), roll: mul(.05, wave(3)), eyes: 'happy', emote: 'heart'},
  };
  const chosen = poses[action];
  if (!chosen) throw Error('Pilih aksi yang tersedia.');
  return {...rest, ...chosen, blink: max(.08, min(1, mul(10, abs(wave(.95, 1)))))};
}

// Figures on the plane --------------------------------------------------------
// Feet stand on y=0, a grown-up is about 205 units tall and faces +x.
const metrics = {
  solid: {hip: -72, shoulder: -124, thigh: 37, shin: 32, upper: 31, fore: 28, arm: 15, leg: 18, head: 39, neck: -162, spread: 21, stance: 11},
  line: {hip: -80, shoulder: -132, thigh: 41, shin: 38, upper: 33, fore: 31, arm: 6.5, leg: 6.5, head: 29, neck: -162, spread: 0, stance: 0},
};
function limb(x, y, first, second, a, b, color, width) {
  const kx = add(x, mul(-first, sin(a))), ky = add(y, mul(first, cos(a)));
  const ex = add(kx, mul(-second, sin(b))), ey = add(ky, mul(second, cos(b)));
  return {end: [ex, ey], middle: [kx, ky], node: line([[x, y], [kx, ky], [ex, ey]], color, width)};
}
// A line figure has no width, so its limbs open a little and raised arms clear the face.
const opened = ([swing, out, ...rest]) => {
  const raised = num(out) ? out > 2 : out[1] > 2;
  return [swing, raised ? add(num(out) ? out : ['+', out[1], out[2]], -.5) : add(out, .13), ...rest];
};
const side = (limbPose, left, sign) => {
  const [swing, out, bend, wide = 0] = limbPose;
  const a = sub(left ? out : neg(out), swing);
  return [a, add(add(a, mul(sign, bend)), left ? wide : neg(wide))];
};

function headwear(look, r, ink) {
  const c = look.hatColor;
  switch (look.hat) {
    case 'cap': return [shape([[-r, -r * .45], [-r, -r * 1.25, r * .9, -r * 1.35, r, -r * .45]], c), rect(r * .3, -r * .6, r * 1.05, r * .2, blend(c, '#000000', .25), {corner: r * .1}), circle(r * .15, -r * .85, r * .14, look.tie ?? '#ffffff')];
    case 'hard': return [shape([[-r * 1.02, -r * .4], [-r, -r * 1.42, r, -r * 1.42, r * 1.02, -r * .4]], c), rect(-r * 1.2, -r * .5, r * 2.5, r * .2, blend(c, '#000000', .12), {corner: r * .1}), rect(-r * .12, -r * 1.22, r * .24, r * .75, blend(c, '#ffffff', .4), {corner: r * .1})];
    case 'chef': return [circle(-r * .5, -r * 1.35, r * .5, c), circle(r * .5, -r * 1.35, r * .5, c), circle(0, -r * 1.55, r * .55, c), rect(-r * .85, -r * 1.3, r * 1.7, r * .75, blend(c, '#8fa3b8', .14), {corner: r * .1})];
    case 'cone': return [shape([[-r * 1.65, -r * .42], [0, -r * 1.75], [r * 1.65, -r * .42]], c), line([[-r * .95, -r * .92], [r * .95, -r * .92]], blend(c, '#5b3d1f', .35), r * .08)];
    case 'crown': return [shape([[-r * .8, -r * .72], [-r * .95, -r * 1.55], [-r * .42, -r * 1.15], [0, -r * 1.7], [r * .42, -r * 1.15], [r * .95, -r * 1.55], [r * .8, -r * .72]], c), circle(0, -r * .95, r * .13, '#e8503f'), circle(-r * .45, -r * .92, r * .09, '#4fb3f0'), circle(r * .45, -r * .92, r * .09, '#4fb3f0')];
    case 'wizard': return [shape([[-r * .85, -r * .7], [-r * .1, -r * 2.4], [r * .35, -r * 2.15], [r * .85, -r * .7]], c), oval(0, -r * .68, r * 1.4, r * .24, blend(c, '#000000', .2)), circle(0, -r * 1.2, r * .16, '#ffd75e')];
    case 'pirate': return [shape([[-r * 1.35, -r * .5], [-r * .9, -r * 1.7, r * .9, -r * 1.7, r * 1.35, -r * .5], [r * .6, -r * .85, -r * .6, -r * .85, -r * 1.35, -r * .5]], c), circle(0, -r * 1.12, r * .2, '#f4f1e6'), rect(-r * .11, -r * .98, r * .22, r * .14, '#f4f1e6')];
    case 'band': return [rect(-r * 1.02, -r * .62, r * 2.04, r * .28, c, {corner: r * .08}), shape([[-r * .95, -r * .5], [-r * 1.55, -r * .75], [-r * 1.4, -r * .25]], c)];
    case 'visor': return [shape([[-r * 1.08, r * .7], [-r * 1.25, -r * 1.55, r * 1.25, -r * 1.55, r * 1.08, r * .7], [r * .62, r * .7], [r * .72, -r * .3], [-r * .5, -r * .3], [-r * .5, r * .7]], c), shape([[-r * .3, -r * 1.05], [-r * 1.15, -r * 1.7, -r * .5, -r * 1.75, r * .3, -r * 1.1]], '#e8503f')];
    case 'helmet': return [circle(0, 0, r * 1.32, '#bfe3ff', {opacity: .14}), circle(0, 0, r * 1.32, 'none', {stroke: c, lineWidth: r * .16}), circle(-r * .55, -r * .6, r * .15, '#ffffff', {opacity: .8})];
    default: return [];
  }
}
function hairBack(look, r) {
  const c = look.hair;
  switch (look.cut) {
    case 'long': return [rect(-r * 1.12, -r * .75, r * 2.12, r * 2.05, c, {corner: r * .6})];
    case 'tails': return [oval(-r * 1.18, r * .1, r * .34, r * .62, c, {rz: .25}), oval(r * 1.1, r * .1, r * .32, r * .58, c, {rz: -.25})];
    case 'bun': return [circle(-r * .35, -r * 1.12, r * .42, c)];
    case 'hijab': return [shape([[-r * 1.2, -r * .3], [-r * 1.25, r * .9], [-r * .9, r * 1.55], [r * .85, r * 1.55], [r * 1.18, r * .9], [r * 1.15, -r * .3]], c), circle(0, -r * .06, r * 1.17, c)];
    default: return [];
  }
}
function hairFront(look, r) {
  const c = look.hair;
  switch (look.cut) {
    case 'short': return [shape([[-r * 1.04, r * .08], [-r * 1.22, -r * 1.32, r * 1.05, -r * 1.42, r * 1.02, -r * .18], [r * .62, -r * .62, -r * .1, -r * .46, -r * .55, -r * .5], [-r * .74, -r * .3], [-r * .78, r * .08]], c)];
    case 'spiky': return [shape([[-r * 1.02, r * .1], [-r * 1.4, -r * .5], [-r * .95, -r * .72], [-r * 1.02, -r * 1.35], [-r * .45, -r * 1.12], [-r * .12, -r * 1.65], [r * .25, -r * 1.15], [r * .82, -r * 1.42], [r * .82, -r * .85], [r * 1.18, -r * .55], [r * .72, -r * .38], [r * .42, -r * .6], [r * .05, -r * .36], [-r * .3, -r * .6], [-r * .72, -r * .3]], c)];
    case 'long': case 'tails': case 'bun': return [shape([[-r * 1.04, r * .35], [-r * 1.25, -r * 1.35, r * 1.2, -r * 1.4, r * 1.04, r * .2], [r * .95, -r * .3, r * .6, -r * .55, r * .25, -r * .66], [-r * .1, -r * .35, -r * .5, -r * .25, -r * .78, -r * .2]], c)];
    case 'hijab': return [circle(0, r * .02, r * 1.02, 'none', {stroke: c, lineWidth: r * .3})];
    case 'bald': return [oval(-r * .92, r * .02, r * .26, r * .42, c)];
    case 'mask': return [shape([[-r * 1.03, -r * .28], [-r * 1.15, -r * 1.36, r * 1.15, -r * 1.36, r * 1.03, -r * .28]], c), shape([[-r * 1.02, r * .24], [r * 1.02, r * .24], [r * .85, r * 1.05, -r * .85, r * 1.05, -r * 1.02, r * .24]], c)];
    default: return [];
  }
}
// Produce heads: a silhouette, its marking and a stalk. Faces come from face().
const produce = {
  strawberry: {w: 1.08, h: 1.18}, banana: {w: .84, h: 1.5}, avocado: {w: 1.08, h: 1.32}, tomato: {w: 1.16, h: 1.02}, orange: {w: 1.1, h: 1.07},
  watermelon: {w: 1.22, h: 1.12}, eggplant: {w: .98, h: 1.42}, chili: {w: .84, h: 1.5}, durian: {w: 1.14, h: 1.1}, pineapple: {w: 1.02, h: 1.22},
};
function fruitHead(look, r) {
  const {w, h} = produce[look.fruit], c = look.skin, leaf = look.hair, top = -r * (2 * h - 1);
  const mid = -r * (h - 1), round = (color, k = 1) => oval(0, mid, r * w * k, r * h * k, color);
  const sprig = (n, size, spread = 1.1) => Array.from({length: n}, (_, i) => { const a = -Math.PI / 2 + (i - (n - 1) / 2) * spread; return shape([[-size * .28, 0], [0, -size], [size * .28, 0]], leaf, {x: 0, y: top + r * .16, rz: a + Math.PI / 2}); });
  const seeds = (color, step = .42) => [-2, -1, 0, 1, 2].flatMap(i => [0, 1].map(j => oval(i * r * step + (j ? r * step / 2 : 0), top + r * (.42 + j * .3), r * .05, r * .085, color))).filter(n => Math.abs(n.x) < r * w * .72);
  switch (look.fruit) {
    case 'strawberry': return [shape([[-r * 1.06, -r * .35], [-r * 1.12, -r * 1.5, r * 1.12, -r * 1.5, r * 1.06, -r * .35], [r * 1, r * .45, r * .4, r * 1.12, 0, r * 1.14], [-r * .4, r * 1.12, -r, r * .45, -r * 1.06, -r * .35]], c), ...seeds('#ffe08a'), ...sprig(5, r * .62, .62)];
    case 'banana': return [shape([[-r * .1, top], [-r * .95, -r * 1.1, -r * 1.2, r * .55, -r * .35, r * 1.02], [r * .6, r * 1.18, r * 1.1, r * .4, r * .9, -r * .35], [r * .75, -r * 1.05, r * .5, -r * 1.5, r * .25, top]], c), line([[-r * .5, -r * 1], [-r * .85, -r * .3, -r * .8, r * .4, -r * .45, r * .75]], blend(c, '#a8741a', .35), r * .08), rect(-r * .12, top - r * .22, r * .38, r * .34, leaf, {corner: r * .08})];
    case 'avocado': return [round(c), oval(r * .06, mid + r * .06, r * w * .84, r * h * .85, '#dfe89a'), circle(r * .06, top + r * .62, r * .3, leaf)];
    case 'tomato': return [round(c), oval(-r * .6, -r * .5, r * .2, r * .12, '#ffffff', {opacity: .55, rz: -.6}), ...sprig(5, r * .5, .85)];
    case 'orange': return [round(c), ...seeds(blend(c, '#c25c00', .4), .5), oval(r * .34, top - r * .02, r * .38, r * .17, leaf, {rz: -.4}), rect(-r * .06, top - r * .16, r * .12, r * .26, '#7a5236')];
    case 'watermelon': return [round(c), ...[-.62, -.2, .24, .66].map(k => line([[k * r * .5, top + r * .08], [k * r * 1.55, mid, k * r * 1.3, r * .5, k * r * .5, r * .9]], leaf, r * .15)), line([[0, top + r * .05], [r * .1, top - r * .3, r * .4, top - r * .1, r * .35, top - r * .36]], '#7a5236', r * .1)];
    case 'eggplant': return [round(c), oval(-r * .5, -r * .7, r * .13, r * .4, '#ffffff', {opacity: .3, rz: .2}), ...sprig(5, r * .6, .7), rect(-r * .09, top - r * .32, r * .18, r * .4, leaf, {corner: r * .06})];
    case 'chili': return [shape([[-r * .82, top + r * .5], [-r * .8, top - r * .05, r * .8, top - r * .05, r * .82, top + r * .5], [r * .95, r * .3, r * .5, r * .95, -r * .3, r * 1.18], [r * .02, r * .9, -r * .85, r * .5, -r * .82, top + r * .5]], c), oval(0, top + r * .12, r * .66, r * .2, leaf), line([[0, top], [r * .05, top - r * .26], [r * .3, top - r * .4]], leaf, r * .16)];
    case 'durian': return [shape(Array.from({length: 44}, (_, i) => { const a = i * tau / 44, k = i % 2 ? 1 : 1.2; return [Math.cos(a) * r * w * k, mid + Math.sin(a) * r * h * k]; }), c), ...[[-.55, -.95], [0, -1.05], [.55, -.95], [-.8, -.45], [.92, -.5]].map(([x, y]) => shape([[x * r - r * .13, y * r + r * .1], [x * r, y * r - r * .16], [x * r + r * .13, y * r + r * .1]], look.hair)), rect(-r * .1, top - r * .3, r * .2, r * .36, '#7a5236', {corner: r * .05})];
    case 'pineapple': return [round(c), ...[-1, 0, 1].flatMap(i => [line([[i * r * .5 - r * .55, top + r * .25], [i * r * .5 + r * .45, top + r * 1.15]], blend(c, '#a8641a', .4), r * .06), line([[i * r * .5 + r * .55, top + r * .25], [i * r * .5 - r * .45, top + r * 1.15]], blend(c, '#a8641a', .4), r * .06)]), ...sprig(5, r * .95, .36)];
    default: return [];
  }
}
function ears(look, r) {
  const c = look.skin, inner = blend(c, '#ff9d9d', .45);
  switch (look.ears) {
    case 'cat': return [-1, 1].flatMap(s => [shape([[s * r * .95, -r * .3], [s * r * .92, -r * 1.55], [s * r * .15, -r * .88]], c), shape([[s * r * .8, -r * .65], [s * r * .8, -r * 1.25], [s * r * .4, -r * .88]], inner)]);
    case 'dog': return [-1, 1].map(s => oval(s * r * 1, -r * .25, r * .32, r * .72, look.hair, {rz: s * -.28}));
    case 'rabbit': return [-1, 1].flatMap(s => [oval(s * r * .42, -r * 1.55, r * .27, r * .85, c, {rz: s * .14}), oval(s * r * .42, -r * 1.55, r * .13, r * .6, inner, {rz: s * .14})]);
    case 'bear': return [-1, 1].flatMap(s => [circle(s * r * .78, -r * .82, r * .36, c), circle(s * r * .78, -r * .82, r * .19, look.muzzle)]);
    default: return [];
  }
}
function face(look, p, r, ink) {
  const y = -r * .02, gap = r * .36, shift = r * .16, big = look.bigEyes ? 1.7 : 1;
  const nodes = [];
  if (look.muzzle) nodes.push(oval(shift, r * .42, r * .52, r * .38, look.muzzle), oval(shift, r * .24, r * .13, r * .09, ink));
  if (look.mask && look.mask !== true) nodes.push(rect(shift - r * .82, -r * .28, r * 1.64, r * .5, look.mask, {corner: r * .24}));
  const eyeInk = look.mask ? '#ffffff' : ink;
  for (const s of [-1, 1]) {
    const x = shift + s * gap;
    if (look.skull) {
      nodes.push(oval(x, y + r * .04, r * .25, r * .29, '#1c1a24'), circle(x, add(y + r * .05, mul(r * .02, sin(mul('beat', 2)))), r * .07, p.eyes === 'angry' ? '#ff5a3c' : '#ffffff', {opacity: p.eyes === 'closed' ? .15 : .9}));
      continue;
    }
    if (p.eyes === 'closed') nodes.push(line([[x - r * .16, y], [x - r * .08, y + r * .12, x + r * .08, y + r * .12, x + r * .16, y]], eyeInk, r * .09));
    else if (p.eyes === 'happy') nodes.push(line([[x - r * .16, y + r * .06], [x - r * .08, y - r * .14, x + r * .08, y - r * .14, x + r * .16, y + r * .06]], eyeInk, r * .09));
    else {
      const size = r * (p.eyes === 'wide' ? .16 : .125) * big, lift = p.eyes === 'up' ? -r * .1 : p.eyes === 'down' ? r * .08 : 0;
      if (p.eyes === 'wide') nodes.push(circle(x, y, r * .25 * big, '#ffffff', {stroke: ink, lineWidth: r * .05}));
      nodes.push({type: 'group', x, y: y + lift, sy: mul(1.35, p.blink), children: [circle(0, 0, size, eyeInk), ...(eyeInk === ink && !p.plainEyes ? [circle(size * .3, -size * .35, size * .32, '#ffffff')] : [])]});
    }
    if (p.eyes === 'angry') nodes.push(line([[x - s * r * .22, y - r * .16], [x + s * r * .2, y - r * .34]].map(([a, b]) => [a, b]), ink, r * .1));
    else if (p.mouth === 'sad') nodes.push(line([[x - r * .16, y - r * (s < 0 ? .22 : .34)], [x + r * .16, y - r * (s < 0 ? .34 : .22)]], ink, r * .07));
  }
  if (look.glasses) nodes.push(...[-1, 1].map(s => circle(shift + s * gap, y, r * .3, 'none', {stroke: ink, lineWidth: r * .07})), line([[shift - r * .08, y], [shift + r * .08, y]], ink, r * .07));
  if (look.beard) nodes.push(shape([[shift - r * .82, r * .22], [shift - r * .7, r * 1.35, shift + r * .75, r * 1.35, shift + r * .72, r * .22], [shift + r * .4, r * .42, shift - r * .4, r * .42, shift - r * .82, r * .22]], look.beard));
  if (look.scar) nodes.push(line([[shift + r * .3, -r * .72], [shift + r * .62, -r * .42]], look.scar, r * .08), line([[shift + r * .36, -r * .46], [shift + r * .52, -r * .68]], look.scar, r * .06));
  if (look.skull) nodes.push(shape([[shift - r * .08, r * .36], [shift, r * .2], [shift + r * .08, r * .36]], '#1c1a24'), {type: 'group', x: shift, y: r * .62, sy: p.mouth === 'open' ? add(.7, mul(.9, p.open)) : 1, children: [rect(-r * .3, -r * .1, r * .6, r * .2, '#1c1a24', {corner: r * .05}), ...[-.18, 0, .18].map(k => rect(k * r - r * .07, -r * .1, r * .12, r * .2, '#f3efe2'))]});
  const my = r * (look.muzzle ? .5 : .46), hidden = look.cut === 'mask' || look.skull;
  if (!hidden) {
    if (p.mouth === 'open') nodes.push({type: 'group', x: shift, y: my, sy: num(p.open) ? p.open : max(.12, p.open), children: [oval(0, 0, r * .19, r * .2, '#7a2331', {stroke: ink, lineWidth: r * .05})]});
    else if (p.mouth === 'flat') nodes.push(line([[shift - r * .15, my], [shift + r * .15, my]], ink, r * .08));
    else { const d = p.mouth === 'sad' ? -1 : 1; nodes.push(line([[shift - r * .23, my - d * r * .03], [shift - r * .1, my + d * r * .16, shift + r * .1, my + d * r * .16, shift + r * .23, my - d * r * .03]], ink, r * .08)); }
  }
  return nodes;
}

function figure(look, p, kind, {ink = dark, blank} = {}) {
  const m = metrics[kind], thin = kind === 'line', r = m.head;
  const skin = blank ?? look.skin, sleeve = thin ? ink : look.top, trouser = thin ? ink : look.bottom;
  const furry = !!(look.ears || look.fruit || look.skull);
  if (thin) p = {...p, ...Object.fromEntries(['armL', 'armR', 'legL', 'legR'].map(key => [key, opened(p[key])]))};
  // A line figure keeps its colours in the torso, hair and props.
  const worn = thin ? {...look, skin: furry || look.robot || look.antenna || look.scar ? look.skin : skin} : look;
  const legs = [['legL', true, -m.stance], ['legR', false, m.stance]].map(([key, left, x]) => {
    const [a, b] = side(p[key], left, 1), l = limb(x, m.hip, m.thigh, m.shin, a, b, trouser, m.leg);
    const boot = thin ? [] : [rect(-8, -7, 25, 13, furry ? look.bottom : blend(look.bottom, '#000000', .45), {x: sub(l.end[0], 8), y: sub(l.end[1], 6), corner: 6})];
    return [l.node, ...boot];
  });
  const arm = (key, left) => {
    const [a, b] = side(p[key], left, -1), l = limb(left ? -m.spread : m.spread, m.shoulder + (thin ? 8 : 9), m.upper, m.fore, a, b, sleeve, m.arm);
    return {nodes: [l.node, ...(thin ? [] : [circle(l.end[0], l.end[1], m.arm * .56, look.skin)])], end: l.end};
  };
  const left = arm('armL', true), right = arm('armR', false);
  const body = [];
  if (look.cape) body.push(shape([[-20, m.shoulder + 4], [20, m.shoulder + 4], [add(16, mul(7, sin(mul('beat', 3)))), m.hip + 42], [add(-44, mul(9, sin(mul('beat', 3)))), m.hip + 48]], look.cape));
  if (look.pack) body.push(rect(-40, m.shoulder + 2, 26, 46, look.pack, {corner: 7}));
  const swish = mul(.18, sin(mul('beat', 4)));
  if (look.tail) body.push(group([look.tail === 'puff' ? circle(-8, 0, 11, blend(look.skin, '#ffffff', .4))
    : line([[0, 0], [-22, 4, -34, -14, -34, -36]], look.skin, look.tail === 'bushy' ? 19 : 9), ...(look.tail === 'bushy' ? [circle(-34, -40, 9, look.muzzle)] : [])], {x: thin ? 0 : -17, y: m.hip - 4, rz: swish}));
  const torso = thin ? [line([[0, m.shoulder], [0, m.hip]], look.top, 13)]
    : [shape([[-23, m.shoulder + 4], [-16, m.shoulder - 4, 16, m.shoulder - 4, 23, m.shoulder + 4], [21, m.hip + 5], [-21, m.hip + 5]], look.top)];
  if (look.skirt) torso.push(shape([[thin ? -7 : -20, m.hip - 12], [thin ? 7 : 20, m.hip - 12], [thin ? 25 : 32, m.hip + 34], [thin ? -25 : -32, m.hip + 34]], thin ? look.top : look.bottom));
  if (look.apron) torso.push(rect(-13, m.shoulder + 18, 28, 48, look.apron, {corner: 5}));
  if (look.tie) torso.push(shape([[2, m.shoulder + 4], [9, m.shoulder + 12], [6, m.shoulder + 34], [1, m.shoulder + 40], [-3, m.shoulder + 34], [-4, m.shoulder + 12]], look.tie));
  if (look.badge) torso.push(circle(3, m.shoulder + 24, 8, look.badge));
  const headPose = {...p, plainEyes: thin};
  const boxy = look.robot;
  const skull = boxy ? [rect(-r, -r * .92, r * 2, r * 1.84, worn.skin, {corner: r * .28, ...(thin ? {stroke: ink, lineWidth: 5} : {})})]
    : look.fruit ? fruitHead(look, r) : [...(look.skull ? [rect(-r * .52, r * .5, r * 1.12, r * .62, look.skin, {corner: r * .18, ...(thin ? {stroke: ink, lineWidth: 5} : {})})] : []), circle(0, 0, r, worn.skin, thin ? {stroke: ink, lineWidth: 5} : {})];
  const extras = [];
  if (look.robot) extras.push(line([[0, -r * .9], [0, -r * 1.45]], look.hair, 5), circle(0, -r * 1.5, 7, look.badge), rect(-r * 1.18, -r * .3, r * .2, r * .6, look.hair, {corner: 3}), rect(r * .98, -r * .3, r * .2, r * .6, look.hair, {corner: 3}));
  if (look.antenna) extras.push(...[-1, 1].flatMap(s => [line([[s * r * .35, -r * .85], [s * r * .6, -r * 1.5]], look.skin, 5), circle(s * r * .6, -r * 1.55, 7, look.antenna)]));
  if (look.headphones) extras.push(line([[-r * 1.05, 0], [-r * 1.15, -r * 1.65, r * 1.15, -r * 1.65, r * 1.05, 0]], look.headphones, 7), rect(-r * 1.28, -r * .28, r * .34, r * .62, look.headphones, {corner: 5}), rect(r * .94, -r * .28, r * .34, r * .62, look.headphones, {corner: 5}));
  const head = group([...hairBack(worn, r), ...ears(worn, r), ...skull, ...(boxy ? [rect(-r * .78, -r * .45, r * 1.6, r * .85, '#1f2a3d', {corner: r * .2})] : []),
    ...face({...worn, ...(boxy ? {bigEyes: true} : {})}, headPose, r, boxy ? '#7df3ff' : ink), ...hairFront(worn, r), ...extras, ...headwear(worn, r, ink)], {x: 2, y: m.neck, rz: p.nod});
  if (look.ribs) torso.push(...[0, 1, 2].map(i => line([[thin ? -11 : -15, m.shoulder + 14 + i * 13], [0, m.shoulder + 10 + i * 13], [thin ? 11 : 15, m.shoulder + 14 + i * 13]], look.ribs, 4)), line([[0, m.shoulder + 6], [0, m.hip - 4]], look.ribs, 4));
  const held = p.prop === 'cup' ? [rect(-8, -14, 17, 20, '#ffffff', {x: right.end[0], y: right.end[1], corner: 4, stroke: '#d8553f', lineWidth: 3})] : p.prop === 'book' ? [shape([[-19, -13], [0, -8], [19, -13], [19, 13], [0, 18], [-19, 13]], '#d8553f', {x: 36, y: m.shoulder + 26}), shape([[-15, -13], [0, -9], [15, -13], [15, 9], [0, 14], [-15, 9]], '#fdf8ea', {x: 36, y: m.shoulder + 26}), line([[36, m.shoulder + 17], [36, m.shoulder + 40]], '#b9a98a', 2)] : [];
  const upper = group([...body, ...left.nodes, ...torso, head, ...held, ...right.nodes], {y: m.hip, rz: p.lean, sy: add(1, p.breath)});
  // The upper body pivots at the hip, so shift its children back by the same amount.
  upper.children = [group(upper.children, {y: -m.hip})];
  if (look.ghost) return ghost(look, p, r, m, ink, thin, left, right, head);
  return [...legs[0], ...legs[1], upper];
}
function ghost(look, p, r, m, ink, thin, left, right, head) {
  const drift = mul(6, sin(mul('beat', 3)));
  const body = shape([[-r, m.neck], [-r * 1.15, m.hip], [add(-44, drift), -14], [add(-24, drift), -30], [add(-6, drift), -10], [add(14, drift), -30], [add(34, drift), -12], [r * 1.1, m.hip], [r, m.neck]], look.skin, thin ? {stroke: ink, lineWidth: 5} : {});
  return [group([body, head, ...left.nodes, ...right.nodes], {y: mul(5, sin(mul('beat', 2.4)))})];
}

function emote(kind, ink, bright) {
  const bob = mul(5, sin(mul('beat', 4)));
  const bubble = (text, color) => [oval(0, 0, 31, 27, '#ffffff', {stroke: ink, lineWidth: 3}), circle(-24, 28, 6, '#ffffff', {stroke: ink, lineWidth: 2.5}), label(text, 0, 15, 42, color)];
  switch (kind) {
    case 'question': return group(bubble('?', '#5a63d8'), {y: bob});
    case 'alert': return group(bubble('!', '#e8503f'), {y: bob});
    case 'sleep': return group([0, 1, 2].map(i => label('Z', i * 17, -i * 24, 24 + i * 9, bright, {opacity: add(.55, mul(.45, sin(add(mul('beat', 3), -i))))})), {y: bob});
    case 'heart': return group([shape([[0, 22], [-30, 3, -28, -24, -13, -24], [-5, -24, -1, -18, 0, -12], [1, -18, 5, -24, 13, -24], [28, -24, 30, 3, 0, 22]], '#ff5f86')], {y: bob, sx: add(1.15, mul(.12, sin(mul('beat', 6)))), sy: add(1.15, mul(.12, sin(mul('beat', 6))))});
    case 'note': return group([circle(-9, 14, 8, bright), circle(13, 9, 8, bright), line([[-2, 14], [-2, -18], [20, -23], [20, 9]], bright, 5)], {y: bob});
    case 'spark': return group([0, 1, 2, 3, 4].map(i => star(Math.cos(i * Math.PI / 4 - Math.PI) * 96 - 52, Math.sin(i * Math.PI / 4 - Math.PI) * 52 + 30, i % 2 ? 7 : 11, i % 2 ? '#ff8fb1' : '#ffd23f', {rz: mul('beat', 2)})));
    case 'impact': return group([shape(Array.from({length: 16}, (_, i) => { const k = i % 2 ? 13 : 30, a = i * tau / 16; return [Math.cos(a) * k, Math.sin(a) * k]; }), '#ffd23f')], {x: 30, y: 72, sx: add(.75, mul(.4, max(0, sin(mul('beat', 8))))), sy: add(.75, mul(.4, max(0, sin(mul('beat', 8)))))});
    case 'steam': return group([-1, 1].map(i => group([circle(0, 0, 11, '#ffffff', {stroke: ink, lineWidth: 2.5}), circle(12, -9, 8, '#ffffff', {stroke: ink, lineWidth: 2.5})], {x: -46 + i * 46, y: add(30, mul(-9, sin(add(mul('beat', 7), i)))), sx: i}))
      .concat([line([[-62, -4], [-50, -14], [-40, -2]], '#e8503f', 6), line([[-30, -4], [-42, -14], [-52, -2]], '#e8503f', 6)]));
    case 'sweat': return group([0, 1].map(i => shape([[0, -11], [8, 4, 5, 12, 0, 12], [-5, 12, -8, 4, 0, -11]], '#6cc6f5', {x: i * 20 - 8, y: add(i * 12, bob)})));
    case 'tear': return group([shape([[0, -9], [7, 3, 4, 10, 0, 10], [-4, 10, -7, 3, 0, -9]], '#6cc6f5', {x: -32, y: add(38, ['mod', mul('beat', 46), 52]), opacity: .95})]);
    default: return null;
  }
}
const star = (x, y, r, color, more = {}) => shape(Array.from({length: 10}, (_, i) => { const k = i % 2 ? r * .45 : r, a = i * tau / 10 - Math.PI / 2; return [Math.cos(a) * k, Math.sin(a) * k]; }), color, {x, y, ...more});

const topple = to => ({keys: [[0, 0], [.18, 0], [.55, to]], ease: 'bounceOut'});

// One performer, placed on the floor. dir 1 faces right.
export function perform2d(actor, {style, x, floor, scale, dir, phase, alone}) {
  const look = lookOf(actor), p = pose(actor.action, phase), k = scale * look.size, unit = 100;
  const m = metrics[style.figure === 'line' ? 'line' : 'solid'];
  let nodes = figure(look, p, style.figure === 'line' ? 'line' : 'solid', style);
  if (p.lying) nodes = [group(nodes, {rz: -Math.PI / 2, x: 100, y: -16})];
  else if (p.tumble) nodes = [group(nodes, {rz: topple(1.5), x: topple(-105), y: topple(-14)})];
  else if (p.roll) nodes = [p.hover ? group([group(nodes, {y: 110})], {rz: p.roll, y: -110}) : group(nodes, {rz: p.roll})];
  const furniture = [];
  if (p.seat) furniture.push(rect(-34, -36, 62, 36, '#b9794a', {corner: 6}), rect(-38, -44, 70, 13, '#d19660', {corner: 6}));
  const desk = p.desk ? [rect(24, -64, 96, 10, '#d19660', {corner: 4}), rect(34, -56, 9, 56, '#a86c40'), rect(102, -56, 9, 56, '#a86c40'), shape([[52, -66], [88, -66], [98, -98], [62, -98]], '#4a5570'), shape([[60, -70], [85, -70], [92, -93], [66, -93]], '#9ae0ff')] : [];
  const drawn = style.finish([...furniture, group(nodes, {x: mul(p.x, unit), y: mul(-unit, p.up)}), ...desk], 'figure');
  const travel = p.travel && alone ? mul(30 * dir, sub(mul(2, 'u'), 1)) : 0;
  const shadow = style.shadow === false || p.hover ? [] : [oval(p.lying ? 0 : 2, 2, p.lying ? 96 : 40, 9, style.shadow ?? '#000000', {opacity: .2})];
  const top = p.lying ? -70 : p.tumble ? -150 : m.neck - m.head - 24;
  const mark = p.emote && emote(p.emote, style.ink ?? dark, style.bright ?? '#5a63d8');
  // Marks sit outside the mirrored body so letters never read backwards.
  const above = mark ? [group(style.finish([mark], 'mark'), {x: k * dir * (p.lying ? -84 : p.emote === 'tear' ? 44 : 52), y: k * (p.emote === 'tear' ? m.neck - 34 : top), sx: k * (p.emote === 'tear' || p.emote === 'impact' ? dir : 1), sy: k, opacity: min(1, mul(9, 'u'))})] : [];
  const boil = style.boil ? {rz: mul(.008, sin(mul(['floor', mul('t', 7)], 12.9)))} : {};
  return [group([...shadow, ...drawn], {x: add(x, travel), y: floor, sx: k * dir, sy: mul(k, add(.86, mul(.14, 'enter'))), ...boil}), ...above.map(n => ({...n, x: add(add(x, travel), n.x), y: floor + n.y}))];
}

// Figures in space --------------------------------------------------------------
const box = (x, y, z, w, h, d, color, more = {}) => ({type: 'box', x, y, z, w, h, d, color, ...more});
const blob = (x, y, z, w, h, d, color, more = {}) => ({type: 'sphere', radius: .5, x, y, z, sx: w, sy: h, sz: d, color, roughness: .95, ...more});
function tools(style) {
  const block = style.figure === 'box', rough = style.rough ?? .95;
  const mass = block ? (x, y, z, w, h, d, c, more) => box(x, y, z, w, h, d, c, {roughness: .8, ...more}) : (x, y, z, w, h, d, c, more) => blob(x, y, z, w, h, d, c, {roughness: rough, ...more});
  // A segment hangs from the origin of its parent.
  const segment = (length, width, color) => block ? [box(0, -length / 2, 0, width, length, width, color, {roughness: .8})]
    : [{type: 'cylinder', y: -length / 2, height: length, radius: width / 2, top: width / 2, color, roughness: rough}, mass(0, 0, 0, width, width, width, color), mass(0, -length, 0, width, width, width, color)];
  return {block, mass, segment};
}
function head3d(look, p, style, r) {
  const {block, mass} = tools(style), nodes = [], ink = look.robot ? '#7df3ff' : dark, w = r * 2, front = r * (block ? 1.01 : look.fruit === 'avocado' ? 1.06 : .93);
  const form = look.fruit && produce[look.fruit], lift = form ? r * (form.h - 1) : 0;
  nodes.push(mass(0, lift, 0, w * (form?.w ?? 1), w * (form?.h ?? (block ? .95 : 1)), w, look.skin));
  if (form) nodes.push(...garnish(look, r, lift + r * form.h, form, mass, block));
  if (look.skull) nodes.push(mass(0, -r * .72, r * .22, w * .62, w * .42, w * .62, look.skin));
  const dot = (x, y, a, b, c, more = {}) => mass(x, y, front, a, b, .04, c, {unlit: true, ...more});
  if (look.robot) nodes.push(dot(0, .02, w * .8, w * .42, '#1f2a3d'));
  if (look.mask) nodes.push(dot(0, .05, w * .9, w * .24, look.mask));
  if (look.muzzle) nodes.push(mass(0, -r * .38, front, w * .5, w * .34, r * .4, look.muzzle), mass(0, -r * .2, front + r * .2, w * .12, w * .08, r * .14, dark));
  const eye = look.bigEyes ? 1.6 : look.robot ? 1.3 : 1, z = front + .025;
  for (const s of [-1, 1]) {
    const x = s * r * .38, y = r * .06;
    if (look.skull) {
      nodes.push(mass(x, y, front - r * .04, w * .26, w * .3, r * .24, '#17151f', {unlit: true}), mass(x, y, front + r * .1, w * .07, w * .07, .04, p.eyes === 'angry' ? '#ff5a3c' : '#ffffff', {unlit: true}));
      continue;
    }
    if (p.eyes === 'wide') nodes.push(mass(x, y, front, w * .22, w * .24, .05, '#ffffff', {unlit: true}));
    if (['closed', 'happy'].includes(p.eyes)) nodes.push(mass(x, y, z, w * .15, w * .035, .04, look.mask ? '#ffffff' : ink, {unlit: true, rz: p.eyes === 'happy' ? s * -.35 : 0}));
    else nodes.push(mass(x, y + (p.eyes === 'down' ? -r * .06 : p.eyes === 'up' ? r * .08 : 0), z, w * .095 * eye, mul(w * .14 * eye, p.blink), .04, look.mask ? '#ffffff' : ink, {unlit: true}));
    if (p.eyes === 'angry' || p.mouth === 'sad') nodes.push(mass(x, y + r * .3, z, w * .2, w * .045, .04, ink, {unlit: true, rz: s * (p.eyes === 'angry' ? .4 : -.4)}));
    if (look.glasses) nodes.push({type: 'torus', radius: r * .27, tube: r * .035, x, y, z: z + .03, color: '#2b2b33'});
  }
  if (look.beard) nodes.push(mass(0, -r * .82, front * .72, w * .82, w * .5, r * .75, look.beard));
  if (look.skull) nodes.push(mass(0, -r * .3, front, w * .09, w * .12, r * .14, '#17151f', {unlit: true}), mass(0, -r * .72, front - r * .1, w * .42, p.mouth === 'open' ? mul(w * .2, max(.35, p.open)) : w * .06, r * .16, '#17151f', {unlit: true}));
  if (look.scar) nodes.push(mass(r * .55, r * .55, front - r * .18, w * .2, w * .04, .05, look.scar, {unlit: true, rz: -.8}));
  if (look.cut !== 'mask' && !look.robot && !look.skull) {
    const y = -r * (look.muzzle ? .56 : .42), mz = look.muzzle ? front + r * .2 : z + (look.beard ? r * .12 : 0);
    if (p.mouth === 'open') nodes.push(mass(0, y, mz, w * .17, mul(w * .17, num(p.open) ? p.open : max(.12, p.open)), .05, '#7a2331', {unlit: true}));
    else if (p.mouth === 'flat') nodes.push(mass(0, y, mz, w * .17, w * .035, .04, ink, {unlit: true}));
    else for (const s of [-1, 1]) nodes.push(mass(s * r * .1, y, mz, w * .13, w * .035, .04, ink, {unlit: true, rz: s * (p.mouth === 'sad' ? -.45 : .45)}));
  }
  if (look.robot) nodes.push(mass(0, r * 1.25, 0, .04, r * .6, .04, look.hair), mass(0, r * 1.6, 0, .13, .13, .13, look.badge), mass(-r * 1.08, 0, 0, r * .2, r * .5, r * .5, look.hair), mass(r * 1.08, 0, 0, r * .2, r * .5, r * .5, look.hair));
  if (look.antenna) for (const s of [-1, 1]) nodes.push(mass(s * r * .5, r * 1.25, 0, .05, r * .7, .05, look.skin, {rz: -s * .3}), mass(s * r * .64, r * 1.62, 0, .14, .14, .14, look.antenna));
  const h = look.hair, top = block ? r * .98 : r * .62;
  if (['short', 'spiky', 'long', 'tails', 'bun', 'mask'].includes(look.cut)) nodes.push(mass(0, block ? r * .88 : r * .42, -r * .12, w * 1.09, block ? w * .3 : w * .82, w * (block ? 1.18 : 1.02), h), mass(0, r * .1, -r * .62, w * 1.09, w * .95, w * .5, h));
  if (look.cut === 'mask') nodes.push(mass(0, -r * .55, r * .06, w * 1.07, w * .4, w * 1.05, h));
  if (look.cut === 'spiky') for (const [x, z2, a] of [[-.55, 0, .4], [0, .2, 0], [.55, 0, -.4], [-.25, -.5, .2], [.3, -.5, -.2]]) nodes.push(block ? mass(x * r, r * 1.28, z2 * r, r * .42, r * .5, r * .42, h, {rz: a}) : {type: 'cone', x: x * r, y: r * 1.18, z: z2 * r, radius: r * .3, height: r * .8, color: h, rz: a, roughness: .95});
  if (look.cut === 'long') nodes.push(mass(0, -r * .7, -r * .72, w * 1.1, w * .95, r * .6, h));
  if (look.cut === 'tails') for (const s of [-1, 1]) nodes.push(mass(s * r * 1.28, -r * .1, -r * .2, r * .5, r * 1.1, r * .5, h, {rz: s * .25}));
  if (look.cut === 'bun') nodes.push(mass(0, r * 1.2, -r * .45, r * .8, r * .7, r * .8, h));
  if (look.cut === 'bald') nodes.push(mass(0, -r * .05, -r * .75, w * 1.08, w * .4, r * .6, h));
  if (look.cut === 'hijab') nodes.push(mass(0, r * .1, -r * .22, w * 1.16, w * 1.22, w * .98, h), mass(0, -r * .95, r * .05, w * 1.12, r * .7, w * 1.02, h));
  if (look.ears) for (const s of [-1, 1]) {
    if (look.ears === 'cat') nodes.push(block ? mass(s * r * .62, r * 1.2, 0, r * .5, r * .6, r * .3, look.skin) : {type: 'cone', x: s * r * .6, y: r * 1.05, radius: r * .36, height: r * .85, color: look.skin, rz: -s * .2, roughness: .95});
    if (look.ears === 'rabbit') nodes.push(mass(s * r * .42, r * 1.75, 0, r * .42, r * 1.55, r * .28, look.skin, {rz: -s * .1}), mass(s * r * .42, r * 1.75, r * .1, r * .2, r * 1.1, r * .2, '#f3b3b3', {rz: -s * .1}));
    if (look.ears === 'dog') nodes.push(mass(s * r * 1.12, r * .1, 0, r * .35, r * 1.2, r * .6, look.hair, {rz: s * .15}));
    if (look.ears === 'bear') nodes.push(mass(s * r * .75, r * .98, 0, r * .6, r * .6, r * .36, look.skin));
  }
  if (look.headphones) for (const s of [-1, 1]) nodes.push(mass(s * r * 1.16, 0, 0, r * .28, r * .65, r * .65, look.headphones), ...(s > 0 ? [mass(0, r * 1.24, 0, w * 1.2, r * .16, r * .28, look.headphones)] : []));
  const c = look.hatColor, y0 = top + r * .28;
  const disc = (y, radius, height, color, narrow = radius) => block ? mass(0, y, 0, radius * 2, height, radius * 2, color) : {type: 'cylinder', y, radius, top: narrow, height, color, roughness: .9};
  const hats = {
    cap: () => [disc(y0 + r * .1, r * 1.06, r * .5, c, r * .8), mass(0, y0 - r * .08, r * 1.15, w * .8, r * .12, r * .7, blend(c, '#000000', .25)), mass(0, y0 + r * .15, r * 1.08, r * .3, r * .3, .06, look.tie ?? '#ffffff')],
    hard: () => [block ? disc(y0 + r * .1, r * 1.06, r * .55, c) : mass(0, y0 - r * .1, 0, w * 1.16, r * 1.4, w * 1.16, c), disc(y0 - r * .1, r * 1.3, r * .12, blend(c, '#000000', .12))],
    chef: () => [disc(y0 + r * .3, r * .9, r * .9, blend(c, '#8fa3b8', .14)), mass(0, y0 + r * .95, 0, w * 1.2, r * .75, w * 1.2, c)],
    cone: () => block ? [0, 1, 2, 3].map(i => mass(0, y0 - r * .05 + i * r * .22, 0, r * (3.4 - i * .9), r * .24, r * (3.4 - i * .9), i % 2 ? blend(c, '#5b3d1f', .15) : c)) : [{type: 'cone', y: y0 + r * .3, radius: r * 1.75, height: r * 1.05, color: c, roughness: .95}],
    crown: () => [disc(y0 + r * .05, r * .92, r * .34, c), ...[0, 1, 2, 3, 4, 5].map(i => mass(Math.cos(i * tau / 6) * r * .78, y0 + r * .36, Math.sin(i * tau / 6) * r * .78, r * .28, r * .44, r * .28, c)), mass(0, y0 + r * .08, r * .92, r * .24, r * .24, .1, '#e8503f')],
    wizard: () => [disc(y0 - r * .08, r * 1.5, r * .12, blend(c, '#000000', .2)), ...(block ? [0, 1, 2, 3].map(i => mass(-i * r * .06, y0 + r * (.2 + i * .42), 0, r * (1.7 - i * .42), r * .44, r * (1.7 - i * .42), c)) : [{type: 'cone', y: y0 + r * .85, radius: r * .95, height: r * 1.9, color: c, roughness: .95}])],
    pirate: () => [mass(0, y0 + r * .15, 0, w * 1.45, r * .7, w * .9, c), mass(0, y0 + r * .18, r * .92, r * .42, r * .36, .08, '#f4f1e6')],
    band: () => [mass(0, r * .5, 0, w * (block ? 1.13 : 1.04), r * .26, w * (block ? 1.14 : 1.04), c)],
    visor: () => [mass(0, r * .35, -r * .15, w * 1.16, w * .95, w * 1.05, c), mass(0, r * 1.3, -r * .2, r * .18, r * .7, w * .8, '#e8503f')],
    helmet: () => [{type: 'sphere', radius: r * 1.5, color: '#bfe3ff', opacity: .22, roughness: .1}, {type: 'torus', radius: r * 1.25, tube: r * .12, y: -r * .85, rx: Math.PI / 2, color: c}],
  };
  if (look.hat) nodes.push(...hats[look.hat]());
  return nodes;
}
function garnish(look, r, top, form, mass, block) {
  const leaf = look.hair, w = r * form.w;
  const crown = (n, long, tilt) => Array.from({length: n}, (_, i) => ({type: 'group', y: top - r * .08, ry: i * tau / n, children: [mass(0, long * .34, r * .2, r * .24, long, r * .1, leaf, {rx: tilt})]}));
  const speck = (color, size) => Array.from({length: 14}, (_, i) => { const a = i * 2.4, y = -.55 + (i / 13) * 1.35, k = Math.sqrt(Math.max(0, 1 - y * y)); return mass(Math.sin(a) * k * w * .99, top - r * form.h + y * r * form.h, Math.cos(a) * k * r * .97, size, size * 1.4, size, color); })
    // Keep markings off the face.
    .filter(n => !(n.z > r * .45 && Math.abs(n.x) < r * .75 && n.y < r * .5));
  switch (look.fruit) {
    case 'strawberry': return [...speck('#ffe08a', r * .1), ...crown(6, r * .7, 1.15)];
    case 'tomato': return crown(5, r * .62, 1.2);
    case 'eggplant': return [...crown(6, r * .75, 1.05), mass(0, top + r * .18, 0, r * .18, r * .45, r * .18, leaf)];
    case 'chili': return [mass(0, top - r * .12, 0, w * 1.2, r * .34, r * 1.2, leaf), mass(r * .1, top + r * .2, 0, r * .17, r * .5, r * .17, leaf, {rz: -.4})];
    case 'pineapple': return [...speck('#a8641a', r * .13), ...crown(6, r * 1.1, .35), mass(0, top + r * .5, 0, r * .24, r * 1.1, r * .2, leaf)];
    case 'banana': return [mass(0, top + r * .06, 0, r * .3, r * .42, r * .3, leaf)];
    case 'avocado': return [mass(0, top - r * form.h, r * .3, w * 1.7, r * form.h * 1.68, r * 1.5, '#dfe89a'), mass(0, top - r * .5, r * .72, r * .5, r * .5, r * .36, leaf)];
    case 'orange': return [mass(r * .28, top + r * .02, 0, r * .62, r * .12, r * .32, leaf, {rz: .35}), mass(0, top + r * .06, 0, r * .12, r * .26, r * .12, '#7a5236')];
    case 'watermelon': return [...Array.from({length: 7}, (_, i) => { const a = .75 + i * .8; return mass(Math.sin(a) * w * .5, top - r * form.h, Math.cos(a) * r * .5, r * .3, r * form.h * 1.75, r * 1.06, leaf, {ry: a}); }), mass(0, top + r * .1, 0, r * .12, r * .34, r * .12, '#7a5236', {rz: .4})];
    case 'durian': return Array.from({length: 40}, (_, i) => { const y = 1 - (i + .5) / 20, k = Math.sqrt(1 - y * y), a = i * 2.4, x = Math.sin(a) * k, z = Math.cos(a) * k;
      return {type: 'group', x: x * w * .96, y: top - r * form.h + y * r * form.h * .96, z: z * r * .96, ry: a, rx: Math.acos(y), children: [block ? mass(0, r * .1, 0, r * .16, r * .26, r * .16, leaf) : {type: 'cone', y: r * .1, radius: r * .13, height: r * .36, color: leaf, roughness: .8}]}; })
      .filter(n => !(n.z > r * .4 && Math.abs(n.x) < r * .75 && n.y < r * .55));
    default: return [];
  }
}
// Bones under clear skin. Any character can be shown this way.
const bone = '#f4efdf';
function xray(nodes) {
  return nodes.map(n => n.children ? {...n, children: xray(n.children)} : {...n, color: blend(n.color, '#63c8ff', .72), opacity: .2, unlit: false, roughness: .3});
}
function bonesOf(p, r, hip, shoulder, mass) {
  const spine = Array.from({length: 7}, (_, i) => mass(0, hip + .03 + i * (shoulder - hip) / 7, -.03, .1, .062, .1, bone));
  const ribs = [0, 1, 2, 3].map(i => ({type: 'torus', y: shoulder - .1 - i * .095, radius: .19 - Math.abs(i - 1) * .015, tube: .018, rx: Math.PI / 2 - .12, sy: .74, color: bone, roughness: .6}));
  const heart = {type: 'group', x: .06, y: shoulder - .17, z: .06, sx: add(1, mul(.16, sin(mul('beat', 7)))), sy: add(1, mul(.16, sin(mul('beat', 7)))), children: [mass(0, 0, 0, .15, .17, .13, '#ff3b4e', {emissive: '#b3122a'})]};
  const skull = [mass(0, r * .12, 0, r * 1.55, r * 1.5, r * 1.6, bone), mass(0, p.mouth === 'open' ? add(-r * .62, mul(-r * .14, p.open)) : -r * .62, r * .16, r * .95, r * .55, r * 1, bone),
    ...[-1, 1].map(s => mass(s * r * .32, r * .08, r * .68, r * .42, r * .46, r * .3, '#0c1420', {unlit: true})), ...[-1, 1].map(s => mass(s * r * .32, r * .08, r * .84, r * .1, mul(r * .1, p.blink), .03, '#8fe6ff', {unlit: true})),
    mass(0, -r * .22, r * .76, r * .14, r * .2, r * .14, '#0c1420', {unlit: true}), mass(0, -r * .47, r * .66, r * .6, r * .05, r * .1, '#0c1420', {unlit: true})];
  return {trunk: [...spine, ...ribs, heart, mass(0, hip + .02, 0, .34, .15, .2, bone)], skull};
}
export function perform3d(actor, {style, x, scale, dir, phase, alone}) {
  const look = lookOf(actor), p = pose(actor.action, phase), {block, mass, segment} = tools(style), clear = style.bones;
  const hip = .74, shoulder = 1.26, r = block ? .33 : .38, wide = block ? .24 : .2;
  const joint = (limbPose, left, x0, y0, lengths, width, colors, end, bendSign) => {
    const [swing, out, bend, wideBend = 0] = limbPose, s = left ? -1 : 1;
    const part = (length, size, color, extra = []) => clear ? [...xray([...segment(length, size, color), ...extra]), {type: 'cylinder', y: -length / 2, height: length * .9, radius: .03, top: .03, color: bone, roughness: .6}, mass(0, 0, 0, .1, .09, .1, bone), mass(0, -length, 0, .1, .09, .1, bone)] : [...segment(length, size, color), ...extra];
    return group([...part(lengths[0], width, colors[0]), group(part(lengths[1], width * .96, colors[1], end), {y: -lengths[0], rx: mul(bendSign, bend), rz: mul(s, wideBend)})],
      {x: s * x0, y: y0, rx: neg(swing), rz: mul(s, out)});
  };
  const shoe = blend(look.bottom, '#000000', .45);
  const legs = look.ghost ? [] : ['legL', 'legR'].map((key, i) => joint(p[key], !i, .15, hip, [.36, .34], wide, [look.bottom, look.bottom],
    [mass(0, -.36, .07, wide * 1.12, .14, .36, look.ears ? look.bottom : shoe)], 1));
  const arms = ['armL', 'armR'].map((key, i) => joint(p[key], !i, block ? .39 : .31, shoulder - .06, [.29, .26], wide * .84, [look.top, look.top],
    [mass(0, -.32, 0, wide * .9, wide * .8, wide * .9, look.skin)], -1));
  const trunk = [mass(0, (hip + shoulder) / 2, 0, block ? .56 : .58, shoulder - hip + (block ? .02 : .2), block ? .32 : .44, look.top)];
  if (look.skirt) trunk.push(block ? mass(0, hip - .08, 0, .64, .42, .42, look.bottom) : {type: 'cylinder', y: hip - .08, radius: .4, top: .22, height: .44, color: look.bottom, roughness: .95});
  if (look.ghost) trunk.push(mass(0, hip - .15, 0, .72, .85, .6, look.skin));
  if (look.cape) trunk.push(group([mass(0, -.5, 0, .62, 1, .06, look.cape)], {y: shoulder, z: block ? -.2 : -.24, rx: add(.2, mul(.06, sin(mul('beat', 3))))}));
  if (look.pack) trunk.push(mass(0, 1.04, -.3, .44, .5, .24, look.pack));
  if (look.apron) trunk.push(mass(0, hip + .12, block ? .175 : .2, .36, .56, .05, look.apron));
  if (look.tie) trunk.push(mass(0, 1.02, block ? .175 : .23, .1, .38, .04, look.tie));
  if (look.badge) trunk.push(mass(0, 1.06, block ? .175 : .22, .2, .2, .05, look.badge));
  if (look.tail) trunk.push(group([look.tail === 'puff' ? mass(0, 0, -.05, .22, .22, .2, blend(look.skin, '#ffffff', .4)) : mass(0, .2, -.16, look.tail === 'bushy' ? .24 : .12, .6, look.tail === 'bushy' ? .24 : .12, look.skin, {rx: -.6})], {y: hip + .04, z: -.2, rz: mul(.3, sin(mul('beat', 4)))}));
  const held = p.prop === 'book' ? [mass(0, .98, .52, .42, .04, .3, '#d8553f', {rx: .5}), mass(0, 1.005, .52, .37, .04, .26, '#fdf8ea', {rx: .5})] : [];
  if (p.prop === 'cup') held.push(mass(.2, 1.2, .42, .15, .19, .15, '#ffffff'), mass(.2, 1.25, .42, .155, .05, .155, '#d8553f'));
  if (look.ribs) trunk.push(...[0, 1, 2].map(i => mass(0, shoulder - .1 - i * .12, block ? .175 : .19, .34, .045, .08, look.ribs)), mass(0, 1.02, block ? .175 : .21, .05, .42, .06, look.ribs));
  const inside = clear && bonesOf(p, r, hip, shoulder, mass);
  if (inside) trunk.splice(0, trunk.length, ...xray(trunk), ...inside.trunk);
  const face3d = head3d(look, inside ? {...p, eyes: 'open'} : p, style, r);
  const crown3d = inside ? [...xray(face3d.filter(n => !n.unlit)), ...inside.skull] : face3d;
  const upper = group([group([...trunk, ...arms, ...held, group(crown3d, {y: shoulder + r * .98, rx: p.nod})], {y: -hip})], {y: hip, rx: p.lean, sy: add(1, p.breath)});
  let nodes = [...legs, upper];
  if (p.lying) nodes = [group(nodes, {rz: Math.PI / 2, x: .95, y: .24})];
  else if (p.tumble) nodes = [group(nodes, {rz: topple(-1.5), x: topple(-.95), y: topple(.26)})];
  else if (p.roll) nodes = [p.hover ? group([group(nodes, {y: -1})], {rx: p.roll, y: 1}) : group(nodes, {rz: p.roll})];
  const props = [];
  if (p.seat) props.push(mass(0, .19, -.05, .62, .38, .5, '#c98a57'));
  if (p.desk) props.push(box(0, .72, .68, 1.05, .07, .55, '#d19660'), box(-.45, .35, .68, .08, .7, .45, '#a86c40'), box(.45, .35, .68, .08, .7, .45, '#a86c40'), box(0, .78, .66, .5, .04, .32, '#4a5570'), box(0, .94, .84, .5, .32, .03, '#4a5570', {rx: .2}));
  const travel = p.travel && alone ? mul(.32 * dir, sub(mul(2, 'u'), 1)) : 0, k = scale * look.size;
  return group([group(nodes, {x: p.x, y: p.up}), ...props], {x: add(x, travel), ry: (p.lying ? 0 : p.turn) * dir, sx: k, sy: mul(k, add(.86, mul(.14, 'enter'))), sz: k});
}
// Marks for 3D figures are drawn on the plane above them.
export function mark2d(actor, {style, x, floor, scale, dir}) {
  const p = pose(actor.action), k = scale * lookOf(actor).size;
  if (!p.emote || p.emote === 'tear') return [];
  return [group(style.finish([emote(p.emote, dark, style.bright ?? '#5a63d8')], 'mark'), {x: x + k * dir * (p.lying ? -84 : 62), y: floor + k * (p.lying ? -90 : -238), sx: k, sy: k, opacity: min(1, mul(9, 'u'))})];
}

// Places ------------------------------------------------------------------------
const seasons = {
  twilight: {sky: ['#5b4b9a', '#f2a07b'], ground: '#6f8f5c', far: '#7b6aa8', leaf: '#4f8a5b', sea: '#4d7fb8', sun: '#ffd589'},
  jade: {sky: ['#5fc3ee', '#d9f3f7'], ground: '#7cc46b', far: '#8ccbb4', leaf: '#3f9d58', sea: '#3fa9d8', sun: '#ffd84d'},
  polar: {sky: ['#7fb2dd', '#e9f4fb'], ground: '#dfeef5', far: '#a9c8de', leaf: '#5f9fa5', sea: '#4f91bd', sun: '#fff3c4'},
  ochre: {sky: ['#f4a259', '#ffe2ad'], ground: '#d9a45b', far: '#cf8a5c', leaf: '#8c9a4a', sea: '#4fa3a5', sun: '#fff0b0'},
};
const nightfall = {sky: ['#0f1436', '#33407c'], ground: '#33504f', far: '#29335f', leaf: '#23574f', sea: '#223f74', sun: '#f4f1da'};
export const scenery = (look, night) => night ? {...nightfall, night: true} : seasons[look];

const every = (step, make, from = -4, to = 4) => Array.from({length: to - from + 1}, (_, i) => make(640 + (from + i) * step, from + i)).flat();
const tree = (x, y, k, c, trunk = '#8a5a3b') => group([rect(-7, -40, 14, 42, trunk), circle(0, -72, 38, c), circle(-24, -52, 25, c), circle(24, -52, 25, c)], {x, y, sx: k, sy: k});
const pine = (x, y, k, c, trunk = '#7a5236') => group([rect(-6, -22, 12, 24, trunk), shape([[-36, -18], [0, -82], [36, -18]], c), shape([[-27, -58], [0, -122], [27, -58]], blend(c, '#ffffff', .12))], {x, y, sx: k, sy: k});
const cloud = (x, y, k, c) => group([circle(-28, 0, 22, c), circle(0, -12, 30, c), circle(30, 0, 21, c), rect(-48, 0, 98, 21, c, {corner: 10})], {x: add(x, mul(9, 't')), y, sx: k, sy: k});
const window2 = (x, y, w, h, c, frame) => [rect(x, y, w, h, frame, {corner: 5}), rect(x + 6, y + 6, w - 12, h - 12, c, {corner: 3}), rect(x + w / 2 - 2, y + 4, 4, h - 8, frame), rect(x + 4, y + h / 2 - 2, w - 8, 4, frame)];
const hut = (x, y, k, wall, roof) => group([rect(-52, -74, 104, 76, wall), shape([[-68, -70], [0, -128], [68, -70]], roof), rect(-14, -42, 28, 44, '#7a4b32', {corner: 4}), rect(-42, -56, 20, 20, '#ffe9a8', {corner: 3}), rect(22, -56, 20, 20, '#ffe9a8', {corner: 3})], {x, y, sx: k, sy: k});

// far shapes stand behind the horizon, near shapes stand on the floor line.
const views = {
  plain: () => ({}),
  park: (s, h, f) => ({far: every(210, x => oval(x, h + 20, 150, 62, s.far)), near: [tree(490, h + 14, 1, s.leaf), tree(815, h + 18, 1.2, s.leaf), ...every(330, x => tree(x + 40, h + 10, .9, s.leaf), -2, 2).filter(n => Math.abs(n.x - 640) > 240)]}),
  village: (s, h) => ({far: every(260, x => shape([[x - 170, h + 4], [x, h - 118], [x + 170, h + 4]], s.far)), near: [hut(505, h + 14, .95, '#f0dcb8', '#b5523b'), tree(805, h + 14, .95, s.leaf), ...every(150, (x, i) => rect(x - 75, h + 26 + (i & 1) * 10, 140, 7, blend(s.leaf, '#ffffff', .25), {corner: 3})), ...[250, 1010].map(x => hut(x, h + 12, .9, '#f0dcb8', '#b5523b'))]}),
  forest: (s, h) => ({far: every(74, (x, i) => pine(x, h + 6, 1.05 + (Math.abs(i * 7) % 3) * .16, s.far), -9, 9), near: every(118, (x, i) => pine(x + (i < 0 ? -34 : 34), h + 22, 1.35, s.leaf), -5, 5).filter(n => Math.abs(n.x - 640) > 95)}),
  mountain: (s, h) => ({far: every(230, (x, i) => { const y = h - 190 + (Math.abs(i) % 2) * 56; return [shape([[x - 190, h + 6], [x, y], [x + 190, h + 6]], blend(s.far, '#3a4660', (Math.abs(i) % 2) * .25)), shape([[x, y], [x + 42, y + 42], [x + 14, y + 34], [x - 12, y + 48], [x - 42, y + 42]], '#ffffff')]; }), near: [pine(478, h + 18, .9, s.leaf), pine(815, h + 20, 1, s.leaf)]}),
  city: (s, h) => ({far: every(82, (x, i) => { const t = 120 + (Math.abs(i * 53) % 90); return [rect(x - 36, h + 6 - t, 70, t, blend(s.far, '#26325c', .18 + (Math.abs(i) % 3) * .16), {corner: 3}), rect(x - 25, 0, 11, 13, '#ffe08a', {repeat: Math.floor(t / 32), y: ['+', h + 20 - t, ['*', 'i', 27]], opacity: .85}), rect(x + 9, 0, 11, 13, '#ffe08a', {repeat: Math.floor(t / 32), y: ['+', h + 20 - t, ['*', 'i', 27]], opacity: .5})]; }, -8, 8), floor: '#8f94a8', near: every(120, x => rect(x - 30, h + 92, 62, 8, '#f3f1e6', {corner: 3}), -6, 6)}),
  beach: (s, h) => ({far: [rect(0, h - 52, 1280, 80, s.sea), ...every(150, (x, i) => line([[-34, 0], [-17, -9, 17, 9, 34, 0]], '#ffffff', 4, {x: add(x + (i & 1) * 50, mul(9, sin(add(mul('t', 1.3), i)))), y: h - 26 + (Math.abs(i) % 2) * 20, opacity: .7}))], floor: '#f2d79a', near: [group([line([[0, 0], [8, -56, 2, -100, -20, -136]], '#a8764a', 13), ...[-2.6, -1.9, -1.1, -.3, .4].map(a => line([[-20, -136], [-20 + Math.cos(a) * 34, -136 + Math.sin(a) * 38, -20 + Math.cos(a) * 66, -132 + Math.sin(a) * 30, -20 + Math.cos(a) * 74, -110 + Math.sin(a) * 26]], s.leaf, 11))], {x: 812, y: h + 34})]}),
  house: (s, h, f) => ({room: s.night ? '#5b4d77' : '#f4d9b0', floor: '#b98458', near: [...window2(462, h - 178, 92, 88, s.night ? '#25306a' : '#a9dcf5', '#ffffff'), rect(716, h - 164, 76, 58, '#d9785b', {corner: 4}), circle(754, h - 135, 17, '#ffe08a'), rect(724, h - 52, 104, 60, '#8d6bb0', {corner: 14}), rect(714, h - 24, 124, 36, '#7b5aa0', {corner: 12}), ...[210, 1010].map(x => rect(x, h - 130, 90, 138, '#a86c40', {corner: 5}))]}),
  kitchen: (s, h) => ({room: s.night ? '#5a4a55' : '#fbe6c8', floor: '#c98f62', near: [rect(456, h - 156, 74, 164, '#dfeaf0', {corner: 8}), rect(456, h - 92, 74, 4, '#a9bcc8'), rect(517, h - 130, 6, 26, '#8fa3b0', {corner: 3}), rect(517, h - 76, 6, 30, '#8fa3b0', {corner: 3}),
    rect(716, h - 52, 130, 62, '#e07a5f', {corner: 4}), rect(710, h - 60, 142, 12, '#fff4e2', {corner: 4}), rect(742, h - 84, 46, 25, '#5a6472', {corner: 5}), rect(784, h - 79, 26, 6, '#5a6472', {corner: 3}), rect(700, h - 178, 150, 48, '#e8967a', {corner: 5}), ...[210, 1010].map(x => rect(x, h - 60, 170, 68, '#e07a5f', {corner: 4}))]}),
  villa: (s, h) => ({sky: s.night ? s.sky : ['#ff7f6b', '#ffd9a0'], floor: '#f1d3ae', far: [rect(436, h - 128, 176, 136, '#fff3e4'), rect(426, h - 140, 196, 15, '#e9b48c', {corner: 3}), ...[458, 520].map(x => rect(x, h - 88, 40, 92, '#ffb86b', {corner: 20})), ...[120, 960].flatMap(x => [rect(x, h - 128, 200, 136, '#fff3e4'), rect(x - 10, h - 140, 220, 15, '#e9b48c', {corner: 3})])],
    near: [oval(760, h + 30, 150, 26, '#fff7ea'), oval(760, h + 30, 136, 20, '#45c4dd'), line([[690, h + 28], [715, h + 22, 740, h + 34, 765, h + 27]], '#d8f7ff', 3, {x: mul(7, sin(mul('t', 1.5)))}), group([line([[0, 0], [8, -50, 2, -90, -14, -124]], '#a8764a', 12), ...[-2.6, -1.9, -1.1, -.3, .4].map(q => line([[-14, -124], [-14 + Math.cos(q) * 32, -124 + Math.sin(q) * 36, -14 + Math.cos(q) * 60, -120 + Math.sin(q) * 28, -14 + Math.cos(q) * 68, -100 + Math.sin(q) * 24]], s.leaf, 10))], {x: 838, y: h + 8})]}),
  egypt: (s, h) => ({sky: s.night ? s.sky : ['#f0a558', '#ffe8b8'], floor: '#e6bd78', far: [[330, 150], [560, 178], [800, 130], [1040, 165]].flatMap(([x, k]) => [shape([[x - k, h + 6], [x, h - k * .92], [x + k, h + 6]], '#d9a55c'), shape([[x + k * .22, h + 6], [x, h - k * .92], [x + k, h + 6]], '#b98243')]), near: [oval(500, h + 40, 90, 9, '#d3a45e'), oval(800, h + 66, 110, 10, '#d3a45e'), group([rect(-10, -92, 20, 96, '#5f9a5b', {corner: 10}), rect(-34, -62, 26, 12, '#5f9a5b', {corner: 6}), rect(-36, -84, 13, 34, '#5f9a5b', {corner: 6}), rect(10, -48, 24, 12, '#5f9a5b', {corner: 6}), rect(24, -72, 13, 34, '#5f9a5b', {corner: 6})], {x: 815, y: h + 16})]}),
  ruins: (s, h) => ({sky: s.night ? s.sky : ['#6f7684', '#c9b79f'], floor: '#8a8378', far: every(96, (x, i) => { const k = 110 + (Math.abs(i * 47) % 80); return [shape([[x - 42, h + 6], [x - 42, h - k], [x - 22, h - k + 26], [x - 6, h - k - 8], [x + 12, h - k + 34], [x + 40, h - k + 14], [x + 40, h + 6]], blend('#5d606c', '#8a8378', (Math.abs(i) % 3) * .3)), rect(x - 26, h - k * .6, 14, 18, '#2f323b'), rect(x + 8, h - k * .42, 14, 18, '#2f323b')]; }, -7, 7), near: [shape([[452, h + 22], [470, h - 12], [500, h - 2], [528, h + 22]], '#6f6a62'), shape([[770, h + 26], [796, h - 6], [832, h + 4], [852, h + 26]], '#6f6a62'), line([[812, h + 6], [822, h - 52]], '#4a4038', 6), rect(790, h - 78, 62, 30, '#d9b44a', {corner: 3, rz: .12})]}),
  school: (s, h) => ({room: s.night ? '#3f5a66' : '#e9efd8', floor: '#c69a68', near: [rect(486, h - 196, 308, 128, '#a87a4d', {corner: 6}), rect(495, h - 187, 290, 110, '#2f6b55', {corner: 3}), label('A B C', 566, h - 128, 40, '#f2f7ee'), label('1+2=3', 712, h - 128, 36, '#f7e08a'), ...[230, 1050].map(x => rect(x - 70, h - 150, 140, 158, '#b98a5c', {corner: 5}))]}),
  office: (s, h) => ({room: s.night ? '#3a4568' : '#dfe7f0', floor: '#8c97ad', near: [...[452, 596, 740].flatMap(x => window2(x, h - 190, 100, 104, s.night ? '#1f2c5f' : '#9fd3f2', '#f8fbff')), rect(792, h - 30, 24, 40, '#d9785b', {corner: 4}), circle(804, h - 48, 24, s.leaf), ...[250, 1020].map(x => rect(x - 60, h - 120, 120, 128, '#b4bfd2', {corner: 4}))]}),
  castle: (s, h) => ({far: [rect(500, h - 142, 280, 150, '#b7aecb'), ...[484, 604, 724].map((x, i) => rect(x, h - 190 - (i === 1 ? 46 : 0), 72, 200 + (i === 1 ? 46 : 0), '#a59bc0', {corner: 3})), ...[484, 604, 724].map((x, i) => shape([[x - 9, h - 188 - (i === 1 ? 46 : 0)], [x + 36, h - 252 - (i === 1 ? 46 : 0)], [x + 81, h - 188 - (i === 1 ? 46 : 0)]], '#c4506a')), shape([[608, h + 8], [608, h - 74, 672, h - 74, 672, h + 8]], '#6a4a3a'), ...every(230, x => pine(x, h + 8, 1.1, s.leaf)).filter(n => Math.abs(n.x - 640) > 200)], near: []}),
  space: (s, h) => ({sky: ['#0b0b2a', '#3a2a72'], floor: '#a9a3bb', far: [circle(500, h - 176, 34, '#f2b872'), oval(500, h - 176, 60, 13, 'none', {stroke: '#ffe2b0', lineWidth: 6, rz: -.3}), circle(798, h - 214, 17, '#7fd0e8')], near: [oval(520, h + 52, 40, 9, '#8d87a3'), oval(770, h + 96, 54, 12, '#8d87a3'), oval(300, h + 70, 60, 13, '#8d87a3'), oval(1000, h + 60, 60, 13, '#8d87a3')], stars: true}),
  shop: (s, h) => ({far: every(210, (x, i) => tree(x + 100, h + 4, .9, s.far)), near: [480, 800].flatMap((x, i) => [rect(x - 58, h - 40, 116, 52, '#b98458', {corner: 3}), rect(x - 54, h - 118, 6, 80, '#8a5a3b'), rect(x + 48, h - 118, 6, 80, '#8a5a3b'), ...[0, 1, 2, 3, 4].map(k => shape([[x - 65 + k * 26, h - 126], [x - 39 + k * 26, h - 126], [x - 39 + k * 26, h - 96], [x - 52 + k * 26, h - 86], [x - 65 + k * 26, h - 96]], k % 2 ? '#ffffff' : i ? '#3f9d8a' : '#e8503f')), ...[0, 1, 2, 3].map(k => circle(x - 38 + k * 25, h - 46, 12, ['#e8503f', '#f4b63f', '#7cc46b', '#f08a2c'][k]))])}),
};

export function backdrop(place, {look, night, style, floor}) {
  const s = scenery(look, night), h = floor - 74, view = views[place](s, h, floor);
  const theme = style.theme, sky = (theme?.sky ?? view.sky ?? s.sky).map(style.tint ?? (c => c)), room = view.room;
  const stars = (night || view.stars) && !room;
  const nodes = [rect(0, 0, 1280, 720, sky[0], {gradient: {line: [0, 0, 0, h + 40], stops: [[0, sky[0]], [1, sky[1]]]}})];
  if (theme?.paper) nodes.push(...theme.paper());
  const lit = [];
  if (!room && place !== 'space' && !(theme?.empty)) {
    if (style.grid) nodes.push(circle(640, h - 40, 128, theme.sun), ...[0, 1, 2, 3, 4].map(i => rect(500, h - 98 + i * 25, 280, 4 + i * 2.4, '#b9428f')));
    else (style.id === 'siluet' ? nodes : lit).push(circle(night ? 552 : 742, 92, 32, style.id === 'siluet' ? '#fff3c4' : s.sun));
    if (!night && !style.grid) lit.push(cloud(500, 96, .8, '#ffffff'), cloud(890, 70, 1, '#ffffff'), cloud(250, 110, 1, '#ffffff'));
  }
  if (stars) lit.push(...Array.from({length: 34}, (_, i) => circle(180 + (i * 197) % 930, 18 + (i * 83) % Math.max(60, h - 60), 1.6 + i % 3, '#ffffff', {opacity: add(.6, mul(.35, sin(add(mul('t', 2), i))))})));
  if (room) lit.push(rect(0, 0, 1280, h + 12, room));
  const ground = view.floor ?? s.ground;
  const base = [rect(-20, h, 1320, 740 - h, s.night && !room && view.floor ? blend(ground, '#0f1436', .55) : ground), ...(room ? [rect(-20, h - 8, 1320, 12, blend(room, '#5a3b26', .45))] : [])];
  // A neon floor grid that rolls toward the viewer.
  const grid = style.grid ? [...Array.from({length: 23}, (_, i) => line([[640 + (i - 11) * 34, h], [640 + (i - 11) * 230, 720]], '#ff5fd2', 2, {opacity: .7})),
    {type: 'rect', repeat: 9, x: 0, y: add(h, mul(320, ['pow', ['/', add('i', ['mod', mul('t', .8), 1]), 9], 2.1])), w: 1280, h: 2, color: '#ff5fd2', opacity: .7}] : [];
  // Each scenery piece keeps its own finish so outlines overlap like cut shapes.
  return [...nodes, ...style.finish([...lit, ...(view.far ?? []), ...base], 'scenery'), ...grid, ...style.finish(view.near ?? [], 'scenery')];
}

export function backdrop3d(place, {look, night, style, floor}) {
  const s = scenery(look, night), {mass, block} = tools(style), view = views[place](s, 300, floor), tint = style.tint ?? (c => c), sky = (style.theme?.sky ?? view.sky ?? s.sky).map(tint), room = view.room;
  const flat = [rect(0, 0, 1280, 720, sky[0], {gradient: {line: [0, 0, 0, 330], stops: [[0, sky[0]], [1, sky[1]]]}})];
  if (night || view.stars) flat.push({type: 'particles', x: 160, y: 0, w: 960, h: 360, count: 120, radius: 2.2, speed: 0, color: '#ffffff', opacity: .85});
  if (!room && place !== 'space') {
    flat.push(circle(night ? 552 : 742, 92, 34, s.sun));
    if (!night) flat.push(cloud(505, 100, .8, '#ffffff'), cloud(890, 74, 1, '#ffffff'));
  }
  const ground = view.floor ?? s.ground, nodes = [box(0, -.5, -8, 70, 1, 34, ground, {roughness: .95})];
  const plant = (x, z, k, c = s.leaf) => group([mass(0, .35, 0, .22, .7, .22, '#8a5a3b'), mass(0, 1.15, 0, 1.15, 1.05, 1.15, c), mass(.1, 1.75, 0, .75, .6, .75, blend(c, '#ffffff', .12))], {x, z, sx: k, sy: k, sz: k});
  const fir = (x, z, k, c = s.leaf) => group([mass(0, .2, 0, .2, .4, .2, '#7a5236'), ...[0, 1, 2].map(i => block ? mass(0, .6 + i * .5, 0, 1.2 - i * .35, .46, 1.2 - i * .35, i % 2 ? blend(c, '#ffffff', .1) : c) : {type: 'cone', y: .75 + i * .45, radius: .68 - i * .16, height: .85, color: c, roughness: .95})], {x, z, sx: k, sy: k, sz: k});
  const home = (x, z, k, wall, roof) => group([box(0, .7, 0, 1.8, 1.4, 1.4, wall), ...(block ? [0, 1, 2].map(i => box(0, 1.5 + i * .22, 0, 2.1 - i * .6, .24, 1.7 - i * .3, roof)) : [{type: 'cone', y: 1.85, radius: 1.55, height: 1, color: roof, roughness: .95}]), box(0, .4, .72, .4, .8, .05, '#7a4b32'), box(-.6, .85, .72, .32, .32, .05, '#ffe9a8'), box(.6, .85, .72, .32, .32, .05, '#ffe9a8')], {x, z, sx: k, sy: k, sz: k});
  const peak = (x, z, k, c) => group(block ? [0, 1, 2, 3].map(i => box(0, .5 + i, 0, 4.4 - i * 1.1, 1, 3 - i * .7, i === 3 ? '#ffffff' : c)) : [{type: 'cone', y: 2, radius: 2.5, height: 4, color: c, roughness: .95}, {type: 'cone', y: 3.5, radius: .66, height: 1.06, color: '#ffffff', roughness: .95}], {x, z, sx: k, sy: k, sz: k});
  const add3 = {
    park: () => [plant(-1.9, -3, 1.1), plant(2.1, -2.4, 1.2), plant(-5, -5, 1.4), plant(5.4, -4.4, 1.4), plant(.6, -8, 1.3)],
    village: () => [home(-2.2, -4, 1, '#f0dcb8', '#b5523b'), plant(2.2, -3, 1.1), home(5.5, -6, 1.2, '#e8cfa6', '#8c5a3f'), plant(-6, -5, 1.4)],
    forest: () => [-9, -6.5, -4.4, -2.6, 2.4, 4.2, 6.4, 9].flatMap((x, i) => [fir(x, -2.4 - (i % 3), 1.35)]).concat([-3, -1, 1, 3].map(x => fir(x, -7.5, 1.6, s.far))),
    mountain: () => [peak(-3.4, -13, 1.3, s.far), peak(3.6, -14, 1.55, blend(s.far, '#3a4660', .2)), peak(0, -18, 2, s.far), fir(-2.1, -2.6, 1), fir(2.3, -2.8, 1.1)],
    city: () => [-8, -5.8, -3.8, -1.9, 0, 1.9, 3.8, 5.8, 8].flatMap((x, i) => { const t = 2.6 + (i * 53 % 7) * .32; return [box(x, t / 2, -7 - (i % 2), 1.6, t, 1.4, blend(s.far, '#26325c', .15 + (i % 3) * .16)), {type: 'box', x: x - .35, z: -6.27 - (i % 2), w: .3, h: .32, d: .04, repeat: 3, y: ['+', .7, ['*', 'i', .62]], color: '#ffe08a', unlit: true}, {type: 'box', x: x + .35, z: -6.27 - (i % 2), w: .3, h: .32, d: .04, repeat: 3, y: ['+', .7, ['*', 'i', .62]], color: '#ffe08a', unlit: true}]; }),
    beach: () => [box(0, .01, -13, 70, .04, 18, s.sea, {roughness: .3}), group([mass(0, .8, 0, .2, 1.7, .2, '#a8764a', {rz: .12}), ...[0, 1, 2, 3, 4].map(i => mass(Math.cos(i * tau / 5) * .5, 1.72, Math.sin(i * tau / 5) * .5, 1.1, .1, .3, s.leaf, {ry: -i * tau / 5, rz: -.3}))], {x: 2, z: -2.4, sx: 1.25, sy: 1.25, sz: 1.25})],
    castle: () => [box(0, 1.2, -7, 5, 2.4, 1.2, '#b7aecb'), ...[-2.5, 0, 2.5].flatMap((x, i) => { const t = i === 1 ? 4.2 : 3.4; return [block ? box(x, t / 2, -6.7, 1.2, t, 1.2, '#a59bc0') : {type: 'cylinder', x, y: t / 2, z: -6.7, radius: .62, top: .62, height: t, color: '#a59bc0', roughness: .95}, {type: 'cone', x, y: t + .5, z: -6.7, radius: .95, height: 1.1, color: '#c4506a', roughness: .95}]; }), box(0, .7, -6.05, .8, 1.4, .1, '#6a4a3a')],
    space: () => [mass(-2.6, 4.6, -11, 1.5, 1.5, 1.5, '#f2b872'), {type: 'torus', x: -2.6, y: 4.6, z: -11, radius: 1.3, tube: .1, rx: 1.3, color: '#ffe2b0'}, mass(2.6, 5.2, -12, .8, .8, .8, '#7fd0e8'), ...[[-2, -2.4, 1], [2.2, -3, 1.3], [-4.6, -4, 1.7], [5, -5, 1.6]].map(([x, z, k]) => mass(x, .02, z, k, .16, k * .7, '#8d87a3'))],
    shop: () => [-2.2, 2.2].flatMap((x, i) => [box(x, .35, -2.6, 1.6, .7, .8, '#b98458'), box(x - .7, 1, -2.6, .08, 1.4, .08, '#8a5a3b'), box(x + .7, 1, -2.6, .08, 1.4, .08, '#8a5a3b'), ...[0, 1, 2, 3].map(k => box(x - .66 + k * .44, 1.75, -2.5, .44, .12, 1.2, k % 2 ? '#ffffff' : i ? '#3f9d8a' : '#e8503f', {rx: .2})), ...[0, 1, 2].map(k => mass(x - .45 + k * .45, .82, -2.45, .28, .28, .28, ['#e8503f', '#f4b63f', '#7cc46b'][k]))]).concat([plant(-5, -6, 1.3), plant(5, -6, 1.3), plant(0, -7, 1.2)]),
    house: () => [box(-2, 2.5, -2.92, 1.15, 1.15, .08, '#ffffff'), box(-2, 2.5, -2.88, .95, .95, .08, s.night ? '#25306a' : '#a9dcf5', {unlit: true}), box(1.7, 2.7, -2.9, .9, .7, .08, '#d9785b'), mass(2, .4, -2.2, 1.7, .5, .9, '#7b5aa0'), mass(2, .85, -2.55, 1.7, .9, .3, '#8d6bb0')],
    kitchen: () => [box(-2.1, 1.35, -2.5, 1, 2.7, .8, '#dfeaf0', {roughness: .35}), box(-2.1, 1.5, -2.08, 1.02, .04, .02, '#a9bcc8'), box(-1.72, 1.9, -2.05, .07, .45, .06, '#8fa3b0'), box(1.9, .5, -2.4, 2.2, 1, .9, '#e07a5f'), box(1.9, 1.04, -2.4, 2.35, .1, 1, '#fff4e2'), mass(1.7, 1.24, -2.35, .55, .3, .5, '#5a6472'), box(1.9, 2.9, -2.75, 2.2, .75, .4, '#e8967a')],
    villa: () => [box(-2.9, 1.5, -6, 3.6, 3, 1.6, '#fff3e4'), box(-2.9, 3.1, -6, 4, .22, 2, '#e9b48c'), ...[-3.6, -2.3].map(x => box(x, 1.1, -5.17, .75, 1.9, .06, '#ffb86b', {unlit: true})), box(2.3, .02, -3.2, 4, .06, 2.6, '#fff7ea'), box(2.3, .05, -3.2, 3.6, .06, 2.2, '#45c4dd', {roughness: .12}), group([mass(0, .8, 0, .2, 1.7, .2, '#a8764a', {rz: .12}), ...[0, 1, 2, 3, 4].map(i => mass(Math.cos(i * tau / 5) * .5, 1.72, Math.sin(i * tau / 5) * .5, 1.1, .1, .3, s.leaf, {ry: -i * tau / 5, rz: -.3}))], {x: 2.5, z: -5.2, sx: 1.5, sy: 1.5, sz: 1.5}), mass(1.6, .18, -2.6, .7, .22, .7, '#ff6f91')],
    egypt: () => [[-4.2, -13, 5], [2.6, -14, 6.4], [8.6, -17, 6]].map(([x, z, k]) => ({type: 'cylinder', x, z, y: k * .42, height: k * .84, radius: k * .72, top: .01, ry: .5, color: '#d9a55c', roughness: 1})).concat([mass(2.3, .55, -2.6, .3, 1.2, .3, '#5f9a5b'), mass(2, .72, -2.6, .42, .16, .16, '#5f9a5b'), mass(2.6, .52, -2.6, .42, .16, .16, '#5f9a5b'), mass(-2.4, .02, -2.6, 2, .22, 1, '#d3a45e')]),
    ruins: () => [-7.5, -5, -2.8, -.6, 1.7, 3.9, 6.4].flatMap((x, i) => { const k = 2 + (i * 47 % 7) * .3, q = blend('#5d606c', '#8a8378', (i % 3) * .3); return [box(x, k / 2, -7 - (i % 2), 1.7, k, 1.3, q), box(x - .4, k + .3, -7 - (i % 2), .7, .8, 1.2, q, {rz: .12}), box(x - .3, k * .6, -6.3 - (i % 2), .3, .4, .05, '#2f323b'), box(x + .4, k * .4, -6.3 - (i % 2), .3, .4, .05, '#2f323b')]; }).concat([mass(-2.1, .15, -2.4, 1.1, .5, .7, '#6f6a62', {rz: .2}), mass(2.2, .15, -2.6, 1.2, .55, .8, '#6f6a62', {rz: -.2}), box(2.1, .9, -2.7, .08, 1.5, .08, '#4a4038', {rz: -.12}), box(2.2, 1.55, -2.66, .95, .5, .06, '#d9b44a', {rz: -.12})]),
    school: () => [box(0, 2.6, -2.92, 4, 1.6, .08, '#a87a4d'), box(0, 2.6, -2.87, 3.75, 1.4, .08, '#2f6b55'), ...[-1.2, -.3, .7].map((x, i) => box(x, 2.7 - (i & 1) * .2, -2.81, .6, .06, .02, '#f2f7ee', {unlit: true})), box(1.9, .45, -2.3, .9, .9, .6, '#b98a5c')],
    office: () => [...[-2.4, 0, 2.4].flatMap(x => [box(x, 2.5, -2.92, 1.7, 1.5, .08, '#f8fbff'), box(x, 2.5, -2.88, 1.5, 1.3, .08, s.night ? '#1f2c5f' : '#9fd3f2', {unlit: true})]), mass(2.2, .3, -2.3, .45, .6, .45, '#d9785b'), mass(2.2, .95, -2.3, .9, .9, .9, s.leaf)],
    plain: () => [],
  };
  if (room) nodes.push(box(0, 4, -3.2, 40, 9, .4, room, {roughness: 1}));
  nodes.push(...add3[place]());
  // A tinted style colours its whole world, not only the sky.
  return {flat: style.tint ? walk(flat, tinted(tint)) : flat, nodes: style.tint ? walk(nodes, tinted(tint)) : nodes, night: !!s.night};
}

// Finishes --------------------------------------------------------------------
const walk = (nodes, change) => nodes.flatMap(n => n.children ? [{...n, children: walk(n.children, change)}] : change(n));
const tinted = map => n => {
  const {gradient, ...rest} = n;
  return [{...rest, ...(n.color && n.color !== 'none' ? {color: map(n.color)} : {}), ...(n.stroke ? {stroke: map(n.stroke)} : {}),
    ...(gradient ? {gradient: {...gradient, stops: gradient.stops.map(([at, c]) => [at, map(c.slice(0, 7)) + c.slice(7)])}} : {})}];
};
const drawable = n => ['rect', 'circle', 'path'].includes(n.type) && !n.glow;
// Ink around fills, and under strokes, so limbs keep an outline too.
const inked = (ink, w) => n => !drawable(n) || n.opacity !== undefined && n.opacity < .5 ? [n] : n.color === 'none'
  ? n.lineWidth >= 8 ? [{...n, stroke: ink, lineWidth: n.lineWidth + w * 2}, n] : [n] : [{...n, stroke: n.stroke ?? ink, lineWidth: n.stroke ? n.lineWidth : w}];
const hollow = (paper, map, glow) => n => {
  if (n.type === 'text') return tinted(map)(n);
  if (!drawable(n)) return [n];
  const {gradient, ...rest} = n;
  const outline = n.color === 'none' ? {...rest, stroke: map(n.stroke)} : {...rest, color: paper, stroke: map(n.stroke ?? n.color), lineWidth: Math.max(3, n.stroke ? n.lineWidth : 3)};
  const halo = glow && !n.repeat ? [{...outline, color: 'none', lineWidth: outline.lineWidth + 11, opacity: mul(n.opacity ?? 1, .2)}] : [];
  return [...halo, outline];
};
const vivid = c => { const v = channels(c), hi = Math.max(...v), lo = Math.min(...v); if (hi - lo < 26) return luma(c) < .35 ? '#7f8cff' : '#e8f1ff'; return hex(v.map(x => 60 + (x - lo) / (hi - lo) * 195)); };
const gray = c => { const v = Math.round(luma(c) * 5) / 5; return hex([v * 255, v * 255, v * 250]); };
const four = ['#0f380f', '#306230', '#8bac0f', '#c4d63f'];
const green = c => four[Math.min(3, Math.floor(luma(c) * 4.2))];
const chalk = c => blend(vivid(c), '#ffffff', .55);
const tone = c => blend('#1a0d12', '#5e2a1f', Math.max(0, luma(c) - .3) * .55);

// Everything pales except reds.
const dread = c => { const [r, g, b] = channels(c); return r > 150 && r > g * 1.7 && r > b * 1.7 ? blend(c, '#5a0a10', .25) : blend(gray(c), '#141c2b', .5); };
const cut = nodes => {
  const bare = walk(nodes, n => drawable(n) && !n.repeat && !(n.radius < 6) && !(n.opacity !== undefined && n.opacity < .5) && (n.lineWidth === undefined || n.lineWidth >= 8) ? [n] : []);
  const trim = list => list.filter(n => !n.children || trimmed(n)), trimmed = n => { n.children = trim(n.children); return n.children.length > 0; };
  const under = trim(structuredClone(bare));
  if (!under.length) return nodes;
  const edge = color => walk(under, n => [{...n, gradient: undefined, color: n.color === 'none' ? 'none' : color, stroke: color, lineWidth: (n.lineWidth ?? 0) + 9}].map(({gradient, ...rest}) => rest));
  return [group(edge('#6b5a4c'), {x: 5, y: 6, opacity: 1}), ...edge('#fffaf0'), ...nodes];
};
const ruled = () => [...Array.from({length: 15}, (_, i) => rect(0, 30 + i * 48, 1280, 2, '#bcd4ea', {opacity: .8})), rect(470, 0, 3, 720, '#f0a7a7', {opacity: .8})];
const dots = color => () => [0, 6].map(row => circle(0, 0, 3.4, color, {repeat: 252, x: ['+', 10, ['*', 30, ['mod', 'i', 42]]],
  y: ['+', 14 + row * 26, ['+', ['*', 26, ['floor', ['/', 'i', 42]]], ['*', 13, ['mod', 'i', 2]]]], opacity: .35}));
const board = () => [rect(0, 0, 1280, 720, '#24483c'), ...Array.from({length: 9}, (_, i) => oval(200 + i * 113, 90 + (i * 197) % 560, 150, 34, '#ffffff', {opacity: .035, rz: -.25}))];

const white = {color: '#ffffff', shade: '#05040f'};
export const styles = [
  {id: 'kosmik', name: 'Kosmik', about: 'Gaya bawaan TARANOXA dengan langit bintang.', figure: 'solid', look: 'twilight', words: white},
  {id: 'kartun', name: 'Kartun', about: 'Warna datar yang cerah dan ramah.', figure: 'solid', look: 'jade', words: white},
  {id: 'stickman', sketch: true, name: 'Stickman', about: 'Orang garis di kertas buku tulis.', figure: 'line', look: 'jade', blank: '#ffffff', ink: '#26262e', boil: true, shadow: '#26262e',
    theme: {sky: ['#fffdf5', '#fbf6e6'], paper: ruled, empty: true}, scenery: hollow('#fffdf5', c => blend(c, '#5b6070', .55)), words: {color: '#26262e', accent: '#e0452f', shade: '#fffdf5'}},
  {id: 'balok', name: 'Balok', about: 'Tokoh dan dunia dari balok 3D.', figure: 'box', look: 'jade', words: white},
  {id: 'piksel', name: 'Piksel', about: 'Permainan retro dengan kotak piksel.', figure: 'solid', look: 'jade', pixel: 4, step: 10, all: inked('#1d1a2b', 4), words: {...white, family: 'mono'}},
  {id: 'retro', name: 'Konsol hijau', about: 'Empat warna hijau seperti konsol genggam lama.', figure: 'solid', look: 'jade', pixel: 5, step: 8, all: n => inked('#0f380f', 4)(n).flatMap(tinted(green)), tint: green, bright: '#0f380f', words: {color: '#eaf5b0', accent: '#ffffff', shade: '#0f380f', family: 'mono'}},
  {id: 'kertas', name: 'Guntingan kertas', about: 'Potongan kertas berlapis yang bergerak patah-patah.', figure: 'solid', look: 'ochre', step: 12, wrap: cut, words: white},
  {id: 'komik', name: 'Komik', about: 'Garis tinta tebal dan titik cetak.', figure: 'solid', look: 'jade', ink: '#17141d', all: inked('#17141d', 4), theme: {sky: ['#ffd23f', '#fff3b8'], paper: dots('#f0862f')}, words: {...white, accent: '#ffd23f', shade: '#17141d'}},
  {id: 'manga', name: 'Manga', about: 'Hitam putih dengan raster.', figure: 'solid', look: 'polar', ink: '#111111', all: n => inked('#111111', 4)(n).flatMap(tinted(gray)), tint: gray, theme: {sky: ['#ffffff', '#f1f1ee'], paper: dots('#9a9a9a')}, words: {...white, accent: '#ffffff', shade: '#111111'}},
  {id: 'neon', name: 'Neon', about: 'Garis lampu menyala di malam gelap.', figure: 'line', look: 'twilight', blank: '#0d0922', ink: '#e8f1ff', shadow: false, bright: '#ff7ad9', all: hollow('#0d0922', vivid, true), theme: {sky: ['#080516', '#1b0f3d']}, words: {...white, accent: '#5ff0ff'}},
  {id: 'kapur', name: 'Papan tulis', about: 'Coretan kapur, cocok untuk penjelasan.', figure: 'line', look: 'jade', blank: '#24483c', ink: '#f4f4ea', boil: true, shadow: false, bright: '#ffe08a', all: hollow('#24483c', chalk), theme: {sky: ['#24483c', '#24483c'], paper: board, empty: true}, words: {color: '#f7f7ee', accent: '#ffe08a', shade: '#1c3a30'}},
  {id: 'siluet', name: 'Siluet wayang', about: 'Bayangan gelap di depan layar keemasan.', figure: 'solid', look: 'ochre', shadow: false, bright: '#ffd589', scenery: tinted(tone), all: n => n.type === 'text' ? [n] : !drawable(n) ? [n] : n.color === 'none' ? n.lineWidth >= 8 ? [{...n, stroke: '#ffb45a', lineWidth: n.lineWidth + 2.6}, {...n, stroke: '#1a0d12'}] : [{...n, stroke: '#ffb45a'}] : [{...n, color: '#1a0d12', stroke: '#ffb45a', lineWidth: 1.6}],
    theme: {sky: ['#b4431f', '#ffcf6e']}, words: {...white, accent: '#ffcf6e', shade: '#1a0d12'}},
  {id: 'tanahliat', name: 'Tanah liat', about: 'Tokoh 3D bulat, gerak ala stop motion.', figure: 'soft', look: 'ochre', step: 12, words: white},
  {id: 'kartun3d', name: 'Kartun 3D', about: 'Tokoh 3D mengilap dengan cahaya lembut, cocok untuk drama buah.', figure: 'soft', look: 'jade', rough: .42, render: 'cinematic', words: white},
  {id: 'rontgen', name: 'Rontgen 3D', about: 'Tubuh bening dengan tulang dan jantung berdetak, untuk konten "apa yang terjadi pada tubuhmu".', figure: 'soft', look: 'polar', bones: true, tint: c => blend(c, '#08243c', .76), bright: '#8fe6ff', theme: {sky: ['#0a3a63', '#2b86b8']}, words: {...white, accent: '#8fe6ff', shade: '#03101f'}},
  {id: 'polos', name: 'Stickman polos', about: 'Garis sederhana di latar putih, untuk cerita bersambung "Hari 1".', figure: 'line', look: 'jade', blank: '#ffffff', ink: '#1b1b20', boil: true, sketch: true, shadow: '#1b1b20',
    theme: {sky: ['#ffffff', '#ffffff'], empty: true}, scenery: hollow('#ffffff', c => blend(c, '#a9adb8', .72)), words: {color: '#1b1b20', accent: '#d8352a', shade: '#ffffff'}},
  {id: 'cctv', name: 'Kamera CCTV', about: 'Rekaman malam hitam putih dengan jam dan bintik.', figure: 'soft', look: 'polar', dark: true, overlay: 'cctv', bright: '#dfeee2', tint: c => { const v = luma(c); return hex([46 + v * 150, 54 + v * 164, 48 + v * 152]); }, light: 1.9, lens: {grain: .5, saturation: 0, vignette: .5}, all: tinted(gray), words: {...white, accent: '#c9f7d2', shade: '#060a07', family: 'mono'}},
  {id: 'kaset', name: 'Kaset 80-an', about: 'Senja neon, lantai kisi, dan garis pita video.', figure: 'solid', look: 'twilight', overlay: 'vhs', grid: true, bright: '#5ff0ff', scenery: tinted(c => blend(c, '#4a1a86', .62)), theme: {sky: ['#2b1055', '#ff5fa2'], sun: '#ffd45e'}, words: {...white, accent: '#5ff0ff', shade: '#14062e'}},
  {id: 'horor', name: 'Horor', about: 'Gelap dan pucat, hanya merah yang menyala.', figure: 'solid', look: 'polar', dark: true, bright: '#e03a3a', all: n => inked('#07080c', 3.4)(n).flatMap(tinted(dread)), tint: dread, theme: {sky: ['#0a0e18', '#4a5466']}, words: {...white, accent: '#ff4a3d', shade: '#05060a', family: 'serif'}},
].map(style => {
  const paint = style.all ?? (n => [n]);
  return {...style, spatial: ['box', 'soft'].includes(style.figure), finish: (nodes, part) => {
    if (part === 'scenery') return style.wrap ? nodes.flatMap(n => n.w >= 1200 ? [n] : cut([n])) : walk(nodes, style.scenery ?? paint);
    if (part === 'art') return style.wrap ? cut(nodes) : walk(nodes, style.sketch ? inked(style.ink, 4) : paint);
    if (style.sketch) return nodes;
    return style.wrap ? cut(nodes) : walk(nodes, paint);
  }};
});
export const styleOf = id => {
  const style = styles.find(s => s.id === id);
  if (!style) throw Error('Pilih gaya yang tersedia.');
  return style;
};

// Formats that short videos repeat: a day counter, a life bar, POV or a series.
export const formats = [{id: 'none', name: 'Biasa'}, {id: 'day', name: 'Hari 1, 2, 3'}, {id: 'survive', name: 'Bertahan hidup'}, {id: 'pov', name: 'POV'}, {id: 'episode', name: 'Bersambung'}];
export function badge({format, step, steps, day}, style) {
  if (format === 'none') return [];
  const plate = (w, h, y = 82) => rect(640 - w / 2, y, w, h, '#d8352a', {corner: 9}), say = (text, y, size) => label(text, 640, y, size, '#ffffff');
  const parts = {
    day: () => [plate(150, 44), say('HARI ' + day, 114, 30)],
    survive: () => {
      const left = k => steps < 2 ? 1 : 1 - .86 * Math.max(0, k) / (steps - 1), now = left(step - 1);
      return [rect(530, 80, 220, 58, '#15161f', {corner: 10}), say('HARI ' + day, 105, 21), rect(546, 115, 188, 13, '#3b3f4d', {corner: 6}), rect(546, 115, 188, 13, now > .6 ? '#4fcf6a' : now > .3 ? '#ffc83d' : '#ff4a3d', {corner: 6, w: ['mix', 188 * left(step - 2), 188 * now, 'late']})];
    },
    pov: () => [plate(96, 42), say('POV', 113, 28)],
    episode: () => step === steps && steps > 1 ? [plate(204, 40), say('BERSAMBUNG…', 110, 23)] : [plate(148, 40), say('BAGIAN 1', 110, 24)],
  };
  return style.finish([group(parts[format](), {opacity: min(1, mul(9, 'u'))})], 'mark');
}
// Camera marks belong to a look, so a recorded style never reads as real footage of an event.
export function recording(style, step) {
  if (!style.overlay) return [];
  const scan = rect(0, 0, 1280, 1.5, '#000000', {repeat: 180, y: mul('i', 4), opacity: style.overlay === 'vhs' ? .2 : .26});
  const clock = (text, x, y, more = {}) => label(text, x, y, 19, '#f2fff4', {family: 'mono', align: 'left', ...more});
  return style.overlay === 'cctv'
    ? [scan, circle(474, 100, 6, '#f2fff4', {opacity: ['mod', ['floor', mul('t', 2)], 2]}), clock('REC', 486, 106), clock('KAM 02', 690, 106), clock('02:' + String(13 + step).padStart(2, '0') + ':{detik}', 466, 132)]
    : [scan, {type: 'rect', x: 0, y: ['mod', mul('t', 190), 760], w: 1280, h: 16, color: '#ffffff', opacity: .08}, shape([[466, 90], [466, 108], [481, 99]], '#ffffff'), clock('PLAY', 490, 106), clock('SP 0:' + String(step).padStart(2, '0') + ':{detik}', 466, 132)];
}

// Flat versions of the topics that the cosmic style shows as solids.
export const flatArt = {
  saturn: () => [oval(0, 8, 168, 40, 'none', {stroke: '#e7cfa6', lineWidth: 16, rz: -.2}), circle(0, 0, 96, '#f0b56c'), rect(-88, -30, 176, 14, '#d99550', {corner: 7}), rect(-92, 14, 184, 14, '#d99550', {corner: 7}), line([[-164, 38], [-90, 74, 90, 34, 164, -28]], '#e7cfa6', 16)],
  earth: c => [circle(0, 0, 122, '#3f8fd0'), shape([[-70, -70], [-10, -96, 20, -50, -20, -26], [-60, -6, -96, -20, -70, -70]], '#5fb865'), shape([[10, 10], [70, -10, 96, 40, 50, 74], [16, 86, -6, 50, 10, 10]], '#5fb865'), shape([[-70, 34], [-40, 30, -30, 66, -52, 78], [-76, 70, -84, 48, -70, 34]], '#5fb865'), circle(0, 0, 15, '#f1eee2', {x: mul(164, cos('t')), y: mul(60, sin('t'))})],
  moon: () => [circle(0, 0, 122, '#e9e5d3'), circle(-42, -38, 26, '#cfc9b2'), circle(48, 16, 34, '#cfc9b2'), circle(-24, 58, 20, '#cfc9b2'), circle(34, -62, 14, '#cfc9b2')],
  sun: () => [group(Array.from({length: 12}, (_, i) => shape([[-16, -118], [0, -160], [16, -118]], '#ffb52e', {rz: i * tau / 12})), {rz: mul('t', .4)}), circle(0, 0, 104, '#ffd23f')],
  blackhole: () => [oval(0, 0, 168, 58, 'none', {stroke: '#ff8a5c', lineWidth: 18, rz: -.25}), oval(0, 0, 132, 44, 'none', {stroke: '#ffd08a', lineWidth: 14, rz: -.25}), circle(0, 0, 76, '#15121f'), line([[-128, 36], [-70, 66, 70, 34, 128, -30]], '#ffd08a', 14)],
  system: () => [...[70, 112, 156].map(r => oval(0, 0, r, r * .5, 'none', {stroke: '#a9b4d8', lineWidth: 4})), circle(0, 0, 34, '#ffc83d'), ...[[70, 11, '#8fd3ff', 1.7], [112, 15, '#ff9a76', 1.1], [156, 18, '#6fc28a', .7]].map(([r, size, c, v], i) => circle(mul(r, cos(add(mul('t', v), i * 2))), mul(r * .5, sin(add(mul('t', v), i * 2))), size, c))],
  helix: () => Array.from({length: 11}, (_, i) => { const y = -140 + i * 28, x = mul(62, sin(add(mul('t', 1.6), i * .62))); return [line([[x, y], [neg(x), y]], '#c9cfe6', 5), circle(x, y, 13, '#ff8a5c'), circle(neg(x), y, 13, '#5aa9e6')]; }).flat(),
  nova: () => [star(0, 0, 128, '#ffc83d', {rz: mul('t', .5)}), star(0, 0, 70, '#fff0b8', {rz: mul('t', -.4)})],
};
