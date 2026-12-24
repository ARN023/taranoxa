import {LoadingManager} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {AnimationMixer} from 'three';

// Input has already passed inspectModel. Supply embedded bytes directly so even
// a strict connect-src 'none' preview never needs a data URL fetch.
export async function loadModel(bytes) {
  const manager = new LoadingManager();
  manager.setURLModifier(() => { throw new Error('External model resources disabled'); });
  const loader = new GLTFLoader(manager);
  loader.register(parser=>{
    // AnimationMixer uses object names as property paths. Generate safe,
    // unique names even if an author used reserved punctuation or duplicates.
    if (parser.json.skins) {
      parser.json.nodes.forEach((node,i)=>{node.name='jointNode'+i;});
      parser.json.scenes[0].name='motionRoot';
    }
    return {name:'TARANOXA_joint_names'};
  });
  let data = new Uint8Array(bytes).buffer;
  if (new DataView(data).getUint32(0,true) !== 0x46546c67) {
    data = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
    const uri = data.buffers[0].uri;
    if (!/^data:application\/(octet-stream|gltf-buffer);base64,/.test(uri)) {
      throw new Error('Expected a single embedded glTF buffer');
    }
    const buffer = Uint8Array.from(atob(uri.slice(uri.indexOf(',')+1)),c=>c.charCodeAt(0));
    loader.register(parser => ({
      name:'TARANOXA_embedded_buffer',
      loadBufferView(index) {
        const view = parser.json.bufferViews[index];
        const start = view.byteOffset ?? 0;
        return Promise.resolve(buffer.buffer.slice(start,start+view.byteLength));
      },
    }));
  }
  const {scene,animations} = await loader.parseAsync(data,'');
  scene.animations=animations;
  scene.traverse(node => {
    if (node.isMesh && !node.geometry.hasAttribute('normal')) node.geometry.computeVertexNormals();
    if (node.isSkinnedMesh) scene.userData.skinned=true;
  });
  return scene;
}

export function modelPlayer(source) {
  const root=clone(source);
  const mixer=new AnimationMixer(root),clip=source.animations[0];
  if (clip) mixer.clipAction(clip).play();
  const originals=new Map();
  root.traverse(o=>{
    if (o.isMesh) originals.set(o,o.material);
    if (o.isSkinnedMesh) o.frustumCulled=false;
  });
  return {root,seek(time) {
    for (const [mesh,material] of originals) mesh.material=material;
    if (clip) mixer.setTime(time%clip.duration);
    root.updateMatrixWorld(true);
  },dispose(){
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
    for (const mesh of originals.keys()) mesh.skeleton?.dispose();
    root.removeFromParent();
  }};
}
