// Coherent seeded value noise shared by the Canvas sky and Three textures.
export function noiseField(seed){
  let state=(seed|0)^0x6bc1;
  const random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  const data=Float32Array.from({length:65536},random);
  const at=(x,y)=>data[(x&255)+((y&255)<<8)];
  const noise=(x,y)=>{
    const i=Math.floor(x),j=Math.floor(y);
    x-=i;y-=j;x*=x*(3-2*x);y*=y*(3-2*y);
    return (at(i,j)*(1-x)+at(i+1,j)*x)*(1-y)+(at(i,j+1)*(1-x)+at(i+1,j+1)*x)*y;
  };
  const fbm=(x,y,n=7)=>{
    let v=0,g=.492;
    for(let i=0;i<n;i++){
      v+=noise(x,y)*g;
      const u=x*1.72+y*1.19+4;
      y=y*1.72-x*1.19+3;x=u;g*=.516;
    }
    return v;
  };
  return {random,noise,fbm};
}

const skies=new Map();
export function nebula(ctx,{seed,color}){
  const key=seed+color;
  let canvas=skies.get(key);
  if(!canvas){
    const {random,fbm}=noiseField(seed);
    const w=1280,h=720;
    canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const g=canvas.getContext('2d'),img=g.createImageData(w,h);
    const tint=[1,3,5].map(p=>parseInt(color.slice(p,p+2),16));
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=(x-640)/720,v=(y-360)/720;
      const bend=fbm(u*3,v*3,4)-.5;
      const lane=u+.38*v+.19*bend;
      const density=Math.max(0,fbm(u*9+2*bend,7*v+3*bend)-.29);
      const cloud=Math.exp(-lane*lane*33)*density*density*2.4;
      const haze=Math.exp(-6*u*u-4*v*v)*.116;
      const k=4*(y*w+x),d=random()*1.8;
      for(let c=0;c<3;c++)img.data[k+c]=1+d+tint[c]*(cloud+haze);
      img.data[k+3]=255;
    }
    g.putImageData(img,0,0);
    for(let i=0;i<4600;i++){
      const x=random()*w,y=random()*h,r=.16+random()**11*.74;
      g.fillStyle=i%4?'#c3dfef':'#ffdb9d';g.globalAlpha=.08+random()**4*.73;
      if(i%57===0){
        g.shadowBlur=4;g.shadowColor=g.fillStyle;
        g.fillRect(x-1.4,y,3,.25);g.fillRect(x,y-1.4,.25,3);
      }
      g.beginPath();g.arc(x,y,r,0,6.284);g.fill();g.shadowBlur=0;
    }
    if(skies.size>=2)skies.delete(skies.keys().next().value);
    skies.set(key,canvas);
  }
  ctx.drawImage(canvas,0,0);
}

