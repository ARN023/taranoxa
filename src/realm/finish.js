// How finely a scene of the realm is drawn. A level sets what the lens and the lights may cost,
// and each knob turns one part of the look up or down. Only numbers live here, so the studio, the
// scene check and the stage share one list.
import {araOf} from './roster.js';
export const levels = {
  low: {name: 'Low', scale: .80, samples: 0, shadow: 1024, soft: 2.0, rays: [0, 0], taps: 0, glow: 1, lines: 10, detail: 0, painted: false, aa: 'fast', mirror: 0, beams: 0},
  medium: {name: 'Medium', scale: 1, samples: 2, shadow: 2048, soft: 2.4, rays: [12, 8], taps: 24, glow: 2, lines: 14, detail: .6, painted: true, aa: 'fast', mirror: .25, beams: 12},
  high: {name: 'High', scale: 1.25, samples: 4, shadow: 4096, soft: 3.1, rays: [28, 18], taps: 64, glow: 3, lines: 20, detail: 1, painted: true, aa: 'fast', mirror: .5, beams: 24},
  ultra: {name: 'Ultra', scale: 1.6, samples: 4, shadow: 4096, soft: 3.1, rays: [32, 24], taps: 80, glow: 3, lines: 26, detail: 1, painted: true, aa: 'fine', mirror: .6, beams: 32},
  cinematic: {name: 'Cinematic', scale: 2, samples: 4, shadow: 4096, soft: 3.4, rays: [40, 28], taps: 112, glow: 3, lines: 32, detail: 1, painted: true, aa: 'fine', mirror: .75, beams: 44},
};
export const levelNames = Object.keys(levels), smoothing = ['off', 'fast', 'fine'], maps = {low: 1024, medium: 2048, high: 4096};
// name: [lowest, highest, what it is when nobody asks]
export const knobs = {
  face: [0, 1.5, 1], eyes: [0, 1.5, 1], skin: [0, 1.5, 1], hair: [0, 1.5, 1], sway: [0, 2, 1], cloth: [0, 1.5, 1], outline: [0, 2, 1], rim: [0, 2, 1], ramp: [.2, 2, 1],
  contact: [0, 1.5, 1], ao: [0, 1.5, 1], bloom: [0, 2, 1], dof: [0, 2, 1], grade: [0, 1.5, 1], exposure: [-1, 1, 0], scale: [.5, 2, null],
};
// Shadows of the story: who throws one, who takes one, and what is darkened where they stand.
export const shadeKeys = ['cast', 'receive', 'contact', 'ao'];
const fail = text => { throw Error('Graph realm: ' + text); };
export function checkFinish(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) fail('finish');
  for (const [k, x] of Object.entries(v)) {
    if (k === 'level') { if (!Object.hasOwn(levels, x)) fail('finish level'); } else if (k === 'aa') { if (!smoothing.includes(x)) fail('finish aa'); } else if (k === 'shadow') { if (!Object.hasOwn(maps, x)) fail('finish shadow'); }
    else if (!Object.hasOwn(knobs, k)) fail('finish has an unknown field ' + String(k).slice(0, 30)); else if (typeof x !== 'number' || !Number.isFinite(x) || x < knobs[k][0] || x > knobs[k][1]) fail('finish ' + k + ' is ' + knobs[k][0] + ' to ' + knobs[k][1]);
  }
  return v;
}
export function checkShades(v, what) { if (!v || typeof v !== 'object' || Array.isArray(v)) fail(what); for (const [k, x] of Object.entries(v)) if (!shadeKeys.includes(k) || typeof x !== 'boolean') fail(what); return v; }
// The numbers for one picture. A draft is what the editor shows while someone works: it keeps every
// choice about the look, and spends no more than the medium level does.
export function finishOf(layer, wide = 1080, high = 1920) {
  const asked = layer.finish ?? {}, order = levelNames.indexOf(asked.level ?? 'high'), level = levels[levelNames[layer.draft ? Math.min(order, 1) : order]], out = {...level, level: asked.level ?? 'high'};
  for (const [k, [, , idle]] of Object.entries(knobs)) if (k !== 'scale') out[k] = asked[k] ?? idle; out.fold = out.detail;
  if (asked.scale !== undefined) out.scale = layer.draft ? Math.min(1, asked.scale) : asked.scale; else if (!layer.draft && level === levels.high) out.scale = wide * high > 1.2e6 ? 1.2 : 1.35;
  if (asked.shadow) out.shadow = layer.draft ? Math.min(2048, maps[asked.shadow]) : maps[asked.shadow]; if (asked.aa) out.aa = asked.aa;
  if (layer.cast?.some(person => araOf(person.who))) {
    if (!asked.aa && !layer.draft && order >= levelNames.indexOf('high')) out.aa = 'fine';
    if (out.aa === 'off') out.samples = 0;
    if (asked.contact === undefined) out.contact = 1.25;
  }
  // Never more than a graphics card of a small laptop can hold.
  const most = 2160 * 3840; if (wide * high * out.scale ** 2 > most) out.scale = Math.sqrt(most / (wide * high));
  return out;
}
// The finish of a whole film, laid under what a scene asks for itself.
export function refine(scene, finish) {
  if (!finish || !scene?.graph?.layers.some(l => l.space === 'realm')) return scene;
  return {...scene, graph: {...scene.graph, layers: scene.graph.layers.map(l => l.space === 'realm' ? {...l, finish: {...finish, ...l.finish}} : l)}};
}
// Who throws, takes and darkens what: the scene speaks first, each person may differ. Someone the
// story leaves without a shadow leaves no mark on the ground either, unless it is asked for.
export function shadesOf(layer, a) {
  const all = layer.shades ?? {}, own = a.shades ?? {}, cast = own.cast ?? (a.shadow === false ? false : all.cast ?? true);
  return {cast, receive: own.receive ?? all.receive ?? true, contact: own.contact ?? (cast ? all.contact ?? true : false), ao: own.ao ?? all.ao ?? true};
}
