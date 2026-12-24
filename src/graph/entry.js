import {drawGraph} from './draw.js';
import {drawFrame as drawLegacy} from '../scene/draw.js';
export {dissolveAt} from '../scene/dissolve.js';
export {mixFrame} from '../scene/transition.js';
export {installResource} from './draw.js';
export {curve} from './expression.js';

export function drawFrame(canvas,scene,frame,image) {
  if (scene.kind==='graph') return drawGraph(canvas,scene,frame);
  return drawLegacy(canvas,scene,frame,image);
}
