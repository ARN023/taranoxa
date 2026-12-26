// The camera crew. Given a shot, it frames the cast inside a place and returns layers:
// a background that falls out of focus, the performers, and shapes near the lens.
import {lookOf} from './cast.mjs';
import {add, mul, sub} from './acting.mjs';
import {cantOf, frameOf, motion} from './shots.mjs';
import {drifting, rooms, soften} from './sets.mjs';
import {blend, cloud, isRoom, locate, weatherOf} from './locations.mjs';
import {mark2d, perform2d, perform3d, pose, shoulder2d, tinted, tools, walk} from './styles.mjs';

const tau = Math.PI * 2;
const rect = (x, y, w, h, color, more = {}) => ({type: 'rect', x, y, w, h, color, ...more});
const circle = (x, y, radius, color, more = {}) => ({type: 'circle', x, y, radius, color, ...more});
const group = (children, more = {}) => ({type: 'group', children, ...more});
const count = list => list.reduce((n, x) => n + (x.repeat ?? 1) * (1 + (x.children ? count(x.children) : 0)), 0);

const speeds = {run: 330, walk: 120, stagger: 66, fly: 260};
// Where along the street a shot looks, so a second angle shows another corner.
const corners = [0, 460, -520, 980, -900, 240];
const softness = {wide: 0, full: 2, two: 4, low: 3, high: 1, track: 2, ots: 6, medium: 5, dutch: 5, close: 8, eyes: 12, insert: 9, back: 0, pov: 0};
const tightShots = ['medium', 'close', 'eyes', 'dutch', 'ots'];
// The colour script. top and base tint the light, strength says how much of it, and
// drain takes colour away. Feelings are lit before they are spoken.
const script = {
  calm: ['#ffe2b8', '#2f5f7a', .3, 0], happy: ['#ffd27a', '#ff8a5a', .42, 0], sad: ['#9fb6ec', '#22356a', .56, .26], angry: ['#ff8a4a', '#6a1024', .55, 0], scared: ['#6f9a9a', '#0b1626', .66, .32], shocked: ['#fff6e0', '#23304a', .42, .08],
  love: ['#ffc2d0', '#ff8a6a', .5, 0], worried: ['#b8c2d8', '#2a3a5a', .45, .16], determined: ['#ffb46a', '#1f4a6a', .5, 0], tired: ['#c8b8a8', '#3a3448', .45, .24], curious: ['#ffe6b0', '#3a5a9a', .34, 0], proud: ['#ffe08a', '#b0603a', .48, 0],
};
function colour(mood, heat, style, night) {
  // Styles with their own fixed palette keep it.
  if (style.tint || style.theme?.empty || style.id === 'neon') return [];
  const [top, base, strength, drain] = script[mood] ?? script.calm, amount = Math.min(.75, strength * (.75 + heat * .4)) * (night ? .68 : 1);
  const layers = [{space: '2d', mix: 'soft-light', nodes: [rect(0, 0, 1280, 720, top, {opacity: amount, gradient: {line: [0, 0, 0, 720], stops: [[0, top], [1, base]]}})]}];
  if (drain >= .1) layers.push({space: '2d', mix: 'saturation', nodes: [rect(0, 0, 1280, 720, '#808080', {opacity: drain})]});
  return layers;
}
// Where light falls on the cast, and what colour its shadow side takes.
function lighting(L, {time, angle, zoom, mood, shot, style}) {
  if (!style.depth && !style.cel) return {};
  if (style.relief) return {relief: {depth: Math.min(46, Math.max(5, Math.round(zoom * 8.5 * (style.thin ?? 1)))), side: L.room ? angle % 2 ? -1 : 1 : L.s.night ? -1 : 1, key: L.room ? '#ffe9c8' : {pagi: '#ffe6bd', siang: '#fff4dc', sore: '#ffc07a', malam: '#c4d4ff'}[time],
    rim: L.s.night ? '#7fa8ff' : time === 'sore' ? '#ff8a5a' : '#9fd4ee', shadow: L.s.night ? '#2c3a6e' : L.room ? '#5d5470' : time === 'sore' ? '#5a3a5c' : '#4a5a86', gloss: style.gloss ?? .3, cast: .5}};
  const key = L.room ? '#ffe6c0' : {pagi: '#ffe0b0', siang: '#fff2cf', sore: '#ffb46a', malam: '#a9c0ff'}[time], shadow = L.s.night ? '#46548f' : L.room ? '#93809f' : time === 'sore' ? '#80507c' : '#8a92c4';
  const strong = shot === 'back' ? 1 : ['scared', 'angry', 'sad'].includes(mood) ? .95 : .8;
  return {shade: {side: L.room ? angle % 2 ? -1 : 1 : L.s.night ? -1 : 1, size: Math.min(46, Math.max(5, Math.round(zoom * 9.5))), light: key, shadow, strength: strong, ...(style.cel ? {hard: true} : {})}};
}
// Air with a feeling: petals, drifting mist, or warm points of light out of focus.
function atmosphere(L, mood, shot, style, lt) {
  if (!style.depth || style.id === 'siluet') return {back: [], front: []};
  const many = (n, make) => Array.from({length: n}, (_, i) => make(i)), back = [], front = [], wave = (speed, i) => ['sin', add(mul('t', speed), i * 1.7)];
  if (tightShots.includes(shot) || shot === 'insert') back.push(...many(9, i => circle(add(420 + (i * 137) % 440, mul(9, wave(.4, i))), add(60 + (i * 89) % 420, mul(7, wave(.33, i + 2))), 22 + (i * 31) % 34, L.s.night || L.room ? ['#ffd58a', '#ffb06a', '#9fc4ff'][i % 3] : ['#fffbe0', '#e6ffd6', '#ffe9b8'][i % 3], {opacity: L.s.night ? .34 : .2})));
  if (mood === 'love') front.push(...many(11, i => ({type: 'circle', radius: 7 + i % 4, sy: .55, rz: mul(1.3, ['+', 't', i]), color: i % 3 ? '#ff9fb8' : '#ffd0dc', opacity: .85, x: add(430 + (i * 71) % 420, mul(26, wave(.9, i))), y: ['-', ['mod', add(mul('t', 52 + i % 5 * 9), i * 97), 800], 40]})));
  if (['sad', 'scared', 'tired', 'worried'].includes(mood) && !L.room) front.push(...many(4, i => circle(add(380 + i * 170, mul(40, wave(.21, i))), 560 + (i % 2) * 40, 210, L.s.night ? '#8fa4d8' : '#e4ebf5', {glow: true, opacity: mood === 'scared' ? .34 : .24})));
  if (mood === 'scared') front.push(rect(0, 0, 1280, 720, '#05060f', {opacity: ['max', 0, ['*', .16, ['sin', add(mul('t', 9), ['*', 2, ['sin', mul('t', 5.3)]])]]]}));
  return {back, front};
}
const halves = {'9:16': 203, '1:1': 360, '16:9': 640};

// Left and right are kept for the whole story, whoever is speaking.
export function blocking(actors) {
  const order = actors.map(a => a.name).sort((a, b) => a < b ? -1 : 1);
  const across = actors.length === 1 ? [0] : actors.length === 2 ? [-1, 1] : [-1, 0, 1];
  return actors.map(a => across[order.indexOf(a.name)]);
}
const clampFocus = (actor, frame, room) => {
  const p = pose(actor.action, {mood: actor.mood}), size = lookOf(actor).size;
  if (p.lying) return {zoom: Math.min(frame.zoom, frame.zoom > 3 ? 2.3 : 1.5), eye: frame.eye ? room ? -92 : -34 : 0, x: frame.zoom > 3 ? -60 : 0, at: frame.eye ? 320 : frame.at};
  if (p.tumble) return {zoom: Math.min(frame.zoom, 1.42), eye: frame.eye ? -70 : 0, x: 20, at: frame.eye ? 330 : frame.at};
  if (p.hover) return {zoom: Math.min(frame.zoom, 1.5), eye: -160, x: 0, at: 290};
  if (halved(actor.action)) return {zoom: Math.min(frame.zoom, 3.4) * (frame.eye && actor.action === 'ball' ? 1.05 : .8), eye: frame.eye ? actor.action === 'ball' ? -56 : -84 : 0, x: 0, at: frame.eye ? 316 : frame.at};
  // Tall heads and hats need headroom in tight shots.
  const look = lookOf(actor), tall = ['banana', 'eggplant', 'chili'].includes(look.fruit) || ['wizard', 'chef'].includes(look.hat) || look.ears === 'rabbit';
  return {zoom: frame.zoom / (frame.eye ? Math.max(.9, size) * (tall ? 1.22 : 1) : 1), eye: frame.eye * size + (p.seat ? 34 : 0) - (p.drift && frame.eye ? 34 : 0), x: 0, at: frame.at + (tall && frame.eye ? 34 : 0)};
};
const halved = action => ['ball', 'shrink', 'grow'].includes(action);

