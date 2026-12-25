import {head,tail} from './library.js';
import {paintings} from './paintings.js';
import {plates,shared} from './spec.js';
import {landMap} from './land.js';

// Plates are painted in linear light into a floating-point target, blurred by their
// distance from the focal plane, then exposed, bloomed and graded together.
let stage;
export const studio=()=>stage??=open();
const vertex=`#version 300 es
uniform vec4 uQuad;uniform vec2 uTurn,uSize;uniform float uFull;out vec2 vP;
void main(){
  vec2 k=vec2((gl_VertexID&1),(gl_VertexID>>1)&1);
  mat2 r=mat2(uTurn.x,uTurn.y,-uTurn.y,uTurn.x);
  if(uFull>.5){vP=transpose(r)*(k*uSize-uQuad.xy)/uQuad.z;gl_Position=vec4(k*2.-1.,0.,1.);}
  else{vP=(k*2.-1.)*uQuad.w;gl_Position=vec4((uQuad.xy+r*vP*uQuad.z)/uSize*2.-1.,0.,1.);}
}`;
export const screen=`#version 300 es
out vec2 vUv;void main(){vec2 k=vec2((gl_VertexID&1),(gl_VertexID>>1)&1);vUv=k;gl_Position=vec4(k*2.-1.,0.,1.);}`;
export const pass=(uniforms,body)=>`#version 300 es
precision highp float;uniform sampler2D uImage;${uniforms}in vec2 vUv;out vec4 o;
void main(){${body}}`;
export const gauss=pass('uniform vec2 uStep;',`vec4 s=vec4(0);float w=0.;for(int i=-8;i<=8;i++){float g=exp(-float(i*i)/22.);s+=texture(uImage,vUv+uStep*float(i))*g;w+=g;}o=s/w;`);
const copy=pass('',`o=texture(uImage,vUv);`);
const down=pass('uniform vec2 uStep;uniform float uKnee;',`vec4 s=(texture(uImage,vUv+uStep*vec2(-1,-1))+texture(uImage,vUv+uStep*vec2(1,-1))+texture(uImage,vUv+uStep*vec2(-1,1))+texture(uImage,vUv+uStep*vec2(1,1)))*.25;
  if(uKnee>0.){float l=max(s.r,max(s.g,s.b));s.rgb=min(s.rgb,vec3(24.))*smoothstep(uKnee*.35,uKnee*1.6,l);}o=s;`);
const up=pass('uniform vec2 uStep;uniform float uGain;',`vec3 s=texture(uImage,vUv).rgb*4.;for(int i=0;i<4;i++){float a=1.5708*float(i);s+=texture(uImage,vUv+uStep*vec2(cos(a),sin(a))).rgb*2.;a+=.7854;s+=texture(uImage,vUv+uStep*1.4142*vec2(cos(a),sin(a))).rgb;}o=vec4(s/16.*uGain,0.);`);
const finish=pass('uniform sampler2D uBloom;uniform float G[8];uniform vec2 uSize;uniform float uOpaque;',`
  vec4 c=texture(uImage,vUv);vec3 v=c.rgb+texture(uBloom,vUv).rgb*G[1];
  v*=G[0]*vec3(1.+.12*G[6],1.,1.-.12*G[6]);
  vec2 q=(gl_FragCoord.xy-.5*uSize)/max(uSize.x,uSize.y)*2.;v*=1.-G[4]*smoothstep(.25,1.25,length(q));
  // A filmic curve: long shoulder, gentle toe, and highlights that lose colour.
  v=mix(v,vec3(dot(v,vec3(.27,.67,.06))),smoothstep(1.2,9.,max(v.r,max(v.g,v.b)))*.55);
  v=(v*(2.51*v+.03))/(v*(2.43*v+.59)+.14);
  float l=dot(v,vec3(.2126,.7152,.0722));v=mix(vec3(l),v,G[3]);
  v=pow(clamp(v,0.,1.),vec3(1./2.2));v=clamp((v-.42)*G[2]+.42,0.,1.);
  vec2 n=fract(gl_FragCoord.xy*vec2(.1031,.1030)+G[7]*.137);float d=dot(n,n.yx+33.33);float grain=fract((n.x+n.y+2.*d)*(n.x+d))-.5;
  v+=grain*(.011+.055*G[5]*(1.-l*.7));
  float a=mix(clamp(max(c.a,l*1.6),0.,1.),1.,uOpaque);o=vec4(clamp(v,0.,1.)*a,a);`);

