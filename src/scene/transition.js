// Ways to pass from one shot to the next. p runs from 0 to 1 across the join.
// Every result depends only on the two images and p, so frames stay repeatable.
export const transitions = ['blend', 'halo', 'ripple', 'ink', 'dust', 'paper', 'mist', 'star', 'strips', 'blocks', 'burn', 'drift', 'glide', 'zoom', 'pull', 'whip', 'sweep', 'rise', 'descend', 'orbit', 'focus', 'dive', 'emerge', 'fade', 'light', 'pass', 'slide', 'wipe', 'iris', 'flash', 'black', 'glitch'];
// Without a scene to move through, these come closest.
const plain = {halo: 'blend', ripple: 'blend', dust: 'ink', paper: 'wipe', mist: 'blend', star: 'blend', strips: 'wipe', blocks: 'blend', burn: 'ink', drift: 'blend', glide: 'blend', pull: 'blend', sweep: 'whip', descend: 'rise', orbit: 'whip', dive: 'zoom', emerge: 'blend', fade: 'black'};

const sheets = new WeakMap();
function sheet(canvas, index, width = canvas.width, height = canvas.height) {
  let list = sheets.get(canvas);
  if (!list) sheets.set(canvas, list = []);
  const copy = list[index] ??= canvas.cloneNode();
  if (copy.width !== width) copy.width = width;
  if (copy.height !== height) copy.height = height;
  const g = copy.getContext('2d');
  g.reset();
  return [copy, g];
}
const clamp = x => Math.min(1, Math.max(0, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
// Slow, very fast, slow. Speed peaks in the middle, where the eye cannot follow.
const rush = x => x < .5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2;
const pace = x => x < .5 ? 80 * x ** 4 : 80 * (1 - x) ** 4;
// Joins arrive already eased. Undo that so each kind can keep its own timing.
export const steady = p => .5 - Math.sin(Math.asin(1 - 2 * clamp(p)) / 3);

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
  const [before, bg] = sheet(canvas, 0), u = steady(p), late = u >= .5, image = late ? incoming : before;
  bg.drawImage(canvas, 0, 0);
  const scaled = (target, picture, k, alpha = 1) => { target.globalAlpha = alpha; target.drawImage(picture, w / 2 * (1 - k), h / 2 * (1 - k), w * k, h * k); };
  // Averaging shifted copies reads as motion blur.
  const smear = (target, count, draw) => { for (let i = 0; i < count; i++) { target.globalAlpha = 1 / (i + 1); draw(i / (count - 1) - .5); } target.globalAlpha = 1; };
  const cover = (color, amount) => { g.globalAlpha = clamp(amount); g.fillStyle = color; g.fillRect(0, 0, w, h); };
  // Keep only the part of the incoming picture that the painted mask allows.
  const masked = paint => { const [cut, c] = sheet(canvas, 1); paint(c); c.filter = 'none'; c.globalAlpha = 1; c.globalCompositeOperation = 'source-in'; c.drawImage(incoming, 0, 0); g.globalAlpha = 1; g.drawImage(cut, 0, 0); };
  switch (via = plain[via] ?? via) {
    case 'blend': {
      // Both pictures keep drifting in, so the dissolve feels like one movement.
      const e = smooth(u);
      g.fillStyle = '#000000'; g.fillRect(0, 0, w, h);
      scaled(g, before, 1 + .05 * e); scaled(g, incoming, 1.05 - .05 * e, e);
      break;
    }
    case 'focus': {
      const blur = Math.sin(Math.PI * u) ** 1.4 * h * .021, k = 1.045, e = smooth((u - .3) / .4);
      if (blur > .3) g.filter = 'blur(' + blur.toFixed(2) + 'px)';
      const grow = 1 + (k - 1) * Math.sin(Math.PI * u) + blur * 3 / h;
      scaled(g, before, grow); if (e > 0) scaled(g, incoming, grow, e);
      break;
    }
    case 'light': {
      const e = smooth((u - .25) / .5), glow = Math.sin(Math.PI * u) ** 1.3;
      scaled(g, before, 1 + .03 * u); scaled(g, incoming, 1.03 - .03 * u, e);
      g.globalCompositeOperation = 'screen'; g.globalAlpha = glow;
      for (const [x, y, r, inner] of [[u * 1.5 - .25, .22, .95, '#ffdf9e'], [1.15 - u * 1.2, .8, .8, '#ff8a4a'], [.5, .45, .55, '#fff4d8']]) {
        const flare = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * h);
        flare.addColorStop(0, inner); flare.addColorStop(.45, inner + '66'); flare.addColorStop(1, inner + '00');
        g.fillStyle = flare; g.fillRect(0, 0, w, h);
      }
      break;
    }
    case 'pass': {
      // Something dark crosses close to the lens and hides the cut.
      const x = (smooth(u) * 2.5 - .75) * w, half = w * .62;
      g.drawImage(before, 0, 0);
      g.save(); g.beginPath(); g.rect(0, 0, clamp(x / w) * w, h); g.clip(); g.drawImage(incoming, 0, 0); g.restore();
      const body = g.createLinearGradient(x - half, 0, x + half, 0);
      for (const [at, alpha] of [[0, '00'], [.24, 'd8'], [.38, 'ff'], [.62, 'ff'], [.76, 'd8'], [1, '00']]) body.addColorStop(at, '#0b0a12' + alpha);
      g.fillStyle = body; g.fillRect(x - half, 0, half * 2, h);
      break;
    }
    case 'ink': {
      g.drawImage(before, 0, 0);
      masked(c => {
        const grow = smooth(u * 1.04);
        c.fillStyle = '#ffffff';
        for (let i = 0; i < 26; i++) {
          const a = i * 2.39996, d = Math.sqrt(i / 26) * .62, delay = i / 26 * .42, r = smooth((grow - delay) / (1 - delay)) * h * (.2 + (i * 37 % 11) / 60);
          if (r < 1) continue;
          const x = w * .5 + Math.cos(a) * d * h * .62, y = h * .44 + Math.sin(a) * d * h, blob = c.createRadialGradient(x, y, r * .72, x, y, r);
          blob.addColorStop(0, '#ffffffff'); blob.addColorStop(1, '#ffffff00');
          c.fillStyle = blob; c.fillRect(x - r, y - r, r * 2, r * 2);
        }
        if (u > .82) { c.globalAlpha = smooth((u - .82) / .18); c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); }
      });
      break;
    }
    case 'whip': case 'rise': {
      const upright = via === 'rise', size = upright ? h : w, at = rush(u) * size, reach = pace(u) / 5 * size * .32;
      // Squeeze along the movement until neighbouring copies are one pixel apart, so
      // the streak is continuous. Slow ends stay at full sharpness.
      const count = 25, q = Math.max(1, Math.ceil(reach / count)), span = Math.ceil(size / q), [strip, c] = sheet(canvas, 1, upright ? w : span, upright ? span : h);
      const place = (picture, offset) => upright ? c.drawImage(picture, 0, offset / q, w, h / q) : c.drawImage(picture, offset / q, 0, w / q, h);
      smear(c, count, k => { const d = -at + k * reach; place(before, d); place(incoming, d + size); if (d > 0) place(before, d - size); if (d + size < 0) place(incoming, d + size * 2); });
      g.drawImage(strip, 0, 0, upright ? w : span * q, upright ? span * q : h);
      break;
    }
    case 'zoom': {
      const e = smooth((u - .36) / .28), blur = pace(u) / 5 * .3, half = blur > .04 ? 2 : 1, [soft, c] = sheet(canvas, 1, Math.ceil(w / half), Math.ceil(h / half)), W = w / half, H = h / half;
      const near = (picture, k) => c.drawImage(picture, W / 2 * (1 - k), H / 2 * (1 - k), W * k, H * k);
      smear(c, 19, k => near(before, (1 + rush(clamp(u * 1.5)) * .9) * (1 + (k + .5) * blur)));
      g.drawImage(soft, 0, 0, W * half, H * half);
      if (e > 0) { c.clearRect(0, 0, W, H); smear(c, 19, k => near(incoming, (1.5 - .5 * rush(clamp(u * 1.5 - .5))) * (1 + (k + .5) * blur))); g.globalAlpha = e; g.drawImage(soft, 0, 0, W * half, H * half); }
      break;
    }
    case 'slide': {
      const e = rush(u) * .5 + smooth(u) * .5;
      g.drawImage(before, 0, Math.round(-e * h * .32));
      cover('#000000', e * .5); g.globalAlpha = 1;
      g.shadowColor = '#000000aa'; g.shadowBlur = h * .05;
      g.drawImage(incoming, 0, Math.round((1 - e) * h));
      break;
    }
    case 'wipe': {
      g.drawImage(before, 0, 0);
      masked(c => {
        const e = smooth(u), soft = .16, at = e * (1 + soft * 2) - soft, edge = c.createLinearGradient(0, h * .08, w, h * -.08 + h * .16);
        edge.addColorStop(0, '#ffffff'); edge.addColorStop(clamp(at - soft), '#ffffff'); edge.addColorStop(clamp(at + soft), '#ffffff00'); edge.addColorStop(1, at - soft >= 1 ? '#ffffff' : '#ffffff00');
        c.fillStyle = edge; c.fillRect(0, 0, w, h);
      });
      break;
    }
    case 'flash': g.drawImage(image, 0, 0); cover('#fffaf0', (1 - Math.abs(2 * u - 1)) ** 1.5 * 1.15); break;
    // Out, a breath of darkness, then in.
    case 'black': g.drawImage(image, 0, 0); cover('#000000', smooth((1 - Math.abs(2 * u - 1)) * 1.3)); break;
    case 'iris': {
      const open = smooth(Math.abs(2 * u - 1)), r = Math.hypot(w, h) * .66 * open, hole = g.createRadialGradient(w / 2, h * .4, r * .86, w / 2, h * .4, Math.max(1, r));
      g.drawImage(image, 0, 0);
      if (open < 1) { hole.addColorStop(0, '#00000000'); hole.addColorStop(1, '#000000ff'); g.fillStyle = hole; g.fillRect(0, 0, w, h); }
      break;
    }
    case 'glitch': {
      const rows = 18, step = Math.ceil(h / rows), beat = Math.floor(u * 6), jump = Math.sin(Math.PI * u);
      for (let i = 0; i < rows; i++) {
        const noise = Math.sin(i * 127.1 + beat * 311.7) * 43758.5453, r = noise - Math.floor(noise);
        g.drawImage(r < u ? incoming : before, 0, i * step, w, step, Math.round((r - .5) * jump * w * .3), i * step, w, step);
      }
      g.globalAlpha = .28 * jump; g.fillStyle = beat % 2 ? '#00f0ff' : '#ff2d6a';
      for (let i = beat % 3; i < rows; i += 3) g.fillRect(0, i * step, w, Math.ceil(step / 3));
      break;
    }
    default: throw Error('Unknown transition');
  }
  g.restore();
}
