import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {existsSync} from 'node:fs';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {join} from 'node:path';
import {readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {bundleCanvas} from './scene-bundle.mjs';
import {video} from '../src/scene/spec.js';
import {dependencies,describeGraph} from '../src/graph/schema.js';

export function browserPath() {
  const configured = process.env.TARANOXA_CHROMIUM;
  if (configured) {
    if (!existsSync(configured)) throw new Error('TARANOXA_CHROMIUM executable not found');
    return configured;
  }
  const candidates = [chromium.executablePath()];
  if (process.platform === 'win32') {
    for (const root of [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean)) {
      candidates.push(join(root, 'Google/Chrome/Application/chrome.exe'), join(root,'Microsoft/Edge/Application/msedge.exe'));
    }
  } else {
    candidates.push('/usr/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium-browser');
  }
  const found = candidates.find(p => existsSync(p));
  if (!found) throw new Error('Set TARANOXA_CHROMIUM to a local Chrome or Chromium executable');
  return found;
}

export async function encode(frames, total, path, signal, crf=18) {
  if(![15,18,26].includes(crf))throw Error('Invalid encoder preset');
  signal?.throwIfAborted();
  const child = spawn(process.env.TARANOXA_FFMPEG || 'ffmpeg', [
    '-nostdin', '-v', 'error', '-n', '-f', 'image2pipe', '-framerate', String(video.fps),
    '-vcodec', 'png', '-i', 'pipe:0', '-frames:v', String(total), '-an', '-c:v', 'libx264',
    '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path,
  ], {windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'], timeout: Math.max(180000, total * 6000), signal});
  let diagnostics = '';
  child.stderr.on('data', chunk => { diagnostics = (diagnostics + chunk).slice(-2048); });
  const done = once(child, 'close');
  try {
    const [[status]] = await Promise.all([done, pipeline(Readable.from(frames, {highWaterMark: 1}), child.stdin, {signal})]);
    if (status !== 0) throw new Error('FFmpeg exited with ' + status);
  } catch (error) {
    child.kill();
    await done.catch(() => {});
    signal?.throwIfAborted();
    throw new Error('FFmpeg failed. ' + (diagnostics.trim() || error.message));
  }
}

export const canvasFlags = ['--disable-accelerated-2d-canvas', '--disable-background-networking', '--font-render-hinting=none'];

export async function withCanvas(bundle, callback, size=video) {
  const {width,height}=size;
  if(![1280,720,1080,1920].includes(width)||![720,1280,1080,1920].includes(height)||
     !['1280x720','720x1280','720x720','1920x1080','1080x1920','1080x1080'].includes(width+'x'+height))
    throw Error('Unsupported render surface');
  const browser = await chromium.launch({executablePath: browserPath(), headless: true,
    args: canvasFlags});
  try {
    // Each page has its own context, so several can draw at the same time.
    const open = async () => {
      const page = await browser.newPage({viewport: {width,height},
        offline: true, serviceWorkers: 'block'});
      await page.setContent('<canvas width="' + width + '" height="' + height + '"></canvas>');
      if (bundle) await page.addScriptTag({content: bundle});
      return page;
    };
    return await callback(await open(), browser.version(), open);
  } finally {
    await browser.close();
  }
}

export async function installImage(page, hash, bytes) {
  await page.evaluate(async ({hash, data}) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    (window.images ??= new Map()).set(hash, image);
  }, {hash, data: bytes.toString('base64')});
}

// Lettering uses the three bundled families, so a film looks the same on every computer.
const typefaces=[['Plus Jakarta Sans','plus-jakarta-sans','200 800'],['IBM Plex Mono','ibm-plex-mono','400 600'],['Cormorant Garamond','cormorant-garamond','700']];
async function installTypefaces(page) {
  const files=await Promise.all(typefaces.map(async([family,file,weight])=>[family,weight,(await readFile(new URL('../workbench/press/'+file+'.woff2',import.meta.url))).toString('base64')]));
  await page.evaluate(async files=>{for(const [family,weight,data] of files){const face=new FontFace(family,'url(data:font/woff2;base64,'+data+')',{weight});document.fonts.add(await face.load())}},files);
}
export async function installGraph(page, scene, visual, assets, loaded=new Set()) {
  if (!loaded.has('typefaces')&&describeGraph(scene).capabilities.includes('typeface')) {loaded.add('typefaces');await installTypefaces(page);}
  await page.evaluate(({scene,visual})=>{
    (window.sceneGraphs??=new Map()).set(visual,scene);
  },{scene,visual});
  for (const {hash,kind} of dependencies(scene)) {
    if (loaded.has(hash)) continue;
    await page.evaluate(args=>window.Taranoxa.installResource(...args),
      [hash,kind,assets.get(hash).toString('base64')]);
    loaded.add(hash);
  }
}

// Bodies and rehearsed cloth can be large, so they travel in slices.
export async function installRealm(page, name, bytes) {
  const slice = 6 << 20;
  await page.evaluate(size => { window.incoming = new Uint8Array(size); }, bytes.length);
  for (let at = 0; at < bytes.length; at += slice) await page.evaluate(({at, data}) => { const text = atob(data); for (let i = 0; i < text.length; i++) window.incoming[at + i] = text.charCodeAt(i); }, {at, data: bytes.subarray(at, at + slice).toString('base64')});
  await page.evaluate(async name => { await window.Taranoxa.installResource(name, 'realm', window.incoming); delete window.incoming; }, name);
}

export async function sampleFrame(page, sources) {
  const data = await page.evaluate(inputs => {
    const canvas = document.querySelector('canvas');
    const [first, next] = inputs.map(({scene:direct,visual,...rest}) => {
      const scene=direct??window.sceneGraphs.get(visual);
      return {...rest, scene, image: window.images?.get(scene.asset)};
    });
    canvas.getContext('2d').reset();
    if (next) window.Taranoxa.drawJoin(canvas, first, next);
    else window.Taranoxa.drawFrame(canvas, first.scene, first.frame, first.image);
    return canvas.toDataURL('image/png').split(',')[1];
  }, sources.map(({scene,visual,frame,alpha,via,span})=>scene?.graph?{visual,frame,alpha,via,span}:{scene,frame,alpha,via,span}));
  return Buffer.from(data, 'base64');
}

export async function renderCanvas(scene, path, preview, frame, asset) {
  return withCanvas(await bundleCanvas(false,!!scene.graph), async page => {
    if (scene.asset) await installImage(page, scene.asset, asset);
    if (scene.graph) await installGraph(page,scene,'single',asset);
    const sample = i => sampleFrame(page, [{scene, visual:'single', frame: i}]);
    if (preview) {
      await writeFile(path, await sample(frame), {flag: 'wx'});
    } else {
      const total = scene.params.seconds * video.fps;
      async function* frames() {
        for (let i = 0; i < total; i++) yield await sample(i);
      }
      await encode(frames(), total, path);
    }
  });
}
