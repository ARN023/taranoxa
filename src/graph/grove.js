// A shared indexed mesh for the trunks, root flares and primary boughs.
// Transport a radial frame along the center line. UVs measure arc length.
import * as T from 'three';
export function grove(){
  const pos=[],uv=[],tint=[],index=[];
  function branch(knots,radii,color,sides=10){
    const curve=new T.CatmullRomCurve3(knots);
    const count=(knots.length-1)*3;
    const normal=new T.Vector3(0,0,1);
    if(Math.abs(curve.getTangent(0).dot(normal))>.88)normal.set(1,0,0);
    const base=pos.length/3;
    let along=0,previous=knots[0];
    for(let j=0;j<=count;j++){
      const t=j/count,center=curve.getPoint(t),axis=curve.getTangent(t);
      along+=center.distanceTo(previous);previous=center;
      const k=Math.min(knots.length-2,Math.floor(j/3));
      const r=T.MathUtils.lerp(radii[k],radii[k+1],j/3-k);
      normal.addScaledVector(axis,-normal.dot(axis)).normalize();
      const cross=new T.Vector3().crossVectors(axis,normal);
      for(let i=0;i<=sides;i++){
        const u=i/sides,a=u*Math.PI*2;
        const w=r*(1+.081*Math.sin(5*a+t*2)+.048*Math.sin(3*a-t*4));
        const vertex=center.clone().addScaledVector(normal,w*Math.cos(a)).addScaledVector(cross,w*Math.sin(a));
        const moss=.62*(1-T.MathUtils.smoothstep(along,0,1.18))*(.65+.35*Math.sin(a*4+t*21));
        const c=color.clone().lerp(new T.Color('#51702b'),moss).multiplyScalar(.69+.31*t);
        pos.push(...vertex.toArray());uv.push(u*2,along*.56);tint.push(...c.toArray());
        if(i&&j){
          const d=base+j*(sides+1)+i,b=d-sides-1;
          index.push(b-1,b,d,b-1,d,d-1);
        }
      }
    }
  }
  function geometry(){
    const g=new T.BufferGeometry();
    for(const [key,values,size] of [['position',pos,3],['uv',uv,2],['color',tint,3]])g.setAttribute(key,new T.Float32BufferAttribute(values,size));
    g.setIndex(index);g.computeVertexNormals();return g;
  }
  return {branch,geometry};
}

// Lobed fronds, curved in local space. One clump is shared by the understory.
export function fern(rand){
  const pos=[],uv=[],tint=[],indices=[];
  for(let f=0;f<10;f++){
    const a=f*2.4+rand()*.43,dx=Math.cos(a),dz=Math.sin(a),size=.43+rand()*.58;
    for(let i=0;i<=24;i++){
      const t=i/24,span=(.009+.127*Math.pow(Math.sin(Math.PI*t),.66)*(i%2?1:.48))*size;
      for(let j=-1;j<=1;j++){
        const u=size*(.65*t+.097*Math.abs(j)*Math.sin(t*Math.PI)),n=pos.length/3;
        pos.push(dx*u-dz*span*j,size*(.55*Math.sin(t*2.42)+t*.14)-Math.abs(j)*span*.34,dz*u+dx*span*j);
        uv.push(.5+.5*j,t);
        const light=.29+.82*t;
        tint.push(light*(.6+.28*t),light,light*.65);
        if(i&&j>-1)indices.push(n-4,n-1,n,n-4,n,n-3);
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [key,values,size] of [['position',pos,3],['uv',uv,2],['color',tint,3]])g.setAttribute(key,new T.Float32BufferAttribute(values,size));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
