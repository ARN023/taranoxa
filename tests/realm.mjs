// Negeri Kabut in the studio, driven as a person would: a short play becomes a timeline, the
// people are sewn, the preview shows them, and the exporter draws a full-size frame.
import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {chromium} from 'playwright-core';
import {browserPath, canvasFlags} from '../tools/canvas-render.mjs';
import {renderProject} from '../tools/project-render.mjs';
import {SceneLibrary} from '../src/scene/library.js';
import {catalog} from '../workbench/catalog.mjs';
import {startWorkbench} from '../workbench/server.mjs';
import {planProject} from '../workbench/timeline.mjs';

const shots = process.argv[2] ? resolve(process.argv[2]) : null;
if (shots) await mkdir(shots, {recursive: true});
const root = process.env.REALM_ROOT ?? await mkdtemp(join(tmpdir(), 'taranoxa-realm-')), app = await startWorkbench({root}), browser = await chromium.launch({executablePath: browserPath(), args: canvasFlags});
try {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}}), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const settle = () => page.waitForFunction(() => !document.body.hasAttribute('aria-busy') && !document.querySelector('#ready'), null, {timeout: 600000}), act = async selector => { await page.locator(selector).first().click(); await settle(); }, shot = async name => { if (shots) await page.screenshot({path: join(shots, name + '.png')}); };
  await page.goto(app.studio); await page.locator('#idea').waitFor(); await settle();
  // The gallery shows photographs, so nobody has to be sewn before a choice is made.
  assert.match(await page.locator('[data-act="pickStyle"][data-arg="kabut"] img').getAttribute('src'), /^\/press\/realm\/style\.jpg$/);
  await act('[data-act="pickStyle"][data-arg="kabut"]'); await shot('gaya');
  await page.locator('#idea').fill('Penjaga: Berhenti! Siapa yang mengutusmu? [MISI BARU | Lewati Gerbang]\nPengembara: Ibu.');
  const told = []; await page.exposeFunction('heard', t => told.push(t)); await page.evaluate(() => new MutationObserver(() => { const box = document.querySelector('#ready'); if (box) window.heard(box.textContent); }).observe(document.body, {childList: true, subtree: true, characterData: true}));
  const began = Date.now(); await act('[data-act="create"]'); await page.locator('#canvas').waitFor({timeout: 600000}); await settle(); console.log('ready in ' + Math.round((Date.now() - began) / 1000) + ' s');
  assert.ok(told.some(t => /Menyiapkan pemain/.test(t)), 'the wait is explained');
  assert.ok(await page.locator('[data-clip]').count() >= 3);
  const look = at => page.evaluate(async at => { const s = document.querySelector('#scrub'); s.value = at; s.dispatchEvent(new Event('input', {bubbles: true})); await new Promise(requestAnimationFrame); const c = document.querySelector('#canvas'), t = document.createElement('canvas'); t.width = 24; t.height = 40; const g = t.getContext('2d'); g.drawImage(c, 0, 0, 24, 40); const d = [...g.getImageData(0, 0, 24, 40).data].filter((_, i) => i % 4 < 3); return {url: c.toDataURL('image/jpeg', .6), mean: d.reduce((a, b) => a + b) / d.length, spread: Math.max(...d) - Math.min(...d)}; }, at);
  const [first, later, again] = [await look(30), await look(110), await look(30)]; await shot('penyunting');
  assert.ok(first.mean > 12 && first.spread > 90, 'someone is in the picture'); assert.notEqual(first.url, later.url); assert.equal(first.url, again.url, 'the same moment is drawn the same way');
  // One shot can be changed without sewing anyone again.
  const pace = await page.evaluate(async () => { const s = document.querySelector('#scrub'), t = performance.now(); for (let i = 31; i < 51; i++) { s.value = i; s.dispatchEvent(new Event('input', {bubbles: true})); } document.querySelector('#canvas').getContext('2d').getImageData(0, 0, 1, 1); return (performance.now() - t) / 20; }); console.log('preview ' + pace.toFixed(0) + ' ms a frame');
  await page.locator('[data-act="right"][data-arg="actor"]').click(); const before = told.length; await page.locator('[data-stage="action:0"]').selectOption('wave'); await settle(); await page.waitForTimeout(1500); await settle(); assert.ok(told.slice(before).every(t => !/dari [5-9]/.test(t)));
  assert.deepEqual(errors, []);
  await shot('wajah');
  // The modern city: a described person and a described place, both shuffled from the panel.
  await act('[data-act="home"]'); await page.locator('#idea').waitFor(); await settle(); await act('[data-act="pickStyle"][data-arg="kini"]'); await page.locator('#idea').fill('Sore itu Ani menunggu di stasiun.'); await act('[data-act="create"]'); await page.locator('#canvas').waitFor({timeout: 600000}); await settle();
  await page.locator('[data-act="right"][data-arg="actor"]').click(); const idle = async () => { await page.waitForTimeout(900); await settle(); }, plain = await look(40); assert.ok(plain.spread > 90, 'someone is in the picture'); assert.equal(await page.locator('[data-dress="sex"]').first().inputValue(), 'f', 'Ani is played by a woman');
  // The shuffle is a real one, so the new haircut must differ from whatever it gave.
  await page.locator('[data-act="reroll"]').first().click(); await idle(); const other = await look(40); assert.notEqual(other.url, plain.url, 'someone new'); await shot('orang-baru');
  await page.locator('[data-act="redecorate"]').click(); await idle(); const moved = await look(40); assert.notEqual(moved.url, other.url, 'a new station'); const cuts = page.locator('[data-dress="cut"]').first(), cut = await cuts.inputValue() === 'bob' ? 'pony' : 'bob'; await cuts.selectOption(cut); await idle(); assert.notEqual((await look(40)).url, moved.url, 'a new haircut');
  assert.equal(await page.locator('[data-dress="cut"]').first().inputValue(), cut); assert.deepEqual(errors, []); await shot('tempat-baru');
  // The share of neighbouring pixels that are the same: a drawn picture is made of flat patches.
  const flat = () => page.evaluate(() => { const c = document.querySelector('#canvas'), {width: w, height: h} = c, t = document.createElement('canvas'); t.width = w; t.height = h; const g = t.getContext('2d'); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, w, h).data; let same = 0, all = 0; for (let y = h * .1 | 0; y < h * .9; y += 3) for (let x = w * .15 | 0; x < w * .85; x++) { const i = (y * w + x) * 4; all++; if (Math.max(Math.abs(d[i] - d[i + 4]), Math.abs(d[i + 1] - d[i + 5]), Math.abs(d[i + 2] - d[i + 6])) <= 2) same++; } return same / all; }), lit = await flat();
  // The gentle town: a painted face and a comic sign, drawn in flat colours, in a place with its own name.
  await act('[data-act="home"]'); await page.locator('#idea').waitFor(); await settle(); assert.ok(await page.locator('[data-act="pickStyle"][data-arg="imut"] img').evaluate(i => i.naturalWidth > 100)); await act('[data-act="pickStyle"][data-arg="imut"]'); await page.locator('#idea').fill('Mika: Lho, bayanganku hilang?!'); await act('[data-act="create"]'); await page.locator('#canvas').waitFor({timeout: 600000}); await settle();
  const calm = await look(18), shocked = await look(38); assert.ok(shocked.mean > 40 && shocked.spread > 90, 'someone is in the picture'); assert.notEqual(calm.url, shocked.url); const drawn = await flat(); console.log('flat patches', lit.toFixed(2), drawn.toFixed(2)); assert.ok(drawn > .62 && drawn > lit + .05, 'drawn in flat colours ' + drawn); await page.locator('[data-act="right"][data-arg="actor"]').click(); assert.equal(await page.locator('[data-stage="air"]').inputValue(), 'blossom'); await look(38); await shot('kota-sakura'); assert.deepEqual(errors, []);
  await page.close();
  // The same path as the export button, for one frame at full size.
  const shelf = catalog(root, async () => ({}), () => {}, () => ({})), made = await shelf.action({op: 'narrate', text: 'Pengembara: Ibu.', style: 'kabut', ratio: '9:16', look: 'ochre', cast: [], format: 'none'}), pid = made.id ?? made.pid, {clips} = await shelf.action({op: 'clips', pid}), folder = join(root, pid), lib = new SceneLibrary(folder), plan = planProject(lib, [clips[0].ref], null); lib.close();
  const still = join(root, 'satu-' + Date.now() + '.png'); await renderProject(folder, plan, still, {frame: 40, surface: {width: 1080, height: 1920}, atelier: join(root, 'realm')});
  const png = await readFile(still); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920]); assert.ok(png.length > 900000, 'a full picture, ' + png.length);
} finally { await browser.close(); await app.close?.(); if (!process.env.REALM_ROOT) await rm(root, {recursive: true, force: true}).catch(() => {}); }
console.log('realm studio ok'); process.exit(0);
