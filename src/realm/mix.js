// MakeHuman's open body data (CC0), mixed into people. Every person has the same points
// in the same order, so clothes, seams and hair fit all of them by point number.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {faces} from './people.js';

const raw = gunzipSync(readFileSync(new URL('./bodies.bin', import.meta.url))), size = raw.readUInt32LE(0), table = JSON.parse(raw.toString('utf8', 4, 4 + size)), start = Math.ceil((4 + size) / 4) * 4;
const kinds = {Int16Array, Uint16Array, Uint8Array}, view = ([at, length, kind]) => new kinds[kind](raw.buffer.slice(raw.byteOffset + start + at, raw.byteOffset + start + at + length * kinds[kind].BYTES_PER_ELEMENT));
const points = view(table.points), {step, bones: skeleton} = table, count = points.length / 3;
export const scale = .1;
export const groups = Object.fromEntries(Object.entries(table.groups).map(([name, part]) => { const list = view(part), quads = []; for (let i = 0; i < list.length; i += 4) quads.push([list[i], list[i + 1], list[i + 2], list[i + 3]]); return [name, quads]; }));
const shape = ([index, move]) => { const i = view(index), m = view(move), out = new Map(); i.forEach((v, k) => out.set(v, [m[k * 3] * step, m[k * 3 + 1] * step, m[k * 3 + 2] * step])); return out; };
export const names = faces, shapes = Object.fromEntries(faces.map(name => [name, shape(table.faces[name])]));
// Which bones pull each point, and how hard.
export const W = (() => { const [many, slots, pull] = table.weights.map(view); let k = 0; return Array.from(many, n => { const m = new Map(); for (let i = 0; i < n; i++, k++) m.set(slots[k], pull[k] / 65535); return m; }); })();

export function person(recipe, tweak = null, common = null) {
  const V = Array.from({length: count}, (_, i) => [points[i * 3] * step, points[i * 3 + 1] * step, points[i * 3 + 2] * step]);
  for (const [name, k] of Object.entries(recipe)) for (const [i, d] of shape(table.bodies[name])) for (let a = 0; a < 3; a++) V[i][a] += d[a] * k;
  // A tweak pushes softly around a place on the common body, in metres, on both sides.
  if (tweak && common) V.forEach((v, i) => {
    const p = common.at(i);
    for (const {at, r, move = [0, 0, 0], grow = [0, 0, 0]} of tweak) {
      const s = p[0] < 0 && at[0] ? -1 : 1, q = [p[0] * s - at[0], p[1] - at[1], p[2] - at[2]], k = Math.exp(-(q[0] ** 2 + q[1] ** 2 + q[2] ** 2) / (r * r));
      if (k > .002) for (let a = 0; a < 3; a++) v[a] += (move[a] + q[a] * grow[a]) * k / scale * (a ? 1 : s);
    }
  });
  const floor = Math.min(...new Set(groups.body.flat().map(v => V[v][1]))), put = p => [p[0] * scale, (p[1] - floor) * scale, p[2] * scale], middle = list => put([0, 1, 2].map(a => list.reduce((s, i) => s + V[i][a], 0) / list.length));
  return {at: i => put(V[i]), bones: skeleton.map(({name, parent, head, tail}) => ({name, parent, head: middle(head), tail: middle(tail)}))};
}