export function film2d({place, look, time, weather, style, shot, move, angle, actors, picture, ratio, seen, from = 0, seconds, framing, mood = 'calm', heat = .3, fresh = false, silent = false, reserve = 0}) {
  const L = locate(place, {look, time}), base = frameOf(shot), half = halves[ratio], sideways = blocking(actors);
  const lead = actors[0], wide = ratio === '16:9', solo = actors.length === 1, low = framing.format === 'none' ? 0 : 30;
  const reach = shot === 'ots' ? 0 : actors.length > 2 ? 146 : lead?.action === 'sleep' ? 34 : lead?.action === 'hug' ? 33 : lead?.action === 'fall' ? 140 : 92;
  const spots = actors.map((_, i) => sideways[i] * reach * (wide ? 1.5 : 1));
  const f = lead ? clampFocus(lead, base, L.room) : {zoom: base.zoom, eye: 0, x: 0, at: base.eye ? 440 : base.at};
  // Everyone who shares a full shot has to fit in it.
  if (['full', 'low', 'track', 'high', 'two'].includes(shot) && actors.length > 1) f.zoom = Math.min(f.zoom, half / (reach * (wide ? 1.5 : 1) + 62));
  const single = tightShots.includes(shot), lt = sub('t', from), facing = i => sideways[i] > 0 ? -1 : 1;
  const focus = (single && lead && lead.action !== 'hug' ? spots[0] : 0) + f.x;
  const third = wide && solo && shot !== 'insert' ? -150 : shot === 'ots' ? -facing(0) * 46 : shot === 'eyes' ? 0 : solo && single ? -22 : shot === 'track' ? -18 : 0;
  const M = motion(move, shot, seen), zoom = mul(mul(f.zoom, M.zoom), ['+', .975, ['*', .025, 'enter']]);
  const flows = shot === 'track' && speeds[lead?.action] || 0, corner = corners[angle % corners.length] + (angle > 5 ? 300 : 0);
  const at = {x: 640 + third, y: f.at + (base.eye ? low : 0)};
  // depth 0 never moves, 1 is where the cast stands.
  const plane = (children, depth, {offset = corner, flow = true, lift = 0} = {}) => {
    const z = add(1 - depth, mul(depth, zoom)), slide = sub(mul(depth, M.dx), mul(z, focus * depth));
    return group([group([group(children, {x: flow && flows ? sub(-offset, mul(flows, lt)) : -offset, y: lift})], {x: slide, y: sub(mul(depth, M.dy), mul(z, f.eye)), sx: z, sy: z})], {...at, ...(M.roll ? {rz: M.roll} : {})});
  };
  const trim = (list, depth) => {
    const least = 1 - depth + depth * f.zoom * .96, view = (half + Math.abs(third) + 70) / least, from = corner + focus * depth, to = from + flows * seconds;
    return list.filter(p => p.x + p.half > from - view && p.x - p.half < to + view);
  };
  const soft = style.depth ? softness[shot] ?? 0 : 0, horizon = L.low && base.horizon < 100 ? base.horizon : base.horizon;
  const paper = style.theme?.empty, sky = (style.theme?.sky ?? L.sky).map(style.tint ?? (c => c));
  const heaven = [rect(0, 0, 1280, 720, sky[0], {gradient: {line: [0, 0, 0, 500], stops: [[0, sky[0]], [1, sky[1]]]}}), ...(style.theme?.paper?.(half) ?? [])];
  const sun = L.s.night ? circle(552, 118, 36, L.s.sun) : circle(740, 118, 42, L.s.sun), aloft = [];
  if (!L.room && !paper) {
    if (style.grid) heaven.push(circle(640, 330, 150, style.theme.sun), ...[0, 1, 2, 3, 4].map(i => rect(480, 262 + i * 30, 320, 5 + i * 2.6, '#b9428f')));
    else if (!L.starry || L.s.night) {
      if (style.depth && style.id !== 'siluet') heaven.push(circle(sun.x, sun.y, 190, L.s.sun, {glow: true, opacity: .5}));
      (style.id === 'siluet' ? heaven : aloft).push(style.id === 'siluet' ? {...sun, color: '#fff3c4', radius: 58} : sun);
      if (!L.s.night && !L.under) aloft.push(cloud(470, 150, .8, '#ffffff', 1), cloud(860, 92, 1, '#ffffff', 2), cloud(240, 110, 1.1, '#ffffff', 3), cloud(1110, 160, .9, '#ffffff', 1));
    }
    if (L.starry) aloft.push(...Array.from({length: 38}, (_, i) => circle(60 + (i * 197) % 1160, 16 + (i * 83) % 330, 1.7 + i % 3, '#ffffff', {opacity: add(.6, mul(.35, ['sin', add(mul('t', 2), i)]))})));
  }
  if (L.room) heaven.push(...(style.screen ? [] : style.finish([rect(0, 0, 1280, 720, L.room)], 'scenery')));
  const floorOf = (from, more) => rect(-6000, from, 12000, 1600, L.floor, more);
  const haze = !L.room && !paper && !style.theme ? [rect(-6000, -190, 12000, 200, sky[1], {gradient: {line: [0, 0, 0, 200], stops: [[0, sky[1] + '00'], [1, sky[1] + '99']]}})] : [];
  // Shadow figures need a bright screen, so their scenery pales with distance.
  const faded = (nodes, depth) => style.screen ? walk(nodes, tinted(c => blend(c, style.screen, depth))) : nodes;
  const finish = (list, depth = .1) => faded(style.finish(list.map(p => p.node), 'scenery'), depth);
  let far = trim(L.far, .35), mid = trim(L.mid, .62), set = trim([...L.lamps, ...L.set], 1), ground = trim(L.ground, 1);
  // Close shots only need what the blur leaves visible.
  if (single || shot === 'insert') ground = [];
  const build = () => {
    const back = [...heaven, plane(style.finish(aloft, 'scenery'), .08, {offset: 0, flow: false}),
      ...(far.length ? [plane([...finish(far, .74), ...haze, ...(L.room || L.void ? [] : faded(style.finish([floorOf(4)], 'scenery'), .6))], .35, {lift: -horizon})] : []),
      ...(mid.length ? [plane([...finish(mid, .5), ...(L.room || L.void ? [] : faded(style.finish([floorOf(3)], 'scenery'), .4))], .62, {lift: -horizon})] : [])].filter(n => !n.children || n.children[0].children[0].children.length);
    const stage = [...(L.void ? [] : [plane([...style.finish([floorOf(-horizon), ...(L.room ? [rect(-6000, -horizon - 9, 12000, 13, blend(L.room, '#5a3b26', .5))] : [])], 'scenery'), ...(style.grid ? lattice(horizon) : [])], 1, {flow: false, offset: 0})]),
      ...(ground.length ? [plane(finish(ground), 1, {lift: horizon > 200 ? -150 : 0})] : []), ...(set.length ? [plane(finish(set), 1, {lift: -Math.min(26, horizon * .4)})] : [])];
    return style.relief ? {back, stage} : [...back, ...stage];
  };
  const thinned = () => {
  const limit = (style.wrap ? 620 : 970) - reserve - count(weatherOf(weather)) - count(cast) - count(near) - count(front) - count(rays);
  const size_ = s => count(Array.isArray(s) ? s : [...s.back, ...s.stage]);
  let scene = build();
  // Busy places in styles that outline everything are thinned evenly, never cut off.
  for (const thin of [() => { ground = ground.filter((_, i) => i % 2 === 0); }, () => { far = far.filter((_, i) => i % 2 === 0); }, () => { ground = []; }, () => { mid = mid.filter((p, i) => i % 2 === 0 || p.half > 1000); }, () => { set = set.filter((p, i) => i % 2 === 0 || p.half > 1000); }, () => { far = []; }, () => { set = []; }]) {
    if (size_(scene) <= limit) break;
    thin(); scene = build();
  }
  return scene;
  };
  const cool = kind => ['birds', 'meteors'].includes(kind);
  const calm = !paper && !style.pixel, near = [];
  const airKind = L.air, behind = calm && airKind.length && airKind[0].type === 'path';
  const rays = [];
  if (behind && !single && !L.room) rays.push(...style.finish(airKind, 'scenery'));
  const mist = atmosphere(L, mood, shot, style, lt);
  // Day comes through a window in slanted bands.
  if (L.room && calm && !style.theme && !style.pixel) rays.push(...[0, 1].map(i => ({type: 'path', closed: true, points: [[560 + i * 130, -10], [640 + i * 130, -10], [470 + i * 130, 730], [300 + i * 130, 730]], color: L.s.night ? '#9fb8ff' : '#fff0c8', opacity: add(L.s.night ? .07 : .13, mul(.03, ['sin', add(mul('t', .6), i * 2)]))})));
  rays.push(...mist.back);
  if (L.beams && calm && !single) rays.push(...[0, 1, 2].map(i => ({type: 'path', closed: true, points: [[430 + i * 120, -10], [490 + i * 120, -10], [400 + i * 120, 620], [270 + i * 120, 620]], color: '#fff3c0', opacity: add(.1, mul(.05, ['sin', add(mul('t', .7), i * 2)]))})));

  const cast = [];
  if (picture) {
    if (style.depth) cast.push(circle(640, 268, 260, L.s.night ? '#6f86d8' : '#ffffff', {glow: true, opacity: .5}));
    cast.push(group([picture], {x: add(640, M.dx), y: add(268, M.dy), sx: M.zoom, sy: M.zoom}));
  } else {
    // Whoever is further from the lens is drawn first.
    const order = actors.map((_, i) => i).sort((a, b) => b - a), shown = shot === 'ots' ? [0] : shot === 'pov' ? order.filter(i => i) : order;
    const figures = shown.flatMap(i => perform2d(actors[i], {style, x: spots[i], floor: i && lead.action === 'sleep' ? -78 * i : i && !single ? -7 : 0, scale: 1, dir: flows ? 1 : actors.length > 1 ? facing(i) : 1, phase: i * 1.7, bed: !!L.room, alone: solo && ['wide', 'full', 'high', 'back'].includes(shot), behind: shot === 'back', play: {fresh: fresh && !i, prior: actors[i].prior, speaking: !i && !silent}, mark: {size: Math.min(1, 1.75 / f.zoom), reach: (half - 62) / f.zoom}}));
    if (figures.length) cast.push(plane(shot === 'high' ? [group(figures, {sy: .93})] : figures, 1, {offset: 0, flow: false}));
  }
  if (calm && !behind && !(style.theme && !style.depth)) near.push(...airKind);
  near.push(...mist.front);

  const front = [];
  if (shot === 'ots' && actors[1]) front.push(group(shoulder2d(actors[1], style), {x: add(640 - facing(0) * (half * .9), mul(1.5, M.dx)), y: add(500, mul(1.4, M.dy)), sx: -facing(0) * 1.32, sy: 1.32}));
  else if (!paper && (['wide', 'full', 'track', 'low'].includes(shot) || shot === 'medium' && angle % 2)) {
    const spread = half - 203, kept = L.front.filter(p => p.edge || Math.abs(p.x) < half + p.half + (flows ? flows * seconds * 1.4 : 0));
    // Blurred shapes need no paper edge of their own.
    front.push(...(style.wrap ? list => list : list => style.finish(list, 'scenery'))(kept.map(p => group([p.node], {x: add(640 + (p.edge ? Math.sign(p.x) * spread : 0), sub(mul(1.6, M.dx), flows && !p.edge ? mul(flows * 1.4, lt) : 0)), y: 726}))));
  }
  const pixel = style.pixel ? {pixel: style.pixel} : {}, layers = [];
  const sheets = thinned();
  if (style.relief) {
    // The distance softens first. Props are raised from their outlines and cast shadows.
    const {relief} = lighting(L, {time, angle, zoom: f.zoom, mood, shot, style});
    layers.push({space: '2d', ...(soft || shot === 'wide' ? {blur: +Math.min(26, soft * 1.25 + 1.2).toFixed(1)} : {blur: 1.2}), nodes: sheets.back});
    layers.push({space: '2d', ...(soft ? {blur: soft} : {}), relief: {...relief, depth: +Math.max(4, relief.depth * .62).toFixed(1), gloss: +((style.gloss ?? .3) * .4).toFixed(2), cast: .38}, nodes: [...sheets.stage, ...rays]});
  } else layers.push({space: '2d', ...pixel, ...(soft ? {blur: soft} : {}), nodes: [...sheets, ...rays]});
  if (cast.length || near.length) layers.push({space: '2d', ...pixel, ...(picture && !style.relief ? {} : lighting(L, {time, angle, zoom: picture ? 2 : f.zoom, mood, shot, style})), nodes: [...cast, ...(style.depth ? [] : near)]});
  if (front.length) layers.push({space: '2d', ...pixel, ...(style.depth ? {blur: shot === 'ots' ? 5 : 7} : {}), nodes: front});
  layers.push(...colour(mood, heat, style, L.s.night), {space: '2d', nodes: [...(style.depth ? near : []), ...weatherOf(weather), ...grade(L, heat, style)]});
  return {layers: layers.filter(l => l.nodes.length)};
}

