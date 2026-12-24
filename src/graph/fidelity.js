import * as T from 'three';

// Analytic sky, two broad studio softboxes and a dark bounce card.
// A single prefiltered probe per context, no network access or per-frame capture.
export function lightProbe(renderer){
  const data=new Float32Array(128*64*4);
  for(let i=0;i<128*64;i++){
    const a=(i%128+.5)*Math.PI/64,b=((i>>7)+.5)*Math.PI/64;
    const h=-Math.cos(b),s=Math.sin(b);
    const strip=Math.pow(Math.max(0,s*Math.cos(a-.6)*.91+h*.415),26);
    const rim=Math.pow(Math.max(0,s*Math.sin(a)*.98+h*.19),58);
    const light=.055+.42*Math.max(h,0)+.2*Math.exp(-80*(h-.03)**2);
    data.set([light+strip*7+rim*3,light+strip*6+rim*4,light*1.22+strip*5+rim*6,1],i*4);
  }
  const sky=new T.DataTexture(data,128,64,T.RGBAFormat,T.FloatType);
  sky.mapping=T.EquirectangularReflectionMapping;
  sky.needsUpdate=true;
  const gen=new T.PMREMGenerator(renderer);
  try{return gen.fromEquirectangular(sky)}finally{sky.dispose();gen.dispose()}
}

// One scalloped, tiered crown reused across wind-driven trees.
export function crown(){
  const points=[],indices=[],uv=[],n=18;
  for(let j=0;j<=9;j++)for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n+j*.12,v=j/9;
    const fold=Math.sin(7*a+j*.73);
    const r=(1-v)*(.91+.16*fold+.12*Math.cos(3*a))*(j%3===1?.76:1);
    points.push(Math.sin(a)*r,v-.5+fold*.065*(1-v),Math.cos(a)*r);
    uv.push(i/n,v);
    const k=j*n+i,l=j*n+(i+1)%n;
    if(j<9)indices.push(k,l,k+n,l,l+n,k+n);
    if(!j&&i>0&&i<n-1)indices.push(0,l,k);
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

// Interpolate only authored landscape rows. Ordinary mathematical meshes
// remain exact. Four subdivisions at most, bounded by the source point cap.
export function ridge({points,columns},steps){
  const output=[];
  for(let r=0;r<points.length;r+=columns){
    const row=points.slice(r,r+columns);
    for(let i=0;i<columns-1;i++){
      const a=row[Math.max(0,i-1)],b=row[i],c=row[i+1],d=row[Math.min(columns-1,i+2)];
      for(let j=0;j<steps;j++){
        const f=j/steps;
        const p=b.map((v,k)=>.5*(2*v+f*(c[k]-a[k]+f*(2*a[k]-5*v+4*c[k]-d[k]+f*(3*(v-c[k])+d[k]-a[k])))));
        p[1]+=.088*Math.sin(p[0]*3.9+p[2])+.041*Math.sin(p[0]*8.3+p[2]*1.7);
        output.push(p);
      }
    }
    output.push(row.at(-1));
  }
  return {type:'surface',points:output,columns:(columns-1)*steps+1};
}
