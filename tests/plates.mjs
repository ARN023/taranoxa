// Paints every plate and every relief in the real browser: something is there, nothing is
// broken, and the same frame always comes out the same.
import assert from 'node:assert/strict';
import {plates} from '../src/graph/matte/spec.js';
import {validateGraph} from '../src/graph/schema.js';
import {installGraph, sampleFrame, withCanvas} from '../tools/canvas-render.mjs';
import {bundleCanvas} from '../tools/scene-bundle.mjs';
import {compose} from '../workbench/narration.mjs';

const size = {width: 720, height: 1280}, jobs = [];
const graph = layers => validateGraph({version: 1, kind: 'graph', params: {seconds: 2, tone: 'custom'}, graph: {version: 1, seed: 3, background: '#000000', layers}});
for (const [type, spec] of Object.entries(plates)) for (const kind of spec.kinds ?? [undefined]) jobs.push([type + (kind ? ' ' + kind : ''), graph([{space: 'matte', nodes: [...(spec.looks ? [{type: 'fluid'}] : []), {type, ...(kind ? {kind} : {}), ...(type === 'planet' && kind === 'gas' ? {ring: 1} : {})}]}])]);
jobs.push(['bear dry', graph([{space: 'matte', nodes: [{type: 'bear', dry: 1, size: 160}]}])]);
// A flat square: light on a level surface must keep its colour.
jobs.push(['relief', graph([{space: '2d', relief: {depth: 18, side: 1, key: '#ffffff', rim: '#88aaff', shadow: '#334466'}, nodes: [{type: 'rect', x: 520, y: 240, w: 240, h: 240, color: '#c04030'}]}])]);
jobs.push(['cinema', compose('Tardi berjalan.', {style: 'sinema', look: 'jade', seconds: 2, index: 1, place: 'moss', shot: 'full', actors: [{base: 'tardigrade', action: 'walk'}]}).scene]);
jobs.push(['cinema people', compose('Budi berjalan.', {style: 'sinema', look: 'jade', seconds: 2, index: 1, place: 'park', shot: 'full', actors: [{base: 'boy', action: 'walk'}]}).scene]);

await withCanvas(await bundleCanvas(false, true), async page => {
  const problems = []; page.on('pageerror', e => problems.push(e.message));
  for (const [i, [name, scene]] of jobs.entries()) {
    await installGraph(page, scene, 'v' + i, new Map());
    // A driver may swap in a faster shader between two frames, which can move a value by one level.
    const draw = async () => { await sampleFrame(page, [{scene, visual: 'v' + i, frame: 24}]); return page.evaluate(() => { const c = document.querySelector('canvas'), now = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, before = window.before ?? now; window.before = now; let most = 0, many = 0; now.forEach((v, k) => { const d = Math.abs(v - before[k]); if (d) { many++; most = Math.max(most, d); } }); return {most, share: many / now.length}; }); };
    await draw(); const again = await draw(); assert(again.most <= 2 && again.share < 1e-4, name + ' repeats: ' + JSON.stringify(again));
    const seen = await page.evaluate(() => { const c = document.querySelector('canvas'), {data} = c.getContext('2d').getImageData(0, 0, c.width, c.height); let lit = 0, dark = 0, n = 0; const tones = new Set(), at = (x, y) => [...data.slice((y * c.width + x) * 4, (y * c.width + x) * 4 + 3)]; for (let k = 0; k < data.length; k += 4 * 97) { const v = data[k] + data[k + 1] + data[k + 2]; n++; if (v > 60) lit++; if (v < 6) dark++; tones.add((data[k] >> 3) * 1024 + (data[k + 1] >> 3) * 32 + (data[k + 2] >> 3)); } return {lit: lit / n, dark: dark / n, tones: tones.size, centre: at(c.width >> 1, c.height >> 1)}; });
    if (process.env.SHOW) console.log(name, JSON.stringify(seen));
    assert(seen.tones > (['relief', 'dust'].includes(name) ? 6 : 24), name + ' has tone: ' + seen.tones); assert(seen.lit > .002, name + ' is visible: ' + seen.lit);
    if (name === 'relief') assert(seen.centre[0] > 120 && seen.centre[0] > seen.centre[1] * 1.8, 'a level surface keeps its colour: ' + seen.centre);
  }
  assert.deepEqual(problems, []);
}, size);
console.log('PASS ' + jobs.length + ' paintings: visible, complete and repeatable');
