import * as THREE from 'three';
// Materials with the same drawing share one program. The colour itself is not part of it.
export const sameAs = (kind, ...parts) => { const text = JSON.stringify(parts); let a = 7, b = 11; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return kind + (a >>> 0).toString(36) + (b >>> 0).toString(36); };
export const noise = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.5+n3(p*2.03+7.)*.27+n3(p*4.1+3.)*.15+n3(p*8.3+1.)*.08;}
vec3 bend(vec3 pos,vec3 n,float h,float k){vec3 sx=dFdx(pos),sy=dFdy(pos),r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1),hx=dFdx(h)*k,hy=dFdy(h)*k;vec3 g=sign(d)*(hx*r1+hy*r2);float m=abs(d)*1.1,l=length(g);if(!(l<1e9)||m<1e-14)return n;if(l>m)g*=m/l;vec3 q=abs(d)*n-g;float e=dot(q,q);return e>1e-24?q*inversesqrt(e):n;}`;
// Light bleeds a little past the edge of shade, red furthest. That is most of what makes skin look alive.
export const soften = (shader, wrap) => { shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `vec3 irradiance = dotNL * directLight.color;vec3 w_=vec3(${wrap});vec3 soft_=pow(clamp((vec3(dot(geometryNormal,directLight.direction))+w_)/(1.+w_),0.,1.),vec3(1.25))*directLight.color;`).replace(/directDiffuse \+= irradiance \*/g, 'directDiffuse += soft_ *')); };
const rest = (shader, own = true) => { shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;' + (own ? 'attribute vec3 rest;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=' + (own ? 'rest' : 'position') + ';'); shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;\n' + noise); };
// glam: rested skin and drawn lids. scalp: the colour of hair where it is parted.
export function skin({tone = '#a3806a', female = false, age = .3, glam = 0, lips = null, scalp = null} = {}) {
  const m = new THREE.MeshPhysicalMaterial({color: tone, roughness: .52, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color('#ffb89a'), specularIntensity: .6, side: THREE.DoubleSide});
  m.flush = {value: 0}; m.customProgramCacheKey = () => 'skin'; m.onBeforeCompile = s => { rest(s); s.uniforms.who = {value: new THREE.Vector3(female ? 0 : 1, age, female ? 1 : 0)}; s.uniforms.care = {value: new THREE.Vector4(glam, lips ? 1 : 0, scalp ? 1 : 0, 0)}; s.uniforms.flush = m.flush; s.uniforms.lipTint = {value: new THREE.Color(lips ?? '#000000')}; s.uniforms.rootTint = {value: new THREE.Color(scalp ?? '#000000')}; s.fragmentShader = s.fragmentShader.replace('varying vec3 vRest;', 'varying vec3 vRest;uniform vec3 who,lipTint,rootTint;uniform vec4 care;uniform float flush;'); soften(s, '.26,.13,.09');
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
      vec3 p=vRest;float ax=abs(p.x),front=smoothstep(.06,.115,p.z),big=fb(p*46.),mid=fb(p*150.),fine=n3(p*900.);
      vec3 c=diffuseColor.rgb*(.90+.18*big)*(.96+.08*mid);
      float nose=exp(-pow(length((p-vec3(0.,1.506,.156))*vec3(1.,.9,.8))/.019,2.)),cheek=exp(-pow(length((vec3(ax,p.y,p.z)-vec3(.040,1.503,.128))*vec3(1.,1.1,1.))/.024,2.)),ear=smoothstep(.068,.082,ax)*smoothstep(1.47,1.50,p.y);
      c*=mix(vec3(1.),vec3(1.16,.80,.74),(1.-.45*care.x)*clamp(nose*.75+cheek*.55*(.6+.8*mid)+ear*.7,0.,1.));
      float sock=exp(-pow(length((vec3(ax,p.y,0.)-vec3(.030,1.538,0.))*vec3(.8,1.25,0.))/.017,2.))*front;c*=mix(vec3(1.),vec3(.70,.58,.60),sock*.62*(1.-.85*care.x));
      // Mouth.
      float u=clamp(p.x/.0245,-1.,1.),arch=1.-u*u,mid_=1.4722+.0016*u*u,up=mid_+.0112*pow(arch,.75)*(1.-.22*exp(-pow(p.x/.0045,2.))),lo=mid_-.0118*pow(arch,.62),lip=smoothstep(.0014,-.0010,max(p.y-up,lo-p.y))*step(ax,.0245)*front;
      vec3 lc=mix(vec3(.300,.098,.076),vec3(.315,.092,.080),who.z);lc=mix(lc,lipTint,care.y);lc*=(.75+.5*n3(vec3(p.x*1500.,p.y*160.,0.)))*(p.y>mid_?.82:1.05);c=mix(c,lc,lip*(.82-.30*who.x*care.x));
      // A day without shaving.
      float jaw=smoothstep(1.505,1.482,p.y+ax*.12)*smoothstep(1.375,1.415,p.y)*smoothstep(.0,.055,p.z)*(1.-lip),lipTop=smoothstep(.030,.016,ax)*smoothstep(1.4995,1.4925,p.y)*step(1.478,p.y)*front;
      float beard=clamp(max(jaw,lipTop),0.,1.)*(.55+.6*big),dots=smoothstep(.60,.80,n3(p*2100.));c=mix(c,c*vec3(.50,.50,.56),beard*(.34+.26*dots)*who.x*(1.-.80*care.x));
      float spot=smoothstep(.80,.86,n3(p*240.+5.));c*=1.-.08*spot*front;
      // A soft line along the lids, and warmth on the cheeks.
      {vec2 e_=vec2(ax-.0293,(p.y-1.5435-.0012*smoothstep(.0,.018,ax-.0293))*1.75);float lid=length(e_)-.0165;c=mix(c,c*vec3(.30,.24,.24),smoothstep(.0030,.0,abs(lid))*step(1.5415,p.y)*front*care.x*(.25+.60*who.z));float blush=exp(-pow(length((vec3(ax,p.y,p.z)-vec3(.047,1.507,.118))*vec3(1.,1.2,1.))/.019,2.));c*=mix(vec3(1.),vec3(1.14,.80,.78),blush*care.x*who.z*.55);
       float hot=exp(-pow(length((vec3(ax,p.y,p.z)-vec3(.046,1.503,.120))*vec3(.85,1.25,1.))/.026,2.))+.6*exp(-pow(length((p-vec3(0.,1.506,.150))*vec3(.6,1.2,1.))/.020,2.));c=mix(c,c*vec3(1.22,.58,.56),clamp(hot,0.,1.)*flush*.85);}
      {float d_=max(0.,.075-p.z),ln=1.602-.30*d_-.9*max(0.,ax-.045)*(p.z>.03?.4:1.);float hair=max(smoothstep(ln-.016,ln+.014,p.y),p.z<.035?smoothstep(1.458,1.488,p.y)*(ax>.062&&p.y<1.553&&p.z>-.02?0.:1.):0.);hair=max(hair,smoothstep(.052,.062,ax)*smoothstep(.024,.036,p.z)*smoothstep(.076,.060,p.z)*smoothstep(1.500,1.526,p.y)*.8);c=mix(c,rootTint*(.55+.5*big),hair*care.z*.97);}
      diffuseColor.rgb=gl_FrontFacing?c:vec3(.012,.004,.004);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness;{float t=exp(-pow(vRest.x/.022,2.))*smoothstep(1.49,1.60,vRest.y);roughnessFactor=clamp(.56-.13*t-.16*lip-.10*nose+.10*(fine-.5),.24,.9);}')
      .replace('#include <normal_fragment_maps>', `
      {float brow=smoothstep(1.578,1.592,p.y)*smoothstep(1.632,1.612,p.y)*front,line=0.;for(int i=0;i<3;i++){float y0=1.587+.0125*float(i)+.0022*sin(p.x*60.+float(i)*2.)+.003*(n3(vec3(p.x*70.,float(i)*9.,0.))-.5);line-=exp(-pow((p.y-y0)/.0011,2.))*(.55+.5*n3(vec3(p.x*90.,float(i),3.)));}
       vec2 e=vec2(ax-.049,p.y-1.543);float ang=atan(e.y,e.x),crow=smoothstep(.004,.010,length(e))*smoothstep(.026,.014,length(e))*step(0.,e.x)*(-pow(max(0.,sin(ang*9.+n3(p*300.)*1.6)),6.));
       float fold_n;{vec2 a=vec2(ax,p.y),q0=vec2(.0175,1.505),q1=vec2(.0325,1.474),d=q1-q0;float u=clamp(dot(a-q0,d)/dot(d,d),0.,1.);vec2 on=q0+d*u+vec2(.0022*sin(u*3.14),0.);fold_n=exp(-pow(length(a-on)/.0014,2.))*smoothstep(0.,.2,u)*smoothstep(1.,.75,u)*front;}
       float pore=-smoothstep(.62,.86,n3(p*1250.))*.00006-.00003*n3(p*2600.),lips=-.00016*n3(vec3(p.x*1700.,p.y*120.,2.))*lip;
       float grain=mix(1.,.22,who.z)*(1.-.6*care.x),h=pore*grain*(1.-lip)+lips+line*brow*.00052*smoothstep(.15,.9,who.y)+(crow*.00034-.00050*fold_n)*smoothstep(.2,.9,who.y)+.00016*grain*fb(p*330.);
       normal=bend(-vViewPosition,normal,h,1.35);}`); };
  return m;
}
export function eye(gaze) {
  const m = new THREE.MeshPhysicalMaterial({color: '#ffffff', roughness: .16, clearcoat: 1, clearcoatRoughness: .03});
  m.onBeforeCompile = s => { s.uniforms.gaze = gaze; rest(s, false); s.fragmentShader = s.fragmentShader.replace('varying vec3 vRest;', 'varying vec3 vRest;uniform vec3 gaze;').replace('#include <color_fragment>', `
    vec3 d=normalize(vRest),g=normalize(gaze);float a=acos(clamp(dot(d,g),-1.,1.)),R=.365;vec3 ux=normalize(cross(vec3(0,1,0),g)),uy=cross(g,ux);float t=atan(dot(d,uy),dot(d,ux));
    vec3 white=vec3(.54,.49,.45)*(.9+.2*n3(d*9.))*mix(vec3(1.),vec3(.86,.52,.46),smoothstep(.62,1.05,a)*.8);float vein=pow(max(0.,1.-abs(n3(d*24.)-.5)*9.),3.)*smoothstep(.5,.9,a);white*=1.-vec3(.05,.40,.40)*vein;
    float r=a/R,fib=.55*n3(vec3(t*13.,r*2.,1.))+.45*n3(vec3(t*31.,r*4.,2.));vec3 iris=mix(vec3(.115,.046,.016),vec3(.32,.150,.052),smoothstep(.25,.8,fib)*(1.-.35*r));iris=mix(iris,vec3(.020,.010,.008),smoothstep(.80,1.02,r));iris=mix(iris,vec3(.40,.20,.075),exp(-pow((r-.47)/.10,2.))*.42*fib);
    vec3 c=mix(iris,white,smoothstep(.985,1.075,r));c=mix(vec3(.004),c,smoothstep(.355,.405,r));
    // The upper lid keeps the light off the top of the eye.
    c*=mix(.28,1.,smoothstep(.62,.05,d.y));c*=mix(.62,1.,smoothstep(1.25,.72,a));diffuseColor.rgb=c;`); };
  m.customProgramCacheKey = () => 'eye'; return m;
}
export function lash({heavy = false} = {}) { const m = new THREE.MeshStandardMaterial({color: '#0d0807', roughness: .7, side: THREE.DoubleSide, transparent: true, depthWrite: false}); m.onBeforeCompile = s => { rest(s); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `vec2 e=vec2(abs(vRest.x)-.0293,(vRest.y-1.543)*1.6);float ang=atan(e.y,e.x),up=step(0.,e.y),f=abs(fract(ang*(up>.5?17.:11.)+vRest.z*60.)-.5)*2.;diffuseColor.a=smoothstep(.30,.75,f)*(up>.5?${heavy ? '1.' : '.85'}:${heavy ? '.34' : '.22'});`); }; m.customProgramCacheKey = () => 'lash' + heavy; return m; }
export function handSkin({nails, folds, tone = '#a47a5e'}) {
  const m = skin({tone}), old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old(s, r); s.uniforms.nailAt = {value: nails.map(n => n.at)}; s.uniforms.nailDir = {value: nails.map(n => n.dir)}; s.uniforms.nailUp = {value: nails.map(n => n.up)}; s.uniforms.foldAt = {value: folds.map(n => n.at)}; s.uniforms.foldDir = {value: folds.map(n => n.dir)}; s.uniforms.foldUp = {value: folds.map(n => n.up)};
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vRest;', 'varying vec3 vRest;uniform vec3 nailAt[' + nails.length + '],nailDir[' + nails.length + '],nailUp[' + nails.length + '],foldAt[' + folds.length + '],foldDir[' + folds.length + '],foldUp[' + folds.length + '];float nail_=0.,fold_=0.;').replace('      diffuseColor.rgb=gl_FrontFacing', '      c=diffuseColor.rgb*(.86+.30*big);for(int i=0;i<' + nails.length + ';i++){vec3 q=p-nailAt[i];float l=dot(q,nailDir[i]),h=dot(q,nailUp[i]),w=dot(q,cross(nailDir[i],nailUp[i]));float d=length(vec2(w/.0056,(l+.0005)/.0070));float k=smoothstep(1.06,.94,d)*step(.0012,h);nail_=max(nail_,k);c*=1.-.38*smoothstep(.16,.0,abs(d-1.05))*step(.001,h);c=mix(c,vec3(.52,.32,.25)*(.9+.2*smoothstep(-.4,.9,l/.007)),k*.85);c=mix(c,c*vec3(1.12,.86,.82),smoothstep(.024,.0,length(q))*.6);}for(int i=0;i<' + folds.length + ';i++){vec3 q=p-foldAt[i];float l=dot(q,foldDir[i]),h=dot(q,foldUp[i]),r=length(q-foldDir[i]*l);float near=smoothstep(.016,.010,r)*smoothstep(.0085,.004,abs(l));float ln=pow(abs(cos(l*1500.+n3(p*500.)*2.2)),7.)*near;fold_+=ln*(h>0.?1.:.7);c*=1.-.16*near*step(0.,h)*.6;c=mix(c,c*vec3(1.10,.84,.80),near*.45);c*=1.-.16*ln;}\n      diffuseColor.rgb=gl_FrontFacing').replace('normal=bend(-vViewPosition,normal,h,1.35);', 'h=pore*.6-fold_*.00016+nail_*.0004;normal=bend(-vViewPosition,normal,h,1.);').replace('.24,.9);}', '.24,.9)-.20*nail_;}'); }; m.customProgramCacheKey = () => 'hand'; return m;
}
