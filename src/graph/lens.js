// Optional lens effects for a 3D world: supersampling, depth of field, bloom and
// grade. Trusted shaders only. Nothing is carried between frames, so any frame can
// be drawn on its own. The layer stays transparent over the 2D background.
//
// The world is drawn exactly as without a lens, so tone mapping and unlit colours
// do not shift, and the effects work on that finished image.
import * as T from 'three';

const vertex = 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}';

// Gather blur. A neighbour counts only when its own blur disc reaches this pixel,
// and a farther neighbour cannot spread over a sharper surface in front of it.
const focusShader = `
uniform sampler2D image, depth;
uniform vec2 texel;
uniform float near, far, distance, radius, orthographic;
varying vec2 vUv;
float viewDepth(vec2 at) {
  float d = texture2D(depth, at).x;
  return orthographic > .5 ? mix(near, far, d) : near * far / (far - d * (far - near));
}
float blur(float z) { return clamp(abs(z - distance) / (distance * .6), 0., 1.) * radius; }
void main() {
  float here = viewDepth(vUv), own = blur(here), total = 1.;
  vec4 color = texture2D(image, vUv);
  for (int i = 1; i <= 64; i++) {
    float r = sqrt(float(i) / 64.) * radius, angle = float(i) * 2.39996323;
    vec2 at = vUv + vec2(cos(angle), sin(angle)) * r * texel;
    float z = viewDepth(at), size = blur(z);
    if (z > here) size = min(size, own * 2.);
    color += mix(color / total, texture2D(image, at), smoothstep(r - .5, r + .5, size));
    total += 1.;
  }
  gl_FragColor = color / total;
}`;

// Light that cannot reach into corners. Normals come from the depth itself, so nothing
// needs a second material. Two short blurs that respect edges remove the grain.
const shadeShader = `
uniform sampler2D depth;
uniform vec2 texel, lens;
uniform float near, far, orthographic, reach;
varying vec2 vUv;
float viewDepth(vec2 at) { float d = texture2D(depth, at).x; return orthographic > .5 ? mix(near, far, d) : near * far / (far - d * (far - near)); }
vec3 place(vec2 at) { float z = viewDepth(at); return vec3((at * 2. - 1.) * lens * (orthographic > .5 ? 1. : z), -z); }
void main() {
  if (texture2D(depth, vUv).x > .99999) { gl_FragColor = vec4(1.); return; }
  vec3 here = place(vUv), l = here - place(vUv - vec2(texel.x, 0.)), r = place(vUv + vec2(texel.x, 0.)) - here, d = here - place(vUv - vec2(0., texel.y)), u = place(vUv + vec2(0., texel.y)) - here;
  vec3 normal = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
  float wide = reach / (lens.y * 2. * (orthographic > .5 ? 1. : -here.z)), turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), shut = 0.;
  wide = min(wide, .16);
  for (int i = 0; i < 24; i++) {
    float k = (float(i) + .5) / 24., angle = float(i) * 2.39996323 + turn;
    vec3 way = place(vUv + vec2(cos(angle) * texel.x / texel.y, sin(angle)) * wide * k) - here;
    float far2 = dot(way, way), up = dot(way, normal) / sqrt(far2 + 1e-6);
    shut += max(0., up - .10) * max(0., 1. - far2 / (reach * reach));
  }
  gl_FragColor = vec4(vec3(pow(clamp(1. - shut / 24. * 2.6, 0., 1.), 1.25)), 1.);
}`;
const settleShader = `
uniform sampler2D image, depth;
uniform vec2 step;
uniform float near, far, orthographic;
varying vec2 vUv;
float viewDepth(vec2 at) { float d = texture2D(depth, at).x; return orthographic > .5 ? mix(near, far, d) : near * far / (far - d * (far - near)); }
void main() {
  float z = viewDepth(vUv), sum = 0., total = 0.;
  for (int i = -4; i <= 4; i++) { vec2 at = vUv + step * float(i); float w = exp(-float(i * i) / 9.) * exp(-abs(viewDepth(at) - z) / (z * .012)); sum += texture2D(image, at).r * w; total += w; }
  gl_FragColor = vec4(vec3(sum / total), 1.);
}`;
const coverShader = `
uniform sampler2D image, shade;
uniform float amount;
varying vec2 vUv;
void main() { vec4 color = texture2D(image, vUv); float open = mix(1., texture2D(shade, vUv).r, amount); gl_FragColor = vec4(color.rgb * mix(vec3(.20, .13, .22), vec3(1.), open), color.a); }`;

const brightShader = `
uniform sampler2D image;
uniform vec2 texel;
varying vec2 vUv;
void main() {
  vec4 color = texture2D(image, vUv + texel * vec2(-1., -1.));
  color += texture2D(image, vUv + texel * vec2( 1., -1.));
  color += texture2D(image, vUv + texel * vec2(-1.,  1.));
  color += texture2D(image, vUv + texel * vec2( 1.,  1.));
  color *= .25;
  float light = dot(color.rgb, vec3(.2126, .7152, .0722));
  gl_FragColor = vec4(color.rgb * smoothstep(.62, .95, light), 1.);
}`;

