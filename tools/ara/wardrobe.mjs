// Changes in bind space are shared by the studio and standalone GLB players.
import * as T from 'three';
import sharp from 'sharp';
import {compactPrimitive} from '@gltf-transform/functions';

const {sin, cos, PI, abs, max, min} = Math;
const clamp = x => min(1, max(0, x));

// The sewn suits use one atlas. Identify continuous pieces by topology,
// so a sleeve crossing the waist never gets the trouser treatment.
function pieces(p) {
  const a = p.getAttribute('POSITION'), indices = p.getIndices().getArray();
  const parent = Array.from({length: a.getCount()}, (_, i) => i);
  const root = i => parent[i] === i ? i : parent[i] = root(parent[i]);
  for (let i = 0; i < indices.length; i += 3) {
    for (let k = 1; k <= 2; k++) parent[root(indices[i+k])] = root(indices[i]);
  }
  const parts = new Map();
  return parent.map((_, i) => {
    const key = root(i);
    if (!parts.has(key)) parts.set(key, new T.Box3());
    const box = parts.get(key);
    box.expandByPoint(new T.Vector3().fromArray(a.getElement(i, [])));
    return box;
  });
}

function separateTop(doc, body, p, parts) {
  const top = doc.createPrimitive().setMaterial(doc.createMaterial('Sweatshirt').setDoubleSided(true)
    .setMetallicFactor(0).setRoughnessFactor(.91));
  const denim = [], knit = [], index = p.getIndices(), list = index.getArray();
  for (let j = 0; j < list.length; j += 3) {
    const panel = parts[list[j]];
    (panel.max.y > 1.30 ? knit : denim).push(list[j], list[j+1], list[j+2]);
  }
  if (!knit.length || !denim.length) throw Error('Unexpected sweatshirt pattern');
  for (const key of p.listSemantics()) top.setAttribute(key, p.getAttribute(key).clone());
  top.setIndices(index.clone().setArray(new Uint16Array(knit)));
  p.setIndices(index.clone().setArray(new Uint16Array(denim)));
  compactPrimitive(top);
  compactPrimitive(p);
  body.addPrimitive(top);
  return top;
}

function drape(p, parts, id) {
  const positions = p.getAttribute('POSITION');
  for (let i = 0; i < positions.getCount(); i++) {
    let [x,y,z] = positions.getElement(i, []);
    const panel = parts[i];
    if (panel.min.y < .15 && panel.max.y < 1.10) {
      const side = panel.max.x > .14 ? 1 : -1;
      const ankle = clamp((.85-y)/.72);
      const axis = side * (.097 + .091 * ankle);
      const roll = .048*sin(y*94+z*18) + .031*sin(y*53-x*28);
      const volume = ({dimas:.52, jati:.22, raka:.18}[id] + roll) * clamp((.87-y)/.47);
      x += (x-axis)*volume;
      z += (z-.021)*volume;
      y -= (id === 'dimas' ? .004 : .013)*ankle;
    } else if (id === 'dimas' && panel.max.y > 1.36 && panel.min.y < 1.21) {
      // Drop the shirttails while leaving collar and wrist seams in place.
      const fall = clamp((1.37-y)/.31)*clamp((.3-abs(x))/.12);
      x *= 1+.098*fall;
      z += (z-.018)*fall*(.17 + .035*sin(x*62+y*8));
      y -= .064*fall;
    }
    positions.setElement(i,[x,y,z]);
  }
}

