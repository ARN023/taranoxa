import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

// Only these local entry points are compiled. Scene data never becomes a module path.
export async function bundleCanvas(interactive = false, graph = false) {
  const entry = graph ? '../src/graph/entry.js' : interactive ? '../src/scene/interactive.js' : '../src/scene/draw.js';
  const result = await build({
    entryPoints: [fileURLToPath(new URL(entry, import.meta.url))],
    bundle: true, write: false, format: 'iife', platform: 'browser',
    globalName: 'Taranoxa', minify: true, target: 'es2022',
  });
  return result.outputFiles[0].text;
}
