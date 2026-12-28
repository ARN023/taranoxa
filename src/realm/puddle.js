// Wet ground. After rain a street is darker, and it holds a second picture of everything above it:
// sharp in the puddles, drawn out into long streaks on the stones between them. The picture comes
// from a camera under the ground, so whoever stands there, the lamps and the sky are all in it.
import * as THREE from 'three';
import {noise} from './skin.js';
import {patch} from './world.js';
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
export const water = {mirror: {value: black}, toMirror: {value: new THREE.Matrix4()}, on: {value: 0}, falls: {value: 0}, sky: {value: new THREE.Vector3(.3, .35, .4)}, step: {value: .002}};
const done = new WeakMap();
// Any ground material, soaked. wet: how much of it is damp between the puddles.
export function soaked(m, wet = .55) {
  if (done.has(m)) return done.get(m);
  const c = m.clone(), key = m.customProgramCacheKey?.() ?? 'plain'; c.color = m.color.clone(); done.set(m, c); done.set(c, c);
  c.onBeforeCompile = (s, r) => {
    m.onBeforeCompile?.call(m, s, r); Object.assign(s.uniforms, {time: patch.time, mirror: water.mirror, toMirror: water.toMirror, mirrorOn: water.on, falls: water.falls, mirrorSky: water.sky, mirrorStep: water.step});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGround;').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 g_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ng_=instanceMatrix*g_;\n#endif\nvGround=(modelMatrix*g_).xyz;}');
    let f = s.fragmentShader; const has = f.includes('float h3('), timed = /uniform float [^;]*\btime\b/.test(f);
    s.fragmentShader = f.replace('void main() {', `varying vec3 vGround;uniform sampler2D mirror;uniform mat4 toMirror;uniform float mirrorOn,falls,mirrorStep;uniform vec3 mirrorSky;${timed ? '' : 'uniform float time;'}\n${has ? '' : noise}
      // Rings where drops land: two sheets of them, each cell with its own beat.
      vec2 ringsOf(vec2 p){vec2 o=vec2(0.);for(int l=0;l<2;l++){float k=float(l);vec2 q=p*(3.3+1.9*k)+k*17.3,i=floor(q),f=fract(q);float h=h3(vec3(i,k)),b=time*(1.05+.5*h)+h*9.,t=fract(b);vec2 c=.5+.44*(vec2(h3(vec3(i,floor(b)+k)),h3(vec3(i.yx,floor(b)+k+3.)))-.5),d=f-c;float r=length(d),e=r-t*.40;o+=d/max(r,.02)*sin(e*70.)*smoothstep(.055,.0,abs(e))*(1.-t)*step(.12,h);}return o;}
void main() {`)
      .replace('#include <opaque_fragment>', `{float up_=smoothstep(.55,.95,normalize(cross(dFdx(vGround),dFdy(vGround))).y*sign(normalize(cross(dFdx(vGround),dFdy(vGround))).y));vec3 V_=normalize(cameraPosition-vGround);float away_=length(cameraPosition-vGround);
      float broad_=fb(vec3(vGround.x*.62,2.,vGround.z*.62)),small_=fb(vec3(vGround.x*3.1,5.,vGround.z*3.1)),pool_=smoothstep(.535,.455,broad_+.10*(small_-.5)),edge_=smoothstep(.57,.535,broad_+.10*(small_-.5)),damp_=mix(${wet.toFixed(2)},1.,edge_)*up_;
      outgoingLight*=mix(1.,.56,damp_);vec2 wave_=(vec2(n3(vec3(vGround.xz*4.2,time*.55)),n3(vec3(vGround.zx*4.2+7.,time*.55)))-.5)*.010+falls*ringsOf(vGround.xz)*.030;
      float fres_=.03+.97*pow(1.-clamp(V_.y,0.,1.),3.6);vec4 q_=toMirror*vec4(vGround.x,0.,vGround.z,1.);vec2 at_=q_.xy/q_.w;float rough_w=mix(1.,.0,pool_);
      vec2 grain_=(vec2(n3(vGround*vec3(38.,1.,38.)),n3(vGround*vec3(38.,1.,38.)+5.))-.5);at_+=wave_*(.35+.65*pool_)*clamp(2.2/away_,.25,1.6)+grain_*rough_w*vec2(.016,.030)*clamp(2.2/away_,.25,1.6);
      vec3 seen_=vec3(0.);float all_=0.;for(int i=0;i<7;i++){float a=(float(i)-3.)/3.,g=exp(-a*a*1.6);vec2 p=clamp(at_+vec2(0.,a*mix(mirrorStep*1.2,.050,rough_w)),vec2(.003),vec2(.997));seen_+=min(texture2D(mirror,p).rgb,vec3(5.))*g;all_+=g;}seen_=mix(mirrorSky,seen_/all_,mirrorOn);
      float k_=clamp(fres_*mix(.62,1.30,pool_)*damp_+.10*pool_*up_,0.,.94);outgoingLight=mix(outgoingLight,seen_*mix(.92,1.02,pool_),k_*mix(.55,1.,mirrorOn));}\n#include <opaque_fragment>`);
  };
  c.customProgramCacheKey = () => key + 'W' + wet; return c;
}
// Little crowns where the drops land, near the people.
export function splashes(SC, night) {
  const many = 340, g = new THREE.InstancedBufferGeometry(), a = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0); g.index = a.index; g.attributes.position = a.attributes.position; g.attributes.uv = a.attributes.uv; g.instanceCount = many; let n = 91; const r = () => (n = n * 48271 % 2147483647) / 2147483647;
  g.setAttribute('at', new THREE.InstancedBufferAttribute(Float32Array.from({length: many * 4}, r), 4));
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({transparent: true, depthWrite: false, fog: false, uniforms: {time: patch.time, tint: {value: new THREE.Vector3(.80, .88, .98).multiplyScalar(night ? .62 : 1)}}, vertexShader: `attribute vec4 at;uniform float time;varying vec2 u;varying float t,k;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){u=uv;float b=time*(1.3+at.w)+at.z*20.,c=floor(b);t=fract(b);vec3 p=vec3((h(vec2(c,at.x*90.))-.5)*9.,.006,3.4-h(vec2(at.y*70.,c))*11.);vec4 v=viewMatrix*vec4(p,1.);k=smoothstep(.7,1.6,-v.z);float s=.030+.030*t;v.xy+=vec2(position.x*s*1.7,position.y*s*(.55+.9*t));gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec2 u;varying float t,k;uniform vec3 tint;void main(){float x=abs(u.x-.5)*2.,y=u.y,wall=smoothstep(.20,.0,abs(x-(.42+.46*y)))*smoothstep(1.,.5,y),base=smoothstep(.16,.0,abs(y-.06))*smoothstep(1.,.7,x),drop=smoothstep(.10,.05,length(vec2(x-.86,y-.92)));gl_FragColor=vec4(tint,(wall*.8+base*.5+drop)*pow(1.-t,1.4)*.62*k);}`}));
  o.frustumCulled = false; o.renderOrder = 7; SC.add(o); return o;
}