// Front projection avoids splitting printed numbers across the UV seam.
// Colours outside the print share one texel with the sleeves and back.
async function screen(doc, p, name, colour, image, uvFor) {
  const svg = '<svg width="2048" height="2048" viewBox="0 0 1000 1000" xmlns="http://www.w3.org/2000/svg">' +
    '<rect width="1000" height="1000" fill="' + colour + '"/>' + image + '</svg>';
  const bytes = await sharp(Buffer.from(svg)).png().toBuffer();
  const tex = doc.createTexture(name).setImage(bytes).setMimeType('image/png');
  p.getMaterial().setBaseColorTexture(tex).setBaseColorFactor([1,1,1,1]).setNormalTexture(null);
  const pos = p.getAttribute('POSITION'), uv = p.getAttribute('TEXCOORD_0');
  for (let i = 0; i < pos.getCount(); i++) uv.setElement(i,uvFor(...pos.getElement(i, [])).map(clamp));
}

async function jersey(doc, p) {
  const pos = p.getAttribute('POSITION');
  for (let i = 0; i < pos.getCount(); i++) {
    const [x,y,z] = pos.getElement(i, []);
    const loose = clamp((.95-y)/.18);
    const hem = clamp((.79-y)/.07);
    pos.setElement(i,[x*(1+loose*.094),y-.032*hem,z+(z-.022)*loose*(.17+.036*cos(78*x+25*y))]);
  }
  const stripes = Array.from({length:11}, (_, i) =>
    '<path d="M'+(150+i*70)+' 122v739" stroke="#edb043" stroke-width="7"/>').join('');
  await screen(doc,p,'Tim 07','#f3b531',stripes+`
    <path fill="#184e54" d="M308 250h384l-54 49H362zM370 334h260l-29 24H399z"/>
    <path fill="#174249" stroke="#fff2c8" stroke-width="9" d="M395 440h208v53L493 751h-74l115-251H395z"/>
    <path fill="#176451" d="M646 321l66-13 66 13v58l-66 44-66-44z"/>
    <path fill="#ffe5a0" d="M667 338h89l-44 55z"/>`,
    (x,y,z)=>z>.028 && abs(x)<.126 ? [.5+x/.293,(1.06-y)/.358] : [0,0]);
}

