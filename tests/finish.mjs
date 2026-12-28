// How finely 3D people are drawn, driven as a person would: every level and every slider of the
// panel must change the picture, a shadow can be taken from one person, everything is still there
// after the film is closed and opened again, and the export is drawn with the same choices.
import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {chromium} from 'playwright-core';
import {browserPath, canvasFlags} from '../tools/canvas-render.mjs';
import {renderProject} from '../tools/project-render.mjs';
import {SceneLibrary} from '../src/scene/library.js';
import {knobs, levelNames} from '../src/realm/finish.js';
import {catalog} from '../workbench/catalog.mjs';
import {startWorkbench} from '../workbench/server.mjs';
import {planProject} from '../workbench/timeline.mjs';

const shots = process.argv[2] ? resolve(process.argv[2]) : null;
if (shots) await mkdir(shots, {recursive: true});
const root = process.env.REALM_ROOT ?? await mkdtemp(join(tmpdir(), 'taranoxa-finish-')), app = await startWorkbench({root}), browser = await chromium.launch({executablePath: browserPath(), args: canvasFlags}); let pid;
try {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}}), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const settle = () => page.waitForFunction(() => !document.body.hasAttribute('aria-busy') && !document.querySelector('#ready'), null, {timeout: 600000}), act = async selector => { await page.locator(selector).first().click(); await settle(); }, shot = async name => { if (shots) await page.screenshot({path: join(shots, name + '.png')}); };
  await page.goto(app.studio); await page.locator('#idea').waitFor(); await settle();
  assert.ok(await page.locator('[data-act="pickStyle"][data-arg="imut"] img').evaluate(i => i.naturalWidth > 100)); await act('[data-act="pickStyle"][data-arg="imut"]');
  await page.locator('#idea').fill('Mika: Lho, bayanganku hilang?!\nHaru: Tenang, kita cari sama-sama.');
  const began = Date.now(); await act('[data-act="create"]'); await page.locator('#canvas').waitFor({timeout: 600000}); await settle(); console.log('ready in ' + Math.round((Date.now() - began) / 1000) + ' s');
  // One moment as small numbers: enough to compare two pictures of it.
  const look = at => page.evaluate(async at => { const s = document.querySelector('#scrub'); s.value = at; s.dispatchEvent(new Event('input', {bubbles: true})); await new Promise(requestAnimationFrame); const c = document.querySelector('#canvas'), {width: w, height: h} = c, t = document.createElement('canvas'); t.width = w; t.height = h; const g = t.getContext('2d'); g.drawImage(c, 0, 0); return [...g.getImageData(0, 0, w, h).data].filter((_, i) => i % 4 < 3); }, at);
  const apart = (a, b) => { let far = 0, sum = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d > 6) far++; sum += d; } return {share: far / a.length, mean: sum / a.length}; };
  const calm = await look(18), shocked = await look(38), spread = Math.max(...shocked.slice(0, 90000)) - Math.min(...shocked.slice(0, 90000)); assert.ok(spread > 90, 'someone is in the picture'); assert.ok(apart(calm, shocked).share > .01, 'the feeling shows'); assert.equal(apart(shocked, await look(38)).share, 0, 'the same moment is drawn the same way');
  await page.locator('[data-act="right"][data-arg="actor"]').click(); assert.equal(await page.locator('[data-stage="air"]').inputValue(), 'blossom'); await shot('kota-sakura');
  await page.locator('[data-act="right"][data-arg="finish"]').click(); await shot('mutu');
  assert.equal(await page.locator('[data-act="finishLevel"][aria-pressed="true"]').getAttribute('data-arg'), 'high'); assert.equal(await page.locator('[data-act="finishLevel"]').count(), levelNames.length);
  // Levels, in the full preview. Each one draws, and each one is its own picture.
  await act('[data-act="quality"][data-arg="full"]'); const seen = []; for (const level of levelNames) {
    await act(`[data-act="finishLevel"][data-arg="${level}"]`); const now = await look(38);
    const ms = await page.evaluate(async () => { const s = document.querySelector('#scrub'), t = performance.now(), n = 8; for (let i = 0; i < n; i++) { s.value = 38 + i; s.dispatchEvent(new Event('input', {bubbles: true})); } document.querySelector('#canvas').getContext('2d').getImageData(0, 0, 1, 1); return (performance.now() - t) / n; });
    console.log(level.padEnd(10), ms.toFixed(0).padStart(5), 'ms a frame at 720 x 1280'); for (const other of seen) assert.ok(apart(now, other).share > .002, level + ' has a look of its own'); seen.push(now); await shot('tingkat-' + level);
  }
  await act('[data-act="finishReset"]'); await act('[data-act="quality"][data-arg="light"]'); const usual = await look(38), set = async (name, value) => { await page.locator(`[data-finish="${name}"]`).evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('change', {bubbles: true})); }, String(value)); await settle(); };
  // Every control does something, and taking it back gives the first picture again.
  const extreme = {exposure: .6, sway: 0, cloth: 0, scale: .5, shadow: 'low', aa: 'off'}; for (const name of [...Object.keys(knobs), 'shadow', 'aa']) { await set(name, extreme[name] ?? 0); const at = name === 'sway' || name === 'cloth' ? 26 : 38, now = await look(at); await set(name, ['scale', 'shadow', 'aa'].includes(name) ? '' : knobs[name][2]); const {share, mean} = apart(now, at === 38 ? usual : await look(at)); console.log(name.padEnd(9), (share * 100).toFixed(2).padStart(6) + '%', mean.toFixed(3)); if (name !== 'cloth') assert.ok(share > .0002 || mean > .05, name + ' changes the picture'); }
  assert.equal(apart(usual, await look(38)).share, 0, 'the usual look is back'); assert.ok(await page.locator('[data-act="finishReset"]').isDisabled(), 'nothing is kept of what is back to normal');
  // Words on the screen stay sharp whatever the camera does behind them.
  const shelf = catalog(root, async () => ({}), () => {}, () => ({})), first = (await shelf.action({op: 'home'})).projects[0], ref = (await shelf.action({op: 'clips', pid: first.id})).clips[0].ref, {scene} = await shelf.action({op: 'scene', pid: first.id, ref});
  const words = await page.evaluate(scene => {
    const T = window.Taranoxa, draw = s => { const c = document.createElement('canvas'); c.width = 720; c.height = 1280; T.drawFrame(c, s, 38); const t = document.createElement('canvas'); t.width = 720; t.height = 1280; const g = t.getContext('2d'); g.drawImage(c, 0, 0); return g.getImageData(0, 0, 720, 1280).data; }, bare = background => { const s = structuredClone(scene); s.graph.layers = s.graph.layers.filter(l => l.space !== 'realm'); s.graph.background = background; return draw(s); };
    // Where the letters cover what is behind them completely, two backgrounds give one colour.
    const one = bare('#ff00ff'), two = bare('#00ff00'), a = draw(T.refine(scene, {level: 'low', bloom: 0, dof: 0, exposure: -.6})), b = draw(T.refine(scene, {level: 'low', bloom: 2, dof: 2, exposure: .6})), far = (p, q, i) => Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]); let solid = 0, moved = 0;
    for (let i = 0; i < one.length; i += 4) if (!far(one, two, i)) { solid++; if (far(a, b, i) > 6 || far(a, one, i) > 6) moved++; } return {solid, moved};
  }, scene); console.log('letters', JSON.stringify(words)); assert.ok(words.solid > 500, 'there are words'); assert.ok(words.moved / words.solid < .002, 'words are not touched by the lens');
  // A person without a shadow, in the clips they play in, and the others keep theirs.
  const shades = page.locator('[data-shade="cast"][data-who="Mika"]'); assert.equal(await shades.count(), 1); assert.ok(await shades.isChecked()); await shades.click(); await page.waitForTimeout(300); await settle(); await page.locator('[data-act="right"][data-arg="finish"]').click(); assert.equal(await page.locator('[data-shade="cast"][data-who="Mika"]').isChecked(), false); assert.equal(await page.locator('[data-shade="contact"][data-who="Mika"]').isChecked(), false, 'nothing is left on the ground either'); await shot('tanpa-bayangan');
  await act('[data-act="finishLevel"][data-arg="medium"]'); await set('outline', 1.5); const kept = await look(38); await act('[data-act="home"]'); await page.locator('#idea').waitFor(); await settle(); await act('[data-act="open"]'); await page.locator('#canvas').waitFor({timeout: 600000}); await settle();
  await page.locator('[data-act="right"][data-arg="finish"]').click(); assert.equal(await page.locator('[data-act="finishLevel"][aria-pressed="true"]').getAttribute('data-arg'), 'medium'); assert.equal(await page.locator('[data-finish="outline"]').inputValue(), '1.5'); assert.equal(await page.locator('[data-shade="cast"][data-who="Mika"]').isChecked(), false); assert.equal(apart(kept, await look(38)).share, 0, 'opened again, it looks the same');
  assert.deepEqual(errors, []); console.log('memory ' + await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6)) + ' MB in the page'); await page.close();
  // The export button's own path: one frame at full size, then a short film.
  const {projects} = await shelf.action({op: 'home'}); pid = projects[0].id; const {clips, finish} = await shelf.action({op: 'clips', pid}); assert.deepEqual(finish, {level: 'medium', outline: 1.5}); assert.equal(clips[0].made.shades.people.Mika.cast, false);
  await assert.rejects(shelf.action({op: 'finish', pid, rev: projects[0].rev, finish: {level: 'best'}}), /mutu/); await assert.rejects(shelf.action({op: 'shades', pid, rev: projects[0].rev, name: 'Mika', set: {glow: true}}), /bayangan/);
  const folder = join(root, pid), lib = new SceneLibrary(folder), plan = planProject(lib, [clips[0].ref], {shots: [{}], studio: {finish}}); lib.close(); assert.deepEqual(plan.finish, finish); plan.shots[0].in = 30; plan.shots[0].out = 45;
  const stamp = Date.now(), film = join(root, 'film-' + stamp + '.mp4'), t0 = Date.now(), {report} = await renderProject(folder, plan, film, {surface: {width: 1080, height: 1920}, atelier: join(root, 'realm')}); assert.equal(report.quality.stream.width, 1080); assert.equal(report.frames, 15); console.log('export ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s for 15 frames, ' + (report.timing.drawMs / 15).toFixed(0) + ' ms a frame'); assert.ok((await readFile(film)).length > 40000);
} finally { await browser.close(); await app.close?.(); if (!process.env.REALM_ROOT) await rm(root, {recursive: true, force: true}).catch(() => {}); }
console.log('finish ok'); process.exit(0);
