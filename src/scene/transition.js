// Ways to pass from one shot to the next. p runs from 0 to 1 across the join.
// Every result depends only on the two images and p, so frames stay repeatable.
export const transitions = ['whip', 'slide', 'wipe', 'zoom', 'flash', 'black', 'iris', 'glitch'];

const copies = new WeakMap();
function copyOf(canvas) {
  let copy = copies.get(canvas);
  if (!copy) copies.set(canvas, copy = canvas.cloneNode());
  copy.width = canvas.width; copy.height = canvas.height;
  copy.getContext('2d').drawImage(canvas, 0, 0);
  return copy;
}
const speed = p => Math.sin(Math.PI * p);

// canvas already holds the outgoing image. incoming is the next shot at full size.
export function mixFrame(canvas, incoming, p, via) {
  const g = canvas.getContext('2d'), {width: w, height: h} = canvas;
  g.save();
  if (!via) {
    g.globalAlpha = p;
    g.drawImage(incoming, 0, 0);
    g.restore();
    return;
  }
  const before = copyOf(canvas), late = p >= .5, image = late ? incoming : before;
  // Averaging shifted copies reads as motion blur.
  const smear = (count, draw) => { for (let i = 0; i < count; i++) { g.globalAlpha = 1 / (i + 1); draw(count < 2 ? 0 : i / (count - 1) - .5); } g.globalAlpha = 1; };
  const zoomed = (picture, k) => g.drawImage(picture, w / 2 * (1 - k), h / 2 * (1 - k), w * k, h * k);
  const cover = (color, amount) => { g.globalAlpha = Math.min(1, Math.max(0, amount)); g.fillStyle = color; g.fillRect(0, 0, w, h); };
  switch (via) {
    case 'whip': {
      const reach = Math.round(speed(p) * w * .34);
      smear(9, k => { const x = Math.round(-p * w + k * reach); g.drawImage(before, x, 0); g.drawImage(incoming, x + w, 0); if (x > 0) g.drawImage(before, x - w, 0); });
      break;
    }
    case 'slide':
      g.drawImage(before, 0, Math.round(-p * h * .35));
      cover('#000000', p * .45); g.globalAlpha = 1;
      g.drawImage(incoming, 0, Math.round((1 - p) * h));
      break;
    case 'wipe': {
      const lean = h * .3, x = p * (w + lean);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(x, 0); g.lineTo(x - lean, h); g.lineTo(0, h); g.closePath(); g.clip();
      g.drawImage(incoming, 0, 0);
      break;
    }
    case 'zoom': {
      const k = late ? 1 + (1 - p) * 1.5 : 1 + p * 1.7;
      smear(7, s => zoomed(image, k * (1 + (s + .5) * speed(p) * .22)));
      break;
    }
    case 'flash': g.drawImage(image, 0, 0); cover('#ffffff', 1 - Math.abs(2 * p - 1)); break;
    case 'black': g.drawImage(image, 0, 0); cover('#000000', 1.25 * (1 - Math.abs(2 * p - 1))); break;
    case 'iris': {
      g.fillStyle = '#000000'; g.fillRect(0, 0, w, h);
      g.beginPath(); g.arc(w / 2, h * .4, Math.hypot(w, h) * .62 * Math.abs(2 * p - 1), 0, 2 * Math.PI); g.clip();
      g.drawImage(image, 0, 0);
      break;
    }
    case 'glitch': {
      const rows = 18, step = Math.ceil(h / rows), beat = Math.floor(p * 6);
      for (let i = 0; i < rows; i++) {
        const noise = Math.sin(i * 127.1 + beat * 311.7) * 43758.5453, r = noise - Math.floor(noise);
        g.drawImage(r < p ? incoming : before, 0, i * step, w, step, Math.round((r - .5) * speed(p) * w * .3), i * step, w, step);
      }
      g.globalAlpha = .28 * speed(p); g.fillStyle = beat % 2 ? '#00f0ff' : '#ff2d6a';
      for (let i = beat % 3; i < rows; i += 3) g.fillRect(0, i * step, w, Math.ceil(step / 3));
      break;
    }
    default: throw Error('Unknown transition');
  }
  g.restore();
}