const blurShader = `
uniform sampler2D image;
uniform vec2 step;
varying vec2 vUv;
void main() {
  vec3 color = texture2D(image, vUv).rgb * .227027;
  color += (texture2D(image, vUv + step * 1.384615).rgb + texture2D(image, vUv - step * 1.384615).rgb) * .316216;
  color += (texture2D(image, vUv + step * 3.230769).rgb + texture2D(image, vUv - step * 3.230769).rgb) * .070270;
  gl_FragColor = vec4(color, 1.);
}`;

// Screen-blend the glow, then grade. Colours are premultiplied by coverage. A
// vignette also darkens the background that shows through transparent pixels.
const finishShader = `
uniform sampler2D image, glow;
uniform float bloom, vignette, grain, saturation, contrast, warmth, seed;
varying vec2 vUv;
float noise(uvec2 p, uint s) {
  uint h = p.x * 1597334677u ^ p.y * 3812015801u ^ s * 2798796415u;
  h = (h ^ (h >> 16u)) * 2246822519u;
  return float(h >> 8u) / 16777215.;
}
void main() {
  vec4 source = texture2D(image, vUv);
  vec3 halo = min(texture2D(glow, vUv).rgb * bloom, 1.);
  source.rgb += halo * (1. - source.rgb);
  source.a += (1. - source.a) * max(halo.r, max(halo.g, halo.b));
  vec3 color = vec3(0.);
  if (source.a > 0.) {
    color = source.rgb / source.a;
    color = mix(vec3(dot(color, vec3(.2126, .7152, .0722))), color, saturation);
    color = (color - .5) * contrast + .5;
    color += warmth * vec3(.06, .01, -.06);
    color += (noise(uvec2(gl_FragCoord.xy), uint(seed)) - .5) * grain * .12;
    color = clamp(color, 0., 1.);
  }
  vec2 offset = vUv - .5;
  float shade = vignette * smoothstep(.1, .5, dot(offset, offset));
  float alpha = source.a + (1. - source.a) * shade;
  gl_FragColor = vec4(color * source.a * (1. - shade), alpha);
}`;

let kit;

function pass(fragmentShader, uniforms) {
  return new T.ShaderMaterial({vertexShader: vertex, fragmentShader,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, {value: v}])),
    blending: T.NoBlending, depthTest: false, depthWrite: false});
}

function target(width, height, options) {
  return new T.WebGLRenderTarget(width, height, {type: T.HalfFloatType, depthBuffer: false, ...options});
}

function setup() {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new T.Mesh(geometry);
  quad.frustumCulled = false;
  const screen = new T.Scene();
  screen.add(quad);
  const black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  black.needsUpdate = true;
  return {quad, screen, black, camera: new T.OrthographicCamera(), size: '',
    focus: pass(focusShader, {image: null, depth: null, texel: new T.Vector2(), near: 0, far: 1,
      distance: 1, radius: 0, orthographic: 0}),
    shade: pass(shadeShader, {depth: null, texel: new T.Vector2(), lens: new T.Vector2(), near: 0, far: 1, orthographic: 0, reach: .7}),
    settle: pass(settleShader, {image: null, depth: null, step: new T.Vector2(), near: 0, far: 1, orthographic: 0}),
    cover: pass(coverShader, {image: null, shade: null, amount: 0}),
    bright: pass(brightShader, {image: null, texel: new T.Vector2()}),
    blur: pass(blurShader, {image: null, step: new T.Vector2()}),
    finish: pass(finishShader, {image: null, glow: null, bloom: 0, vignette: 0, grain: 0,
      saturation: 1, contrast: 1, warmth: 0, seed: 0})};
}

function allocate(width, height, scale) {
  const size = [width, height, scale].join('x');
  if (kit.size === size) return;
  for (const item of [kit.frame, kit.depth, kit.sharp, kit.glowA, kit.glowB, kit.dimA, kit.dimB, kit.covered]) item?.dispose();
  kit.size = size;
  kit.frame = new T.FramebufferTexture(width * scale, height * scale);
  // Linear sampling averages each two-by-two block when the frame is supersampled.
  kit.frame.minFilter = kit.frame.magFilter = T.LinearFilter;
  kit.depth = target(width, height, {depthBuffer: true, depthTexture: new T.DepthTexture(width, height)});
  kit.sharp = target(width, height);
  for (const key of ['dimA', 'dimB', 'covered']) kit[key] = target(width, height);
  const small = [Math.max(1, width >> 2), Math.max(1, height >> 2)];
  kit.glowA = target(...small);
  kit.glowB = target(...small);
}

