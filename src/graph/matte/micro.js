// Life under the lens.
const solid=`
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float cap(vec3 p,vec3 a,vec3 b,float ra,float rb){vec3 pa=p-a,ba=b-a;float h=sat(dot(pa,ba)/dot(ba,ba));return length(pa-ba*h)-mix(ra,rb,h);}
`;
export const bear=solid+`
#define YAW P[0]
#define PITCH P[1]
#define DRY P[2]
#define WALK P[3]
#define BEND P[4]
#define SUN P[5]
#define WET P[6]
#define CLEAR P[7]
#define FLOOR P[8]
#define LONG mix(.80,.36,DRY)
vec3 inside(vec3 v){v.yz=rot(-PITCH)*v.yz;v.xz=rot(YAW)*v.xz;return v;}
vec3 outside(vec3 v){v.xz=rot(-YAW)*v.xz;v.yz=rot(PITCH)*v.yz;return v;}
float claw;
float form(vec3 p,int fine){
  float L=LONG;
  p.y+=BEND*.42*(p.x*p.x-.25);p.z+=.05*sin(p.x*2.6+WALK*.5)*(1.-DRY);
  float u=clamp(p.x/L,-1.,1.),head=smoothstep(-.42,-1.,u),rear=smoothstep(.5,1.,u);
  // Soft rings of fat between the folds. Drying draws them together and deepens them.
  float s=u*3.05+.55,ring=.5+.5*cos(s*PI*1.);ring=pow(ring,.55);
  float R=mix(.335,.36,DRY)*(1.-.24*head-.13*rear)+(.034+.030*DRY)*(ring-.6);
  vec3 q=vec3(p.x-u*L,p.y*1.03,p.z*.95);float d=length(q)-R;
  if(d<.12){
    vec2 round_=p.yz/max(length(p.yz),.02);
    d-=(.012+.012*DRY)*(ridge(vec3(p.x*(7.+5.*DRY),round_*1.25+2.+SEED),3)-.45);
    d-=DRY*.050*(ridge(vec3(p.x*2.2,round_*2.7+5.+SEED),4)-.42);
    if(fine>0)d-=.0045*(fbm(p*21.,3)-.5)+.0016*(N(p*74.)-.5);
  }
  // The snout ends in a round mouth.
  vec3 nose=vec3(-L-.20,-.03,0.);float tube=cap(p,nose,nose+vec3(-.135,-.035,0.)*(1.-.7*DRY),.150,.092);tube=max(tube,-(length(p-nose-vec3(-.245,-.062,0.)*(1.-.7*DRY))-.050));
  d=smin(d,tube,.10);
  claw=1.;float out_=1.-.80*DRY,side=p.z<0.?-1.:1.;
  for(int i=0;i<4;i++){
    float k=float(i),beat=WALK+k*2.05+(side>0.?0.:2.6),swing=sin(beat)*(1.-DRY),lift=max(0.,cos(beat))*.055*(1.-DRY);
    vec3 hip=vec3(L*(-.60+.435*k)+(i==3?.06:0.),-.15,side*.185),toe=hip+vec3(swing*.085+(i==3?.20:-.02),(-.335+lift)*(i==3?.86:1.),side*.13)*out_;
    vec3 knee=mix(hip,toe,.52)+vec3(-.02,.0,side*.035)*out_;
    if(length(p-knee)>.42)continue;
    float leg=min(cap(p,hip,knee,.128,.104),cap(p,knee,toe,.104,.070));
    float fold=.007*cos(length(p-hip)*62.)*out_;
    d=smin(d,leg-fold,.085);
    // Four curved claws on every foot.
    if(length(p-toe)<.24)for(int j=0;j<4;j++){float a=(float(j)-1.5)*.42;vec3 dir=normalize(vec3(sin(a)*.95-.16,-.72,side*.34*cos(a)));vec3 c1=toe+dir*.055,c2=c1+dir*.062,c3=c2+normalize(dir+vec3(-.75,-.1,0.))*.040;float c=min(cap(p,c1,c2,.0135,.0095),cap(p,c2,c3,.0095,.002));claw=min(claw,c*(1.+DRY*2.)+DRY*.05);}
  }
  return min(d,claw);
}
vec4 plate(vec2 p){
  if(length(p*vec2(.9,1.25))>1.42)return vec4(0);
  float px=1./uFrame.z;vec3 o=inside(vec3(p,2.)),v=inside(vec3(0,0,-1)),L=normalize(vec3(sin(SUN)*.9,.82,cos(SUN)*.62)),Lb=inside(L);
  float t=.75,d=1.;bool hit=false;vec3 q=o;float near=1.;
  for(int i=0;i<64;i++){q=o+v*t;d=form(q,0);near=min(near,d);if(d<px*.6+.0006){hit=true;break;}t+=d*.78;if(t>3.3)break;}
  if(!hit){float g=exp(-near*26.)*.22;vec2 s=(p-vec2(.02,-.50+.10*DRY))/vec2(mix(.98,.60,DRY),.17);return vec4(C[3]*g*.12,FLOOR*.62*exp(-dot(s,s)*1.5));}
  bool isClaw=claw<.004;
  float e=max(px*.9,.0019);
  #define FINE(v) form(v,1)
  NORMAL(FINE,q,e)
  vec3 n=normal_;
  vec3 w=outside(n);float ndl=dot(w,L);
  float open=1.;for(int i=1;i<5;i++){float h=.035*float(i*i)*.62;open-=max(0.,h-form(q+n*h,0))*(1.9/float(i));}open=sat(open);
  float sun=1.;vec3 s=q+n*.012;float g=.02;for(int i=0;i<12;i++){float h=form(s+Lb*g,0);sun=min(sun,sat(h*9./g*.12+.25));g+=clamp(h,.03,.12);if(g>1.1)break;}
  // Light that enters thin parts leaves again, warmer than it came.
  float thick=0.;for(int i=1;i<5;i++)thick+=max(0.,-form(q-n*.02-Lb*0.+Lb*.09*float(i),0));float soft=exp(-thick*4.2);
  float u=q.x/LONG,mott=fbm(q*6.2+SEED,5),fleck=pow(N(q*36.+SEED),5.),fold=pow(.5+.5*cos((u*3.05+.55)*PI),3.);
  vec3 skin=mix(C[1],C[0],sat(.30+.95*mott));skin*=mix(1.,.62,fold*0.+smoothstep(.75,0.,pow(.5+.5*cos((u*3.05+.55)*PI),.55)));
  skin=mix(skin,C[1]*vec3(.42,.36,.30),DRY*.78*(.55+.6*mott));skin+=C[0]*fleck*.55*(1.-DRY);skin*=.30+1.15*mott*mott*1.35;
  // The gut and stored food show through a clear animal.
  float gut=exp(-(q.y*q.y*1.4+q.z*q.z)*24.)*smoothstep(1.05,.55,abs(u))*CLEAR*(1.-DRY)*sat(w.z*1.4);skin=mix(skin,C[1]*vec3(.52,.62,.22)*(.5+mott),gut*.8);
  vec3 H=normalize(L+vec3(0,0,1));float gloss=pow(sat(dot(w,H)),60.)*.30+pow(sat(dot(w,H)),14.)*.075,rim=pow(1.-sat(w.z),2.7);
  float wrap=sat((ndl+.38)/1.38);
  vec3 col=skin*(wrap*wrap*1.12*vec3(1.10,1.,.86)*mix(.24,1.,sun)+vec3(.05,.10,.11)*open*.8);
  col+=skin*vec3(1.25,.62,.30)*soft*(1.-DRY*.85)*.30*(.4+.6*sat(-ndl+.6));
  col*=mix(.42,1.,open);
  col+=vec3(1.,.97,.9)*gloss*WET*(1.-DRY*.75)*sun;
  col+=C[3]*min(rim,.55)*(.08+.30*sat(-w.x*sign(L.x)+.35))*(1.-.6*DRY)*open;
  if(isClaw){col=mix(vec3(.30,.18,.08),vec3(.92,.78,.5),pow(sat(ndl*.5+.5),1.5))*.42+gloss*.4;}
  // Small dark eyes, sunk under the skin.
  vec3 bent=q;bent.y+=BEND*.42*(q.x*q.x-.25);bent.z+=.05*sin(q.x*2.6+WALK*.5)*(1.-DRY);
  for(int k=-1;k<2;k+=2){vec3 c=vec3(-LONG-.150,.088,float(k)*.2);float r=length((bent-c).xy*vec2(1.,1.12))+step(bent.z*float(k),0.)*9.;float spark=smoothstep(.020,.008,length(outside(q-c).xy-vec2(-.010*sign(L.x)*-1.,.014)));col=mix(col,vec3(.010,.006,.005)+spark*.55,smoothstep(.052,.038,r)*(1.-DRY*.6));}
  float edge=1.;
  return vec4(col*edge,1.);
}`;

