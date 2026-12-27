// Visual styles. Every style draws the same pose, so any character can perform any
// action in any style. All shapes here are original and drawn from graph primitives.
import {lookOf} from './cast.mjs';
import {blend} from './locations.mjs';
import {add, max, min, mul, pose, sin, sub} from './acting.mjs';
export {pose};

const num = Number.isFinite, tau = Math.PI * 2;
const cos = a => num(a) ? Math.cos(a) : ['cos', a], neg = a => num(a) ? -a : ['neg', a], abs = a => ['abs', a];
const between = (a, lo = 0, hi = 1) => num(a) ? Math.min(hi, Math.max(lo, a)) : min(hi, max(lo, a));

const circle = (x, y, radius, color, more = {}) => ({type: 'circle', x, y, radius, color, ...more});
const oval = (x, y, rx, ry, color, more = {}) => ({type: 'circle', x, y, radius: rx, sy: ry / rx, color, ...more});
const rect = (x, y, w, h, color, more = {}) => ({type: 'rect', x, y, w, h, color, ...more});
const shape = (points, color, more = {}) => ({type: 'path', points, color, closed: true, ...more});
const line = (points, stroke, lineWidth, more = {}) => ({type: 'path', points, color: 'none', stroke, lineWidth, ...more});
const group = (children, more = {}) => ({type: 'group', children, ...more});
const label = (text, x, y, size, color, more = {}) => ({type: 'text', text, x, y, size, color, weight: 800, align: 'center', ...more});

const channels = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const hex = list => '#' + list.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
export {blend};
const luma = c => { const [r, g, b] = channels(c); return (r * .3 + g * .59 + b * .11) / 255; };
const dark = '#241c22';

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
// One face for every feeling. Lids, brows, gaze and mouth are numbers, so they can
// change during a shot and mix with each other.
function face(look, p, r, ink, shift = r * .15) {
  const y = -r * .02, gap = r * .37, F = p.face, nodes = [], big = !!look.bigEyes, screen = !!look.robot;
  if (look.muzzle) nodes.push(...(look.snout ? [oval(shift, r * .57, r * .47, r * .43, blend(look.muzzle, look.hair, .42)), oval(shift, r * .53, r * .42, r * .37, look.muzzle), ...[-1, 1].map(k => line([[-r * .5 * k - r * .28, -r * .72], [-r * .5 * k, -r * .84, -r * .5 * k + r * .1, -r * .84, -r * .5 * k + r * .28, -r * .74]], blend(look.skin, look.hair, .35), r * .05))] : [oval(shift, r * .42, r * .52, r * .38, look.muzzle), oval(shift, r * .24, r * .13, r * .09, ink)]));
  if (look.mask) nodes.push(rect(shift - r * .84, -r * .34, r * 1.68, r * .62, look.mask, {corner: r * .28}));
  if (!num(F.blush) || F.blush > .15) if (!screen && !look.skull && !p.plain) for (const k of [-1, 1]) nodes.push(oval(shift + k * r * .6, r * .32, r * .17, r * .1, '#ff6f7d', {opacity: between(mul(.42, F.blush), 0, .5)}));
  const E = r * (big ? .27 : .22), H = r * (big ? .36 : .29);
  for (const k of [-1, 1]) {
    const x = shift + k * gap;
    if (look.skull) {
      nodes.push(oval(x, y + r * .04, r * .25, r * .29, '#1c1a24'), circle(add(x, mul(r * .09, F.x)), add(y + r * .05, mul(r * .09, F.y)), mul(r * .08, F.pupil), F.grit ? '#ff5a3c' : '#ffffff', {opacity: between(F.lid, .1, 1)}));
    } else {
      const white = big ? ink : screen ? '#7df3ff' : '#ffffff', lid = F.lid;
      // The lid comes down from above, so a closing eye settles on its lower edge.
      nodes.push(group([oval(0, 0, E, H, white, p.plain ? {} : {stroke: blend(ink, '#ffffff', big || screen ? 0 : .35), lineWidth: r * .025}),
        ...(screen ? [] : [circle(mul(E * .4, F.x), mul(H * .34, F.y), mul(E * (big ? .3 : .64), F.pupil), big ? '#ffffff' : ink), ...(big ? [] : [circle(add(E * .2, mul(E * .34, F.x)), add(-H * .26, mul(H * .3, F.y)), E * .23, '#ffffff'), circle(add(-E * .16, mul(E * .34, F.x)), add(H * .18, mul(H * .3, F.y)), E * .11, '#ffffff')])])],
      {x, y: add(y, mul(H * .3, sub(1, lid))), sy: between(lid, .02, 1.5)}));
      const top = sub(y + H * .3, mul(H * 1.26, lid)), lean = mul(r * -.075 * k, F.tilt), bend = add(mul(-H * .55, lid), mul(H * -.5 * (F.arc || 0), sub(1, between(lid)))) , lash = screen ? '#7df3ff' : look.mask ? '#ffffff' : ink;
      nodes.push(line([[x - E * 1.08, sub(top, lean)], [x - E * .5, add(top, bend), x + E * .5, add(top, bend), x + E * 1.08, add(top, lean)]].map((q, i) => i ? q : [q[0], add(q[1], mul(H * .2, between(lid)))]), lash, r * .075));
      if (look.skirt && !p.plain) nodes.push(line([[x + k * E * 1.02, top], [x + k * E * 1.42, sub(top, r * .07)]], lash, r * .06));
      const by = sub(y - H * 1.32, mul(r * .15, F.brow)), slope = mul(r * -.14 * k, F.tilt);
      if (!look.mask) nodes.push(line([[x - E * .98, sub(by, slope)], [x - E * .4, sub(by, r * .07), x + E * .4, sub(by, r * .07), x + E * .98, add(by, slope)]].map(q => q.map(v => v)), screen ? '#7df3ff' : p.plain || look.ears || look.fruit ? ink : blend(look.hair, ink, .35), r * (look.ears || look.fruit ? .072 : .095)));
      // Tears well up in the eye and run down the cheek.
      if (F.tear && !screen) nodes.push(oval(x + k * E * .2, add(y + r * .3, ['mod', add(mul('t', r * .4), k > 0 ? 0 : r * .24), r * .5]), r * .062, r * .1, '#8fd8ff', {opacity: .92}));
    }
  }
  if (look.glasses) nodes.push(...[-1, 1].map(k => circle(shift + k * gap, y, r * .35, 'none', {stroke: ink, lineWidth: r * .055})), line([[shift - r * .03, y - r * .04], [shift + r * .03, y - r * .04]], ink, r * .055));
  if (look.beard) nodes.push(shape([[shift - r * .82, r * .22], [shift - r * .7, r * 1.35, shift + r * .75, r * 1.35, shift + r * .72, r * .22], [shift + r * .4, r * .42, shift - r * .4, r * .42, shift - r * .82, r * .22]], look.beard));
  if (look.scar) nodes.push(line([[shift + r * .3, -r * .72], [shift + r * .62, -r * .42]], look.scar, r * .08), line([[shift + r * .36, -r * .46], [shift + r * .52, -r * .68]], look.scar, r * .06));
  if (look.skull) nodes.push(shape([[shift - r * .08, r * .36], [shift, r * .2], [shift + r * .08, r * .36]], '#1c1a24'), group([rect(-r * .3, -r * .1, r * .6, r * .2, '#1c1a24', {corner: r * .05}), ...[-.18, 0, .18].map(k => rect(k * r - r * .07, -r * .1, r * .12, r * .2, '#f3efe2'))], {x: shift, y: r * .62, sy: add(.7, mul(.9, F.open))}));
  if (look.cut === 'mask' || look.skull) return nodes;
  // Two curves share the corners of the mouth. Closed they meet as one line.
  const my = r * (look.muzzle ? .52 : .47), w = r * (look.muzzle ? .24 : .3) * (1 - .42 * (F.round ?? 0)), O = F.round ?? 0, corner = add(sub(my, mul(r * .1, F.smile)), mul(r * .2 * O, F.open)), upper = sub(add(my, mul(r * .13, F.smile)), mul(r * .2 * O, F.open)), lower = add(upper, mul(r * (.46 + .22 * O), F.open)), lip = screen ? '#7df3ff' : ink;
  nodes.push(shape([[shift - w, corner], [shift - w * .5, upper, shift + w * .5, upper, shift + w, corner], [shift + w * .72, lower, shift - w * .72, lower, shift - w, corner]], screen ? '#1f2a3d' : F.grit && !p.plain ? '#fff6ee' : '#5e1a28', {stroke: lip, lineWidth: r * .06}));
  if (!screen && !F.grit && !p.plain && !O) nodes.push(oval(shift, add(upper, mul(r * .27, F.open)), w * .5, r * .085, '#e8707c', {sy: between(mul(.9, F.open), .01, 1)}));
  return nodes;
}

