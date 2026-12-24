// Decode full videos, compare frame identity and produce a human review strip.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
const dir=process.argv[2];
if (!dir) throw new Error('Expected benchmark directory');
const file=n=>join(dir,n);
const report=JSON.parse(readFileSync(file('benchmark.json')));
const ff=(...args)=>execFileSync(process.env.TARANOXA_FFMPEG||'ffmpeg',['-nostdin','-n','-v','error','-xerror',...args],
  {encoding:'utf8',windowsHide:true,timeout:120000});
const hashes={};
for (const {name,frames} of report.movies) {
  const output=ff('-i',file(name+'.mp4'),'-f','framehash','-hash','sha256','-');
  hashes[name]=output.split(/\r?\n/).filter(line=>/^0,/.test(line)).map(line=>line.split(',').at(-1).trim());
  assert.equal(hashes[name].length,frames);
}
assert.deepEqual(hashes.linked,hashes.cached);
const sample=[],cases=[];
let start=0;
for (const c of report.cases.filter(c=>c.label==='linked')) {
  const end=start+c.usage.frames;
  const indices=[start,Math.floor((start+end)/2),end-1];
  sample.push(...indices);
  const unique=key=>new Set(hashes[key].slice(start,end)).size;
  const changed=key=>hashes[key].slice(start,end).filter((sha,i)=>sha!==hashes.linked[start+i]).length;
  cases.push({id:c.id,indices,frames:end-start,distinctEmpty:unique('empty'),distinctLinked:unique('linked'),
    changedAfterEdit:changed('edited'),changedFromEmpty:changed('empty')});
  start=end;
}
const row='select=\''+sample.map(n=>'eq(n,'+n+')').join('+')+'\',scale=384:216,tile=3x'+cases.length;
ff('-i',file('linked.mp4'),'-vf',row,'-frames:v','1',file('review.png'));
const metrics={equalWarmFrames:hashes.cached.length,cases,rawInputBytes:report.cases.reduce((n,c)=>n+c.requestBytes,0),
  expandedBytes:report.cases.reduce((n,c)=>n+c.usage.bytes,0)};
writeFileSync(file('decoded.json'),JSON.stringify(metrics,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(metrics));
