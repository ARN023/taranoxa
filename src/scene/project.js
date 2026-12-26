import {dissolveAt} from './dissolve.js';
import {transitions} from './transition.js';
import {fields, video} from './spec.js';
import {inspectPNG, sha256} from './assets.js';
import {parseJSON, readBounded} from './files.js';
import {verifyResources} from '../graph/assets.js';
import {dependencies} from '../graph/schema.js';
import {checkFinish, refine} from '../realm/finish.js';

const maxShots = 32, maxFrames = video.fps * 60;
export async function readProject(path) {
  return parseJSON(await readBounded(path, 16384));
}

export function createProject(library, refs) {
  return {version: 1, shots: refs.map(ref => {
    const item = library.get(ref);
    return {ref: item.ref, in: 0, out: item.scene.params.seconds * video.fps, overlap: 0};
  })};
}

// Intervals are half open. overlap belongs to the incoming shot.
export async function compileProject(library, input) {
  fields(input, ['version', 'shots', 'finish'], 'project');
  if (input.finish !== undefined) checkFinish(input.finish);
  if (input.version !== 1 || !Array.isArray(input.shots) || !input.shots.length ||
      input.shots.length > maxShots) throw new Error('Expected project v1 with 1–32 shots');
  const shots = [], assets = new Map(), spec = {version: 1, shots: [], ...(input.finish ? {finish: input.finish} : {})};
  let total = 0, assetBytes = 0;
  for (const [index, shot] of input.shots.entries()) {
    fields(shot, ['ref', 'in', 'out', 'overlap', 'dissolve', 'via'], 'shot');
    const {ref, in: from, out, overlap} = shot;
    if (typeof ref !== 'string' || !/^[a-z][a-z0-9-]{0,47}@[a-f0-9]{64}$/.test(ref)) {
      throw new Error('Shot ' + index + ' requires id@revision');
    }
    const {review, ...stored} = library.get(ref), scene = refine(stored.scene, input.finish);
    // Another finish makes other pictures, so it counts in the name they are kept under.
    const visual = scene === stored.scene ? stored.visual : sha256(JSON.stringify([stored.visual, input.finish]));
    if (review === 'rejected') throw new Error('Rejected scene in shot ' + index);
    if (![from, out].every(Number.isInteger) || from < 0 || from >= out || out > scene.params.seconds * video.fps) {
      throw new Error('Invalid trim in shot ' + index);
    }
    const previous = shots.at(-1);
    if (!Number.isInteger(overlap) || overlap < 0 || overlap > video.fps || overlap >= out - from ||
        (!previous ? overlap !== 0 : overlap >= previous.end - previous.start - previous.overlap)) {
      throw new Error('Invalid overlap in shot ' + index + '. Keep at least one solo frame per shot');
    }
    const dissolve=shot.dissolve??0;
    if(!Number.isInteger(dissolve)||dissolve<0||dissolve>(shot.via?15:12)||dissolve&&(!previous||overlap||previous.overlap||
       dissolve+(previous.dissolve??0)>previous.out-previous.in||dissolve>out-from)||previous?.dissolve&&overlap)
      throw Error('Invalid dissolve');
    if(shot.via!==undefined&&(!dissolve||!transitions.includes(shot.via)))throw Error('Invalid transition');
    const start = total - overlap;
    total = start + out - from;
    if (total > maxFrames) throw new Error('Project exceeds one minute');
    if (scene.asset && !assets.has(scene.asset)) {
      const bytes = await library.asset(ref);
      const info = inspectPNG(bytes, scene.asset);
      assetBytes += info.bytes + info.width * info.height * 4;
      if (assetBytes > 64 * 1024 * 1024) throw new Error('Asset budget exceeded');
      assets.set(scene.asset, {bytes, info});
    }
    if (scene.graph) {
      const resources=await library.asset(ref);
      for (const info of verifyResources(scene,resources)) {
        if (assets.has(info.sha256)) continue;
        assetBytes+=info.bytes+(info.width?info.width*info.height*4:info.bytes*4);
        if (assetBytes>64*1024*1024) throw new Error('Asset budget exceeded');
        assets.set(info.sha256,{bytes:resources.get(info.sha256),info});
      }
    }
    const placement = {ref, in: from, out, overlap,...dissolve?{dissolve}:{},...shot.via?{via:shot.via}:{}};
    spec.shots.push(placement);
    shots.push({...placement, index, start, end: total, visual, review, scene});
  }
  const summary = {version: 1, digest: sha256(JSON.stringify(spec)), video, frames: total,
    assets: [...assets.values()].map(a => a.info),
    shots: shots.map(({scene, ...shot}) => ({...shot, kind: scene.kind, asset: scene.asset ?? null,
      ...(scene.graph?{dependencies:dependencies(scene)}:{})}))};
  return {shots, assets, total, summary};
}

export function sourcesAt(plan, frame) {
  if (!Number.isInteger(frame) || frame < 0 || frame >= plan.total) throw new Error('Frame outside project');
  for(const s of plan.shots){
    const alpha=dissolveAt(frame,s.start,s.dissolve);
    if(alpha===undefined)continue;
    const prev=plan.shots[s.index-1];
    return [prev,s].map(({index,scene,visual,start,in:from,out},j)=>({
      index,scene,visual,frame:s.via?Math.min(scene.params.seconds*video.fps-1,Math.max(0,from+frame-start)):Math.min(out-1,Math.max(from,from+frame-start)),alpha:j?alpha:1,...j&&s.via?{via:s.via,span:2*s.dissolve}:{}
    }));
  }
  return plan.shots.filter(s => frame >= s.start && frame < s.end).map(s => {
    const offset = frame - s.start;
    return {index: s.index, scene: s.scene, visual: s.visual, frame: s.in + offset,
      alpha: offset < s.overlap ? (offset + 1) / (s.overlap + 1) : 1};
  });
}

export function frameKey(renderer, sources) {
  return sha256(JSON.stringify([renderer, sources.map(s => [s.visual, s.frame, s.alpha, ...(s.via ? [s.via, s.span] : [])])]));
}
