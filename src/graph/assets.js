import {inspectPNG,loadAsset,storeAsset} from '../scene/assets.js';
import {inspectModel} from './model.js';
import {dependencies} from './schema.js';

export const suffix=kind=>kind==='model'?'.bin':'.png';
export const entryName=({hash,kind})=>'assets/'+hash+suffix(kind);

export function verifyResources(scene,resources=new Map()) {
  const deps=dependencies(scene);
  if (!(resources instanceof Map)||resources.size!==deps.length) throw new Error('Graph asset count mismatch');
  let triangles=0,calls=0,joints=0,players=0;
  return deps.map(({hash,kind,instances})=>{
    const bytes=resources.get(hash);
    if (!bytes) throw new Error('Missing graph asset '+hash);
    if (kind==='image') return inspectPNG(bytes,hash);
    const info=inspectModel(bytes,hash);
    if (info.rig) {
      players+=instances;
      joints+=instances*info.rig.joints;
      if (players>8||joints>192) throw new Error('Model skeleton budget exceeded');
    }
    triangles+=info.triangles*instances;
    calls+=info.drawCalls*instances;
    if (triangles>250000||calls>512) throw new Error('Model instance budget exceeded');
    return info;
  });
}

export async function saveResources(dir,scene,resources) {
  verifyResources(scene,resources);
  for (const {hash,kind} of dependencies(scene)) {
    await storeAsset(dir,resources.get(hash),hash,suffix(kind));
  }
}

export async function readResources(dir,scene) {
  const map=new Map();
  for (const {hash,kind} of dependencies(scene)) {
    map.set(hash,await loadAsset(dir,hash,suffix(kind)));
  }
  return map;
}
