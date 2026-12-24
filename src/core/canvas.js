export const TAU = Math.PI * 2;

export const C = {
  ivory: '#ECE8DF',
  soft: '#b1bbc0',
  gold: '#d5bb90',
  muted: '#a88c6d',
  blue: '#8cb8c4',
  night: '#070b12',
  rust: '#c6957d',
};

export const clamp = (n, low = 0, high = 1) => Math.max(low, Math.min(n, high));
export const mix = (a, b, t) => a + (b - a) * t;
export function ease(a, b, t) {
  const p = clamp((t - a) / (b - a));
  return p * p * (3 - 2 * p);
}
export function smoother(a, b, t) {
  const p = clamp((t - a) / (b - a));
  return p * p * p * (p * (6 * p - 15) + 10);
}
export const fade = (t, a, b, c, d) => ease(a, b, t) * (1 - ease(c, d, t));
export const rgba = (r, g, b, a) => `rgba(${r},${g},${b},${clamp(a)})`;

export function random(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let v = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    v ^= v + Math.imul(v ^ (v >>> 7), 61 | v);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

export class Paint {
  constructor(context, sans = "sans-serif", mono = "'Courier New', monospace") {
    this.sans = sans;
    this.mono = mono;
    this.g = context;
  }
  layer(a, fn) {
    if (a <= 0.001) return;
    const g = this.g;
    g.save();
    g.globalAlpha *= Math.min(1, a);
    fn();
    g.restore();
  }
  rect(x, y, w, h, color) {
    const g = this.g;
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  linear(x1, y1, x2, y2, ...stops) {
    const grad = this.g.createLinearGradient(x1, y1, x2, y2);
    for (const [at, color] of stops) grad.addColorStop(at, color);
    return grad;
  }
  glow(x, y, r, color, falloff = 0.2) {
    if (r < 1) return;
    const g = this.g;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, rgba(...color));
    grad.addColorStop(0.38, rgba(...color.slice(0, 3), color[3] * falloff));
    grad.addColorStop(1, rgba(...color.slice(0, 3), 0));
    this.rect(x - r, y - r, r * 2, r * 2, grad);
  }
  path(draw, { stroke, fill, width = 1, dash = [] } = {}) {
    const g = this.g;
    g.beginPath();
    draw(g);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.setLineDash(dash);
      g.stroke();
      g.setLineDash([]);
    }
  }
  poly(points, stroke, width = 1, dash = []) {
    this.path(
      (g) => {
        g.moveTo(...points[0]);
        for (let i = 1; i < points.length; i++) g.lineTo(...points[i]);
      },
      { stroke, width, dash }
    );
  }
  dot(x, y, r, color) {
    if (r <= 0) return;
    this.path((g) => g.arc(x, y, r, 0, TAU), { fill: color });
  }
  ellipse(x, y, rx, ry, turn, color, width = 1, a = 0, b = TAU) {
    this.path((g) => g.ellipse(x, y, rx, ry, turn, a, b), { stroke: color, width });
  }
  star(x, y, r, color = C.gold) {
    if (r < 0.5) return;
    this.path(
      (g) => {
        const q = 0.15 * r;
        g.moveTo(x, y - r);
        g.quadraticCurveTo(x + q, y - q, x + r, y);
        g.quadraticCurveTo(x + q, y + q, x, y + r);
        g.quadraticCurveTo(x - q, y + q, x - r, y);
        g.quadraticCurveTo(x - q, y - q, x, y - r);
        g.closePath();
      },
      { fill: color }
    );
  }
  text(text, x, y, style = {}) {
    const { size = 32, weight = 500, mono = false, color = C.ivory, align = 'left', track = 0 } = style;
    const g = this.g;
    g.font = `${weight} ${size}px ${mono ? this.mono : this.sans}`;
    g.textAlign = align;
    g.textBaseline = 'alphabetic';
    g.letterSpacing = `${track}px`;
    g.fillStyle = color;
    g.fillText(text, x, y);
  }
  annotation(text, x, y, { color = C.soft, size = 24, align = 'left', track = 2.9 } = {}) {
    this.text(text, x, y, { color, size, align, track, weight: 500, mono: true });
  }
  point(x, y, strength = 1, r = 19, color = [212, 204, 181]) {
    this.glow(x, y, r, [...color, 0.34 * strength]);
    this.dot(x, y, 2.8 * strength, rgba(...color, 0.94 * strength));
    this.dot(x, y, 1.15 * strength, rgba(254, 242, 221, strength));
  }
}
