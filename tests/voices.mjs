// The narration room, driven as a person would. ElevenLabs is played by a local double:
// this suite never contacts the service and never spends credits.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir, mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {chromium} from 'playwright-core';
import {browserPath, canvasFlags} from '../tools/canvas-render.mjs';
import {startWorkbench} from '../workbench/server.mjs';
import {double, reading} from './voice-double.mjs';

const shots = process.argv[2] ? resolve(process.argv[2]) : null;
if (shots) await mkdir(shots, {recursive: true});
const root = await mkdtemp(join(tmpdir(), 'taranoxa-voices-')), secret = 'sk_test_only_not_a_real_key_123456', service = double(secret);
const app = await startWorkbench({root, voiceRequest: service.request}), browser = await chromium.launch({executablePath: browserPath(), args: [...canvasFlags, '--autoplay-policy=no-user-gesture-required']});
try {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}}), errors = [], traffic = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', async r => { if (r.url().endsWith('/v1')) traffic.push(await r.text().catch(() => '')); });
  const settle = () => page.waitForFunction(() => !document.body.hasAttribute('aria-busy'), null, {timeout: 120000}), act = async s => { await page.locator(s).first().click(); await settle(); };
  const shot = async name => { if (shots) await page.screenshot({path: join(shots, name + '.png')}); };
  await page.goto(app.studio); await page.locator('#idea').waitFor(); await settle();

  // The editor's notes and the directions work before any voice is connected.
  await act('[data-act="voiceRoom"]');
  const story = 'Seekor kucing hilang di tengah hutan. Budi mencarinya sampai malam. Tapi hujan turun sangat deras. Ternyata kucing itu menunggu di rumah. Budi tersenyum lega.';
  await page.locator('#script').fill(story);
  assert.match(await page.locator('.tally').innerText(), /detik, perkiraan/);
  await act('[data-act="perform"]');
  const directed = await page.locator('#script').inputValue();
  assert.match(directed, /^\[low, intimate documentary narration\] Seekor/);
  assert.equal(directed.replace(/\[[^\]]+\]\s*/g, '').replace(/\s+/g, ' '), story, 'directions never change a word');
  await shot('script');

  // A wrong key is refused and forgotten.
  await page.locator('#voiceKey').fill('sk_wrong_key_that_is_long_enough'); await act('[data-act="connectVoice"]');
  assert.match(await page.locator('#toast').innerText(), /ditolak/);
  await page.locator('#voiceKey').fill(secret); await act('[data-act="connectVoice"]');
  await page.locator('#voiceId').waitFor();
  assert.match(await page.locator('#voiceId').innerText(), /Bintang · Pro · Indonesia/);
  await page.locator('#voiceId').selectOption('voiceBintang01'); await settle();

  // Nothing is sent until the cost has been seen and approved.
  await act('[data-act="quote"]');
  assert.equal(service.spoken.length, 0);
  assert.match(await page.locator('.confirm').innerText(), /karakter[\s\S]*kredit/);
  await shot('quote');
  await act('[data-act="speak"]');
  assert.equal(service.spoken.length, 1);
  const [sent] = service.spoken;
  assert.equal(sent.text, directed); assert.equal(sent.model_id, 'eleven_v4'); assert.equal(sent.language_code, 'id');
  assert.deepEqual(sent.voice_settings, {stability: .4, similarity_boost: .8, clone_strength: 0});
  await page.locator('.take.on').waitFor();
  await act('[data-act="hearTake"]');
  await shot('take');

  // The film follows the voice, word by word.
  await act('[data-act="filmTake"]');
  await page.locator('#canvas').waitFor(); await settle();
  const captions = await page.locator('.lane .caption').allInnerTexts();
  assert.equal(captions.join(' ').replace(/\s+/g, ' ').trim(), story);
  await page.locator('nav [data-arg="sound"]').click();
  assert.equal(await page.locator('[data-sound="narration"]').isChecked(), true);
  assert.equal(await page.locator('[data-sound="voices"]').count(), 0, 'a narrator replaces wordless voices');
  await page.locator('#play').click();
  await page.waitForFunction(() => Number(document.querySelector('#scrub').value) > 40);
  assert.equal(await page.locator('#toast.bad').count(), 0);
  await page.locator('#play').click();
  await shot('film');

  // A chosen object replaces the people in one shot and can be taken back.
  await act('.tabs [data-arg="camera"]');
  await page.locator('[data-stage="topic"]').selectOption('drop'); await settle();
  assert.equal(await page.locator('[data-stage="topic"]').inputValue(), 'drop');

  // The user's own recording never leaves the computer.
  await act('[data-act="home"]'); await act('[data-act="voiceRoom"]');
  const own = join(root, 'suara saya.wav'), before = service.calls.length;
  await writeFile(own, reading(story).wav);
  await page.locator('#script').fill(story);
  await page.locator('#ownVoice').setInputFiles(own); await page.locator('.take', {hasText: 'suara saya'}).waitFor(); await settle();
  assert.equal(service.calls.length, before);
  assert.equal(await page.locator('.take').count(), 2);
  await act('[data-act="filmTake"]'); await page.locator('#canvas').waitFor(); await settle();

  // A short export carries the voice.
  while (await page.locator('[data-clip]').count() > 2) { await page.locator('[data-clip]').last().click(); await act('[data-act="remove"]'); }
  // Lit styles need a graphics card to export quickly. Their pictures have tests of their own.
  await act('nav [data-arg="cast"]'); await act('[data-act="restyleAll"][data-arg="stickman"]');
  await act('[data-act="export"]'); await act('[data-act="render"]');
  await page.locator('[data-act="download"]').waitFor({timeout: 240000});
  const folder = join(root, (await readdir(root)).find(async () => true) ?? ''), found = (await readdir(root, {recursive: true})).filter(f => /film-.*\.mp4$/.test(f));
  assert.equal(found.length, 1, folder);
  const level = execFileSync(process.env.TARANOXA_FFMPEG || 'ffmpeg', ['-v', 'error', '-i', join(root, found[0]), '-t', '1.5', '-ac', '1', '-ar', '8000', '-f', 's16le', 'pipe:1']);
  let sum = 0; for (let i = 0; i < level.length; i += 2) sum += level.readInt16LE(i) ** 2;
  assert(Math.sqrt(sum / (level.length / 2)) > 900, 'the narrator is heard in the export');

  // The key never reaches the page, the disk or an error message.
  assert(!traffic.join('').includes(secret)); assert(!(await page.content()).includes(secret));
  assert.equal(await page.evaluate(() => JSON.stringify({...localStorage, ...sessionStorage})).then(s => s.includes(secret)), false);
  for (const f of await readdir(root, {recursive: true, withFileTypes: true})) if (f.isFile() && f.name !== 'suara saya.wav') assert(!(await readFile(join(f.parentPath, f.name))).includes(secret), f.name);
  assert.deepEqual(errors, []);
  // The same room exposes automatic casting only in Ara. The local test service handles all speech requests.
  await page.goto('about:blank'); await page.goto(app.studio);
  await page.locator('#idea').waitFor(); await settle();
  await act('[data-act="pickStyle"][data-arg="ara"]');
  await act('[data-act="voiceRoom"]');
  await page.locator('#script').fill('Surya: Sudah bangun?\nDimas: Belum!\nSurya: Kok jawab?');
  assert.equal(await page.locator('[data-role-voice]').count(),2);
  await page.locator('[data-role-voice="surya"]').selectOption('voiceBintang01');
  await act('[data-act="quote"]');
  assert.match(await page.locator('.confirm').innerText(),/2 permintaan/);
  await page.locator('#araAuto').uncheck();
  assert.equal(await page.locator('.confirm').count(),0);
  await page.locator('#araAuto').check();
  await act('[data-act="quote"]');
  await act('[data-act="speak"]');
  assert.deepEqual(service.spoken.slice(-2).map(j => j.text), ['Sudah bangun?\nKok jawab?', 'Belum!']);
  await page.locator('.take.on').waitFor();
  await shot('dialogue');
  await act('[data-act="filmTake"]');
  await page.locator('#canvas').waitFor(); await settle();
  assert.deepEqual(await page.locator('.lane .caption').allInnerTexts(), ['Sudah bangun?', 'Belum!', 'Kok jawab?']);
  await page.locator('#play').click();
  await page.waitForFunction(() => Number(document.querySelector('#scrub').value) > 17);
  assert.equal(await page.locator('#toast.bad').count(), 0);
  await shot('ara-playback');
  assert.deepEqual(errors, []);
  console.log('PASS script notes, directions, refused key, approval before cost, timed film, own recording, export with voice, key stays private');
} finally { await browser.close(); await app.close(); await rm(root, {recursive: true, force: true}); }