// A floor grid that rolls toward the viewer.
const lattice = horizon => [...Array.from({length: 27}, (_, i) => ({type: 'path', points: [[(i - 13) * 60, -horizon], [(i - 13) * 330, 460]], color: 'none', stroke: '#ff5fd2', lineWidth: 2.4, opacity: .75})),
  {type: 'rect', repeat: 9, x: -4000, y: add(-horizon, mul(horizon + 460, ['pow', ['/', add('i', ['mod', mul('t', .8), 1]), 9], 2.1])), w: 8000, h: 2.6, color: '#ff5fd2', opacity: .75}];

// Light of the hour and darker edges, which close in as the story heats up.
function grade(L, heat, style) {
  if (style.theme?.empty) return [];
  const list = [], fade = (line, box, strength) => rect(...box, '#05040f', {gradient: {line, stops: [[0, '#05040f' + strength], [1, '#05040f00']]}}), hot = Math.round(48 + heat * 70).toString(16).padStart(2, '0');
  if (L.s.wash && !L.room && !style.theme) list.push(rect(0, 0, 1280, 720, L.s.wash[0], {opacity: L.s.wash[1]}));
  if (!style.pixel) list.push(fade([0, 0, 0, 190], [0, 0, 1280, 190], hot), fade([0, 300, 0, 0], [0, 420, 1280, 300], '8c'));
  return list;
}

