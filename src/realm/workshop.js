// The workshop sews bodies and rehearses hanging cloth, once, and keeps the results. It runs
// in Node, a few at a time, and never needs a screen.
import {createHash, randomUUID} from 'node:crypto';
import {mkdir, readFile, readdir, rename, rm, stat, utimes, writeFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {availableParallelism} from 'node:os';
import {join} from 'node:path';
import {Worker} from 'node:worker_threads';
import {nameOf} from './spec.js';
import {araOf} from './roster.js';

export const used = {body: ['sew', 'tailor', 'cloth', 'hair', 'knit', 'mix', 'garments', 'drape', 'people', 'look', 'closet', 'style', 'mould', 'doll', 'pattern'], drape: ['sew', 'tailor', 'cloth', 'knit', 'mix', 'people', 'look', 'closet', 'rehearse', 'acts', 'life', 'feel', 'body', 'garments', 'drape', 'grounds', 'spec', 'roster', 'ara-items', 'sway', 'doll', 'pattern']};
// Results belong to the code that made them. New code makes new results.
const stamps = Object.fromEntries(Object.entries(used).map(([kind, files]) => { const h = createHash('sha256'); for (const f of files) h.update(readFileSync(new URL(f + '.js', import.meta.url))); h.update(readFileSync(new URL('bodies.bin', import.meta.url))); return [kind, h.digest('hex').slice(0, 12)]; }));
export const stamp = stamps.body + stamps.drape;
const waiting = [], limit = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2)));
let busy = 0;
function next() {
  while (busy < limit && waiting.length) {
    const {need, body, ok, no, signal} = waiting.shift();
    if (signal?.aborted) { no(signal.reason); continue; }
    busy++;
    const worker = new Worker(new URL('./worker.js', import.meta.url), {workerData: {need, body}}), stop = () => worker.terminate();
    let done = false; const end = act => { if (done) return; done = true; busy--; signal?.removeEventListener('abort', stop); act(); next(); };
    signal?.addEventListener('abort', stop, {once: true});
    worker.once('message', bytes => end(() => ok(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength))));
    worker.once('error', error => end(() => no(error)));
    worker.once('exit', () => end(() => no(signal?.aborted ? signal.reason : Error('The realm workshop stopped early'))));
  }
}
const run = job => new Promise((ok, no) => { waiting.push({...job, ok, no}); next(); });

// One workshop per folder, so two askers never sew the same thing twice.
const shops = new Map();
export function workshop(folder, options) { if (!shops.has(folder)) shops.set(folder, build(folder, options)); return shops.get(folder); }
function build(folder, {most = 1.5e9} = {}) {
  const making = new Map();
  async function make(need, signal) {
    const model = araOf(need.who);
    if (need.kind === 'body' && model) return readFile(new URL('./' + model.id + '.glb', import.meta.url), {signal});
    const file = join(folder, nameOf(need) + '-' + stamps[need.kind] + '.realm');
    const found = await readFile(file).catch(() => null);
    if (found) { const now = new Date(); utimes(file, now, now).catch(() => {}); return found; }
    const body = need.kind === 'drape' ? await get({kind: 'body', ...(need.person ? {person: need.person} : {who: need.who})}, signal) : null, bytes = await run({need, body, signal});
    await mkdir(folder, {recursive: true}); const draft = file + '.' + randomUUID(); await writeFile(draft, bytes); await rename(draft, file).catch(async () => { await rm(draft, {force: true}); }); tidy().catch(() => {});
    return bytes;
  }
  // The oldest results go first when the folder grows too large.
  async function tidy() { const list = await Promise.all((await readdir(folder)).filter(f => f.endsWith('.realm')).map(async f => ({f, s: await stat(join(folder, f))}))); let sum = list.reduce((n, x) => n + x.s.size, 0); for (const {f, s} of list.sort((a, b) => a.s.mtimeMs - b.s.mtimeMs)) { if (sum <= most) break; await rm(join(folder, f), {force: true}); sum -= s.size; } }
  function get(need, signal) { const name = nameOf(need); if (!making.has(name)) making.set(name, make(need, signal).finally(() => making.delete(name))); return making.get(name); }
  return {get};
}
