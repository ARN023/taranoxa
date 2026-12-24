import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {copyFileSync,mkdtempSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {sha256} from '../src/scene/assets.js';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const pkg=read('package.json'),lock=read('package-lock.json');
assert.equal(pkg.name,'taranoxa-local-scenes','Run only from a fresh standalone stage');
assert.equal(pkg.private,true);
assert.equal(pkg.license,'Apache-2.0');
assert.equal(lock.version,pkg.version);
assert.equal(lock.name,pkg.name);
assert.equal(lock.packages[''].version,pkg.version);
assert.equal(lock.packages[''].name,pkg.name);
assert.equal(lock.packages[''].license,pkg.license);
assert.equal(sha256(readFileSync('LICENSE')),'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30');
assert.match(readFileSync('NOTICE','utf8'),/TARANOXA Community Workbench/);
assert.deepEqual(pkg.dependencies,lock.packages[''].dependencies);
const packages=[];
for(const [path,entry] of Object.entries(lock.packages)) {
  if (!path) continue;
  assert(/^node_modules\/(?:@esbuild\/[a-z0-9-]+|[a-z0-9-]+)$/.test(path));
  assert(/^https:\/\/registry\.npmjs\.org\//.test(entry.resolved));
  assert(/^sha512-/.test(entry.integrity));
  assert(['MIT','Apache-2.0'].includes(entry.license),'Review '+path);
  const name=path.slice('node_modules/'.length);
  const installed=existsSync(path);
  const notices=[];
  if (installed) {
    const manifest=read(join(path,'package.json'));
    assert.equal(manifest.version,entry.version);
    assert.equal(manifest.license,entry.license);
    for (const file of readdirSync(path).filter(f=>/^(license|notice|thirdparty(?:notices|licenses))/i.test(f))) {
      const hash=sha256(readFileSync(join(path,file)));
      assert.equal(sha256(readFileSync(join('notices',name,file))),hash,'Notice mismatch for '+name);
      notices.push({file,sha256:hash});
    }
  } else assert(entry.optional&&name.startsWith('@esbuild/'));
  packages.push({name,version:entry.version,declaredLicense:entry.license,installed,notices});
}
const samples=[];
function scan(path) {
  for (const item of readdirSync(path,{withFileTypes:true})) {
    assert(!item.isSymbolicLink()&&!item.name.startsWith('.'));
    const file=path+'/'+item.name;
    if (item.isDirectory()) scan(file);
    else {
      assert(/\.(json|png|glb|gltf)$/.test(file));
      samples.push({file,sha256:sha256(readFileSync(file))});
    }
  }
}
scan('examples');
const media=read('docs/media.json');
const scratch=mkdtempSync(join(tmpdir(),'taranoxa-fixtures-'));
mkdirSync(join(scratch,'tests'));
for(const script of ['model-fixture.mjs','motion-fixtures.mjs']){
  const dest=join(scratch,'tests',script);
  copyFileSync(join('tests',script),dest);
  execFileSync(process.execPath,[dest,'--write'],{cwd:scratch,windowsHide:true});
}
const checked={};
for(const {file,sha256:hash} of samples.filter(s=>!s.file.endsWith('.json'))){
  checked[file]=hash;
  assert.equal(sha256(readFileSync(join(scratch,file))),hash,'Fixture drift '+file);
}
for(const entry of readdirSync('docs/gallery',{withFileTypes:true})){
  assert(entry.isFile()&&/^[a-z]+\.jpg$/.test(entry.name));
  const file='docs/gallery/'+entry.name;
  checked[file]=sha256(readFileSync(file));
}
assert.deepEqual(checked,media);
const fonts=read('docs/fonts.json');
assert.equal(fonts.length,6);
for(const {name,file,license,sha256:hash,licenseSha256,upstreamSha256} of fonts){
  assert(/^@fontsource(-variable)?\/[a-z0-9-]+$/.test(name));
  assert.equal(file,'workbench/press/'+name.split('/')[1]+'.woff2');
  assert.equal(license,'notices/'+name.split('/')[1]+'/LICENSE');
  assert.equal(sha256(readFileSync(file)),hash);
  assert.equal(sha256(readFileSync(license)),licenseSha256);
  // Either the upstream OFL text is kept beside the notice, or the package notice names the holder itself.
  if(upstreamSha256)assert.equal(sha256(readFileSync(join('notices',name.split('/')[1],'OFL.txt'))),upstreamSha256);
  else assert.match(readFileSync(license,'utf8'),/^Copyright \d{4} The .+ Project Authors/);
  assert.match(readFileSync(license,'utf8'),/SIL Open Font License, Version 1\.1/);
}
assert.deepEqual(readdirSync('workbench/press').filter(s=>s.endsWith('.woff2')).sort(),
  fonts.map(f=>f.file.split('/').at(-1)).sort());
assert.match(readFileSync('tools/graph-interactive.mjs','utf8'),/notices\/three\/LICENSE/);
console.log(JSON.stringify({package:pkg.name,version:pkg.version,license:pkg.license,fonts,media,packages,samples,
  externalTools:['Chromium','FFmpeg','FFprobe','Node.js']},null,2));
