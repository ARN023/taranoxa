// Raises a flat drawing. Its outline becomes a height field, soft and full in the
// middle, with small ridges where colours meet. One key light, a rim, a gloss and a
// cast shadow then treat any figure or object like a sculpted model on a set.
import {gauss,image,linear,pass,screen,sized,studio} from './render.js';

const lift=pass('',`vec4 c=texture(uImage,vUv);float l=dot(c.rgb,vec3(.3,.55,.15));o=vec4(c.a,l,0.,1.);`);
const shade=pass('uniform sampler2D uNear,uMid,uFar;uniform vec3 K[3];uniform vec4 A,B;uniform vec2 uSize;',`
  vec4 c=texture(uImage,vUv);vec2 px=1./uSize;float side=A.x,unit=A.y,deep=A.z;
  #define FIELD(v) (texture(uNear,v).r*.42+texture(uMid,v).r*.62+texture(uFar,v).r*.95+(texture(uNear,v).g-texture(uMid,v).g)*.30)
  vec2 e=px*max(1.5,unit*1.1);float hx=FIELD(vUv+vec2(e.x,0.))-FIELD(vUv-vec2(e.x,0.)),hy=FIELD(vUv+vec2(0.,e.y))-FIELD(vUv-vec2(0.,e.y));
  vec3 n=normalize(vec3(-vec2(hx,hy)*deep*1.9/max(1.5,unit*1.1)*unit,.62));
  vec3 L=normalize(vec3(side*.62,.66,.60)),H=normalize(L+vec3(0,0,1));
  float shadow=texture(uMid,vUv+vec2(-side*.55,.95)*unit*deep*.55*px).r*.55+texture(uFar,vUv+vec2(-side*.55,.95)*unit*deep*.9*px).r*.45;
  vec4 lit=vec4(0);
  if(c.a>.003){
    vec3 flat_=pow(clamp(c.rgb/c.a,1e-4,1.),vec3(2.2));float d=dot(n,L),wrap=clamp((d+.42)/1.42,0.,1.),edge=texture(uMid,vUv).r;
    float hollow=mix(.62,1.,smoothstep(.45,1.,edge));
    vec3 v=flat_*(mix(K[2]*1.35,K[0],smoothstep(.18,.86,wrap))*mix(.50,1.30,wrap)*hollow);
    // Light skims the far edge, warm shadows keep their colour.
    float grazing=pow(clamp(1.-n.z,1e-4,1.),1.6);v+=K[1]*grazing*clamp(dot(n.xy,normalize(vec2(-side*.9,.45))),0.,1.)*.85;
    v+=K[0]*(pow(clamp(dot(n,H),1e-4,1.),34.)*.34+pow(clamp(dot(n,H),1e-4,1.),9.)*.07)*A.w*(1.-.5*dot(flat_,vec3(.33)));
    lit=vec4(pow(clamp(v,1e-5,1.),vec3(1./2.2))*c.a,c.a);
  }
  float under=shadow*B.x*(1.-c.a);o=vec4(lit.rgb,lit.a+under);`);
let sheet;
export function drawRelief(canvas,spec,draw){
  const {width:W,height:H}=canvas,S=studio(),{gl}=S,k=Math.max(W/1280,H/720),t=S.relief??={image:null,near:S.target(),mid:S.target(),far:S.target(),swap:S.target(),seed:S.target()};
  sheet??=document.createElement('canvas');
  if(sheet.width!==W)sheet.width=W;
  if(sheet.height!==H)sheet.height=H;
  const g=sheet.getContext('2d');g.reset();draw(sheet);
  if(S.canvas.width!==W)S.canvas.width=W;
  if(S.canvas.height!==H)S.canvas.height=H;
  t.image??=S.texture(gl.TEXTURE_2D,gl.CLAMP_TO_EDGE,gl.LINEAR);
  gl.disable(gl.BLEND);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t.image);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,sheet);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  const a=S.build('lift',screen,()=>lift),b=S.build('gauss',screen,()=>gauss),unit=spec.depth/18*k;
  let from=null;
  // Three widths of blur: crisp folds, the body of a limb, the mass of a figure.
  for(const [name,scale,reach] of [['near',.5,2.6],['mid',.25,9],['far',.125,26]]){
    const w=W*scale,h=H*scale,target=t[name];
    if(!from){sized(S,t.seed,w,h);gl.useProgram(a.program);image(S,a,'uImage',0,t.image);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);from=t.seed}
    gl.useProgram(b.program);const step=reach*unit*scale/3.4;
    sized(S,t.swap,w,h);image(S,b,'uImage',0,from.texture);gl.uniform2f(b.at('uStep'),step/w,0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    sized(S,target,w,h);image(S,b,'uImage',0,t.swap.texture);gl.uniform2f(b.at('uStep'),0,step/h);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);from=target;
  }
  const f=S.build('shade',screen,()=>shade);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.useProgram(f.program);
  image(S,f,'uImage',0,t.image);image(S,f,'uNear',1,t.near.texture);image(S,f,'uMid',2,t.mid.texture);image(S,f,'uFar',4,t.far.texture);
  gl.uniform3fv(f.at('K[0]'),[...linear(spec.key),...linear(spec.rim),...linear(spec.shadow)]);
  gl.uniform4f(f.at('A'),spec.side,unit,spec.depth/18*3.4,spec.gloss??.4);gl.uniform4f(f.at('B'),spec.cast??.45,0,0,0);gl.uniform2f(f.at('uSize'),W,H);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  canvas.getContext('2d').drawImage(S.canvas,0,0);
}