function figure(look, p, kind, {ink = dark, blank, behind = false} = {}) {
  const thin = kind === 'line', m = look.grub ? {...metrics[kind], ...(thin ? {upper: 24, fore: 20} : {upper: 19, fore: 17, arm: 23, spread: 31, thigh: 33, shin: 29, leg: 27, stance: 19, neck: -166})} : metrics[kind], r = m.head;
  const skin = blank ?? look.skin, sleeve = thin ? ink : look.top, trouser = thin ? ink : look.bottom;
  const furry = !!(look.ears || look.fruit || look.skull);
  if (thin) p = {...p, ...Object.fromEntries(['armL', 'armR', 'legL', 'legR'].map(key => [key, opened(p[key])]))};
  // A line figure keeps its colours in the torso, hair and props.
  const worn = thin ? {...look, skin: furry || look.robot || look.antenna || look.scar ? look.skin : skin} : look;
  const legs = [['legL', true, -m.stance], ['legR', false, m.stance]].map(([key, left, x]) => {
    const [a, b] = side(p[key], left, 1), l = limb(x, m.hip, m.thigh, m.shin, a, b, trouser, m.leg);
    const boot = thin ? [] : [rect(-8, -7, 25, 13, furry ? look.bottom : blend(look.bottom, '#000000', .45), {x: sub(l.end[0], 8), y: sub(l.end[1], 6), corner: 6})];
    return [l.node, ...(look.grub ? claws(l.end, b, thin ? ink : look.hair) : boot)];
  });
  const arm = (key, left) => {
    const [a, b] = side(p[key], left, -1), l = limb(left ? -m.spread : m.spread, m.shoulder + (thin ? 8 : 9), m.upper, m.fore, a, b, sleeve, m.arm);
    return {nodes: [l.node, ...(look.grub ? claws(l.end, b, thin ? ink : look.hair) : thin ? [] : [circle(l.end[0], l.end[1], m.arm * .56, look.skin)])], end: l.end};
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
  if (look.grub) {
    // A water bear is a soft barrel of folds with a pair of legs at each one.
    const middle = [-1, 1].flatMap(k => { const swing = mul(.2, sin(add(mul('beat', 3.4), k * 1.4))), l = limb(k * (thin ? 0 : 36), -92, thin ? 20 : 15, thin ? 18 : 14, add(-k * 1.05, swing), add(-k * .7, swing), thin ? ink : look.top, thin ? m.arm : 22); return [l.node, ...claws(l.end, -k * .7, thin ? ink : look.hair)]; });
    if (thin) torso.push(...middle, oval(0, -106, 25, 38, look.top, {stroke: ink, lineWidth: 5}), ...[-122, -104, -88].map(y => line([[-19, y], [0, y + 7], [19, y]], ink, 3)));
    else { torso.length = 0; torso.push(...middle, oval(0, -64, 43, 27, look.bottom), oval(0, -88, 48, 31, look.top), oval(0, -114, 43, 29, blend(look.top, '#ffffff', .08)), ...[-74, -100].map((y, i) => line([[-41 + i * 2, y - 5], [-20, y + 9, 20, y + 9, 41 - i * 2, y - 5]], blend(look.bottom, '#5a2f14', .25), 4))); }
  }
  if (look.skirt) torso.push(shape([[thin ? -7 : -20, m.hip - 12], [thin ? 7 : 20, m.hip - 12], [thin ? 25 : 32, m.hip + 34], [thin ? -25 : -32, m.hip + 34]], thin ? look.top : look.bottom));
  if (look.apron) torso.push(rect(-13, m.shoulder + 18, 28, 48, look.apron, {corner: 5}));
  if (look.tie) torso.push(shape([[2, m.shoulder + 4], [9, m.shoulder + 12], [6, m.shoulder + 34], [1, m.shoulder + 40], [-3, m.shoulder + 34], [-4, m.shoulder + 12]], look.tie));
  if (look.badge) torso.push(circle(3, m.shoulder + 24, 8, look.badge));
  const headPose = {...p, plain: thin}, lag = mul(.05, sin(add(mul('beat', p.travel ? 10 : 3.2), -.9))), late = nodes => nodes.length ? [group(nodes, {rz: lag})] : [];
  const boxy = look.robot;
  const skull = boxy ? [rect(-r, -r * .92, r * 2, r * 1.84, worn.skin, {corner: r * .28, ...(thin ? {stroke: ink, lineWidth: 5} : {})})]
    : look.fruit ? fruitHead(look, r) : [...(look.skull ? [rect(-r * .52, r * .5, r * 1.12, r * .62, look.skin, {corner: r * .18, ...(thin ? {stroke: ink, lineWidth: 5} : {})})] : []), circle(0, 0, r, worn.skin, thin ? {stroke: ink, lineWidth: 5} : {})];
  const extras = [];
  if (look.robot) extras.push(line([[0, -r * .9], [0, -r * 1.45]], look.hair, 5), circle(0, -r * 1.5, 7, look.badge), rect(-r * 1.18, -r * .3, r * .2, r * .6, look.hair, {corner: 3}), rect(r * .98, -r * .3, r * .2, r * .6, look.hair, {corner: 3}));
  if (look.antenna) extras.push(...[-1, 1].flatMap(s => [line([[s * r * .35, -r * .85], [s * r * .6, -r * 1.5]], look.skin, 5), circle(s * r * .6, -r * 1.55, 7, look.antenna)]));
  if (look.headphones) extras.push(line([[-r * 1.05, 0], [-r * 1.15, -r * 1.65, r * 1.15, -r * 1.65, r * 1.05, 0]], look.headphones, 7), rect(-r * 1.28, -r * .28, r * .34, r * .62, look.headphones, {corner: 5}), rect(r * .94, -r * .28, r * .34, r * .62, look.headphones, {corner: 5}));
  const nape = !['none', 'bald', 'mask'].includes(look.cut) && !look.fruit ? [circle(0, 0, r * 1.05, worn.hair, thin ? {stroke: ink, lineWidth: 5} : {})] : [];
  const head = behind ? group([...skull, ...nape, ...late(hairBack(worn, r)), ...late(ears(worn, r)), ...extras, ...headwear(worn, r, ink)], {x: -2, y: m.neck, rz: add(p.nod, p.cock)})
    : group([...late(hairBack(worn, r)), ...late(ears(worn, r)), ...skull, ...(boxy ? [rect(-r * .78, -r * .45, r * 1.6, r * .85, '#1f2a3d', {corner: r * .2})] : []),
    ...face({...worn, ...(boxy ? {bigEyes: true} : {})}, headPose, r, boxy ? '#7df3ff' : ink), ...hairFront(worn, r), ...extras, ...headwear(worn, r, ink)], {x: 2, y: m.neck, rz: add(p.nod, p.cock)});
  if (look.ribs) torso.push(...[0, 1, 2].map(i => line([[thin ? -11 : -15, m.shoulder + 14 + i * 13], [0, m.shoulder + 10 + i * 13], [thin ? 11 : 15, m.shoulder + 14 + i * 13]], look.ribs, 4)), line([[0, m.shoulder + 6], [0, m.hip - 4]], look.ribs, 4));
  const held = p.prop === 'cup' ? [rect(-8, -14, 17, 20, '#ffffff', {x: right.end[0], y: right.end[1], corner: 4, stroke: '#d8553f', lineWidth: 3})] : p.prop === 'book' ? [shape([[-19, -13], [0, -8], [19, -13], [19, 13], [0, 18], [-19, 13]], '#d8553f', {x: 36, y: m.shoulder + 26}), shape([[-15, -13], [0, -9], [15, -13], [15, 9], [0, 14], [-15, 9]], '#fdf8ea', {x: 36, y: m.shoulder + 26}), line([[36, m.shoulder + 17], [36, m.shoulder + 40]], '#b9a98a', 2)] : [];
  const upper = group([...body, ...left.nodes, ...torso, head, ...held, ...right.nodes], {y: m.hip, rz: p.lean, sy: add(1, p.breath), sx: sub(1, mul(.6, p.breath))});
  // The upper body pivots at the hip, so shift its children back by the same amount.
  upper.children = [group(upper.children, {y: -m.hip})];
  if (look.ghost) return ghost(look, p, r, m, ink, thin, left, right, head);
  return [...legs[0], ...legs[1], upper];
}
const claws = ([x, y], angle, color) => [-.55, 0, .55].map(a => line([[x, y], [sub(x, mul(13, sin(add(angle, a)))), add(y, mul(13, cos(add(angle, a))))]], color, 4.5));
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
    default: return null;
  }
}
const star = (x, y, r, color, more = {}) => shape(Array.from({length: 10}, (_, i) => { const k = i % 2 ? r * .45 : r, a = i * tau / 10 - Math.PI / 2; return [Math.cos(a) * k, Math.sin(a) * k]; }), color, {x, y, ...more});