async function hoodie(doc, body, shirt) {
  const joint = doc.getRoot().listSkins()[0].listJoints().findIndex(n => n.getName() === 'Spine2');
  const cloth = (name, hex, metal = 0) => doc.createMaterial(name).setBaseColorFactor([...new T.Color(hex).toArray(), 1])
    .setDoubleSided(true).setMetallicFactor(metal).setRoughnessFactor(metal ? .32 : .86);
  const fleece = cloth('Fleece', '#712536'), seam = cloth('Ribbing', '#551c2a');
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
  const hips = doc.getRoot().listSkins()[0].listJoints().findIndex(n => n.getName() === 'Hips');
  const pos = shirt.getAttribute('POSITION');
  for (let i = 0; i < pos.getCount(); i++) {
    const [x,y,z] = pos.getElement(i, []);
    if (y < 1.03) {
      const band = clamp((1.03-y)/.108);
      shirt.getAttribute('JOINTS_0').setElement(i,[hips,1,0,0]);
      shirt.getAttribute('WEIGHTS_0').setElement(i,[.4+.6*band,.6-.6*band,0,0]);
    }
    const fall = clamp((1.38-y)/.28)*clamp((.30-abs(x))/.098);
    const rib = clamp((.992-y)/.05);
    const roll = sin(72*y+18*x)*.026+cos(53*x+21*y)*.041;
    pos.setElement(i,[x*(1+fall*(.11+roll-.073*rib)),y+.046*clamp((1.04-y)/.125),z+(z-.018)*fall*(.22 + roll-.091*rib)]);
  }
  await screen(doc,shirt,'Fleece','#712536',`
    <defs><linearGradient id="crease" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#4f1727" stop-opacity="0"/><stop offset=".56" stop-color="#390f1f" stop-opacity=".54"/><stop offset=".80" stop-color="#a84b61" stop-opacity=".28"/><stop offset="1" stop-color="#712536" stop-opacity="0"/></linearGradient></defs>
    <path d="M112 537Q260 673 654 550L897 485Q519 704 112 637Z" fill="url(#crease)"/>
    <path d="M102 466Q227 533 440 496L196 562Z" fill="url(#crease)"/>
    <path d="M284 932L323 775 368 696H632L677 775 716 932Z" fill="#532132"/>
    <path d="M291 921L333 775 370 692H630L667 775 709 921Z" fill="#6d2334" stroke="#842f40" stroke-width="5"/>
    <path d="M311 880L335 794 368 732M689 880L665 794 632 732" stroke="#451827" stroke-width="11" fill="none"/>
    <path d="M309 880L333 794 366 732M691 880L667 794 634 732" stroke="#ab5d64" stroke-width="2" stroke-dasharray="5,3" fill="none"/>
    <path d="M608 334l23-30 17 18 23-31 37 43Z" fill="#ead8b7"/>
    <path d="M609 344h98" stroke="#d7bb94" stroke-width="6"/>`,
    (x,y,z)=>z>.019 && abs(x)<.211 ? [.5+x/.48,(1.515-y)/.615] : [0,0]);
  const outline = (u,v) => {
    const a = (u-.5)*2*PI, c = cos(a), back = (1+c)*.5;
    const puff = sin(PI*v)*.027, w = .13-.021*v+puff;
    return [sin(a)*w, 1.422+back*(-.162+.263*v)+.070*v*(1-back)+.024*sin(a)**2+.007*sin(a*4+v*5),
      .009-c*(.101+.076*back+puff*(.42+.58*back)-v*.015)-back*.012*sin(a*6+v*8)];
  };
  panel(60, 24, outline, fleece);
  // Turn the lower edge inward and join it to the chest and upper back.
  panel(60,10,(u,v)=>{
    const [x,y,z] = outline(u,0);
    return [x*(1-.32*v),y-.015*sin(PI*v),z*(1-.56*v)];
  },fleece);
  panel(60,8,(u,v)=>{
    const [x,y,z] = outline(u,1);
    return [x*(1-.25*v),y-.075*v,z*(1-.24*v)];
  },seam);
  line(Array.from({length:39},(_,i)=>outline(i/38,1)),.008,seam);
  line(Array.from({length:17},(_,i)=>outline(.5,i/16)),.002,seam);
  for (const d of [-1,1]) {
    add(new T.TorusGeometry(.005,.0016,8,18).translate(d*.037,1.453,.119),steel);
    const y = 1.316+.009*d;
    line([[d*.037,1.453,.121],[d*.042,1.422,.123],[d*.045,1.388,.133],[d*.046,y,.166]],.0027,cord);
    add(new T.CylinderGeometry(.003,.003,.015,12).translate(d*.046,y-.006,.166),steel);
  }
}

export async function tailor(doc, body, id) {
  for (const p of body.listPrimitives()) {
    const m = p.getMaterial(), name = m.getName();
    if (name === 'Outfit' && ['jati','dimas','raka'].includes(id)) {
      const parts = pieces(p);
      drape(p, parts, id);
      if (id === 'jati') await hoodie(doc,body,separateTop(doc,body,p,parts));
    }
    if (name === 'Outfit' && id === 'naya') {
      m.setBaseColorFactor([.40,.58,.68,1]).setRoughnessFactor(.84);
    }
    if (id === 'bimo') {
      if (name === 'Football shirt') await jersey(doc,p);
      if (/^Jersey number|gathered stitching|white drawstring/.test(name)) body.removePrimitive(p);
      if (name === 'Football shirt collar and cuffs') m.setBaseColorFactor([.018,.074,.069,1]);
    }
    if (id === 'dimas' && name.startsWith('Headphone')) {
      const pos = p.getAttribute('POSITION');
      for (let i = 0; i < pos.getCount(); i++) {
        const [x,y,z] = pos.getElement(i, []);
        pos.setElement(i,[x*.86,y-.009,z-.047]);
      }
    }
  }
}
