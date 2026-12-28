// Things people build.
export const probe=`
#define YAW P[0]
#define PITCH P[1]
#define OPEN P[2]
#define SUN P[3]
vec3 inside(vec3 v){v.yz=rot(-PITCH)*v.yz;v.xz=rot(YAW)*v.xz;return v;}
vec3 outside(vec3 v){v.xz=rot(-YAW)*v.xz;v.yz=rot(PITCH)*v.yz;return v;}
float disc(vec3 p,float r,float h,float k){vec2 d=abs(vec2(length(p.xy),p.z))-vec2(r-k,h-k);return min(max(d.x,d.y),0.)+length(max(d,0.))-k;}
float boxy(vec3 p,vec3 b,float k){vec3 d=abs(p)-b+k;return min(max(d.x,max(d.y,d.z)),0.)+length(max(d,0.))-k;}
const vec3 dishAt=vec3(0.,.10,.72);
vec3 lidSpace(vec3 p){vec3 h=dishAt+vec3(0.,.60,.115);p-=h;p.yz=rot(-OPEN*2.05)*p.yz;return p+vec3(0.,.60,-.03);}
vec2 least(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec2 form(vec3 p){
  vec3 b=p-vec3(0.,.02,-.16);float R=.84,d=length(b)-R;
  // Panel seams are cut into the scorched shell.
  float lat=asin(clamp(b.y/max(length(b),.01),-1.,1.)),lon=atan(b.x,b.z);if(d<.05)d+=.006*(smoothstep(.022,.0,abs(fract(lat*2.55+.5)-.5)*.39)+smoothstep(.022,.0,abs(fract(lon*1.6)-.5)*.62*cos(lat)));
  vec2 m=vec2(d,1.);
  float skirt=max(length((p-vec3(0.,-.52,.08))*vec3(1.,1.18,1.))-.72,p.y+.17);if(skirt<.08)skirt-=.018*(ridge(p*3.1+SEED,2)-.4);m=least(m,vec2(skirt*.8,4.));
  vec3 q=p-dishAt;m=least(m,vec2(disc(q,.60,.095,.02),2.));
  float ringd=length(vec2(length(q.xy)-.60,q.z-.055))-.042;m=least(m,vec2(ringd,3.));
  m=least(m,vec2(boxy(q-vec3(0.,.0,-.02),vec3(.78,.20,.05),.02),6.));
  vec3 l=lidSpace(p);m=least(m,vec2(disc(l,.585,.030,.012),5.));m=least(m,vec2(length(vec2(length(l.xy)-.50,l.z-.032))-.014,3.));
  // The hinge and two arms that carry the lid.
  vec3 h=p-(dishAt+vec3(0.,.60,.09));h.x=abs(h.x)-.17;m=least(m,vec2(max(length(h.yz)-.050,abs(h.x)-.055),3.));
  vec3 k=p-vec3(0.,-.17,.08);m=least(m,vec2(length(vec2(length(k.xz)-.70,k.y))-.035,3.));
  vec3 g=p-vec3(-.70,.40,.28);m=least(m,vec2(length(g)-.115,3.));m=least(m,vec2(length(g-normalize(vec3(-.6,.4,.7))*.06)-.082,7.));
  return m;
}
vec3 around(vec3 r,vec3 L){
  // Black sky, a blue planet below and one hard sun: what metal in orbit reflects.
  float below=smoothstep(.05,-.75,r.y+.25*r.x);vec3 c=vec3(.006,.009,.018)+C[3]*below*(.20+.16*N(r*5.))+vec3(.03,.06,.12)*exp(-pow((r.y+.05)/.11,2.));
  float s=sat(dot(r,L));return c+vec3(1.,.93,.82)*(pow(s,210.)*7.+pow(s,20.)*.30+pow(s,4.)*.035);
}
vec4 plate(vec2 p){
  if(length(p)>2.05)return vec4(0);
  float px=1./uFrame.z;vec3 o=inside(vec3(p,2.4)),v=inside(vec3(0,0,-1)),L=normalize(vec3(sin(SUN),.62,cos(SUN)*.8)),Lb=inside(L);
  float t=.7;vec2 m=vec2(1.);bool hit=false;vec3 q=o;
  for(int i=0;i<72;i++){q=o+v*t;m=form(q);if(m.x<px*.6+.0004){hit=true;break;}t+=m.x*.85;if(t>4.2)break;}
  if(!hit)return vec4(0);
  float e=max(px*.8,.0014);
  #define FINE(v) form(v).x
  NORMAL(FINE,q,e)
  vec3 n=normal_;
  float id=m.y,rough=.5,metal=1.;vec3 base=vec3(.5);float wear=fbm(q*5.+SEED,6),scratch=pow(N(vec3(q.x*70.+q.y*9.,q.y*4.,q.z*8.)),4.),glow=0.;
  if(id<1.5){base=C[0]*(.30+1.0*wear)*mix(1.,.5,smoothstep(.55,.8,fbm(q*2.2+7.,5)));base=mix(base,vec3(.045,.035,.03),smoothstep(.50,.85,ridge(q*3.3+2.,5))*.55);rough=.62;metal=.25;n=normalize(n+.10*(fbm3(q*16.,4)-.5));}
  else if(id<2.5){
    vec3 d=q-dishAt;base=vec3(.055,.060,.068)*(.7+.6*wear);rough=.34;metal=.85;n=normalize(n+.03*(fbm3(q*30.,3)-.5));
    if(d.z>.07){float best=9.;vec2 at=vec2(0);float R=.13;
      for(int i=0;i<7;i++){float a=float(i)*1.047+.35;vec2 c=i==6?vec2(.02,-.02):vec2(cos(a),sin(a))*.355;float r=i==6?.155:.115;float x=length(d.xy-c)/r;if(x<best){best=x;at=(d.xy-c)/r;R=r;}}
      // Sample wells: a bright lip, a dark floor and dry specimens.
      if(best<1.12){float lip=smoothstep(.10,.0,abs(best-1.));if(best<1.){vec2 dir=at/max(best,.01);float wall=smoothstep(.78,1.,best);n=normalize(vec3(-dir*wall*1.2,1.));base=mix(vec3(.018,.019,.022),vec3(.10,.10,.105),wall);rough=.5;
          vec2 g=rot(1.1)*at*3.6,i=floor(g);vec3 h=hash3(i+floor(d.xy*0.)+R*77.);vec2 w=rot(h.z*6.)*(fract(g)-.3-.4*h.xy);float bug=smoothstep(.20,.13,length(w*vec2(1.,2.1)))*step(.42,h.x)*step(best,.74);base=mix(base,vec3(.42,.25,.10)*(.6+.8*h.y),bug);metal=mix(metal,0.,bug);}
        base=mix(base,vec3(.62,.58,.50),lip);}
      else{float seam=smoothstep(.006,.002,abs(length(d.xy)-.52));base*=1.-.6*seam;}
    }
  }
  else if(id<3.5){base=vec3(.56,.55,.53)*(.75+.4*wear);rough=.24;
    vec3 d=q-dishAt;float a=atan(d.y,d.x)*14./(2.*PI),c=(fract(a)-.5)*2.*PI/14.*.60,r=length(d.xy)-.60;float bolt=length(vec2(c,r));if(d.z>.05&&bolt<.026&&abs(r)<.04){base=vec3(.75);n=normalize(vec3(vec2(c,r)*14.,1.));base*=.35+.65*smoothstep(.003,.007,abs(c*.8+r*.5));}}
  else if(id<4.5){
    // Crinkled foil: every facet is a small mirror pointing its own way.
    vec3 g=q*11.5+1.9*(fbm3(q*4.,3)-.5),i=floor(g);float f1=9.,f2=9.;vec3 who=vec3(0);for(int k=0;k<27;k++){vec3 c=vec3(k%3,(k/3)%3,k/9)-1.;vec4 h=N4((i+c)*3.7+.5);vec3 w=c+h.xyz-fract(g);float d=dot(w,w);if(d<f1){f2=f1;f1=d;who=i+c;}else f2=min(f2,d);}
    vec4 h=N4(who*5.3+1.5);vec3 crumple=fbm3(q*9.+4.,4)-.5;n=normalize(n+(h.xyz-.5)*1.05+crumple*1.1);base=C[1]*vec3(1.,.82,.62)*(.45+.95*h.w*h.w);float crease=smoothstep(.05,.0,sqrt(f2)-sqrt(f1));base*=1.+.35*crease;rough=.16;}
  else if(id<5.5){vec3 l=lidSpace(q);float r=length(l.xy);base=vec3(.21,.215,.225)*(.65+.65*wear);rough=.30;n=normalize(n+vec3(-l.y,l.x,0.)/max(r,.05)*.10*(N(vec3(r*150.,1.,SEED))-.5));base*=1.-.5*smoothstep(.006,.002,abs(r-.40));if(l.z>.0&&abs(l.x)<.155&&abs(l.y)<.052){base=vec3(.030);metal=0.;rough=.8;}}
  else if(id<6.5){base=vec3(.085,.105,.14)*(.7+.6*wear);rough=.42;vec3 d=q-dishAt;vec2 b=abs(d.xy)-vec2(.70,.12);if(length(b)<.036){base=vec3(.6);n=normalize(vec3(b*12.,1.));base*=.4+.6*smoothstep(.003,.008,abs(b.x));}}
  else{base=vec3(.01,.02,.03);rough=.05;}
  vec3 w=outside(n),view=vec3(0,0,1),r=reflect(-view,w);
  float open=1.;for(int i=1;i<5;i++){float h=.05*float(i);open-=max(0.,h-form(q+n*h).x)*(2.2/float(i));}open=sat(open);
  float sun=1.,g=.03;for(int i=0;i<18;i++){float h=form(q+n*.01+Lb*g).x;sun=min(sun,sat(h*11./g+.0));g+=clamp(h,.02,.16);if(g>1.9)break;}
  float ndl=sat(dot(w,L)),fres=pow(1.-sat(w.z),5.);
  vec3 blurred=mix(around(r,L),around(normalize(r+w*.7),L)*.55+vec3(.02),sat(rough*1.5));
  vec3 spec=blurred*mix(vec3(.05),base*1.6,metal)*(1.+fres*2.)*mix(.25,1.,sun);
  vec3 col=base*(1.-metal*.72)*(ndl*sun*1.35*vec3(1.08,1.,.88)+vec3(.012,.018,.030)+C[3]*.10*sat(-w.y*.7+.2))+spec*.95;
  col+=base*metal*ndl*sun*.42+vec3(.75)*scratch*.05*ndl*sun*metal;col*=mix(.35,1.,open);
  col+=C[3]*pow(1.-sat(w.z),3.)*.18*sat(.35-w.y);
  return vec4(col,1.);
}`;

