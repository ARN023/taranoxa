import {writeFile} from 'node:fs/promises';
import {readJSON,readScene} from '../src/scene/files.js';
import {adapt, context, fingerprint} from '../src/scene/bridge.js';
import {validateScene, video} from '../src/scene/spec.js';

async function main([command, ...args]) {
  if (command === 'library') {
    const {libraryCommand} = await import('./scene-library.mjs');
    return {ok: true, ...await libraryCommand(args)};
  }
  const arity = {validate: 1, context: 1, adapt: 3, preview: 2, render: 2, interactive: 2};
  if (!Object.hasOwn(arity, command) || args.length !== arity[command]) {
    throw new Error('Usage: scene validate|context scene.json / adapt scene.json patch.json new.json / preview|render|interactive scene.json new.png|new.mp4|new.html / library PROJECT COMMAND ...');
  }
  let scene = validateScene(await readScene(args[0]));
  if (command === 'context') return context(scene);
  if (command === 'adapt') {
    scene = adapt(scene, await readJSON(args[1]));
    await writeFile(args[2], JSON.stringify(scene, null, scene.graph?0:2) + '\n', {flag: 'wx'});
  }
  if (command === 'interactive') {
    const {exportInteractive} = await import('./interactive.mjs');
    await exportInteractive(scene, args[1]);
  }
  if (command === 'render' || command === 'preview') {
    const {renderScene} = await import('./scene-render.mjs');
    await renderScene(scene, args[1], command);
  }
  return {ok: true, fingerprint: fingerprint(scene), frames: video.fps * scene.params.seconds,
    ...(command === 'validate' ? {} : {artifact: args.at(-1)})};
}

main(process.argv.slice(2)).then(result => console.log(JSON.stringify(result))).catch(error => {
  console.error(JSON.stringify({ok: false, error: error.message}));
  process.exitCode = 1;
});
