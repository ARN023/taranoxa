// Globes, rocks and rings.
export const planet=`
#define SPIN P[0]
#define LEAN P[1]
#define SUN P[2]
#define RISE P[3]
#define CLOUDS P[4]
#define AIR P[5]
#define RING P[6]
#define LIGHTS P[7]
#define PLANE P[8]
vec3 onto(vec3 n){n.xy=rot(LEAN)*n.xy;n.xz=rot(SPIN)*n.xz;return n;}
float craters(vec3 m,float s){vec3 q=m*s,i=floor(q);float h=0.;for(int k=0;k<8;k++){vec3 c=i+vec3(k&1,(k>>1)&1,(k>>2)&1);vec4 r=N4(c*7.3+1.5);float d=length(q-c-(r.xyz-.5)*.8),R=.22+.34*r.w*r.w;float x=d/R;if(x<1.7)h+=(smoothstep(0.,1.,x)*step(x,1.)-1.)*step(x,1.)*.9*R+exp(-pow((x-1.)*4.2,2.))*.34*R;}return h;}
float cloud(vec3 m){vec3 w=fbm3(m*1.9+SEED,4)-.5;float swirl=fbm(m*vec3(2.3,4.2,2.3)+w*2.3+vec3(T*.012,0,0),7);float bands=.06*cos(abs(m.y)*9.5);return smoothstep(.70-.34*CLOUDS,.93-.24*CLOUDS,swirl+bands+.12*(ridge(m*5.+w*3.,5)-.4));}
vec4 ringAt(float q){
  if(q<1.24||q>2.32)return vec4(0);
  float fine=.55+.45*N(vec3(q*46.,SEED,0.)),wide=.5+.5*N(vec3(q*9.,SEED,3.)),hair=.75+.25*N(vec3(q*190.,SEED,5.));
  float body=smoothstep(1.24,1.5,q)*(1.-.55*smoothstep(1.48,1.52,q)*smoothstep(1.62,1.52,q));
  float gap=1.-.94*exp(-pow((q-2.02)/.028,4.)),encke=1.-.7*exp(-pow((q-2.22)/.008,2.)),edge=smoothstep(2.31,2.26,q);
  float d=body*gap*encke*edge*fine*hair*(.45+.75*wide);
  return vec4(mix(C[1],C[0]*1.25+.08,wide*.8+.2),d);
}
vec4 plate(vec2 p){
  float px=1./uFrame.z,r=length(p);vec3 L=normalize(vec3(cos(RISE)*sin(SUN),sin(RISE),cos(RISE)*cos(SUN)));
  vec3 col=vec3(0);float a=0.;
  // The ring plane, seen at an angle. Its near half passes in front of the globe.
  vec3 up=vec3(0,cos(PLANE),sin(PLANE));vec4 ring=vec4(0);float ringZ=0.;
  if(RING>.01){
    ringZ=-p.y*up.y/max(abs(up.z),.02)*sign(up.z);vec3 h=vec3(p,ringZ);float q=length(h);ring=ringAt(q);
    float b=dot(h,L),cc=dot(h,h)-1.,disc=b*b-cc;float shade=(disc>0.&&b<0.)?mix(1.,.05,smoothstep(0.,.06,disc)):1.;
    float through=.55+.45*sign(dot(up,L)*up.z);
    ring.rgb*=shade*(.2+.75*abs(dot(up,L)))*through;ring.a*=RING;
  }
  if(r<1.){
    vec3 n=vec3(p,sqrt(1.-r*r)),m=onto(n);float day=dot(n,L),fres=pow(1.-n.z,3.);vec3 surf;float gloss=0.,bump=0.;vec3 T1=normalize(cross(vec3(0,1,.01),m)),T2=cross(m,T1),Lm=onto(L);
    float relief=0.;
    #if KIND==0
      float lon=atan(m.x,m.z)/(2.*PI)+.5,lat=asin(clamp(m.y,-1.,1.));vec3 w=fbm3(m*9.,4)-.5;
      vec2 uv=vec2(lon+w.x*.012,.5-lat/PI+w.y*.018);vec2 map=textureGrad(uLand,uv,vec2(.0012,0),vec2(0,.0012)).rg;
      float height=fbm(m*7.+SEED,7),coast=map.r+(fbm(m*26.,5)-.5)*.62;float land=smoothstep(.44,.52,coast);
      float dry=sat((map.g-.5)*2.+(fbm(m*6.+3.,4)-.5)*.6),wet=sat((.5-map.g)*2.),cold=smoothstep(.86,1.18,abs(lat)+(height-.5)*.45);
      vec3 green=mix(vec3(.055,.085,.022),vec3(.016,.048,.014),wet),sand=mix(vec3(.36,.235,.11),vec3(.5,.36,.2),height);
      vec3 ground=mix(mix(green,vec3(.13,.115,.05),smoothstep(.4,.7,height)*.7),sand,smoothstep(.08,.5,dry));
      float peak=ridge(m*11.+2.,6);ground=mix(ground,ground*.45+vec3(.07,.06,.05),smoothstep(.45,.8,peak)*.6);ground=mix(ground,vec3(.7,.76,.82),max(cold,smoothstep(.72,.9,peak*height*1.6)));
      vec3 sea=mix(vec3(.004,.017,.055),vec3(.012,.085,.13),smoothstep(.12,.44,coast));sea=mix(sea,vec3(.55,.63,.7),smoothstep(1.22,1.33,abs(lat)+(height-.5)*.2));
      surf=mix(sea,ground,land);gloss=1.-land;relief=land*1.;
      if(land>.02){float e=.012;bump=(ridge((m+Lm*e)*11.+2.,5)-ridge(m*11.+2.,5))*land*5.;}
      float c=cloud(m),sh=cloud(normalize(m+Lm*.022));
      float lit=smoothstep(-.08,.42,day);
      vec3 light=mix(vec3(1.1,.42,.16),vec3(1.06,1.,.93),smoothstep(.0,.32,day))*lit;
      vec3 ground3=surf*(1.-bump*.55)*(1.-.62*sh*(1.-c));
      vec3 Hh=normalize(L+vec3(0,0,1));float glint=pow(max(dot(n,Hh),0.),140.)*.45+pow(max(dot(n,Hh),0.),14.)*.10;
      col=ground3*light*1.75+gloss*glint*light*(1.-sh)*(1.-c);
      float town=smoothstep(.60,.78,fbm(m*21.,4))*land*(1.-cold)*(1.-.7*dry)*(1.-.8*wet);
      col+=vec3(1.,.55,.2)*town*pow(N(m*120.),2.)*5.*LIGHTS*smoothstep(.06,-.16,day)*(1.-c);
      float thick=cloud(normalize(m+Lm*.03));col=mix(col,vec3(1.)*light*(.84-.58*thick*c)+vec3(.004,.006,.012),c*.94);
      col+=vec3(.10,.27,.75)*AIR*(fres*.95+.055)*lit;
    #elif KIND==1||KIND==2||KIND==5
      vec3 w=fbm3(m*2.2+SEED,4)-.5;float basin=smoothstep(.44,.6,fbm(m*1.7+w*1.1+SEED*2.,5)),fine=fbm(m*14.+SEED,6);
      #define HEIGHT(v) (craters(v,3.2)*1.+craters(v+3.1,7.5)*.5+craters(v+7.7,17.)*.24+craters(v+1.7,41.)*.1+.12*fbm(v*11.+SEED,5))
      float h0=HEIGHT(m),e=.010,h1=HEIGHT(normalize(m+Lm*e));bump=(h1-h0)/e;
      #if KIND==1
      surf=mix(vec3(.31,.30,.29),vec3(.115,.115,.12),basin*.85)*(.72+.56*fine)*(1.+h0*.5);
      #elif KIND==2
      float canyon=smoothstep(.62,.86,ridge(m*2.4+w*1.7+SEED,6));surf=mix(vec3(.42,.155,.055),vec3(.17,.065,.035),basin)*(.68+.64*fine);surf=mix(surf,vec3(.1,.035,.02),canyon*.6);bump+=(ridge((m+Lm*e)*2.4+w*1.7+SEED,6)-ridge(m*2.4+w*1.7+SEED,6))/e*.10;surf=mix(surf,vec3(.78,.76,.74),smoothstep(.92,.97,abs(m.y)+(fine-.5)*.12));
      #else
      surf=mix(vec3(.05,.035,.03),vec3(.02),basin);
      #endif
      float d=sat(day-bump*(KIND==1?.21:.13)*smoothstep(-.12,.2,day));
      col=surf*pow(d,.9)*1.75*vec3(1.05,1.,.94)+surf*vec3(.012,.018,.032);
      #if KIND==2
      float dusty=cloud(m)*.34*CLOUDS;col=mix(col,vec3(.55,.30,.17)*sat(day)*.9,dusty);col+=vec3(.62,.27,.12)*AIR*fres*sat(day+.1)*.3;
      #endif
      #if KIND==5
      float crack=pow(ridge(m*4.2+w*1.4+SEED,6),4.);col+=mix(vec3(3.2,.32,.03),vec3(5.,2.2,.5),crack)*crack*1.5*(.8+.2*sin(T+fine*9.));
      #endif
    #elif KIND==3
      float lat=m.y,sheer=T*.01*cos(lat*13.);vec3 q=vec3(atan(m.x,m.z)*1.3+sheer,lat*5.,0.);
      vec3 w=fbm3(vec3(m.x*3.,m.y*11.,m.z*3.)+SEED,5)-.5;float curl=fbm(vec3(m.xz*5.+w.xy*2.6,lat*24.+w.z*4.2),6);
      float y=lat+w.y*.045+(curl-.5)*.035;
      float band=N(vec3(y*8.5,SEED,.5))*.55+N(vec3(y*21.,SEED,2.5))*.3+N(vec3(y*58.,SEED,4.5))*.15;
      vec2 spot=vec2(atan(m.x,m.z)-.5,(lat+.31)*2.2);float eye=length(spot*vec2(1.,1.2));float storm=smoothstep(.24,.12,eye+.03*w.x);
      surf=mix(C[1],C[0],smoothstep(.25,.62,band));surf=mix(surf,C[2],smoothstep(.56,.8,band+.12*(curl-.5)));surf*=.42+1.1*curl;
      surf=mix(surf,mix(C[1]*1.2+vec3(.12,.0,.0),C[2],smoothstep(.0,.16,eye+.05*sin(eye*60.-atan(spot.y,spot.x)*2.))),storm*.85);
      col=surf*pow(sat(day*1.05+.05),.95)*1.12*mix(vec3(1.2,.72,.45),vec3(1),smoothstep(.0,.4,day))+C[3]*AIR*fres*.22*sat(day+.2);
    #else
      vec3 w=fbm3(m*2.+SEED,4)-.5;float ice=fbm(m*4.+w*2.,6),crack=smoothstep(.62,.93,ridge(m*3.1+w*1.3+SEED,7));
      surf=mix(vec3(.32,.5,.62),vec3(.78,.86,.9),ice);surf=mix(surf,vec3(.23,.13,.09),crack*.7);
      bump=(ridge((m+Lm*.01)*3.1+w*1.3+SEED,6)-ridge(m*3.1+w*1.3+SEED,6))*22.;
      col=surf*sat(day-bump*.05)*1.35+C[3]*AIR*fres*sat(day+.25)*.5;gloss=.6;
      vec3 Hh=normalize(L+vec3(0,0,1));col+=pow(max(dot(n,Hh),0.),40.)*.5*sat(day);
    #endif
    // Rings throw their shadow across the globe.
    if(RING>.01){float k=-dot(n,up)/dot(L,up);if(k>0.){vec4 s=ringAt(length(n+L*k));col*=1.-.78*s.a*RING;}}
    col*=mix(1.,pow(n.z,.35),.5);
    a=smoothstep(1.,1.-px*2.,r);col*=a;
  }
  // Air glows past the edge of the globe on the lit side.
  #if KIND!=1&&KIND!=5
  {
    float h=max(r-1.,0.),side=smoothstep(-.35,.6,dot(vec3(p/max(r,1e-3),.12),L));
    vec3 tint=KIND==2?vec3(.75,.32,.14):KIND==3||KIND==4?C[3]:mix(vec3(.9,.42,.2),vec3(.16,.42,1.),smoothstep(-.1,.45,dot(vec3(p/max(r,1e-3),0.),L)));
    float air=(exp(-h*52.)*1.05+exp(-h*13.)*.14)*side*AIR*(KIND==0?.62:.16);
    col+=tint*air*(1.-a*.85);
  }
  #endif
  vec4 globe=vec4(col,a);
  if(RING>.01){vec4 rr=vec4(ring.rgb*ring.a*1.05,ring.a);float front=step(r<1.?sqrt(max(0.,1.-r*r)):-1e3,ringZ);return r<1.?(front>.5?over(rr,globe):globe):over(rr,globe);}
  return globe;
}`;

