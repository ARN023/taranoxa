// The gentle animated look: a smooth head with a small chin and a face that is painted, not moulded.
// Eyes, brows, mouth, cheeks and tears are drawn in the shader from a few numbers, so a
// feeling can be as large as it needs to be and nothing ever looks like a mask.
import * as THREE from 'three';
import {noise, soften} from './skin.js';
const {sin, cos, abs, max, min, hypot, sqrt, exp} = Math, S = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const MIDDLE = [0, 1.546, .026];
// The head in level slices, from the crown to the chin: height, half width, front and back.
// A full crown and soft cheeks, then a jaw that runs in to a small chin set well forward.
const slices = [[.1180, 0, -.006, -.006], [.1145, .0265, .0230, -.0360], [.1030, .0510, .0500, -.0660], [.0810, .0725, .0730, -.0900], [.0500, .0858, .0865, -.1035], [.0170, .0896, .0905, -.1050], [-.0120, .0880, .0896, -.0970], [-.0360, .0806, .0893, -.0800], [-.0555, .0686, .0888, -.0580], [-.0725, .0508, .0856, -.0320], [-.0865, .0328, .0797, -.0030], [-.0968, .0188, .0716, .0210], [-.1030, 0, .0500, .0500]];
const TOP = slices[0][0], LOW = slices.at(-1)[0], MANY = 480, table = (() => {
  // Squares of the half sizes run straight into both ends, so the ends come out round.
  const y = slices.map(q => q[0]), rows = [q => q[1] ** 2, q => ((q[2] - q[3]) / 2) ** 2, q => (q[2] + q[3]) / 2].map(f => slices.map(f)), n = y.length, out = new Float64Array((MANY + 1) * 3);
  rows.forEach((v, c) => { const d = v.slice(1).map((x, k) => (x - v[k]) / (y[k + 1] - y[k])), m = v.map((_, k) => k === 0 ? d[0] : k === n - 1 ? d[n - 2] : d[k - 1] * d[k] <= 0 ? 0 : 2 * d[k - 1] * d[k] / (d[k - 1] + d[k])); for (let i = 0; i <= MANY; i++) { const at = LOW + (TOP - LOW) * i / MANY; let k = 0; while (k < n - 2 && at < y[k + 1]) k++; const h = y[k + 1] - y[k], u = (at - y[k]) / h; out[i * 3 + c] = (2 * u ** 3 - 3 * u * u + 1) * v[k] + (u ** 3 - 2 * u * u + u) * h * m[k] + (-2 * u ** 3 + 3 * u * u) * v[k + 1] + (u ** 3 - u * u) * h * m[k + 1]; } });
  return out; })();
