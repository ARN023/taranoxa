// Full local showcase. Each plate is exported, imported and composed in a fresh library.
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {readScene} from '../src/scene/files.js';
import {SceneLibrary} from '../src/scene/library.js';
import {renderProject} from '../tools/project-render.mjs';
import {createProject} from '../src/scene/project.js';

const names=['solar','assembly','geometry','distribution','helix','surface','flow'];
mkdirSync('output',{recursive:true});
const dir=mkdtempSync('output/atlas-');
console.log(dir);
const path=file=>join(dir,file);
const a=new SceneLibrary(path('A'),{create:true});
try {
  for (const name of names) {
    const input=await readScene('examples/graph/'+name+'.json');
    const item=await a.generate(name,input);
    await a.exportPack(item.ref,path(name+'.tscene'));
    const imported=await SceneLibrary.importPack(path('B'),path(name+'.tscene'));
    assert.equal(imported.ref,item.ref);
    await a.render(item.ref,path(name+'.html'),'interactive');
    console.log(name,item.ref);
  }
} finally {a.close();}
const b=new SceneLibrary(path('B'));
let timeline;
try {
  timeline=createProject(b,names);
  for (const shot of timeline.shots.slice(1)) shot.overlap=8;
  writeFileSync(path('atlas.json'),JSON.stringify(timeline,null,2)+'\n',{flag:'wx'});
} finally {b.close();}
const {report}=await renderProject(path('B'),timeline,path('atlas.mp4'),{
  full:true,onProgress:({frame,total})=>{if (frame%60===0) console.log(frame,total);},
});
assert.equal(report.frames,792);
assert.deepEqual(report.quality.lowContrast,[]);
console.log('PASS',dir,report.sha256);
