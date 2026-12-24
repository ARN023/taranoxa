import {constants, existsSync} from 'node:fs';
import {copyFile, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {validateScene, video} from '../src/scene/spec.js';
import {inspectPNG} from '../src/scene/assets.js';
import {verifyResources} from '../src/graph/assets.js';

export async function renderScene(input, output, mode, options = {}) {
  const scene = validateScene(input);
  const preview = mode === 'preview';
  const renderer = options.renderer ?? process.env.TARANOXA_RENDERER ?? 'canvas';
  const total = scene.params.seconds * video.fps;
  const frame = options.frame ?? Math.floor(total / 2);
  if (!Number.isInteger(frame) || frame < 0 || frame >= total) throw new RangeError('Frame outside scene');
  if (!(preview || mode === 'render') || !output.endsWith(preview ? '.png' : '.mp4')) {
    throw new Error('Expected preview .png or render .mp4');
  }
  if (existsSync(output)) throw new Error('Output already exists');
  if (scene.graph) {
    if (renderer!=='canvas') throw new Error('Use the Canvas/WebGL graph renderer');
    verifyResources(scene,options.asset);
  }
  if (scene.asset) {
    if (!options.asset || renderer !== 'canvas') throw new Error('Use library preview/render with Canvas for image cards');
    inspectPNG(options.asset, scene.asset);
  }
  if (renderer !== 'canvas') throw new Error('This distribution supports the canvas renderer only');
  const {renderCanvas} = await import('./canvas-render.mjs');
  const work = await mkdtemp(join(tmpdir(), 'taranoxa-canvas-'));
  const path = join(work, preview ? 'frame.png' : 'scene.mp4');
  try {
    await renderCanvas(scene, path, preview, frame, options.asset);
    await copyFile(path, output, constants.COPYFILE_EXCL);
  } finally {
    await rm(work, {recursive: true, force: true});
  }
}