const inside = (x, y, z) => { const k = (y - LOW) / (TOP - LOW) * MANY; if (k <= 0 || k >= MANY) return false; const i = k | 0, f = k - i, g = c => table[i * 3 + c] * (1 - f) + table[i * 3 + 3 + c] * f, m = z - g(2); return x * x / max(1e-9, g(0)) + m * m / max(1e-9, g(1)) < 1; };
// How far the head reaches in a direction, on the common body.
export function reach(d) { let lo = .03, hi = .16; for (let i = 0; i < 20; i++) { const r = (lo + hi) / 2; if (inside(d.x * r, d.y * r, d.z * r)) lo = r; else hi = r; } const tip = max(0, d.z); return (lo + hi) / 2 + .0062 * exp(-((d.x / .062) ** 2) - (((d.y + .490) / .062) ** 2)) * S(.6, .8, tip) + .0012 * exp(-((d.x / .15) ** 2) - (((d.y + .645) / .06) ** 2)) * tip; }
// Moves the points of an ordinary head onto this one. It closes under the jaw and turns as one piece.
export function round(g, shift, bone) {
  const P = g.attributes.position, R = g.attributes.rest, C = V(...MIDDLE), n = P.count, face = new Float32Array(n * 3), d = V();
  for (let i = 0; i < n; i++) { d.fromBufferAttribute(R, i).sub(C); d.y *= .96; d.normalize(); const p = d.clone().multiplyScalar(reach(d)).add(C); face.set(p.toArray(), i * 3); p.add(shift); P.setXYZ(i, p.x, p.y, p.z); g.attributes.skinIndex.setXYZW(i, bone, 0, 0, 0); g.attributes.skinWeight.setXYZW(i, 1, 0, 0, 0); }
  g.computeVertexNormals(); const N = g.attributes.normal, e = .01; for (let i = 0; i < n; i++) { const p = V(face[i * 3], face[i * 3 + 1], face[i * 3 + 2]).sub(C).normalize(), a = V().crossVectors(abs(p.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), p).normalize(), b = V().crossVectors(p, a), at = q => q.normalize().clone().multiplyScalar(reach(q)), u = at(p.clone().addScaledVector(a, e)).sub(at(p.clone().addScaledVector(a, -e))), v = at(p.clone().addScaledVector(b, e)).sub(at(p.clone().addScaledVector(b, -e))), m = u.cross(v).normalize(); if (m.dot(p) < 0) m.negate(); N.setXYZ(i, m.x, m.y, m.z); }
  return {geometry: g, face: new THREE.BufferAttribute(face, 3)};
}
// The neck at one height: how wide, and how far forward its middle is.
export const gorge = y => [.049 + .034 * S(1.392, 1.335, y), -.002 + .24 * (y - 1.34)];
// A plain, smooth neck from inside the collar to inside the head, darker under the chin.
export function throat(shift, id) {
  const cols = 40, rows = 16, pos = [], rest = [], si = [], sw = [], idx = [], stops = [[1.365, 'spine01'], [1.410, 'neck01'], [1.438, 'neck02'], [1.462, 'neck03'], [1.490, 'head']];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const y = 1.335 + .150 * i / rows, a = j / cols * 2 * Math.PI, [wide, mid] = gorge(y); pos.push(sin(a) * wide + shift.x, y + shift.y, mid + cos(a) * wide * .95 + shift.z); rest.push(0, S(1.395, 1.455, y + .010 * cos(a)), -1); let k = 0; while (k < 3 && y > stops[k + 1][0]) k++; const t = S(stops[k][0], stops[k + 1][0], y); si.push(id[stops[k][1]], id[stops[k + 1][1]], 0, 0); sw.push(1 - t, t, 0, 0); if (i && j) { const b = i * (cols + 1) + j, q = b - cols - 1; idx.push(q - 1, q, b - 1, q, b, b - 1); } }
  const g = new THREE.BufferGeometry(); for (const [n, v, z, T] of [['position', pos, 3, Float32Array], ['rest', rest, 3, Float32Array], ['skinIndex', si, 4, Uint16Array], ['skinWeight', sw, 4, Float32Array]]) g.setAttribute(n, new THREE.BufferAttribute(new T(v), z)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); g.computeVertexNormals(); g.userData.names = []; return g;
}
// Two small ears: a rim that stands off the head and a hollow inside it.
export function ears(shift, bone) {
  const M = 28, N = 10, pos = [], rest = [], idx = []; for (const k of [-1, 1]) { const first = pos.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const r = i / N, a = j / M * 2 * Math.PI, sy = sin(a), cz = cos(a), y = .0255 * r * sy * (sy < 0 ? .92 : 1), z = -.0155 * r * cz * (1 - .30 * max(0, -sy)) - .004 * r * sy, rim = S(.42, .78, r) * S(1.03, .88, r), out = .0030 - .0085 * S(.82, 1.02, r) + .0034 * rim + .0052 * r * max(0, -cz) * S(1.02, .78, r), at = V(k * (.0888 + out), -.0220 + y, -.0100 + z + .10 * y).add(V(...MIDDLE)); pos.push(at.x + shift.x, at.y + shift.y, at.z + shift.z); rest.push(0, .75 * (1 - S(.35, .70, r)) , -1); if (i && j) { const b = first + i * (M + 1) + j, q = b - M - 1; if (k > 0) idx.push(q - 1, b - 1, q, q, b - 1, b); else idx.push(q - 1, q, b - 1, q, b, b - 1); } } }
  const n = pos.length / 3, g = new THREE.BufferGeometry(), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = bone; sw[i * 4] = 1; } for (const [name, v, z] of [['position', new Float32Array(pos), 3], ['rest', new Float32Array(rest), 3], ['skinIndex', si, 4], ['skinWeight', sw, 4]]) g.setAttribute(name, new THREE.BufferAttribute(v, z)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); g.computeVertexNormals(); g.userData.names = []; return g;
}
// All a face needs to know, in four groups of numbers.
export const blank = () => ({lids: {value: new THREE.Vector4(1, 1, 0, 0)}, brows: {value: new THREE.Vector4(0, 0, 0, 0)}, mouth: {value: new THREE.Vector4(0, 0, 0, 0)}, mark: {value: new THREE.Vector4(.3, 0, 0, 0)}, gaze2: {value: new THREE.Vector3(0, 0, 1)}, time_: {value: 0}, sunHead: {value: new THREE.Vector3(0, .4, 1)}, eyeHead: {value: new THREE.Vector3(0, 1.52, 2)}});
// From the same named shapes that move the other faces.
export function paintFace(face, look, blink, gaze) {
  const f = k => face[k] ?? 0, both = k => (f(k.replace('?', 'left')) + f(k.replace('?', 'right'))) / 2, up = both('eyebrows-?-up'), worry = both('eyebrows-?-inner-up'), down = both('eyebrows-?-down'), outer = both('eyebrows-?-extern-up'), wide = both('eye-?-opened-up'), shut = both('eye-?-closure'), squint = both('eye-?-slit'), smile = f('mouth-corner-puller') + f('mouth-upward-retraction') * .7, frown = f('mouth-depression-retraction') + f('mouth-depression') * .8, open = f('mouth-open'), glad = smile > .4 && squint > .75 ? S(.75, .98, squint) : 0, hurt = frown > .5 && squint > .5 ? 1 : 0;
  look.lids.value.set(max(0, 1 + .22 * wide - shut * 1.05 - squint * (glad || hurt ? 0 : .16)) * (1 - blink), 1 - .30 * S(.75, 1.05, wide), glad, hurt); look.brows.value.set(up * .85 + wide * .25 - down * .55 - blink * .10, worry - down * 1.05, outer * .5, min(1, max(0, smile) * .55 + squint * .75 + down * .20));
  look.mouth.value.set(min(1.12, open * 2.05), max(-1, min(1.1, smile * 1.05 - frown * .95)), f('mouth-retraction') * .85 + smile * .30 - f('mouth-pursing') * 1.25 - f('mouth-compression') * .4, f('cat')); look.mark.value.set(.40 + .60 * min(1, f('blush')), f('wet'), f('gloom'), f('mouth-compression')); look.gaze2.value.copy(gaze);
}
// Turns any material into shadow: k from 0 to 1. What is drawn on a face stays, in light.
export function dim(m, k, drawn = false) {
  if (m.userData.dims) return m; m.userData.dims = true; const old = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.uniforms.dusk = k; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float dusk;').replace('#include <opaque_fragment>', `{float edge_=pow(1.-min(1.,abs(dot(normalize(normal),normalize(vViewPosition)))),2.6);vec3 night=vec3(.0075,.0068,.0155)+vec3(.085,.075,.19)*edge_;${drawn ? 'night=mix(night,mix(vec3(.95,.94,1.02),vec3(.34,.28,.72),iris_),keep_);' : ''}outgoingLight=mix(outgoingLight,night,dusk);}\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => key + 'D'; return m;
}
export function visage({flat = false, tone, iris = '#6b4326', brow = '#3a231a', scalp = null, lips = '#b9564f', female = false}, look = blank()) {
  const m = new THREE.MeshPhysicalMaterial({color: tone, roughness: .66, specularIntensity: .28, sheen: .35, sheenRoughness: .5, sheenColor: new THREE.Color('#ffd9c8')}), own = {irisTint: {value: new THREE.Color(iris)}, browTint: {value: new THREE.Color(brow).multiplyScalar(.75)}, lipTint: {value: new THREE.Color(lips)}, lashes: {value: female ? 1 : 0}, rootTint: {value: new THREE.Color(scalp ?? '#000000')}, haired: {value: scalp ? 1 : 0}};
  m.onBeforeCompile = s => { Object.assign(s.uniforms, look, own); soften(s, '.42,.32,.29'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;attribute vec3 rest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=rest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;uniform vec4 lids,brows,mouth,mark;uniform vec3 gaze2,irisTint,browTint,lipTint;uniform vec3 sunHead,eyeHead;uniform float lashes,time_,haired;uniform vec3 rootTint;float iris_,keep_,ink_;${flat ? '\n#define part_eye part_.y' : '\n#define part_eye 1.'}
\n${noise}
      float aa(float d,float w){return smoothstep(w,-w,d);}
      float stroke(vec2 p,vec2 a,vec2 b,float ra,float rb){vec2 q=p-a,e=b-a;float h=clamp(dot(q,e)/dot(e,e),0.,1.);return length(q-e*h)-mix(ra,rb,h);}
      // One eye, in layers: the white, an iris that lies a little deeper than the surface, a pupil
      // deeper still, the shade of the lid, light on the cornea, and lashes over everything.
      // p in metres from its centre, s which side. Returns light in w.
      vec4 oneEye(vec2 p,float s,vec3 c){float w=.00042,lit=0.;vec3 E=normalize(eyeHead-vec3(s*.036,1.5255,.114));vec2 deep=-E.xy/max(.35,E.z)*vec2(s,1.);p.x*=s;p.y-=p.x*.030*lashes;vec3 ink=mix(vec3(.022,.009,.011),browTint*.30,.45);float o=lids.x,arc=max(lids.z,lids.w);
        if(o>.13&&arc<.5){float W=.0229,t=p.x/W,q=min(1.35,abs(t)),lift=brows.w*.0052*(1.-.35*t*t),low=mix(.62,1.,smoothstep(.10,.62,o))*(-.0206*(1.-.86*pow(q,2.7))+.0010*t)+lift,peak=.0208*(1.-(t>-.10?.36:.84)*pow(min(1.45,abs(t+.10)),2.5))-brows.y*.0032*t,up=mix(low+.0012,peak,min(o,1.))+.0034*(1.-t*t)*o*(1.-min(o,1.))*4.*(1.-smoothstep(.2,.9,-brows.y))+(o>1.?(o-1.)*.0105*(1.-t*t):0.)+gaze2.y*.0016;
          float hole=aa(p.y-up,w)*aa(low-p.y,w)*aa(abs(p.x)-W,w);vec2 g=vec2(gaze2.x*s,gaze2.y)*vec2(.0078,.0060),at=p-g-vec2(-.0004,.0016);vec2 size=vec2(.0182,.0232)*lids.y;
          vec2 i=(at+deep*.0030)/size,j=(at+deep*.0052)/size;float r=length(i),an=atan(i.y,i.x);
          // Dark above, its own colour in the middle, bright below; a ring at the rim.
          vec3 own=irisTint,night=own*.20*vec3(.86,.80,1.12)+.004,mid=own*1.42+.012,day=own*2.7+vec3(.135,.110,.090);vec3 ir=mix(mid,night,smoothstep(-.22,.62,i.y));ir=mix(ir,day,smoothstep(.10,-.78,i.y)*smoothstep(1.02,.55,r));
          float fib=.5+.5*sin(an*30.+3.*sin(an*7.)),fine_=smoothstep(.0009,.0003,fwidth(p.x));ir*=1.+(fib-.5)*.20*fine_*smoothstep(.40,.62,r)*smoothstep(.98,.78,r);ir=mix(ir,own*2.0+.05,.30*exp(-pow((length(j)-.50)/.065,2.))*smoothstep(.55,-.35,i.y));
          // Light that enters at one side gathers at the other.
          vec2 sun=normalize(vec2(sunHead.x*s,max(.35,sunHead.y))+1e-4);ir+=(own*1.5+.07)*pow(max(0.,dot(normalize(i+1e-4),-sun)),3.)*smoothstep(.42,.70,r)*smoothstep(.97,.80,r)*.75*part_eye;
          ir=mix(ir,own*.10+.003,smoothstep(.80,.93,r)*.92);float pit=1.-smoothstep(.36,.45,length(j*vec2(1.12,.92)-vec2(0.,.04)));ir=mix(ir,mix(vec3(.010,.007,.012),own*.35,smoothstep(.10,-.42,j.y)*.55),pit);
          vec3 white=mix(vec3(.93,.925,.945),vec3(.86,.72,.72),smoothstep(.70,1.02,abs(t))*.45);vec3 e=mix(ir,white,smoothstep(.965,1.02,r));iris_=max(iris_,hole*smoothstep(.98,.90,r));keep_=max(keep_,hole);
          // The lid keeps light off the top of the eye, and a pale sky lies on what is left.
          float lid=smoothstep(up-.0125,up-.0025,p.y);e*=mix(vec3(1.),vec3(.50,.44,.56),lid);e=mix(e,vec3(.62,.72,.92),.13*part_eye*smoothstep(.98,.80,r)*smoothstep(.10,.55,i.y)*(1.-smoothstep(.62,.95,i.y)));e*=1.-.10*smoothstep(low+.0040,low,p.y);
          vec2 k=vec2(sunHead.x*s*.0072,0.);vec2 c1=vec2(-.0050*s,.0082)+k*.6;float h1=smoothstep(.0053,.0047,length((p-g*.75-c1)*vec2(1.,.80))),h2=smoothstep(.0029,.0022,length((p-g*.75-vec2(.0058*s,-.0102)-k*.4)*vec2(1.,.92))),h3_=smoothstep(.0014,.0009,length(p-g*.75-vec2(.0020*s,-.0142)));
          float h=clamp((h1+h2*.72+h3_*.5)*part_eye,0.,1.)*smoothstep(up+.0002,up-.0020,p.y);c=mix(c,e,hole);lit=h*hole;ink_=max(ink_,.55*pit*hole)*(1.-lit);
          // Upper lashes: one heavy line, widest at the outer third, that ends in a flick.
          float thick=mix(.0027,.0036,lashes)*(.48+.72*smoothstep(-1.,.55,t)*smoothstep(1.25,.75,t)+.10),top=aa(abs(p.y-up-thick*.34)-thick*.74,w)*smoothstep(-1.10,-.93,t)*aa(p.x-W*1.02,w);
          float oo=min(1.,o);top=max(top,aa(stroke(p,vec2(W*.78,mix(-.0085,.0160,oo)),vec2(W*(1.10+.14*lashes),mix(-.0100,.0128,oo)+.0016*lashes),thick*.62,.00015),w));
          if(lashes>.5){top=max(top,aa(stroke(p,vec2(W*.72,mix(-.0088,.0176,oo)),vec2(W*1.02,mix(-.0060,.0232,oo)),.0013,.0001),w));top=max(top,aa(stroke(p,vec2(W*.52,mix(-.0098,.0206,oo)),vec2(W*.70,mix(-.0075,.0262,oo)),.0010,.0001),w)*.9);}
          top=max(top,aa(stroke(p,vec2(W*.965,mix(-.0085,.0105,oo)),vec2(W*.93,mix(-.0105,-.0020,oo)),thick*.40,.0001),w)*.9);c=mix(c,mix(ink,ink*2.2+vec3(.05,.012,.012),smoothstep(.55,1.05,t)*.6),clamp(top,0.,1.)*.98);ink_=max(ink_*(1.-top),top*.85);
          float under=aa(abs(p.y-low)-mix(.00030,.00062,smoothstep(-.2,.8,t)),w)*smoothstep(-.55,.45,t)*smoothstep(1.02,.92,abs(t));c=mix(c,mix(ink*2.4,c*vec3(.62,.40,.40),.35),under*.72);
          float fold=aa(abs(p.y-up-.0078+.0016*t*t)-.00034*(1.-.5*t*t),w*1.5)*smoothstep(.88,.55,abs(t-.04));c=mix(c,c*vec3(.70,.48,.47),fold*.55*min(1.,o));
          // A little warm shade above the lid and below the lashes sets the eye into the face.
          c=mix(c,c*vec3(.93,.76,.74),(1.-hole)*(1.-top)*.45*smoothstep(.0090,.0010,p.y-up)*step(up,p.y)*smoothstep(1.1,.5,abs(t)));}
        else{float x=p.x/.0195,y=lids.z>.5?.0056-.0135*x*x:lids.w>.5?0.:-.0142+.0070*x*x;if(lids.w>.5){float d=min(stroke(p,vec2(-.0150,.0085),vec2(.0125,.0),.0018,.0024),stroke(p,vec2(.0125,.0),vec2(-.0150,-.0085),.0024,.0018));float k=aa(d,w);c=mix(c,ink,k);ink_=max(ink_,k*.8);}
          else{float d=abs(p.y-y)*(1./sqrt(1.+pow((lids.z>.5?1.38:.72)*x,2.)))-.0023*(1.-.50*x*x),k=aa(d,w)*step(abs(x),1.02);if(lids.z<.5){k=max(k,aa(stroke(p,vec2(.0165,-.0092),vec2(.0225,-.0118),.0016,.0003),w));if(lashes>.5)k=max(k,aa(stroke(p,vec2(.0110,-.0122),vec2(.0150,-.0166),.0011,.0002),w));}else if(lashes>.5)k=max(k,aa(stroke(p,vec2(.0170,-.0045),vec2(.0232,-.0058),.0013,.0002),w));c=mix(c,ink,k);ink_=max(ink_,k*.8);}}
        // Brow: full at the inner end, drawn out to a point.
        vec2 q=p-vec2(.0004,.0338+brows.x*.0080);float a=brows.y*.0088,z=brows.z*.006;vec2 A=vec2(-.0142,a+.0011),B=vec2(.0016,.0034+a*.25+z*.5),D=vec2(.0176,-.0014-a*.42+z);float d=min(stroke(q,A,B,.00185,.0021),stroke(q,B,D,.0021,.0002));float bw=aa(d,w);c=mix(c,browTint*(1.+.35*smoothstep(-.012,.014,q.x)),bw*.92);ink_=max(ink_,bw*.35);return vec4(c,lit);}
      vec3 oneMouth(vec2 p,vec3 c){float w=.00042,O=mouth.x,T=mouth.y,round_=smoothstep(.25,.80,-mouth.z),ov=max(round_,(1.-smoothstep(.08,.45,T))*smoothstep(.30,.60,O)*.8),W=.0128*(1.+.60*mouth.z*(mouth.z>0.?1.:.62)+.28*max(0.,O-.2))*(1.-.20*ov),x=p.x/W;vec3 line=mix(vec3(.300,.080,.072),lipTint*.45,.35);if(abs(x)>1.35)return c;float bend=T*.0066*(x*x-.45)-.0006,cat=mouth.w*.0030*(abs(sin(x*3.1416))-.4),top=(bend+.0011*(x*x-.45)*(1.-abs(T)))*(1.-.45*smoothstep(.1,.6,O))-cat+.0010,H=.0200*O*(1.-.15*max(0.,-T)),q=sqrt(max(0.,1.-x*x)),low=top-H*pow(q,T>0.?1.10:.80)*(1.+.10*round_);
        // A breath of colour on the lips, and a small shade below them.
        float lip=exp(-pow(p.x/(W*.80),4.))*smoothstep(.0052,.0010,abs(p.y-mix(top,low,.5))-.5*(top-low));c=mix(c,c*mix(vec3(1.),lipTint/max(.05,max(lipTint.r,max(lipTint.g,lipTint.b))),.55)*vec3(1.03,.90,.90),lip*(.16+.34*lashes));c=mix(c,c*vec3(.90,.74,.72),.40*exp(-pow(p.x/.0062,2.)-pow((p.y-low+.0056)/.0014,2.)));
        if(O>.07){top+=H*.42*q*ov;float in_=aa(p.y-top,w)*aa(low-p.y,w)*step(abs(x),1.);vec3 inside=mix(vec3(.175,.026,.036),vec3(.330,.070,.072),smoothstep(low,top,p.y));vec2 t=(p-vec2(0.,low-.0008))/vec2(W*.66,H*.48+.0012);inside=mix(inside,mix(vec3(.66,.21,.20),vec3(.84,.36,.33),smoothstep(-.2,.9,t.y)),smoothstep(1.05,.90,length(t)));
          // Teeth: the upper row when the mouth is open, both rows closed when it is only wide.
          float wide_=smoothstep(.22,.55,mouth.z)*(1.-smoothstep(.30,.52,O)),row=aa(top-mix(.0030,.0036,smoothstep(.4,.9,O))-p.y,w)*smoothstep(.16,.36,O)*(1.-ov);inside=mix(inside,vec3(.945,.930,.915)*mix(.86,1.,smoothstep(1.,.55,abs(x))),max(row,wide_)*smoothstep(.93,.82,abs(x)));inside=mix(inside,vec3(.62,.48,.47),wide_*aa(abs(p.y-mix(top,low,.52))-.00022,w)*.6);inside*=mix(.72,1.,smoothstep(top,top-.0024,p.y));c=mix(c,inside,in_);
          float rim=min(abs(p.y-top)-.00085*(1.-.4*x*x),abs(p.y-low)-.00050);c=mix(c,line,aa(rim,w)*step(abs(x),1.03)*.85);}
        else{float d=abs(p.y-top)-.00105*(1.-.72*x*x);c=mix(c,line,aa(d,w)*smoothstep(1.06,.98,abs(x))*.95);}
        // Dimples hold a smile.
        c=mix(c,c*vec3(.86,.62,.60),smoothstep(.35,.9,T)*aa(length(p-vec2(sign(p.x)*W*1.10,top+.0004))-.0010,w*1.4)*.7);return c;}`).replace('#include <color_fragment>', `#include <color_fragment>
      float lit_=0.;iris_=keep_=ink_=0.;{vec3 P=vRest-vec3(0.,1.546,.026),c=diffuseColor.rgb*(1.02+.03*fb(vRest*30.));if(vRest.z>-.5&&P.z>-.012){float u=atan(P.x,max(.001,P.z))*.0900,v=P.y;vec2 f=vec2(u,v);float side=u<0.?-1.:1.;
        c*=mix(vec3(1.),vec3(1.01,.950,.935),smoothstep(-.020,-.094,v)*.55);c*=mix(vec3(1.),vec3(1.02,.93,.90),smoothstep(.030,.075,v)*.6);
        float rosy=smoothstep(1.,.05,length((f-vec2(side*.0505,-.0500))/vec2(.0225,.0135)));c*=mix(vec3(1.),vec3(1.05,.58,.56),rosy*rosy*mark.x*.72);if(mark.x>.62){float k=0.;for(int i=0;i<3;i++){vec2 q=f-vec2(side*(.0440+.0062*float(i)),-.0500);k=max(k,aa(stroke(q,vec2(-.0015,-.0036),vec2(.0015,.0036),.0006,.0004),.0004));}c=mix(c,c*vec3(.94,.46,.46),k*smoothstep(.62,.90,mark.x)*.75);}
        // The nose is a warm touch, a small line on its shaded side and one bright point.
        float turn_x=clamp(sunHead.x*2.2,-1.,1.);c*=mix(vec3(1.),vec3(1.03,.80,.77),smoothstep(.0075,.0010,length((f-vec2(0.,-.0495))*vec2(.85,1.)))*.55);c=mix(c,diffuseColor.rgb*vec3(.74,.46,.43),aa(stroke(f,vec2(-turn_x*.0009,-.0492),vec2(-turn_x*.0009-sign(turn_x+.001)*.0021,-.0524),.00050,.00025),.0004)*.85);c=mix(c,min(vec3(1.),c*1.10+.05),smoothstep(.0019,.0006,length(f-vec2(turn_x*.0010,-.0468)))*.75);
        vec3 bare=c;vec4 e=oneEye(f-vec2(side*.0382,-.0200),side,c);c=e.rgb;lit_=e.w;c=oneMouth(f-vec2(0.,-.0700),c);keep_=smoothstep(.05,.22,distance(c,bare));
        // Tears run from the lower lid, and shock turns the brow blue.
        if(mark.y>.02){float x=abs(u)-.0382,y=v+.0450,run=smoothstep(.004,-.002,y)*smoothstep(-.092,-.070,v),wide_=.0068+.0014*sin(v*240.+time_*9.),d=abs(x)-wide_;float t=aa(d,.0006)*run*mark.y,rim=smoothstep(.0026,.0,abs(d))*t;c=mix(c,vec3(.60,.82,.98)+.12*sin(v*300.+time_*14.),t*.80);c=mix(c,vec3(.96),rim*.7);lit_=max(lit_,rim*.35);}
        if(mark.z>.01){float g=smoothstep(-.012,.055,v)*mark.z;c=mix(c,c*vec3(.38,.46,.72),g*.85);float n_=smoothstep(.35,.10,abs(fract(u*230.)-.5))*smoothstep(.014,.030,v)*smoothstep(.062,.040,v);c=mix(c,vec3(.10,.12,.26),n_*mark.z*.55);}}
        {float ln=mix(mix(.060,-.010,smoothstep(.060,-.012,P.z)),-.066,smoothstep(-.036,-.062,P.z));float turn_=atan(P.x,-P.z);ln+=(.0030*sin(turn_*41.)+.0022*sin(turn_*67.+1.))*smoothstep(.02,-.03,P.z);c=mix(c,rootTint*mix(vec3(.94,.68,1.05),vec3(.82,.76,.74),smoothstep(.06,.40,dot(rootTint,vec3(.2126,.7152,.0722)))),smoothstep(ln-.002,ln+.005,P.y)*step(-.5,vRest.z)*haired);}
        if(vRest.z<-.5)c*=mix(vec3(1.),vec3(.84,.66,.64),vRest.y);diffuseColor.rgb=c;}`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=vec3(1.)*lit_*.85;').replace('#include <opaque_fragment>', 'outgoingLight*=1.-.70*min(1.,ink_);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'visage' + (flat ? 'F' : ''); m.look = look; return m;
}
