import {chromium} from 'playwright-core';
import {startWorkbench} from '../workbench/server.mjs';
import {browserPath,canvasFlags} from '../tools/canvas-render.mjs';
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

mkdirSync('output',{recursive:true});
const dir=mkdtempSync('output/atelier-'),out=f=>resolve(dir,f);
console.log(dir);
const app=await startWorkbench({root:out('data')});
const browser=await chromium.launch({executablePath:browserPath(),args:canvasFlags});
const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1440,height:970}});
const errors=[];
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,130))});
page.setDefaultTimeout(90000);
const press=op=>(console.log(op),page.locator('[data-act="'+op+'"]:visible').first().click());
const snap=async name=>{await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(320);await page.screenshot({path:out(name+'.png'),fullPage:true})};
const review=async lengths=>{
  await page.locator('#movie').waitFor();
  await page.waitForFunction(()=>guide.poster===true);
  assert.deepEqual(await page.evaluate(()=>project.shots.map(s=>s.seconds)),lengths);
  assert(await page.evaluate(()=>guide.scenes.every(s=>s.graph.layers.some(l=>l.space==='3d'))));
  for(const [i,t] of (await page.evaluate(()=>guide.bounds.slice(0,-1))).entries()){
    await page.locator('#seekFilm').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))},t);
    assert.equal(await page.locator('#still'+i).getAttribute('aria-current'),'true');
  }
  await page.locator('#still0').click();
};
async function render(name,seconds){
  await press('finishFilm');
  await page.waitForFunction(()=>['done','failed'].includes(document.querySelector('#jobFilm')?.dataset.state),null,{timeout:1300000});
  const job=page.locator('#jobFilm');
  assert.equal(await job.getAttribute('data-state'),'done',await job.innerText());
  const download=page.waitForEvent('download');
  await press('download');
  await (await download).saveAs(out(name+'.mp4'));
  const {streams}=JSON.parse(execFileSync(process.env.TARANOXA_FFPROBE||'ffprobe',['-v','error','-show_entries','stream=codec_name,nb_frames,duration,width,height','-of','json',out(name+'.mp4')]));
  assert.equal(+streams[0].nb_frames,seconds*30);
  assert.equal(streams[1].codec_name,'aac');
  assert(Math.abs(+streams[1].duration-seconds)<.04);
  const {check,framesDone}=await page.evaluate(async()=>(await call('jobs'))[0]);
  console.log(name,check,framesDone);
  writeFileSync(out(name+'.json'),JSON.stringify({streams,check,framesDone},null,2));
  await snap(name+'-done');
}
try{
  await page.goto(app.url);
  await page.fill('#idea','Di balik bukit, seekor rubah mengikuti cahaya. Ia menemukan mesin kecil di tepi hutan. Bintang-bintang kembali bergerak.');
  await page.selectOption('#lengthFilm','12');
  await page.selectOption('#lookFilm','jade');
  await page.selectOption('#writer','Stage');
  await snap('launch');
  await press('artPanel');await snap('directions');
  await page.selectOption('#artDetail','light');await press('useArt');
  await page.getByRole('button',{name:'Pengaturan AI'}).press('Enter');
  await page.waitForSelector('#aiKey');await snap('ai');await press('close');
  await page.getByRole('button',{name:'Mulai film'}).press('Enter');await review([5,4,3]);await snap('review');
  const first=await page.evaluate(()=>project.refs);
  await page.locator('.strips input[value="1"]').check();
  await press('notebook');
  await page.fill('#localNote','Kamera lebih pelan dan karakter lebih ekspresif');
  await press('planNote');await page.waitForSelector('[data-act="localChange"]');await snap('revision');
  await press('localChange');
  await page.waitForFunction(()=>project.rev===2&&guide.poster);
  const second=await page.evaluate(()=>project.refs);
  assert.equal(second[0],first[0]);assert.equal(second[2],first[2]);assert.notEqual(second[1],first[1]);
  await press('notebook');await press('saveArt');await page.waitForFunction(()=>document.querySelector('[data-act="saveArt"]').textContent.includes('tersimpan'));
  const download=page.waitForEvent('download');await press('archiveFilm');await (await download).saveAs(out('example.tarfilm'));await press('close');
  const wav=Buffer.alloc(96044);wav.write('RIFF');wav.writeUInt32LE(96036,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(48000,24);
  wav.writeUInt32LE(96000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(96000,40);
  for(let i=0;i<48000;i++)wav.writeInt16LE(Math.round(Math.sin(i*.073)*2600),44+i*2);
  await page.locator('#voiceTrack').setInputFiles({name:'signal.wav',mimeType:'audio/wav',buffer:wav});
  await render('revised',12);
  await press('home');await press('artPanel');await press('reuseArt');
  await page.selectOption('#writer','Stage');await page.selectOption('#lengthFilm','other');await page.fill('#secondsFilm','4');
  await page.fill('#idea','Rubah melintasi taman saat senja.');await press('beginFilm');await review([4]);
  assert.equal(await page.evaluate(()=>project.book.film.artistry.language),'cinema');
  assert.equal(await page.evaluate(()=>project.book.film.artistry.detail),'light');
  await press('home');await page.locator('#idea').waitFor();
  const chooser=page.waitForEvent('filechooser');await press('openArchive');await (await chooser).setFiles(out('example.tarfilm'));
  await review([5,4,3]);await snap('restored');assert.deepEqual(errors,[]);
  console.log('PASS artwork, selective note, profile reuse, local WAV input, MP4, archive UI');
}catch(e){await snap('failed');console.log((await page.locator('body').innerText()).slice(-260));throw e}
finally{await browser.close();await app.close()}