export const cell=`
#define GUARD P[0]
#define WOBBLE P[1]
#define DETAIL P[2]
float skinAt(float a){return 1.+.05*WOBBLE*(sin(a*2.+T*.45+SEED)+.62*sin(a*3.-T*.33+SEED*2.1)+.34*sin(a*5.+T*.52+SEED*.7));}
float pill(vec2 p,float h,float r){p.x-=clamp(p.x,-h,h);return length(p)-r;}
vec4 plate(vec2 p){
  float px=1./uFrame.z,a=atan(p.y,p.x),R=skinAt(a),r=length(p)/R;vec2 L=normalize(vec2(-.6,.8));
  if(r>1.34)return vec4(0);
  vec4 c=vec4(0);float busy=0.;
  if(r<1.02){
    float z=sqrt(max(0.,1.-r*r));vec3 n=normalize(vec3(p/R,z*.85+.12));float lit=sat(dot(n,normalize(vec3(L,.62))));
    vec3 flow=fbm3(vec3(p*3.1,SEED+T*.05),4)-.5;float grain=fbm(vec3(p*10.+flow.xy*3.,SEED+T*.08),5),milk=fbm(vec3(p*2.2+flow.xy,SEED+3.),4);
    vec3 col=C[0]*(.10+.62*lit*lit)*(.55+.95*milk)+C[0]*C[3]*pow(grain,3.)*1.5*z;
    // Fine threads of the skeleton cross the cytoplasm.
    float thread=pow(ridge(vec3(p*5.2+flow.xy*1.4,SEED+7.),4),6.);col+=C[3]*thread*.42*z*DETAIL;
    vec2 core=vec2(.05,-.05)+.015*vec2(sin(T*.4),cos(T*.31));vec2 q=p-core;float qa=atan(q.y,q.x),K=.335*(1.+.055*sin(qa*2.+T*.3)+.035*sin(qa*3.-T*.2+1.)),k=length(q)/K;
    // Folded membranes stacked around the nucleus.
    float shell=(length(q)-K),wave=shell+.018*sin(qa*7.+T*.2)+.03*flow.x,er=smoothstep(.02,.05,wave)*smoothstep(.215,.12,wave)*smoothstep(-.35,.35,sin(qa*1.+.8)+.25);
    float leaf=pow(.5+.5*cos(wave*205.),2.);col=mix(col,C[1]*vec3(.55,.52,.40)*(.30+.55*lit),er*leaf*.62*DETAIL);
    vec2 bead=vec2(qa*K*34.,wave*32.6);col+=C[2]*er*smoothstep(.30,.10,length(fract(bead)-.5))*.42*DETAIL;
    if(k<1.04){
      float kz=sqrt(max(0.,1.-k*k));vec3 kn=normalize(vec3(q/K,kz+.15));float kl=sat(dot(kn,normalize(vec3(L,.7))));
      float chrom=fbm(vec3(q*13.+flow.yz*2.,SEED+T*.03),5),tangle=pow(ridge(vec3(q*9.,SEED+2.),4),2.);
      vec3 nuc=C[1]*vec3(.62,.46,.34)*(.14+.85*kl*kl)*(.45+.95*chrom);nuc=mix(nuc,C[1]*vec3(.26,.15,.12),tangle*.55);
      vec2 o=q-vec2(-.07,.05);float ol=length(o)/.105;nuc=mix(nuc,mix(C[2]*.95,C[2]*vec3(.4,.2,.12),sat(ol)),smoothstep(1.05,.85,ol+.12*(chrom-.5)));nuc+=C[2]*.5*exp(-ol*ol*1.4);
      nuc+=vec3(1)*pow(sat(dot(kn,normalize(vec3(L*.7,1.)))),26.)*.16;
      float in_=smoothstep(1.,.985,k);busy=in_;col=mix(col,nuc,in_);
      float pores=.62+.38*step(.2,abs(fract(qa*7.)-.5));col+=C[1]*(line(k-1.,.012,px/K)+line(k-.955,.007,px/K))*.75*pores;
    }
    // Mitochondria drift, each with its own folded lining.
    for(int i=0;i<8;i++){
      vec3 h=hash3(vec2(float(i),SEED+2.));float b=float(i)*.785+h.x*.5+T*.012,m=.60+.16*h.y;vec2 at=vec2(cos(b),sin(b))*m*skinAt(b)*.98+.012*vec2(sin(T*.6+h.x*9.),cos(T*.5+h.y*9.));
      vec2 w=rot(h.z*3.1+.2*sin(T*.3+h.x*7.))*(p-at);w.y+=.35*w.x*w.x*(h.x-.5)*4.;float d=pill(w,.062+.028*h.y,.046);
      if(d<.03){float mz=sat(-d/.046);float ml=.35+.65*sat(.5+dot(normalize(vec2(w.x*.3,w.y)+1e-4),rot(h.z*3.1)*L)*.5);float folds=smoothstep(-.1,.5,sin(w.x*150.+sin(w.y*95.)*1.7))*smoothstep(-.006,-.016,d);
        vec3 mc=mix(C[2]*vec3(.52,.27,.14),C[2]*1.05,folds)*(.28+.95*ml)*(.5+.6*sqrt(mz));mc+=C[2]*line(d+.004,.0035,px)*.6;
        float sh=smoothstep(.028,-.01,pill(w-rot(h.z*3.1)*(-L*.016),.062+.028*h.y,.046));col*=1.-.45*sh*(1.-smoothstep(px,-px,d));col=mix(col,mc,smoothstep(px,-px,d));busy=max(busy,smoothstep(px,-px,d));}
    }
    for(int i=0;i<16;i++){vec3 h=hash3(vec2(float(i)+40.,SEED));float b=h.x*6.28+T*.02,m=.42+.5*sqrt(h.y);vec2 w=p-vec2(cos(b),sin(b))*m*.95;float s=.012+.026*h.z*h.z,d=length(w)-s;
      if(d<.01){float vz=sqrt(sat(1.-dot(w,w)/(s*s)));col=mix(col,C[3]*(.10+.42*vz*sat(.6+dot(w/s,L)*.6)),smoothstep(px,-px,d)*.72);col+=C[3]*line(d+.003,.0022,px)*.42+vec3(1)*smoothstep(.35,.0,length(w/s-L*.42))*.45;}}
    // Protective protein links into a mesh and holds everything in place.
    if(GUARD>.01){
      vec2 g=p*8.4+flow.xy*.8,i=floor(g);float f1=9.,f2=9.;vec2 at=vec2(0);
      for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 o=vec2(x,y);vec3 h=hash3(i+o+SEED);vec2 w=o+.15+.7*h.xy+.07*vec2(sin(T+h.z*9.),cos(T*.8+h.x*9.))-fract(g);float d=dot(w,w);if(d<f1){f2=f1;f1=d;at=w;}else f2=min(f2,d);}
      float grow=smoothstep(1.15-GUARD*1.5,1.0-GUARD*1.5+.35,r),web=smoothstep(.085,.0,sqrt(f2)-sqrt(f1)),knot=smoothstep(.13,.05,length(at));
      vec3 gold=C[1]*vec3(1.25,.95,.5);float uneven=.35+.9*N(vec3(p*3.,SEED+T*.2));col+=gold*(web*.30+knot*.85)*grow*GUARD*(.3+.6*z)*uneven*(1.-busy*.86);
    }
    col*=mix(.55,1.,z);c=vec4(col*.96,.93)*smoothstep(1.005,.99,r);
  }
  // Two sheets of fat with their heads outward make the wall.
  float w=px/R*1.2,heads=.72+.28*cos(a*178.);float wall=line(r-1.,.0075,w)*heads+line(r-.968,.0062,w)*heads*.85,between=smoothstep(.966,.97,r)*smoothstep(1.001,.997,r);
  float bright=.42+.9*sat(dot(p/max(length(p),1e-3),L)*.5+.5);
  c=over(vec4(C[1]*(wall*.95+between*.15)*bright,sat(wall*.9+between*.35)),c);
  c.rgb+=C[3]*exp(-abs(r-1.)*30.)*.12*bright;
  // Receptors stand on the outside.
  float seg=a*38./(2.*PI),id=floor(seg);vec3 h=hash3(vec2(id,SEED+9.));if(h.x>.45){float x=(fract(seg)-.5)*2.*PI/38.,y=r-1.;float stalk=smoothstep(.0055+w,.0055,abs(x))*step(0.,y)*step(y,.045+.03*h.y),bulb=smoothstep(.0175+w,.0165-w,length(vec2(x,y-.05-.03*h.y)));c=over(vec4(C[2]*(stalk*.5+bulb*.95)*bright*.8,max(stalk,bulb)*.9),c);}
  return c;
}`;

