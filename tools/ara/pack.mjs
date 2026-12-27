// Build a skinned character from a high-detail Ara walk,idle,run export.
import {tailor} from './wardrobe.mjs';
import {NodeIO} from '@gltf-transform/core';
import {KHRMeshQuantization} from '@gltf-transform/extensions';
import {compactPrimitive, dedup, prune, quantize, sparse} from '@gltf-transform/functions';

const io = new NodeIO().registerExtensions([KHRMeshQuantization]);
const doc = await io.read(process.argv[2]);
const root = doc.getRoot();
const node = root.listNodes().find(n => n.getMesh());
const face = node.getMesh(), body = doc.createMesh('Uniform');
// Three allocates morph textures per primitive. Keep the face controls only on
// the parts that move, and give each part just the vertices it actually uses.
for (const anim of root.listAnimations()) {
  for (const c of anim.listChannels()) if (c.getTargetPath() === 'weights') c.dispose();
}
const names = face.getExtras().targetNames.slice(0, 20);
face.setWeights(names.map(() => 0)).setExtras({targetNames: names});
for (const p of face.listPrimitives()) {
  compactPrimitive(p);
  const facial = p.listTargets().some(t => t.getAttribute('POSITION').getArray().some(v => v !== 0));
  if (!facial) {
    face.removePrimitive(p);
    body.addPrimitive(p);
  }
  for (const t of p.listTargets().slice(facial ? names.length : 0)) p.removeTarget(t);
}
root.listScenes()[0].addChild(doc.createNode('Gear').setMesh(body).setSkin(node.getSkin()));
for (const mat of root.listMaterials()) {
  if (/Techwear|Tactical/.test(mat.getName())) mat.setNormalScale(.16);
}
await tailor(doc, body, node.getName().toLowerCase());
await doc.transform(prune(), dedup(), quantize({pattern: /^(NORMAL|TEXCOORD_0|WEIGHTS_0)$/}), sparse({ratio: .2}));
await io.write(process.argv[3], doc);