const topple = to => ({keys: [[0, 0], [.18, 0], [.55, to]], ease: 'bounceOut'});

// One performer, placed on the floor. dir 1 faces right.
const centred = new Set(['spark', 'steam']);
export function perform2d(actor, {style, x, floor, scale, dir, phase, alone, bed, play = {}, behind = false, mark: fit = {size: 1, reach: 999}}) {
  const look = lookOf(actor), p = pose(actor.action, {phase, mood: actor.mood, ...play}), k = scale * look.size, unit = 100;
  const m = metrics[style.figure === 'line' ? 'line' : 'solid'];
  let nodes = figure(look, p, style.figure === 'line' ? 'line' : 'solid', {...style, behind});
  if (p.lying) nodes = [group(nodes, {rz: -Math.PI / 2, x: 100, y: bed ? -74 : -16}), ...(bed ? [shape([[-6, -96], [40, -104, 90, -100, 118, -92], [124, -50], [-10, -50]], '#5a8fd0')] : [])];
  else if (p.tumble) nodes = [group(nodes, {rz: topple(1.5), x: topple(-105), y: topple(-14)})];
  else if (p.roll) nodes = [p.hover || p.drift ? group([group(nodes, {y: 110})], {rz: p.roll, y: -110}) : group(nodes, {rz: p.roll})];
  const furniture = p.lying && bed ? [rect(-134, -104, 14, 106, '#8a5a3b', {corner: 6}), rect(-128, -44, 262, 30, '#a8744a', {corner: 6}), rect(-124, -62, 252, 26, '#f4efe6', {corner: 10}), rect(-118, -84, 70, 28, '#ffffff', {corner: 12}), rect(120, -66, 14, 68, '#8a5a3b', {corner: 6}), rect(-120, -16, 12, 18, '#6d4630'), rect(108, -16, 12, 18, '#6d4630')] : [];
  if (p.seat) furniture.push(rect(-34, -36, 62, 36, '#b9794a', {corner: 6}), rect(-38, -44, 70, 13, '#d19660', {corner: 6}));
  const desk = p.desk ? [rect(24, -64, 96, 10, '#d19660', {corner: 4}), rect(34, -56, 9, 56, '#a86c40'), rect(102, -56, 9, 56, '#a86c40'), shape([[52, -66], [88, -66], [98, -98], [62, -98]], '#4a5570'), shape([[60, -70], [85, -70], [92, -93], [66, -93]], '#9ae0ff')] : [];
  const drawn = style.finish([...furniture, group(nodes, {x: mul(p.x, unit), y: mul(-unit, p.up), sy: mul(p.size, add(1, p.squash)), sx: mul(p.size, sub(1, mul(.7, p.squash)))}), ...desk], 'figure');
  const travel = p.travel && alone ? mul(30 * dir, sub(mul(2, 'u'), 1)) : 0;
  const shadow = style.shadow === false || p.hover || p.drift ? [] : [oval(p.lying ? 0 : 2, 2, p.lying ? 96 : 40, 9, style.shadow ?? '#000000', {opacity: .2})];
  const top = p.lying ? -70 : p.tumble ? -150 : m.neck - m.head - 24;
  const told = style.marks || ['sleep', 'note'].includes(p.emote) || p.emote === 'heart' && fit.size > .8;
  const mark = told && !behind && p.emote && emote(p.emote, style.ink ?? dark, style.bright ?? '#5a63d8');
  // Marks sit outside the mirrored body so letters never read backwards.
  const above = mark ? [group(style.finish([mark], 'mark'), {x: centred.has(p.emote) ? k * 50 * fit.size : dir * Math.min(k * (p.lying ? 84 : 58), fit.reach) * (p.lying ? -1 : 1), y: k * (fit.size < 1 ? m.neck - m.head * .8 : top), sx: k * (p.emote === 'impact' ? dir * fit.size : fit.size), sy: k * fit.size, opacity: min(1, mul(9, 'u'))})] : [];
  const boil = style.boil ? {rz: mul(.008, sin(mul(['floor', mul('t', 7)], 12.9)))} : {};
  return [group([...shadow, ...drawn], {x: add(x, travel), y: floor, sx: k * dir, sy: k, ...boil}), ...above.map(n => ({...n, x: add(add(x, travel), n.x), y: floor + n.y}))];
}

