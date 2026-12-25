// The ground of each place, for feet, staffs and hems. Only arithmetic, so the workshop can
// use it without a screen.
const {sin, max, min, abs, exp} = Math, S = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const h2 = (x, y) => { const v = sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }, n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = t => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; }, fb = (x, y) => n2(x, y) * .55 + n2(x * 2.1 + 5, y * 2.1) * .28 + n2(x * 4.3, y * 4.3 + 3) * .17;
export const road = z => .55 * sin(z * .16 + .4), height = (x, z) => { const d = abs(x - road(z)); return .85 * S(1.5, 7, d) * (.6 + .8 * fb(x * .22, z * .22)) + .16 * (fb(x * .7, z * .7) - .5) * S(.6, 2, d) - .045 * exp(-((d - .42) ** 2) / .03) + .018 * (fb(x * 3, z * 3) - .5); };
export const street = (x, z) => .022 * (n2(x * 2.1 + 9, z * 2.1) - .5) - .018 * min(4, abs(x)) * .5 + .010 * (n2(x * 7, z * 7) - .5), yard = (x, z) => .05 * (n2(x * .9 + 3, z * .9) - .5) + .014 * (n2(x * 5, z * 5) - .5);
export const grounds = {forest: height, home: yard, gate: street, market: street, shop: street, photo: () => 0, indoors: () => 0, outdoors: () => 0};
export const lanes = {forest: z => road(z) * .55};
// The same ground, seen from where someone stands and the way they face.
export const local = (ground, [x, z, turn = 0]) => { const c = Math.cos(turn), s = Math.sin(turn); return (u, v) => ground(x + u * c + v * s, z - u * s + v * c); };
