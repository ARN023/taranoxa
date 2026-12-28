// The sky and everything that shines in it.
export const cosmos = `
#define DENSITY P[0]
#define DUST P[1]
#define BAND P[2]
#define STARS P[3]
#define DRIFT P[4]
#define SCALE P[5]
float cloudAt(vec2 p,out vec3 w){
  vec3 q=vec3(p*.92*SCALE+SEED*3.7,SEED*.61+T*DRIFT*.4);
  w=fbm3(q*1.15,4)-.5;
  vec3 r=q+vec3(w.xy*.86,0.);float big=fbm(r*1.25+vec3(0,0,T*DRIFT),7),torn=fbm(r*4.6+w.yzx*2.2+9.,5);
  return big+.30*(torn-.5)*smoothstep(.3,.62,big)+.16*(ridge(r*2.1+4.,5)-.42);
}
vec4 plate(vec2 p){
  float px=1./uFrame.z;
  vec3 w,w2;float n=cloudAt(p,w);
  // Light comes from inside the cloud, so edges facing it glow and far sides fall dark.
  vec2 L=normalize(vec2(.62,.78));float shade=n-cloudAt(p+L*.055/SCALE,w2);
  float body=pow(smoothstep(.43,.84,n),1.35),lit=sat(.36+shade*4.6);
  float along=dot(p,normalize(vec2(.52,-.85))),across=dot(p,normalize(vec2(.85,.52)));
  float river=BAND*exp(-pow((across+.34*w.x+.05*sin(along*2.1))/.30,2.));
  float rift=.45*ridge(vec3(p*2.7*SCALE+w.xy*1.7+11.,SEED),6)+.62*fbm(vec3(p*4.4*SCALE+w.yz*2.4+5.,SEED),6);
  float dust=DUST*(smoothstep(.5,.78,rift)*.7+river*pow(smoothstep(.40,.72,rift),1.3)*2.6*exp(-pow((across+.34*w.x)/.17,2.)));
  float mixing=smoothstep(.34,.64,fbm(vec3(p*.75*SCALE+7.,SEED*1.3),4)+w.z*.35);
  vec3 gas=mix(C[1],C[2],mixing);
  vec3 col=C[0]*(.75+.5*n);
  col+=gas*body*(.16+1.05*lit*lit)*DENSITY;
  // Thin bright filaments where fronts meet.
  float front=pow(sat(ridge(vec3(p*2.6*SCALE+w.xy*2.1,SEED*2.+T*DRIFT),6)*1.25),5.);
  col+=C[3]*front*body*.24*DENSITY*(.3+lit);
  vec3 veil=exp(-dust*vec3(1.15,1.55,2.1));
  vec3 unresolved=mix(C[2]*1.15+.06,mix(C[1]*2.2,C[3],.45),sat(.5+w.x*2.6))*river*(.05+1.05*pow(fbm(vec3(p*6.5*SCALE+w.xy*2.,SEED),6),2.2)*2.1);
  col=(col+unresolved*.55)*veil;
  float crowd=1.+river*2.6;
  vec3 far=starfield(p+13.,64.,1.-.26*sat(STARS)*min(crowd*.62,1.9),px*.8+.0006,.4)*.34*crowd+starfield(p+31.,112.,1.-.5*sat(river),px*.72+.0004,.2)*.16*river
    +starfield(p+vec2(4.7,1.9),27.,1.-.15*STARS,px*.95+.0008,.6)*.6;
  vec3 near=starfield(p+vec2(1.7,8.2),9.,1.-.11*STARS,px*1.15+.0011,.7)*1.1;
  col+=far*mix(veil,vec3(1),.25)*(1.-.55*body*DENSITY)+near;
  // A handful of stars are bright enough to flare in the lens.
  vec2 g=p*1.9+SEED*1.31,i=floor(g);
  for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 c=i+vec2(a,b);vec3 h=hash3(c+SEED*3.1);if(h.z<1.-.13*STARS)continue;
    vec2 d=(g-c-.15-.7*h.xy)/1.9;float r=length(d),m=(h.z-.7)*2.4;vec3 tint=heat(hash1(c+7.));
    float flare=exp(-abs(d.x)*420.)*exp(-abs(d.y)*46.)+exp(-abs(d.y)*420.)*exp(-abs(d.x)*46.);
    col+=tint*m*(1.5*exp(-r*r/(px*px*3.+.000005))+.0006/(r*r*90.+.010)*smoothstep(.26,.05,r)+.26*flare);}
  return vec4(col,1.);
}`;