export function shoulder2d(actor, style) {
  const look = lookOf(actor), hair = look.cut === 'none' || look.cut === 'bald' ? look.skin : look.hair, w = look.fruit ? produce[look.fruit] : {w: 1, h: 1.04};
  return style.finish([shape([[-190, 330], [-176, 120], [-150, 66, -96, 54, -44, 48], [44, 48], [96, 54, 150, 66, 176, 120], [190, 330]], look.top), rect(-38, -8, 76, 76, look.skin, {corner: 20}), oval(0, -70 - (w.h - 1) * 60, 100 * w.w, 104 * w.h, hair),
    ...(look.hat && look.hat !== 'helmet' ? [oval(0, -132, 112, 52, look.hatColor)] : []), ...(look.ears ? [-1, 1].map(k => oval(k * 62, -160, 26, 46, look.skin)) : [])], 'figure');
}

// Figures in space --------------------------------------------------------------
const box = (x, y, z, w, h, d, color, more = {}) => ({type: 'box', x, y, z, w, h, d, color, ...more});
const blob = (x, y, z, w, h, d, color, more = {}) => ({type: 'sphere', radius: .5, x, y, z, sx: w, sy: h, sz: d, color, roughness: .95, ...more});
export function tools(style) {
  const block = style.figure === 'box', rough = style.rough ?? .95;
  const soft = (w, h, d, k = .24) => style.toy && [w, h, d].every(num) && Math.min(w, h, d) > .012 ? {round: +(Math.min(w, h, d) * k).toFixed(3)} : {}, matt = style.toy ? .46 : .8;
  const mass = block ? (x, y, z, w, h, d, c, more) => box(x, y, z, w, h, d, c, {roughness: matt, ...soft(w, h, d), ...more}) : (x, y, z, w, h, d, c, more) => blob(x, y, z, w, h, d, c, {roughness: rough, ...more});
  // A segment hangs from the origin of its parent.
  const segment = (length, width, color) => block ? [box(0, -length / 2, 0, width, length, width, color, {roughness: matt, ...soft(width, length, width, .3)})]
    : [{type: 'cylinder', y: -length / 2, height: length, radius: width / 2, top: width / 2, color, roughness: rough}, mass(0, 0, 0, width, width, width, color), mass(0, -length, 0, width, width, width, color)];
  return {block, mass, segment};
}
function head3d(look, p, style, r) {
  const {block, mass} = tools(style), nodes = [], ink = look.robot ? '#7df3ff' : dark, w = r * 2, front = r * (block ? 1.01 : look.fruit === 'avocado' ? 1.06 : .93);
  const form = look.fruit && produce[look.fruit], lift = form ? r * (form.h - 1) : 0;
  nodes.push(mass(0, lift, 0, w * (form?.w ?? 1), w * (form?.h ?? (block ? .95 : 1)), w, look.skin, style.toy ? {round: r * .42} : {}));
  if (form) nodes.push(...garnish(look, r, lift + r * form.h, form, mass, block));
  if (look.skull) nodes.push(mass(0, -r * .72, r * .22, w * .62, w * .42, w * .62, look.skin));
  const dot = (x, y, a, b, c, more = {}) => mass(x, y, front, a, b, .04, c, {unlit: true, ...more}), F = p.face;
  const plate = (y, a, b, c) => block ? dot(0, y, a, b, c) : mass(0, y, r * .8, a, b, r * .5, c);
  if (look.robot) nodes.push(plate(r * .06, w * .82, w * .56, '#1f2a3d'));
  if (look.mask) nodes.push(plate(r * .12, w * .94, w * .34, look.mask));
  if (style.toy) return [...nodes, {type: 'panel', y: lift * .3, z: front + (look.robot || look.mask ? .03 : .004), w: w * .98, h: w * .98, pixels: 320, roughness: .5, art: [{type: 'group', x: 160, y: 160, children: face({...look, ...(look.fruit ? {hair: dark} : {})}, p, 150, look.robot ? '#7df3ff' : dark, 0)}]}, ...crown3d(look, p, style, r, {block, mass, w, front})];
  if (look.muzzle) nodes.push(mass(0, -r * .38, front, w * (look.snout ? .44 : .5), w * (look.snout ? .38 : .34), r * (look.snout ? .56 : .4), look.muzzle), ...(look.snout ? [] : [mass(0, -r * .2, front + r * .2, w * .12, w * .08, r * .14, dark)]));
  const big = look.bigEyes ? 1.25 : 1, z = front + .025, E = w * .115 * big, H = w * .15 * big;
  const wrap = (x, y, children) => {
    if (block) return group(children, {x, y, z: front});
    const fx = x / (r * (form?.w ?? 1)), fy = (y - lift) / (r * (form?.h ?? 1)), depth = Math.sqrt(Math.max(.2, 1 - fx * fx - fy * fy)) * (look.fruit === 'avocado' ? 1.05 : 1);
    return group(children, {x, y, z: r * depth - .004, ry: Math.atan2(fx, depth) * .9, rx: -Math.atan2(fy, depth) * .75});
  };
  if (!num(F.blush) || F.blush > .15) if (!look.robot && !look.skull) for (const s of [-1, 1]) nodes.push(wrap(s * r * .62, -r * .26, [mass(0, 0, 0, w * .17, w * .1, .03, blend(look.skin, '#ff5f6f', .5))]));
  for (const s of [-1, 1]) {
    const x = s * r * .38, y = r * .08, lid = F.lid;
    if (look.skull) {
      nodes.push(mass(x, y, front - r * .04, w * .26, w * .3, r * .24, '#17151f', {unlit: true}), mass(add(x, mul(r * .07, F.x)), sub(y, mul(r * .07, F.y)), front + r * .1, mul(w * .07, F.pupil), mul(w * .07, between(lid, .1, 1)), .04, F.grit ? '#ff5a3c' : '#ffffff', {unlit: true}));
      continue;
    }
    const drop = mul(H * -.3, sub(1, lid)), white = look.bigEyes ? dark : look.robot ? '#7df3ff' : '#ffffff', lash = look.robot ? '#7df3ff' : look.mask ? '#ffffff' : dark, out = look.mask || look.robot ? block ? .03 : r * .15 : 0;
    const eye = [mass(0, drop, .012 + out, E * 2, mul(H * 2, between(lid, .03, 1.5)), .05, white, {unlit: true})];
    if (!look.robot) eye.push(mass(mul(E * .38, F.x), sub(drop, mul(H * .3, F.y)), .038 + out, mul(E * (look.bigEyes ? .5 : 1.24), F.pupil), mul(mul(E * (look.bigEyes ? .5 : 1.4), F.pupil), between(lid, .03, 1)), .03, look.bigEyes ? '#ffffff' : dark, {unlit: true}));
    if (!look.robot && !look.bigEyes) eye.push(mass(add(E * .26, mul(E * .32, F.x)), add(sub(drop, mul(H * .3, F.y)), mul(H * .34, lid)), .056 + out, E * .4, mul(E * .4, between(lid, .03, 1)), .02, '#ffffff', {unlit: true}));
    eye.push(mass(0, add(-H * .42, mul(H * 1.42, lid)), .034 + out, E * 2.3, r * .07, .04, lash, {unlit: true, rz: mul(s * .2, F.tilt)}));
    if (F.tear && !look.robot) eye.push(mass(s * E * .3, sub(-H, ['mod', add(mul('t', r * .4), s > 0 ? 0 : r * .24), r * .5]), .03, r * .12, r * .19, .06, '#8fd8ff', {emissive: '#2a6a9a'}));
    if (look.glasses) eye.push({type: 'torus', radius: r * .31, tube: r * .03, z: .07, color: '#2b2b33'});
    nodes.push(wrap(x, y, eye));
    if (!look.mask) nodes.push(wrap(x, y + H * 1.5, [mass(0, mul(r * .14, F.brow), .018 + (look.robot ? r * .06 : 0), E * 2.2, r * (look.ears || look.fruit ? .075 : .1), .06, look.robot ? '#7df3ff' : look.ears || look.fruit ? dark : blend(look.hair, dark, .4), {rz: mul(s * .36, F.tilt)})]));
  }
  if (look.beard) nodes.push(mass(0, -r * .82, front * .72, w * .82, w * .5, r * .75, look.beard));
  if (look.skull) nodes.push(mass(0, -r * .3, front, w * .09, w * .12, r * .14, '#17151f', {unlit: true}), mass(0, -r * .72, front - r * .1, w * .42, mul(w * .2, max(.3, F.open)), r * .16, '#17151f', {unlit: true}));
  if (look.scar) nodes.push(mass(r * .55, r * .72, front - r * .3, w * .2, w * .04, .05, look.scar, {unlit: true, rz: -.8}));
  if (look.cut !== 'mask' && !look.skull) {
    const y = -r * (look.muzzle ? .56 : .46), lip = look.robot ? '#7df3ff' : dark, deep = F.grit ? '#fff6ee' : '#5e1a28', O = F.round ?? 0, wide = 1 - .4 * O, mouth = [];
    // Two halves of a lip line, tilted by the smile, over an opening that grows.
    if (!O || num(F.open) && F.open <= .03) for (const s of [-1, 1]) mouth.push(mass(s * r * .14, mul(r * .03, F.smile), .022, w * .18, look.snout ? mul(w * .038, between(sub(1, mul(7, F.open)), .02, 1)) : w * .038, .04, lip, {unlit: true, rz: mul(s * .5, F.smile)}));
    if (!num(F.open) || F.open > .03) mouth.push(mass(0, mul(-r * .14 * (1 - O * .6), F.open), .01, w * .22 * wide, mul(w * (.24 + O * .1), between(F.open, .02, 1.2)), .045, deep, {unlit: true}), ...(F.grit || look.robot || O ? [] : [mass(0, sub(-r * .02, mul(r * .23, F.open)), .026, w * .12, mul(w * .08, between(F.open, .02, 1.2)), .03, '#e8707c', {unlit: true})]));
    nodes.push(look.robot && !block ? group(mouth, {y: y + r * .12, z: r * 1.04}) : look.muzzle ? group(mouth, {y: look.snout ? y + r * .1 : y, z: front + r * (look.snout ? .35 : .2)}) : look.beard ? group(mouth, {y, z: z + r * .12}) : wrap(0, y, mouth));
  }
  return [...nodes, ...crown3d(look, p, style, r, {block, mass, w, front})];
}
// Hair, ears and hats sit on any kind of head.
function crown3d(look, p, style, r, {block, mass, w, front}) {
  const nodes = [];
  if (look.robot) nodes.push(mass(0, r * 1.25, 0, .04, r * .6, .04, look.hair), mass(0, r * 1.6, 0, .13, .13, .13, look.badge), mass(-r * 1.08, 0, 0, r * .2, r * .5, r * .5, look.hair), mass(r * 1.08, 0, 0, r * .2, r * .5, r * .5, look.hair));
  if (look.antenna) for (const s of [-1, 1]) nodes.push(mass(s * r * .5, r * 1.25, 0, .05, r * .7, .05, look.skin, {rz: -s * .3}), mass(s * r * .64, r * 1.62, 0, .14, .14, .14, look.antenna));
  const h = look.hair, top = block ? r * .98 : r * .62;
  if (style.toy && ['short', 'spiky', 'long', 'tails', 'bun'].includes(look.cut)) {
    const lock = (x, y, z, a, b, d, more = {}) => mass(x * r, y * r, z * r, a * r, b * r, d * r, more.light ? blend(h, '#ffffff', .07) : h, {round: +(Math.min(a, b, d) * r * .42).toFixed(3), ...(more.rz ? {rz: more.rz} : {})});
    nodes.push(lock(0, .86, -.1, 2.2, .72, 2.2), lock(0, .12, -.86, 2.16, 1.8, .6), ...[-1, 1].map(s => lock(s * 1.03, .34, -.28, .26, 1.1, 1.2)),
      ...(look.skirt || look.cut === 'long' ? [lock(-.5, .74, .98, 1.12, .46, .34, {rz: .2, light: true}), lock(.56, .76, .98, .98, .42, .34, {rz: -.24})] : [lock(-.66, .72, .98, .74, .5, .34, {rz: .16}), lock(.02, .8, 1.02, .82, .44, .34, {rz: -.1, light: true}), lock(.68, .74, .98, .7, .5, .34, {rz: -.2})]));
  } else if (['short', 'spiky', 'long', 'tails', 'bun', 'mask'].includes(look.cut)) nodes.push(mass(0, block ? r * .88 : r * .42, -r * .12, w * 1.09, block ? w * .3 : w * .82, w * (block ? 1.18 : 1.02), h), mass(0, r * .1, -r * .62, w * 1.09, w * .95, w * .5, h));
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
  const skull = [mass(0, r * .12, 0, r * 1.55, r * 1.5, r * 1.6, bone), mass(0, add(-r * .62, mul(-r * .16, p.face.open)), r * .16, r * .95, r * .55, r * 1, bone),
    ...[-1, 1].map(s => mass(s * r * .32, r * .08, r * .68, r * .42, r * .46, r * .3, '#0c1420', {unlit: true})), ...[-1, 1].map(s => mass(s * r * .32, r * .08, r * .84, r * .1, mul(r * .1, between(p.face.lid, .1, 1.3)), .03, '#8fe6ff', {unlit: true})),
    mass(0, -r * .22, r * .76, r * .14, r * .2, r * .14, '#0c1420', {unlit: true}), mass(0, -r * .47, r * .66, r * .6, r * .05, r * .1, '#0c1420', {unlit: true})];
  return {trunk: [...spine, ...ribs, heart, mass(0, hip + .02, 0, .34, .15, .2, bone)], skull};
}
export function perform3d(actor, {style, x, scale, dir, phase, alone, bed, play = {}, yaw = 0, z = 0}) {
  const look = lookOf(actor), p = pose(actor.action, {phase, mood: actor.mood, ...play}), {block, mass, segment} = tools(style), clear = style.bones;
  const hip = .74, shoulder = 1.26, r = block ? .33 : .38, wide = block ? .24 : .2;
  const joint = (limbPose, left, x0, y0, lengths, width, colors, end, bendSign) => {
    const [swing, out, bend, wideBend = 0] = limbPose, s = left ? -1 : 1;
    const part = (length, size, color, extra = []) => clear ? [...xray([...segment(length, size, color), ...extra]), {type: 'cylinder', y: -length / 2, height: length * .9, radius: .03, top: .03, color: bone, roughness: .6}, mass(0, 0, 0, .1, .09, .1, bone), mass(0, -length, 0, .1, .09, .1, bone)] : [...segment(length, size, color), ...extra];
    const hinge = style.stiff ? .12 : 1;
    return group([...part(lengths[0], width, colors[0]), group(part(lengths[1], width * (style.stiff ? 1 : .96), colors[1], end), {y: -lengths[0], rx: mul(bendSign * hinge, bend), rz: mul(s * hinge, wideBend)})],
      {x: s * x0, y: y0, rx: neg(swing), rz: mul(s, out)});
  };
  const shoe = blend(look.bottom, '#000000', .45);
  const paw = (y, size) => [-1, 0, 1].map(k => block ? box(k * size * .3, y - .06, .1, .05, .12, .08, look.hair) : {type: 'cone', x: k * size * .3, y: y - .05, z: .08, rx: -.5 + Math.PI, rz: k * .25, radius: .035, height: .17, color: look.hair, roughness: .5});
  const stocking = style.toy && look.skirt ? blend(look.bottom, '#ffffff', .55) : look.bottom;
  const legs = look.ghost ? [] : ['legL', 'legR'].map((key, i) => joint(p[key], !i, look.grub ? .24 : .15, hip, [.36, .34], look.grub ? .3 : wide, [stocking, stocking],
    look.grub ? paw(-.42, .3) : [mass(0, -.36, .07, wide * 1.12, .14, .36, look.ears ? look.bottom : shoe)], 1));
  const arms = ['armL', 'armR'].map((key, i) => joint(p[key], !i, look.grub ? .4 : block ? .39 : .31, shoulder - .06, look.grub ? [.22, .2] : [.29, .26], look.grub ? .27 : wide * .84, [look.top, look.top],
    look.grub ? paw(-.27, .26) : [mass(0, -.32, 0, wide * .9, wide * .8, wide * .9, look.skin)], -1));
  if (look.grub) arms.push(...[0, 1].map(i => joint([mul(.24, sin(add(mul('beat', 3.4), i * 2.2))), .75, .35], !i, .46, .96, [.16, .15], .25, [look.top, look.top], paw(-.22, .25), -1)));
  const trunk = [mass(0, (hip + shoulder) / 2, 0, block ? .56 : .58, shoulder - hip + (block ? .02 : .2), block ? .32 : .44, look.top)];
  if (look.grub) trunk.splice(0, 1, mass(0, .66, 0, .98, .5, .84, look.bottom), mass(0, .93, -.02, 1.08, .58, .94, look.top), mass(0, 1.21, 0, .94, .54, .82, blend(look.top, '#ffffff', .1)));
  if (look.skirt) trunk.push(style.toy ? {type: 'cylinder', y: hip - .06, radius: .44, top: .27, height: .44, color: look.bottom, roughness: .5} : block ? mass(0, hip - .08, 0, .64, .42, .42, look.bottom) : {type: 'cylinder', y: hip - .08, radius: .4, top: .22, height: .44, color: look.bottom, roughness: .95});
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
  const face3d = head3d(look, p, style, r);
  const crown3d = inside ? [...xray(face3d.filter(n => !n.unlit)), ...inside.skull] : face3d;
  const upper = group([group([...trunk, ...arms, ...held, group(crown3d, {y: shoulder + r * .98, rx: p.nod, rz: neg(p.cock)})], {y: -hip})], {y: hip, rx: p.lean, sy: add(1, p.breath)});
  let nodes = [...legs, upper];
  if (p.lying) nodes = [group(nodes, {rz: Math.PI / 2, x: .95, y: bed ? .84 : .24}), ...(bed ? [mass(.52, .86, .02, 1.15, .42, .72, '#5a8fd0')] : [])];
  else if (p.tumble) nodes = [group(nodes, {rz: topple(-1.5), x: topple(-.95), y: topple(.26)})];
  else if (p.roll) nodes = [p.drift ? group([group(nodes, {y: -1})], {rz: p.roll, rx: mul(.5, p.roll), y: 1}) : p.hover ? group([group(nodes, {y: -1})], {rx: p.roll, y: 1}) : group(nodes, {rz: p.roll})];
  const props = p.lying && bed ? [box(0, .32, 0, 2.5, .3, 1.1, '#a8744a'), box(0, .54, 0, 2.4, .2, 1.02, '#f4efe6'), box(-1.24, .62, 0, .1, 1.24, 1.14, '#8a5a3b'), mass(-.88, .7, 0, .6, .22, .7, '#ffffff')] : [];
  if (p.seat) props.push(mass(0, .19, -.05, .62, .38, .5, '#c98a57'));
  if (p.desk) props.push(box(0, .72, .68, 1.05, .07, .55, '#d19660'), box(-.45, .35, .68, .08, .7, .45, '#a86c40'), box(.45, .35, .68, .08, .7, .45, '#a86c40'), box(0, .78, .66, .5, .04, .32, '#4a5570'), box(0, .94, .84, .5, .32, .03, '#4a5570', {rx: .2}));
  const travel = p.travel && alone ? mul(.32 * dir, sub(mul(2, 'u'), 1)) : 0, k = scale * look.size;
  return group([group(nodes, {x: p.x, y: p.up, sy: mul(p.size, add(1, p.squash)), sx: mul(p.size, sub(1, mul(.6, p.squash))), sz: p.size}), ...props], {x: add(x, travel), z, ry: (p.lying ? 0 : p.turn) * dir + yaw, sx: k, sy: k, sz: k});
}
// Marks for 3D figures are drawn on the plane above them.
export function mark2d(actor, {style, x, floor, scale, dir, reach = 999}) {
  const p = pose(actor.action), k = scale * lookOf(actor).size, size = Math.min(k, 1.75);
  if (!p.emote || !(style.marks || ['sleep', 'note'].includes(p.emote))) return [];
  return [group(style.finish([emote(p.emote, dark, style.bright ?? '#5a63d8')], 'mark'), {x: centred.has(p.emote) ? x + size * 50 : x + dir * Math.min(k * (p.lying ? 84 : 66), reach) * (p.lying ? -1 : 1), y: Math.max(64, floor + k * (p.lying ? -90 : k > size ? -205 : -238)), sx: size, sy: size, opacity: min(1, mul(9, 'u'))})];
}

