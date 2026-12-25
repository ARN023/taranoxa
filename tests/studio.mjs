// The studio from narration to a 1080x1920 MP4, driven as a person would.
import assert from 'node:assert/strict';
import {mkdtemp, rm, mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';
import {browserPath, canvasFlags} from '../tools/canvas-render.mjs';
import {characters} from '../workbench/cast.mjs';
import {startWorkbench} from '../workbench/server.mjs';
import {transitions} from '../src/scene/transition.js';

const shots = process.argv[2] ? resolve(process.argv[2]) : null;
if (shots) await mkdir(shots, {recursive: true});
const root = await mkdtemp(join(tmpdir(), 'taranoxa-studio-'));
const app = await startWorkbench({root});
const browser = await chromium.launch({executablePath: browserPath(), args: canvasFlags});
try {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}, acceptDownloads: true});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const settle = () => page.waitForFunction(() => !document.body.hasAttribute('aria-busy'), null, {timeout: 120000});
  const shot = async name => { if (shots) await page.screenshot({path: join(shots, name + '.png')}); };
  const clips = () => page.locator('[data-clip]');
  const total = () => page.locator('.tools span.muted').first().innerText();
  const pixels = () => page.locator('#canvas').evaluate(c => c.toDataURL());
  const act = async selector => { await page.locator(selector).first().click(); await settle(); };

  await page.goto(app.studio);
  await page.locator('#idea').waitFor();
  await settle();
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.evaluate(() => document.fonts.check('700 20px "Space Grotesk"') && document.fonts.check('500 14px "Plus Jakarta Sans"')), true);
  await shot('home');

  await page.locator('#idea').fill('Saturnus punya cincin dari es dan batu. Internet menghubungkan jutaan komputer. Kamu pasti bisa memulainya.');
  await act('[data-act="create"]');
  await page.locator('#canvas').waitFor();
  const opening = await clips().count();
  assert(opening > 3, 'sentences are divided into shots');
  assert.equal(await page.locator('.frame').getAttribute('data-ratio'), '9:16');
  assert.equal(await page.locator('.safe').count(), 1);
  await page.locator('#scrub').fill('20');
  const first = await pixels();
  await shot('editor');

  // Playback advances with its sound and can be paused.
  await page.locator('#play').click();
  await page.waitForFunction(() => Number(document.querySelector('#scrub').value) > 70);
  assert.equal(await page.locator('#toast.bad').count(), 0);
  await page.locator('#play').click();

  // Lens and easing create new scene revisions that can be undone.
  await page.locator('#scrub').fill('20');
  await act('.tabs [data-arg="lens"]');
  const grain = await page.locator('[data-lens="grain"]').inputValue();
  assert.notEqual(grain, '0.18');
  await act('[data-act="preset"][data-arg="film"]');
  assert.equal(await page.locator('[data-lens="grain"]').inputValue(), '0.18');
  await act('[data-act="undo"]');
  assert.equal(await page.locator('[data-lens="grain"]').inputValue(), grain);
  assert.equal(await pixels(), first, 'undo restores the exact frame');
  await act('[data-act="redo"]');
  await act('.tabs [data-arg="motion"]');
  await act('[data-act="ease"][data-arg="spring"]');
  assert.equal(await page.locator('.motion text').textContent(), 'spring');
  await shot('motion');

  // Split, delete, undo, trim by dragging, reorder, dissolve.
  const before = await total();
  await page.locator('#scrub').fill('20');
  await act('[data-act="split"]');
  assert.equal(await clips().count(), opening + 1);
  assert.equal((await total()).split('·')[1], before.split('·')[1], 'splitting keeps the length');
  await act('[data-act="remove"]');
  assert.equal(await clips().count(), opening);
  await act('[data-act="undo"]');
  assert.equal(await clips().count(), opening + 1);
  await act('[data-act="undo"]');
  assert.equal(await clips().count(), opening);

  const drag = async (locator, dx) => {
    const box = await locator.boundingBox(), x = box.x + box.width / 2, y = box.y + 8;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y, {steps: 6}); await page.mouse.up();
    await page.waitForTimeout(50); await settle();
  };
  const width = async i => (await clips().nth(i).boundingBox()).width;
  const full = await width(2);
  await drag(clips().nth(2).locator('.trim.r'), -full / 3);
  assert((await width(2)) < full * .9, 'trim shortens the clip');
  const names = async () => clips().evaluateAll(list => list.map(el => el.getAttribute('aria-label').replace(/^Klip \d+: /, '')));
  const order = await names();
  await drag(clips().nth(0).locator('span'), (await width(0) + await width(1)) / 2 + 12);
  assert.deepEqual((await names()).slice(0, 3), [order[1], order[0], order[2]]);
  const join1 = page.locator('.join').first();
  const joined = await join1.getAttribute('aria-pressed');
  await join1.click(); await settle();
  assert.notEqual(await page.locator('.join').first().getAttribute('aria-pressed'), joined);
  await clips().nth(1).locator('span').click();
  await act('.tabs [data-arg="clip"]');
  await page.locator('#via').selectOption('whip');
  await page.waitForTimeout(50); await settle();
  assert.equal(await page.locator('#via').inputValue(), 'whip');

  // Every transition starts on the outgoing picture and ends on the incoming one.
  const ends = await page.evaluate(ids => {
    const make = color => { const c = document.createElement('canvas'); c.width = 90; c.height = 160; const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, 90, 160); return c; };
    const at = (via, p) => { const c = make('#ff0000'); window.Taranoxa.mixFrame(c, make('#0000ff'), p, via); const [r,, b] = c.getContext('2d').getImageData(45, 70, 1, 1).data; return [r, b]; };
    return [...ids, undefined].map(via => [via, at(via, .0004), at(via, .9996)]);
  }, transitions);
  for (const [via, [r0, b0], [r1, b1]] of ends) assert(r0 > 200 && b0 < 60 && b1 > 200 && r1 < 60, via + ' ' + [r0, b0, r1, b1]);

  // Text and duration go through the ordinary inspector fields.
  await clips().nth(0).locator('span').click();
  await act('.tabs [data-arg="clip"]');
  const text = page.locator('#right textarea').first();
  await text.fill('Teks sudah diganti.');
  await text.dispatchEvent('change');
  await page.waitForTimeout(50); await settle();
  assert.equal(await page.locator('#right textarea').first().inputValue(), 'Teks sudah diganti.');

  // Templates and examples append to the same timeline.
  await act('nav [data-arg="sample"]');
  await act('[data-act="starter"][data-arg="meridian"]');
  assert.equal(await clips().count(), opening + 1);
  await act('nav [data-arg="script"]');
  await page.locator('#more').fill('Laut menyimpan banyak rahasia.');
  await act('[data-act="append"]');
  const all = await clips().count();
  assert(all > opening + 1);
  await shot('timeline');

  // A PNG card joins the timeline, draws in the preview and refuses 3D-only controls.
  const card = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
    const g = c.getContext('2d'); g.fillStyle = '#2a9d8f'; g.fillRect(0, 0, 1280, 720);
    return c.toDataURL('image/png').split(',')[1];
  });
  await act('nav [data-arg="media"]');
  await page.locator('#upload').setInputFiles({name: 'card.png', mimeType: 'image/png', buffer: Buffer.from(card, 'base64')});
  await page.waitForFunction(n => document.querySelectorAll('[data-clip]').length === n, all + 1, {timeout: 30000});
  await settle();
  await clips().nth(all).locator('span').click();
  const middle = await page.locator('#canvas').evaluate(c => [...c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data]);
  assert(middle[1] > 100 && middle[0] < 100, 'card is drawn: ' + middle);
  await act('.tabs [data-arg="lens"]');
  assert.equal(await page.locator('[data-act="preset"]').count(), 0);
  await act('[data-act="remove"]');
  await act('nav [data-arg="script"]');

  // Ratios change the output shape without losing the timeline.
  await act('header [data-arg="1:1"]');
  assert.equal(await page.locator('.frame').getAttribute('data-ratio'), '1:1');
  assert.equal(await page.locator('[data-act="recompose"]').count(), 1);
  await act('header [data-arg="9:16"]');

  // Keep the export short: two narrated clips at 1080x1920.
  for (let n = await clips().count(); n > 2; n--) {
    await clips().nth(n - 1).locator('span').click();
    await act('[data-act="remove"]');
  }
  // Large words have one field for the whole line.
  await act('nav [data-arg="cast"]'); await act('[data-act="restyleAll"][data-arg="kota"]');
  await clips().nth(1).locator('span').click(); await act('.tabs [data-arg="clip"]');
  await page.locator('#line').fill('Kalimat besar ini baru.'); await page.locator('#line').dispatchEvent('change'); await page.waitForTimeout(50); await settle();
  assert.equal(await page.locator('#line').inputValue(), 'Kalimat besar ini baru.');
  // Lit styles need a graphics card to export quickly. Their pictures have tests of their own.
  await act('nav [data-arg="cast"]'); await act('[data-act="restyleAll"][data-arg="stickman"]');
  // One second each keeps the full-size render quick.
  for (const i of [0, 1]) {
    await clips().nth(i).locator('span').click();
    await act('.tabs [data-arg="clip"]');
    const seconds = page.locator('#right input[type="number"]').first();
    await seconds.fill('1');
    await seconds.dispatchEvent('change');
    await page.waitForTimeout(50); await settle();
  }
  assert.match(await total(), /2\.0 dtk/);
  await act('[data-act="export"]');
  await page.locator('#sheet [data-sound="voices"]').check();
  await act('[data-act="render"]');
  await page.locator('[data-act="download"]').waitFor({timeout: 480000});
  await shot('export');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-act="download"]').click()]);
  const file = join(root, 'download.mp4');
  await download.saveAs(file);
  const probe = JSON.parse(execFileSync(process.env.TARANOXA_FFPROBE || 'ffprobe',
    ['-v', 'error', '-show_streams', '-of', 'json', file], {encoding: 'utf8'}));
  const video = probe.streams.find(s => s.codec_type === 'video');
  assert.equal(video.width, 1080);
  assert.equal(video.height, 1920);
  assert.equal(video.codec_name, 'h264');
  assert(probe.streams.some(s => s.codec_type === 'audio'));
  await act('[data-act="close"]');

  // The project is listed on the home screen and the classic studio still opens.
  await act('header [data-act="home"]');
  assert.equal(await page.locator('[data-act="open"]').count(), 1);
  await shot('home-projects');

  // A story template brings its style and cast. Both can be swapped for every scene.
  await act('[data-act="template"][data-arg="stick-telat"]');
  assert.equal(await page.locator('.person').count(), 2);
  await act('[data-act="castDialog"]');
  assert.equal(await page.locator('.card.face').count(), characters.length);
  await act('[data-act="casting"][data-arg="base:cat"]');
  await page.locator('#person').fill('Mochi');
  await act('[data-act="savePersona"]');
  await act('[data-act="useCast"]');
  assert.equal(await page.locator('.person').count(), 3);
  await page.locator('#idea').fill('Budi tidur di rumah. Mochi menari di taman.');
  await page.locator('#format').selectOption('survive');
  await act('[data-act="create"]');
  assert.equal(await clips().count(), 2);
  await clips().nth(1).locator('span').click();
  await act('.tabs [data-arg="actor"]');
  assert.equal(await page.locator('[data-stage="action:0"]').inputValue(), 'dance');
  assert.equal(await page.locator('[data-stage="format"]').inputValue(), 'survive');
  assert.equal(await page.locator('[data-stage="mood:0"]').inputValue(), 'happy');
  await page.locator('#scrub').fill('100');
  const drawn = await pixels();
  await act('.tabs [data-arg="camera"]');
  await act('[data-act="camera"][data-arg="shot:close"]');
  assert.notEqual(await pixels(), drawn, 'a new shot size redraws the scene');
  assert.equal(await page.locator('[data-arg="shot:close"]').getAttribute('aria-pressed'), 'true');
  await shot('camera');
  await act('[data-act="undo"]');
  assert.equal(await pixels(), drawn);
  await act('.tabs [data-arg="actor"]');
  await act('nav [data-arg="cast"]');
  await act('[data-act="restyleAll"][data-arg="piksel"]');
  assert.notEqual(await pixels(), drawn);
  assert.equal(await page.locator('[data-stage="style"]').inputValue(), 'piksel');
  await page.locator('[data-stage="action:0"]').selectOption('run');
  await page.waitForTimeout(50); await settle();
  assert.equal(await page.locator('[data-stage="action:0"]').inputValue(), 'run');
  await shot('restyled');
  await act('[data-act="undo"]');
  await act('[data-act="undo"]');
  assert.equal(await pixels(), drawn, 'undo restores the first style');
  await act('header [data-act="home"]');
  await act('[data-act="castDialog"]');
  assert.equal(await page.locator('[data-act="casting"][data-arg^="mine:"]').count(), 1);
  await act('[data-act="close"]');
  await page.locator('a[href="/"]').click();
  await page.locator('[data-act="newStudio"]').click();
  await page.locator('#idea').waitFor();
  assert.deepEqual(errors, []);
  console.log('Studio: narration, timeline, lens, undo and 1080x1920 export passed');
} finally {
  await browser.close();
  await app.close();
  await rm(root, {recursive: true, force: true});
}
