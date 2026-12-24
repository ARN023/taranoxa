import {chromium} from 'playwright-core';
import {startWorkbench} from '../workbench/server.mjs';
import {browserPath,canvasFlags} from '../tools/canvas-render.mjs';
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

mkdirSync('output',{recursive:true});
const dir=mkdtempSync('output/cinema-'),out=f=>resolve(dir,f);
console.log(dir);
const app=await startWorkbench({root:out('data')});
const browser=await chromium.launch({executablePath:browserPath(),args:canvasFlags});
const page=await browser.newPage({viewport:{width:1440,height:970}});
await page.clock.install();
const errors=[];
page.on('requestfailed',r=>{if(r.url().endsWith('/file'))console.log('File request failed',r.failure()?.errorText)});
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,130))});
page.on('response',async r=>{if(r.status()>=400&&r.url().endsWith('/v1'))console.log('Response',r.status(),(await r.text().catch(()=>'' )).slice(0,150))});
page.setDefaultTimeout(90000);
const press=op=>page.locator('[data-act="'+op+'"]:visible').first().click();
const snap=async name=>{await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(320);await page.screenshot({path:out(name+'.png'),fullPage:true})};
const seek=frame=>page.locator('#seekFilm').evaluate((input,frame)=>{
  input.value=frame;
  input.dispatchEvent(new Event('input'));
},frame);
const review=async lengths=>{
  await page.locator('#movie').waitFor();
  await page.waitForFunction(()=>guide.poster===true);
  assert.deepEqual(await page.evaluate(()=>project.shots.map(s=>s.seconds)),lengths);
  assert(await page.evaluate(()=>guide.scenes.every(s=>s.graph.layers.some(l=>l.space==='3d'))));
  for(const [i,t] of (await page.evaluate(()=>guide.bounds.slice(0,-1))).entries()){
    await seek(t);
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
  await page.selectOption('#lengthFilm','other');
  await page.fill('#secondsFilm','8');
  await page.selectOption('#lookFilm','jade');
  await page.selectOption('#writer','Stage');
  // Exercise the complete 3D render with the fast-draft preset on software renderers.
  await press('artPanel');
  await page.selectOption('#artDetail','light');
  await press('useArt');
  await snap('home');
  await press('beginFilm');
  await review([5,3]);
  assert.deepEqual(await page.evaluate(()=>guide.scenes.map(s=>s.graph.startFrame??0)),[0,150]);
  await snap('fox');
  // Advance just enough animation frames to cross the cut, then test Pause while the renderer is idle.
  const boundary=await page.evaluate(()=>guide.bounds[1]);
  await seek(boundary-1);
  assert.equal(await page.locator('#still0').getAttribute('aria-current'),'true');
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+1000));
  try{
    await press('runFilm');
    await page.clock.runFor(75);
    assert.equal(await page.locator('#still1').getAttribute('aria-current'),'true');
    await press('runFilm');
    assert.equal(await page.locator('#runFilm').innerText(),'Putar');
  }finally{await page.clock.resume()}
  await page.locator('#still1').click();
  await snap('reaction');
  await render('fox',8);
  await press('home');
  await page.fill('#idea','Perlihatkan turbin angin di danau. Jelaskan produksi energi memakai grafik 3D.');
  await page.selectOption('#lengthFilm','other');
  await page.fill('#secondsFilm','14');
  await press('beginFilm');
  await page.locator('#filmReply').waitFor();
  const prompt=await page.evaluate(()=>guide.prompt);
  assert(prompt.includes('exactly 14 seconds')&&prompt.includes('assembly')&&prompt.includes('landscape'));
  writeFileSync(out('prompt.txt'),prompt);
  await page.locator('#filmFile').setInputFiles('examples/film-wind.json');
  await page.waitForFunction(()=>guide.body.length>0);
  await press('applyFilm');
  await review([6,3,5]);
  await snap('wind');
  await render('wind',14);
  const refs=await page.evaluate(()=>project.refs);
  await page.reload();await press('open');await review([6,3,5]);
  assert.deepEqual(await page.evaluate(()=>project.refs),refs);
  await page.locator('.strips input[value="1"]').check();
  await press('reviseFilm');await page.fill('#changeFilm','Closer to the blades');await press('rewriteFilm');
  const response=JSON.parse(readFileSync('examples/film-wind.json','utf8'));
  const scene=response.scenes[0];
  scene.beats=scene.beats.slice(-1);scene.beats[0].camera.distance=4.5;
  await page.locator('#filmFile').setInputFiles({name:'cut.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...response,scenes:[scene]}))});
  await page.waitForFunction(()=>guide.body.length>0);await press('applyFilm');
  await review([6,3,5]);
  const updated=await page.evaluate(()=>project.refs);
  assert.equal(updated[0],refs[0]);assert.equal(updated[2],refs[2]);assert.notEqual(updated[1],refs[1]);
  await press('home');
  await page.fill('#idea','Uji fokus instrumen');
  await page.selectOption('#lengthFilm','other');
  await page.fill('#secondsFilm','5');
  await press('beginFilm');
  const meridian=JSON.parse(readFileSync('examples/meridian.json','utf8')).story;
  await page.locator('#filmFile').setInputFiles({name:'check.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:2,title:'Instrument',scenes:[meridian]}))});
  await page.waitForFunction(()=>guide.body.length>0);await press('applyFilm');
  await review([2,3]);
  await page.locator('#still1').click();
  const start=await page.evaluate(()=>project.refs);
  await press('focusFilm');
  await page.selectOption('#heroFilm','dial');
  await page.selectOption('#blockFilm','post');
  await press('measureFilm');
  await page.locator('[data-act=repairFilm]').waitFor();
  await snap('focus');
  await press('repairFilm');
  await page.waitForFunction(()=>project.rev===2&&document.querySelector('#movie')&&viewFrame===105);
  await snap('repair');
  const revised=await page.evaluate(()=>project.refs);
  assert.equal(revised[0],start[0]);assert.notEqual(revised[1],start[1]);
  await press('undoFilm');await page.waitForFunction(()=>project.rev===3&&document.querySelector('#movie'));
  assert.deepEqual(await page.evaluate(()=>project.refs),start);
  console.log('PASS visibility test, explicit repair and restore');
  assert.deepEqual(errors,[]);
  console.log('PASS 3D stage, variable clocks, recipe, chart, camera, guided MP4, restart and isolated revision');
}catch(e){
  console.error(e);
  await page.screenshot({path:out('failed.png'),timeout:5000}).catch(error=>console.warn('Could not capture failure screenshot:',error.message));
  throw e;
}
finally{await browser.close();await app.close()}
