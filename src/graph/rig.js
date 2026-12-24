import * as THREE from 'three';

const sides=16, cuts=8;
const V=THREE.Vector3;

// Rest-space tube with parallel-transported frames. A bone transforms the
// segment leading to its child. Blend across a joint over half a segment.
export function skinGeometry(chain,radii,flat=1) {
  const centers=chain.map(b=>b.getWorldPosition(new V()));
  const tangents=centers.slice(1).map((p,i)=>p.clone().sub(centers[i]).normalize());
  let normal=(Math.abs(tangents[0].x)<.9?new V(1,0,0):new V(0,1,0));
  let previous=tangents[0];
  const position=[],uv=[],weights=[],indices=[],triangles=[];
  const last=(centers.length-1)*cuts;
  for (let row=0;row<=last;row++) {
    const j=Math.min(centers.length-2,Math.floor(row/cuts));
    const frac=row/cuts-j;
    const center=centers[j].clone().lerp(centers[j+1],frac);
    const tangent=tangents[j].clone();
    if (j>0 && frac<.5) tangent.lerp(tangents[j-1],.5-frac);
    if (j<tangents.length-1 && frac>.5) tangent.lerp(tangents[j+1],frac-.5);
    tangent.normalize();
    normal.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(previous,tangent));
    const binormal=new V().crossVectors(tangent,normal).normalize();
    normal.crossVectors(binormal,tangent).normalize();
    previous=tangent;
    const radius=THREE.MathUtils.lerp(radii[j],radii[j+1],frac);
    const next=frac>.5 && j+1<tangents.length;
    const other=next?j+1:(frac<.5?Math.max(0,j-1):j);
    const w=other===j?0:.5*THREE.MathUtils.smoothstep(Math.abs(frac-.5),.18,.5);
    for (let i=0;i<=sides;i++) {
      const theta=i/sides*2*Math.PI;
      const p=center.clone().addScaledVector(normal,Math.cos(theta)*radius)
        .addScaledVector(binormal,Math.sin(theta)*radius*flat);
      position.push(...p.toArray());uv.push(i/sides,row/last);
      indices.push(j,other,0,0);weights.push(1-w,w,0,0);
      if (row && i) {
        const a=(row-1)*(sides+1)+i-1,b=a+sides+1;
        triangles.push(a,a+1,b,b,a+1,b+1);
      }
    }
  }
  for (const row of [0,last]) {
    const base=row*(sides+1);
    for (let j=1;j<sides-1;j++) triangles.push(base,base+j+(row?0:1),base+j+(row?1:0));
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  g.setIndex(triangles);
  g.computeVertexNormals();
  // Average split seam normals without joining the UV coordinates.
  const attribute=g.attributes.normal;
  for (let row=0;row<=last;row++) {
    const a=row*(sides+1);
    const n=new V().fromBufferAttribute(attribute,a).add(new V().fromBufferAttribute(attribute,a+sides)).normalize();
    attribute.setXYZ(a,n.x,n.y,n.z);
    attribute.setXYZ(a+sides,n.x,n.y,n.z);
  }
  return g;
}

export function createRig({bones,skins}) {
  const root=new THREE.Group(),joints=new Map();
  for (const {name,parent,offset} of bones) {
    const joint=new THREE.Bone();
    joint.name=name;
    joint.position.fromArray(offset);
    (parent?joints.get(parent):root).add(joint);
    joints.set(name,joint);
  }
  root.updateMatrixWorld(true);
  const meshes=skins.map(skin=>{
    const chain=skin.chain.map(name=>joints.get(name));
    const mesh=new THREE.SkinnedMesh(skinGeometry(chain,skin.radii,skin.flat),null);
    mesh.bind(new THREE.Skeleton(chain),new THREE.Matrix4());
    mesh.frustumCulled=false;
    root.add(mesh);
    return mesh;
  });
  const sockets=bones.map(({name})=>{
    const socket=new THREE.Group();
    joints.get(name).add(socket);
    return socket;
  });
  function pose(nodes) {
    nodes.forEach(({name,rotation,offset,shift},i)=>{
      const joint=joints.get(name);
      joint.position.set(...offset.map((n,j)=>n+shift[j]));
      joint.rotation.set(...rotation);
      sockets[i].clear();
    });
  }
  function dispose() {
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      mesh.skeleton.dispose();
    }
    root.removeFromParent();
  }
  return {root,meshes,joints,sockets,pose,dispose};
}

export function bindKey(node) {
  return JSON.stringify([node.bones.map(b=>[b.name,b.parent,b.offset]),
    node.skins.map(s=>[s.chain,s.radii,s.flat])]);
}
