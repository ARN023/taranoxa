// A story in the studio: its people and places are found while it is typed, they stay the same in
// every style, unclear words are shown before the export, and the finished film plays inside the page.
import assert from 'node:assert/strict';
import {mkdtemp, rm, mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {chromium} from 'playwright-core';
import {browserPath, canvasFlags} from '../tools/canvas-render.mjs';
import {startWorkbench} from '../workbench/server.mjs';

const shots = process.argv[2] ? resolve(process.argv[2]) : null;
if (shots) await mkdir(shots, {recursive: true});
const root = await mkdtemp(join(tmpdir(), 'taranoxa-story-')), app = await startWorkbench({root});
const browser = await chromium.launch({executablePath: browserPath(), args: canvasFlags});
const tale = 'Sore itu, Haru berlari ke minimarket.\nHaru: Satu onigiri, Kek!\nKakek: Kembaliannya lima menit, ya.\nHaru: Hah?!\nTiba-tiba, Haru berdiri lagi di jalan sakura.\nPagi berikutnya, Mika berlari ke minimarket.\nMika: Satu onigiri, Kek!\nMika pergi ke planetarium.';
try {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}, acceptDownloads: true}), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const settle = () => page.waitForFunction(() => !document.body.hasAttribute('aria-busy'), null, {timeout: 120000}), act = async s => { await page.locator(s).first().click(); await settle(); }, shot = async n => { if (shots) await page.screenshot({path: join(shots, n + '.png')}); };
  await page.goto(app.studio); await page.locator('#idea').waitFor(); await settle();

  // While it is typed: who plays, where, how long, and what nobody knows.
  await act('[data-act="pickStyle"][data-arg="kartun"]');
  await page.locator('#idea').fill(tale); await page.waitForFunction(() => document.querySelectorAll('.person.found').length === 3, null, {timeout: 30000});
  assert.deepEqual(await page.locator('.person.found b').allTextContents(), ['Haru', 'Kakek', 'Mika']);
  const reading = await page.locator('.reading').innerText(); assert.match(reading, /Minimarket/); assert.match(reading, /Jalan sakura/); assert.match(reading, /planetarium/); assert.match(reading, /adegan, sekitar \d+ detik/);
  assert.equal(await page.locator('#idea').inputValue(), tale, 'reading leaves the text alone'); await shot('found');

  // One of them is changed by hand. The others still come along by themselves.
  await act('.person.found [data-act="editFound"]'); await page.locator('[data-tint="top"]').evaluate(e => { e.value = '#c0392b'; e.dispatchEvent(new Event('change', {bubbles: true})); }); await settle(); await act('[data-act="useCast"]');
  await page.waitForFunction(() => document.querySelectorAll('.person.found').length === 2 && document.querySelectorAll('.person:not(.found)').length === 1, null, {timeout: 30000});
  await act('[data-act="create"]'); await page.locator('#canvas').waitFor(); await settle();
  const story = () => page.evaluate(() => S.data.clips.map(c => [c.made.spot, c.made.time, c.made.shot, c.made.speaker ?? '', c.made.actors.map(a => a.name + ':' + a.action).join('+'), c.caption]));
  const first = await story(); assert.deepEqual(await page.evaluate(() => S.data.cast.map(p => p.name)), ['Haru', 'Kakek', 'Mika']); assert.equal(await page.evaluate(() => S.data.cast[0].colors.top), '#c0392b');
  assert(first.some(c => c[0] === 'store' && c[1] === 'sore') && first.some(c => c[0] === 'sakura') && first.some(c => c[0] === 'store' && c[1] === 'pagi')); await shot('editor');

  // Another style and back: the same places, hours, people, shots and words.
  await act('nav [data-arg="cast"]'); await act('[data-act="restyleAll"][data-arg="kertas"]'); assert.deepEqual(await story(), first); assert.equal(await page.evaluate(() => S.data.style), 'kertas');
  await act('[data-act="restyleAll"][data-arg="kartun"]'); assert.deepEqual(await story(), first);

  // Before the export the page says what it did not understand, and leads there.
  await act('[data-act="export"]'); const doubts = page.locator('.checks li'); assert.match(await doubts.first().innerText(), /planetarium/); await shot('checks'); await doubts.first().locator('button').click(); assert.equal(await page.locator('#modal[open]').count(), 0);
  assert.match((await story())[await page.evaluate(() => S.selected)][5], /planetarium/);

  // The preview fills the screen. Space and arrows work there as they do outside.
  await page.locator('#scrub').fill('40'); await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('f'); await page.waitForFunction(() => document.fullscreenElement?.classList.contains('stage')); await page.waitForFunction(() => document.querySelector('#canvas').width === 720);
  await page.keyboard.press('ArrowRight'); assert.equal(await page.locator('#scrub').inputValue(), '41'); await page.keyboard.press(' '); await page.waitForFunction(() => S.playing && S.frame > 50, null, {timeout: 60000}); await page.keyboard.press(' '); await page.waitForFunction(() => !S.playing); await shot('fullscreen');
  await page.keyboard.press('f'); await page.waitForFunction(() => !document.fullscreenElement); await page.waitForFunction(() => document.querySelector('#canvas').width === 405, null, {timeout: 10000}); // the light preview is back
  assert.equal(await page.locator('.transport').isVisible(), true);

  // A short film is exported and watched here, with its sound.
  await page.evaluate(() => goHome()); await settle(); await page.locator('#idea').fill('Budi melihat kucing di taman. Kucing itu melompat senang.'); await page.waitForTimeout(900); await act('[data-act="create"]'); await page.locator('#canvas').waitFor(); await settle(); const long = await page.evaluate(() => S.total / 30);
  await act('[data-act="export"]'); assert.equal(await page.locator('.checks').count(), 0, 'nothing to check'); await act('[data-act="render"]'); await page.locator('[data-act="watch"]').waitFor({timeout: 300000}); await act('[data-act="watch"]');
  const film = page.locator('#film'); await page.waitForFunction(() => { const v = document.querySelector('#film'); return v?.readyState >= 2 && v.currentTime > .3; }, null, {timeout: 60000});
  const facts = await film.evaluate(v => ({long: v.duration, wide: v.videoWidth, high: v.videoHeight, sound: v.webkitAudioDecodedByteCount > 0, muted: v.muted})); assert(Math.abs(facts.long - long) < .2, facts.long + ' against ' + long); assert.deepEqual([facts.wide, facts.high, facts.sound, facts.muted], [1080, 1920, true, false]); await shot('watch');
  await film.evaluate(v => { v.pause(); v.currentTime = 1; }); await page.locator('#modal-title').click(); await page.keyboard.press('ArrowRight'); assert(Math.abs(await film.evaluate(v => v.currentTime) - 3) < .05, 'arrows jump two seconds'); await page.keyboard.press(' '); await page.waitForFunction(() => !document.querySelector('#film').paused); await page.keyboard.press(' '); await page.waitForFunction(() => document.querySelector('#film').paused);
  await act('[data-act="viewSize"][data-arg="phone"]'); assert((await film.boundingBox()).width <= 392); await shot('phone'); await page.locator('#modal-title').click(); await page.keyboard.press('f'); await page.waitForFunction(() => document.fullscreenElement?.id === 'film'); await page.evaluate(() => document.exitFullscreen());
  await act('#modal [data-act="close"]'); await page.waitForFunction(() => shown === '', null, {timeout: 5000}); // the film is let go when the player closes
  await act('[data-act="queue"]'); await page.locator('[data-act="watch"]').waitFor(); await act('#modal [data-act="close"]');
  assert.deepEqual(errors, []); console.log('A story keeps its people and places in every style, and the film plays in the studio.');
} finally { await browser.close(); await app.close?.(); await rm(root, {recursive: true, force: true}).catch(() => {}); }
