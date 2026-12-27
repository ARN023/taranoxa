// Same camera, lead, time codes and render settings. PNG readback is part
// of this measurement, so the result is export latency, not live FPS.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {withCanvas, installRealm, installGraph, sampleFrame} from '../canvas-render.mjs';
import {bundleCanvas} from '../scene-bundle.mjs';
import {compose} from '../../workbench/narration.mjs';
import {workshop} from '../../src/realm/workshop.js';
import {needsOf, nameOf} from '../../src/realm/spec.js';
import {pedestrians} from '../../src/realm/passers.js';
import {validateScene} from '../../src/scene/spec.js';

const width = 832, height = 468, samples = 18, out = process.argv[2];
const median = xs => {
  const sorted = xs.slice().sort((a,b) => a-b);
  return (sorted[samples/2-1] + sorted[samples/2]) / 2;
};

await withCanvas(await bundleCanvas(false,true), async page => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.evaluate(([w,h]) => {
    const c = document.querySelector('canvas');
    c.width = w;
    c.height = h;
    // Count all GL draws, including shadow and postprocessing passes.
    window.calls = 0;
    for (const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) {
      const fn = WebGL2RenderingContext.prototype[name];
      WebGL2RenderingContext.prototype[name] = function(...args) {
        window.calls++;
        return fn.apply(this,args);
      };
    }
  }, [width,height]);
  const modes = ['off','busy'], data = {}, installed = new Set();
  const render = (visual,frame) => sampleFrame(page,[{scene:data[visual].scene,visual,frame}]);
  for (const crowd of modes) {
    const {scene} = compose('Dimas berjalan.', {
      index:1, style:'ara', seconds:4, actors:[{base:'man',name:'Dimas',ara:'dimas',action:'walk'}],
      silent:true, place:'plain', scenery:{kind:'bazaar', crowd, seed:7, mood:'warm', full:.94},
      shot:'wide', ratio:'16:9', time:'malam', seed:26,
    });
    const layer = scene.graph.layers[0];
    layer.finish = {level:'high',aa:'fine'};
    validateScene(scene);
    for (const need of needsOf(scene)) {
      if (installed.has(nameOf(need))) continue;
      await installRealm(page,nameOf(need),await workshop(tmpdir()).get(need));
      installed.add(nameOf(need));
    }
    await installGraph(page,scene,crowd,new Map());
    data[crowd] = {scene, people:pedestrians(layer.place,0,true).length, ms:[], calls:[]};
    for (const frame of [23,24,25,33]) {
      const bytes = await render(crowd,frame);
      if (out && frame === 33) await writeFile(join(out,crowd+'.png'),bytes,{flag:'wx'});
    }
  }
  for (let i=0; i<samples; i++) {
    for (const mode of i%2 ? modes : modes.slice().reverse()) {
      await page.evaluate(() => { window.calls = 0; });
      const start = performance.now();
      await render(mode,33+i);
      data[mode].ms.push(performance.now()-start);
      data[mode].calls.push(await page.evaluate(() => window.calls));
    }
  }
  assert.deepEqual(errors,[]);
  for (const [mode,{people,ms,calls}] of Object.entries(data)) {
    console.log({mode, width, height, samples, people, medianCalls:median(calls), medianMs:+median(ms).toFixed(1)});
  }
  assert.equal(median(data.busy.calls)-median(data.off.calls),2);
});
