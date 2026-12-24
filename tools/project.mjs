import {writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {readJSON} from '../src/scene/files.js';
import {applyResponse, inspectResponse, shotContext} from '../src/scene/shot-bridge.js';
import {SceneLibrary} from '../src/scene/library.js';
import {compileProject, createProject, readProject} from '../src/scene/project.js';
import {renderProject} from './project-render.mjs';

async function main([project, command, path, ...args]) {
  const usage = 'project DIR init FILE REF... / validate FILE / context FILE INDEX / diff FILE INDEX RESPONSE / apply FILE INDEX RESPONSE NEW.json / preview FILE FRAME NEW.png / render FILE NEW.mp4 [--full]';
  if (!project || !path) throw new Error(usage);
  const arity = {context:1, diff:2, apply:3};
  if (Object.hasOwn(arity,command)) {
    if (args.length !== arity[command] || !/^\d+$/.test(args[0])) throw new Error(usage);
    const index = Number(args[0]);
    const library = new SceneLibrary(project);
    try {
      const plan = await compileProject(library,await readProject(path));
      if (command === 'context') return {context:shotContext(plan,index)};
      const response = await readJSON(args[1]);
      if (command === 'diff') return {diff:inspectResponse(plan,index,response)};
      const artifact = args[2];
      if (!artifact.endsWith('.json') || existsSync(artifact)) throw new Error('Expected a new project .json file');
      const {input,diff,ref} = applyResponse(library,plan,index,response);
      await writeFile(artifact,JSON.stringify(input,null,2)+'\n',{flag:'wx'});
      return {artifact,diff,ref};
    } finally { library.close(); }
  }
  if ((command === 'init' && args.length) || (command === 'validate' && !args.length)) {
    const library = new SceneLibrary(project);
    try {
      const input = command === 'init' ? createProject(library, args) : await readProject(path);
      const {summary} = await compileProject(library, input);
      if (command === 'init') await writeFile(path, JSON.stringify(input, null, 2) + '\n', {flag:'wx'});
      return summary;
    } finally { library.close(); }
  }
  const preview = command === 'preview';
  if (preview ? args.length !== 2 || !/^\d+$/.test(args[0]) :
    command !== 'render' || !(args.length === 1 || (args.length === 2 && args[1] === '--full'))) throw new Error(usage);
  const controller = new AbortController();
  const cancel = () => controller.abort();
  process.once('SIGINT', cancel);
  try {
    const options = {signal: controller.signal, frame: preview ? Number(args[0]) : undefined,
      full: !preview && args[1] === '--full'};
    const {artifact, sidecar, report} = await renderProject(project, await readProject(path),
      args[preview ? 1 : 0], options);
    return {artifact, sidecar, range: report.range, cache: report.cache, sha256: report.sha256};
  } finally { process.off('SIGINT', cancel); }
}

main(process.argv.slice(2)).then(result => console.log(JSON.stringify({ok:true, ...result}))).catch(error => {
  console.error(JSON.stringify({ok:false, error: error.message}));
  process.exitCode = error.name === 'AbortError' ? 130 : 1;
});
