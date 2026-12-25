// Browser backend for sampled world nodes. No animation clock, controls, URLs
// or user shaders. The caller owns the 2D background and foreground layers.
import * as THREE from 'three';
import {celPaint} from './cel-face.js';
import {bindKey,createRig} from './rig.js';
import {materialMap,physicalMaterial} from './materials.js';
import {modelPlayer} from './load-model.js';

import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {habitat} from './habitat.js';
import {disposeLens,renderLens} from './lens.js';
import {lightProbe,crown,ridge} from './fidelity.js';
import {paint as sketch} from './canvas.js';
let renderer,finish;
const stage = new THREE.Scene();
const pool = new Map();
let serial = 0;
let geometrySlot = 0;
let rigSlot = 0;

function device() {
  if (renderer) return renderer;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', {alpha:true, antialias:true});
  if (!context) throw new Error('3D scenes require WebGL 2');
  renderer = new THREE.WebGLRenderer({canvas, context, alpha:true, antialias:true});
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  // Pooled object IDs and a skinned mesh's first computed bounding sphere
  // depend on playback history. Resolve depth ties in graph traversal order.
  renderer.setOpaqueSort((a,b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder ||
    a.z - b.z || a.object.drawIndex - b.object.drawIndex);
  renderer.setTransparentSort((a,b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder ||
    b.z - a.z || a.object.drawIndex - b.object.drawIndex);
  return renderer;
}

// Keep at most two validated world draws live, so alternating inputs to a
// crossfade can share one context without reallocating their GPU resources.
function resource(key, create) {
  let entry = pool.get(key);
  if (!entry) {
    entry = {value:create()};
    pool.set(key, entry);
  }
  entry.used = serial;
  return entry.value;
}

function releaseBefore(threshold) {
  for (const [key, entry] of pool) {
    if (entry.used < threshold) {
      entry.value.dispose();
      pool.delete(key);
    }
  }
}

export function disposeWorld() {
  releaseBefore(Infinity);
  disposeLens();
  renderer?.dispose();
  renderer = undefined;
}

function view(c, aspect) {
  const half = c.span / 2;
  const camera = c.type === 'orthographic'
    ? new THREE.OrthographicCamera(-half*aspect, half*aspect, half, -half, 0.01, 10000)
    : new THREE.PerspectiveCamera(c.fov, aspect, 0.01, 10000);
  camera.position.set(c.x,c.y,c.z);
  camera.lookAt(c.tx,c.ty,c.tz);
  if(c.roll)camera.rotateZ(c.roll);
  return camera;
}

// Slot assignment is local to one draw. Rewrite every position for random
// access, including when consecutive scenes share the same topology.
function pointsGeometry(node) {
  const {points,columns} = node;
  const count = points.length;
  const key = [node.type, geometrySlot++, count, columns].join(':');
  const geometry = resource(key, () => {
    const g = new THREE.BufferGeometry();
    const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    g.setAttribute('position', position.setUsage(THREE.DynamicDrawUsage));
    if (node.type === 'surface') {
      const indices = [];
      for (let i = 0; i < count - columns; i++) {
        if ((i+1) % columns === 0) continue;
        const j = i + columns;
        indices.push(i, j, i+1, j, j+1, i+1);
      }
      g.setIndex(indices);
      const uv=[];
      for (let j=0;j<count;j++) uv.push((j%columns)/(columns-1),Math.floor(j/columns)/(count/columns-1));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    }
    return g;
  });
  const position = geometry.getAttribute('position');
  for (let i = 0; i < count; i++) position.setXYZ(i, ...points[i]);
  position.needsUpdate = true;
  geometry.computeBoundingSphere();
  if (node.type === 'surface') geometry.computeVertexNormals();
  return geometry;
}

function paint(node, opacity, models) {
  if(node.cel)return celPaint(node,geometrySlot,opacity,resource);
  const {type,color,unlit,emissive,roughness,metalness,wireframe} = node;
  const line = type === 'line3';
  const side = ['surface','skin','model','annulus'].includes(type) ? THREE.DoubleSide : THREE.FrontSide;
  const texture=node.texture??(!finish||unlit||wireframe?null:
    node.terrain?{type:'mineral',accent:'#98959c',tile:[9,2]}:
    node.grid&&node.metalness>0&&node.roughness<.35?{type:'ripple',accent:'#9bb8bf',tile:[7,6]}:
    metalness>.35?{type:'brush',accent:'#bebdb7',tile:[1,3]}:null);
  const map=materialMap(texture,models,resource,type==='model');
  const key = ['paint',line,side,color,opacity,unlit,emissive,roughness,metalness,wireframe,
    map?.uuid,node.clearcoat,node.sheen,node.bump].join(':');
  return resource(key, () => {
    const base = {color, opacity, transparent:opacity < 1, depthWrite:opacity >= 1};
    if (line) return new THREE.LineBasicMaterial({...base, toneMapped:false});
    if (unlit) return new THREE.MeshBasicMaterial({...base, side, wireframe,map, toneMapped:false});
    return physicalMaterial({...base,side,wireframe,emissive,roughness,metalness},texture!==node.texture&&texture?{...node,bump:texture.type==='ripple'?.034:.007}:node,map);
  });
}

// A drawing on a surface. It is painted once and kept while its content stays the same.
function drawing(node,opacity,models){
  const wide=node.pixels,tall=Math.max(1,Math.round(wide*node.h/node.w)),key=JSON.stringify([wide,tall,node.art]);
  const texture=resource('drawing:'+key,()=>{
    const canvas=document.createElement('canvas');canvas.width=wide;canvas.height=tall;
    sketch(canvas.getContext('2d'),node.art,models);
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
    return map;
  });
  const [base]=node.art,full=base?.type==='rect'&&base.x<=0&&base.y<=0&&base.x+base.w>=wide&&base.y+base.h>=tall&&base.color!=='none'&&base.opacity===1&&!base.gradient;
  const {roughness,metalness,emissive,unlit}=node;
  return resource(['sheet',texture.uuid,opacity,full,roughness,metalness,emissive,unlit].join(':'),()=>{
    const options={map:texture,opacity,transparent:!full||opacity<1,depthWrite:full&&opacity>=1,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1};
    return unlit?new THREE.MeshBasicMaterial({...options,toneMapped:false}):new THREE.MeshStandardMaterial({...options,roughness,metalness,...(emissive&&emissive!=='#000000'?{emissive,emissiveMap:texture}:{})});
  });
}

function solid(node, opacity, models) {
  const {type,radius,top,tube} = node;
  const scale = new THREE.Vector3(1,1,1);
  let geometry;
  switch (type) {
    case 'sphere':
      geometry = ['crater','oceanic','strata'].includes(node.texture?.type)
        ?resource('globe',()=>new THREE.SphereGeometry(1,112,72))
        :resource(type, () => new THREE.SphereGeometry(1,32,20));
      scale.setScalar(radius);
      break;
    case 'icosahedron':
      geometry = resource(type, () => new THREE.IcosahedronGeometry(1));
      scale.setScalar(radius);
      break;
    case 'panel':
      geometry = resource(type, () => new THREE.PlaneGeometry());
      scale.set(node.w,node.h,1);
      break;
    case 'box':
      if(node.round>0){
        // Edges keep their radius however long the box is, so it is built at its own size.
        const size=[node.w,node.h,node.d].map(v=>Math.max(.001,+v.toFixed(4))),edge=+Math.min(node.round,...size.map(v=>v*.499)).toFixed(4);
        geometry=resource(['round',...size,edge].join(':'),()=>new RoundedBoxGeometry(...size,edge>.05?4:3,edge));
        break;
      }
      geometry = finish&&!node.unlit&&!node.wireframe&&Math.min(node.w,node.h,node.d)>.018
        ? resource('bevel',()=>new RoundedBoxGeometry(1,1,1,1,.047))
        : resource(type, () => new THREE.BoxGeometry());
      scale.set(node.w,node.h,node.d);
      break;
    case 'cylinder':
    case 'cone': {
      const upper = type === 'cone' ? 0 : (top ?? radius);
      if(node.foliage&&finish){
        geometry=resource('crown',crown);
        scale.set(radius,node.height,radius);
        break;
      }
      geometry = resource(['cylinder',upper,radius].join(':'), () =>
        new THREE.CylinderGeometry(upper, radius, 1, 40));
      scale.y = node.height;
      break;
    }
    case 'annulus':{
      // A unit annulus with a normalized inner radius, always in the local XY plane.
      if(top>=radius||!radius)throw Error('Ring inner radius must be smaller than its outer radius');
      geometry=resource('band:'+top/radius,()=>new THREE.RingGeometry(top/radius,1,160));
      scale.setScalar(radius);break;
    }
    case 'shard':
      geometry=resource('shard',()=>{
        const g=new THREE.IcosahedronGeometry(1,5),p=g.attributes.position;
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
          const a=1+.132*Math.sin(5*x+4*y)*Math.cos(6*z-3*y)+.057*Math.sin(18*y+5*z);
          p.setXYZ(i,x*a,y*a,z*a);
        }
        // Average the seam duplicates without discarding the separate UV islands.
        g.computeVertexNormals();
        const normals=g.attributes.normal,sets=new Map(),keys=[];
        for(let i=0;i<p.count;i++){
          const k=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*1e4)).join();
          if(!sets.has(k))sets.set(k,new THREE.Vector3());
          sets.get(k).add(new THREE.Vector3().fromBufferAttribute(normals,i));keys.push(k);
        }
        for(const v of sets.values())v.normalize();
        keys.forEach((k,i)=>{const v=sets.get(k);normals.setXYZ(i,v.x,v.y,v.z)});
        return g;
      });
      scale.setScalar(radius);break;
    case 'torus':
      geometry = resource([type,radius,tube].join(':'), () => new THREE.TorusGeometry(radius,tube,12,72));
      break;
    case 'surface':
      geometry = pointsGeometry(node.terrain&&finish?ridge(node,finish==='cinematic'?4:3):node);
      break;
    default: throw new Error('Unsupported 3D primitive: ' + type);
  }
  const mesh = new THREE.Mesh(geometry,type==='panel'?drawing(node,opacity,models):paint(node,opacity,models));
  mesh.batchable=type!=='surface'&&type!=='panel';
  if(type==='panel')mesh.userData.noCast=true;
  mesh.scale.copy(scale);
  return mesh;
}

