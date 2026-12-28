import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createReadStream, existsSync} from 'node:fs';
import {link, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {dirname, join, resolve} from 'node:path';
import {promisify} from 'node:util';
import {performVoice} from '../src/scene/voice-pose.js';
import {sha256} from '../src/scene/assets.js';
import {FrameCache} from '../src/scene/frame-cache.js';
import {SceneLibrary} from '../src/scene/library.js';
import {compileProject, frameKey, sourcesAt} from '../src/scene/project.js';
import {video} from '../src/scene/spec.js';
import {nameOf, needsOf} from '../src/realm/spec.js';
import {araOf} from '../src/realm/roster.js';
import {stamp, workshop} from '../src/realm/workshop.js';
import {browserPath, canvasFlags, encode, installImage, installGraph, installRealm, sampleFrame, withCanvas} from './canvas-render.mjs';
import {bundleCanvas} from './scene-bundle.mjs';

const run = promisify(execFile);

async function fileHash(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

async function rendererID(page, browser, bundle, webgl, size) {
  const device=webgl?await page.evaluate(()=>{
    const gl=document.createElement('canvas').getContext('webgl2');
    if (!gl) throw new Error('3D scenes require WebGL 2');
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    const name=gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  }):null;
  // Rasterize representative glyphs to detect changes in system font fallback.
  const glyphs = await page.evaluate(() => {
    const canvas = document.querySelector('canvas'), g = canvas.getContext('2d');
    let y = 0;
    for (const face of ['sans-serif', '"Courier New", monospace']) {
      for (const weight of [400, 600, 700]) {
        g.font = weight + ' 30px ' + face;
        g.fillText('∠ABC 0123456789 °÷≈ rpm CLOCKWISE The angles together', 0, y += 50);
      }
    }
    return canvas.toDataURL();
  });
  return sha256(JSON.stringify([process.platform, process.arch, browser, await fileHash(browserPath()),
    video, size, canvasFlags, sha256(glyphs), sha256(bundle), String(sampleFrame), String(installImage),device,String(installGraph)]));
}

async function quality(path, total, signal, sizeHint) {
  const options = {windowsHide: true, timeout: 120000, signal, maxBuffer: 2 * 1024 * 1024};
  const {stdout} = await run(process.env.TARANOXA_FFPROBE || 'ffprobe',
    ['-v','error','-count_frames','-show_entries','stream=codec_name,width,height,avg_frame_rate,nb_read_frames,pix_fmt',
      '-of','json',path], options);
  const {streams} = JSON.parse(stdout), [v] = streams;
  if (streams.length !== 1 || v.codec_name !== 'h264' || v.pix_fmt !== 'yuv420p' ||
      v.width !== sizeHint.width || v.height !== sizeHint.height ||
      v.avg_frame_rate !== video.fps + '/1' || Number(v.nb_read_frames) !== total) {
    throw new Error('Unexpected stream, dimensions, frame rate or frame count');
  }
  const {stdout: samples} = await run(process.env.TARANOXA_FFMPEG || 'ffmpeg',
    ['-v','error','-xerror','-i',path,'-vf','scale=32:18:flags=area,format=gray','-f','rawvideo','pipe:1'],
    {...options, encoding: 'buffer'});
  const size = 32 * 18;
  if (samples.length !== total * size) throw new Error('Incomplete decoded video');
  const lowContrast = [];
  for (let i = 0; i < total; i++) {
    const pixels = samples.subarray(i * size, (i + 1) * size);
    if (Math.max(...pixels) - Math.min(...pixels) < 8) lowContrast.push(i);
  }
  return {stream: v, lowContrast, contrastThreshold: 8,
    checks: {stream: 'pass', decode: 'pass', audio: 'skipped', readability: 'unknown'},
    warnings: lowContrast.length ? ['Review low-contrast frames at full size'] : []};
}

async function produce(plan, project, target, {frame, full = false, signal, onProgress,cacheMiB,crf,surface,lanes=1,atelier}) {
  const size=surface?{width:surface.width,height:surface.height}:{width:video.width,height:video.height};
  if(surface&&plan.shots.some(s=>!s.scene.graph))throw Error('Native format requires graph scenes');
  const started=performance.now();
  const timing={drawMs:0,cacheReadMs:0,framesAndEncodeMs:0};
  const preview = frame !== undefined;
  const start = preview ? frame : 0, end = preview ? frame + 1 : plan.total;
  if (preview) sourcesAt(plan, frame);
  const graphs=plan.shots.filter(s=>s.scene.graph);
  const bundle = await bundleCanvas(false,graphs.length>0);
  const report = {...plan.summary, mode: preview ? 'preview' : 'render', range: [start, end],
    cache: {enabled: !full, hits: 0, drawn: 0, repairs: 0, skipped: 0},
    shots: plan.summary.shots.map(s => ({...s, soloDrawn: 0, soloHits: 0, overlapDrawn: 0, overlapHits: 0}))};
  // Bodies and hanging cloth are sewn and rehearsed before the first frame.
  const wanted=new Map(graphs.flatMap(s=>needsOf(s.scene)).map(need=>[nameOf(need),need])),realm=new Map();
  if(wanted.size){
    const shop=workshop(atelier??join(project,'..','realm'));
    await Promise.all([...wanted].map(async([name,need])=>{realm.set(name,await shop.get(need,signal));onProgress?.({preparing:realm.size,of:wanted.size})}));
  }
  await withCanvas(bundle, async (page, browser, open) => {
    report.browser = browser;
    report.renderer = await rendererID(page, browser, bundle,graphs.some(s=>s.scene.graph.layers.some(l=>['3d','matte','realm'].includes(l.space)||l.relief)),size);
    if (realm.size) {
      // An edited cast model must invalidate cached frames even if the script is unchanged.
      const models = [...wanted].filter(([, need]) => araOf(need.who)).map(([name]) => sha256(realm.get(name)));
      report.renderer = sha256(report.renderer + stamp + models.sort().join(''));
    }
    const cache = full ? null : new FrameCache(project,cacheMiB);
    const resources=new Map([...plan.assets].map(([hash,{bytes}])=>[hash,bytes]));
    const pages=[page];
    // The finest levels fill the memory of a small graphics card on their own.
    const heavy=graphs.some(s=>s.scene.graph.layers.some(l=>['ultra','cinematic'].includes(l.finish?.level)||l.finish?.scale>1.4));
    while (!preview && pages.length<(realm.size?Math.min(lanes,heavy?1:2):lanes)) pages.push(await open());
    const crew=pages.map(page=>({page,loaded:new Set(),installed:new Set(),graphAssets:new Set(),busy:Promise.resolve()}));
    async function draw(i,{page,loaded,installed,graphAssets}) {
      signal?.throwIfAborted();
      const sources = sourcesAt(plan, i);
      const id = frameKey(report.renderer, sources);
      const lookup=performance.now();
      let png = cache?.get(id);
      timing.cacheReadMs+=performance.now()-lookup;
      const hit = !!png;
      if (!hit) {
        for (const {scene,visual} of sources) {
          if (scene.graph && !installed.has(visual)) {
            await installGraph(page,scene,visual,resources,graphAssets);
            for (const name of needsOf(scene).map(nameOf)) if (!graphAssets.has(name)) { await installRealm(page,name,realm.get(name)); graphAssets.add(name); }
            installed.add(visual);
          }
          if (scene.asset && !loaded.has(scene.asset)) {
            await installImage(page, scene.asset, plan.assets.get(scene.asset).bytes);
            loaded.add(scene.asset);
          }
        }
        const began=performance.now();
        png = await sampleFrame(page, sources);
        timing.drawMs+=performance.now()-began;
        signal?.throwIfAborted();
        cache?.put(id, png);
      }
      return {png,hit,sources};
    }
    async function* frames() {
      // Frames are drawn side by side but always leave in order.
      const ahead=[], most=crew.length===1?1:crew.length*2;
      let next=start;
      for (let i = start; i < end; i++) {
        while (next<end&&ahead.length<most) {
          const lane=crew[(next-start)%crew.length],n=next++;
          const job=lane.busy.then(()=>draw(n,lane));
          lane.busy=job.catch(()=>{});
          ahead.push(job);
        }
        const {png,hit,sources}=await ahead.shift();
        report.cache[hit ? 'hits' : 'drawn']++;
        const metric = (sources.length === 1 ? 'solo' : 'overlap') + (hit ? 'Hits' : 'Drawn');
        for (const {index} of sources) report.shots[index][metric]++;
        onProgress?.({frame: i, hit, total: plan.total});
        signal?.throwIfAborted();
        yield png;
      }
    }
    try {
      if (preview) {
        for await (const png of frames()) await writeFile(target, png, {flag: 'wx'});
      } else {
        const startEncode=performance.now();
        await encode(frames(), plan.total, target, signal,crf);
        timing.framesAndEncodeMs=performance.now()-startEncode;
      }
      if (cache) Object.assign(report.cache, {repairs: cache.repairs, skipped: cache.skipped});
    } finally { cache?.close(); }
  },size);
  if (!preview) {
    const qc=performance.now();
    report.quality = await quality(target, plan.total, signal, size);
    timing.qualityMs=performance.now()-qc;
    for (const s of report.shots) {
      s.lowContrastFrames = report.quality.lowContrast.filter(i => i >= s.start && i < s.end).length;
      s.checks = {trim: 'pass', asset: s.asset || s.dependencies?.length ? 'pass' : 'skipped',
        contrast: s.lowContrastFrames ? 'review' : 'pass'};
    }
  }
  report.sha256 = await fileHash(target);
  report.timing={...timing,produceMs:performance.now()-started};
  return report;
}

export async function renderProject(project, input, output, options = {}) {
  const {signal, frame} = options;
  signal?.throwIfAborted();
  const artifact = resolve(output), sidecar = artifact + '.json';
  if (!artifact.endsWith(frame === undefined ? '.mp4' : '.png')) throw new Error('Expected .mp4 or preview .png');
  if (existsSync(artifact) || existsSync(sidecar)) throw new Error('Output or report already exists');
  const library = new SceneLibrary(project);
  let plan;
  try { plan = await compileProject(library, input); }
  finally { library.close(); }
  signal?.throwIfAborted();
  const faces=options.narration?performVoice(plan,options.narration.bytes,options.narration.offset):0;
  const work = await mkdtemp(join(dirname(artifact), '.taranoxa-job-'));
  try {
    const target = join(work, frame === undefined ? 'output.mp4' : 'preview.png');
    const report = await produce(plan, project, target, options);
    if(faces)report.voiceFaces=faces;
    await writeFile(target + '.json', JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
    signal?.throwIfAborted();
    // Hard links publish complete files without clobbering another job.
    await link(target, artifact);
    await link(target + '.json', sidecar);
    return {artifact, sidecar, report};
  } finally {
    await rm(work, {recursive: true, force: true, maxRetries: 3});
  }
}
