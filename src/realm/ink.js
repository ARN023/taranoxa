// Drawn people: flat colour in two tones, and a line wherever one thing ends and another begins.
// Materials keep their own colours and cuts. Only how light falls on them is replaced here, and a
// second look at the same people tells the lens which part is which, so it can draw the lines.
import * as THREE from 'three';
const V = () => new THREE.Vector3();
export const tones = {turn: {value: 0}, lit: {value: V()}, shade: {value: V()}, rim: {value: V()}};
export const LAYER = 1;
// kind says where the shade starts: a face stays bright, hair turns early and carries a band of light.
export function ink(m, id, kind = 'plain') {
  if (m.userData.inked) return m; m.userData.inked = true; const old = m.onBeforeCompile, key = m.customProgramCacheKey(), own = {value: id}, hair = kind === 'hair', face = kind === 'face', bare = face || kind === 'skin';
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r); Object.assign(s.uniforms, {turn_: tones.turn, litTone: tones.lit, shadeTone: tones.shade, rimTone: tones.rim, inkId: own});
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float turn_,inkId;uniform vec3 litTone,shadeTone,rimTone;').replace('#include <opaque_fragment>', `{vec3 n_=nonPerturbedNormal,v_=normalize(vViewPosition),l_=directionalLights[0].direction;float sun_=dot(n_,l_),cast_=1.;
      #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
      if(receiveShadow)cast_=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
      #endif
      float grey_=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));float k_=smoothstep(${face ? '-.30,-.22' : hair ? '.30,.35' : '.10,.15'},sun_)*smoothstep(.40,.60,cast_);vec3 base_=${hair ? 'diffuseColor.rgb*mix(1.70,.92,smoothstep(.05,.60,grey_))+vec3(.016,.011,.012)' : bare ? 'max(vec3(0.),mix(vec3(grey_),diffuseColor.rgb,mix(.92,1.28,smoothstep(.40,.72,grey_))))' : 'diffuseColor.rgb'};
      outgoingLight=base_*mix(shadeTone,litTone,k_)+totalEmissiveRadiance;
      ${hair ? 'float a_=dot(normalize(vWay),normalize(l_+v_))+.34,e_=1.-vCuv.x*vCuv.x,b_=abs(fract(vCuv.x*1.5+floor(vCuv.y*.01)*.37)-.5);outgoingLight+=(base_*.75+vec3(.050,.038,.040))*litTone*smoothstep(.010,.0,abs(a_-.05*b_)-.040*e_*smoothstep(.06,.14,b_))*k_;' : ''}
      float edge_=1.-abs(dot(n_,v_)),back_=dot(n_,directionalLights[NUM_DIR_LIGHTS-1].direction);outgoingLight+=(base_*.7+.06)*rimTone*smoothstep(.66,.72,edge_)*smoothstep(.30,.38,back_);}
      #include <opaque_fragment>`).replace('#include <dithering_fragment>', `#include <dithering_fragment>
      if(turn_>.5)gl_FragColor=vec4(inkId${hair ? '+floor(vCuv.y*.01)/128.' : ''},nonPerturbedNormal.xy*.5+.5,${hair ? '.25+.75*smoothstep(.10,.50,fract(vCuv.y*.01)*2.6)' : '1.'});`);
  };
  m.customProgramCacheKey = () => key + 'I' + kind; return m;
}
// Signs float in front of people. They keep their own sharp look, and no line runs across them.
export function badge(group) { group.traverse(o => { if (!(o.isMesh || o.isSprite) || o.layers.isEnabled(LAYER)) return; o.layers.enable(LAYER); const m = o.material, old = m.onBeforeCompile, key = m.customProgramCacheKey(), {blending, depthWrite} = m; m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.uniforms.turn_ = tones.turn; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float turn_;').replace(/}\s*$/, 'if(turn_>.5){if(gl_FragColor.a<.5)discard;gl_FragColor=vec4(90.,.5,.5,.05);}}'); }; m.customProgramCacheKey = () => key + 'B'; o.onBeforeRender = () => { const on = tones.turn.value > .5; m.blending = on ? THREE.NoBlending : blending; m.depthWrite = on || depthWrite; }; }); return group; }
// The two tones for this light: the sunny one takes the colour of the sun, the other the colour of the sky.
export function mix(key, fill, rim) {
  const sun = key.color.clone().multiplyScalar(key.intensity / Math.PI), sky = fill.color.clone().multiplyScalar(fill.intensity / Math.PI), grey = c => .2126 * c.r + .7152 * c.g + .0722 * c.b, all = sun.clone().multiplyScalar(.74).add(sky.clone().multiplyScalar(.70)), hue = sky.clone().multiplyScalar(1 / Math.max(1e-4, grey(sky)));
  tones.lit.value.set(all.r, all.g, all.b); tones.shade.value.set(all.r * .72, all.g * .59, all.b * .64).lerp(new THREE.Vector3(hue.r, hue.g, hue.b).multiplyScalar(grey(all) * .60), .30);
  const back = rim.color.clone().multiplyScalar(Math.min(1.1, rim.intensity / 4) * .55); tones.rim.value.set(back.r, back.g, back.b);
}