function instance(source, opacity, override,time) {
  if (!source) throw new Error('Missing prepared model');
  const player=source.userData.skinned?
    resource(['model',rigSlot++,source.uuid].join(':'),()=>modelPlayer(source)):null;
  player?.seek(time);
  const clone = player?.root??source.clone(true);
  clone.traverse(child => {
    if (!child.isMesh) return;
    // Only dispose the GPU bindings. THREE keeps the source buffers available
    // for another upload when a later shot uses this asset.
    resource(child.geometry, () => child.geometry);
    if (override) {child.material=override;return;}
    const original = child.material;
    if (opacity >= 1) {
      resource(original, () => original);
    } else {
      child.material = resource('fade:' + original.uuid + ':' + opacity, () => {
        const faded = original.clone();
        faded.opacity *= opacity;
        faded.transparent = true;
        faded.depthWrite = false;
        return faded;
      });
    }
  });
  // Keep the asset root's authored transform independent of the placement.
  return new THREE.Group().add(clone);
}

function add(parent, node, models, inherited) {
  const opacity = inherited * node.opacity;
  if (opacity <= 0) return;
  let object;
  switch (node.type) {
    case 'group':
      object = new THREE.Group();
      for (const child of node.children) add(object,child,models,opacity);
      break;
    case 'ambient': object = node.ground?new THREE.HemisphereLight(node.color,node.ground,node.intensity*opacity):new THREE.AmbientLight(node.color,node.intensity*opacity); break;
    case 'directional':
      if (node.shadow) {
        const soft=+(node.softness??0).toFixed(2);
        object=resource('key-light:'+finish+soft,()=>{
          const light=new THREE.DirectionalLight();
          light.castShadow=true;
          const res=soft?2048:finish==='cinematic'?1536:1024;
          light.shadow.mapSize.set(res,res);
          if(finish)light.shadow.radius=2.4;
          if(soft)light.shadow.radius=soft;
          light.shadow.bias=-.00025;
          light.shadow.normalBias=finish?.025:.012;
          Object.assign(light.shadow.camera,{top:5,bottom:-5,left:-5,right:5,near:.05,far:60});
          light.shadow.camera.updateProjectionMatrix();
          return light;
        });
        object.color.set(node.color);
        object.intensity=node.intensity*opacity;
        object.scale.set(1,1,1);
      } else object = new THREE.DirectionalLight(node.color,node.intensity*opacity);
      parent.add(object.target);
      break;
    case 'point': object = new THREE.PointLight(node.color,node.intensity*opacity); break;
    case 'line3': object = new THREE.Line(pointsGeometry(node),paint(node,opacity)); break;
    case 'model': object = instance(models.get(node.asset),opacity,node.material?paint(node,opacity,models):null,node.clipTime); break;
    case 'rig': {
      const rig=resource(['rig',rigSlot++,bindKey(node)].join(':'),()=>createRig(node));
      rig.pose(node.bones);
      node.skins.forEach((skin,i)=>{rig.meshes[i].material=paint(skin,opacity,models);});
      node.bones.forEach((bone,i)=>{
        for (const child of bone.children) add(rig.sockets[i],child,models,opacity);
      });
      object=rig.root;
      object.rigRoot=true;
      object.feet=['ankleL','ankleR'].map(k=>rig.joints.get(k));
      object.scale.set(1,1,1);
      break;
    }
    default: object = solid(node,opacity,models);
  }
  if(node.quaternion)object.physical=true;
  object.position.set(node.x,node.y,node.z);
  if(node.quaternion)object.quaternion.set(...node.quaternion).normalize();
  else object.rotation.set(node.rx,node.ry,node.rz);
  object.scale.multiply(new THREE.Vector3(node.sx,node.sy,node.sz));
  parent.add(object);
}

