// Interaction and layout regression for the production journal, using new, disposable projects.
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {startWorkbench} from '../workbench/server.mjs';
import {browserPath,canvasFlags} from '../tools/canvas-render.mjs';

mkdirSync('output',{recursive:true});
const root=mkdtempSync('output/journal-');
console.log(root);
const app=await startWorkbench({root:join(root,'studio')});
const browser=await chromium.launch({executablePath:browserPath(),args:canvasFlags});
const page=await browser.newPage({viewport:{width:1440,height:910},reducedMotion:'reduce'});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(app.url).origin)errors.push('External traffic')});
page.setDefaultTimeout(20000);
const $=s=>page.locator(s).first();
const press=(op,arg)=>$('[data-act="'+op+'"]'+(arg===undefined?'':'[data-arg="'+arg+'"]')).click();
const capture=async(name,fullPage=false)=>{
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:join(root,name+'.png'),fullPage});
};
const ready=async(n,i)=>{
  await page.waitForFunction(([n,i])=>document.querySelectorAll('.clip').length===n&&document.querySelector('#apply')&&
    document.querySelector('.clip.active img')&&document.querySelector('.clip.active').dataset.arg===String(i)&&!document.querySelector('dialog[open]'),[n,i]);
};
const canvas=()=>page.evaluate(()=>document.querySelector('#canvas').toDataURL());
const write=async(title,purpose,note)=>{
  await $('[data-pane="Notes"]').click();
  await $('#caption').fill(title);
  await $('#purpose').fill(purpose);
  await $('#annotation').fill(note);
  await press('write');
  await page.waitForFunction(title=>document.querySelector('.shot.active strong')?.textContent===title&&document.querySelector('#notes:not([hidden])'),title);
};
const checkWidth=async()=>{
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  assert(overflow<=1,'Horizontal page overflow '+overflow);
};
try{
  await page.goto(app.url);await press('archive');
  await $('.gallery img').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.evaluate(()=>[...document.fonts].filter(f=>f.status==='loaded').length),4);
  await checkWidth();
  await capture('cover');
  await press('create');
  await capture('new-project');await press('close');
  await press('example','meridian');
  await ready(1,0);
  const original=await canvas();
  const revision=await $('.sticky .mono').textContent();
  assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('canvas')).filter),'none');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.stack')).animationName),'none');
  await press('concept');
  await $('#concept').fill('A journey from the mountains to the stars.');
  await press('writeConcept');
  await page.waitForSelector('dialog[open]',{state:'detached'});
  await write('The instrument','Establish the valley','Hold for the reflection on the water.');
  assert.equal(await canvas(),original);
  assert.equal(await $('.sticky .mono').textContent(),revision);
  await press('duplicate');
  await ready(2,1);
  await write('Second look','Return to the valley','Cut on a turn.');
  await press('add');await press('example','sentinel');await ready(3,2);
  await write('The observer','Introduce the keeper','A moment of stillness.');
  await press('add');await press('example','solar');await ready(4,3);
  await write('Beyond the valley','Reveal the planets','Let the orbit finish.');
  await press('board');
  const cards=page.locator('.boards .shot');
  await cards.nth(1).dragTo(cards.nth(3));
  await page.waitForFunction(()=>document.querySelector('.boards .active strong')?.textContent==='Second look'&&document.querySelector('.boards .active')?.dataset.arg==='3');
  await cards.nth(3).press('Alt+ArrowLeft');
  await page.waitForFunction(()=>document.querySelector('.boards .active')?.dataset.arg==='2');
  await press('close');await ready(4,2);await press('remove');await ready(3,2);
  await press('home');await $('.projects button').waitFor();await capture('recent',true);
  await page.reload();await $('.projects button').click();await ready(3,0);
  assert.deepEqual(await page.locator('.stack .shot strong').allTextContents(),['The instrument','The observer','Beyond the valley']);
  await press('concept');
  assert.match(await $('#concept').inputValue(),/mountains/);
  await capture('concept');await press('close');
  await press('board');await capture('storyboard');await press('close');
  await press('shot',1);await ready(3,1);
  await $('[data-pane="Notes"]').click();
  assert.equal(await $('#purpose').inputValue(),'Introduce the keeper');
  await capture('writing');
  await $('[data-pane="Objects"]').click();await capture('objects');
  await $('[data-pane="Scene"]').click();
  for(const op of ['assets','settings','render','export','bridge','integrated','add']){
    await press(op);
    await capture(op);await press('close');
  }
  for(const width of [1280,1024,820,390]){
    await page.setViewportSize({width,height:width===390?844:768});
    await checkWidth();
    const box=await $('#canvas').boundingBox();
    assert(box.width>240&&Math.abs(box.width/box.height-16/9)<.01);
    const render=await $('[data-act="render"]').boundingBox();
    assert(render.x>=0&&render.x+render.width<=width);
    await capture('studio-'+width,width===390);
    if(width===390){
      await press('toolbox');await $('#sheet [data-act="concept"]').click();
      await $('#concept').waitFor();await press('close');
    }
  }
  await press('home');await press('archive');await $('.gallery img').waitFor();await checkWidth();
  await capture('phone',true);
  await page.setViewportSize({width:1440,height:910});
  await press('create');await $('#title').fill('A quiet morning');await press('confirm');
  await $('dialog[open] [data-act="manual"]').waitFor();await press('close');
  await capture('empty');
  assert.deepEqual(errors,[]);
  console.log('PASS offline fonts, preview identity, notes, duplicate, drag, keyboard ordering, persistence, reduced motion, responsive widths');
}catch(e){
  await capture('failed');
  throw e;
}finally{await browser.close();await app.close()}
