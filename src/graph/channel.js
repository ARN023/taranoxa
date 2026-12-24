import {Vector3,CatmullRomCurve3} from 'three';

// A signed horizontal distance field shared by water, plants and floodplain.
// Pre-subdivide the authored curves once. Use only neighboring bins per query.
export function channels(routes){
  const cells=new Map();
  const id=(x,z)=>x+z*512;
  for(const {path,width} of routes){
    const curve=new CatmullRomCurve3(path.map(([x,z])=>new Vector3(x,0,z)));
    const samples=curve.getPoints((path.length-1)*6);
    for(let i=1;i<samples.length;i++){
      const a=samples[i-1],b=samples[i],u=b.x-a.x,v=b.z-a.z,d=u*u+v*v;
      if(d<1e-10)continue;
      const segment={x:a.x,z:a.z,u,v,d,r:width*.5};
      const reach=width*.5+1.5;
      for(let x=Math.floor((Math.min(a.x,b.x)-reach)/2);x<=(Math.max(a.x,b.x)+reach)/2;x++)
        for(let z=Math.floor((Math.min(a.z,b.z)-reach)/2);z<=(Math.max(a.z,b.z)+reach)/2;z++){
          const k=id(x,z);
          if(!cells.has(k))cells.set(k,[]);
          cells.get(k).push(segment);
        }
    }
  }
  return (x,z)=>{
    const list=cells.get(id(Math.floor(x/2),Math.floor(z/2)));
    let distance=1.5;
    if(list)for(const b of list){
      const dx=x-b.x,dz=z-b.z,f=Math.min(1,Math.max(0,(dx*b.u+dz*b.v)/b.d));
      distance=Math.min(distance,Math.sqrt((dx-f*b.u)**2+(dz-f*b.v)**2)-b.r);
    }
    return distance;
  };
}
