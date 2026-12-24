import {drawFrame as drawGears} from './gears.js';
import {drawTriangle} from './triangle.js';
export {mixFrame} from './transition.js';

import {video} from './spec.js';

export function drawFrame(canvas, scene, frame, image) {
  switch (scene.kind) {
    case 'gear-pair': return drawGears(canvas, scene, frame);
    case 'triangle-angles': return drawTriangle(canvas, scene, frame);
    case 'image-card': {
      if (!image) throw new Error('Missing image-card asset');
      const {width, height} = canvas;
      const {seconds, zoom, tone} = scene.params;
      const t = frame / (video.fps * seconds - 1);
      const scale = Math.max(width / image.width, height / image.height) *
        (1 + (zoom / 100 - 1) * t * t * (3 - 2 * t));
      const w = image.width * scale, h = image.height * scale;
      const g = canvas.getContext('2d');
      g.save();
      g.fillStyle = '#081626';
      g.fillRect(0, 0, width, height);
      if (tone === 'mono') g.filter = 'grayscale(1)';
      g.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
      g.restore();
      return;
    }
    default: throw new Error('Unsupported scene kind');
  }
}
