import * as THREE from 'three';
import {noise, sameAs, soften} from './skin.js';
const f = x => Number(x).toFixed(4), rgb = c => { const k = new THREE.Color(c); return `vec3(${f(k.r)},${f(k.g)},${f(k.b)})`; };
export const lib = `
float n2(vec2 p){return n3(vec3(p,3.7));}
// Over and under: every thread is round, takes its own dye and passes above or below the next.
float weave(vec2 uv,float fr,out float tone){vec2 q=uv*fr,c=floor(q),t=fract(q)-.5;float o=mod(c.x+c.y,2.),a=cos(t.x*3.1416)*(.50+.50*o),b=cos(t.y*3.1416)*(1.-.50*o);tone=a>b?h3(vec3(c.x,floor(c.y*.09),1.)):h3(vec3(c.y,floor(c.x*.09),2.));float k=smoothstep(.95,.30,max(fwidth(q.x),fwidth(q.y)));tone=mix(.5,tone,k);return mix(.62,max(a,b),k);}
float star_(vec2 p){p=fract(p)-.5;float a=atan(p.y,p.x);return smoothstep(.02,-.02,length(p)-.15-.09*cos(a*4.));}
float slub(vec2 uv){return .5*n2(uv*vec2(420.,11.))+.5*n2(uv*vec2(12.,420.)+9.);}
// Four petals around a point, the old kawung motif.
vec2 kawung(vec2 p){p=fract(p)-.5;float d=9.,s=9.;for(int i=0;i<4;i++){vec2 k=vec2(i<2?1.:-1.,(i==0||i==2)?1.:-1.),q=p-k*.25;vec2 r=vec2(dot(q,k),dot(q,vec2(-k.y,k.x)))*.7071;d=min(d,length(r*vec2(1./.300,1./.150))-1.);s=min(s,length(r*vec2(1./.17,1./.022))-1.);}return vec2(d,s);}
float dash(float a,float b,float at,float w,float n){return smoothstep(w,w*.45,abs(b-at))*smoothstep(.10,.18,fract(a*n))*smoothstep(.80,.70,fract(a*n));}`;
// place: how to find cloth coordinates, in metres. trim: woven borders. sew: rows of stitches.
export function textile({color, accent = '#8f7240', deep = '#1d2433', thread = 620, place = 'vCuv', trim = [], sew = [], dirt = 0, wool = false, double = false, side = double ? THREE.DoubleSide : THREE.FrontSide, extra = '', intro = '', worn = .5, gloss = .10, cut = false}) {
  const m = new THREE.MeshPhysicalMaterial({color, side, roughness: 1, specularIntensity: gloss, sheen: wool ? .55 : .22, sheenRoughness: wool ? .55 : .75, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#d8cbb0'), .45)});
  m.onBeforeCompile = s => { soften(s, wool ? '.16,.14,.12' : '.10,.09,.08'); const cu = place === 'vCuv';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;attribute vec3 rest;' + (cu ? 'attribute vec2 cuv;varying vec2 vCuv;' : '') + (cut ? 'attribute vec4 cut;varying vec4 vCut;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest;' + (cu ? 'vCuv=cuv;' : '') + (cut ? 'vCut=cut;' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;' + (cu ? 'varying vec2 vCuv;' : '') + (cut ? 'varying vec4 vCut;' : '') + noise + lib + intro).replace('#include <color_fragment>', `
      vec3 p=vRest;vec2 uv=${place};float tone,wv=weave(uv,${f(thread)},tone),sl=slub(uv),big=n2(uv*5.)*.6+n2(uv*13.)*.4,hh=wv*${wool ? '.00016' : '.00022'}+sl*${wool ? '.0004' : '.00055'},cavity=.52+.60*wv;vec3 c=diffuseColor.rgb;
      c*=(.62+.62*big)*(.72+.56*sl)*(.80+.42*tone);${wool ? 'float felt=n3(p*420.);c*=.78+.44*felt;hh+=felt*.00030;c=mix(c,c*vec3(1.25,1.18,.95),smoothstep(.55,.8,n2(uv*31.))*.4);' : ''}
      c=mix(c,c*1.55+.012,smoothstep(.62,.86,big+.18*sl)*${f(worn)});
      ${trim.map(t => `{float b=${t.v};if(b>0.&&b<${f(t.width)}){vec2 k=vec2(${t.along ?? 'uv.x'},b)/${f(t.cell)};vec2 kw=kawung(k);float edge=min(b,${f(t.width)}-b),line=smoothstep(.0052,.0044,edge)*smoothstep(.0014,.0022,edge);vec3 g=${rgb(accent)}*(.55+.6*sl)*(.75+.5*tone),e=${rgb(deep)}*(.6+.8*sl);c=mix(e,g,max(smoothstep(.06,-.05,kw.x)*(1.-smoothstep(.2,-.1,kw.y)),line));c*=.72+.5*big;hh+=smoothstep(.1,-.2,kw.x)*.0005;}}`).join('\n')}
      ${sew.map(t => `{float d=dash(${t.a},${t.b},0.,${f(t.width ?? .0011)},${f(t.rate ?? 105)}),dip=exp(-pow((${t.b})/.0040,2.));c*=1.-.42*dip;c=mix(c,${rgb(t.color ?? '#b79a68')}*(.7+.5*tone),d);hh-=dip*.0016;hh+=d*.0009;}`).join('\n')}
      ${dirt ? `{float d=smoothstep(${f(dirt)},0.,${cu ? 'vLow' : 'p.y'}+.09*(big-.5));c=mix(c,vec3(.050,.036,.022)*(.6+.8*sl),d*.80);}` : ''}
      ${extra}
      c*=mix(1.,cavity,.75);if(!gl_FrontFacing)c*=.42;diffuseColor.rgb=c;`).replace('#include <normal_fragment_maps>', 'normal=bend(-vViewPosition,normal,hh,1.);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(.98-.12*wv,.6,1.);');
    if (dirt && cu) { s.vertexShader = s.vertexShader.replace('varying vec2 vCuv;', 'varying vec2 vCuv;varying float vLow;').replace('vCuv=cuv;', 'vCuv=cuv;vLow=position.y;'); s.fragmentShader = s.fragmentShader.replace('varying vec2 vCuv;', 'varying vec2 vCuv;varying float vLow;'); } };
  const own = sameAs('cloth', accent, deep, thread, place, trim, sew, dirt, wool, extra, intro, worn, ...(cut ? [1] : [])); m.customProgramCacheKey = () => own; return m;
}
// Leather that has been carried for years: pores, cracks, pale edges, a row of thick thread.
export function hide({color, edge = 0, clip = false, intro = '', place = 'vCuv', scale = 1, stitch = true, crack = 1, extra = '', double = false, side = double ? THREE.DoubleSide : THREE.FrontSide}) {
  const m = new THREE.MeshPhysicalMaterial({color, side, roughness: .6, specularIntensity: .55, clearcoat: .10, clearcoatRoughness: .55}), cu = place === 'vCuv';
  m.onBeforeCompile = s => { soften(s, '.06,.05,.05'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;attribute vec3 rest;' + (cu ? 'attribute vec2 cuv;varying vec2 vCuv;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest;' + (cu ? 'vCuv=cuv;' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;' + (cu ? 'varying vec2 vCuv;' : '') + noise + lib + intro + `
      float cells(vec3 x){vec3 i=floor(x),f=fract(x);float a=9.,b=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int w=-1;w<=1;w++){vec3 g=vec3(w,y,z),o=vec3(h3(i+g),h3(i+g+7.1),h3(i+g+3.3)),r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}`).replace('#include <color_fragment>', `
      vec3 p=vRest,p0_=vRest;vec2 uv=${place};${clip ? `if(uv.y<0.||uv.y>${f(edge)})discard;` : ''}p*=${f(scale)};float big=fb(p*14.),mid=fb(p*60.),cr=cells(p*170.),fold=cells(p*vec3(38.,62.,38.)),crack=${f(crack)}*smoothstep(.16,.0,fold)*smoothstep(.42,.62,big);vec3 c=diffuseColor.rgb*(.42+1.0*big)*(.70+.55*mid);c*=mix(1.,.62,smoothstep(.22,.0,cr));c=mix(c,c*2.3+vec3(.030,.018,.010),smoothstep(.60,.82,mid)*.55);c*=1.-.45*crack;float hh=smoothstep(0.,.30,cr)*.00022+big*.0016-crack*.0009,shine=big;
      ${edge ? `float e=min(uv.y,${f(edge)}-uv.y);c=mix(c*1.9+vec3(.035,.022,.012),c,smoothstep(.0,.0042,e+.002*(mid-.5)));hh+=smoothstep(0.,.0035,e)*.0014;${stitch ? `{float d=dash(uv.x,e,.0072,.0011,120.),dip=exp(-pow((e-.0072)/.0016,2.));c*=1.-.45*dip;c=mix(c,vec3(.42,.33,.20)*(.7+.5*mid),d);hh+=d*.0009-dip*.0007;}` : ''}` : ''}
      ${extra}
      diffuseColor.rgb=c;`).replace('#include <normal_fragment_maps>', 'normal=bend(-vViewPosition,normal,hh,1.);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(.74-.30*shine+.25*crack+.10*(mid-.5),.34,.95);'); };
  m.userData.cloth = 'leather'; const own = sameAs('hide', edge, clip, intro, place, scale, stitch, crack, extra); m.customProgramCacheKey = () => own; return m;
}
