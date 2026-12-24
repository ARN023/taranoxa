import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, statSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {readJSON} from '../src/scene/files.js';
import {SceneLibrary} from '../src/scene/library.js';
import {withCanvas} from '../tools/canvas-render.mjs';
import {renderProject} from '../tools/project-render.mjs';

mkdirSync('output', {recursive: true});
const root = mkdtempSync('output/phase4-');
console.log(root);
const path = name => join(root, name);
const save = (file, data) => writeFileSync(path(file), JSON.stringify(data, null, 2) + '\n', {flag:'wx'});
const cli = (...args) => JSON.parse(execFileSync(process.execPath, ['tools/scene.mjs','library',...args],
  {windowsHide:true, encoding:'utf8', timeout:30000}));
const a = path('A'), b = path('B');
process.env.TARANOXA_ASSET_STORE = resolve(path('blobs'));

// Draw an original title card locally. No uploads, remote fonts or episode assets.
const cover = await withCanvas('', page => page.evaluate(() => {
  const canvas = document.querySelector('canvas'), g = canvas.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 1280, 720);
  bg.addColorStop(0, '#091626'); bg.addColorStop(1, '#183445');
  g.fillStyle = bg; g.fillRect(0,0,1280,720);
  const mint = '#72ebcc', gold = '#f1c180', white = '#f2f5fa';
  const label = (word,x,y,size,color,weight=600) => {
    g.font = weight + ' ' + size + 'px sans-serif';
    g.fillStyle = color; g.fillText(word,x,y);
  };
  g.letterSpacing = '4px';
  label('TARANOXA    /    VISUAL LAB',82,94,19,mint);
  g.letterSpacing = '-3px';
  label('Motion &',78,315,106,white,700);
  label('geometry',78,424,106,white,700);
  g.letterSpacing = '0px';
  label('Speed ratios and interior angles',84,501,31,'#b5cad8',400);
  g.fillStyle = '#416072'; g.fillRect(84,592,1110,1);
  label('01     ROTATION',84,646,21,gold);
  label('02     TRIANGLES',345,646,21,mint);
  g.translate(918,310);
  for (let j=0;j<72;j++) {
    g.rotate(Math.PI/36);
    g.fillStyle = j%6 ? '#527685' : mint;
    g.fillRect(-1,224,2,j%6 ? 9 : 20);
  }
  g.lineWidth = 2;
  for (let j=0;j<12;j++) {
    g.rotate(Math.PI/6);
    g.strokeStyle = '#76cec752';
    g.beginPath(); g.ellipse(0,0,201,89,0,0,2*Math.PI); g.stroke();
  }
  const pts = [[-169,103],[172,103],[37,-193]];
  g.lineWidth = 5;
  g.strokeStyle = white;
  g.beginPath(); for (const point of pts) g.lineTo(...point);
  g.closePath(); g.stroke();
  for (const [i,point] of pts.entries()) {
    g.beginPath(); g.arc(...point,11,0,Math.PI*2); g.fillStyle = [gold,mint,'#c3aaff'][i]; g.fill();
  }
  return canvas.toDataURL().split(',')[1];
}));
writeFileSync(path('cover.png'), Buffer.from(cover,'base64'));
const card = cli(a,'card','intro',path('cover.png'));
cli(a,'export',card.ref,path('intro.tscene'));
const imported = cli(b,'import',path('intro.tscene'));
assert.equal(imported.ref,card.ref);
assert.equal(cli(b,'import',path('intro.tscene')).inserted,false);
const blob = dir => statSync(join(dir,'.taranoxa-assets',card.scene.asset+'.png'),{bigint:true});
assert.equal(blob(a).ino,blob(b).ino);
assert(blob(b).nlink >= 3n);
const lib = new SceneLibrary(b);
let speed, triangle, intro;
try {
  intro = lib.adapt(card.ref,{version:1,base:card.revision,set:{zoom:106}});
  speed = lib.add('speed',await readJSON('examples/gears.scene.json'));
  triangle = lib.add('triangle',await readJSON('examples/triangle.scene.json'));
  await lib.exportPack(intro.ref,path('intro-adapted.tscene'));
} finally { lib.close(); }
const demo = await readJSON('examples/lesson.project.json');
demo.shots[0].overlap = 10;
demo.shots.unshift({ref:intro.ref,in:0,out:60,overlap:0});
save('demo.json',demo);
const base = {version:1,shots:Array.from({length:10},(_,i) => ({
  ref: i === 0 ? intro.ref : i%2 ? triangle.ref : speed.ref,
  in:i*10, out:i*10+8, overlap:i ? 2 : 0,
}))};
save('before.json',base);
const projectCLI = (cmd,...args) => JSON.parse(execFileSync(process.execPath,
  ['tools/project.mjs',b,cmd,path('before.json'),'4',...args],
  {windowsHide:true,encoding:'utf8',timeout:30000}));