export const dish=`
#define TILT P[0]
#define WATER P[1]
#define RIPPLE P[2]
vec4 plate(vec2 p){
  float ct=cos(TILT),st=sin(TILT),px=1./uFrame.z;vec2 L=normalize(vec2(-.6,.8));vec4 c=vec4(0);
  vec2 low=vec2(p.x,(p.y+.055*st)/ct),top=vec2(p.x,(p.y-.055*st)/ct);float a=length(low),b=length(top),w=px*1.6/ct;
  float sh=smoothstep(1.10,.9,length(vec2(p.x-.02,(p.y+.12*st)/ct)));c=vec4(0,0,0,sh*.45);
  if(a<1.){
    float ring=0.;for(int i=0;i<3;i++){vec2 o=vec2(.32*sin(float(i)*2.4+SEED),.30*cos(float(i)*1.9+SEED));ring+=sin(length(low-o)*46.-T*3.2)*exp(-length(low-o)*4.2);}
    vec3 f=fbm3(vec3(low*3.,SEED+T*.08),4)-.5;float web=pow(1.-abs(2.*V(vec3(low*3.4+f.xy*2.,T*.25))-1.),2.6);
    float glare=smoothstep(.55,.0,abs(dot(low,normalize(vec2(.8,.6)))-.22+.05*f.x))*.35;
    vec3 col=C[0]*(.05+.16*WATER*sat(.5+dot(low,L)*.6))+C[0]*web*WATER*.055+C[0]*ring*RIPPLE*WATER*.05+C[1]*glare*.06;
    c=over(vec4(max(col,0.),.42+.18*WATER)*smoothstep(1.,1.-w*2.,a),c);
    float edge=line(a-.94+.004*f.x,.010,w);c.rgb+=C[1]*edge*WATER*(.05+.32*pow(sat(dot(normalize(low),L)),2.));
  }
  // The glass wall shows as two rims joined by a clear band.
  float band=step(b,1.)*step(1.,a)+step(a,1.)*step(1.,b);c=over(vec4(C[0]*band*.10,band*.22),c);
  for(int k=0;k<2;k++){vec2 q=k==0?low:top;float r=length(q),lit=.10+.95*pow(sat(dot(q/max(r,.01),L)),3.)+.30*pow(sat(-dot(q/max(r,.01),L)),6.);c.rgb+=(C[0]*.7+C[1]*.3)*(line(r-1.,.010,w)*.85+line(r-.975,.004,w)*.5)*lit*(k==0?.55:1.);c.a=max(c.a,line(r-1.,.010,w)*.6);}
  return c;
}`;
