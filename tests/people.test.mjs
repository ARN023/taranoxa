// How described people are shaped. A shirt has to fall straight on every man, nobody may have the
// build of their neighbour by accident, and a drawn face has to be shaded for its own form.
import assert from 'node:assert/strict';
import test from 'node:test';
import {SPAN, LOWEST, faceMap} from '../src/realm/facemap.js';
import {headOf, reach} from '../src/realm/doll.js';
import {frames, resolve} from '../src/realm/look.js';
import {sew} from '../src/realm/sew.js';
import {shuffle} from '../workbench/wardrobe.mjs';

// A sewn T-shirt, measured in centimetres on the common body: how far the front reaches, and how wide it is.
function shirt(person) {
  const block = sew({person: {...person, wear: [{item: 'tee'}, {item: 'jeans'}, {item: 'sneakers'}]}}), size = block.readUInt32LE(0), head = JSON.parse(block.toString('utf8', 4, 4 + size)), from = Math.ceil((4 + size) / 4) * 4, piece = head.pieces.find(p => p.name === 'top');
  const read = k => { const [at, n] = piece.attributes[k]; return new Int16Array(block.buffer.slice(block.byteOffset + from + at, block.byteOffset + from + at + n * 2)); }, P = read('position'), R = read('rest'), rows = [];
  for (let y = 1.34; y > .87; y -= .035) { let front = -9, wide = 0; for (let i = 0; i < P.length; i += 3) { const x = Math.abs(R[i] / head.near), h = R[i + 1] / head.near; if (Math.abs(h - y) > .010 || x > (h > 1.2 ? .165 : .21)) continue; if (x < .10) front = Math.max(front, P[i + 2] / head.near * 100); wide = Math.max(wide, Math.abs(P[i] / head.near) * 200); } if (front > -9) rows.push({y, front, wide}); }
  const most = (lo, hi, k) => Math.max(...rows.filter(r => r.y > lo && r.y < hi).map(r => r[k])), least = (lo, hi, k) => Math.min(...rows.filter(r => r.y > lo && r.y < hi).map(r => r[k])), bone = n => head.bones.find(b => b.name === n).head;
  return {chest: most(1.12, 1.30, 'front'), belly: most(.97, 1.10, 'front'), wide: most(1.12, 1.24, 'wide'), waist: least(1.0, 1.12, 'wide'), tall: bone('head')[1] * 100};
}

test('a shirt falls straight from the chest of every man, whatever his build', {timeout: 240000}, () => {
  for (const figure of ['cute', 'lead', 'plain']) for (const frame of Object.keys(frames)) {
    const s = shirt({sex: 'm', figure, frame, age: .12}); assert.ok(s.chest - s.belly <= 1.0, `${figure} ${frame}: chest ${(s.chest - s.belly).toFixed(2)} cm before the belly`); assert.ok(s.waist > s.wide * .80, `${figure} ${frame}: waist ${s.waist.toFixed(1)} under ${s.wide.toFixed(1)}`);
  }
  for (const figure of ['cute', 'lead', 'plain']) { const s = shirt({sex: 'f', figure, age: .12}); assert.ok(s.chest - s.belly <= 1.5, `${figure}: a loose, modest shirt, ${(s.chest - s.belly).toFixed(2)} cm`); }
});

test('builds and heights can be told apart', {timeout: 120000}, () => {
  for (const figure of ['cute', 'lead']) {
    // The bones carry the build, so what was sewn is multiplied by what the bones do to it.
    const by = Object.fromEntries(Object.keys(frames).map(frame => { const person = {sex: 'm', figure, frame, age: .12}, s = shirt(person), [x, , z] = resolve({...person, wear: []}).build.chest ?? [1.03, 1.03, .97]; return [frame, {wide: s.wide * x, belly: s.belly * z}]; })); assert.ok(by.slim.wide < by.usual.wide - .8 && by.usual.wide < by.firm.wide - .5, figure + ' ' + JSON.stringify(Object.values(by).map(s => +s.wide.toFixed(1)))); assert.ok(by.full.belly > by.usual.belly + .8, figure + ' a full belly');
  }
  const build = tall => resolve({sex: 'f', figure: 'cute', tall, wear: []}).build; assert.ok(build(1).thigh > build(0).thigh * 1.03 && build(-1).thigh < build(0).thigh * .97);
  // A street of shuffled people holds every build, tall and short.
  for (const theme of ['imut', 'kota', 'kabut']) { const seen = new Set(); let low = 9, high = -9; for (let seed = 1; seed < 60; seed++) { const look = shuffle(seed, {sex: seed % 2 ? 'm' : 'f', theme}); seen.add(look.frame ?? 'usual'); low = Math.min(low, look.tall ?? 0); high = Math.max(high, look.tall ?? 0); } assert.equal(seen.size, 4, theme + ' ' + [...seen]); assert.ok(high - low > .8, theme + ' heights ' + low + ' to ' + high); }
});

test('faces have their own outline, and the shade follows it', () => {
  const at = ({data, size}, x, y) => { const i = Math.min(size - 1, Math.max(0, Math.round((x / SPAN[0] + .5) * size - .5))), j = Math.min(size - 1, Math.max(0, Math.round((y - LOWEST) / SPAN[1] * size - .5))); return data[(j * size + i) * 4]; };
  // The jaw is measured beside the mouth, in the direction it points.
  const jawOf = face => { headOf(face); const l = Math.hypot(.8, -.75, .35), r = reach({x: .8 / l, y: -.75 / l, z: .35 / l}); return r; }, square = jawOf({jaw: 1}), slight = jawOf({jaw: -1}), usual = jawOf(null); assert.ok(square > usual * 1.02 && usual > slight * 1.02, [square, usual, slight].join(' '));
  const plain = faceMap(), other = faceMap({jaw: .9, chin: .6, cheek: -.5, nose: .7}), old = faceMap({old: 1, cheek: -.4}); let far = 0; for (let i = 0; i < plain.data.length; i += 4) far = Math.max(far, Math.abs(plain.data[i] - other.data[i])); assert.ok(far > .08, 'another face, another map: ' + far); assert.notDeepEqual(old.data, plain.data);
  for (const map of [plain, other, old]) { assert.ok(map.data.every(Number.isFinite)); assert.ok(at(map, .055, -.03) > at(map, -.055, -.03) + .10, 'one cheek first'); let jump = 0, all = 0; for (let j = 8; j < map.size - 8; j++) for (let i = 9; i < map.size - 8; i++) { all++; if (Math.abs(map.data[(j * map.size + i) * 4] - map.data[(j * map.size + i - 1) * 4]) > .16) jump++; } assert.ok(jump / all < .035, 'calm edges ' + jump / all); }
  headOf(null);
  // Shuffled people hardly ever share a face, and old ones are drawn old.
  const print = look => JSON.stringify(resolve(look).drawn), faces = new Set(); for (let seed = 1; seed < 80; seed++) faces.add(print(shuffle(seed, {sex: seed % 2 ? 'm' : 'f', theme: 'imut'}))); assert.ok(faces.size > 70, faces.size + ' faces of 79');
  const elder = resolve(shuffle(9, {sex: 'm', theme: 'imut', age: .92})), child = resolve(shuffle(9, {sex: 'm', theme: 'imut', age: .1})); assert.ok(elder.drawn.old > .9 && elder.manner.stoop > .1); assert.equal(child.drawn.old, 0); assert.equal(child.manner.stoop, 0);
});
