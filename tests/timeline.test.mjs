import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {catalog} from '../workbench/catalog.mjs';

async function workspace(run) {
  const root = await mkdtemp(join(tmpdir(), 'taranoxa-timeline-'));
  const app = catalog(root, async () => ({}), () => {}, () => ({}));
  try { await run((op, values = {}) => app.action({op, ...values})); }
  finally { await app.close(); await rm(root, {recursive: true, force: true}); }
}
const plain = clips => clips.map(({ref, in: from, out, dissolve, via, caption, purpose, notes}) => ({ref, in: from, out, dissolve, via, caption, purpose, notes}));

test('narration becomes a saved timeline that can be trimmed, split and restored', () => workspace(async call => {
  const {id: pid} = await call('narrate', {text: 'Bulan menjauh dari bumi. Laut ikut merasakannya.', ratio: '9:16', look: 'jade'});
  const first = await call('clips', {pid});
  assert.equal(first.ratio, '9:16');
  assert.equal(first.look, 'jade');
  assert.ok(first.clips.length >= 2 && first.clips.every(c => c.in > 0 && c.out < c.frames));

  const [a, b] = plain(first.clips);
  const cut = [a, {...b, out: 30}, {...b, in: 30, dissolve: 0}];
  await call('compose', {pid, rev: first.rev, clips: cut});
  const split = await call('clips', {pid});
  assert.deepEqual(split.clips.map(c => [c.in, c.out]), [[a.in, a.out], [b.in, 30], [30, b.out]]);

  await assert.rejects(call('compose', {pid, rev: first.rev, clips: cut}), /changed/);
  await assert.rejects(call('compose', {pid, rev: split.rev, clips: [{...a, out: a.out + 900}]}));
  await assert.rejects(call('compose', {pid, rev: split.rev, clips: [a, {...b, dissolve: 30}]}));
  await assert.rejects(call('compose', {pid, rev: split.rev, clips: [{...a, extra: 1}]}));
  await assert.rejects(call('compose', {pid, rev: split.rev, clips: [a, {...b, dissolve: 5, via: 'spiral'}]}), /transisi/);
  await call('compose', {pid, rev: split.rev, clips: [a, {...b, dissolve: 5, via: 'whip'}]});
  const whipped = await call('clips', {pid});
  assert.equal(whipped.clips[1].via, 'whip');
  split.rev = whipped.rev;
  await assert.rejects(call('compose', {pid, rev: split.rev, clips: [{...a, ref: 'missing@1'}]}));

  await call('compose', {pid, rev: split.rev, clips: plain(first.clips)});
  assert.deepEqual(plain((await call('clips', {pid})).clips), plain(first.clips));
}));

test('narration can follow scenes that have no caption', () => workspace(async call => {
  const {id: pid} = await call('create', {title: 'Proyek kosong'});
  await call('starter', {pid, name: 'meridian'});
  await call('narrate', {pid, text: 'Kota ini tidak pernah tidur.', ratio: '1:1'});
  const {clips} = await call('clips', {pid});
  assert.ok(clips.length > 1);
  assert.equal(clips.slice(1).map(c => c.caption).join(' '), 'Kota ini tidak pernah tidur.');
}));

test('lens and easing save new revisions and leave the old clip intact', () => workspace(async call => {
  const {id: pid} = await call('narrate', {text: 'Saturnus punya cincin.', ratio: '9:16'});
  const before = await call('clips', {pid}), ref = before.clips[0].ref;
  await call('style', {pid, rev: before.rev, index: 0, ref, lens: 'film'});
  const lensed = await call('clips', {pid});
  assert.notEqual(lensed.clips[0].ref, ref);
  const painted = async ref => (await call('scene', {pid, ref})).scene.graph.layers.find(l => l.space === 'matte').grade, plain = await painted(ref);
  assert.equal((await painted(lensed.clips[0].ref)).grain, .18); assert.notEqual(plain.grain, .18);
  assert.equal((await painted(lensed.clips[0].ref)).exposure, plain.exposure, 'the lens leaves exposure alone');
  await call('style', {pid, rev: lensed.rev, index: 0, ref: lensed.clips[0].ref, lens: null, ease: 'spring'});
  const eased = await call('clips', {pid});
  const {scene} = await call('scene', {pid, ref: eased.clips[0].ref});
  assert.equal(scene.graph.layers.find(l => l.space === 'matte').grade.grain, undefined);
  assert.equal(scene.graph.bindings.find(([name]) => name === 'enter')[1].ease, 'spring');
  await assert.rejects(call('style', {pid, rev: eased.rev, index: 0, ref: eased.clips[0].ref, ease: 'teleport'}));
  await assert.rejects(call('style', {pid, rev: before.rev, index: 0, ref, lens: 'soft'}), /changed/);
}));

test('the output ratio can change without forgetting how scenes were composed', () => workspace(async call => {
  const {id: pid} = await call('narrate', {text: 'Matahari memberi energi.', ratio: '9:16'});
  const first = await call('clips', {pid});
  await call('compose', {pid, rev: first.rev, clips: plain(first.clips), ratio: '16:9'});
  const wide = await call('clips', {pid});
  assert.deepEqual([wide.ratio, wide.composed], ['16:9', '9:16']);
  await assert.rejects(call('compose', {pid, rev: wide.rev, clips: plain(wide.clips), ratio: '4:3'}));
  await assert.rejects(call('studioRender', {pid, rev: first.rev}), /latest/);
}));
