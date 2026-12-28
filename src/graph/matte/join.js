// Joins two pictures on the GPU. Each is smeared along the path the lens travels during
// one exposure, in linear light, so fast movement reads as motion and not as copies.
import {image, screen, studio} from './render.js';

const join = `#version 300 es
precision highp float;uniform sampler2D uA,uB;uniform vec2 uSize,uShift,uCentre;uniform vec4 M,K,uLens[2];uniform float uBeam;in vec2 vUv;out vec4 o;
// M: mix, radial, spin, softness. K: hole radius, hole kind, dimming, picture height.
float noise(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
// Past its edge a picture goes on as its own reflection, so a moving frame is never empty.
vec3 take(sampler2D t,vec4 l,vec2 uv){
  vec2 p=(uv-.5)*uSize/l.x;float c=cos(l.w),s=sin(l.w);uv=.5+(mat2(c,s,-s,c)*p+vec2(l.y,-l.z))/uSize;
  return pow(textureLod(t,clamp(1.-abs(mod(uv,2.)-1.),vec2(.0008),vec2(.9992)),0.).rgb,vec3(2.2));
}
vec3 moving(sampler2D t,vec4 l,vec2 uv,float j){
  vec2 px=(uv-.5)*uSize;float travel=length(uShift)+abs(M.y)*length(px)+abs(M.z)*length(px);
  if(travel<1.2&&M.w<.4)return take(t,l,uv);
  int n=M.w>.4?40:int(clamp(travel*.9,8.,44.));vec3 s=vec3(0);float w=0.;
  for(int i=0;i<44;i++){if(i>=n)break;float k=(float(i)+j)/float(n)-.5,a=M.z*k,c=cos(a),z=sin(a);
    vec2 q=mat2(c,-z,z,c)*px*exp(-M.y*k)+uShift*k;
    if(M.w>.4){float r=sqrt((float(i)+j)/float(n))*M.w,b=float(i)*2.39996;q+=vec2(cos(b),sin(b))*r;}
    // A little more weight in the middle of the exposure keeps edges soft at both ends.
    float g=1.-.55*abs(k)*2.;vec3 v=take(t,l,q/uSize+.5);s+=v*g;w+=g;}
  return s/w;
}
void main(){
  vec2 uv=vUv;float j=noise(),e=M.x,hole=0.;vec2 px=(uv-uCentre)*uSize/K.w;
  if(K.y!=0.){
    // The edge of the opening is a lens: it bends what lies along it.
    float R=K.x,r=length(px),edge=.06+.20*max(R,0.);hole=smoothstep(R+edge,R-edge,r);
    float rim=exp(-pow((r-R)/(edge*.9),2.))*smoothstep(-.02,.06,R);uv-=normalize(px+1e-5)*rim*.030*vec2(uSize.y/uSize.x,1.);
    hole=K.y>0.?hole:1.-hole;
  }
  vec3 a=vec3(0),b=vec3(0);float m=K.y!=0.?hole*mix(e,1.,smoothstep(0.,1.,e)):e,beam=0.;
  if(uBeam>=0.){
    vec2 q=(vUv-.5)*uSize/K.w;float half_=.44*uSize.x/K.w+.25,d=dot(q,vec2(.876,-.482)),at=mix(-half_-.5,half_+.5,uBeam);
    m=1.-smoothstep(at-.34,at+.34,d);beam=exp(-pow((d-at)/.13,2.))*.30+exp(-pow((d-at)/.40,2.))*.22;
  }
  if(m<.999)a=moving(uA,uLens[0],uv,j)*K.z;
  if(m>.001)b=moving(uB,uLens[1],uv,j);
  // Bright parts change first, the way film dissolves.
  float light=dot(max(a,b),vec3(.27,.6,.13)),lead=K.y==0.&&uBeam<0.?clamp(m+(light/(light+.35)-.35)*.42*m*(1.-m)*2.,0.,1.):m;
  vec3 v=mix(a,b,lead);
  float busy=clamp((length(uShift)/uSize.y+abs(M.y))*1.6,0.,1.);v*=1.-.16*busy*dot(vUv-.5,vUv-.5)*2.;
  v+=beam*vec3(1.,.70,.36)*(.55+.9*v);
  o=vec4(pow(max(v,0.),vec3(1./2.2))+(j-.5)/255.,1.);
}`;

let upload;
// Loads two finished pictures, runs one shader over them and puts the result on the canvas.
export function fill(canvas, after, set, key, source) {
  const {width: W, height: H} = canvas, S = studio(), {gl} = S;
  if (S.canvas.width !== W) S.canvas.width = W;
  if (S.canvas.height !== H) S.canvas.height = H;
  upload ??= [0, 1].map(() => S.texture(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, gl.LINEAR));
  gl.disable(gl.BLEND); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  [canvas, after].forEach((picture, i) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, upload[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture); });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const p = S.build(key, screen, () => source);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(p.program);
  image(S, p, 'uA', 0, upload[0]); image(S, p, 'uB', 1, upload[1]); gl.uniform2f(p.at('uSize'), W, H);
  set(p);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  const g = canvas.getContext('2d'); g.reset(); g.drawImage(S.canvas, 0, 0);
}
export function drawTogether(canvas, after, {mix = 0, radial = 0, spin = 0, soft = 0, shift = [0, 0], hole = 0, opens = 0, dim = 1, beam = -1, lenses = [], centre = [.5, .42]}) {
  const {width: W, height: H} = canvas, scale = Math.max(W / 1280, H / 720), lens = l => l ? [l.zoom, l.x * scale, l.y * scale, l.roll] : [1, 0, 0, 0];
  fill(canvas, after, p => {
    const {gl} = studio();
    gl.uniform2f(p.at('uShift'), shift[0], -shift[1]); gl.uniform2f(p.at('uCentre'), centre[0], 1 - centre[1]);
    gl.uniform4f(p.at('M'), mix, radial, spin, soft); gl.uniform4f(p.at('K'), hole * 1.33 - .08, opens, dim, H);
    gl.uniform4fv(p.at('uLens[0]'), [...lens(lenses[0]), ...lens(lenses[1])]); gl.uniform1f(p.at('uBeam'), beam);
  }, 'join', join);
}
