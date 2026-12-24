import {noiseField} from './fields.js';

// Generate a seamless longitude atlas. The relief is illustrative, not survey data.
export function atlas(type,seed){
  const width=1024,height=512;
  const bytes=new Uint8ClampedArray(width*height*4);
  const {random,fbm}=noiseField(seed);
  const rock=type==='crater';
  const relief=new Float32Array(width*height);
  if(rock)for(let j=0;j<8300;j++){
    const x=random()*width,y=random()*height,r=1+random()**5*(j<58?33:5);
    const stretch=1/Math.max(.36,Math.sin(Math.PI*y/height));
    const depth=12+random()*42;
    for(let v=Math.max(0,Math.floor(y-r*1.5));v<Math.min(height,y+r*1.5);v++)
      for(let u=Math.floor(x-r*1.5*stretch);u<x+r*1.5*stretch;u++){
        const dx=(u-x)/stretch/r,dy=(v-y)/r,d=Math.sqrt(dx*dx+dy*dy);
        if(d>1.45)continue;
        const rim=Math.exp(-((d-1)**2)*47);
        relief[v*width+(u&1023)]+=depth*(rim*(.72+.44*dx)-Math.max(0,1-d*d)*(.47+dx*1.28));
      }
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const v=y/height,a=x/width*Math.PI*2,lat=Math.sin(Math.PI*v);
    const u=lat*Math.cos(a),w=lat*Math.sin(a),i=y*width+x;
    // Blend three projections to keep the equator as detailed as the poles.
    const h=Math.cos(v*Math.PI),X=u*2.55,Y=w*2.55,Z=h*2.55;
    const project=(s,n)=>fbm(s*X,s*Y,n)*h*h+fbm(s*X+41,s*Z,n)*w*w+fbm(s*Z,s*Y+17,n)*u*u;
    const f=project(1,8),g=project(8,5),n=random();
    const k=i*4;
    if(rock){
      const basin=Math.max(0,Math.min(1,(.448-f-.13*(g-.5))*14));
      const t=167+70*(f-.5)+112*(g-.5)+23*(n-.5)-basin*61+relief[i]*(1-.55*basin);
      bytes[k]=t*1.03;bytes[k+1]=t;bytes[k+2]=t*.962+basin*6;
    }else{
      const land=f+.12*(g-.5),ice=Math.max(0,1-lat*3);
      const cloud=Math.max(ice,Math.min(.91,Math.max(0,(fbm(X*2.4+g+Y,Z*4+f+Y*.65,7)-.515)*4.9)));
      const dry=fbm(X*2+2,Z*2,4);
      const base=land<.5?[13,50+g*24,92+g*52]:[52+125*dry,82+74*g,58+44*dry];
      for(let c=0;c<3;c++)bytes[k+c]=base[c]*(1-cloud)+cloud*244;
    }
    bytes[k+3]=255;
  }
  return new Uint8Array(bytes.buffer);
}

// All shader code is built in. The scene can only select a validated texture.
export function finishLight(material,type){
  const effect={
    dermis:'outgoingLight+=diffuseColor.rgb*vec3( .34,.18,.14)*(.16+rim); vec2 blush=(vec2(abs(vMapUv.x-.5),vMapUv.y)-vec2(.177,.51))*vec2(22.,9.); outgoingLight*=mix(vec3(1.),vec3(1.15,.70,.65),exp(-dot(blush,blush)));',
    filament:'vec2 f=vMapUv; float wave=sin(6.283*f.y); float strand=sin(136.*f.x+2.6*wave)*sin(81.*f.x+wave); float silk=pow(max(0.,cos(6.283*(f.y-.31)+.22*sin(15.*f.x))),8.); outgoingLight*=.93+.19*strand; outgoingLight+=vec3(.20,.115,.083)*(rim*(.5+diffuseColor.r)+silk*(.23+.18*strand));',
    celHair:'vec2 q=vMapUv; float f=q.x; float u=q.y; float band=f+.038*sin(6.283*u)+.014*cos(27.*u); float streak=smoothstep(.88,.96,cos(48.*u+f*3.)); float shine=(1.-smoothstep(.025,.055,abs(band-.43)))*(.36+.23*cos(19.*u)+.21*streak); float shade=.39+.73*smoothstep(-.23,-.05,dot(normal,normalize(vec3(-.6,.78,.48)))); outgoingLight=diffuse*shade*(1.+.95*f+.33*streak)+vec3(.153,.085,.136)*shine+vec3(.085,.052,.105)*rim+vec3(.066,.017,.039)*f*f; outgoingLight*=.45+.55*smoothstep(.0,.11,min(u,1.-u));',
    plasma:'float field=texture2D(map,vMapUv).r; outgoingLight=mix(vec3(1.05,.043,.003),vec3(3.8,1.86,.36),smoothstep(.14,.96,field))*(1.-.35*rim);',
    strata:'outgoingLight+=vec3(.54,.32,.14)*pow(rim,1.8)*(.07+length(outgoingLight));',
    frost:'outgoingLight+=vec3(.075,.18,.26)*(.12+rim)+vec3(.36,.53,.71)*pow(rim,4.0);',
    brushed:'vec3 refAxis=reflect(-normalize(vViewPosition),normal); float strip=pow(max(0.,dot(refAxis,normalize(vec3(-.55,.7,.38)))),18.); outgoingLight+=vec3(.34,.21,.106)*rim+vec3(.73,.55,.3)*strip+vec3(.16,.18,.21)*smoothstep(.76,1.,refAxis.x);',
    oceanic:'outgoingLight+=vec3(.10,.38,.94)*(rim*rim*1.6+rim*.32);'
  }[type];
  if(!effect)return material;
  material.customProgramCacheKey=()=>type;
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      '{ float rim=pow(1.0-clamp(dot(normalize(vViewPosition),normal),0.0,1.0),2.2); '+effect+' }\n#include <opaque_fragment>');
  };
  return material;
}

