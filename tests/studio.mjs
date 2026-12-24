// The studio from narration to a 1080x1920 MP4, driven as a person would.
import assert from 'node:assert/strict';
import {mkdtemp, rm, mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';
import {browserPath, canvasFlags} from '../tools/canvas-render.mjs';
import {startWorkbench} from '../workbench/server.mjs';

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
  assert.equal(await clips().count(), 3);
  assert.equal(await page.locator('.frame').getAttribute('data-ratio'), '9:16');
  assert.equal(await page.locator('.safe').count(), 1);
  await page.locator('#scrub').fill('60');
  const first = await pixels();
  await shot('editor');

  // Playback advances and can be paused.
  await page.locator('#play').click();
  await page.waitForFunction(() => Number(document.querySelector('#scrub').value) > 70);
  await page.locator('#play').click();

  // Lens and easing create new scene revisions that can be undone.
  await page.locator('#scrub').fill('60');
  await act('.tabs [data-arg="lens"]');
  await act('[data-act="preset"][data-arg="film"]');
  assert.equal(await page.locator('[data-lens="grain"]').inputValue(), '0.18');
  await act('[data-act="undo"]');
  assert.equal(await page.locator('[data-lens="grain"]').inputValue(), '0');
  assert.equal(await pixels(), first, 'undo restores the exact frame');
  await act('[data-act="redo"]');
  await act('.tabs [data-arg="motion"]');
  await act('[data-act="ease"][data-arg="spring"]');
  assert.equal(await page.locator('.motion text').textContent(), 'spring');
  await shot('motion');

  // Split, delete, undo, trim by dragging, reorder, dissolve.
  const before = await total();
  await page.locator('#scrub').fill('40');
  await act('[data-act="split"]');
  assert.equal(await clips().count(), 4);
  assert.equal((await total()).split('·')[1], before.split('·')[1], 'splitting keeps the length');
  await act('[data-act="remove"]');
  assert.equal(await clips().count(), 3);
  await act('[data-act="undo"]');
  assert.equal(await clips().count(), 4);
  await act('[data-act="undo"]');
  assert.equal(await clips().count(), 3);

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
  assert.deepEqual(await names(), [order[1], order[0], order[2]]);
  const join1 = page.locator('.join').first();
  assert.equal(await join1.getAttribute('aria-pressed'), 'true');
  await join1.click(); await settle();
  assert.equal(await page.locator('.join').first().getAttribute('aria-pressed'), 'false');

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
  assert.equal(await clips().count(), 4);
  await act('nav [data-arg="script"]');
  await page.locator('#more').fill('Laut menyimpan banyak rahasia.');
  await act('[data-act="append"]');
  assert.equal(await clips().count(), 5);
  await shot('timeline');

  // A PNG card joins the timeline, draws in the preview and refuses 3D-only controls.
  const card = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
    const g = c.getContext('2d'); g.fillStyle = '#2a9d8f'; g.fillRect(0, 0, 1280, 720);
    return c.toDataURL('image/png').split(',')[1];
  });
  await act('nav [data-arg="media"]');
  await page.locator('#upload').setInputFiles({name: 'card.png', mimeType: 'image/png', buffer: Buffer.from(card, 'base64')});
  await page.waitForFunction(() => document.querySelectorAll('[data-clip]').length === 6, null, {timeout: 30000});
  await settle();
  await clips().nth(5).locator('span').click();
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
  await page.locator('#sound').check();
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
  assert.equal(await page.locator('.card.face').count(), 48);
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
  await page.locator('#scrub').fill('100');
  const drawn = await pixels();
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