function draw(gl, material, to) {
  kit.quad.material = material;
  gl.setRenderTarget(to);
  gl.render(kit.screen, kit.camera);
}

export function disposeLens() {
  if (!kit) return;
  for (const item of [kit.frame, kit.depth, kit.sharp, kit.glowA, kit.glowB, kit.dimA, kit.dimB, kit.covered, kit.black,
    kit.shade, kit.settle, kit.cover, kit.focus, kit.bright, kit.blur, kit.finish, kit.quad.geometry]) item?.dispose();
  kit = undefined;
}

export function renderLens(gl, scene, camera, lens, {focus, time = 0}) {
  kit ??= setup();
  const {width, height} = gl.domElement;
  const scale = lens.smooth ? 2 : 1;
  allocate(width, height, scale);
  const shadows = gl.shadowMap.autoUpdate;
  try {
    if (scale > 1) gl.setSize(width * scale, height * scale, false);
    gl.render(scene, camera);
    // Three binds an uploaded texture without switching the active unit, so a
    // second copy would land in whatever was left active. Select the unit first.
    gl.state.activeTexture(gl.getContext().TEXTURE0);
    gl.copyFramebufferToTexture(kit.frame);
    if (scale > 1) gl.setSize(width, height, false);
    let image = kit.frame;
    if (lens.focus || lens.occlusion) {
      // Only depth is read from this second draw, so keep the first shadow map.
      gl.shadowMap.autoUpdate = false;
      gl.setRenderTarget(kit.depth);
      gl.render(scene, camera);
    }
    if (lens.occlusion) {
      const flat = camera.isOrthographicCamera ? 1 : 0, half = flat ? camera.top : Math.tan(camera.fov * Math.PI / 360), aspect = width / height;
      for (const {uniforms: u} of [kit.shade, kit.settle]) { u.depth.value = kit.depth.depthTexture; u.near.value = camera.near; u.far.value = camera.far; u.orthographic.value = flat; }
      kit.shade.uniforms.texel.value.set(1 / width, 1 / height);
      kit.shade.uniforms.lens.value.set(half * aspect, half);
      draw(gl, kit.shade, kit.dimA);
      const {image: from, step} = kit.settle.uniforms;
      from.value = kit.dimA.texture; step.value.set(1.4 / width, 0); draw(gl, kit.settle, kit.dimB);
      from.value = kit.dimB.texture; step.value.set(0, 1.4 / height); draw(gl, kit.settle, kit.dimA);
      Object.assign(kit.cover.uniforms.image, {value: image}); kit.cover.uniforms.shade.value = kit.dimA.texture; kit.cover.uniforms.amount.value = lens.occlusion;
      draw(gl, kit.cover, kit.covered);
      image = kit.covered.texture;
    }
    if (lens.focus) {
      const u = kit.focus.uniforms;
      u.image.value = image;
      u.depth.value = kit.depth.depthTexture;
      u.texel.value.set(1 / width, 1 / height);
      u.near.value = camera.near;
      u.far.value = camera.far;
      u.orthographic.value = camera.isOrthographicCamera ? 1 : 0;
      // The camera target stays sharp.
      u.distance.value = Math.max(camera.near,
        -new T.Vector3(...focus).applyMatrix4(camera.matrixWorldInverse).z);
      u.radius.value = lens.focus * height * .022;
      draw(gl, kit.focus, kit.sharp);
      image = kit.sharp.texture;
    }
    let glow = kit.black;
    if (lens.bloom) {
      kit.bright.uniforms.image.value = image;
      kit.bright.uniforms.texel.value.set(1 / width, 1 / height);
      draw(gl, kit.bright, kit.glowA);
      const {image: from, step} = kit.blur.uniforms;
      for (const reach of [1, 2, 3]) {
        from.value = kit.glowA.texture;
        step.value.set(reach / kit.glowA.width, 0);
        draw(gl, kit.blur, kit.glowB);
        from.value = kit.glowB.texture;
        step.value.set(0, reach / kit.glowA.height);
        draw(gl, kit.blur, kit.glowA);
      }
      glow = kit.glowA.texture;
    }
    const u = kit.finish.uniforms;
    u.image.value = image;
    u.glow.value = glow;
    u.bloom.value = lens.bloom ?? 0;
    u.vignette.value = lens.vignette ?? 0;
    u.grain.value = lens.grain ?? 0;
    u.saturation.value = lens.saturation ?? 1;
    u.contrast.value = lens.contrast ?? 1;
    u.warmth.value = lens.warmth ?? 0;
    u.seed.value = Math.round(time * 30);
    draw(gl, kit.finish, null);
  } finally {
    gl.shadowMap.autoUpdate = shadows;
    gl.setRenderTarget(null);
    if (gl.domElement.width !== width) gl.setSize(width, height, false);
  }
}
