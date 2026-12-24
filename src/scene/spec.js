import {validateGraph} from '../graph/schema.js';
import {sampleGraph} from '../graph/sample.js';
// One closed, data-only scene contract. Validate before selecting any renderer.
export const video = Object.freeze({width: 1280, height: 720, fps: 30});
// Field order defines the v1 canonical JSON and therefore the revision hash.
const profiles = {
  'image-card': {
    ranges: {zoom: [100, 125], seconds: [1, 10]},
    tones: ['original', 'mono'],
  },
  'gear-pair': {
    ranges: {driver: [16, 48], follower: [16, 48], rpm: [1, 30], seconds: [1, 10]},
    tones: ['antique', 'patina', 'xray'],
  },
  'triangle-angles': {
    ranges: {apexX: [88, 750], apexY: [162, 350], seconds: [2, 10]},
    tones: ['midnight', 'slate'],
  },
};

export function fields(value, allowed, label) {
  if (!value || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype ||
      Object.keys(value).some(key => !allowed.includes(key))) {
    throw new Error('Invalid object or unknown field in ' + label);
  }
}

export function validateScene(input) {
  if (input?.kind==='graph') {
    const scene=validateGraph(input);
    const end=scene.params.seconds*video.fps-1;
    for (const frame of [0,Math.floor(end/2),end]) sampleGraph(scene,frame,video.fps);
    return scene;
  }
  fields(input, ['version', 'kind', 'params', 'parent', 'asset'], 'scene');
  if (input.version !== 1 || typeof input.kind !== 'string' || !Object.hasOwn(profiles, input.kind)) {
    throw new Error('Unsupported scene version or kind');
  }
  const {ranges, tones} = profiles[input.kind];
  fields(input.params, [...Object.keys(ranges), 'tone'], 'params');
  const params = {};
  for (const [name, [min, max]] of Object.entries(ranges)) {
    const n = input.params[name];
    if (!Number.isInteger(n) || n < min || n > max) {
      throw new Error(name + ' must be an integer from ' + min + ' to ' + max);
    }
    params[name] = n;
  }
  if (!tones.includes(input.params.tone)) throw new Error('Expected tone in ' + tones.join(', '));
  const scene = {version: 1, kind: input.kind,
    params: {...params, seconds: input.params.seconds, tone: input.params.tone}};
  if (input.kind === 'image-card') {
    if (typeof input.asset !== 'string' || !/^[0-9a-f]{64}$/.test(input.asset)) throw new Error('Expected PNG SHA-256');
    scene.asset = input.asset;
  } else if (Object.hasOwn(input, 'asset')) throw new Error('Unexpected asset');
  if (Object.hasOwn(input, 'parent')) {
    if (typeof input.parent !== 'string' || !/^[0-9a-f]{64}$/.test(input.parent)) {
      throw new Error('Invalid parent fingerprint');
    }
    scene.parent = input.parent;
  }
  return scene;
}

export function parameterGuide(kind = 'gear-pair') {
  if (!Object.hasOwn(profiles, kind)) throw new Error('Unsupported scene kind');
  const {ranges, tones} = profiles[kind];
  return {integerRangesInclusive: structuredClone(ranges), tone: [...tones]};
}