export const drop=`
#define BENDING P[0]
#define SUN P[1]
#define RIPPLE P[2]
vec4 plate(vec2 p){
  float px=1./uFrame.z,a=atan(p.y,p.x);p/=1.+.012*RIPPLE*(sin(a*2.+T*1.9)+.6*sin(a*3.-T*2.6));
  float r=length(p);vec2 L=normalize(vec2(sin(SUN),.86));
  if(r>1.){float sh=smoothstep(1.12,.96,length(p+L*.05));return vec4(0,0,0,sh*.42);}
  float z=sqrt(1.-r*r);vec3 n=vec3(p,z);vec3 col=vec3(0);
  // Each colour bends by a slightly different amount.
  for(int i=0;i<3;i++){float k=1.-BENDING*(1.72+.012*float(i))*pow(z,.8);vec2 at=(uFrame.xy+p*k*uFrame.z)/uSize;vec3 s=textureLod(uBack,clamp(at,.002,.998),0.).rgb;if(i==0)col.r=s.r;else if(i==1)col.g=s.g;else col.b=s.b;}
  col*=mix(vec3(1),C[0],.35)*(1.02-.72*smoothstep(.68,.985,r));
  float fres=pow(1.-z,3.2);col+=mix(C[0],vec3(1),.4)*fres*(.06+.55*sat(dot(p,L)))*.45;
  // The sky window reflects near the top, and light gathers at the far wall.
  vec2 h=rot(atan(L.x,L.y))*p;float curve=h.y-.60-.30*h.x*h.x*-1.;float win=smoothstep(.30,.265,abs(h.x))*smoothstep(.115,.075,abs(h.y-.665+.42*h.x*h.x));win*=1.-.62*line(h.x,.012,px*2.);
  col+=C[1]*win*.95;col+=C[1]*smoothstep(.055,.03,length(h-vec2(.42,.36)))*.55;
  float pool=pow(sat(dot(p/max(r,1e-3),-L)),4.)*smoothstep(.45,.86,r)*smoothstep(1.,.90,r);col+=mix(C[0],vec3(1),.25)*pool*.34;
  col+=C[1]*line(r-.982,.008,px*1.5)*(.22+.55*sat(dot(p,L)));
  float e=smoothstep(1.,1.-px*2.,r);return vec4(col*e,e);
}`;