export const galaxy = `
#define TILT P[0]
#define SPIN P[1]
#define ARMS P[2]
#define WIND P[3]
#define DUST P[4]
#define DENSITY P[5]
#define CORE P[6]
#define BAR P[7]
vec4 plate(vec2 p){
  float px=1./uFrame.z,ct=max(cos(TILT),.045),st=sin(TILT);
  vec3 col=vec3(0),through=vec3(1);
  const int steps=18;float H=.085,jitter=dither();
  // Walk through the disc from the near face to the far one, adding light and losing it.
  for(int k=0;k<steps;k++){
    float h=H*(1.-2.*(float(k)+jitter)/float(steps));
    float s=(h+p.y*st)/ct;vec2 q=p*(1.-.13*clamp(s,-1.4,1.4));
    s=(h+q.y*st)/ct;
    vec2 d=vec2(q.x,q.y*ct+s*st);float r=length(d);
    if(r>1.12)continue;
    float th=atan(d.y,d.x),a=SPIN*.35;vec2 e=rot(a)*d;
    vec3 flow=N4(vec3(e*2.4,SEED)).rgb-.5,fine=fbm3(vec3(e*7.+flow.xy*1.1,SEED*2.),5);
    float phase=ARMS*(th+a+WIND*log(r+.035))+(flow.x*2.1+(fine.x-.5)*2.3);
    float wave=.5+.5*cos(phase),arm=pow(wave,3.1),spur=pow(.5+.5*cos(phase*2.+1.1+flow.y*3.),5.)*.4;
    float rim=smoothstep(1.03,.62,r+.16*flow.z),disc=exp(-r*3.4)*rim,outer=exp(-r*1.75)*rim*smoothstep(.05,.24,r);
    float thick=exp(-abs(h)/(.018+.026*exp(-r*4.))),thin=exp(-abs(h)/.011);
    // Old stars everywhere, young ones in clumps along the arms.
    vec3 em=C[0]*disc*1.05*thick*(.6+.7*fine.y);
    float clump=pow(fine.z*1.35,3.)*1.9+knots(e*24.+flow.xy*1.5,.5)*1.5+knots(e*52.+flow.yz*2.,.45)*1.1;
    em+=C[1]*outer*(arm+spur)*clump*3.3*thin*DENSITY;
    em+=mix(C[1],vec3(1),.5)*outer*arm*.42*thin*DENSITY;
    // Pink clouds of hydrogen sit where stars are being born.
    float birth=knots(e*17.+flow.zx*2.+4.,.34)*(.35+.9*fine.y)*smoothstep(.45,.85,wave)*smoothstep(.12,.26,r);
    em+=C[3]*birth*outer*4.2*thin*DENSITY;
    float angle=th+a+WIND*log(.18),bar=exp(-pow(length(vec2(dot(d,vec2(cos(angle),-sin(angle)))*.9,dot(d,vec2(sin(angle),cos(angle)))*3.4))/.17,2.))*BAR;
    em+=C[2]*(bar*.95+CORE*2.1*exp(-r*r*170.)+CORE*.62*exp(-r*11.))*exp(-abs(h)/(.03+.05*exp(-r*9.)));
    // Dust hugs the inner edge of each arm and reddens what lies behind it.
    float lane=pow(.5+.5*cos(phase+.95),5.)*(.35+1.5*pow(ridge(vec3(e*5.2+flow.xy*1.6,SEED+9.),5),1.6))+.34*pow(ridge(vec3(e*9.,SEED+2.),4),2.);
    float soot=DUST*lane*thin*smoothstep(.03,.13,r)*rim*exp(-r*.5)*1.5;
    col+=through*em*(2.*H/float(steps))*11.;
    through*=exp(-soot*vec3(.62,.92,1.32)*(2.*H/float(steps))*165./max(ct,.35));
  }
  // Single stars resolve on top of the glow.
  vec2 flat_=vec2(p.x,p.y/ct);float r=length(flat_);vec2 e=rot(SPIN*.35)*flat_;
  float lum=dot(col,vec3(.3,.5,.2));
  vec3 grain=starfield(e+3.,120.,.35,px*.7+.0005,.2)*.55+starfield(e+7.,52.,.62,px*.85+.0007,.4)*.7;
  col+=grain*sat(lum*2.4+.02)*smoothstep(1.12,.5,r)*through;
  float halo=exp(-length(vec2(p.x,p.y/(ct*.55+.45)))*3.1);
  col+=mix(C[0],C[1],.35)*halo*.05;
  float alpha=sat(1.-dot(through,vec3(.333)))*smoothstep(1.15,.8,r);
  return vec4(col*1.15,alpha);
}`;

