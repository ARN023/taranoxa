// Real UI, native surfaces, local archive round trip. No provider connection.
import {chromium} from 'playwright-core';
import {startWorkbench} from '../workbench/server.mjs';
import {browserPath,canvasFlags} from '../tools/canvas-render.mjs';
import {pack,unpack} from '../workbench/portable.mjs';
import {createCompiler} from '../src/graph/compiler.js';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

mkdirSync('output',{recursive:true});
const dir=mkdtempSync('output/fullhd-'),out=f=>resolve(dir,f);
console.log(dir);
const app=await startWorkbench({root:out('data')});
const browser=await chromium.launch({executablePath:browserPath(),args:canvasFlags});
const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1440,height:970}});
page.setDefaultTimeout(60000);
const press=op=>page.locator('[data-act="'+op+'"]:visible').first().click();
const errors=[];
page.on('pageerror',e=>errors.push(e.message.slice(0,140)));
async function file(op,path){
  const [choose]=await Promise.all([page.waitForEvent('filechooser'),press(op)]);
  await choose.setFiles(path);
}
const ready=n=>page.waitForFunction(n=>document.querySelector('#movie')&&guide.poster&&project.shots.length===n,n);
const scene=createCompiler().intent({seconds:1,subjects:[
  {kind:'raw',space:'2d',id:'center',nodes:[{type:'circle',radius:103,x:640,y:360,color:'#33afbd'},
    {type:'rect',w:1,h:160,x:640,y:280,color:'#e6cc72'}]}]}).scene;
try{
  await page.goto(app.url);
  for(const [ratio,width,height] of [['16:9',1920,1080],['1:1',1080,1080],['9:16',1080,1920]]){
    const archive=pack('Small film',{concept:'A circle',film:{mode:'director',provider:'Local',style:'jade',ratio,seconds:1},shots:[{caption:'A'}]},[scene]);
    writeFileSync(out('source.tarfilm'),JSON.stringify(archive));
    if(ratio!=='16:9')await press('home');
    await file('openArchive',out('source.tarfilm'));await ready(1);
    await page.selectOption('#filmSize','fullhd');await page.locator('#padFilm').uncheck();
    await press('finishFilm');
    await page.waitForFunction(()=>['done','failed'].includes(document.querySelector('#jobFilm')?.dataset.state),null,{timeout:180000});
    assert.equal(await page.locator('#jobFilm').getAttribute('data-state'),'done');
    const save=page.waitForEvent('download');await press('download');
    const dest=out(width+'-'+height+'.mp4');
    await (await save).saveAs(dest);
    const [v]=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=width,height,nb_frames','-of','json',dest],{windowsHide:true})).streams;
    assert.deepEqual([v.width,v.height,+v.nb_frames],[width,height,30]);
    console.log('PASS',width,height);
  }
  const original=await page.evaluate(()=>pid);
  await press('endingFilm');
  const save=page.waitForEvent('download');await press('saveEnding');await (await save).saveAs(out('end.tarfilm'));
  assert.equal(unpack(JSON.parse(readFileSync(out('end.tarfilm')))).scenes.length,1);
  await file('loadEnding',out('end.tarfilm'));await ready(2);
  assert.notEqual(await page.evaluate(()=>pid),original);
  assert.equal(await page.evaluate(()=>project.book.film.seconds),2);
  await page.evaluate(id=>openFilm(id),original);await ready(1);
  assert.deepEqual(errors,[]);
  console.log('PASS save ending, append to copy, reopen unchanged original');
}catch(e){
  await page.screenshot({path:out('failure.png')});throw e;
}finally{await browser.close();await app.close()}