// Solid worlds ------------------------------------------------------------------
const box = (x, y, z, w, h, d, color, more = {}) => ({type: 'box', x, y, z, w, h, d, color, ...more});
function world(place, L, {mass, block}) {
  const s = L.s, list = [], put = (x, z, r, ...nodes) => list.push({x, z, r, node: group(nodes, {x, z})}), k3 = (node, k) => group([node], {sx: k, sy: k, sz: k});
  const roll = i => { const v = Math.sin(i * 91.7) * 43758.5453; return v - Math.floor(v); };
  const ring = (n, near, far, make, r = 1) => { for (let i = 0; i < n; i++) { const a = i * tau / n + roll(i) * .3, d = near + roll(i + 40) * (far - near); put(Math.sin(a) * d, Math.cos(a) * d - 1, r, make(i)); } };
  const cone = (y, radius, height, color, more = {}) => block ? group([0, 1, 2].map(i => box(0, y - height / 2 + height / 6 + i * height / 3, 0, radius * (2 - i * .6), height / 3 + .02, radius * (2 - i * .6), color)), more) : {type: 'cone', y, radius, height, color, roughness: .9, ...more};
  const tree = (i, c = s.leaf) => k3(group([mass(0, .8, 0, .36, 1.7, .36, '#7a5238'), mass(0, 2.5, 0, 2.2, 1.9, 2.2, c), mass(.5, 3.2, .1, 1.3, 1.1, 1.3, blend(c, '#ffffff', .12)), mass(-.7, 2.2, .3, 1.2, 1, 1.2, blend(c, '#0b1020', .12))]), .85 + roll(i) * .5);
  const fir = (i, c = s.leaf) => k3(group([mass(0, .3, 0, .3, .7, .3, '#6d4a32'), ...[0, 1, 2].map(j => cone(1.15 + j * .85, 1.05 - j * .26, 1.35, blend(c, '#ffffff', j * .08)))]), .9 + roll(i) * .6);
  const palm = i => k3(group([mass(0, 1.6, 0, .28, 3.4, .28, '#a8764a', {rz: .1}), ...[0, 1, 2, 3, 4, 5].map(j => group([mass(.85, -.12, 0, 1.8, .12, .46, s.leaf, {rz: -.35})], {y: 3.25, x: -.16, ry: j * tau / 6}))]), .9 + roll(i) * .3);
  const lampPost = group([box(0, 1.6, 0, .1, 3.2, .1, '#3b4256'), box(.25, 3.2, 0, .6, .08, .1, '#3b4256'), mass(.5, 3.1, 0, .32, .2, .32, s.night ? '#ffe7a0' : '#d8dee8', s.night ? {emissive: '#ffcf6a'} : {})]);
  const house = i => { const wall = ['#f3dfbd', '#e8c7a4', '#dfe3d0'][i % 3], roof = ['#b5523b', '#8c5a3f', '#5d6b8c'][i % 3], lit = s.night ? {emissive: '#ffb84a'} : {}; return group([box(0, 1.5, 0, 3.6, 3, 3, wall), ...(block ? [0, 1, 2].map(j => box(0, 3.2 + j * .4, 0, 4.2 - j * 1.1, .42, 3.5 - j * .7, roof)) : [cone(3.8, 3, 1.7, roof, {ry: tau / 8})]), box(0, 1, 1.52, .8, 2, .08, '#7a4b32'), ...[-1.15, 1.15].map(x => box(x, 1.7, 1.52, .75, .8, .08, s.night ? '#ffd97a' : '#a9dcf5', lit)), box(1, 4.2, -.4, .4, 1.1, .4, blend(roof, '#0b1020', .2))]); };
  const block3 = i => { const h = 5 + roll(i) * 7, c = blend(['#c98f72', '#b9a584', '#8fa3b8', '#a88fa8'][i % 4], '#26325c', s.night ? .55 : .12); return group([box(0, h / 2, 0, 3.1, h, 2.6, c), box(0, .75, 1.32, 2.4, 1.5, .1, s.night ? '#ffe08a' : '#bfe4f2', s.night ? {emissive: '#d99a30'} : {}), box(0, 1.8, 1.6, 2.8, .12, .8, ['#d8453a', '#2f8f86', '#e0a030', '#4a6fc0'][i % 4], {rx: .22}), ...[-.85, 0, .85].map(x => ({type: 'box', repeat: Math.floor((h - 2.8) / 1), x, y: add(2.8, mul('i', 1)), z: 1.31, w: .5, h: .56, d: .06, color: s.night ? '#ffdf8a' : '#dff0f8', ...(s.night ? {emissive: '#a87420'} : {})}))]); };
  const rock = (i, c, k = 1) => k3(mass(0, .28, 0, 1.3, .9, 1, c, {ry: i, rz: .15}), k);
  const fire = group([box(0, .5, 0, .6, 1, .6, '#4a4038'), {type: 'cone', y: 1.25, radius: add(.24, mul(.04, ['sin', mul('t', 13)])), height: .7, color: '#ff8a2a', unlit: true}, {type: 'cone', y: 1.18, radius: .13, height: .42, color: '#ffe27a', unlit: true}]);
  const grass = (n, c) => { for (let i = 0; i < n; i++) { const a = i * 2.4, d = 1.2 + roll(i) * 6; put(Math.sin(a) * d, Math.cos(a) * d - .5, .1, cone(.14, .1, .3, blend(c, '#0b1020', .14)), ...(i % 4 ? [] : [mass(.22, .22, 0, .14, .14, .14, ['#ff8fb1', '#ffd84a', '#ffffff'][i % 3])])); } };
  const build = {
    plain: () => grass(16, L.floor),
    park: () => { ring(11, 5.5, 8, tree, 1.3); ring(12, 13, 18, i => tree(i + 20, blend(s.far, s.leaf, .5)), 1.3); put(-1.9, -1.5, .9, box(0, .5, 0, 1.7, .1, .5, '#b9794a'), box(0, .85, -.24, 1.7, .4, .08, '#c98a57'), box(-.7, .25, 0, .1, .5, .4, '#4a4f5c'), box(.7, .25, 0, .1, .5, .4, '#4a4f5c')); put(2, -1.8, .4, lampPost); put(-3.8, 2.4, .4, lampPost); grass(20, s.ground); },
    village: () => { ring(6, 8, 10, house, 2.6); ring(8, 6, 13, i => i % 2 ? palm(i) : tree(i), 1.2); for (let i = -5; i < 6; i++) if (Math.abs(i) > 1) put(i * 1.1, -2.7, .4, box(0, .4, 0, .1, .8, .1, '#a8744a'), box(0, .6, 0, 1.1, .1, .05, '#b98458'), box(0, .32, 0, 1.1, .1, .05, '#b98458')); grass(16, s.ground); },
    town: () => {
      const wall = ['#ff9f8a', '#ffd97a', '#9fd8c4', '#a9c4f2', '#f6b7d2', '#f3ead7'], roof = ['#a8443a', '#7d5a3c', '#3f6f78', '#4a5590', '#8a4a6a', '#6b6f7d'], lit = s.night ? {emissive: '#ffb84a'} : {};
      const home = i => group([box(0, 1.55, 0, 3.7, 3.1, 3, wall[i % 6]), ...[0, 1, 2, 3].map(j => box(0, 3.25 + j * .36, 0, 4.3 - j * 1, .38, 3.5 - j * .16, roof[(i * 5 + 1) % 6])), box(0, 1.05, 1.53, .92, 2.1, .1, '#ffffff'), box(0, 1, 1.56, .76, 1.96, .1, roof[(i + 2) % 6]), box(.24, 1, 1.63, .08, .08, .06, '#ffd84a'), box(0, .1, 1.9, 1.3, .2, .8, '#c9c7bd'),
        ...[-1.22, 1.22].flatMap(x => [box(x, 1.75, 1.52, .98, 1.02, .08, '#ffffff'), box(x, 1.75, 1.56, .82, .86, .08, s.night ? '#ffd97a' : '#8fd0f0', lit), box(x, 1.75, 1.61, .06, .86, .03, '#ffffff'), box(x, 1.75, 1.61, .82, .06, .03, '#ffffff')]), box(1.2, 4.5, -.3, .5, 1, .5, '#b5674f')]);
      for (let i = -4; i < 5; i++) { put(i * 4.9 + .9, -6.6, 2.4, home(i + 8)); put(i * 4.9 - 1.2, 11, 2.4, group([home(i + 11)], {ry: Math.PI})); put(i * 4.9 - 1.55, -5.2, .8, group([box(0, .75, 0, .32, 1.5, .32, '#7a5238'), box(0, 2.1, 0, 1.5, 1.3, 1.5, s.leaf), box(0, 2.95, 0, .95, .7, .95, blend(s.leaf, '#ffffff', .12))])); }
      put(0, -3.1, .1, box(0, .07, 0, 60, .14, 2.5, '#d3d2ca'), box(0, .06, 1.3, 60, .16, .16, '#efeee6')); put(0, 3.4, .1, box(0, .015, 0, 60, .03, 8.6, '#6b7080')); put(0, 8.1, .1, box(0, .07, 0, 60, .14, 1.2, '#d3d2ca'));
      for (let i = -7; i < 8; i++) put(i * 2.4, 3.6, .1, box(0, .04, 0, 1.2, .03, .16, '#ffe07a'));
      for (const x of [-7.6, -2.75, 6.6, 12]) put(x, -2.3, .4, lampPost);
      for (let i = -14; i < 15; i++) if (i % 5) put(i * .98 + .4, -4.45, .3, box(0, .42, 0, .14, .84, .1, '#ffffff'), box(0, .55, 0, .98, .1, .06, '#ffffff'));
      put(2.5, -2.45, .4, box(0, .5, 0, .1, 1, .1, '#5a4a40'), box(0, 1.12, .05, .42, .36, .62, '#d8453a'), box(.25, 1.3, .1, .06, .22, .1, '#ffd84a'));
      put(-5.1, -2.5, .5, box(-.6, .9, 0, .12, 1.8, .12, '#6a4a38'), box(.6, .9, 0, .12, 1.8, .12, '#6a4a38'), box(0, 1.55, .03, 1.7, .8, .1, '#2f7a55'), box(0, 1.55, .09, 1.54, .64, .02, '#3b9468'), box(0, 1.66, .11, 1.1, .1, .02, '#ffffff'), box(0, 1.45, .11, .8, .08, .02, '#ffffff'));
      put(8.6, .9, 1.3, box(0, .55, 0, 2.7, .6, 1.2, '#f0b030'), box(-.1, 1.05, 0, 1.5, .5, 1.08, '#bfe4f2'), box(-.1, 1.33, 0, 1.4, .1, 1.06, '#f0b030'), ...[-.85, .85].flatMap(x => [-.6, .6].map(z => box(x, .3, z, .52, .52, .16, '#23242e'))));
    },
    forest: () => { ring(16, 3.6, 7, i => i % 3 ? fir(i) : tree(i), 1.1); ring(14, 9, 14, i => fir(i + 9, blend(s.far, s.leaf, .5)), 1.1); put(-1.7, -1.1, .7, mass(0, .24, 0, 1.6, .46, .46, '#7a5238')); put(1.6, -1.2, .3, mass(0, .2, 0, .14, .4, .14, '#f6ead2'), mass(0, .45, 0, .5, .3, .5, '#d8453a')); grass(18, s.leaf); },
    mountain: () => { ring(8, 17, 21, i => group([cone(4.5, 5.6, 9, blend(s.far, '#3a4660', (i % 2) * .2)), cone(8, 1.35, 2.2, '#ffffff')]), 5); ring(12, 5, 9, fir, 1.1); ring(6, 2.4, 4, i => rock(i, '#8d93a3', 1 + roll(i) * .7), .7); grass(12, s.ground); },
    city: () => { for (let i = -5; i < 6; i++) { put(i * 3.3, -6.4 - roll(i + 9), 1.9, block3(i + 6)); put(i * 3.3, 8.5, 1.9, group([block3(i + 13)], {ry: Math.PI})); } for (const [i, x] of [-11, 11].entries()) put(x, -1, 1.9, group([block3(i + 30)], {ry: i ? -tau / 4 : tau / 4})); put(0, -3.6, .2, box(0, .06, 0, 40, .14, 2.6, '#b9bccb')); for (const x of [-2.6, 3, 8, -8]) put(x, -2.6, .4, lampPost); for (let i = -6; i < 7; i++) put(i * 1.9, 1.7, .1, box(0, .02, 0, .9, .03, .14, '#f3f1e6')); put(-4.4, -2.1, 1, box(0, .5, 0, 2, .5, .9, '#e0503f'), box(0, .9, 0, 1.1, .45, .8, '#cfeaf5'), ...[-.6, .6].map(x => mass(x, .24, .42, .42, .42, .2, '#23242e'))); put(1.9, -2.4, .3, mass(0, .4, 0, .4, .8, .4, '#3f7a5f')); },
    beach: () => { put(0, -15, .1, box(0, .02, 0, 80, .06, 20, s.sea, {roughness: .15})); ring(7, 4.6, 7.5, palm, .7); put(-2, -1.6, .8, box(0, 1.1, 0, .07, 2.2, .07, '#f4f1e6'), cone(2.2, 1.3, .55, '#ff6f61'), box(.2, .04, .3, 1, .05, 1.8, '#4fb3c8')); put(2, -1.4, .5, mass(0, .2, 0, .8, .45, .6, '#d9b06a'), cone(.55, .2, .4, '#d9b06a')); put(4, -11, 1.4, box(0, .3, 0, 2.4, .5, .9, '#8a4b3a'), cone(1.7, .9, 2.4, '#ffffff')); },
    castle: () => { const stone = blend('#b7aecb', '#2a2648', s.night ? .5 : 0); for (const [x, z, ry] of [[0, -7, 0], [-9, 0, tau / 4], [9, 0, -tau / 4], [0, 9, Math.PI]]) put(x, z, .2, group([box(0, 2.2, 0, 18, 4.4, .8, stone), {type: 'box', repeat: 15, x: add(-8.4, mul('i', 1.2)), y: 4.7, w: .6, h: .6, d: .8, color: stone}, box(0, 1.4, .44, 1.9, 2.8, .1, '#5a3c2c'), ...[-3.4, 3.4].flatMap(q => [box(q, 2.6, .45, .9, 2, .05, q < 0 ? '#b03a56' : '#3f5fae'), box(q, 2.7, .5, .3, .3, .04, '#ffd75e')])], {ry})); for (const [x, z] of [[-9, -7], [9, -7], [-9, 9], [9, 9]]) put(x, z, 1.4, block ? box(0, 3.4, 0, 2.6, 6.8, 2.6, stone) : {type: 'cylinder', y: 3.4, radius: 1.4, top: 1.4, height: 6.8, color: stone, roughness: .95}, cone(7.7, 1.9, 2.2, '#c4506a')); for (const x of [-2.2, 2.2]) put(x, -2.2, .5, fire); put(0, -1, .1, box(0, .02, 0, 2.2, .03, 14, '#a3283d')); },
    orbit: () => { put(0, -30, 1, {type: 'sphere', radius: 19, y: -19.5, color: '#ffffff', material: 'globe', rx: .5, ry: mul('t', .02)}, {type: 'sphere', radius: 19.5, y: -19.5, color: '#7fc4ff', opacity: .13, roughness: 1, unlit: true}, {type: 'sphere', radius: 20.1, y: -19.5, color: '#7fc4ff', opacity: .07, roughness: 1, unlit: true});
      put(-3.6, -5.4, 1.4, group([{type: 'cylinder', y: 0, height: 1.5, radius: .62, color: '#dfe4ec', roughness: .35}, {type: 'cone', y: 1.05, radius: .62, height: .7, color: '#b9c2d0', roughness: .35}, {type: 'cylinder', y: -.85, height: .24, radius: .5, top: .62, color: '#8a93a5'}, ...[-1, 1].flatMap(q => [box(q * 1.05, 0, 0, .9, .06, .08, '#aab4c4'), box(q * 2.2, 0, 0, 1.6, .95, .05, '#2f5fb0', {emissive: '#0d2350'}), ...[-.5, 0, .5].map(v => box(q * 2.2 + v, 0, .035, .03, .95, .03, '#9fc4ff'))]), mass(0, .3, .6, .4, .4, .14, '#7fd0ff')], {y: add(3.4, mul(.12, ['sin', mul('t', .6)])), rz: .28, ry: .5})); },
    water: () => { for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 2 + roll(i) * 6, q = .05 + roll(i + 9) * .16; put(Math.sin(a) * d, Math.cos(a) * d - 2, .1, mass(0, add(roll(i + 4) * 5 - .5, mul(.12, ['sin', add(mul('t', .8), i)])), 0, q * 2, q * 2, q * 2, '#9fe8e0', {opacity: .5, roughness: .05})); } },
    lab: () => { put(0, -3.2, 1.6, box(0, .5, 0, 5.4, 1, .9, '#e8eef4'), box(0, 1.03, 0, 5.5, .07, 1, '#9fb4c6'), ...[-1.9, -1.45, -1].map((x, i) => group([{type: 'cone', y: .2, radius: .17, height: .4, color: ['#5fd0c0', '#ffb05a', '#9a8aff'][i], roughness: .1, opacity: .85}, {type: 'cylinder', y: .44, height: .16, radius: .05, color: '#dff2fb'}], {x, y: 1.06})), group([box(0, .05, 0, .5, .1, .42, '#3b4256'), box(-.14, .4, 0, .1, .7, .12, '#4a5570'), {type: 'cylinder', x: .06, y: .66, height: .5, radius: .075, color: '#dfe4ec', rz: -.35}, box(.08, .26, 0, .3, .05, .3, '#6a7690')], {x: 1.1, y: 1.06}), box(2.05, 1.5, -.1, .95, .7, .07, '#26304a'), box(2.05, 1.5, -.055, .85, .6, .03, '#5fe0d0', {emissive: '#1c7a72'}));
      put(-3.4, .4, .7, box(0, 1.3, 0, .6, 2.6, 2, '#dfe7ee'), ...[0, 1, 2].flatMap(j => [0, 1, 2].map(q => mass(.2, .55 + j * .75, -.6 + q * .55, .3, .4, .3, ['#5fd0c0', '#ffb05a', '#9a8aff', '#ff8fa8'][(j + q) % 4], {opacity: .9})))); put(3.4, 1, .6, {type: 'cylinder', y: .9, radius: .5, height: 1.8, color: '#9fe8dc', opacity: .4, roughness: .08}, {type: 'cylinder', y: .1, radius: .56, height: .2, color: '#4a5570'}, {type: 'cylinder', y: 1.9, radius: .56, height: .2, color: '#4a5570'}, ...[0, 1, 2, 3].map(i => mass(0, add(.3, ['mod', add(mul('t', .35), i * .37), 1.4]), 0, .09, .09, .09, '#ffffff', {x: Math.sin(i * 2) * .2}))); },
    moss: () => { const frond = i => { const h = 2.4 + roll(i) * 3.4, c = blend(['#4f9a4a', '#6fb04c', '#3f8a55'][i % 3], s.ground, .12), sway_ = mul(.03, ['sin', add(mul('t', .8), i)]); return group([{type: 'cylinder', y: h / 2, height: h, radius: .09, top: .05, color: blend(c, '#5a3b26', .3), roughness: .8}, ...Array.from({length: 9}, (_, j) => group([mass(.3, .1, 0, .72, .16, .26, blend(c, '#ffffff', j * .025), {rz: .55})], {y: h * (.12 + j * .1), ry: j * 2.4})), mass(0, h + .05, 0, .3, .5, .3, blend(c, '#ffffff', .25))], {rz: sway_}); };
      ring(15, 2.9, 5.6, frond, .7); ring(12, 7, 12, i => k3(frond(i + 30), 1.7), 1.1);
      for (let i = 0; i < 9; i++) { const a = i * 2.4 + .8, d = 1.7 + roll(i + 7) * 3, q = .16 + roll(i) * .3; put(Math.sin(a) * d, Math.cos(a) * d - .6, .2, mass(0, q * .9, 0, q * 2, q * 1.9, q * 2, '#9fe4f5', {opacity: .62, roughness: .04}), mass(-q * .35, q * 1.35, q * .5, q * .4, q * .3, q * .2, '#ffffff', {unlit: true, opacity: .8})); }
      for (let i = 0; i < 16; i++) { const a = i * 2.4 + 2, d = 1.1 + roll(i + 60) * 5; put(Math.sin(a) * d, Math.cos(a) * d - .4, .1, mass(0, .05, 0, .7, .26, .6, ['#5a9a4a', '#74a850', '#4a8a50'][i % 3])); } },
    space: () => { ring(14, 3, 9, i => rock(i, '#8d87a3', .8 + roll(i) * 1.4), 1); put(-7, -15, 1, mass(0, 7, 0, 3, 3, 3, '#f2b872'), {type: 'torus', y: 7, radius: 2.5, tube: .16, rx: 1.3, color: '#ffe2b0'}); put(7, -17, 1, mass(0, 8.5, 0, 1.7, 1.7, 1.7, '#7fd0e8')); put(2.6, -3, 1.2, mass(0, 1.5, 0, 1.5, 1.1, 1.3, '#dfe4ec'), ...[-1, 1].flatMap(x => [-1, 1].map(z => box(x * .6, .5, z * .5, .1, 1.1, .1, '#aab4c4', {rz: x * .3}))), mass(0, 1.6, .62, .5, .5, .12, '#7fd0ff')); put(-2.1, -1.6, .3, box(0, .9, 0, .06, 1.8, .06, '#dfe4ec'), box(.5, 1.5, 0, .9, .55, .04, '#ff6f61')); },
    shop: () => { const stand = i => { const a = ['#e8503f', '#3f9d8a', '#e0a030', '#5a6fc0'][i % 4]; return group([box(0, .5, 0, 2.6, 1, 1, '#b98458'), ...[-1.2, 1.2].map(x => box(x, 1.4, -.3, .1, 2.8, .1, '#8a5a3b')), ...[0, 1, 2, 3, 4, 5].map(k => box(-1.25 + k * .5, 2.75, .15, .5, .1, 1.7, k % 2 ? '#fff6e6' : a, {rx: .22})), ...[0, 1, 2, 3, 4, 5].map(k => mass(-1 + k * .4, 1.12, .15 + (k % 2) * .2, .34, .34, .34, ['#e8432f', '#ffb02e', '#7cc46b', '#ffd84a'][(i + k) % 4]))]); }; for (let i = -3; i < 4; i++) { put(i * 3, -3.4, 1.5, stand(i + 3)); put(i * 3, 5.8, 1.5, group([stand(i + 7)], {ry: Math.PI})); } for (let i = -4; i < 5; i++) put(i * 3.6, -9, 1.8, block3(i + 5)); for (const x of [-1.7, 1.8]) put(x, -1.7, .5, box(0, .3, 0, .9, .6, .6, '#a8744a'), ...[0, 1, 2].map(k => mass(-.25 + k * .25, .68, 0, .28, .28, .28, '#ff9a2e'))); },
    villa: () => { put(0, -7.5, 2, box(0, 2, 0, 9, 4, 2, '#fff3e4'), box(0, 4.15, .2, 9.8, .3, 3, '#e9b48c'), ...[-3, -1, 1, 3].map(x => box(x, 1.3, 1.03, 1.2, 2.5, .06, '#ffb86b', {emissive: '#b86a1a'}))); put(0, -2.7, .1, box(0, .02, 0, 9, .05, 3.6, '#fff7ea'), box(0, .05, 0, 8.4, .05, 3, '#45c4dd', {roughness: .08})); ring(7, 6, 8.5, palm, .7); put(-2.3, .7, .8, box(0, .3, 0, .8, .14, 1.7, '#ff8fa8'), box(0, .6, -.75, .8, .7, .12, '#ff8fa8', {rx: -.5})); put(2.3, .2, .6, box(0, 1.1, 0, .07, 2.2, .07, '#8a6a5a'), cone(2.2, 1.2, .5, '#ffd98a')); },
    egypt: () => { for (const [x, z, k] of [[-9, -16, 6.5], [5, -20, 9], [16, -14, 6], [-15, 9, 7], [12, 13, 8]]) put(x, z, k * .6, block ? group([0, 1, 2, 3, 4].map(i => box(0, k * (.09 + i * .18), 0, k * (1.5 - i * .28), k * .18, k * (1.5 - i * .28), i % 2 ? '#d0994f' : '#d9a55c'))) : {type: 'cylinder', y: k * .45, height: k * .9, radius: k * .9, top: .01, color: '#d9a55c', roughness: 1}); for (const x of [-3, -5.6, 3, 5.6]) put(x, -3.4, .7, mass(0, 1.8, 0, .8, 3.6, .8, '#d8b070'), box(0, 3.7, 0, 1.2, .3, 1.2, '#c79a58'), box(0, .12, 0, 1.1, .26, 1.1, '#c79a58')); ring(5, 6, 9, palm, .7); put(-1.8, -1.6, .4, mass(0, .4, 0, .6, .8, .6, '#c9704a')); put(1.9, -1.7, .5, box(0, .35, 0, .9, .7, .8, '#d3a45e')); },
    ruins: () => { ring(13, 6.5, 11, i => { const h = 3 + roll(i) * 5, c = blend('#5d606c', '#9a8a78', roll(i + 5)); return group([box(0, h / 2, 0, 3, h, 2.2, c), box(-.8, h + .4, 0, 1.1, 1, 2, c, {rz: .14}), box(.9, h + .1, .2, .8, .6, 1.6, c, {rz: -.2}), ...[0, 1, 2, 3].map(k => box(-.7 + (k & 1) * 1.4, 1 + (k >> 1) * 1.4, 1.11, .7, .8, .05, '#2f323b'))], {ry: -i * tau / 13}); }, 2); put(-2.4, -2, 1, group([box(0, .5, 0, 2, .5, .9, '#8a5a48'), box(0, .85, 0, 1, .4, .8, '#5a4a48')], {rz: .06})); put(2, -1.8, .4, fire); ring(9, 2, 5, i => rock(i, '#6f6a62', .5 + roll(i) * .6), .6); },
    store: () => { const c = '#2f9a6a'; put(0, -5.2, 2.2, box(0, 1.9, 0, 9.4, 3.8, 2.6, '#eef0ee'), box(0, 3.35, 1.34, 9.4, .75, .14, c), box(0, 2.95, 1.36, 9.4, .1, .12, '#ffffff'), box(-1.3, 1.45, 1.32, 5.6, 2.3, .06, s.night ? '#fff3cc' : '#dff0f6', s.night ? {emissive: '#e8c878'} : {}), box(3.2, 1.35, 1.32, 1.9, 2.6, .06, s.night ? '#fff3cc' : '#d6ebf2', s.night ? {emissive: '#e8c878'} : {}), box(3.2, 1.35, 1.38, .06, 2.6, .04, '#aab4c0'), ...[0, 1, 2].flatMap(j => Array.from({length: 11}, (_, k) => box(-3.8 + k * .5, .7 + j * .62, 1.37, .3, .34, .05, ['#e8553f', '#f0b43c', '#4fae7a', '#5a8fd8', '#d9789a'][(j * 3 + k) % 5]))));
      for (const [x, k] of [[-5.4, '#d8453a'], [-6.4, '#3f7fc0']]) put(x, -3.9, .5, box(0, .95, 0, .9, 1.9, .7, k), box(0, 1.25, .36, .74, .95, .04, s.night ? '#fff3cc' : '#eef6fa', s.night ? {emissive: '#e8c878'} : {}), ...[0, 1, 2].flatMap(j => [0, 1, 2].map(q => box(-.22 + q * .22, .95 + j * .28, .39, .12, .18, .03, ['#e8553f', '#f0b43c', '#4fae7a'][(j + q) % 3])))); for (let i = 0; i < 3; i++) put(5.6 + i * .7, -3.9, .3, box(0, .45, 0, .5, .9, .5, '#dfe3e8'), box(0, .86, .02, .52, .16, .5, ['#4fae7a', '#5a8fd8', '#e8a23c'][i]));
      for (let i = -4; i < 5; i++) if (Math.abs(i) > 1) put(i * 3.6, -9.5, 1.8, block3(i + 5)); put(0, -3, .1, box(0, .05, 0, 40, .12, 2.6, '#c9ccd2')); for (const x of [-3.4, 4.4]) put(x, -2.4, .4, lampPost); for (let i = -5; i < 6; i++) put(i * 2.2, 2.6, .1, box(0, .02, 0, 1, .03, .14, '#f3f1e6')); for (let i = -4; i < 5; i++) put(i * 3.4, 8.5, 1.9, group([block3(i + 13)], {ry: Math.PI})); },
    station: () => { put(0, -5.4, 1.5, box(0, .3, 0, 40, .5, 2.6, '#4a4e5c'), box(0, 1.9, 0, 40, 2.5, 2.3, '#e6e9ee'), box(0, 1.05, 1.17, 40, .22, .05, '#e0702f'), box(0, .82, 1.17, 40, .1, .05, '#3f6fc0'), {type: 'box', repeat: 20, x: add(-19, mul('i', 1.95)), y: 2.25, z: 1.17, w: 1.35, h: .95, d: .06, color: s.night ? '#ffe6a0' : '#9fc8dc', ...(s.night ? {emissive: '#d9a640'} : {})});
      put(0, -3.2, .1, box(0, .03, 0, 40, .07, .36, '#e8c23c')); for (let i = -4; i < 5; i++) put(i * 4.4 + 2.2, -2.3, .3, box(0, 2.4, 0, .32, 4.8, .32, '#c9ccd4'), box(0, .3, 0, .42, .6, .42, '#e0b23c')); put(0, -2.4, .1, box(0, 4.85, 0, 40, .2, 4.6, '#8f98a8')); put(-1.6, -2.35, .3, box(0, 3.4, 0, 2.6, .66, .12, '#23407a'), box(0, 3.3, .07, 2.2, .08, .02, '#e0b23c'), box(-.9, 4.2, 0, .06, 1.1, .06, '#5a6070'), box(.9, 4.2, 0, .06, 1.1, .06, '#5a6070')); for (const x of [-4.4, 3.4]) put(x, -2, .8, box(0, .5, 0, 1.9, .1, .5, '#4f7fa8'), box(0, .9, -.24, 1.9, .5, .08, '#5f8fb8'), box(-.8, .25, 0, .1, .5, .4, '#4a4f5c'), box(.8, .25, 0, .1, .5, .4, '#4a4f5c')); for (let i = -4; i < 5; i++) put(i * 3.6, 9, 1.9, group([block3(i + 21)], {ry: Math.PI})); },
    shrine: () => { const red = '#d8452f', gate = (z, k) => put(0, z, .1, group([box(-1.75, 1.6, 0, .28, 3.2, .28, red), box(1.75, 1.6, 0, .28, 3.2, .28, red), box(0, 3.3, 0, 4.9, .26, .42, red), box(0, 3.5, 0, 5.2, .14, .5, '#2b2430'), box(0, 2.75, 0, 4, .2, .22, red), box(-1.75, .15, 0, .42, .3, .42, '#3a3640'), box(1.75, .15, 0, .42, .3, .42, '#3a3640')], {sx: k, sy: k, sz: k}));
      gate(-3.2, 1); gate(-6.4, 1.05); gate(-9.6, 1.1); put(0, -14, 3, box(0, .35, 0, 7, .7, 4.6, '#a09da6'), box(0, 1.9, 0, 5.4, 2.4, 3.4, '#f1e6d2'), ...[-2.6, -.9, .9, 2.6].map(x => box(x, 1.9, 1.75, .26, 2.5, .26, red)), box(0, 1.5, 1.74, 1.3, 1.9, .06, '#5a3a2c'), box(0, 3.4, 0, 7.6, .3, 5.2, '#3f4a58'), box(0, 3.75, 0, 6, .5, 4, '#4a5666'), box(0, 4.2, 0, 4.2, .5, 2.6, '#3f4a58')); for (let i = 0; i < 7; i++) put(0, -1.6 - i * 1.7, .1, box(0, .04, 0, 2.5, .08, 1.5, i % 2 ? '#b9b4bc' : '#aeaab2'));
      for (const z of [-2.2, -5, -8]) for (const x of [-2.7, 2.7]) put(x, z, .35, box(0, .15, 0, .6, .3, .6, '#8f8c94'), box(0, .7, 0, .24, .9, .24, '#a09da6'), box(0, 1.3, 0, .46, .4, .46, s.night ? '#ffd98a' : '#6f6c76', s.night ? {emissive: '#d99a40'} : {}), box(0, 1.6, 0, .74, .16, .74, '#7d7a84')); ring(18, 6, 12, i => fir(i, blend(s.leaf, '#2f5a3a', .3)), 1.2); grass(16, s.ground); },
    sakura: () => { const pink = s.night ? '#b07aa6' : '#ffa9c6', cherry = i => k3(group([mass(0, .9, 0, .34, 1.9, .34, '#6a4a3f'), mass(.35, 1.8, 0, .2, 1, .2, '#6a4a3f', {rz: -.6}), mass(0, 2.8, 0, 2.5, 1.7, 2.3, pink), mass(1, 3.1, .2, 1.6, 1.2, 1.5, blend(pink, '#ffffff', .28)), mass(-1, 2.6, .3, 1.5, 1.1, 1.4, blend(pink, '#d8507f', .16)), mass(.1, 3.6, -.2, 1.5, 1, 1.4, blend(pink, '#ffffff', .16))]), .95 + roll(i) * .35);
      for (let i = -4; i < 5; i++) { put(i * 3 + .8, -3.7 - roll(i + 8) * .6, 1.4, cherry(i + 6)); put(i * 4.6, -7.6, 2.4, house(i + 6)); put(i * 3.2, 7, 1.4, cherry(i + 20)); } put(0, -2.6, .1, box(0, .06, 0, 40, .13, 1.9, '#cfcdc8')); for (const x of [-2.5, 4.2]) put(x, -2.3, .4, lampPost); for (let i = 0; i < 26; i++) { const a = i * 2.4, d = .9 + roll(i + 33) * 5; put(Math.sin(a) * d, Math.cos(a) * d - .3, .1, mass(0, .03, 0, .16, .03, .11, i % 3 ? '#ffc2d6' : '#ffe3ec')); } },
    rooftop: () => { for (let i = -6; i < 7; i++) { put(i * 4, -14 - roll(i + 9) * 3, 1.9, group([block3(i + 6)], {y: -7})); put(i * 4.4 + 1, -21, 1.9, group([block3(i + 16)], {y: -4})); put(i * 4, 13, 1.9, group([block3(i + 26)], {ry: Math.PI, y: -7})); } put(0, -4.6, .1, box(0, .14, 0, 22, .28, .3, '#a9adb8'), box(0, 1.15, 0, 22, .07, .07, '#8a93a4'), box(0, .7, 0, 22, .05, .05, '#8a93a4'), {type: 'box', repeat: 27, x: add(-10.8, mul('i', .83)), y: .65, w: .05, h: 1, d: .05, color: '#8a93a4'}); put(-3.8, -3, 1, ...[-.6, .6].flatMap(x => [-.6, .6].map(z => box(x, .6, z, .12, 1.2, .12, '#6a7080'))), {type: 'cylinder', y: 2, height: 1.7, radius: .95, top: .95, color: '#cfd5de', roughness: .6}, cone(3.05, 1.05, .5, '#9fa8b8')); put(3.3, -3.2, .8, box(0, .45, 0, 1.5, .9, .8, '#dfe3e8'), box(-.3, .48, .41, .6, .6, .04, '#8f98a8'), box(1.4, 1.6, 0, .07, 3.2, .07, '#5a6070'), box(1.4, 2.8, 0, .9, .05, .05, '#5a6070'), box(1.4, 2.45, 0, .65, .05, .05, '#5a6070')); },
    cafe: () => { put(-.4, -3, 2, box(0, .55, 0, 5, 1.1, .9, '#7a4f36'), box(0, 1.13, 0, 5.2, .09, 1, '#d9a874'), box(-1.5, 1.5, -.05, .95, .66, .55, '#c9ced6'), box(-1.5, 1.42, .24, .8, .22, .04, '#3b4256'), box(.9, 1.42, 0, 1.6, .5, .6, '#e6f2f6', {opacity: .55, roughness: .1}), ...[0, 1, 2, 3].map(k => mass(.35 + k * .36, 1.3, .05, .24, .18, .24, ['#e8a0a8', '#8a5a3b', '#f0d08a', '#c9704a'][k]))); put(-.6, -3.85, .2, box(0, 2.6, 0, 2.4, 1.3, .06, '#2b3a34'), box(0, 2.6, -.03, 2.6, 1.5, .05, '#7a5238'), ...[0, 1, 2].map(k => box(-.2, 2.95 - k * .34, .05, 1.4 - k * .2, .08, .02, k > 1 ? '#f2b45a' : '#f4ecd2'))); for (const [x, z] of [[-2.7, .6], [2.8, -.6], [2.6, 2]]) put(x, z, .8, {type: 'cylinder', y: .78, radius: .55, top: .55, height: .07, color: '#c98f5f'}, box(0, .39, 0, .1, .78, .1, '#5a4030'), mass(.1, .9, 0, .16, .18, .16, '#ffffff'), ...[-1, 1].flatMap(q => [box(q * .85, .46, 0, .42, .07, .42, '#8a5a3b'), box(q * 1.03, .8, 0, .06, .7, .42, '#8a5a3b'), box(q * .85, .23, 0, .3, .46, .3, '#6a4630')])); for (const x of [-2.2, 0, 2.2]) put(x, -1.4, .1, box(0, 3.7, 0, .03, 1.3, .03, '#4a4038'), cone(2.95, .34, .34, '#d9785b'), mass(0, 2.8, 0, .2, .14, .2, '#fff3c0', {emissive: '#ffd98a'})); put(3.7, -3.2, .4, mass(0, .3, 0, .5, .6, .5, '#c96f4a'), mass(0, 1.05, 0, .9, 1, .9, s.leaf)); },
    house: () => { put(-1.5, -2.7, .9, mass(0, .45, 0, 2.4, .6, 1, '#7b5aa0'), mass(0, .95, -.35, 2.4, .9, .4, '#8d6bb0'), mass(-.6, .85, .1, .6, .5, .2, '#ffb86b')); put(1.7, -2.9, .3, box(0, .9, 0, .07, 1.8, .07, '#5a4a40'), {type: 'cylinder', y: 1.95, radius: .36, top: .2, height: .45, color: '#ffe0a0', emissive: s.night ? '#c98a30' : '#5a3c10'}); put(0, 0, .05, {type: 'cylinder', y: .015, radius: 1.9, top: 1.9, height: .03, color: '#c4506a'}); put(-3.5, .3, .6, box(0, 1.1, 0, .6, 2.2, 1.7, '#a8744a'), ...[0, 1, 2].flatMap(j => [0, 1, 2, 3].map(k => box(.18, .5 + j * .6, -.6 + k * .36, .34, .42, .2, ['#d8553f', '#3f8f8a', '#e0a83a', '#5a6fb8'][(j + k) % 4])))); put(3.4, -2.6, .4, mass(0, .3, 0, .5, .6, .5, '#c96f4a'), mass(0, 1, 0, .9, 1, .9, s.leaf)); put(3.4, 1.6, .6, mass(0, .5, 0, .8, 1, .8, '#e0a83a')); },
    kitchen: () => { put(-2.6, -2.9, .7, box(0, 1.3, 0, 1.2, 2.6, .9, '#dfeaf0'), box(0, 1.6, .46, 1.2, .04, .03, '#a9bcc8'), box(.42, 2, .5, .08, .5, .08, '#8fa3b0')); put(1.1, -3, 1.6, box(0, .5, 0, 4, 1, .9, '#e07a5f'), box(0, 1.03, 0, 4.1, .08, 1, '#fff4e2'), mass(-1, 1.24, 0, .6, .34, .55, '#4a5260'), ...[.4, .8, 1.2].map((x, i) => mass(x, 1.24, -.1, .26, .36, .26, ['#a8d8c8', '#ffd98a', '#f0a8a0'][i])), box(0, 2.7, -.2, 4, .9, .5, '#e8967a')); put(-3.6, .8, 1, box(0, .5, 0, .8, 1, 2.6, '#e07a5f'), box(0, 1.03, 0, .9, .08, 2.7, '#fff4e2')); put(2.6, 1.4, .8, {type: 'cylinder', y: .85, radius: .8, top: .8, height: .08, color: '#d19660'}, box(0, .42, 0, .16, .84, .16, '#a86c40'), mass(0, 1, 0, .3, .3, .3, '#ff9a2e')); },
    school: () => { put(0, -3.75, .1, box(0, 2.2, 0, 4.6, 1.8, .1, '#a87a4d'), box(0, 2.2, .06, 4.3, 1.55, .06, '#2f6b55'), ...[-1.5, -.8, -.1].map((x, i) => box(x, 2.4 - (i & 1) * .2, .11, .5, .06, .02, '#f2f7ee', {unlit: true})), box(1.2, 2.2, .11, .7, .06, .02, '#f7e08a', {unlit: true})); for (const [x, z] of [[-2.4, -1.7], [2.4, -1.7], [-2.6, 1], [2.6, 1], [-1.3, 2.8], [1.4, 2.8]]) put(x, z, .7, box(0, .72, 0, 1.1, .08, .7, '#d19660'), ...[-.45, .45].map(q => box(q, .35, 0, .07, .7, .6, '#6a7488')), box(.1, .8, 0, .4, .08, .3, '#d8553f')); put(3.4, -3, .4, box(0, .5, 0, .6, 1, .5, '#a8744a'), mass(0, 1.3, 0, .55, .55, .55, '#5aa9e6')); },
    office: () => { for (const [x, z, r] of [[-2.3, -2, 0], [2.3, -2, 0], [-2.7, 1.2, tau / 4], [2.7, 1.2, -tau / 4]]) put(x, z, .9, group([box(0, .72, 0, 1.7, .08, .8, '#d9dfe9'), ...[-.7, .7].map(q => box(q, .35, 0, .08, .7, .7, '#6a7488')), box(0, 1.15, -.1, .9, .56, .06, '#2f3548'), box(0, 1.15, -.06, .8, .46, .03, '#8fe0ff', {emissive: '#2a6a8a'})], {ry: r})); put(0, -3.4, .4, mass(-1, .3, 0, .5, .6, .5, '#d9785b'), mass(-1, 1.1, 0, 1, 1.2, 1, s.leaf)); put(1, -3.6, .4, box(0, 1.8, 0, 1.6, 1.1, .06, '#ffffff'), ...[0, 1, 2].map(k => box(-.4 + k * .35, 1.5 + k * .1, .05, .22, .25 + k * .2, .02, ['#5aa9e6', '#7cc46b', '#ff6f61'][k]))); },
  };
  (build[place] ?? build.plain)();
  if (L.room) {
    const pane = (x, y, z, ry) => put(x, z, .05, group([box(0, y, 0, 1.7, 1.6, .08, '#ffffff'), box(0, y, .04, 1.5, 1.4, .06, s.night ? '#26336b' : '#bfe6f8', {emissive: s.night ? '#101840' : '#6fa8c0'}), box(0, y, .08, .06, 1.4, .04, '#ffffff')], {ry}));
    for (const [x, z, w, d] of [[0, -4, 9, .2], [0, 5.4, 9, .2], [-4.3, .7, .2, 9.6], [4.3, .7, .2, 9.6]]) put(x, z, .05, box(0, 4.6, 0, w, 9.2, d, L.room, {roughness: 1}), box(0, .12, 0, w + .03, .24, d + .06, blend(L.room, '#5a3b26', .5)));
    pane(-4.17, 2.3, -1, tau / 4); pane(4.17, 2.3, 2, -tau / 4); if (['house', 'office', 'kitchen', 'cafe'].includes(place)) { pane(-.4, 2.6, -3.88, 0); pane(2.4, 2.6, 5.28, Math.PI); }
  }
  return list;
}