export const star = `
#define SPIN P[0]
#define ACTIVITY P[1]
#define CORONA P[2]
#define HEAT P[3]
#define GRAIN P[4]
vec3 fire(float t){t=max(t,0.);vec3 a=C[0],b=C[1],deep=a*vec3(.62,.22,.08);return deep*(.05+.55*t)+a*vec3(1.,.62,.36)*pow(t,1.9)*.95+b*pow(t,4.2)*.62+vec3(1.)*pow(t,9.)*.10;}
vec4 plate(vec2 p){
  float r=length(p),px=1./uFrame.z;vec4 c=vec4(0);vec2 dir=p/max(r,1e-4);
  if(r<1.){
    float z=sqrt(1.-r*r);vec3 n=vec3(p,z);n.xz=rot(SPIN)*n.xz;
    vec3 drift=vec3(0,0,T*.035),w=fbm3(n*3.1+drift+SEED,4)-.5;
    // Convection: bright rising cells with dark lanes, on two scales.
    float cells=1.-ridge(n*(21.*GRAIN+1.)+w*3.4+drift*3.,5),big=fbm(n*4.6+w*1.9+SEED,6);
    float fibre=ridge(n*8.5+w*5.2+drift,6);
    float t=.30+.55*cells*.9+.62*(big-.38)+.30*(fibre-.42);
    float belt=exp(-pow((abs(n.y)-.34)/.2,2.)),spot=smoothstep(.63,.74,fbm(n*3.3+SEED*2.7,5)+.09*belt)*belt*ACTIVITY*1.4;
    float ring=smoothstep(.55,.66,fbm(n*3.3+SEED*2.7,5)+.09*belt)*belt*ACTIVITY;
    t+=ring*.32*(1.-sat(spot));t*=1.-.82*sat(spot);
    float limb=pow(z,.42);t*=mix(.52,1.06,limb);t+=(1.-z)*.18*fibre*ACTIVITY;
    vec3 col=fire(t*1.12);
    col=mix(col,(vec3(1.05,.9,.74)*(.34+.52*t+.5*pow(big,2.)))*mix(vec3(1),C[1],.3)*limb*.92,smoothstep(.45,1.,HEAT));
    float edge=smoothstep(1.,1.-px*2.,r);
    c=vec4(col*edge,edge);
  }
  // Loops of plasma stand on the limb and lean with the field.
  float h=r-1.;
  if(h>-.03&&h<2.){
    float a=atan(dir.y,dir.x);vec3 q=vec3(dir*2.6,SEED);
    float site=smoothstep(.56,.72,N(q*1.4))*ACTIVITY,bent=h*7.+N(vec3(dir*6.,T*.05))*1.3;
    float loop=pow(ridge(vec3(dir*(5.+h*2.),bent-T*.06),5),2.4)*exp(-max(h,0.)*(8.5-3.*site))*site*smoothstep(-.03,.012,h);
    c.rgb+=(C[0]*C[0]*3.4+C[0]*.7)*loop*(1.-c.a*.6);
    float skin=exp(-abs(h)*64.);c.rgb+=C[0]*vec3(1.,.7,.5)*skin*.42;
    // The corona thins outward in rays. Three turns of noise keep it from repeating.
    if(h>0.){
      float ray=fbm(vec3(dir*3.4,SEED+log(r)*.9-T*.02),5),hair=ridge(vec3(dir*9.,SEED+log(r)*1.6-T*.03),4);
      float glow=exp(-h*3.1)*.62+.14/(1.+h*h*9.);
      c.rgb+=mix(C[0],C[1],.35)*CORONA*glow*(.32+1.7*pow(ray,2.6)*2.+.55*pow(hair,3.)*exp(-h*1.2))*smoothstep(1.95,.5,h)*.30;
    }
  }
  return c;
}`;