export const linear=hex=>[1,3,5].map(i=>(parseInt(hex.slice(i,i+2),16)/255)**2.2);
function compile(gl,vs,fs,label){
  const program=gl.createProgram();
  for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error('Plate '+label+': '+gl.getShaderInfoLog(shader));
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Plate '+label+': '+gl.getProgramInfoLog(program));
  const at=new Map();
  return {program,at:key=>{if(!at.has(key))at.set(key,gl.getUniformLocation(program,key));return at.get(key)}};
}
function open(){
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false});
  if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw Error('Matte plates need WebGL 2 with float targets');
  gl.getExtension('OES_texture_float_linear');
  gl.bindVertexArray(gl.createVertexArray());
  const texture=(target,wrap,filter)=>{const t=gl.createTexture();gl.bindTexture(target,t);for(const k of ['WRAP_S','WRAP_T','WRAP_R'])gl.texParameteri(target,gl['TEXTURE_'+k],wrap);gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t};
  // One small volume of random numbers feeds every painting. It never changes.
  const noise=texture(gl.TEXTURE_3D,gl.REPEAT,gl.LINEAR),values=new Uint8Array(32**3*4);let s=0x9e3779b9;
  for(let i=0;i<values.length;i++){s^=s<<13;s^=s>>>17;s^=s<<5;values[i]=s>>>11&255}
  gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,32,32,32,0,gl.RGBA,gl.UNSIGNED_BYTE,values);
  const target=()=>({texture:texture(gl.TEXTURE_2D,gl.CLAMP_TO_EDGE,gl.LINEAR),frame:gl.createFramebuffer(),w:0,h:0});
  const programs=new Map(),build=(key,vs,fs)=>{if(!programs.has(key))programs.set(key,compile(gl,vs,fs(),key));return programs.get(key)};
  return {canvas,gl,noise,land:null,texture,target,build,targets:{main:target(),back:target(),soft:target(),swap:target(),bloom:Array.from({length:6},target)}};
}
export function sized({gl},t,w,h){
  w=Math.max(1,Math.round(w));h=Math.max(1,Math.round(h));
  gl.bindTexture(gl.TEXTURE_2D,t.texture);
  if(t.w!==w||t.h!==h){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);t.w=w;t.h=h;
    gl.bindFramebuffer(gl.FRAMEBUFFER,t.frame);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.texture,0)}
  gl.bindFramebuffer(gl.FRAMEBUFFER,t.frame);gl.viewport(0,0,w,h);
  return t;
}
export const image=({gl},p,key,unit,texture)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(p.at(key),unit)};

