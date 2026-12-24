import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {dependencies} from '../src/graph/schema.js';
import {fingerprint} from '../src/scene/bridge.js';
import {video} from '../src/scene/spec.js';

// The caller validates scene and assets. Embed only the exact dependency set.
export async function exportGraphInteractive(scene, output, assets) {
  if (!output.endsWith('.html')) throw new Error('Expected a new .html file');
  const revision = fingerprint(scene);
  const resources = dependencies(scene).map(({hash,kind}) => {
    const bytes = assets?.get(hash);
    if (!Buffer.isBuffer(bytes) || createHash('sha256').update(bytes).digest('hex') !== hash) {
      throw new Error('Missing or changed graph resource ' + hash);
    }
    return [hash,kind,bytes.toString('base64')];
  });
  const data = JSON.stringify({scene,resources}).replaceAll('<','\\u003c');
  const result = await build({
    entryPoints:[fileURLToPath(new URL('../src/graph/player.js',import.meta.url))],
    bundle:true,write:false,format:'iife',platform:'browser',minify:true,target:'es2022',
  });
  const script = result.outputFiles[0].text.replaceAll('\r\n','\n');
  if (/<\/script/i.test(script)) throw new Error('Unexpected closing tag in player bundle');
  const integrity = createHash('sha256').update(script).digest('base64');
  const notice=(await readFile(new URL('../notices/three/LICENSE',import.meta.url),'utf8'))
    .replaceAll('&','&amp;').replaceAll('<','&lt;');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${integrity}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>Taranoxa · Scene preview</title>
<style>
*{box-sizing:border-box}
body{margin:0 auto;padding:18px clamp(14px,3vw,36px);max-width:min(1260px,144vh);background:#080f1a;color:#ecf3ff;font:15px system-ui,sans-serif;--mint:#72edd0;color-scheme:dark}
header,nav,footer,header strong,label span{display:flex;align-items:center;justify-content:space-between;gap:14px}
header{margin-bottom:15px;color:#a3b4cc;font-size:13px}
strong{color:#edf6ff;font-size:13px;letter-spacing:.19em}
canvas{display:block;width:100%;height:auto;border-radius:10px;background:#101f32}
nav{padding:15px 0;border-bottom:1px solid #263a52}
button{font:600 14px system-ui;background:#16243a;color:inherit;border:1px solid #3d516d;border-radius:7px;padding:9px 14px;cursor:pointer}
button:hover:not(:disabled){border-color:var(--mint)}
button:disabled{cursor:default;opacity:.5}
:focus-visible{outline:2px solid var(--mint);outline-offset:4px}
#play{background:var(--mint);color:#081821;border-color:transparent;min-width:84px}
input{accent-color:var(--mint);margin:0;cursor:pointer;min-width:0;height:24px}
nav input{flex:1}
output,b{color:var(--mint);font:500 14px ui-monospace,monospace;font-variant-numeric:tabular-nums}
#controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:18px 32px}
#controls:not(:empty){padding:20px 0}
label{min-width:0;overflow-wrap:anywhere;color:#bdcfe5}
label input{display:block;width:100%;margin-top:6px}
footer{color:#a3b4cc;font-size:13px}
#status[data-error]{color:#ffb79f}
@media(max-width:580px){
header{font-size:11px}
nav{display:grid;grid-template-columns:auto 1fr auto;gap:9px}
#time{grid-row:1;grid-column:1/-1;width:100%}
output{text-align:center}
}
</style></head>
<body data-revision="${revision}">
<header><strong><svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path fill="#72edd0" d="M11 1 22 21h-5L11 10 5 21H0Z"/><circle fill="#f2c078" cx="11" cy="18" r="2.6"/></svg>TARANOXA</strong>
<span>${video.width} × ${video.height} · ${video.fps} fps · ${scene.params.seconds} s</span></header>
<main>
<canvas width="${video.width}" height="${video.height}" aria-label="Animated scene"></canvas>
<nav aria-label="Playback"><button id="play" disabled>Play</button>
<input type="range" id="time" min="0" aria-label="Frame" disabled>
<output id="frame" for="time" aria-live="off"></output><button id="reset" disabled>Reset</button></nav>
<div id="controls"></div></main>
<footer><span id="status" role="status">Preparing preview…</span>
<button id="save" disabled>Save patch</button></footer><details><summary>Third-party license</summary><pre>${notice}</pre></details>
<script type="application/json" id="graph-data">${data}</script>
<script>${script}</script></body></html>`;
  await writeFile(output,html,{flag:'wx'});
}
