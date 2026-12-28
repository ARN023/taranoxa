// Shared GLSL. Noise is read from one small volume, four independent values at a time.
export const head = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D uNoise;
uniform sampler2D uBack, uLand;
uniform float P[16];
uniform vec3 C[4];
uniform vec4 uFrame;   // centre in pixels, pixels per local unit, blur in local units
uniform vec2 uSize;
uniform float T, SEED, OPACITY;
in vec2 vP;
out vec4 outColor;
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec4 N4(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return textureLod(uNoise,(i+f+.5)/32.,0.);}
float N(vec3 p){return N4(p).r;}
const mat3 turn=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float V(vec3 p){return sat(.5+(N(p)+N(turn*p*1.13+17.31)-1.)*.74);}
float fbm(vec3 p,int n){float s=0.,a=.5,w=0.;for(int i=0;i<n;i++){s+=a*(i<2?V(p):N(p));w+=a;p=turn*p*2.03+3.1;a*=.5;}return s/w;}
vec3 fbm3(vec3 p,int n){vec3 s=vec3(0);float a=.5,w=0.;for(int i=0;i<n;i++){s+=a*N4(p).rgb;w+=a;p=turn*p*2.03+3.1;a*=.5;}return s/w;}
float ridge(vec3 p,int n){float s=0.,a=.5,w=0.,k=1.;for(int i=0;i<n;i++){float v=1.-abs(2.*(i<2?V(p):N(p))-1.);v*=v;s+=a*v*k;k=sat(v*1.6);w+=a;p=turn*p*2.07+1.7;a*=.5;}return s/w;}
vec3 hash3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float hash1(vec2 p){return hash3(p).x;}
float dither(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
#define NORMAL(field,q,e) normal_=vec3(0);for(int i=min(0,int(gl_FragCoord.x));i<4;i++){vec3 k_=vec3((((i+3)>>1)&1),((i>>1)&1),(i&1))*2.-1.;normal_+=k_*(field((q)+k_*(e)));}normal_=normalize(normal_);
vec3 normal_;
// Colour of a glowing body from red through white to blue.
vec3 heat(float t){return t<.5?mix(vec3(1.,.42,.16),vec3(1.,.93,.84),t*2.):mix(vec3(1.,.93,.84),vec3(.56,.72,1.),t*2.-1.);}
float line(float d,float w,float px){return smoothstep(w+px,w-px*.4,abs(d));}
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
// Soft round knots scattered at random, some larger than others.
float knots(vec2 p,float many){
  vec2 i=floor(p);float s=0.;
  for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 c=i+vec2(a,b);vec3 h=hash3(c+SEED*7.7);if(h.z>many)continue;
    vec2 d=p-c-.1-.8*h.xy;float w=.10+.26*pow(hash1(c+31.),3.);s+=exp(-dot(d,d)/(w*w))*(.4+.6*hash1(c+5.));}
  return s;
}
// One layer of stars. cells sets how many, few keeps only the brightest.
vec3 starfield(vec2 p,float cells,float few,float width,float twinkle){
  vec2 g=p*cells,i=floor(g);vec3 h=hash3(i+SEED*17.3),k=hash3(i.yx+SEED*5.1+91.);
  if(h.z<few)return vec3(0);
  vec2 d=fract(g)-.2-.6*h.xy;
  float b=pow((h.z-few)/(1.-few),9.)*3.2+.05,r=length(d)/cells/width,keep=smoothstep(.2,.1,length(d));
  float w=1.-twinkle*.35*(1.+sin(T*(1.3+3.*k.x)+k.y*40.));
  return heat(pow(k.z,.8))*b*w*(exp(-r*r*1.7)+.035*b/(1.+r*r*.8)*keep);
}
`;
export const tail = `
void main(){vec4 c=plate(vP);if(any(isnan(c))||any(isinf(c)))c=vec4(0);outColor=max(vec4(0),c)*OPACITY;}`;
