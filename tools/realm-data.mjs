// Packs the open body data of MakeHuman into one small file for the realm style.
// Only needed when the bodies change: node tools/realm-data.mjs <folder with MakeHuman's data>
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {shapes} from '../src/realm/look.js';
import {faces, people} from '../src/realm/people.js';

const folder = process.argv[2];
if (!folder) throw Error('Name the folder that holds 3dobjs, rigs and targets.');
const read = path => readFileSync(join(folder, path), 'utf8');
const parts = [], table = {};
let size = 0;
const put = array => {
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength), at = size, rest = (4 - bytes.length % 4) % 4;
  parts.push(bytes, Buffer.alloc(rest)); size += bytes.length + rest;
  return [at, array.length, array.constructor.name];
};

// Points and faces, in the units of the source: one unit is ten centimetres.
const points = [], groups = {};
let name = '';
for (const line of read('3dobjs/base.obj').split('\n')) {
  const p = line.trim().split(/\s+/);
  if (p[0] === 'v') points.push(+p[1], +p[2], +p[3]);
  else if (p[0] === 'g') name = p[1];
  else if (p[0] === 'f' && /^(body|helper-(tights|l-eye|r-eye|upper-teeth|lower-teeth|tongue|.*eyelashes.*))$/.test(name)) (groups[name] ??= []).push(...p.slice(1).map(c => +c.split('/')[0] - 1));
}
const step = 1 / 3000, whole = list => Int16Array.from(list, v => { const n = Math.round(v / step); if (Math.abs(n) > 32767) throw Error('Out of range'); return n; });
table.step = step;
table.points = put(whole(points));
table.groups = Object.fromEntries(Object.entries(groups).map(([key, list]) => [key, put(Uint16Array.from(list))]));

// Shapes: which points move, and how far.
const target = path => {
  const index = [], move = [];
  for (const line of read('targets/' + path + '.target').split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p.length === 4 && p[0][0] !== '#') { index.push(+p[0]); move.push(+p[1], +p[2], +p[3]); }
  }
  return [put(Uint16Array.from(index)), put(whole(move))];
};
table.bodies = Object.fromEntries([...new Set([...shapes, ...Object.values(people).flatMap(p => Object.keys(p.recipe))])].sort().map(key => [key, target('macrodetails/' + key)]));
table.faces = Object.fromEntries(faces.map(key => [key, target('expression/units/asian/' + key)]));

// Bones below the head are left out: the face moves by shapes.
const {bones, joints} = JSON.parse(read('rigs/default.mhskel')), {weights} = JSON.parse(read('rigs/default_weights.mhw'));
const inHead = bone => { for (let k = bones[bone].parent; k; k = bones[k].parent) if (k === 'head') return true; return false; };
const keep = Object.keys(bones).filter(b => !inHead(b) && !/breast/.test(b)), order = [];
const visit = parent => { for (const b of keep) if ((bones[b].parent ?? null) === parent) { order.push(b); visit(b); } };
visit(null);
const slot = bone => { while (!order.includes(bone)) bone = bones[bone].parent; return order.indexOf(bone); };
table.bones = order.map(b => ({name: b, parent: bones[b].parent ? order.indexOf(bones[b].parent) : -1, head: joints[bones[b].head], tail: joints[bones[b].tail]}));
const pull = Array.from({length: points.length / 3}, () => new Map());
for (const [bone, list] of Object.entries(weights)) if (bones[bone]) { const s = slot(bone); for (const [i, w] of list) pull[i].set(s, (pull[i].get(s) ?? 0) + w); }
table.weights = [put(Uint8Array.from(pull, m => m.size)), put(Uint8Array.from(pull.flatMap(m => [...m.keys()]))), put(Uint16Array.from(pull.flatMap(m => [...m.values()].map(w => Math.round(Math.min(1, w) * 65535)))))];

const head = Buffer.from(JSON.stringify(table)), length = Buffer.alloc(4);
length.writeUInt32LE(head.length);
const packed = gzipSync(Buffer.concat([length, head, Buffer.alloc((4 - (4 + head.length) % 4) % 4), ...parts]), {level: 9});
writeFileSync(fileURLToPath(new URL('../src/realm/bodies.bin', import.meta.url)), packed);
console.log((packed.length / 1048576).toFixed(2) + ' MB, ' + order.length + ' bones, ' + Object.keys(table.bodies).length + ' body shapes');