export function drawMatte(canvas,layer){
  const S=studio(),{gl,targets}=S,{width:W,height:H}=canvas,{view,grade,time}=layer,k=Math.max(W/1280,H/720);
  if(S.canvas.width!==W)S.canvas.width=W;
  if(S.canvas.height!==H)S.canvas.height=H;
  gl.disable(gl.BLEND);
  sized(S,targets.main,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  let opaque=0;
  for(const node of layer.nodes){
    if(node.opacity<=.001)continue;
    const spec=plates[node.type],full=!!spec.full,near=8/(8+Math.max(-7,node.z)),zoom=1+(view.zoom-1)*near;
    // Position and size are as seen with a neutral camera. Depth decides how much of
    // each camera move reaches a plate.
    let x=(node.x-640)*zoom-view.x*near*view.zoom,y=(node.y-360)*zoom-view.y*near*view.zoom;
    const c=Math.cos(view.roll),s=Math.sin(view.roll),turn=node.rz+view.roll;[x,y]=[x*c-y*s,x*s+y*c];
    const unit=node.size*zoom*k,blur=(node.blur+view.aperture*Math.abs(node.z-view.focus)*near*(node.type==='cosmos'?.22:1))*k,centre=[W/2+x*k,H/2-y*k];
    const extent=full?0:unit*(spec.reach??1)*1.42+blur*2;
    if(!full&&!spec.leaves&&(centre[0]+extent<0||centre[0]-extent>W||centre[1]+extent<0||centre[1]-extent>H))continue;
    if(full)opaque=Math.max(opaque,node.type==='dust'?0:node.opacity);
    const kind=spec.kinds?spec.kinds.indexOf(node.kind??spec.kinds[0]):-1;
    const p=S.build(node.type+(kind<0?'':kind),spec.leaves?paintings[node.type].vertex:vertex,()=>head+(kind<0?'':'#define KIND '+kind+'\n')+(spec.leaves?paintings[node.type].fragment:paintings[node.type])+(spec.leaves?'':tail));
    const soft=blur>1.2&&!spec.leaves,scale=soft?Math.min(1,Math.max(.125,3.2/blur)):1;
    if(spec.looks){
      // Glass bends what is already painted behind it.
      sized(S,targets.back,W,H);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,targets.main.frame);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,targets.back.frame);
      gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    }
    if(soft){sized(S,targets.soft,W*scale,H*scale);gl.clear(gl.COLOR_BUFFER_BIT)}else sized(S,targets.main,W,H);
    gl.useProgram(p.program);
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_3D,S.noise);gl.uniform1i(p.at('uNoise'),3);
    if(spec.looks)image(S,p,'uBack',1,targets.back.texture);else image(S,p,'uBack',1,null);
    if(node.type==='planet'&&!S.land){S.land=S.texture(gl.TEXTURE_2D,gl.REPEAT,gl.LINEAR_MIPMAP_LINEAR);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,landMap());gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)}
    image(S,p,'uLand',2,S.land);
    const own=Object.keys(spec.fields).filter(key=>!shared.includes(key)).map(key=>node[key]);
    gl.uniform1fv(p.at('P[0]'),Float32Array.from({length:16},(_,i)=>own[i]??0));
    gl.uniform3fv(p.at('C[0]'),['color','accent','warm','glow'].flatMap(key=>linear(node[key]??spec.colors[key]??'#ffffff')));
    gl.uniform4f(p.at('uQuad'),centre[0]*scale,centre[1]*scale,unit*scale,spec.reach??1);
    gl.uniform4f(p.at('uFrame'),centre[0]*scale,centre[1]*scale,unit*scale,blur*scale/(unit*scale));
    gl.uniform2f(p.at('uTurn'),Math.cos(-turn),Math.sin(-turn));gl.uniform2f(p.at('uSize'),W*scale,H*scale);
    gl.uniform1f(p.at('uFull'),full?1:0);gl.uniform1f(p.at('T'),time);gl.uniform1f(p.at('SEED'),node.seed);gl.uniform1f(p.at('OPACITY'),node.opacity);
    if(!soft){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}
    if(spec.leaves)gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,Math.round(node.count)*paintings[node.type].each);else gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.disable(gl.BLEND);
    if(!soft)continue;
    const g=S.build('gauss',screen,()=>gauss),reach=blur*scale/5.2,{soft:a,swap:b}=targets;gl.useProgram(g.program);
    for(const [from,to,dx,dy] of [[a,b,reach/a.w,0],[b,a,0,reach/a.h]]){sized(S,to,a.w,a.h);image(S,g,'uImage',0,from.texture);gl.uniform2f(g.at('uStep'),dx,dy);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
    const over=S.build('copy',screen,()=>copy);sized(S,targets.main,W,H);gl.useProgram(over.program);image(S,over,'uImage',0,a.texture);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disable(gl.BLEND);
  }
  const {bloom,main}=targets,d=S.build('down',screen,()=>down),u=S.build('up',screen,()=>up);let from=main;
  gl.useProgram(d.program);
  bloom.forEach((t,i)=>{sized(S,t,W/2**(i+1),H/2**(i+1));image(S,d,'uImage',0,from.texture);gl.uniform2f(d.at('uStep'),.5/from.w,.5/from.h);gl.uniform1f(d.at('uKnee'),i?0:.9);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);from=t});
  gl.useProgram(u.program);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  for(let i=bloom.length-1;i>0;i--){sized(S,bloom[i-1],bloom[i-1].w,bloom[i-1].h);image(S,u,'uImage',0,bloom[i].texture);gl.uniform2f(u.at('uStep'),1/bloom[i].w,1/bloom[i].h);gl.uniform1f(u.at('uGain'),.82);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  gl.disable(gl.BLEND);
  const f=S.build('finish',screen,()=>finish);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.useProgram(f.program);
  image(S,f,'uImage',0,main.texture);image(S,f,'uBloom',1,bloom[0].texture);
  gl.uniform1fv(f.at('G[0]'),Float32Array.of(grade.exposure,grade.bloom*.34,grade.contrast,grade.saturation,grade.vignette,grade.grain,grade.warmth,Math.round(time*30)%997));
  gl.uniform2f(f.at('uSize'),W,H);gl.uniform1f(f.at('uOpaque'),opaque);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  canvas.getContext('2d').drawImage(S.canvas,0,0);
}