const EACH=27;
export const moss={each:EACH,vertex:`#version 300 es
precision highp float;
uniform vec4 uQuad;uniform vec2 uTurn,uSize;uniform float P[16];uniform float T,SEED;
out vec2 vP;out vec4 vLeaf;out vec3 vPlace;flat out int vKind;
#define COUNT P[0]
#define SPREAD P[1]
#define SWAY P[2]
#define FOCUS P[3]
#define SOFT P[4]
float h1(float n){return fract(sin(n*127.1+SEED*11.7)*43758.5453);}
void main(){
  int id=gl_InstanceID,s=id/${EACH},k=id%${EACH};float f=float(s),near=(f+.5)/max(COUNT,1.);
  // Stems are planted back to front, so nearer leaves cover those behind.
  float tall=(.92+.5*h1(f+3.))*mix(.82,1.12,near),lean=(h1(f+7.)-.5)*.62,x0=(h1(f+1.)-.5)*SPREAD,curl=(h1(f+9.)-.5)*.5,phase=h1(f+5.)*6.28;
  x0=mix(x0,(fract(f*.618+.31)-.5)*SPREAD,.75);
  #define STEM(t) vec2(x0+lean*(t)+curl*(t)*(t)*.6+.035*SWAY*(t)*(t)*sin(T*.9+phase+(t)*1.4),-1.+tall*(t)*1.62)
  vec2 q=vec2((gl_VertexID&1)*2-1,((gl_VertexID>>1)&1)*2-1),pos;
  float defocus=abs(near-FOCUS)*SOFT*.040;
  if(k<7){float a=float(k)/7.,b=float(k+1)/7.+.012;vec2 A=STEM(a),B=STEM(b),d=normalize(B-A),m=vec2(-d.y,d.x);float w=mix(.030,.010,(a+b)*.5)*mix(.75,1.2,near)+defocus;pos=mix(A,B,q.y*.5+.5)+m*q.x*w;vP=vec2(q.y*.5+.5,q.x*w/(w-defocus+1e-5));vKind=0;vLeaf=vec4((a+b)*.5,h1(f),defocus/w,1.);}
  else{
    float j=float(k-7),n=${EACH-7}.,t=.10+.90*j/(n-1.),top=step(n-1.5,j),side=mod(j,2.)<.5?-1.:1.;vec2 A=STEM(t),d=normalize(STEM(t+.02)-STEM(t-.02));
    float r=h1(f*31.+j),turn=side*mix(1.12,.52,t)*(1.-top)+(r-.5)*.62+.05*SWAY*sin(T*1.3+phase+j*.7),c=cos(turn),z=sin(turn);vec2 way=vec2(d.x*c-d.y*z,d.x*z+d.y*c),m=vec2(-way.y,way.x);
    float len=mix(.30,.15,t*t)*(.72+.5*r)*mix(.68,1.16,near)*(1.+.3*top),wide=len*(.235+.07*h1(j+f*3.)),grow=defocus;
    pos=A+way*(len*.5+q.y*(len*.5+grow))+m*q.x*(wide+grow);vP=vec2(.5+q.y*(len*.5+grow)/len,q.x*(wide+grow)/wide);vKind=1;vLeaf=vec4(t,r,grow/len,side);
    vPlace.z=len;
  }
  vPlace.xy=vec2(near,defocus);if(vKind==0)vPlace.z=1.;
  mat2 R=mat2(uTurn.x,uTurn.y,-uTurn.y,uTurn.x);gl_Position=vec4((uQuad.xy+R*pos*uQuad.z)/uSize*2.-1.,0.,1.);
}`,fragment:`
in vec4 vLeaf;in vec3 vPlace;flat in int vKind;
#define SUN P[5]
void main(){
  float near=vPlace.x,blur=vLeaf.z;vec3 tone=mix(C[0]*vec3(.22,.36,.30),C[0],pow(near,.8));vec4 c;
  if(vKind==0){float e=max(fwidth(vP.y)*1.3,.02)+blur*2.4,a=smoothstep(1.+e*.5,1.-e*.7,abs(vP.y)),z=sqrt(sat(1.-vP.y*vP.y));vec3 col=mix(C[2],tone,.45)*(.05+.34*z)*(1.+.3*sin(vP.y*2.+sign(SUN)*-1.));c=vec4(col*a,a);}
  else{
    float x=vP.x,y=vP.y,w=pow(sat(sin(PI*pow(sat(x),.78))),.82)*(1.-.12*x);float px=max(fwidth(y),1e-4),e=px*1.2+blur*3.2;
    float a=smoothstep(e*.55,-e*.75,abs(y)-w)*smoothstep(-.01-blur*2.,.02+blur,x)*smoothstep(1.01+blur*2.,.985-blur,x);a=sat(a);if(a<.002)discard;x=sat(x);
    float v=clamp(y/max(w,.05),-1.,1.),sharp=sat(1.-blur*26.);
    // Side veins sweep toward the tip and fade before the edge.
    float vein=pow(.5+.5*cos((x*11.5-abs(v)*2.1)*2.*PI),14.)*(1.-abs(v))*sharp,rib=smoothstep(.10+px,.03,abs(v)*(.5+x*.9))*sharp,tissue=fbm(vec3(vP*vec2(9.,3.)+vLeaf.y*30.,SEED),4);
    float half_=v*sign(SUN)<0.?1.12:.66,cup=1.-.42*pow(abs(v),2.2);
    vec3 col=tone*(.16+.52*tissue)*half_*cup*(.40+.55*x+.30*vLeaf.x);col=mix(col,col*vec3(1.25,.92,.55),smoothstep(.72,.95,vLeaf.y)*.5);
    // Light through the blade turns it yellow near the edge and the tip.
    col+=C[1]*tone*(.12+.62*pow(x,2.))*(.35+.65*abs(v))*.62*smoothstep(-.2,1.,near);
    col+=C[1]*(rib*.085+vein*.045)*near;col*=mix(.45,1.,smoothstep(.0,.26,x));
    col+=vec3(.85,1.,.9)*pow(sat(1.-abs(v-.34*-sign(SUN))),6.)*.05*near*sharp*smoothstep(.1,.4,x)*smoothstep(.95,.6,x);
    col*=mix(.16,1.35,pow(vLeaf.x,1.4)*.72+near*.28);c=vec4(max(col,0.)*a,a);
  }
  if(any(isnan(c)))c=vec4(0);outColor=c*OPACITY;
}`};

