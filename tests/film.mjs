import {chromium} from 'playwright-core';
import {startWorkbench} from '../workbench/server.mjs';
import {browserPath,canvasFlags} from '../tools/canvas-render.mjs';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

mkdirSync('output',{recursive:true});
const dir=mkdtempSync('output/film-'),out=f=>resolve(dir,f);
console.log(dir);
const replay=process.env.TARANOXA_FILM_EVIDENCE;
const sample=name=>readFileSync(join(replay,name),'utf8').trim();
const input=replay?JSON.parse(sample('concept.json')):{provider:'ChatGPT',concept:'A little journey under the stars',seconds:30,style:'sunset',ratio:'1:1'};
const response=visuals=>JSON.stringify({version:1,title:'Journey',shots:visuals.map(visual=>({visual,title:visual,caption:'A glimpse of '+visual+'.'}))});
let app=await startWorkbench({root:out('data')});
const browser=await chromium.launch({executablePath:browserPath(),args:canvasFlags});
const page=await browser.newPage({viewport:{width:1440,height:950}});
const errors=[];
page.on('pageerror',e=>{errors.push(e.message);console.log('Page error',e.message.slice(0,160))});
page.on('response',async r=>{if(r.status()>=400&&r.url().endsWith('/v1'))console.log('Response',r.status(),(await r.text().catch(()=>'' )).slice(0,160))});
page.setDefaultTimeout(18000);
const loc=s=>page.locator(s).first();
const press=op=>loc('[data-act="'+op+'"]:visible').click();
const shot=async name=>{await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(280);await page.screenshot({path:out(name+'.png'),fullPage:true})};
const save=async(op,f)=>{
  const d=page.waitForEvent('download');
  await press(op);
  await (await d).saveAs(out(f));
};
const refs=()=>page.evaluate(()=>project.refs);
const paste=s=>loc('#filmReply').evaluate((input,value)=>{
  const clip=new DataTransfer();clip.setData('text/plain',value);
  input.dispatchEvent(new ClipboardEvent('paste',{clipboardData:clip,bubbles:true,cancelable:true}));
},s);
try{
  await page.goto(app.url);
  await loc('#idea').waitFor();
  await shot('home');
  await page.setViewportSize({width:390,height:844});
  await shot('mobile');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.setViewportSize({width:1440,height:950});
  await loc('#idea').fill(input.concept);
  for(const [id,x] of Object.entries({lengthFilm:input.seconds,writer:input.provider,ratioFilm:input.ratio,lookFilm:input.style}))await loc('#'+id).selectOption(String(x));
  await shot('concept');
  await press('beginFilm');
  await loc('#filmReply').waitFor();
  await shot('create');
  await save('savePrompt','prompt.txt');
  if(replay)assert.equal(readFileSync(out('prompt.txt'),'utf8').trim(),sample('prompt.txt'));
  else {
    assert.equal(await loc('.letter a').getAttribute('href'),'https://chatgpt.com/');
    await paste('Invalid response');await press('applyFilm');await loc('#filmError:has-text("Salin")').waitFor();
    await page.reload();await press('open');await loc('#filmReply').waitFor();
  }
  await paste(replay?sample('selected.json'):response(['sea','moon','stars']));
  await press('applyFilm');
  await loc('#movie').waitFor();
  await shot('first-cut');
  const before=await refs();
  assert.equal(before.length,input.seconds/10);
  await press('runFilm');
  await page.waitForFunction(()=>viewFrame>75);
  await press('runFilm');
  for(const i of [before.length-2,before.length-1])await loc('.strips input[value="'+i+'"]').check();
  await press('reviseFilm');
  await loc('#changeFilm').fill(replay?sample('change.txt'):'End with Earth in sunlight');
  await press('rewriteFilm');await loc('#filmReply').waitFor();
  await save('savePrompt','revise.txt');
  if(replay)assert.equal(readFileSync(out('revise.txt'),'utf8').trim(),sample('revise.txt'));
  await loc('#filmFile').setInputFiles({name:'reply.txt',mimeType:'text/plain',buffer:Buffer.from(replay?sample('revision.json'):response(['earth','sun']))});
  await page.waitForFunction(()=>guide.body.length>0);
  await press('applyFilm');
  await loc('#movie').waitFor();
  const after=await refs();
  assert.deepEqual(after.slice(0,-2),before.slice(0,-2));
  assert.notDeepEqual(before.slice(-2),after.slice(-2));
  await shot('review');
  if(!replay){
    await press('undoFilm');
    await page.waitForFunction(()=>project.rev===3&&!!document.querySelector('#movie'));
    assert.deepEqual(await refs(),before);
    await press('undoFilm');
    await page.waitForFunction(()=>project.rev===4&&!!document.querySelector('#movie'));
  }
  await press('finishFilm');
  await page.waitForFunction(()=>document.querySelector('#jobFilm progress')?.value>0,null,{timeout:60000});
  await shot('render');
  if(replay){
    await page.waitForFunction(()=>['done','failed'].includes(document.querySelector('#jobFilm')?.dataset.state),null,{timeout:690000});
    await shot('result');
    assert.equal(await loc('#jobFilm').getAttribute('data-state'),'done');
    await save('download','film.mp4');
    const info=JSON.parse(execFileSync(process.env.TARANOXA_FFPROBE||'ffprobe',['-v','error','-show_entries','stream=codec_name,width,height,nb_frames,duration','-of','json',out('film.mp4')]));
    assert.equal(info.streams[0].nb_frames,'1800');assert.equal(info.streams[1].codec_name,'aac');
    writeFileSync(out('results.json'),JSON.stringify({info,before,after,jobs:await page.evaluate(()=>call('jobs'))},null,2));
    console.log(info);
  }else{
    await press('stopFilm');await loc('#jobFilm[data-state=cancelled]').waitFor();
  }
  await app.close();
  app=await startWorkbench({root:out('data')});
  await page.goto(app.url);await loc('.projects button').waitFor();await shot('recent');
  await press('open');await loc('#movie').waitFor();
  assert.deepEqual(await refs(),after);
  await loc('#still'+(after.length-1)).click();
  await shot('reopened');
  if(!replay){
    await press('home');
    await loc('#writer').selectOption('Script');
    await loc('#lengthFilm').selectOption('30');
    await loc('#ratioFilm').selectOption('9:16');
    await loc('#idea').fill('Laut mulai tenang. Bintang mulai bersinar. Hari mulai berganti.');
    await press('beginFilm');
    await loc('#movie').waitFor();
    await shot('script');
    assert.equal((await refs()).length,3);
    await press('reviseFilm');
    await loc('#changeFilm').fill('Pasir berkilau. Angin berhembus. Mentari datang.');
    await press('rewriteFilm');
    await page.waitForFunction(()=>project.rev===2&&document.querySelector('#movie'));
    await press('advancedFilm');
    await loc('#filterFields').waitFor();
    await press('returnFilm');
    await loc('#movie').waitFor();
    await press('home');
    await loc('#writer').selectOption('Gemini');
    await loc('#lengthFilm').selectOption('180');
    await loc('#idea').fill('A voyage from sea to stars');
    await press('beginFilm');
    await loc('#batchFilm').check();
    await page.waitForFunction(()=>guide.prompt.includes('Deliver exactly 60 seconds')&&document.querySelector('#filmReply'));
    for(let i=1;i<=3;i++){
      await paste(response(['sea','moon','stars','planet','earth','sun']));
      await press('applyFilm');
      await page.waitForFunction(i=>project.rev===i&&document.querySelector(i===3?'#movie':'#filmReply'),i);
      if(i===1){
        await page.reload();await press('open');await loc('#filmReply').waitFor();
        assert.equal((await refs()).length,6);
        await shot('continued');
      }
    }
    assert.equal((await refs()).length,18);
    await loc('#still17').click();
    await page.setViewportSize({width:390,height:844});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await shot('long-film');
    console.log('PASS offline script, full rewrite, Advanced Studio round trip, resumed 3-minute batches, mobile review');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS fresh launch, production, segmented revision, render workflow and service restart');
}catch(e){
  await shot('failure');console.log((await page.locator('body').innerText()).slice(-320));throw e;
}finally{await browser.close();await app.close()}
