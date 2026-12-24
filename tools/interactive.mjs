import {writeFile} from 'node:fs/promises';
import {fingerprint} from '../src/scene/bridge.js';
import {validateScene, video} from '../src/scene/spec.js';
import {bundleCanvas} from './scene-bundle.mjs';

export async function exportInteractive(input, output, assets) {
  if (!output.endsWith('.html')) throw new Error('Expected a new .html file');
  const scene = validateScene(input);
  if (scene.graph) {
    const {verifyResources}=await import('../src/graph/assets.js');
    const {exportGraphInteractive}=await import('./graph-interactive.mjs');
    verifyResources(scene,assets);
    return exportGraphInteractive(scene,output,assets);
  }
  if (scene.asset) throw new Error('Interactive HTML does not support image cards');
  const triangle = scene.kind === 'triangle-angles';
  const title = triangle ? 'Triangle angles' : 'Gear speed';
  const script = await bundleCanvas(true);
  const data = JSON.stringify(scene).replaceAll('<', '\\u003c');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${title} · Taranoxa</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;background:#070f1b;color:#edf4ff;font:16px system-ui;max-width:min(1160px,146vh);padding:18px 4%}
header,nav,footer{display:flex;align-items:center;gap:16px;flex-wrap:wrap}header,footer{justify-content:space-between}
header{margin:0 0 15px}strong{letter-spacing:.16em;font-size:13px}span,label{color:#adbed4;font-size:14px}
canvas{display:block;width:100%;border-radius:12px}nav{padding:16px 0;border-bottom:1px solid #304259}
button{border:1px solid #41546e;background:#16263b;font:600 14px system-ui;color:inherit;padding:10px 18px;border-radius:7px;cursor:pointer}
button:hover{border-color:#65dfc7}button:disabled{opacity:.5;cursor:default}
#play{min-width:94px;background:#65dfc7;color:#081626;border:0}input{accent-color:#65dfc7;cursor:pointer}
nav input{flex:1;min-width:65px}#controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:22px;margin:20px 0}
label input{display:block;width:100%;margin:10px 0}b{float:right;color:#edf4ff}output{font-variant-numeric:tabular-nums;color:#8fe8d5}
</style></head>
<body data-revision="${fingerprint(scene)}">
<header><strong>TARANOXA</strong><span>${triangle ? 'Drag vertex C or adjust the sliders. Watch how the angles change.' : 'Change the tooth counts to explore the speed ratio.'}</span></header>
<canvas width="${video.width}" height="${video.height}" aria-label="${title} diagram"></canvas>
<nav><button id="play">Replay</button><input type="range" id="time" min="0" aria-label="Frame"><button id="reset">Reset</button></nav>
<div id="controls"></div>
<footer><output aria-live="polite"></output><button id="save" disabled>Save changes as patch</button></footer>
<script>${script}
Taranoxa.mount(${data});</script></body></html>`;
  await writeFile(output, html, {flag:'wx'});
}
