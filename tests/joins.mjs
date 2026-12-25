// Draws every transition between real shots in the real browser. Each one must begin on
// the first shot, end on the second, repeat exactly and never leave the frame empty.
import assert from 'node:assert/strict';
import {reveals} from '../src/graph/matte/reveal.js';
import {transitions} from '../src/scene/transition.js';
import {installGraph, withCanvas} from '../tools/canvas-render.mjs';
import {bundleCanvas} from '../tools/scene-bundle.mjs';
import {compose} from '../workbench/narration.mjs';
import {joins} from '../workbench/shots.mjs';

const shot = (style, text, options) => compose(text, {style, look: 'jade', seconds: 2, index: 1, series: {name: 'TARANOXA'}, ...options}).scene;
// Two plain pictures, quick to draw, for looking at every frame of the joins that stay still.
const card = (top, base, ink, x) => ({version: 1, kind: 'graph', params: {seconds: 2, tone: 'custom'}, graph: {version: 1, seed: 3, background: base, layers: [{space: '2d', nodes: [{type: 'rect', x: 0, y: 0, w: 1280, h: 720, color: top, gradient: {line: [0, 0, 0, 720], stops: [[0, top], [1, base]]}}, {type: 'circle', x, y: 300, radius: 90, color: ink}]}]}});
const pairs = {
  plain: [card('#2f7f86', '#173b4a', '#e8b060', 600), card('#86a04a', '#2c4a26', '#e8e0c8', 690)],
  painted: [shot('sinema', 'Tardi berjalan.', {place: 'moss', shot: 'full', actors: [{base: 'tardigrade', action: 'walk'}]}), shot('sinema', 'Galaksi yang luas.', {place: 'space', shot: 'insert', topic: 'galaxy'})],
  flat: [shot('kertas', 'Budi berjalan.', {place: 'park', time: 'siang', shot: 'full', actors: [{base: 'boy', action: 'walk'}]}), shot('kertas', 'Budi melambai.', {place: 'house', time: 'siang', shot: 'medium', actors: [{base: 'boy', action: 'wave'}]})],
  // One subject, two framings: the camera travels.
  same: [shot('sinema', 'Tardi berjalan.', {place: 'moss', shot: 'wide', actors: [{base: 'tardigrade', action: 'walk'}]}), shot('sinema', 'Tardi berjalan.', {place: 'moss', shot: 'close', actors: [{base: 'tardigrade', action: 'walk'}]})],
};
const only = process.env.PAIR?.split(','), drawn = [];
let worst = 0;
// Dark on purpose, or a hard strike.
const sweeps = new Set(['blend', 'drift', 'glide', 'dive', 'emerge', 'fade']);
const dim = new Set(['black', 'iris', 'pass', 'fade', 'burn']);
await withCanvas(await bundleCanvas(false, true), async page => {
  const problems = []; page.on('pageerror', e => problems.push(e.message));
  // A thumbnail is enough to compare pictures, and keeps the test quick.
  // A small picture shows the same faults and stays quick on a computer without a GPU.
  // compare: false keeps the full picture, true measures how far this one is from it.
  const small = (sources, compare) => page.evaluate(([list, compare]) => {
    const c = window.sheet ??= Object.assign(document.createElement('canvas'), {width: 180, height: 320}), [a, b] = list.map(({visual, ...rest}) => ({...rest, scene: window.sceneGraphs.get(visual)}));
    c.getContext('2d', {willReadFrequently: true}).reset();
    if (b) window.Taranoxa.drawJoin(c, a, b); else window.Taranoxa.drawFrame(c, a.scene, a.frame);
    const s = document.createElement('canvas'); s.width = 36; s.height = 64;
    const g = s.getContext('2d', {willReadFrequently: true}); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, 36, 64);
    const px = [...g.getImageData(0, 0, 36, 64).data].filter((_, i) => i % 4 < 3); if (compare === undefined) return {px};
    const full = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; if (!compare) { window.kept = full; return {px}; }
    let most = 0, many = 0; full.forEach((v, i) => { const d = Math.abs(v - window.kept[i]); if (d) { many++; most = Math.max(most, d); } });
    return {px, most, share: many / full.length};
  }, [sources.map(({scene, ...rest}) => rest), compare]);
  const apart = (a, b) => a.px.reduce((sum, v, i) => sum + Math.abs(v - b.px[i]), 0) / a.px.length, light = a => a.px.reduce((x, y) => x + y, 0) / a.px.length;
  for (const [name, [before, after]] of Object.entries(pairs)) {
    if (only && !only.includes(name)) continue;
    await installGraph(page, before, name + 0, new Map()); await installGraph(page, after, name + 1, new Map());
    const [a, b] = [{scene: before, visual: name + 0, alpha: 1}, {scene: after, visual: name + 1}];
    const still = [await small([{...a, frame: 30}]), await small([{...b, frame: 15, alpha: 1}])];
    for (const via of name === 'same' ? ['drift', 'glide'] : name === 'plain' ? reveals : transitions) {
      const span = 2 * joins.find(j => j.id === via).frames, at = (u, compare) => small([{...a, frame: 30}, {...b, frame: 15, alpha: u * u * (3 - 2 * u), via, span}], compare);
      const steps = []; for (const u of [.004, .3, .5, .7, .996]) steps.push(await at(u, u === .5 ? false : undefined));
      assert(apart(steps[0], still[0]) < 4, name + ' ' + via + ' begins on the first shot: ' + apart(steps[0], still[0]));
      assert(apart(steps[4], still[1]) < 4, name + ' ' + via + ' ends on the second shot: ' + apart(steps[4], still[1]));
      const again = await at(.5, true); assert(again.most <= 2 && again.share < 1e-3, name + ' ' + via + ' repeats: ' + again.most + ' levels in ' + again.share); worst = Math.max(worst, again.share);
      if (!dim.has(via)) for (const s of steps.slice(1, 4)) assert(light(s) > Math.min(light(still[0]), light(still[1])) * .55, name + ' ' + via + ' is never empty: ' + light(s));
      if (name === 'plain' || name !== 'flat' && sweeps.has(via)) {
        const all = [still[0]]; for (let f = -span / 2; f < span / 2; f++) all.push(await at((f + span / 2 + .5) / span)); all.push(still[1]);
        const change = all.slice(1).map((s, i) => apart(s, all[i])), lone = Math.max(...change.map((v, i) => v - Math.max(change[i - 1] ?? 0, change[i + 1] ?? 0)));
        assert(lone < 3, name + ' ' + via + ' changes without a jump: ' + lone.toFixed(1));
      }
      drawn.push([name + ' ' + via, apart(steps[1], steps[3])]);
    }
  }
  assert.deepEqual(problems, []);
}, {width: 720, height: 1280});
console.log('PASS ' + drawn.length + ' joins: begin and end on their shots, repeat, and are never empty. Largest share of values one level off: ' + worst.toExponential(1));
