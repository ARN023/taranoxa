import {writeFile} from 'node:fs/promises';
import {context} from '../src/scene/bridge.js';
import {readJSON,readScene} from '../src/scene/files.js';
import {SceneLibrary} from '../src/scene/library.js';
import {sceneId} from '../src/scene/pack.js';
import {validateScene} from '../src/scene/spec.js';

export async function libraryCommand([project, command, ...args]) {
  const arity = {add: 2, card: 2, import: 1, export: 2, get: 1, checkout: 2, review: 2,
    context: 1, adapt: 2, history: 1, preview: 2, render: 2, interactive: 2, stats: 0};
  if (!project || (command === 'search' ? args.length > 4 :
      !Object.hasOwn(arity, command) || args.length !== arity[command])) {
    throw new Error('Usage: scene library PROJECT add|card|import|export|get|checkout|search|review|context|adapt|history|preview|render|interactive|stats ... (see docs/scenepack.md)');
  }
  const [ref, path] = args;
  if (command === 'import') return SceneLibrary.importPack(project, ref);
  const scene = command === 'add' ? validateScene(await readScene(path)) : null;
  if (scene) sceneId(ref);
  const library = new SceneLibrary(project, {create: !!scene || command === 'card'});
  try {
    switch (command) {
      case 'add': return library.add(ref, scene);
      case 'card': return await library.card(ref, path);
      case 'stats': return library.stats();
      case 'get': return library.get(ref);
      case 'search': return {results: library.search(ref, {
        tone: args[1] || null, review: args[2] || null, offset: Number(args[3] ?? 0),
      })};
      case 'history': return {events: library.history(ref)};
      case 'context': return {context: context(library.get(ref).scene)};
      case 'review': return library.review(ref, await readJSON(path));
      case 'adapt': return library.adapt(ref, await readJSON(path));
      case 'export': return await library.exportPack(ref, path);
      case 'interactive':
      case 'preview':
      case 'render': return await library.render(ref, path, command);
      case 'checkout': {
        const item = library.get(ref);
        await writeFile(path, JSON.stringify(item.scene, null, item.scene.graph?0:2) + '\n', {flag: 'wx'});
        return {ref: item.ref, artifact: path};
      }
    }
  } finally {
    library.close();
  }
}
