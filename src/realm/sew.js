// One person, sewn and packed: numbers in one block, a list of what they are in another.
import {NU, NV, SU, apron, cape, rows} from './garments.js';
import {person} from './mix.js';
import {checkLook, resolve} from './look.js';
import {heroRecipe, people} from './people.js';
import {tailor} from './tailor.js';

const near = 16000, byte = (a, k) => { const n = a.length / k, out = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let d = 0; d < k; d++) out[i * 4 + d] = Math.round(Math.max(-1, Math.min(1, a[i * k + d])) * 127); return out; };
const tight = {
  // Metres in sixteen bits: steps of a sixteenth of a millimetre, up to two metres away.
  position: a => [Int16Array.from(a, v => Math.round(Math.max(-2.04, Math.min(2.04, v)) * near)), 3], rest: a => [Int16Array.from(a, v => Math.round(Math.max(-2.04, Math.min(2.04, v)) * near)), 3],
  normal: a => [byte(a, 3), 4], way: a => [byte(a, 4), 4], color: a => [byte(a, 3), 4], cuv: a => [new Float32Array(a), 2], lay: a => [new Float32Array(a), 2], cut: a => [Int16Array.from(a, v => Math.round(Math.max(-2.04, Math.min(2.04, v)) * near)), 4], skinIndex: a => [Uint8Array.from(a), 4],
  // Weights add up to exactly one, or the body would shift by millimetres at every seam.
  skinWeight: a => { const out = new Uint8Array(a.length); for (let i = 0; i < a.length; i += 4) { const w = [a[i], a[i + 1], a[i + 2], a[i + 3]], sum = w[0] + w[1] + w[2] + w[3] || 1, r = w.map(v => Math.round(v / sum * 255)), top = w.indexOf(Math.max(...w)); r[top] += 255 - (r[0] + r[1] + r[2] + r[3]); out.set(r, i); } return [out, 4]; },
};
export function sew({who, person: look}) {
  const common = person(heroRecipe), spec = look ? resolve(checkLook(look)) : people[who]; if (!spec) throw Error('Unknown person');
  const me = !look && who === 'hero' ? common : person(spec.recipe, spec.tweak, common), {pieces, meta, lay} = tailor(who ?? 'look', spec, me, common);
  if (meta.skirts.cloak) meta.cape = lay(cape, NU, NV);
  if (meta.skirts.skirt) meta.apron = lay(apron(meta.skirts.skirt), SU, rows(meta.skirts.skirt));
  if (meta.skirts.tail) meta.tails = lay(apron(meta.skirts.tail), SU, rows(meta.skirts.tail));
  const parts = [], list = []; let size = 0;
  const put = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), at = size, rest = (4 - b.length % 4) % 4; parts.push(b, Buffer.alloc(rest)); size += b.length + rest; return [at, a.length, a.constructor.name]; };
  for (const {name, g, stuff, ...more} of pieces) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const attributes = {}; for (const [key, a] of Object.entries(g.attributes)) { const [values, width] = tight[key](a.array); attributes[key] = [...put(values), width]; }
    const index = g.index.array, used = Math.min(index.length, g.drawRange.count);
    const morphs = (g.morphAttributes.position ?? []).map(({array}) => { let most = 1e-6; for (const v of array) most = Math.max(most, Math.abs(v)); return [...put(Int16Array.from(array, v => Math.round(v / most * 32767))), most / 32767]; });
    list.push({name, stuff, ...more, attributes, index: put(new Uint32Array(index.slice(0, used))), names: g.userData.names ?? [], morphs});
  }
  return pack({...meta, pieces: list, near}, Buffer.concat(parts));
}
// A block: the length of the list, the list, then the numbers, on a four-byte step.
export function pack(head, data) { const text = Buffer.from(JSON.stringify(head)), lead = Buffer.alloc(4); lead.writeUInt32LE(text.length); return Buffer.concat([lead, text, Buffer.alloc((4 - (4 + text.length) % 4) % 4), data]); }
