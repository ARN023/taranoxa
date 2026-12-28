// Joins that leave both pictures where they are. A surface opens over the first shot and
// the second is already behind it, so the eye has nothing to chase.
import {image, screen, studio} from './render.js';
import {fill} from './join.js';

export const reveals = ['halo', 'ripple', 'ink', 'dust', 'paper', 'mist', 'star', 'strips', 'blocks', 'burn'];
const shader = `#version 300 es
precision highp float;precision highp sampler3D;uniform sampler2D uA,uB;uniform sampler3D uNoise;uniform vec2 uSize,uCentre;uniform float uU,uSeed;uniform int uKind;in vec2 vUv;out vec4 o;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 A(vec2 p){return lin(textureLod(uA,clamp(p,vec2(.0008),vec2(.9992)),0.).rgb);}
vec3 B(vec2 p){return lin(textureLod(uB,clamp(p,vec2(.0008),vec2(.9992)),0.).rgb);}
float n1(vec2 p,float z){return textureLod(uNoise,vec3(p,z+uSeed)/32.,0.).r;}
float cloud(vec2 p,float z){return (n1(p,z)*.5+n1(p*2.1+7.3,z*1.3)*.26+n1(p*4.3+3.1,z*1.7)*.15+n1(p*8.9+1.7,z)*.09);}
// The same clouds with more contrast. Nothing is cut off, or a whole patch would open at once.
float wide(vec2 p,float z){return .5+(cloud(p,z)-.5)*1.7;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ease(float x){x=clamp(x,0.,1.);return x*x*(3.-2.*x);}
// Starts and ends softly but spends most of its time at an even pace.
float pace(float x){return mix(x,ease(x),.45);}
float astroid(vec2 q){q=abs(q)+1e-4;return pow(pow(q.x,.62)+pow(q.y,.62),1./.62);}
void main(){
  float u=clamp(uU,0.,1.),live=sin(3.14159*u);vec2 s=uSize/uSize.y,uv=vUv,p=uv*s,c=uCentre*s,q=p-c;
  vec2 far=max(c,s-c);float reach=length(far),m=0.;vec3 v;
  if(uKind==0){
    // A soft opening around the subject, with a breath of light on its rim.
    float r=length(q)/reach+(cloud(p*5.,2.)-.5)*.12,t=mix(-.22,1.22,pace(u));
    m=smoothstep(t+.13,t-.13,r);float rim=exp(-pow((r-t)/.085,2.))*live;
    v=mix(A(uv),B(uv),m);v+=v*rim*1.1+vec3(1.,.76,.44)*rim*.030;
  }else if(uKind==1){
    // A drop falls on the picture. Behind the ring the water shows the next shot.
    float r=length(q)/reach,t=mix(-.12,1.22,u*(.45+.55*u)),d=r-t,wave=sin(d*44.)*exp(-pow(d/.15,2.));
    vec2 bend=normalize(q+1e-4)*wave*.013*live*smoothstep(.02,.34,r)/s;m=smoothstep(.07,-.07,d);
    v=mix(A(uv+bend),B(uv+bend),m)*(1.+wave*.30*live)+vec3(.55,.80,.90)*pow(max(wave,0.),3.)*.075*live;
  }else if(uKind==2){
    // Ink soaks in from the subject and dries clear.
    float r=length(q)/reach*.68+wide(p*4.2+(cloud(p*3.,9.)-.5)*3.,4.)*.38-.03,t=mix(-.14,1.10,mix(u,pace(u),.5)),d=r-t;
    m=smoothstep(.030,-.045,d);float wet=smoothstep(.12,.0,d)*smoothstep(-.16,-.02,d);
    v=mix(A(uv),B(uv),m)*(1.-.72*wet*min(1.,live*2.));
  }else if(uKind==3){
    // The first picture leaves as dust, from the bottom up.
    float r=uv.y*.74+wide(p*8.,5.)*.26,t=mix(-.16,1.16,pace(u)),d=r-t;m=smoothstep(.035,-.035,d);
    v=mix(A(uv),B(uv),m);
    for(int i=0;i<3;i++){float k=70.+float(i)*46.;vec2 g=p*k+vec2(sin(p.y*9.+u*3.+float(i)*2.)*1.6,-u*(9.+float(i)*6.)),id=floor(g);
      float h=hash(id+float(i)*17.),band=exp(-pow((d+.06)/.13,2.));vec2 f=fract(g)-.5-(vec2(hash(id+3.),hash(id+5.))-.5)*.5;
      v+=vec3(1.,.80,.46)*smoothstep(.90,.99,h)*exp(-dot(f,f)*46.)*band*live*1.5;}
  }else if(uKind==4){
    // A sheet is torn away. The fibres stay white for a moment.
    float a=dot(p,normalize(vec2(1.,-.34))),lo=min(0.,-.34*.947),hi=s.x*.947,rough=(cloud(vec2(p.y*7.,1.),3.)-.5)*.16+(n1(vec2(p.y*70.,4.),1.)-.5)*.016;
    float t=mix(lo-.14,hi+.14,pace(u)),d=a+rough-t,fray=.007+.016*n1(vec2(p.y*46.,8.),6.);
    m=smoothstep(.0015,-.0015,d);float paper=smoothstep(-.0015,.0015,d)*smoothstep(fray+.002,fray-.002,d);
    v=mix(A(uv),B(uv)*(1.-.55*exp(min(d,0.)*26.)*step(d,0.)*min(1.,live*3.)),m);
    v=mix(v,vec3(.86,.83,.77)*(.82+.3*n1(p*90.,2.)),paper);
  }else if(uKind==5){
    // Mist drifts through and takes one place with it.
    vec3 tone=vec3(0);for(int i=0;i<6;i++){vec2 k=vec2(.2+.3*float(i%3),.25+.5*float(i/3));tone+=mix(A(k),B(k),u);}tone=tone/6.;
    tone=mix(vec3(dot(tone,vec3(.3,.6,.1))),tone,.6)*1.5+vec3(.035,.045,.052);
    float f=wide(p*3.4+vec2(u*2.2,u*.3),6.+u*2.),body=pow(live,1.7),thick=clamp(body*(.62+.75*f),0.,.93);
    m=ease((u-.5)*3.2+.5+(f-.5)*1.5);m=mix(m,step(.5,u),step(.4999,abs(u-.5)));v=mix(mix(A(uv),B(uv),m),tone*(.62+.76*f),thick);
  }else if(uKind==6){
    // The series star opens like a shutter.
    float full=astroid(far),t=mix(-.03,1.04,pow(u,2.1)*(1.6-.6*u)),d=astroid(q)/full-t,w=.003+.014*t;
    m=smoothstep(w*.5,-w*.5,d);float rim=exp(-pow(d/(w*1.3),2.))*min(1.,live*2.);
    v=mix(A(uv)*(1.-.35*live),B(uv),m)+vec3(1.,.74,.36)*rim*.85;
  }else if(uKind==7){
    // Slats turn one after another.
    float n=floor(s.x*12.+.5),x=uv.x*n,i=floor(x),f=fract(x),k=ease(u*1.7-.7*i/max(1.,n-1.)),d=f-k*1.08+.04;
    m=smoothstep(.04,-.04,d);float edge=exp(-abs(d)*9.)*sin(3.14159*k);v=mix(A(uv)*(1.-.30*edge),B(uv)*(1.-.22*edge),m);
  }else if(uKind==8){
    // Blocks drop into place.
    float n=15.;vec2 g=p*n,id=floor(g),f=abs(fract(g)-.5);float late=hash(id+uSeed)*.34+.34*(id.y/n),k=ease((u*1.10-late)*3.1),d=max(f.x,f.y)-k*.56;
    m=smoothstep(.02,-.02,d);float edge=smoothstep(.10,0.,abs(d))*sin(3.14159*k);v=mix(A(uv),B(uv)*(1.+.5*edge),m);
  }else{
    // The film catches fire.
    float r=length(q*vec2(1.,.8))/reach*.92+wide(p*3.6+(cloud(p*2.4,3.)-.5)*2.,8.)*.30-.04,t=mix(-.10,1.12,u),d=r-t;
    m=smoothstep(.012,-.012,d);float heat=exp(-pow(d/.016,2.)),glow=exp(-max(d,0.)*26.)*step(0.,d),on=min(1.,live*2.6);
    v=mix(A(uv)*(1.-.80*smoothstep(.10,.0,d)*on),B(uv),m)+(vec3(1.,.42,.08)*heat*1.25+vec3(1.,.24,.03)*glow*.24)*on;
  }
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  o=vec4(pow(max(v,0.),vec3(1./2.2))+(j-.5)/255.,1.);
}`;

export function drawReveal(canvas, after, kind, u, {centre = [.5, .42], seed = 1} = {}) {
  fill(canvas, after, p => {
    const S = studio(), {gl} = S;
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, S.noise); gl.uniform1i(p.at('uNoise'), 2);
    gl.uniform2f(p.at('uCentre'), centre[0], 1 - centre[1]); gl.uniform1f(p.at('uU'), u); gl.uniform1f(p.at('uSeed'), seed); gl.uniform1i(p.at('uKind'), reveals.indexOf(kind));
  }, 'reveal', shader);
}
