import {adapt, context, fingerprint} from './bridge.js';
import {fields, video} from './spec.js';

function select(plan, index) {
  if (!Number.isInteger(index) || !plan.shots[index]) throw new Error('Invalid shot index');
  return plan.shots[index];
}

// Deliberately omit IDs, local paths, private reviews, asset bytes and unrelated shots.
export function shotContext(plan, index) {
  const shot = select(plan, index);
  const {kind, params, editable, task, example} = context(shot.scene);
  editable.integerRangesInclusive.seconds[0] = Math.max(
    editable.integerRangesInclusive.seconds[0], Math.ceil(shot.out / video.fps));
  return {kind, params, editable, fps: video.fps, trim: [shot.in, shot.out],
    task: task + ' Preserve project and shot. Do not change trim or source assets.',
    example: {...example, project: plan.summary.digest, shot: index}};
}

export function inspectResponse(plan, index, response) {
  const shot = select(plan, index);
  fields(response, ['version','project','shot','base','set'], 'shot response');
  if (response.project !== plan.summary.digest || response.shot !== index) throw new Error('Project or shot mismatch');
  const {version, base, set} = response;
  const next = adapt(shot.scene, {version,base,set});
  if (next.params.seconds * video.fps < shot.out) throw new Error('Response invalidates trim');
  const changes = {};
  for (const key of Object.keys(next.params)) {
    if (shot.scene.params[key] !== next.params[key]) {
      changes[key] = {from:shot.scene.params[key], to:next.params[key]};
    }
  }
  return {shot:index, range:[shot.start,shot.end], before:base, after:fingerprint(next), changes};
}

// An application may supply an async provider. A proposal never mutates a project.
export async function proposeShot(plan, index, provider) {
  const response = await provider(shotContext(plan,index));
  return {response, diff:inspectResponse(plan,index,response)};
}

export function applyResponse(library, plan, index, response) {
  const diff = inspectResponse(plan,index,response);
  const {version,base,set} = response;
  const ref = plan.shots[index].ref;
  if (library.get(ref).review === 'rejected') throw new Error('Rejected scene');
  const item = library.adapt(ref,{version,base,set});
  if (item.review === 'rejected') throw new Error('Rejected revision');
  const shots = plan.shots.map(({ref,in:from,out,overlap},i) => ({
    ref: i === index ? item.ref : ref, in:from, out, overlap,
  }));
  return {input:{version:1,shots}, diff, ref:item.ref};
}