export const hole = `
#define TILT P[0]
#define SPIN P[1]
#define DENSITY P[2]
vec4 plate(vec2 p){
  // Light is followed backwards past the hole. Its path bends, so the far side of the
  // disc rises over the shadow and folds under it.
  vec3 pos=vec3(p*2.7,-15.),vel=vec3(p*.02,1.);vel=normalize(vel);
  mat2 lean=rot(-TILT);pos.yz=lean*pos.yz;vel.yz=lean*vel.yz;
  vec3 ang=cross(pos,vel);float h2=dot(ang,ang);
  vec3 col=vec3(0);float through=1.,shadow=0.;int seen=0;
  for(int i=0;i<110;i++){
    float r2=dot(pos,pos),r=sqrt(r2);
    if(r<.98){shadow=1.;break;}
    if(r>17.&&dot(pos,vel)>0.)break;
    float dt=clamp(r*.085,.035,.9);
    vel+=-1.5*h2*pos/(r2*r2*r)*dt;vec3 next=pos+vel*dt;
    if(pos.y*next.y<0.){
      float k=pos.y/(pos.y-next.y);vec3 hit=mix(pos,next,k);float q=length(hit.xz);
      if(q>2.35&&q<7.4&&seen++<2){
        float a=atan(hit.z,hit.x),speed=SPIN*2.2/pow(q,1.5);vec2 e=rot(speed*3.)*hit.xz;
        float bands=fbm(vec3(q*3.1,a*0.+SEED,2.),4),gas=fbm(vec3(e*1.25,SEED+q*.3),5),streak=ridge(vec3(q*5.2,e*.35),4);
        float fall=smoothstep(2.35,2.75,q)*smoothstep(7.4,3.6,q),temp=pow(2.7/q,1.15);
        // The side turning toward us is brighter and bluer.
        float toward=dot(normalize(vec3(-hit.z,0.,hit.x)),-normalize(vel)),boost=pow(1.+.36*toward*pow(2.6/q,.5),3.);
        float d=fall*(.28+1.3*gas*bands*1.6+.8*pow(streak,2.))*DENSITY;
        vec3 hue=mix(C[0]*C[0]*1.2,C[1],sat(temp*1.05*boost*.62));
        col+=through*hue*d*temp*boost*.86;through*=exp(-d*1.9);
      }
    }
    pos=next;
  }
  float b=length(p*2.7),ring=exp(-pow((b-2.62)/.055,2.));
  col+=C[1]*ring*.75*(1.-.5*shadow)*through;
  col+=C[0]*exp(-abs(b-3.4)*.75)*.035*(1.-shadow);
  float a=max(shadow,sat(1.-through));
  return vec4(col,a);
}`;