export const rock=`
#define STRETCH P[0]
#define SPIN P[1]
#define PITCH P[2]
#define SUN P[3]
#define ROUGH P[4]
#define ICE P[5]
#define TAIL P[6]
#define TAILWAY P[7]
float shape(vec3 q,int n){
  vec3 e=vec3(1.,1./STRETCH,1./STRETCH*.86);float d=(length(q/e)-1.)*e.y;
  if(d>.45)return d;
  float big=fbm(q*1.9+SEED,3)-.5,mid=ridge(q*2.6+SEED*2.,min(n,3))-.42,fine=n>3?fbm(q*13.+SEED,4)-.5:0.;
  vec3 c=q*2.6,i=floor(c);float pit=0.;
  for(int k=0;k<8;k++){vec3 o=i+vec3(k&1,(k>>1)&1,(k>>2)&1);vec4 r=N4(o*5.1+SEED);float x=length(c-o-(r.xyz-.5)*.7)/(.24+.34*r.w);if(x<1.)pit-=(1.-x*x)*(.24+.34*r.w)*.13;}
  return (d-(big*.46+mid*.115*ROUGH+fine*.030*ROUGH)*e.y-pit*ROUGH*e.y*.8)*.72;
}
vec4 plate(vec2 p){
  float px=1./uFrame.z;vec3 L=normalize(vec3(sin(SUN),.42,cos(SUN)*1.2));vec4 c=vec4(0);
  if(TAIL>.01){
    // Gas and dust stream away from the light in two directions.
    for(int k=0;k<2;k++){float way=TAILWAY+(k==0?0.:.16);vec2 q=rot(way)*p;float l=q.x;if(l<0.&&length(p)>.9)continue;
      float w=.10+max(l,0.)*(k==0?.16:.30),s=exp(-pow(q.y/w,2.));vec3 f=vec3(q.x*1.3-T*.5,q.y/w*1.9,SEED+float(k)*5.);
      float d=s*exp(-max(l,0.)*(k==0?.5:.72))*(.25+1.1*pow(ridge(f*vec3(.7,1.6,1.),5),1.7));
      c.rgb+=(k==0?C[1]:vec3(.85,.72,.55))*d*TAIL*(k==0?.75:.42)*smoothstep(4.9,2.6,length(p));}
    c.rgb+=C[1]*TAIL*exp(-dot(p,p)*3.4)*.7;
  }
  if(length(p)>1.3)return c;
  vec3 o=vec3(p,2.),v=vec3(0,0,-1);mat2 a=rot(SPIN),b=rot(PITCH);
  float t=.6,d=1.;bool hit=false;vec3 q;
  for(int i=0;i<48;i++){q=o+v*t;q.yz=b*q.yz;q.xz=a*q.xz;d=shape(q,3);if(d<px*.7){hit=true;break;}t+=d;if(t>3.6)break;}
  if(!hit)return c;
  float e=max(px*1.2,.0035);
  #define FINE(v) shape(v,6)
  NORMAL(FINE,q,e)
  vec3 n=normal_;
  n.xz=transpose(a)*n.xz;n.yz=transpose(b)*n.yz;
  vec3 w=o+v*t,s=w+n*.02;float sun=1.;
  for(int i=0;i<14;i++){vec3 k=s;k.yz=b*k.yz;k.xz=a*k.xz;float h=shape(k,2);sun=min(sun,sat(h*10.+.42));s+=L*max(h,.03);}
  float open=sat(shape(q+(a*vec2(0)).xyx*0.+normalize(q)*.12,3)*9.),grit=fbm(q*19.+SEED,5),vein=smoothstep(.6,.9,ridge(q*5.+SEED*3.,5));
  vec3 stone=C[0]*(.22+.95*grit*grit*1.7);stone=mix(stone,C[1]*(.6+.5*grit),ICE*smoothstep(.3,.62,fbm(q*3.+9.,4)+.25*vein));stone*=1.-.35*vein*(1.-ICE);
  float day=sat(dot(n,L)),rim=pow(1.-sat(n.z),3.);stone*=mix(1.,.55,smoothstep(.35,.0,open));
  c=vec4(stone*(day*sun*2.7*vec3(1.08,1.,.9)+vec3(.075,.095,.13)*(.35+.65*open)*(.6+.4*n.y)+rim*sat(dot(n,vec3(-L.x,.2,0.)))*vec3(.05,.10,.17)*2.)+C[1]*ICE*pow(sat(dot(reflect(v,n),L)),24.)*day*sun*.7,1.);
  return c;
}`;
