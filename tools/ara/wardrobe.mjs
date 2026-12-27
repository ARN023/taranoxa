// Additional tailoring in bind space. The new panels share the Ara skeleton,
// so standalone GLB viewers and the studio see the same garments.
import * as T from 'three';
import sharp from 'sharp';

const {sin, cos, PI, abs, max, min} = Math;
const clamp = x => min(1, max(0, x));

async function print(doc, tee) {
  const stripes = Array.from({length: 9}, (_, i) => '<rect x="245" y="' + (480 + i * 18) + '" width="560" height="' + (1 + i) + '" fill="#ede3cd"/>').join('');
  const ink = `<svg width="2048" height="2048" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
    <rect width="1024" height="1024" fill="#ede3cd"/>
    <circle cx="512" cy="490" r="206" fill="#c34626"/>
    <path fill="#123338" d="M207 642L386 429L466 527L574 390L803 642Z"/>
    <path fill="#e9dbbb" d="M301 596L386 441L427 516L379 491ZM446 594L574 402L648 504L564 467Z"/>
    ${stripes}
    <g fill="#123338" font-family="sans-serif" font-weight="900" text-anchor="middle">
      <text x="512" y="746" font-size="107" letter-spacing="14">LINTAS</text>
      <text x="512" y="787" font-size="22" letter-spacing="6">JAKARTA • BANDUNG</text>
    </g>
  </svg>`;
  const bytes = await sharp(Buffer.from(ink)).png().toBuffer();
  const tex = doc.createTexture('Lintas').setImage(bytes).setMimeType('image/png');
  tee.getMaterial().setBaseColorTexture(tex).setBaseColorFactor([1, 1, 1, 1]).setNormalTexture(null);
  const pos = tee.getAttribute('POSITION'), uv = tee.getAttribute('TEXCOORD_0');
  for (let i = 0; i < pos.getCount(); i++) {
    const [x, y, z] = pos.getElement(i, []);
    uv.setElement(i, z > .08 ? [clamp(.5 + x / .37), clamp(.5 - (y - 1.165) / .37)] : [0, 0]);
  }
}

function hoodie(doc, body, shirt) {
  const joint = doc.getRoot().listSkins()[0].listJoints().findIndex(n => n.getName() === 'Spine2');
  const cloth = (name, hex, metal = 0) => doc.createMaterial(name).setBaseColorFactor([...new T.Color(hex).toArray(), 1])
    .setDoubleSided(true).setMetallicFactor(metal).setRoughnessFactor(metal ? .32 : .86);
  const fleece = cloth('Fleece', '#792b39'), seam = cloth('Ribbing', '#551c2a');
  const cord = cloth('Laces', '#e8d8bf'), steel = cloth('Eyelets', '#bf9470', .86);
  const add = (g, mat) => {
    const p = doc.createPrimitive().setMaterial(mat), n = g.attributes.position.count;
    const attr = (type, arr) => doc.createAccessor().setType(type).setArray(arr);
    const bones = new Uint8Array(n * 4), weights = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const y = g.attributes.position.getY(i), hips = clamp((1.14 - y) / .18);
      // Zero-weight joints remain unused in rigid regions.
      bones.set([joint, hips > 0 ? 1 : 0, 0, 0], i * 4);
      weights.set([1 - hips, hips, 0, 0], i * 4);
    }
    p.setAttribute('POSITION', attr('VEC3', g.attributes.position.array));
    p.setAttribute('NORMAL', attr('VEC3', g.attributes.normal.array));
    p.setAttribute('JOINTS_0', attr('VEC4', bones));
    p.setAttribute('WEIGHTS_0', attr('VEC4', weights));
    p.setIndices(attr('SCALAR', new Uint16Array(g.index.array)));
    body.addPrimitive(p);
  };
  const line = (xyz, radius, mat) => {
    const curve = new T.CatmullRomCurve3(xyz.map(p => new T.Vector3(...p)));
    add(new T.TubeGeometry(curve, 36, radius, 9), mat);
  };
  const panel = (u, v, sample, mat) => {
    const g = new T.PlaneGeometry(1, 1, u, v);
    for (let j = 0; j <= v; j++) for (let i = 0; i <= u; i++) {
      g.attributes.position.setXYZ(j * (u + 1) + i, ...sample(i / u, j / v));
    }
    g.computeVertexNormals();
    add(g, mat);
  };
  // Widen the torso and let the sweatshirt fall over the waistband.
  shirt.getMaterial().setBaseColorTexture(null).setNormalTexture(null)
    .setBaseColorFactor([...new T.Color('#792b39').toArray(), 1]);
  const pos = shirt.getAttribute('POSITION');
  for (let i = 0; i < pos.getCount(); i++) {
    let [x, y, z] = pos.getElement(i, []);
    const fall = clamp((1.34 - y) / .26) * clamp((.28 - abs(x)) / .08);
    const fold = .012 * sin(y * 87 + x * 19) + .009 * sin(y * 42 - x * 28);
    pos.setElement(i, [x * (1 + fall * .18), y - .093 * fall, z + (z - .024) * fall * (.30 + fold * 5)]);
  }
  // A folded hood with a low back, lined edge and a central stitched seam.
  const outline = (u, v) => {
    const a = (u - .5) * 6.28318, c = cos(a), back = (1 + c) * .5;
    const puff = sin(PI * v) * .036, w = .144 - .045 * v + puff;
    return [sin(a) * w, 1.416 + back * (-.160 + .322 * v) + .095 * v * (1 - back) + .009 * sin(a * 4 + v * 7),
      .008 - c * (.137 + .05 * back + puff - v * .035) - back * .012 * sin(a * 6 + v * 8)];
  };
  panel(60, 24, outline, fleece);
  line(Array.from({length: 39}, (_, i) => outline(i / 38, 1)), .014, seam);
  line(Array.from({length: 17}, (_, i) => outline(.5, i / 16)), .002, seam);
  line(Array.from({length: 43}, (_, i) => {
    const a = i * PI / 21;
    return [.121 * sin(a), 1.502 - .040 * cos(a), .136 * cos(a)];
  }), .029, fleece);
  for (const d of [-1, 1]) {
    add(new T.TorusGeometry(.007, .0025, 8, 18).translate(d * .04, 1.461, .163), steel);
    const y = 1.272 + .017 * d;
    line([[d * .04, 1.461, .165], [d * .042, 1.417, .179], [d * .052, 1.35, .174], [d * .045, y, .176]], .0034, cord);
    add(new T.CylinderGeometry(.004, .004, .022, 12).translate(d * .045, y - .009, .176), steel);
  }
  const pocket = (u, v) => {
    const x = (2 * u - 1) * (.143 - .054 * v);
    return [x, .978 + v * .187, .207 - x * x * 2.04 - v * .019 + .009 * sin(v * PI)];
  };
  panel(28, 14, pocket, fleece);
  for (const side of [0, 1]) line(Array.from({length: 8}, (_, i) => pocket(side, i / 7)), .005, seam);
}

export async function tailor(doc, body, id) {
  for (const p of body.listPrimitives()) {
    const name = p.getMaterial().getName();
    if (id === 'jati' && name === 'Techwear jacket') hoodie(doc, body, p);
    if (id === 'dimas' && name === 'Oversized tee') await print(doc, p);
    if (id === 'dimas' && name.startsWith('Headphone')) {
      const pos = p.getAttribute('POSITION');
      for (let i = 0; i < pos.getCount(); i++) {
        const [x, y, z] = pos.getElement(i, []);
        pos.setElement(i, [x * .86, y - .009, z - .047]);
      }
    }
  }
}
