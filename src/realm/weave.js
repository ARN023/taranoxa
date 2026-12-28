// One small tile shared by the wardrobe. Its mip chain removes subpixel threads
// as the camera backs away. Sample in bind space so the weave follows the rig.
import {DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping} from 'three';

let tile;
function clothTile() {
  if (tile) return tile;
  const n = 512, data = new Uint8Array(4 * n * n);
  let seed = 93;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
    const a = Math.PI * x / 4, b = Math.PI * y / 4;
    const warp = Math.cos(a) * Math.sin(b * .5), weft = Math.cos(b) * Math.cos(a * .5);
    data.set([127 + 58 * (warp + weft), 127 + 100 * Math.sin(a + b), seed >>> 24, 255], (y * n + x) * 4);
  }
  tile = new DataTexture(data, n, n);
  tile.wrapS = tile.wrapT = RepeatWrapping;
  tile.magFilter = LinearFilter;
  tile.minFilter = LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.anisotropy = 8;
  tile.needsUpdate = true;
  return tile;
}

const tuned = new WeakMap();
export function surface(mat) {
  if (tuned.has(mat)) return tuned.get(mat);
  for (const map of [mat.map, mat.normalMap, mat.roughnessMap]) if (map) map.anisotropy = 8;
  const skin = mat.name === 'Skin', denim = /jeans/i.test(mat.name);
  const wool = /jacket|vest|shirt|shorts|pants|outfit|overcoat|fleece|ribbing|socks|tee|trousers/i.test(mat.name);
  const worn = /overcoat|tattered/i.test(mat.name);
  const strength = {value: 1}, tone = {value: 1};
  if (wool || denim || skin) {
    if (mat.normalMap) mat.normalScale.multiplyScalar(.52);
    mat.customProgramCacheKey = () => 'ara-surface-' + [skin, denim, worn].join('-');
    mat.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {weave: {value: clothTile()}, fibre: strength, warmth: tone});
      shader.vertexShader = 'varying vec3 bindPoint;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n bindPoint = position;');
      shader.fragmentShader = `varying vec3 bindPoint;
        uniform sampler2D weave;
        uniform float fibre, warmth;
      ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 fabricUV = bindPoint.xy + bindPoint.z * vec2(.79,.36);
        vec3 thread = texture2D(weave, fabricUV * 5.2).rgb - .5;
        ${skin ? `
          diffuseColor.rgb *= mix(vec3(1.),vec3(.97,.905,.88),warmth);
          diffuseColor.rgb *= 1. + fibre * .075 * thread.b;` : `
          float nap = .45 * thread.${denim ? 'g' : 'r'} + .12 * thread.b;
          float dye = texture2D(weave, fabricUV * .12).b - .5;
          diffuseColor.rgb *= 1. + fibre * (nap + dye * .12);
          ${worn ? `float dust = smoothstep(.44,.83,texture2D(weave,fabricUV * .037).b + dye * .23);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24,.17,.105), dust * .40 * fibre);` : ''}`}
      `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + thread.b * .15 * fibre, .12, 1.);
      `);
    };
  }
  const roughness = mat.roughness;
  const apply = finish => {
    strength.value = finish.detail;
    tone.value = finish.skin;
    if (/hair/i.test(mat.name)) mat.roughness = Math.max(.35, roughness - .17 * finish.hair);
    if (mat.name === 'Eyes') mat.roughness = Math.max(.06, .24 - .12 * finish.eyes);
    if (skin) mat.roughness = .68 + .08 * (1 - finish.skin);
    if (mat.alphaTest && mat.alphaToCoverage !== (finish.samples > 0)) {
      mat.alphaToCoverage = finish.samples > 0;
      mat.needsUpdate = true;
    }
  };
  tuned.set(mat, apply);
  return apply;
}