// Bake the current world matrices into bounded batches of identical opaque
// solids. Leave bones, imported assets, mirrored transforms and alpha sorted
// meshes alone. Regenerate transforms even after a backwards seek.
function batchSolids() {
  stage.updateMatrixWorld(true);
  const batches=new Map();
  function collect(parent) {
    for(const obj of parent.children) {
      if(obj.isGroup&&!obj.rigRoot) collect(obj);
      if(!obj.batchable||obj.material.transparent||obj.matrixWorld.determinant()<=0) continue;
      const key='batch:'+obj.geometry.uuid+':'+obj.material.uuid;
      if(!batches.has(key)) batches.set(key,[]);
      batches.get(key).push(obj);
    }
  }
  collect(stage);
  for(const [key,list] of batches) {
    if(list.length<4) continue;
    const {geometry,material}=list[0];
    const batch=resource(key+':'+list.length,()=>new THREE.InstancedMesh(geometry,material,list.length));
    list.forEach((mesh,i)=>{batch.setMatrixAt(i,mesh.matrixWorld);mesh.removeFromParent();});
    batch.instanceMatrix.needsUpdate=true;
    batch.frustumCulled=false;
    stage.add(batch);
  }
}

export function drawWorld(canvas, world, models) {
  const gl = device();
  const style=world.direction;
  finish=style?.finish;
  gl.toneMappingExposure=style?.exposure??1;
  gl.shadowMap.type=THREE.PCFShadowMap;
  stage.fog=style?.haze?new THREE.Fog(style.mist,8,8+39/Math.max(.001,style.haze)):null;
  if(style?.world){
    const fog=style.world.weather==='mist'||style.world.biome==='forest';
    stage.fog=new THREE.FogExp2(style.mist,(fog?.059:.034)*(.4+style.haze*.79));
  }
  if (gl.getContext().isContextLost()) throw new Error('Lost WebGL context');
  const {width,height} = canvas;
  if (gl.domElement.width !== width || gl.domElement.height !== height) gl.setSize(width,height,false);
  serial++;
  geometrySlot = 0;
  rigSlot = 0;
  try {
    if(finish){
      stage.environment=resource('probe',()=>lightProbe(gl)).texture;
      stage.environmentIntensity=(style.light??style.world?.light)==='night'?.115:.49;
      stage.add(new THREE.HemisphereLight(style.mist,style.stone,.48));
    }
    const key=finish&&world.nodes.find(n=>n.type==='directional'&&n.y>0);
    const auto=key&&!world.nodes.some(n=>n.shadow);
    for(const node of world.nodes){
      const light=auto&&node===key?{...node,shadow:true}:
        finish&&node.type==='ambient'?{...node,intensity:node.intensity*.51}:node;
      add(stage,light,models,1);
    }
    if (style) batchSolids();
    let reflect;
    if(style?.world){
      const field=resource('habitat:'+JSON.stringify(style),()=>habitat(style));
      const actor=new THREE.Vector3(500,0,500);
      let found=false,feet;
      stage.traverse(obj=>{
        if(!found&&(obj.physical||obj.rigRoot)){
          obj.getWorldPosition(actor);found=true;
          if(obj.feet?.every(Boolean))feet=obj.feet.map(b=>b.localToWorld(new THREE.Vector3(0,-.08,0)));
        }
      });
      field.update(world.time,actor,feet);
      reflect=field.reflect;
      stage.add(field.root);
    }
    for (const obj of stage.children) if (obj.isDirectionalLight&&obj.castShadow) {
      const r=style?.world?9:finish?11:world.nodes.some(n=>n.children?.some(c=>c.children?.some(k=>k.type==='annulus')))?3:style?14:5;
      if(finish){
        // Snap the focus volume to texels to reduce shadow crawl.
        const step=r*2/obj.shadow.mapSize.x;
        const x=Math.round(world.camera.tx/step)*step,z=Math.round(world.camera.tz/step)*step;
        obj.target.position.set(x,0,z);
        obj.position.add(obj.target.position);
        obj.shadow.camera.near=-14;
      }else obj.target.position.set(0,0,0);
      Object.assign(obj.shadow.camera,{top:r,bottom:-r,left:-r,right:r});
      obj.target.updateMatrixWorld();
      obj.shadow.camera.updateProjectionMatrix();
    }
    let shadows=false;
    let index=0;
    stage.traverse(o=>{
      o.drawIndex=index++;
      if (o.isSkinnedMesh) o.boundingSphere=null;
      if (o.isDirectionalLight && o.castShadow) shadows=true;
    });
    gl.shadowMap.enabled=shadows;
    if (shadows) stage.traverse(o=>{
      if (o.isMesh) {
        o.castShadow=!o.material.transparent&&!o.userData.noCast;
        o.receiveShadow=true;
      }
    });
    const camera=view(world.camera,width / height);
    reflect?.(gl,stage,camera);
    const {tx,ty,tz}=world.camera;
    if(style?.lens)renderLens(gl,stage,camera,style.lens,{focus:[tx,ty,tz],time:world.time});
    else gl.render(stage,camera);
    canvas.getContext('2d').drawImage(gl.domElement,0,0);
  } finally {
    stage.environment=null;
    stage.clear();
    releaseBefore(serial - 1);
  }
}