// Finishes --------------------------------------------------------------------
export const walk = (nodes, change) => nodes.flatMap(n => n.children ? [{...n, children: walk(n.children, change)}] : change(n));
export const tinted = map => n => {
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
const dots = color => half => [circle(0, 0, half / 58, color, {repeat: 216, x: ['+', 640 - half, ['*', half / 9, ['mod', 'i', 18]]], y: ['+', 12, ['+', ['*', half / 8, ['floor', ['/', 'i', 18]]], ['*', half / 16, ['mod', 'i', 2]]]], opacity: .35})];
const board = () => [rect(0, 0, 1280, 720, '#24483c'), ...Array.from({length: 9}, (_, i) => oval(200 + i * 113, 90 + (i * 197) % 560, 150, 34, '#ffffff', {opacity: .035, rz: -.25}))];

const white = {color: '#ffffff', shade: '#05040f'};
// Film light: people and places sink toward night blue, so the key and the rim carry them.
const cinema = c => { const v = luma(c), k = v > .8 ? .26 : .10 + .10 * v; return blend(c, v > .8 ? '#8f8a78' : '#14202e', k); };
export const styles = [
  {id: 'imut', realm: true, theme: 'imut', picture: '/press/realm/imut.jpg', name: 'Kota Sakura', about: 'Anime 3D di kota kecil bernuansa Jepang: cahaya berlapis, mata dan rambut berkilau, dan latar seperti lukisan. Emosinya paling kelihatan.', figure: 'solid', look: 'ochre', words: {color: '#fffaf2', accent: '#ffc2d0', shade: '#2a1c28'}},
  {id: 'ara', realm: true, theme: 'kota', picture: '/press/realm/raka.jpg', name: 'Ara · Karakter 3D', about: 'Tujuh karakter berpakaian dengan animasi diam, jalan, dan lari. Pilih pemeran atau sebut namanya dalam naskah.', figure: 'solid', look: 'twilight', words: {color: '#f4f0e6', accent: '#86decf', shade: '#081517'}},
  {id: 'kini', realm: true, theme: 'kota', picture: '/press/realm/kota.jpg', name: 'Kota Kita', about: 'Pemain manusia 3D dengan baju dan rambut masa kini, di jalan kota, kafe, kamar, pantai, atau stasiun yang bisa diacak.', figure: 'solid', look: 'twilight', words: {color: '#f4f0e6', accent: '#f0c46a', shade: '#08080a'}},
  {id: 'malam', realm: true, theme: 'neon', picture: '/press/realm/neon.jpg', name: 'Malam Neon', about: 'Pemain manusia 3D di kota malam yang basah dan bercahaya: papan neon, hujan, dan rambut berwarna.', figure: 'solid', look: 'twilight', words: {color: '#f2f0fa', accent: '#ff6fb0', shade: '#07070d'}},
  {id: 'kabut', realm: true, theme: 'kabut', picture: '/press/realm/style.jpg', name: 'Negeri Kabut', about: 'Pemain manusia 3D di negeri fantasi berkabut: hutan bambu, pasar, gerbang batu, batik, jubah, dan zirah kulit, dengan tulisan ala gim petualangan.', figure: 'solid', look: 'ochre', words: {color: '#efe6d2', accent: '#d9b36c', shade: '#08080a'}},
  {id: 'sinema', matte: true, relief: true, depth: true, name: 'Sinematik 2.5D', about: 'Ilustrasi dokumenter gelap dengan relief, cahaya, dan kedalaman lensa.', figure: 'solid', look: 'jade', scenery: tinted(c => blend(cinema(c), '#122234', .16)), all: tinted(cinema), gloss: .34, words: {color: '#f1ece0', accent: '#e8c78a', shade: '#060b10'}},
  {id: 'kosmik', depth: true, relief: true, gloss: .3, name: 'Kosmik', about: 'Gaya bawaan TARANOXA dengan langit bintang.', figure: 'solid', look: 'twilight', words: white},
  {id: 'kartun', depth: true, relief: true, gloss: .16, name: 'Kartun', about: 'Warna datar yang cerah dan ramah.', figure: 'solid', look: 'jade', words: white},
  {id: 'stickman', marks: true, sketch: true, name: 'Stickman', about: 'Orang garis di kertas buku tulis.', figure: 'line', look: 'jade', blank: '#ffffff', ink: '#26262e', boil: true, shadow: '#26262e',
    theme: {sky: ['#fffdf5', '#fbf6e6'], paper: ruled, empty: true}, scenery: hollow('#fffdf5', c => blend(c, '#5b6070', .55)), words: {color: '#26262e', accent: '#e0452f', shade: '#fffdf5'}},
  {id: 'balok', toy: true, name: 'Balok', about: 'Tokoh dan dunia dari balok 3D.', figure: 'box', look: 'jade', words: white},
  {id: 'kota', toy: true, locked: true, clean: true, stiff: true, big: true, home: 'town', name: 'Di kota ini', about: 'Kota balok dengan satu aturan aneh. Kamera diam, teks besar di tengah.', figure: 'box', look: 'jade', light: 1.16, words: {color: '#ffffff', accent: '#ffe14a', shade: '#0b0b14'}},
  {id: 'piksel', cel: true, marks: true, name: 'Piksel', about: 'Permainan retro dengan kotak piksel.', figure: 'solid', look: 'jade', pixel: 4, step: 10, all: inked('#1d1a2b', 4), words: {...white, family: 'mono'}},
  {id: 'retro', marks: true, name: 'Konsol hijau', about: 'Empat warna hijau seperti konsol genggam lama.', figure: 'solid', look: 'jade', pixel: 5, step: 8, all: n => inked('#0f380f', 4)(n).flatMap(tinted(green)), tint: green, bright: '#0f380f', words: {color: '#eaf5b0', accent: '#ffffff', shade: '#0f380f', family: 'mono'}},
  {id: 'kertas', depth: true, relief: true, gloss: .02, thin: .34, name: 'Guntingan kertas', about: 'Potongan kertas berlapis yang bergerak patah-patah.', figure: 'solid', look: 'ochre', step: 12, wrap: cut, words: white},
  {id: 'komik', cel: true, marks: true, name: 'Komik', about: 'Garis tinta tebal dan titik cetak.', figure: 'solid', look: 'jade', ink: '#17141d', all: inked('#17141d', 4), theme: {sky: ['#ffd23f', '#fff3b8'], paper: dots('#f0862f')}, words: {...white, accent: '#ffd23f', shade: '#17141d'}},
  {id: 'manga', cel: true, marks: true, name: 'Manga', about: 'Hitam putih dengan raster.', figure: 'solid', look: 'polar', ink: '#111111', all: n => inked('#111111', 4)(n).flatMap(tinted(gray)), tint: gray, theme: {sky: ['#ffffff', '#f1f1ee'], paper: dots('#9a9a9a')}, words: {...white, accent: '#ffffff', shade: '#111111'}},
  {id: 'neon', name: 'Neon', about: 'Garis lampu menyala di malam gelap.', figure: 'line', look: 'twilight', blank: '#0d0922', ink: '#e8f1ff', shadow: false, bright: '#ff7ad9', all: hollow('#0d0922', vivid, true), theme: {sky: ['#080516', '#1b0f3d']}, words: {...white, accent: '#5ff0ff'}},
  {id: 'kapur', name: 'Papan tulis', about: 'Coretan kapur, cocok untuk penjelasan.', figure: 'line', look: 'jade', blank: '#24483c', ink: '#f4f4ea', boil: true, shadow: false, bright: '#ffe08a', all: hollow('#24483c', chalk), theme: {sky: ['#24483c', '#24483c'], paper: board, empty: true}, words: {color: '#f7f7ee', accent: '#ffe08a', shade: '#1c3a30'}},
  {id: 'siluet', depth: true, name: 'Siluet wayang', about: 'Bayangan gelap di depan layar keemasan.', figure: 'solid', look: 'ochre', shadow: false, bright: '#ffd589', screen: '#f0913a', scenery: tinted(tone), all: n => n.type === 'text' ? [n] : !drawable(n) ? [n] : n.color === 'none' ? n.lineWidth >= 8 ? [{...n, stroke: '#ffb45a', lineWidth: n.lineWidth + 2.6}, {...n, stroke: '#1a0d12'}] : [{...n, stroke: '#ffb45a'}] : [{...n, color: '#1a0d12', stroke: '#ffb45a', lineWidth: 1.6}],
    theme: {sky: ['#b4431f', '#ffcf6e']}, words: {...white, accent: '#ffcf6e', shade: '#1a0d12'}},
  {id: 'tanahliat', name: 'Tanah liat', about: 'Tokoh 3D bulat, gerak ala stop motion.', figure: 'soft', look: 'ochre', step: 12, words: white},
  {id: 'kartun3d', name: 'Kartun 3D', about: 'Tokoh 3D mengilap dengan cahaya lembut, cocok untuk drama buah.', figure: 'soft', look: 'jade', rough: .42, render: 'cinematic', words: white},
  {id: 'rontgen', name: 'Rontgen 3D', about: 'Tubuh bening dengan tulang dan jantung berdetak, untuk konten "apa yang terjadi pada tubuhmu".', figure: 'soft', look: 'polar', bones: true, tint: c => blend(c, '#08243c', .76), bright: '#8fe6ff', theme: {sky: ['#0a3a63', '#2b86b8']}, words: {...white, accent: '#8fe6ff', shade: '#03101f'}},
  {id: 'polos', marks: true, name: 'Stickman polos', about: 'Garis sederhana di latar putih, untuk cerita bersambung "Hari 1".', figure: 'line', look: 'jade', blank: '#ffffff', ink: '#1b1b20', boil: true, sketch: true, shadow: '#1b1b20',
    theme: {sky: ['#ffffff', '#ffffff'], empty: true}, scenery: hollow('#ffffff', c => blend(c, '#a9adb8', .72)), words: {color: '#1b1b20', accent: '#d8352a', shade: '#ffffff'}},
  {id: 'cctv', name: 'Kamera CCTV', about: 'Rekaman malam hitam putih dengan jam dan bintik.', figure: 'soft', look: 'polar', dark: true, overlay: 'cctv', bright: '#dfeee2', tint: c => { const v = luma(c); return hex([46 + v * 150, 54 + v * 164, 48 + v * 152]); }, light: 1.9, lens: {grain: .5, saturation: 0, vignette: .5}, all: tinted(gray), words: {...white, accent: '#c9f7d2', shade: '#060a07', family: 'mono'}},
  {id: 'kaset', depth: true, name: 'Kaset 80-an', about: 'Senja neon, lantai kisi, dan garis pita video.', figure: 'solid', look: 'twilight', overlay: 'vhs', grid: true, bright: '#5ff0ff', scenery: tinted(c => blend(c, '#4a1a86', .62)), theme: {sky: ['#2b1055', '#ff5fa2'], sun: '#ffd45e'}, words: {...white, accent: '#5ff0ff', shade: '#14062e'}},
  {id: 'horor', depth: true, name: 'Horor', about: 'Gelap dan pucat, hanya merah yang menyala.', figure: 'solid', look: 'polar', dark: true, bright: '#e03a3a', all: n => inked('#07080c', 3.4)(n).flatMap(tinted(dread)), tint: dread, theme: {sky: ['#0a0e18', '#4a5466']}, words: {...white, accent: '#ff4a3d', shade: '#05060a', family: 'serif'}},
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

// Formats that short videos repeat: the rule of a strange town, a day counter, a life bar, POV or a series.
export const formats = [{id: 'none', name: 'Biasa'}, {id: 'town', name: 'Di kota ini'}, {id: 'day', name: 'Hari 1, 2, 3'}, {id: 'survive', name: 'Bertahan hidup'}, {id: 'pov', name: 'POV'}, {id: 'episode', name: 'Bersambung'}];
export function badge({format, step, steps, day}, style) {
  if (format === 'none') return [];
  const plate = (w, h, y = 82) => rect(640 - w / 2, y, w, h, '#d8352a', {corner: 9}), say = (text, y, size) => label(text, 640, y, size, '#ffffff');
  const parts = {
    day: () => [plate(150, 44), say('HARI ' + day, 114, 30)],
    survive: () => {
      const left = k => steps < 2 ? 1 : 1 - .86 * Math.max(0, k) / (steps - 1), now = left(step - 1);
      return [rect(530, 80, 220, 58, '#15161f', {corner: 10}), say('HARI ' + day, 105, 21), rect(546, 115, 188, 13, '#3b3f4d', {corner: 6}), rect(546, 115, 188, 13, now > .6 ? '#4fcf6a' : now > .3 ? '#ffc83d' : '#ff4a3d', {corner: 6, w: ['mix', 188 * left(step - 2), 188 * now, 'late']})];
    },
    // A street sign. The last scene promises more.
    town: () => step === steps && steps > 2 ? [plate(176, 42), say('BAGIAN 2?', 111, 26)] : [rect(549, 78, 182, 46, '#ffffff', {corner: 10}), rect(552, 81, 176, 40, '#2f7a55', {corner: 8}), say('DI KOTA INI', 109, 23)],
    pov: () => [plate(96, 42), say('POV', 113, 28)],
    episode: () => step === steps && steps > 1 ? [plate(204, 40), say('BERSAMBUNG…', 110, 23)] : [plate(148, 40), say('BAGIAN 1', 110, 24)],
  };
  return style.finish(parts[format](), 'mark');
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
// The world of described people a style films in, or null for a drawn one.
export const themeOf = id => { const {theme, realm} = styleOf(id); return realm ? theme ?? null : null; };