const {context} = projectCLI('context');
const patch = await readJSON('examples/reduction.patch.json');
save('response.json',{...context.example,...patch});
const {diff} = projectCLI('diff',path('response.json'));
assert.deepEqual(diff.range,[24,32]);
assert.deepEqual(projectCLI('apply',path('response.json'),path('after.json')).diff,diff);
const modified = await readJSON(path('after.json'));
assert.deepEqual(modified.shots.filter((s,i)=>s.ref!==base.shots[i].ref),[modified.shots[4]]);

const controller = new AbortController();
await assert.rejects(renderProject(b,base,path('cancelled.mp4'),{signal:controller.signal,
  onProgress: ({frame}) => { if (frame === 2) controller.abort(); }}), {name:'AbortError'});
assert(!existsSync(path('cancelled.mp4')) && !existsSync(path('cancelled.mp4.json')));
const results = {platform:process.platform,node:process.version, sharedBlob:card.scene.asset, cancelledAfter:3};
const render = async (name, spec, options) => {
  const start = performance.now();
  const {report} = await renderProject(b,spec,path(name+'.mp4'),options);
  results[name] = {ms:Math.round(performance.now()-start),frames:report.frames,cache:report.cache,sha256:report.sha256};
  console.log(name,results[name]);
  assert.deepEqual(report.quality.lowContrast,[]);
  return report;
};
const before = await render('before',base);
assert.equal(before.cache.hits,3);
assert.equal(before.frames,62);
const drawn = [];
const after = await render('after',modified,{onProgress:({frame,hit}) => {if (!hit) drawn.push(frame);}});
assert.deepEqual(drawn,[24,25,26,27,28,29,30,31]);
assert.equal(after.cache.hits,54);
assert.equal(after.shots[4].soloDrawn,4);
assert.deepEqual(after.shots.map(s=>s.overlapDrawn),[0,0,0,2,4,2,0,0,0,0]);
const full = await render('full',modified,{full:true});
assert.equal(full.cache.drawn,62);
const hashFrames = name => execFileSync(process.env.TARANOXA_FFMPEG || 'ffmpeg',
  ['-v','error','-i',path(name+'.mp4'),'-f','framehash','-hash','sha256','pipe:1'],
  {encoding:'utf8',windowsHide:true,timeout:60000}).split(/\r?\n/).filter(line=>/^\d/.test(line));
const decoded = hashFrames('after');
assert.equal(decoded.length,62);
assert.deepEqual(decoded,hashFrames('full'));
assert.notEqual(before.sha256,after.sha256);
results.drawn = drawn;
results.identicalDecodedFrames = decoded.length;
results.identicalContainer = after.sha256 === full.sha256;
const cache = new DatabaseSync(join(b,'.render-cache','frames-v1.sqlite'));
try { cache.exec("UPDATE frames SET png=x'00' WHERE rowid=1"); } finally { cache.close(); }
const replay = await render('replay',modified);
assert.equal(replay.cache.repairs,1);
assert.equal(replay.cache.hits,61);
assert.deepEqual(decoded,hashFrames('replay'));
save('results.json',results);
console.log('PASS',root);
