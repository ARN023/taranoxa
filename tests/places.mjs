// Every described place, drawn once without anybody in it: no kind may fail in any weather, the same
// setting is always drawn the same way, and wet ground really holds the picture of what is above it.
import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {bundleCanvas} from '../tools/scene-bundle.mjs';
import {installGraph, withCanvas} from '../tools/canvas-render.mjs';
import {validateScene} from '../src/scene/spec.js';
import {hours, inside, kinds, weathers} from '../src/realm/setting.js';

const out = process.argv[2] ? resolve(process.argv[2]) : null; if (out) mkdirSync(out, {recursive: true});
const sceneOf = (place, finish) => validateScene({version: 1, kind: 'graph', params: {seconds: 2, tone: 'custom'}, graph: {version: 1, seed: 1, background: '#000000', layers: [{space: 'realm', place, cast: [], camera: [{t: 0, eye: [.4, 1.35, 3.1], look: [0, .85, -2.4], fov: 46, soft: 0}], finish}]}});
await withCanvas(await bundleCanvas(false, true), async page => {
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 400)); });
  // A small picture is enough to compare: rows of brightness, from the top to the bottom.
  const draw = async (name, place, frame = 20, finish = {level: 'medium'}) => { const scene = sceneOf(place, finish); await installGraph(page, scene, name, new Map()); return page.evaluate(({name, frame}) => { const c = document.createElement('canvas'); c.width = 270; c.height = 480; window.Taranoxa.drawFrame(c, window.sceneGraphs.get(name), frame); const d = c.getContext('2d').getImageData(0, 0, 270, 480).data, rows = []; let low = 255, high = 0, sum = 0; for (let y = 0; y < 480; y++) { let s = 0; for (let x = 0; x < 270; x++) { const i = (y * 270 + x) * 4, v = .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; s += v; low = Math.min(low, v); high = Math.max(high, v); sum += (d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7) * ((y * 270 + x) % 8191 + 1) % 1000003; } rows.push(s / 270); } return {rows, spread: high - low, print: Math.round(sum), url: c.toDataURL('image/jpeg', .8)}; }, {name, frame}); };
  const every = Object.keys(kinds), hour = Object.keys(hours), sky = Object.keys(weathers), started = Date.now(); let n = 0;
  for (const kind of every) {
    const mood = ['woods', 'hamlet', 'bazaar', 'gate', 'stall', 'hut', 'temple'].includes(kind) ? 'haze' : ['plain', 'blossom', 'warm', 'neon', 'pastel', 'fairy'][n % 6], place = {kind, hour: hour[n % hour.length], weather: sky[n % sky.length], mood, seed: 3 + n}, one = await draw(kind, place), two = await draw(kind + '-lagi', structuredClone(place)); n++;
    assert.deepEqual(errors, [], kind + ' ' + JSON.stringify(place)); assert.ok(one.spread > 60, kind + ' shows something'); assert.equal(one.print, two.print, kind + ' is drawn the same way twice'); if (out) writeFileSync(join(out, String(n).padStart(2, '0') + '-' + kind + '.jpg'), Buffer.from(one.url.split(',')[1], 'base64'));
  }
  // At night the lamps and windows of a street stand in the puddles. Without the mirror they do not.
  const night = {kind: 'street', hour: 'night', weather: 'wet', seed: 5}, mean = (r, a, b) => r.rows.slice(a, b).reduce((x, y) => x + y) / (b - a), wet = await draw('basah', night), bare = await draw('tanpa', night, 20, {level: 'low'}), dry = await draw('kering', {...night, weather: 'clear'});
  assert.ok(mean(wet, 300, 460) > mean(bare, 300, 460) * 1.12, 'lights in the wet ground: ' + mean(wet, 300, 460).toFixed(1) + ' against ' + mean(bare, 300, 460).toFixed(1)); assert.notEqual(wet.print, dry.print); assert.ok(inside({kind: 'hut'}) && !inside({kind: 'stall'}));
  // Leaves, petals, walkers and rings on the water move, always in the same way.
  const rain = {kind: 'sakura', hour: 'dusk', weather: 'rain', mood: 'blossom', seed: 4}, a = await draw('hujan', rain, 10), b = await draw('hujan', rain, 30), c = await draw('hujan', rain, 10); assert.notEqual(a.print, b.print); assert.equal(a.print, c.print); assert.deepEqual(errors, []);
  console.log(every.length + ' places drawn in ' + Math.round((Date.now() - started) / 1000) + ' s, wet ground reflects');
}, {width: 720, height: 1280}); process.exit(0);
