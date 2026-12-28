// Small shared tiles for Ara only. Generated once per process with mipmaps so
// the trim resolves in close-ups and does not shimmer when the camera pulls back.
import {DataTexture, Group, LatheGeometry, LinearMipmapLinearFilter, LinearFilter, Mesh,
  MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector2, Vector3} from 'three';

const tiles = new Map();
function textile(kind) {
  if (tiles.has(kind)) return tiles.get(kind);
  const w = 256, h = 256, data = new Uint8Array(w*h*4);
  let seed = 737;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const noise = (seed = 16807 * seed % 2147483647) / 2147483647;
    let v = 226 + 26*noise;
    if (kind === 'metal') v = 231 + 13*noise + 10*Math.sin(y*21);
    if (kind === 'weave' || kind === 'trim') v = 188 + 32*noise + ((x+y)%4 < 2 ? 28 : 0);
    if (kind === 'wood') {
      const wave = 2*Math.PI*y/h + .14*Math.sin(x*2*Math.PI/w);
      v = 208 + 17*Math.sin(17*wave) + 9*Math.cos(49*wave) + 20*noise;
    }
    let color = [v,v,v];
    if (kind === 'trim') {
      const diamond = Math.abs(x%64-32) + Math.abs(y-128)*.33;
      const piping = y < 10 || y > 245 || y > 24 && y < 33 || y > 222 && y < 231;
      const thread = piping || diamond < 8 || diamond >= 22 && diamond < 27;
      color = thread ? [v, v*.79, v*.46] : [v*.12,v*.15,v*.18];
    }
    data.set([...color,255],4*(y*w+x));
  }
  const tex = new DataTexture(data,w,h);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  if (kind === 'trim') tex.repeat.set(8,1);
  tex.generateMipmaps = true; tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter; tex.anisotropy = 8; tex.needsUpdate = true;
  tiles.set(kind,tex);
  return tex;
}

const finishes = new Map();
export function araMaterial(kind, color) {
  const key = kind + color;
  if (!finishes.has(key)) {
    const map = textile(kind), metal = kind === 'metal', cloth = kind === 'weave';
    const mat = new MeshStandardMaterial({color, map, bumpMap:map,
      bumpScale:metal ? .00012 : .00055, roughness:metal ? .39 : cloth ? .94 : .67,
      metalness:metal ? .48 : 0});
    finishes.set(key,mat);
  }
  return finishes.get(key);
}

export function peci(head) {
  const cap = new Group();
  cap.name = 'Peci';
  head.add(cap);
  cap.position.set(0,.107,-.003);
  // The imported head may inherit scale from the skeleton.
  const scale = head.getWorldScale(new Vector3());
  cap.scale.set(.928/scale.x, 1/scale.y, 1.15/scale.z);
  function layer(profile, material) {
    const geo = new LatheGeometry(profile.map(([r,y]) => new Vector2(r,y)), 48);
    const o = new Mesh(geo, material);
    o.castShadow = o.receiveShadow = true;
    cap.add(o);
  }
  const felt = araMaterial('weave','#202635');
  layer([[0,-.029],[.089,-.029],[.096,-.027],[.097,-.023],[.099,.048],[.098,.055],
    [.093,.058],[.088,.056],[.082,.054],[0,.054]], felt);
  layer([[.0968,-.022],[.0976,-.021],[.098,-.001],[.0977,.001]], araMaterial('trim','#fff4da'));
  layer([[.0989,.043],[.0998,.045],[.0998,.047],[.0989,.049]], araMaterial('weave','#454755'));
  return cap;
}
