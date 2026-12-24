import {chromium} from 'playwright-core';
import {startWorkbench} from '../workbench/server.mjs';
import {browserPath,canvasFlags} from '../tools/canvas-render.mjs';
import {mkdirSync,mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

mkdirSync('output',{recursive:true});
const root=mkdtempSync('output/people-');
console.log(root);
const app=await startWorkbench({root:resolve(root,'data')});
const browser=await chromium.launch({executablePath:browserPath(),args:canvasFlags});
const page=await browser.newPage({viewport:{width:1366,height:830},reducedMotion:'reduce'});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const press=op=>page.locator('[data-act="'+op+'"]:visible').first().click();
const snap=async name=>{
  await page.evaluate(()=>document.fonts.ready);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:root+'/'+name+'.png',fullPage:true});
};
page.setDefaultTimeout(50000);
const setup=async()=>{
  await press('tryStory');
  await page.selectOption('#actorFilm','human');
  await page.selectOption('#lengthFilm','other');
  await page.fill('#secondsFilm','4');
  await press('portraitPanel');
  await page.locator('#portraitSource').waitFor();
};
const play=async()=>{
  await press('wearPortrait');
  await page.waitForSelector('dialog[open]',{state:'detached'});
  await press('beginFilm');
  await page.waitForFunction(()=>document.querySelector('#movie')&&guide.poster===true);
  return page.evaluate(()=>project.book.film.person);
};
try{
  await page.goto(app.url);await page.locator('#idea').waitFor();
  await snap('home');
  await page.setViewportSize({width:390,height:844});await snap('mobile');
  await page.setViewportSize({width:1366,height:830});
  await setup();await page.selectOption('#casthair','curls');await page.selectOption('#castexpression','smile');
  await page.fill('#portraitName','Ari');await snap('profile');
  const first=await play();assert.equal(first.hair,'curls');
  await snap('review');
  await page.reload();await press('open');
  await page.waitForFunction(()=>guide.poster===true);
  assert.deepEqual(await page.evaluate(()=>project.book.film.person),first);
  await press('home');await setup();
  await page.selectOption('#portraitSource','3');
  assert.deepEqual(await play(),first);
  assert.deepEqual(errors,[]);
  console.log('PASS profile save, reopen, reuse in a second film');
}catch(e){
  console.log((await page.locator('body').innerText()).slice(-250));
  await page.screenshot({path:root+'/failure.png'});throw e;
}finally{await browser.close();await app.close()}