export const fluid=`
#define SHAFTS P[0]
#define WEB P[1]
#define MATTER P[2]
#define DRIFT P[3]
vec4 plate(vec2 p){
  vec2 q=p+vec2(T*DRIFT*.3,sin(T*.2)*.02);vec3 w=fbm3(vec3(q*.9,SEED+T*.03),4)-.5;
  float pool=exp(-dot(p-vec2(-.22,.42),p-vec2(-.22,.42))*.95),low=smoothstep(.55,-1.05,p.y);
  float haze=fbm(vec3(q*1.5+w.xy*1.3,SEED+T*.04),6),far=fbm(vec3(q*3.6+w.yz*1.7,SEED+2.+T*.05),5);
  vec3 col=mix(C[0],C[1],sat(.10+pool*.78+(haze-.5)*.9))*(.22+.72*haze*haze*1.5);
  col=mix(col,C[2]*.22,low*smoothstep(.40,.74,far)*.6);col+=C[3]*C[1]*pow(sat(far*1.25-.1),3.)*pool*.55;
  // Rays fan out from above and waver as the surface moves.
  vec2 s=p-vec2(-.7,1.9);float a=atan(s.x,-s.y),ray=pow(fbm(vec3(a*7.,SEED,T*.09),4),2.6)*exp(-length(s)*.34);col+=mix(C[3],C[1],.4)*ray*SHAFTS*.62*(.25+pool);
  if(WEB>.01){vec2 c=q*3.1+w.xy*1.2;float t=T*.32;vec3 n=N4(vec3(c*.8,t*.5)).rgb;float web=pow(1.-abs(2.*V(vec3(c+n.xy*.8,t))-1.),3.5)+pow(1.-abs(2.*V(vec3(c*1.6-n.yz*.9,t+5.))-1.),4.5)*.6;col+=mix(C[3],C[1],.5)*web*WEB*.075*(.1+pool)*smoothstep(-.9,.7,p.y+.1);}
  // Specks at many depths, the nearest far out of focus.
  for(int k=0;k<4;k++){float f=float(k),z=5.+f*5.5;vec2 g=(q+vec2(T*DRIFT*(1.4-f*.28),-T*.006*(f+1.))+f*3.7)*z*.55,i=floor(g);vec3 h=hash3(i+SEED+f*13.);vec2 d=fract(g)-.22-.56*h.xy;float s_=(k==0?.17:k==1?.10:.045)*(.4+h.z),r=length(d)/s_;if(h.x<.26+.24*float(k==2)){float disc=smoothstep(1.,k<2?.55:.1,r)*(k<2?.55+.45*smoothstep(.4,.95,r):1.);col+=C[3]*disc*MATTER*(k==0?.030:k==1?.05:.20)*(.3+h.z)*(.35+pool);}}
  return vec4(col,1.);
}`;

