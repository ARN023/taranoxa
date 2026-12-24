// Only fixed shader snippets ship in the player. No scene text enters GLSL.
import * as T from 'three';
const declarations=`
uniform float fieldTime;
uniform vec2 fieldWind;
uniform vec3 fieldActor;
uniform vec3 footA,footB;
`;
const gust=`
float breeze(vec2 p){
  return .44+.26*sin(dot(p,vec2(1.13,.87))-fieldTime*2.42)
    +.21*sin(dot(p,vec2(.48,-.64))-fieldTime*3.31)+.09*sin(p.x*4.11-fieldTime*5.);
}
`;
function patch(material,key,uniforms,edit){
  material.customProgramCacheKey=()=> 'habitat-3-'+key;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    edit(shader);
  };
  return material;
}
export function drift(mat,grass,uniforms,depth=false){
  return patch(mat,(grass?'blade':'leaf')+depth,uniforms,shader=>{
    const bend=grass?`
      vec3 heel=distance(wp,footA)<distance(wp,footB)?footA:footB;
      vec2 away=wp.xz-heel.xz;
      float press=(1.-smoothstep(.08,.61,length(away)))*(1.-smoothstep(.35,1.,abs(heel.y-wp.y)));
      float height=uv.y*uv.y;
      wp.xz+=height*(fieldWind*(.105*breeze(wp.xz))+.245*press*away/max(.01,length(away)));
      wp.y-=.24*press*height;
    `:`
      float leafFlutter=sin(3.5*fieldTime+wp.z*3.+wp.x*2.);
      wp.xz+=fieldWind*(.106*breeze(instanceMatrix[3].xz*.58)*smoothstep(.2,5.,wp.y)+.026*uv.y*leafFlutter);
      wp.y+=length(fieldWind)*.018*uv.y*leafFlutter;
    `;
    shader.vertexShader=declarations+gust+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;
      ${bend}
      mat3 basis=mat3(instanceMatrix);
      vec3 transformed=transpose(basis)*(wp-instanceMatrix[3].xyz)/
        vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    `);
    if(!depth){
      shader.vertexShader='varying vec2 botanical; varying vec3 positionField;\n'+shader.vertexShader
        .replace('mat3 basis=', 'botanical=uv;positionField=wp;mat3 basis=');
      shader.fragmentShader='varying vec2 botanical; varying vec3 positionField;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float center=abs(botanical.x-.5);
      float vein=1.-smoothstep(.0,.067,center);
      float ribs=.5+.5*cos((botanical.y-center*.45)*51.);
      float dappling=.81+.19*sin(positionField.x*3.41+sin(positionField.y*4.))*sin(positionField.z*2.3+positionField.y);
      float wax=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      vec3 leafGlow=diffuseColor.rgb*vec3(.94,1.09,.48)*(.16+.24*botanical.y+.25*wax);
      outgoingLight=outgoingLight*dappling*(.93+.09*ribs+.22*vein)+leafGlow*dappling;
      #include <opaque_fragment>
    `);
    }
  });
}
export function grain(mat,noise,wet){
  return patch(mat,'loam'+wet,{soilNoise:{value:noise},moisture:{value:wet}},shader=>{
    shader.vertexShader='varying vec3 localP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalP=position;');
    shader.fragmentShader='varying vec3 localP; uniform sampler2D soilNoise; uniform float moisture;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec3 w=pow(abs(normalize(vNormal)),vec3(4.));
        w/=max(.001,w.x+w.y+w.z);
        vec3 grit=texture2D(soilNoise,localP.yz*.51).rgb*w.x+
          texture2D(soilNoise,localP.xz*.51).rgb*w.y+texture2D(soilNoise,localP.xy*.51).rgb*w.z;
        float patchValue=texture2D(soilNoise,localP.xz*.076+grit.r*.04).r;
        diffuseColor.rgb*=.61+.56*grit.r+.26*patchValue;
        roughnessFactor=clamp(.71+.3*grit.g-moisture*patchValue,.28,1.);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+mat3(viewMatrix)*vec3(grit.gb-.5,0.).xzy*.34);
      `);
  });
}
export function flow(mat,uniforms){
  return patch(mat,'river',uniforms,shader=>{
    shader.vertexShader=declarations+'varying vec3 riverP;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      transformed.y+=.018*sin(position.x*3.+position.z*9.-fieldTime*2.1)+.011*cos(position.z*6.+position.x*7.-fieldTime*3.);
      riverP=transformed;
    `);
    shader.fragmentShader=declarations+`
      varying vec3 riverP;
      uniform sampler2D reflected;
      uniform mat4 reflectVP;
      uniform float reflectionGain;
      uniform vec3 skyReflect;
      vec2 ripple(vec3 foot){
        vec2 v=riverP.xz-foot.xz;
        float dist=length(v);
        float strength=(1.-smoothstep(.09,.32,abs(foot.y-riverP.y)))*exp(-1.64*dist);
        return strength*sin(27.*dist-8.*fieldTime+sin(v.x*7.+fieldTime))*v/max(.05,dist);
      }
      float riverNoise(vec2 p){
        vec2 cell=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        vec4 gridKey=dot(cell,vec2(1.,113.))+vec4(0.,1.,113.,114.);
        vec4 n=fract(sin(gridKey)*4375.57);
        return mix(mix(n.x,n.y,u.x),mix(n.z,n.w,u.x),u.y);
      }
    `+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec2 p=riverP.xz;
        float t=fieldTime;
        vec2 delta=p-fieldActor.xz;
        float d=length(delta);
        float reach=1.-smoothstep(.18,.55,abs(fieldActor.y-riverP.y));
        vec2 wake=ripple(footA)+ripple(footB);
        float ring=length(wake);
        vec2 flowUV=p*vec2(2.7,6.3)-vec2(t*1.04,0.);
        float surfaceN=riverNoise(flowUV+riverNoise(flowUV*.48));
        float facets=riverNoise(flowUV*4.+surfaceN*1.82+t*.4);
        float fine=riverNoise(flowUV*9.+facets+t*.7);
        vec2 waves=vec2(sin(p.x*8.-t*3.1+p.y*13.),cos(p.y*25.+sin(p.x*6.-t*2.7)+p.x*4.));
        waves+=.47*vec2(sin(63.*p.y+t*3.),cos(p.x*29.-p.y*44.-t*4.));
        normal=normalize(normal+mat3(viewMatrix)*vec3(.022*waves+wake*.177+.125*vec2(surfaceN-.5,facets-.5)+.037*(fine-.5),0.).xzy);
      `).replace('#include <opaque_fragment>',`
        float fres=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
        vec4 projected=reflectVP*vec4(riverP,1.);
        vec2 uvMirror=.5+.5*projected.xy/max(.01,projected.w);
        vec2 distortion=vec2(surfaceN-.5,facets-.5)*vec2(.033,.066)+waves*.004+wake*.084;
        vec3 reflection=mix(skyReflect,texture2D(reflected,clamp(uvMirror+distortion,.002,.998)).rgb,reflectionGain);
        float glitter=smoothstep(.72,.92,facets*.75+fine*.25);
        float shallows=smoothstep(.18,.41,diffuseColor.g);
        vec3 bottom=outgoingLight*(.81+.43*surfaceN)+vec3(.016,.043,.037)*facets;
        outgoingLight=mix(bottom,reflection,(.24+.61*fres)*(1.-.34*shallows));
        outgoingLight+=vec3(.8,.95,1.)*(.135*glitter+.32*smoothstep(.31,.93,ring)+.095*shallows*facets);
        #include <opaque_fragment>
      `);
  });
}
