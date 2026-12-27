// Fabrics of today: jersey, denim, fleece, knit, nylon, satin. Same light as the old cloth,
// but clean, with prints and ribs that a look can choose by name.
import * as THREE from 'three';
import {noise, sameAs, soften} from './skin.js';
import {lib} from './textile.js';
const f = x => Number(x).toFixed(4), rgb = c => { const k = new THREE.Color(c); return `vec3(${f(k.r)},${f(k.g)},${f(k.b)})`; };
// Each fabric: how threads look from close by, how it shines, how soft its edge of shade is.
const kinds = {
  cotton: {code: 'float t_,w_=weave(uv,1150.,t_);c*=.93+.10*w_;c*=.96+.08*t_;hh+=w_*.00010;', sheen: .18, soft: '.10,.09,.08'}, linen: {code: 'float t_,w_=weave(uv,720.,t_),s_=slub(uv);c*=.84+.14*w_+.16*s_;hh+=w_*.00016+s_*.0003;', sheen: .15, soft: '.10,.09,.08'},
  jersey: {code: 'vec2 q_=uv*vec2(900.,1300.);q_.y+=abs(fract(q_.x)-.5);float k_=smoothstep(.55,.18,fwidth(q_.x)),w_=mix(.5,abs(fract(q_.y)-.5)*2.,k_);c*=.95+.08*w_;hh+=w_*.00008*k_;', sheen: .28, soft: '.13,.11,.10'},
  denim: {code: 'float k_=smoothstep(2.6,.8,fwidth((uv.x+uv.y*1.05)*3900.)),tw=mix(.5,.5+.5*sin((uv.x+uv.y*1.05)*3900.),k_),fl=n2(uv*vec2(260.,900.));c=mix(c,c*1.55+vec3(.045,.050,.055),(.16+.30*fl)*tw);float fade_=smoothstep(.40,.75,big);c=mix(c,c*1.5+vec3(.02,.024,.03),fade_*.42);hh+=tw*.00012;', sheen: .10, soft: '.07,.06,.06'},
  fleece: {code: 'float w_=n3(p*620.),v_=n3(p*210.);c*=.90+.12*w_+.08*v_;hh+=w_*.00022+v_*.00025;', sheen: .60, soft: '.20,.17,.15'}, wool: {code: 'float w_=n3(p*430.),tw=.5+.5*sin((uv.x+abs(fract(uv.y*24.)-.5)*.045)*2400.);tw=mix(.5,tw,smoothstep(2.6,.8,fwidth(uv.x*2400.)));c*=.82+.20*w_+.14*tw;hh+=w_*.00026+tw*.00010;', sheen: .50, soft: '.17,.15,.13'},
  knit: {code: 'vec2 q_=uv*vec2(150.,190.);float s_=abs(fract(q_.x)-.5);q_.y+=s_*1.35;vec2 f_=vec2(s_*2.,abs(fract(q_.y)-.5)*2.);float w_=sqrt(max(0.,1.-pow(abs(f_.x-.5)*2.,2.)))*(1.-.7*f_.y),k_=smoothstep(.8,.2,fwidth(q_.x));w_=mix(.55,w_,k_);c*=.50+.62*w_;c*=.92+.16*n3(p*700.);hh+=w_*.00085*k_;', sheen: .55, soft: '.19,.16,.14'},
  satin: {code: 'c*=.92+.14*big;', sheen: 0, soft: '.08,.07,.07', rough: .50, spec: .34}, leather: {code: 'float g_=n3(p*560.),b_=fb(p*34.);c*=.80+.30*g_;c=mix(c,c*1.7+.012,smoothstep(.55,.80,b_)*.5);hh+=g_*.00016+b_*.0009;shine_=.16*b_;', sheen: 0, soft: '.05,.05,.05', rough: .50, spec: .6}, nylon: {code: 'float r_=n2(uv*vec2(60.,34.));c*=.93+.10*r_;hh+=r_*.0006;', sheen: 0, soft: '.06,.06,.06', rough: .42, spec: .5},
};
const mask = 'smoothstep(-.0012,.0012,';
export const prints = {
  plain: () => '', stripe: (a, d) => `{float s=abs(fract(uv.y*19.)-.5);c=mix(c,${a}*(.86+.2*big),${mask}.17-s));}`, dots: a => `{vec2 q=uv*34.;q.x+=.5*mod(floor(q.y),2.);c=mix(c,${a},smoothstep(.20,.17,length(fract(q)-.5)));}`,
  check: (a, d) => `{vec2 q=fract(uv*13.);float x=smoothstep(.0,.02,q.x)*smoothstep(.40,.38,q.x),y=smoothstep(.0,.02,q.y)*smoothstep(.40,.38,q.y),t=.5+.5*sin((uv.x+uv.y)*2600.);c=mix(c,${d},x*(.35+.25*t));c=mix(c,${d},y*(.35+.25*(1.-t)));float l=max(smoothstep(.022,.012,abs(q.x-.70)),smoothstep(.022,.012,abs(q.y-.70)));c=mix(c,${a},l*.75);}`,
  block: (a, d) => `{float y=p.y-1.225;c=mix(c,${d},${mask}-y));c=mix(c,${a},${mask}.011-abs(y)));}`, star: a => `{float k=star_(uv*vec2(27.)+vec2(.5*mod(floor(uv.y*27.),2.),0.));c=mix(c,${a},k);}`,
  wave: (a, d) => `{float w=uv.y*24.+.55*sin(uv.x*34.);float s=abs(fract(w)-.5);c=mix(c,${a},smoothstep(.16,.13,s)*step(.5,fract(floor(w)*.5)));c=mix(c,${d},smoothstep(.10,.07,s)*step(fract(floor(w)*.5),.25));}`,
  kawung: (a, d) => `{vec2 k=kawung(uv*17.);c=mix(c,${a}*(.8+.3*big),smoothstep(.05,-.04,k.x)*(1.-smoothstep(.1,-.1,k.y)));}`,
  parang: (a, d) => `{vec2 q=vec2(uv.x+uv.y,uv.y-uv.x)*17.;float r=floor(q.y),v=fract(q.y),w=fract(q.x*.5+.25*sin(v*6.28)+.5*mod(r,2.));float k=smoothstep(.08,.13,v)*smoothstep(.92,.87,v)*smoothstep(.10,.15,abs(w-.5)*2.*(1.-abs(v-.5)));c=mix(c,${a}*(.8+.3*big),k*.85);c=mix(c,${d},smoothstep(.05,.02,min(v,1.-v)));}`,
  letter: () => '',
};
const words = new Map();
// A word on the chest is drawn once and pressed on like a print.
function pressed(word) { if (!words.has(word)) { const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 384); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 300px "Plus Jakarta Sans", sans-serif'; const wide = g.measureText(word).width, k = Math.min(1, 940 / wide); g.translate(512, 200); g.scale(k, Math.min(1, k * 1.25)); g.fillText(word, 0, 0); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; words.set(word, t); } return words.get(word); }
export function fabric({color, accent = '#f0ece2', deep = '#20242c', kind = 'cotton', motif = 'plain', word = null, chest = 1.235, place = 'vCuv', intro = '', sew = [], extra = '', double = false, worn = 0, flat = false, hem = null, cut = false}) {
  const K = kinds[kind] ?? kinds.cotton, cu = place === 'vCuv', side = double ? THREE.DoubleSide : THREE.FrontSide, tint = new THREE.Color(color), m = new THREE.MeshPhysicalMaterial({color, side, roughness: 1, specularIntensity: K.spec ?? .16, sheen: K.sheen, sheenRoughness: .6, sheenColor: tint.clone().lerp(new THREE.Color('#ffffff'), .35)}), colors = {accent_: {value: new THREE.Color(accent)}, deep_: {value: new THREE.Color(deep)}, print_: {value: word ? pressed(word) : null}};
  m.shadowSide = THREE.FrontSide; m.onBeforeCompile = s => { Object.assign(s.uniforms, colors); soften(s, K.soft);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;attribute vec3 rest;' + (cu ? 'attribute vec2 cuv;varying vec2 vCuv;' : '') + (cut ? 'attribute vec4 cut;varying vec4 vCut;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest;' + (cu ? 'vCuv=cuv;' : '') + (cut ? 'vCut=cut;' : ''));
    // The hem hangs free: it lags behind the body and lifts a little in the wind.
    if (hem) { s.uniforms.hem_ = hem.pull; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 hem_[9];').replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${hem.nape ? `{float w_=smoothstep(.02,-.08,rest.z)*smoothstep(1.36,1.42,rest.y);transformed+=hem_[8]*w_;}` : `{float w_=smoothstep(${f(hem.top)},${f(hem.low)},rest.y)*smoothstep(${f(hem.wide + .05)},${f(hem.wide)},abs(rest.x)),a_=mod(atan(rest.x,rest.z-.01)/6.2831853*8.+8.,8.),i_=floor(a_),t_=a_-i_;t_=t_*t_*(3.-2.*t_);vec3 h_=mix(hem_[int(mod(i_,8.))],hem_[int(mod(i_+1.,8.))],t_);transformed+=h_*w_*w_;}`}`); }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;uniform vec3 accent_,deep_;' + (word ? 'uniform sampler2D print_;' : '') + (cu ? 'varying vec2 vCuv;' : '') + (cut ? 'varying vec4 vCut;' : '') + noise + lib + 'float rib_(float x){return sin(x)*smoothstep(2.4,.7,fwidth(x));}' + intro).replace('#include <color_fragment>', `
      vec3 p=vRest;vec2 uv=${place};float big=n2(uv*5.)*.6+n2(uv*13.)*.4,hh=0.,shine_=0.;vec3 c=diffuseColor.rgb*${flat ? '(.97+.06*big)' : '(.94+.12*big)'};
      ${prints[motif]('accent_', 'deep_')}
      ${word ? `if(p.z>0.){vec2 w=vec2(p.x/.215+.5,(p.y-${f(chest)})/.081+.5);if(w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.){float k=smoothstep(.35,.65,texture2D(print_,w).r);c=mix(c,accent_*(.92+.1*big),k);hh+=k*.0003;}}` : ''}
      ${flat ? '{vec3 was=c;float h0=hh;' + K.code + 'c=mix(was,c,.50);hh=mix(h0,hh,.75);}' : K.code}
      ${worn && !flat ? `c=mix(c,c*1.35+.01,smoothstep(.60,.85,big)*${f(worn)});` : ''}
      ${sew.map(t => `{float d=dash(${t.a},${t.b},0.,${f(t.width ?? .0009)},${f(t.rate ?? 190)}),dip=exp(-pow((${t.b})/.0032,2.));c*=1.-${flat ? '.38' : '.30'}*dip;c=mix(c,${t.color ? rgb(t.color) : 'c*1.25+.02'},d${flat ? '*.45' : ''});hh-=dip*.0011;hh+=d*.0005;}`).join('\n')}
      ${extra}
      if(!gl_FrontFacing)c*=${flat ? '.72' : '.45'};diffuseColor.rgb=c;`).replace('#include <normal_fragment_maps>', 'normal=bend(-vViewPosition,normal,hh,1.);').replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(${f(K.rough ?? .92)}-shine_,.18,1.);`); };
  m.userData.cloth = ['knit', 'fleece', 'wool'].includes(kind) ? 'wool' : kind === 'satin' || kind === 'nylon' ? 'silk' : kind === 'leather' ? 'leather' : 'cloth'; const own = sameAs('fabric', kind, motif, !!word, chest, place, intro, sew, extra, worn, flat, hem ? [f(hem.low), f(hem.top), f(hem.wide), !!hem.nape].join() : 0, ...(cut ? [1] : [])); m.customProgramCacheKey = () => own; return m;
}
