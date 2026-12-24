import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {sha256} from '../src/scene/assets.js';
const paths=['src/graph','src/scene'].flatMap(dir=>readdirSync(dir).filter(f=>f.endsWith('.js')).map(f=>dir+'/'+f));
paths.push(...['project-render','canvas-render','agent-server','visual','scene-render','scene-bundle','graph-interactive'].map(n=>'tools/'+n+'.mjs'));
const files=Object.fromEntries(paths.sort().map(p=>[p,sha256(readFileSync(p))]));
const digest=sha256(JSON.stringify(files));
if(process.argv[2]==='verify') {
  const baseline=JSON.parse(readFileSync(process.argv[3]));
  if (baseline.digest!==digest||sha256(JSON.stringify(baseline.files))!==digest) throw new Error('Engine has changed since freeze');
} else writeFileSync(process.argv[2],JSON.stringify({at:new Date().toISOString(),digest,files},null,2)+'\n',{flag:'wx'});
console.log(digest);
