import {BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, DoubleSide, Vector3} from 'three';

// Head-local cap measured on Dimas's rest pose. Short, tapered locks sit under
// the helmet rim. Keep the headphone band and the ears clear in street clothes.
export function temples(head) {
  const root=new Group();
  root.name='Dimas temples';
  const scale=head.getWorldScale(new Vector3());
  root.scale.set(1/scale.x,1/scale.y,1/scale.z);
  head.add(root);
  const {PI,sin,cos}=Math, tau=PI*2;
  const cap=new MeshStandardMaterial({color:'#211815',side:DoubleSide,roughness:.81});
  const locks=new MeshStandardMaterial({color:'#37241c',side:DoubleSide,roughness:.68});
  let seed=927;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  function edge(a) {
    const u=Math.abs(a);
    if(u<.65)return .081+.005*sin(a*5)-.002*cos(a*3)+.001*sin(a*27);
    if(u<1.03)return .081-(u-.65)*.077;
    if(u<1.29)return .052-(u-1.03)*.19;
    if(u<1.46)return .003+(u-1.29)*.314;
    if(u<1.95)return .056-.012*(u-1.46);
    return .05-Math.min(1,(u-1.95)*2.6)*.071;
  }
  function point(a,h,depth) {
    // The forehead is considerably flatter than the round occiput. Follow
    // the skull over the brow, then taper under the ears at the nape.
    const t0=Math.sqrt(Math.max(0,1-((h-.05)/.117)**2));
    const temple=.079*Math.exp(-(((Math.abs(a)-.76)/.52)**2));
    const nape=Math.max(0,-cos(a))*(.095+Math.max(0,.065-h)*1.83);
    const t=t0*(1.035+temple-nape);
    return [sin(a)*(.076*t+depth),h,-.005+cos(a)*(.113*t+depth)];
  }
  function make(material,pieces) {
    const xyz=[],indices=[];
    function strip(cols,rows,at){
      const base=xyz.length/3;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        xyz.push(...at(i/cols,j/rows));
        const n=base+j*(cols+1)+i;
        if(i&&j)indices.push(n-cols-2,n-cols-1,n,n-cols-2,n,n-1);
      }
    }
    pieces(strip);
    const geom=new BufferGeometry();
    geom.setAttribute('position',new Float32BufferAttribute(xyz,3));
    geom.setIndex(indices);geom.computeVertexNormals();
    const mesh=new Mesh(geom,material);mesh.receiveShadow=true;
    root.add(mesh);
  }
  make(cap,strip=>{
    // Fold the hairline back under the scalp to close the gap when the
    // temples are viewed straight on or from below the helmet.
    strip(136,1,(u,v)=>{
      const a=tau*(u-.5);
      return point(a,edge(a)+.003*(1-v),-.012*(1-v));
    });
    strip(136,22,(u,v)=>{
      const a=tau*(u-.5),h=edge(a);
      const t=sin(v*PI/2);
      return point(a,h+t*(.167-h),.00095*sin(v*PI)*cos(37*a-v*11));
    });
  });
  for(const mat of [locks,cap])make(mat,strip=>{
    for(let i=0;i<125;i++){
      const a=(i+random())/125*tau-PI,h=edge(a)-random()*.004;
      const shift=.045+.12*random(),width=.014+.02*random(),length=.032+.024*random();
      strip(2,4,(u,v)=>point(a+shift*v+width*(2*u-1)*Math.sqrt(v),
        h+length*v,.001+sin(PI*v)*(.0015+.0018*(1-Math.abs(2*u-1))+random()*.0004)));
    }
  });
  return {
    dress(helmet){root.scale.y=(helmet ? .966 : 1)/scale.y;},
    shade(cast){for(const part of root.children)part.castShadow=cast;},
  };
}