const yaws = [-.32, .38, -.82, .74, .12, -1.1];
export function film3d({place, look, time, weather, style, shot, move, angle, actors, picture, solid, ratio, seen, from = 0, seconds, framing, mood = 'calm', heat = .3, fresh = false, silent = false, reserve = 0, event = null}) {
  const L = locate(place, {look, time}), base = frameOf(shot), kit = tools(style), M = motion(move, shot, seen), lt = sub('t', from), night = L.s.night || style.dark;
  const half = halves[ratio], lead = actors[0], sideways = blocking(actors), gap = shot === 'ots' ? .66 : actors.length > 2 ? 1.25 : lead?.action === 'sleep' ? .34 : lead?.action === 'hug' ? .36 : lead?.action === 'fall' ? 1.42 : .82, p = lead && pose(lead.action, {mood: lead.mood}), size = lead ? lookOf(lead).size : 1;
  const flows = shot === 'track' && !L.room && (speeds[lead?.action] ?? 0) / 100 || 0;
  const eye = !lead ? 1.4 : p.lying ? L.room ? .92 : .4 : p.tumble ? .45 : base.eye ? halved(lead.action) ? lead.action === 'ball' ? .56 : 1.06 : 1.66 * size - (p.seat ? .34 : 0) + (p.drift ? .34 : 0) : p.hover ? 1.5 : 0;
  // Visible height at the subject, from the same table the flat styles use.
  const floorShot = !base.eye || p?.lying || p?.tumble || p?.hover, tight = lead && base.eye ? Math.max(.9, size) * (lookOf(lead).fruit || lookOf(lead).hat ? 1.14 : 1) : 1;
  let tall = 7.2 / base.zoom * tight * (style.toy && base.eye === 0 ? .86 : 1);
  if (lead && (p.lying || p.tumble || p.hover)) tall = Math.max(tall, 3.6);
  if (lead && halved(lead.action) && base.eye) tall = Math.max(tall, lead.action === 'ball' ? 2.2 : 3.7);
  if (actors.length > 1 && ['full', 'low', 'track', 'two'].includes(shot)) tall = Math.max(tall, 7.2 * (gap + .75) / ({'9:16': 2.03, '1:1': 3.6, '16:9': 6.4}[ratio]));
  const at = floorShot && lead && (p.lying || p.tumble || p.hover) ? 330 : !lead ? 330 : base.at + (style.toy && base.eye === 0 && shot !== 'low' ? 66 : 0);
  const lens = L.room ? (shot === 'wide' ? 66 : shot === 'full' || shot === 'high' ? 54 : 40) : shot === 'wide' ? 46 : shot === 'low' ? 48 : 36;
  let distance = tall / (2 * Math.tan(lens * Math.PI / 360));
  if (L.room) distance = Math.min(distance, 4.4);
  tall = 2 * distance * Math.tan(lens * Math.PI / 360);
  const focusX = lead && tightShots.includes(shot) && lead.action !== 'hug' ? sideways[0] * gap : 0, facing = i => sideways[i] > 0 ? -1 : 1;
  const pillow = p?.lying && shot === 'close' ? -.55 : 0;
  let yaw = yaws[angle % yaws.length] * (flows ? .5 : 1);
  if (shot === 'ots') yaw = facing(0) * (ratio === '9:16' ? 1.16 : .92);
  // With company, stand on the side the speaker looks toward.
  else if (actors.length > 1 && focusX) yaw = facing(0) * (.22 + Math.abs(yaw) * .45);
  const pitch = {low: -.3, high: 1.02, wide: .2, insert: 0, dutch: -.12, back: .1, pov: .06}[shot] ?? .04, tripod = {from: seen.from, span: Math.max(.05, seen.to - seen.from)};
  const aim = eye - (360 - at - (framing.format === 'none' || floorShot ? 0 : 30)) / 720 * tall, swing = move === 'left' ? .16 : move === 'right' ? -.16 : 0;
  const around = swing ? add(yaw, mul(swing, add(-.5, ['clamp', ['/', ['-', 'u', tripod.from], tripod.span], -.3, 1.3]))) : yaw, away = mul(distance, ['/', 1, M.zoom]);
  const nudge = move === 'left' || move === 'right' ? 0 : mul(.0042, M.dx), lift = mul(-.0062, M.dy);
  const flat = Math.cos(pitch), rise = Math.max(.16, aim + Math.sin(pitch) * distance);
  const camera = {type: 'perspective', fov: lens, x: add(focusX + pillow, mul(mul(away, flat), ['sin', around])), y: add(rise, lift), z: mul(mul(away, flat), ['cos', around]), tx: add(focusX + pillow, nudge), ty: add(aim, mul(.4, lift)), tz: 0, ...(M.roll ? {roll: M.roll} : {})};
  // Nothing may stand between the lens and the cast.
  const cam = {x: focusX + distance * flat * Math.sin(yaw), z: distance * flat * Math.cos(yaw)}, run = flows * seconds;
  const clear = q => { for (let k = 0; k <= 8; k++) { const t = k / 8, x = cam.x + (focusX - cam.x) * t, z = cam.z * (1 - t), dx = run ? Math.max(0, Math.min(run, q.x - x)) : 0; if (Math.hypot(q.x - dx - x, q.z - z) < q.r + .75) return q.r <= .1; } return Math.hypot(q.x, q.z) > q.r + .55 || q.r <= .1; };
  const rich = style.toy && rooms[place];
  let props = (rich ? rich({s: L.s, guest: i => perform3d({base: ['teen', 'girl', 'athlete', 'boy', 'woman'].filter(b => !actors.some(a => a.base === b))[i], name: 'Teman ' + (i + 1), action: event?.kind === 'float' && event.part !== 'end' ? 'float' : ['wave', 'think', 'cheer'][i], mood: event ? ['shocked', 'happy', 'scared'][i] : 'happy'}, {style, play: {speaking: false}, x: 0, scale: .92, dir: i % 2 ? -1 : 1, phase: i * 2.1 + 1, alone: false}), ...(event?.kind === 'float' ? {chalk: ['GRAVITASI', event.part === 'end' ? 'KEMBALI' : 'LIBUR']} : {})}) : world(place, L, kit)).filter(q => q.r <= .1 || clear(q));
  if (rich) props = drifting(props, event?.kind === 'float' ? 'lift' : 0);
  else if (style.toy) props = props.map(q => ({...q, node: soften(q.node)})); const tint = style.tint, paintAll = nodes => tint ? walk(nodes, tinted(tint)) : nodes;
  const sky = (style.theme?.sky ?? L.sky).map(tint ?? (c => c));
  const flatSky = [rect(0, 0, 1280, 720, sky[0], {gradient: {line: [0, 0, 0, 430], stops: [[0, sky[0]], [1, sky[1]]]}})];
  if (L.starry && !L.room) flatSky.push({type: 'particles', x: 0, y: 0, w: 1280, h: L.void ? 720 : 420, count: 170, radius: 2.3, speed: 0, color: '#ffffff', opacity: .85});
  if (!L.room && !style.theme && !L.void && !L.under) { flatSky.push(circle(752, 104, 170, L.s.sun, {glow: true, opacity: .5}), circle(752, 104, 38, L.s.sun)); if (!L.s.night && !L.starry) flatSky.push(cloud(500, 120, .8, '#ffffff', 1), cloud(900, 84, 1, '#ffffff', 2), cloud(200, 100, 1, '#ffffff', 3)); }
  const warm = time === 'sore' ? '#ffb27a' : time === 'pagi' ? '#ffe2bd' : '#fff1d6', gain = style.light ?? 1, dim = {sad: .78, scared: .62, angry: .74, worried: .86, tired: .84}[mood] ?? 1;
  const lights = [{type: 'ambient', color: night ? '#8f9be0' : '#ffffff', intensity: (night ? 2.1 : 1.35) * gain * dim, ...(style.toy ? {color: night ? '#7f8fe8' : '#dfeeff', ground: blend(L.floor, night ? '#2a2350' : '#ffe2c0', .45), intensity: (night ? 1.9 : 1.75) * gain * dim} : {})}, {type: 'directional', color: night ? '#bcc8ff' : warm, x: -4, y: time === 'sore' ? 4 : 7, z: 6, intensity: (night ? 1.8 : 2.8) * gain, shadow: true, ...(style.toy ? {softness: 5} : {})}, {type: 'directional', color: {sad: '#8fb0ff', scared: '#7fd0c8', angry: '#ff6a4a', love: '#ff9fc0', determined: '#ffa04a', proud: '#ffd070'}[mood] ?? (time === 'sore' ? '#ff8a6a' : '#cfe0ff'), x: 5, y: 3, z: -4, intensity: shot === 'back' ? 3.4 : dim < 1 ? 2.6 : 1.9}];
  const cast = picture || solid ? [] : actors.map((actor, i) => shot === 'pov' && !i ? null : perform3d(actor, {style, play: {fresh: fresh && !i, prior: actor.prior, speaking: !i && !silent}, x: sideways[i] * gap, scale: 1, dir: flows ? 1 : facing(i), phase: i * 1.7, bed: !!L.room, alone: actors.length === 1 && shot !== 'track', ...(lead.action === 'sleep' && i ? {z: -1.5 * i} : {}), yaw: shot === 'back' ? Math.PI + yaw - facing(i) * (pose(actor.action, {mood: actor.mood}).turn ?? 0) : actors.length === 1 ? yaw * .75 : 0})).filter(Boolean);
  // Drop what is furthest away first when a place is too full.
  props.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  while (count(cast) + count(props.map(q => q.node)) + reserve + count(weatherOf(weather)) > (rich ? 1450 : 900)) props = props.slice(0, Math.floor(props.length * .85));
  const ground = L.void ? [] : paintAll([box(0, -.5, 0, 90, 1, 90, L.floor, {roughness: .95})]), scenery = paintAll(props.map(q => q.node));
  const stage = {space: '3d', camera, nodes: [...lights, ...ground, ...(scenery.length ? [group(scenery, {x: flows ? mul(-flows, lt) : 0})] : []), ...cast, ...(solid ? [group([solid], {y: 1.55, sx: mul(.5, 'enter'), sy: mul(.5, 'enter'), sz: mul(.5, 'enter'), x: focusX})] : [])]};
  const layers = [{space: '2d', nodes: paintAll(flatSky)}, stage], over = [];
  if (picture) over.push(circle(640, 268, 240, '#ffffff', {glow: true, opacity: .45}), group([picture], {x: 640, y: 268, sx: M.zoom, sy: M.zoom}));
  if (lead && !picture && !solid && ['full', 'wide', 'medium', 'close', 'track', 'low'].includes(shot) && style.marks) over.push(...mark2d(lead, {style, x: 640 + (focusX ? 0 : sideways[0] * gap * 720 / tall), floor: at + eye * 720 / tall, scale: 7.2 / tall, dir: 1, reach: half - 62}));
  if (!style.lens && !style.clean) over.push(...L.air.filter(n => n.type !== 'path'));
  over.push(...atmosphere(L, mood, 'none', {...style, depth: !style.lens && !style.tint && !style.clean}, lt).front, ...weatherOf(weather), ...(style.clean ? [] : grade(L, heat, style)));
  layers.push(...(style.clean ? [] : colour(mood, heat, style, L.s.night)), ...(over.length ? [{space: '2d', nodes: over}] : []));
  const near = !style.clean && tightShots.includes(shot) || shot === 'insert';
  return {layers, ...(place === 'orbit' ? {materials: {globe: {color: '#ffffff', texture: {type: 'oceanic', seed: 9, tile: [3, 2]}, roughness: .7}}} : {}), lens: style.lens ?? (style.toy ? {occlusion: .85, bloom: .16, saturation: 1.1, contrast: 1.03, ...(near && !solid ? {focus: shot === 'eyes' ? .3 : .22} : {})} : near && !solid ? {focus: shot === 'eyes' ? .4 : shot === 'close' ? .5 : .36, vignette: .2 + heat * .15} : undefined)};
}
