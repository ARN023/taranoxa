// Drawn people: between a drawing and a model. Shade falls in a few clear steps with soft edges, in
// warm light and cool shadow, and every kind of thing answers light in its own way: skin glows where
// it turns dark, hair carries rings of light along its strands, wool is dull, leather and metal are
// not. Materials keep their own colours and cuts. Only the way light falls on them is replaced here.
// A look at the same people beforehand tells the lens and the materials which part is which. From it
// come the lines, the rim of light along an outline and the shadow of a fringe on a forehead.
import * as THREE from 'three';
import {LOWEST, SPAN, faceMap} from './facemap.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V4 = (...v) => new THREE.Vector4(...v);
const nothing = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); nothing.needsUpdate = true;
export const tones = {
  turn: {value: 0}, lit: {value: V()}, shade: {value: V()}, sky: {value: V(1, 1, 1)}, soil: {value: V(1, 1, 1)}, rim: {value: V()}, ids: {value: nothing}, idz: {value: nothing},
  view: {value: V4(.05, 200, 1, 1)}, tan: {value: new THREE.Vector2(1, 1)}, part: {value: V4(1, 1, 1, 1)}, more: {value: V4(1, 1, 1, 1)}, span: {value: .1}, around: {value: Array.from({length: 6}, () => V(1, 1, 1))}, touch: {value: 0},
};
export const LAYER = 1;
// While people are looked at beforehand, nothing may read the picture that is being made.
export function look(on, ids = null) { tones.turn.value = on ? 1 : 0; tones.ids.value = on || !ids ? nothing : ids.texture; tones.idz.value = on || !ids ? nothing : ids.depthTexture; }
// Faces that are nearly alike share one map. A map takes a tenth of a second, so numbers are rounded.
const maps = new Map(), step_ = v => Math.round(Math.max(-1, Math.min(1, v ?? 0)) * 2) / 2;
const mapOf = features => { const F = {jaw: step_(features?.jaw), chin: step_(features?.chin), cheek: step_(features?.cheek), nose: step_(features?.nose), old: features?.old > .4 ? 1 : 0}, name = JSON.stringify(F); if (!maps.has(name)) { if (maps.size > 23) { const [old, gone] = maps.entries().next().value; maps.delete(old); gone.dispose(); } maps.set(name, drawnMap(F)); } return maps.get(name); };
const drawnMap = F => (() => { const {data, size} = faceMap(F), half = Uint16Array.from(data, THREE.DataUtils.toHalfFloat), t = new THREE.DataTexture(half, size, size, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
// at: where shade begins. soft: how wide its edge is. shade: what shadow does to the colour. warm: the
// glow along the edge. gleam, gloss: size and sharpness of a highlight. fuzz: light caught by fibres.
// far: how far away something must be to throw a shadow on this, in metres.
const kinds = {
  face: {at: .04, soft: .10, shade: [.93, .72, .72], warm: [.074, .016, .012], far: .15, rim: .55}, skin: {at: .06, soft: .13, shade: [.92, .70, .705], warm: [.10, .018, .014], far: .006, rim: .7},
  hair: {at: .10, soft: .16, shade: [.66, .56, .68], warm: [.06, .015, .01], far: .016, rim: .62}, cloth: {at: .06, soft: .13, shade: [.74, .69, .83], warm: [.045, .016, .012], far: .004, fuzz: .10, rim: .6},
  wool: {at: .04, soft: .20, shade: [.76, .70, .82], warm: [.06, .022, .016], far: .004, fuzz: .22, rim: .5}, silk: {at: .06, soft: .11, shade: [.68, .64, .82], warm: [.03, .01, .012], far: .004, gleam: .30, gloss: 26, rim: 1},
  leather: {at: .08, soft: .09, shade: [.60, .56, .70], warm: [.02, .008, .006], far: .003, gleam: .34, gloss: 44, rim: 1.1}, plastic: {at: .06, soft: .08, shade: [.66, .64, .78], warm: [.015, .008, .008], far: .003, gleam: .55, gloss: 90, rim: 1},
  metal: {at: .02, soft: .10, shade: [.52, .50, .62], warm: [0, 0, 0], far: .003, gleam: .9, gloss: 120, rim: 1.2},
};
export const kindNames = Object.keys(kinds);
const n4 = v => Number(v).toFixed(4), v3 = a => `vec3(${a.map(n4)})`;
const head = `
uniform float turn_,inkId,reach_,touch_;uniform vec3 around_[6];uniform vec3 litTone,shadeTone,skyTone,soilTone,rimTone;uniform sampler2D inkIds,inkZ;uniform vec4 inkView,part_,more_,who_;uniform vec2 inkTan;
float inkz(vec2 p){float d=texture2D(inkZ,p).x;return inkView.x*inkView.y/(inkView.y-d*(inkView.y-inkView.x));}`;
// The light of the scene on one point, in steps. base_ is its colour; k_ comes out as how lit it is.
const body = (kind, K) => {
  const hair = kind === 'hair', face = kind === 'face', bare = face || kind === 'skin', shine = kind === 'plastic' || kind === 'metal';
  return `vec3 outgoingLight;{
    vec3 fine_=normal,n_=normalize(mix(nonPerturbedNormal,normal,${kind === 'cloth' || kind === 'wool' ? '.55*more_.z' : shine ? '0.' : '.4*more_.z'})),v_=normalize(vViewPosition),l_=directionalLights[0].direction,back_=directionalLights[NUM_DIR_LIGHTS-1].direction;
    float z_=vViewPosition.z,cast_=1.,away_=dot(n_,v_);vec2 q_=gl_FragCoord.xy*inkView.zw;vec3 base_=diffuseColor.rgb;float grey_=dot(base_,vec3(.2126,.7152,.0722));
    ${bare ? 'base_=max(vec3(0.),mix(vec3(grey_),base_,mix(1.,1.05,smoothstep(.40,.72,grey_))));' : ''}
    #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
    if(receiveShadow){cast_=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias-${n4(K.far)}*reach_,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);cast_=mix(1.,smoothstep(.12,.88,cast_),who_.x);}
    #endif
    float at_=${n4(K.at)},soft_=max(.010,${n4(K.soft)}*more_.y),sun_=dot(n_,l_);
    ${face ? `
    // The face: the edge of shade is read from its map, for the way the head is turned to the lamp.
    vec3 P=vRest-vec3(0.,1.546,.026),S_=normalize(sunHead);vec2 f_=vec2(atan(P.x,max(.001,P.z))*.0900,max(P.y,-.0960));float side_=S_.x<0.?-1.:1.,round_=atan(abs(S_.x),S_.z)/3.14159;
    vec4 M_=texture2D(faceMap,vec2(side_*f_.x/${n4(SPAN[0])}+.5,(f_.y-(${n4(LOWEST)}))/${n4(SPAN[1])}));float front_=smoothstep(-.012,.022,P.z)*smoothstep(.12,.42,length(S_.xz))*min(1.,part_.x);
    float own_=smoothstep(-.035*more_.y,.050*more_.y,M_.r-round_),plain_=smoothstep(at_-soft_,at_+soft_,sun_);float form_=mix(plain_,own_,front_);
    // A fringe throws its own shape on the forehead, a little way down and away from the lamp.
    float bang_=0.;{vec2 w_=normalize(vec2(l_.x,max(.55,l_.y)))*.0110*more_.w/(2.*z_*inkTan);for(int i=0;i<5;i++){float a=float(i)*2.4;vec2 p=q_+w_+vec2(cos(a),sin(a))*sqrt(float(i)/5.)*2.4*inkView.zw;vec4 b=texture2D(inkIds,p);bang_+=step(1.9,b.a)*step(b.a,3.9)*step(inkz(p),z_-.0015);}bang_*=.2*min(1.,more_.w*2.);}
    // The far side of the nose, and the space under the chin.
    float nose_=smoothstep(1.,.25,length((vec2(f_.x*side_,P.y)-vec2(-.0044,-.0500))/vec2(.0042,.0050)))*smoothstep(.10,.45,abs(S_.x))*smoothstep(-.2,.3,S_.z)*.55,under_=smoothstep(-.0890,-.1030,P.y)*.45;` : `
    float form_=smoothstep(at_-soft_,at_+soft_,sun_);`}
    float k_=form_*cast_${face ? '*(1.-bang_)*(1.-nose_*part_.x*front_)' : ''};${face ? 'k_=min(k_,1.-under_);float eye_=clamp(iris_+ink_,0.,1.);k_=mix(k_,max(k_,.62),max(eye_,.5*keep_));' : ''}
    float band_=smoothstep(at_-soft_*2.4,at_,sun_)*(1.-smoothstep(at_,at_+soft_*2.2,sun_));${face ? 'band_=mix(band_,smoothstep(-.10,0.,M_.r-round_)*(1.-smoothstep(.0,.10,M_.r-round_)),front_);' : ''}band_*=cast_;
    vec3 w_=inverseTransformDirection(n_,viewMatrix),air_=mix(soilTone,skyTone,smoothstep(-.85,.85,w_.y)),six_=w_*w_;air_*=mix(vec3(1.),(w_.x>0.?around_[0]:around_[1])*six_.x+(w_.y>0.?around_[2]:around_[3])*six_.y+(w_.z>0.?around_[4]:around_[5])*six_.z,touch_);
    ${hair ? `
    // Hair: darker at the root and between the strands, a little lighter and warmer towards the tip.
    float t_=clamp(fract(vCuv.y*.01)*100./36.,0.,1.),e_=vCuv.x,id_=floor(vCuv.y*.01),near_=smoothstep(3.4,.6,fwidth(e_)*24.),strand_=n3(vec3(e_*7.+id_*3.7,t_*1.1,id_)),thin_=n3(vec3(e_*19.+id_*5.1,t_*1.8,id_+9.));
    float lines_=mix(.5,strand_*.62+thin_*.38,near_)-.5;base_=base_*mix(1.62,1.05,smoothstep(.05,.60,grey_))+vec3(.012,.009,.011);grey_=dot(base_,vec3(.2126,.7152,.0722));
    base_*=mix(.70,1.06,smoothstep(0.,.62,t_))*(1.+.34*lines_*part_.z)*mix(1.,.72,smoothstep(.62,1.,abs(e_))*smoothstep(.06,.4,t_));base_=mix(base_,base_*vec3(1.16,1.02,.90)+vec3(.010,.004,0.),smoothstep(.45,1.,t_)*.55*part_.z);
    k_*=mix(1.,smoothstep(-.42,.10,lines_+.55-.62*smoothstep(.60,1.,abs(e_))),.55*part_.z);` : ''}
    vec3 cool_=max(vec3(0.),mix(vec3(grey_),base_,${bare ? '1.10' : hair ? '1.14' : '1.12'})*${v3(K.shade)});cool_=mix(base_,cool_,clamp(${face ? 'part_.x' : bare ? 'part_.w' : hair ? 'part_.z' : '1.'},0.,1.4));
    vec3 dark_=cool_*shadeTone*air_*mix(.84,1.,smoothstep(-.95,-.20,sun_)),day_=base_*litTone*(.94+.09*smoothstep(at_,1.,sun_));
    outgoingLight=mix(dark_,day_,k_)+base_*${v3(K.warm)}*4.*band_*litTone*${bare ? 'part_.w' : '1.'};
    #if NUM_POINT_LIGHTS>0
    {vec3 lamp_=vec3(0.);for(int i=0;i<NUM_POINT_LIGHTS;i++){vec3 d=pointLights[i].position+vViewPosition;float r=length(d);lamp_+=pointLights[i].color*getDistanceAttenuation(r,pointLights[i].distance,pointLights[i].decay)*smoothstep(-.20,.40,dot(n_,d/r));}outgoingLight+=base_*min(lamp_*.10,vec3(.26));}
    #endif
    ${bare ? `
    // Light that has been under the skin comes out warm, most where the surface turns away.
    outgoingLight+=base_*vec3(.12,.030,.022)*pow(1.-clamp(away_,0.,1.),2.2)*(.35+.65*k_)*part_.w*litTone;` : ''}
    ${hair ? `
    // Two rings of light run round the head, across the strands. Each strand carries its piece a little
    // higher or lower, so the edge is ragged the way a brush would leave it.
    {vec3 T_=normalize(vWay),h_=normalize(l_*.55+v_+vec3(0.,.42,0.));float jag_=(strand_-.5)*.17+(thin_-.5)*.075,a_=dot(T_,h_),one_=a_+.235+jag_*near_,two_=a_+.045+jag_*near_*1.3,mask_=(1.-smoothstep(.70,1.,abs(e_)))*smoothstep(.02,.12,t_)*(1.-smoothstep(.80,1.,t_));
    float ring_=smoothstep(.072,.030,abs(one_))*(.55+.45*smoothstep(.030,.0,abs(one_))),low_=smoothstep(.10,.02,abs(two_));vec3 glow_=mix(base_*1.7+vec3(.075,.066,.078),litTone,.16*smoothstep(0.,.5,grey_)+.05);
    outgoingLight+=(glow_*ring_*(.26+.74*k_)*.78+base_*vec3(1.05,.80,.72)*low_*.34*(.3+.7*k_))*mask_*part_.z*smoothstep(-.25,.30,dot(n_,normalize(l_+v_*.6)));}` : ''}
    ${K.fuzz ? `{float f=pow(1.-clamp(dot(fine_,v_),0.,1.),2.4);outgoingLight+=mix(base_,vec3(1.),.35)*f*${n4(K.fuzz)}*(.35+.65*k_)*litTone*more_.z;}` : ''}
    ${K.gleam ? `{vec3 h=normalize(l_+v_);float g=pow(max(0.,dot(normalize(mix(n_,fine_,${kind === 'leather' ? '.22' : '.6'})),h)),${n4(K.gloss)}),s=smoothstep(.22,.55,g)*.7+g*.3;outgoingLight+=${kind === 'metal' ? 'mix(base_*2.2,vec3(1.),.35)' : 'mix(base_,vec3(1.),.72)'}*s*${n4(K.gleam)}*(.12+.88*k_)*litTone;}` : ''}
    ${kind === 'metal' ? `
    // A painted ball of sky and ground, seen in the metal.
    {vec3 r=inverseTransformDirection(reflect(-v_,n_),viewMatrix);float y=r.y;vec3 m=mix(soilTone*.42,skyTone*1.35,smoothstep(-.10,.16,y));m*=mix(1.,.45,smoothstep(.10,.0,abs(y-.02)));m+=vec3(.4)*smoothstep(.55,.72,y);outgoingLight=mix(outgoingLight,base_*m*litTone*(.55+.55*k_),.62);}` : ''}
    ${kind === 'plastic' || kind === 'leather' || kind === 'silk' ? `{vec3 r=inverseTransformDirection(reflect(-v_,n_),viewMatrix);float f=pow(1.-clamp(away_,0.,1.),3.);outgoingLight+=skyTone*f*${kind === 'plastic' ? '.30' : '.16'}*smoothstep(-.1,.6,r.y)*litTone;}` : ''}
    // The rim: where a step along the surface's own direction leaves the figure, the light behind shows.
    {float len_=length(n_.xy);vec2 way_=n_.xy/max(1e-4,len_),step_=max(vec2(.0034)*more_.x/(2.*z_*inkTan),1.2*inkView.zw);float gap_=inkz(q_+way_*step_)-z_,rim_=smoothstep(.030,.110,gap_)*smoothstep(.40,.80,len_);
    float toward_=smoothstep(-.30,.45,dot(n_,back_));outgoingLight+=(base_*.80+vec3(.075))*rimTone*rim_*(.06+.94*toward_)*${n4(K.rim)}*min(1.5,more_.x)*(1.-.25*k_)${face ? '*(1.-keep_)' : ''};}
    ${face ? 'outgoingLight*=1.-.62*min(1.,ink_);outgoingLight+=totalEmissiveRadiance*part_.y;' : 'outgoingLight+=totalEmissiveRadiance;'}
  }
  `;
};
// Gives a material this light. who_ belongs to one person: x takes shadows, y is darkened in creases.
export function ink(m, id, kind = 'cloth', who = {value: V4(1, 1, 0, 0)}) {
  if (m.userData.inked) return m; m.userData.inked = true; const old = m.onBeforeCompile, key = m.customProgramCacheKey(), own = {value: id}, hair = kind === 'hair', K = kinds[kind] ?? kinds.cloth;
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r); Object.assign(s.uniforms, {turn_: tones.turn, litTone: tones.lit, shadeTone: tones.shade, skyTone: tones.sky, soilTone: tones.soil, rimTone: tones.rim, inkIds: tones.ids, inkZ: tones.idz, inkView: tones.view, inkTan: tones.tan, part_: tones.part, more_: tones.more, reach_: tones.span, around_: tones.around, touch_: tones.touch, who_: who, inkId: own}); if (kind === 'face') s.uniforms.faceMap = {value: mapOf(m.userData.features)};
    let f = s.fragmentShader; const from = f.indexOf('#include <lights_physical_fragment>'), to = f.lastIndexOf('#include <opaque_fragment>'); f = f.slice(0, from) + body(kind, K) + f.slice(to);
    s.fragmentShader = f.replace('#include <common>', '#include <common>' + head + (kind === 'face' ? 'uniform sampler2D faceMap;' : '')).replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
      if(turn_>.5){gl_FragColor=vec4((inkId${hair ? '+floor(vCuv.y*.01)/256.' : ''})*(who_.y>.5?1.:-1.),nonPerturbedNormal.xy*.5+.5,${hair ? '2.12+.88*smoothstep(.16,.62,fract(vCuv.y*.01)*2.78)' : kind === 'face' ? '4.80' : '1.'});return;}`);
  };
  m.customProgramCacheKey = () => key + 'I' + kind; return m;
}
// What a material is made of, for one that nobody named.
export const kindOf = m => m.userData.cloth ?? (m.metalness > .5 ? 'metal' : m.roughness < .42 || m.clearcoat > .3 ? 'plastic' : 'cloth');
// Signs float in front of people. They keep their own sharp look, and no line runs across them.
export function badge(group) { group.traverse(o => { if (!(o.isMesh || o.isSprite) || o.layers.isEnabled(LAYER)) return; o.layers.enable(LAYER); const m = o.material, old = m.onBeforeCompile, key = m.customProgramCacheKey(), {blending, depthWrite} = m; m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.uniforms.turn_ = tones.turn; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float turn_;').replace(/}\s*$/, 'if(turn_>.5){if(gl_FragColor.a<.5)discard;gl_FragColor=vec4(900.,.5,.5,.05);}}'); }; m.customProgramCacheKey = () => key + 'B'; o.onBeforeRender = () => { const on = tones.turn.value > .5; m.blending = on ? THREE.NoBlending : blending; m.depthWrite = on || depthWrite; }; }); return group; }
// The tones for this light. The sunny one takes the colour of the sun but stays close to white, so a
// face keeps its colour at any hour; shade takes the colour of the sky above and of the ground below.
export function mix(key, fill, rim, F) {
  const grey = c => .2126 * c.r + .7152 * c.g + .0722 * c.b, white = new THREE.Color(1, 1, 1), hue = (c, k) => { const q = c.clone().multiplyScalar(1 / Math.max(1e-4, grey(c))); return white.clone().lerp(q, k); }, high = .50 + .50 * Math.min(1.12, key.intensity * grey(key.color) / 3.0), sun = hue(key.color, .46), sky = hue(fill.color, .46), soil = hue(fill.groundColor, .50), low = high * (.80 + .05 * Math.min(1.4, fill.intensity));
  tones.lit.value.set(sun.r, sun.g, sun.b).multiplyScalar(high); tones.shade.value.setScalar(low); tones.sky.value.set(sky.r, sky.g, sky.b).multiplyScalar(1.03); tones.soil.value.set(soil.r, soil.g, soil.b).multiplyScalar(.90);
  const back = hue(rim.color, .8).multiplyScalar(Math.min(1.15, .35 + rim.intensity / 6.5)); tones.rim.value.set(back.r, back.g, back.b);
  tones.part.value.set(F.face, F.eyes, F.hair, F.skin); tones.more.value.set(F.rim, F.ramp, F.fold, Math.min(1, F.face)); tones.span.value = 1 / (key.shadow.camera.far - key.shadow.camera.near);
}
