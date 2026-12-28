// Extra set dressing for the Ara cast. Distances are in metres. Repeated
// details are instanced and only the location (not the shot) seeds the layout.
import * as T from 'three';
import {araMaterial} from './ara-props.js';

export function dressSet(s, {K, air, sidewalk, group, light, tube, board, paint, timber, concrete, lamps}) {
  const {box, mesh, G, many} = K;
  let seed = (s.seed ?? 1) + 371;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const dark = araMaterial('metal','#283039'), brass = araMaterial('metal','#b58c52'), cream = araMaterial('wood','#e6e0c9');
  const line = (list, mat, into = G) => many(new T.BoxGeometry(), mat, list, into);
  const prints = new Map();
  const sign = (x, y, z, w, h, text, back, ink, turn = 0) => {
    const post = group(x, y, z, turn);
    box(w + .065, h + .065, .082, dark, 0, 0, 0, post);
    const key = [text, w, h, ink, back].join('|');
    if (!prints.has(key)) {
      const inked = board(text, w, h, {ink, back, glow: .19 + air.lamps * .35});
      inked.userData.localSign = true;
      prints.set(key, inked);
    }
    box(w, h, .016, prints.get(key), 0, 0, .047, post).castShadow = false;
  };
  const planter = (x, z, scale = 1, y = 0) => {
    K.pot(G, x, y, z, .85 * scale);
    K.leaves(G, x, y + .29 * scale, z, 22, .14 * scale, .74 * scale, '#356647');
    K.leaves(G, x, y + .34 * scale, z, 13, .09 * scale, .86 * scale, '#6f9147');
  };

  // Long shadows and grazing highlights show the seams between the slabs.
  if (s.kind === 'rooftop') {
    const seams = [];
    for (let i = -4; i <= 4; i++) seams.push([[i * 1.2, .002, -2.5], [0, 0, 0], [.012, .004, 14.6]]);
    for (let i = -8; i <= 4; i++) seams.push([[0, .002, i * 1.2], [0, 0, 0], [10.8, .004, .012]]);
    line(seams, concrete('#555164'));
    const posts = [];
    for (let i = -5; i <= 5; i++) posts.push([[i, 1.18, -9.76], [0, 0, 0], [.054, .54, .054]]);
    line(posts, dark);
    box(10.65, .06, .07, dark, 0, 1.44, -9.76);
    for (const side of [-1, 1]) {
      const color = side < 0 ? '#64d7ed' : '#fa618d';
      const bulb = side < 0 ? lamps(.18, 1.98, 3.7) : lamps(3.5, .26, .9);
      box(4.85, .048, .05, bulb, side * 2.5, 1.37, -9.71).castShadow = false;
      light(side * 1.9, 1.75, -2.6, 2.3, color, 5);
      const g = group(side * 2.75, 0, -5.35, -.24 * side);
      box(1.45, 1.08, .62, paint('#434454'), 0, .56, 0, g);
      line(Array.from({length: 20}, (_, i) => [[0, .14 + i * .044, .32], [.3, 0, 0], [1.3, .019, .064]]), dark, g);
      box(1.35, .026, .03, bulb, 0, 1.04, .32, g);
      tube([[0, .22, 0], [side, .13, 0], [side, .06, 2.4], [side * 1.35, .06, 4.1]], .035, dark, g);
    }
    const bulbs = [];
    for (let i = 0; i < 16; i++) {
      const x = i * 1.7 - 13, z = -18 - random() * 7, h = random() * 6 + 1.5;
      box(.08, h + 3, .08, dark, x, (h - 3) / 2, z);
      bulbs.push([[x, h, z]]);
    }
    many(new T.SphereGeometry(.083, 8, 6), lamps(3, .15, .12), bulbs).castShadow = false;
  }

  if (s.kind === 'street' || s.kind === 'alley') {
    const street = s.kind === 'street', edge = street ? sidewalk : 1.64;
    const labels = street ? [['LINTAS','STUDIO'], ['PIRINGAN','HITAM'], ['KOPI','SEDUH']] :
      [['WARUNG','BU SRI'], ['JAHIT','PAKAIAN'], ['TOKO','MAKMUR']];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const x = side * (edge + .17), z = -3.8 - i * 4.4 + .6 * side;
        const label = labels[(i + (side > 0 ? 1 : 0)) % 3];
        box(1.7, .036, .042, dark, x + .75 * side, 2.77, z);
        box(.04, .32, .052, dark, x, 2.62, z);
        sign(x, 2.36, z, .88, .55, label, i % 2 ? '#295044' : '#943521', '#ffedc2', -.24 * side);
        if (i % 2 === 0) planter((edge + (street ? .5 : 0)) * side, z + .35, .85, street ? .10 : 0);
      }
    }
    // Cast-iron drain covers with slots set into the paving.
    for (let i = 0; i < 5; i++) {
      const x = (i % 2 ? -1 : 1) * (street ? 1.28 : 1.06), z = 1 - i * 3.7;
      mesh(new T.CylinderGeometry(.29, .29, .009, 42), dark, x, .001, z);
      mesh(new T.TorusGeometry(.255, .008, 5, 44), concrete('#746e68'), x, .006, z, G, [Math.PI / 2, 0, 0]);
      line(Array.from({length: 9}, (_, j) => [[x, .007, z + (j - 4) * .043], [0, 0, 0], [.40 - .009 * (j - 4) ** 2, .004, .018]]), paint('#171b1f'));
    }
    if (street) {
      for (const z of [-5.4, -14.4]) {
        const bars = Array.from({length: 10}, (_, i) => [[(i - 4.5) * .36, .006, z], [0, 0, 0], [.20, .004, 1.42]]);
        line(bars, concrete('#cbc4ae')).castShadow = false;
      }
      for (let i = 0; i < 2; i++) {
        const x = (i ? 1 : -1) * (edge + .12);
        const z = i ? -4.5 : -8;
        box(.065, 3.15, .065, dark, x, 1.565, z);
        sign(x, 3, z, 1.34, .31, [i ? 'JL. MERDEKA' : 'JL. DAMAI'], '#155344', '#fff2cd');
        for (let j = 0; j < 3; j++) box(.07, .11, .07, cream, x, .42 + j * .25, z);
      }
    } else {
      for (let i = 0; i < 7; i++) {
        const x = i % 2 ? 1.62 : -1.62, z = -2 - i * 1.63;
        const g = group(x, 0, z, random() * .5);
        for (let j = 0; j <= i % 3; j++) {
          box(.56, .34, .4, timber('#8a643e'), 0, .17 + j * .354, 0, g);
          for (const y of [.08, .3]) box(.59, .035, .43, dark, 0, y + j * .354, 0, g);
        }
      }
    }
  }

  if (s.kind === 'park') {
    // A small neighbourhood football pitch, seen past the end of the path.
    const frame = group(-.68, .02, -7.8, .1);
    for (const side of [-1, 1]) box(.07, 1.55, .07, cream, 1.27 * side, .775, 0, frame);
    box(2.61, .07, .07, cream, 0, 1.55, 0, frame);
    const net = [];
    for (let j = 0; j <= 20; j++) net.push([[-1.27 + j * .127, .76, -.32], [.37, 0, 0], [.009, 1.65, .009]]);
    for (let j = 0; j <= 12; j++) net.push([[0, j * .127, -.61 + j * .049], [0, 0, 0], [2.54, .009, .009]]);
    line(net, cream, frame).castShadow = false;
    const ball = group(.96, .132, -3.85);
    mesh(new T.SphereGeometry(.119, 32, 24), cream, 0, 0, 0, ball);
    const points = new T.IcosahedronGeometry(1).attributes.position, seen = new Set();
    for (let i = 0; i < points.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(points, i);
      if (seen.has(v.toArray().join())) continue;
      seen.add(v.toArray().join());
      const cap = mesh(new T.CircleGeometry(.043, 5), dark, 0, 0, 0, ball);
      cap.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), v);
      cap.position.copy(v.multiplyScalar(.12));
    }
    const leaves = Array.from({length: 170}, () => [[(random() < .5 ? 1 : -1) * (.75 + random() * .96), .015, 4 - random() * 17], [0, random() * 6, 0], [.06, .003, .024]]);
    many(new T.IcosahedronGeometry(1, 0), paint('#ac7737'), leaves);
  }

  if (s.kind === 'cafe') {
    const counter = group(-1.23, 1.09, -2.04);
    for (let i = 0; i < 8; i++) {
      const x = (i % 4 - 1.5) * .23, y = i > 3 ? .148 : .048;
      mesh(new T.CylinderGeometry(.066, .05, .095, 24), cream, x, y, 0, counter);
      mesh(new T.TorusGeometry(.032, .008, 6, 16), cream, x + .063, y, 0, counter);
      mesh(new T.CylinderGeometry(.058, .058, .004, 24), timber('#452216'), x, y + .048, 0, counter);
    }
    for (const x of [-1.48, 1.48]) {
      planter(x, -1.5, 1.25);
      const lamp = group(x * .91, 2.28, -1.72);
      box(.012, 1.1, .012, dark, 0, .62, 0, lamp);
      mesh(new T.CylinderGeometry(.055, .21, .15, 26, 1, true), brass, 0, .14, 0, lamp);
      mesh(new T.SphereGeometry(.083, 18, 14), lamps(3.4, 1.65, .58), 0, .06, 0, lamp).castShadow = false;
    }
    sign(-.28, .62, -1.855, 1.23, .42, ['KOPI  PAGI'], '#27352f', '#ebce92');
  }
  if (s.kind === 'station') {
    for (const z of [-8.6, -18.2]) {
      sign(-.54, 2.6, z, 2.24, .41, ['02     KOTA     →'], '#142c44', '#ffe8aa');
      for (const x of [-1.47, .36]) box(.033, .67, .033, dark, x, 2.99, z);
      sign(1.87, 1.46, z - .7, .84, 1.47, ['PERON','02','TRANSIT'], '#ae432a', '#fff3cd', -.45);
      box(.08, 1.42, .08, dark, 1.87, .72, z - .7);
    }
    const studs = [];
    for (let j = 0; j < 90; j++) for (let i = 0; i < 3; i++) studs.push([[-2.65 + i * .10, .036, 3 - j * .23], [0, 0, 0], [.053, .009, .16]]);
    line(studs, paint('#f9cf53'));
  }
}