export const dust=`
#define COUNT P[0]
#define DRIFT P[1]
#define SPARK P[2]
vec4 plate(vec2 p){
  vec3 col=vec3(0);
  for(int i=0;i<60;i++){if(float(i)>=COUNT)break;vec3 h=hash3(vec2(float(i)*1.7+.3,SEED)),k=hash3(vec2(float(i)*2.3+7.,SEED+3.));
    vec2 at=vec2(fract(h.x+T*DRIFT*(.3+k.x))*2.8-1.4,fract(h.y+T*DRIFT*.35*(k.y+.2))*2.5-1.25)+.03*vec2(sin(T*.7+h.z*9.),cos(T*.6+k.z*9.));
    float s=mix(.006,.085,pow(h.z,3.2)),r=length(p-at)/s;if(r>1.25)continue;
    float disc=smoothstep(1.,.86,r)*(.62+.38*smoothstep(.45,.95,r)),dim=mix(3.2,.34,sqrt(h.z));col+=mix(C[0],C[1],step(.5,k.x))*disc*dim*(.45+.55*sin(T*(.6+k.y)+k.z*20.)*SPARK+.25);}
  return vec4(max(col,0.)*.62,0.);
}`;

export const helix=`
#define SPIN P[0]
#define TURNS P[1]
#define SUN P[2]
vec4 plate(vec2 p){
  float px=1./uFrame.z;if(abs(p.x)>.62||abs(p.y)>1.58)return vec4(0);vec3 L=normalize(vec3(sin(SUN),.6,.75));
  vec4 best=vec4(0);float depth=-9.;float R=.40,W=TURNS*PI;
  // Rungs first, then the two strands, keeping whichever is nearest the lens.
  float step_=.0905,row=floor(p.y/step_+.5);
  for(int j=-1;j<=1;j++){float y=(row+float(j))*step_,f=y*W+SPIN;vec3 a=vec3(sin(f),0.,cos(f))*R,b=-a;b=vec3(sin(f+2.45),0.,cos(f+2.45))*R;float u=sat((p.x-a.x)/((b.x-a.x)+sign(b.x-a.x)*1e-4)),d=abs(p.y-y);float inX=step(min(a.x,b.x),p.x)*step(p.x,max(a.x,b.x));float w=.021;
    if(d<w&&inX>.5){float zz=mix(a.z,b.z,u),nz=sqrt(1.-(d/w)*(d/w));zz+=nz*w;if(zz>depth){vec3 n=vec3(0.,(p.y-y)/w,nz);vec3 h=hash3(vec2(row+float(j),SEED));vec3 base=u<.5?mix(C[1],vec3(.85,.35,.25),step(.5,h.x)):mix(vec3(.45,.72,.35),vec3(.75,.65,.9),step(.5,h.x));float g=sat(dot(n,L));best=vec4(base*(.10+.95*g)+pow(g,30.)*.5,1.)*smoothstep(w,w-px*1.5,d);best.rgb*=.35+.65*smoothstep(-R,R,zz);depth=zz;}}}
  for(int s=0;s<2;s++){float o=s==0?0.:2.45;
    for(int j=-2;j<=2;j++){float y=p.y+float(j)*.022,f=y*W+SPIN+o;vec3 c=vec3(sin(f)*R,y,cos(f)*R);vec2 d=p-c.xy;float w=.056,l=length(d);if(l<w){float nz=sqrt(1.-l*l/(w*w)),zz=c.z+nz*w;if(zz>depth){vec3 n=vec3(d/w,nz);float g=sat(dot(n,L)),tex=fbm(vec3(c.xz*9.,y*16.)+n*1.4,4);vec3 base=(s==0?C[0]:mix(C[0],vec3(.75,.8,1.),.4))*(.55+.8*tex);best=vec4(base*(.08+1.15*g)+vec3(1)*pow(sat(dot(n,normalize(L+vec3(0,0,1)))),46.)*.65+C[0]*pow(1.-nz,3.)*.5,1.);best.rgb*=.30+.70*smoothstep(-R,R,zz);depth=zz;}}}}
  best*=smoothstep(1.58,1.2,abs(p.y));return best;
}`;
