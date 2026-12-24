// Run inside either the private tree or the isolated allowlist build.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {SceneLibrary} from '../src/scene/library.js';
import {adapt} from '../src/scene/bridge.js';
import {readJSON} from '../src/scene/files.js';
import {browserPath} from '../tools/canvas-render.mjs';

mkdirSync('output',{recursive:true});
const dir = mkdtempSync('output/canvas-');
console.log(dir);
const report = {node:process.version, platform:process.platform, scenes:[]};
const browser = await chromium.launch({executablePath:browserPath(), headless:true});
try {
  report.chromium = browser.version();
  for (const name of ['triangle','gears']) {
    const input = await readJSON('examples/' + name + '.scene.json');
    const pack = join(dir,name+'.tscene'), html = join(dir,name+'.html');
    const a = new SceneLibrary(join(dir,'A'),{create:true});
    try {
      a.add(name,input);
      await a.exportPack(name,pack);
    } finally {a.close();}
    const original = await SceneLibrary.importPack(join(dir,'B'),pack);
    assert.deepEqual(original.scene,input);
    const b = new SceneLibrary(join(dir,'B'));
    const page = await browser.newPage({offline:true, viewport:{width:1280,height:900},acceptDownloads:true});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if (/^https?:/.test(r.url())) errors.push('unexpected network request');});
    try {
      await b.render(original.ref,html,'interactive');
      await page.goto(pathToFileURL(resolve(html)).href);
      const value = () => page.locator('output').innerText();
      const initial = await value();
      assert.ok(await page.locator('#save').isDisabled());
      if (name === 'triangle') {
        const box = await page.locator('canvas').boundingBox();
        const move = (x,y) => page.mouse.move(box.x+x*box.width/1280, box.y+y*box.height/720);
        await move(326,189);
        await page.mouse.down();
        await move(419,304);
        await page.mouse.up();
        assert.match(await value(), /180°$/);
      } else {
        await page.locator('#driver').press('ArrowRight');
      }
      assert.notEqual(await value(),initial);
      const [download] = await Promise.all([page.waitForEvent('download'),page.locator('#save').click()]);
      const patch = await download.createReadStream();
      const chunks = [];
      for await (const chunk of patch) chunks.push(chunk);
      const delta = JSON.parse(Buffer.concat(chunks));
      const edited = b.adapt(original.ref,delta);
      assert.deepEqual(edited.scene,adapt(input,delta));
      assert.equal(edited.parent,original.revision);
      if (name === 'triangle') assert.ok(Math.abs(edited.scene.params.apexX-419)<2 && Math.abs(edited.scene.params.apexY-304)<2);
      await page.locator('#reset').click();
      assert.equal(await value(),initial);
      await page.locator('#play').click();
      await page.waitForFunction(() => document.querySelector('#play').textContent === 'Pause');
      await page.locator('#play').click();
      await page.locator('#time').press('End');
      assert.deepEqual(errors,[]);
      const preview = join(dir,name+'.png'), video = join(dir,name+'.mp4');
      await b.render(original.ref,preview,'preview');
      await b.render(edited.ref,video,'render');
      const png = readFileSync(preview);
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1280,720]);
      const probe = JSON.parse(execFileSync(process.env.TARANOXA_FFPROBE || 'ffprobe',[
        '-v','error','-count_frames','-show_entries','stream=codec_name,width,height,nb_read_frames,r_frame_rate','-of','json',video]));
      const [s] = probe.streams;
      assert.equal(probe.streams.length,1);
      assert.deepEqual([s.codec_name,s.width,s.height,Number(s.nb_read_frames),s.r_frame_rate],['h264',1280,720,120,'30/1']);
      report.scenes.push({name,original:original.ref,edited:edited.ref,patch:delta,video:s,interactive:true});
      console.log(name, 'passed');
    } finally {await page.close(); b.close();}
  }
} finally {await browser.close();}
writeFileSync(join(dir,'report.json'), JSON.stringify(report,null,2)+'\n',{flag:'wx'});
