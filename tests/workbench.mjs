import {chromium} from 'playwright-core';
import {startWorkbench} from '../workbench/server.mjs';
import {browserPath,canvasFlags} from '../tools/canvas-render.mjs';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {decodePack} from '../src/scene/pack.js';

mkdirSync('output',{recursive:true});
const root=mkdtempSync('output/workbench-'),out=f=>join(root,f);
console.log(root);
const app=await startWorkbench({root:out('studio')});
const browser=await chromium.launch({executablePath:browserPath(),args:canvasFlags});
const page=await browser.newPage({viewport:{width:1440,height:910},acceptDownloads:true});
const errors=[],results={};
page.on('pageerror',e=>{errors.push(e.message);console.log('Page error',e.message.slice(0,120))});
page.on('response',async r=>{if(r.status()>=400&&r.url().endsWith('/v1'))console.log('Action',r.status(),(await r.text().catch(()=>'')).slice(0,120))});
page.setDefaultTimeout(18000);
const $=s=>page.locator(s).first();
const press=async (op,arg)=>$('[data-act="'+op+'"]'+(arg!==undefined?'[data-arg="'+arg+'"]':'')).click();
const shot=file=>page.screenshot({path:out(file+'.png')});
const wait=async s=>$(s).waitFor({state:'visible'});
const ready=async n=>{
  await page.waitForFunction(n=>document.querySelectorAll('.clip').length===n&&!!document.querySelector('#apply')&&
    !!document.querySelector('.clip.active img')&&!document.querySelector('dialog[open]'),n);
};
const close=async()=>{await press('close');await page.waitForSelector('dialog[open]',{state:'detached'})};
async function save(){
  const d=page.waitForEvent('download');
  await press('download');
  const f=await d;
  await f.saveAs(out(f.suggestedFilename()));
  return out(f.suggestedFilename());
}
async function render(key,opts=false){
  const start=Date.now();
  await press('render');
  if(opts){
    await $('#quality').selectOption({label:'Draft'});
    await $('#sound').selectOption({label:'pad'});
  }
  await press('submit');
  await page.waitForFunction(()=>document.querySelector('#jobs .line')?.innerText.match(/done|failed/),null,{timeout:220000});
  const msg=await $('#jobs .line').innerText();
  assert.match(msg,/done/);
  results[key]={ms:Date.now()-start,msg};
  console.log(key,results[key]);
  await shot('queue-'+key);
  const movie=await save();
  const probe=execFileSync(process.env.TARANOXA_FFPROBE||'ffprobe',['-v','error','-show_entries','stream=width,height,r_frame_rate,codec_type,nb_frames','-of','json',movie],{windowsHide:true});
  results[key].streams=JSON.parse(probe).streams;
  if(opts){assert.equal(results[key].streams[0].height,360);assert.equal(results[key].streams.length,2)}
  await close();
}
async function duration(value){
  const input=$('[data-field="0"]');
  await input.fill(String(value));
  await input.press('Tab');
  await press('apply');
  await page.waitForFunction(v=>document.querySelector('[data-field="0"]')?.value===String(v)&&!document.querySelector('#toast').textContent.includes('failed')&&
    document.querySelector('#toast').textContent.startsWith('New version'),value);
  await page.waitForTimeout(300);
}
try{
  assert.equal((await fetch(new URL('/v1',app.url),{method:'POST'})).status,403);
  await page.goto(app.url);await press('archive');
  await wait('.gallery img');
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForFunction(()=>[...document.images].every(im=>im.complete&&im.naturalWidth));
  await shot('home');
  await press('example','meridian');
  await ready(1);
  await shot('studio');
  await $('#filterFields').fill('camera');
  assert.equal(await $('#inspector .fieldset:visible h4').first().textContent(),'Camera');
  await $('#filterFields').fill('');
  await press('play');
  await page.waitForTimeout(350);
  await press('reset');
  assert.equal(await $('#scrub').inputValue(),'0');
  await render('A');
  await press('export');await press('savePack');const pack=await save();await close();
  const decoded=await decodePack(readFileSync(pack));assert(decoded.scene.graph.recipes);results.H='decoded';
  await press('home');await press('create');await $('#title').fill('Field notes');await press('confirm');
  await wait('dialog[open] [data-act="pack"]');
  await $('#upload').setInputFiles(pack);
  await ready(1);
  await duration(1);await ready(1);
  const version=await $('.sticky .mono').textContent();
  assert.notEqual(version,decoded.manifest.revision?.slice(0,8));results.B=version;
  await press('bridge');await shot('bridge');
  const download=page.waitForEvent('download');await press('context');
  const context=await download;await context.saveAs(out('context.json'));
  assert(JSON.parse(readFileSync(out('context.json'))).revision);
  await $('#answer').fill('invalid');await press('validate');await wait('#error');
  await press('sample');await press('validate');await ready(2);
  results.D='context + synthetic JSON reply';
  await shot('timeline');
  await press('playAll');
  await page.waitForFunction(()=>document.querySelector('.clip.active')?.dataset.arg==='0');
  await page.waitForFunction(()=>document.querySelector('.clip.active')?.dataset.arg==='1'&&document.querySelector('#apply'));
  await press('reset');
  await render('C');
  await duration(2);await ready(2);
  await render('F',true);
  assert.match(results.F.msg,/30 reused/);
  await press('all');await wait('#results .line');await shot('library');
  const other=page.locator('#results .line').filter({hasText:'Meridian · graph'}).first();
  await other.locator('[data-act="reuse"]').last().click();
  await ready(3);results.E='cross-project';
  await press('recipes');await press('promote');await wait('[data-act="piece"]');await shot('recipes');
  await press('piece');await wait('[data-value="ticks"]');await $('[data-value="ticks"]').fill('16');await press('build');await ready(4);
  await press('render');await press('submit');await wait('#jobs .line');await press('cancel');
  await page.waitForFunction(()=>document.querySelector('#jobs .line')?.innerText.includes('cancelled'));
  results.G='cancelled';await close();
  await press('export');await press('html');const html=await save();await close();
  assert(readFileSync(html,'utf8').includes('three.js authors'));
  await press('assets');await press('png');
  await $('#upload').setInputFiles('examples/graph/ridge.png');await ready(5);
  await press('duplicate');await ready(6);await press('remove');await ready(5);
  await page.reload();await wait('.projects');await $('.projects button').click();await ready(5);
  assert.deepEqual(errors,[]);
  writeFileSync(out('tested.json'),JSON.stringify(results,null,2));
  console.log('PASS',root);
}catch(e){
  await shot('failure');
  console.error('UI state',await $('#error').textContent({timeout:1000}).catch(()=>''),await $('#toast').textContent());
  throw e;
}finally{await browser.close();await app.close()}
