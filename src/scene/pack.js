import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {buffer} from 'node:stream/consumers';
import {crc32} from 'node:zlib';
import yauzl from 'yauzl';
import yazl from 'yazl';
import {fingerprint} from './bridge.js';
import {parseJSON, readBounded} from './files.js';
import {validateScene,video} from './spec.js';
import {inspectPNG, pngLimit} from './assets.js';
import {dependencies,describeGraph,graphLimit} from '../graph/schema.js';
import {entryName,verifyResources} from '../graph/assets.js';
import {sampleGraph} from '../graph/sample.js';

const limits = new Map([['manifest.json', 16384], ['scene.json', 8192]]);
const archiveLimit = 65536;
const maxArchive = archiveLimit + graphLimit + 4*pngLimit;
const profile = scene=>scene.graph?'graph/1':scene.asset?'png-card/1':'procedural/1';
const json = value => Buffer.from(JSON.stringify(value) + '\n');

export function sceneId(value) {
  if (typeof value !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(value)) {
    throw new Error('Expected a lowercase scene ID of 1–48 letters, digits or hyphens starting with a letter');
  }
  return value;
}

const assetName = scene => 'assets/' + scene.asset + '.png';

function describe(id, scene, asset) {
  if (!scene.asset && !scene.graph && asset !== undefined) throw new Error('Unexpected asset');
  const assets=scene.graph?verifyResources(scene,asset):null;
  return {
    formatVersion: 1, profile: profile(scene), sceneId: sceneId(id),
    kind: scene.kind, implementation: scene.kind + '@1', requires: scene.asset ? ['canvas2d','png'] : ['canvas2d'],
    ...(scene.asset ? {assets: [inspectPNG(asset, scene.asset)]} : {}),
    ...(scene.graph?{assets,requires:['canvas2d',...(scene.graph.layers.some(l=>['3d','matte'].includes(l.space)||l.relief)?['webgl2']:[]),
      ...new Set(assets.map(a=>a.type==='image/png'?'png':a.rig?'gltf2-rig':'gltf2-static')),
      ...describeGraph(scene).capabilities.filter(c=>['rig','pbr','motion','credits','clock','direction','journey','recipe','simulation','baked-motion','world','watercourse','proportional-gait','gradient-alpha','nebula','surface-light','orbit-gait','studio-mesh','lens','pixel','blur','grading','text-outline','matte','relief'].includes(c)).map(c=>c+'-v1')]}:{}),
    revision: fingerprint(scene), parent: scene.parent ?? null,
    sceneSha256: createHash('sha256').update(json(scene)).digest('hex'),
    provenance: {creator: null, project: null}, license: 'NOASSERTION', distribution: 'local-only',
  };
}

export async function encodePack(id, input, asset) {
  const scene = validateScene(input);
  const zip = new yazl.ZipFile();
  const options = {compress: false, forceDosTimestamp: true, mtime: new Date(2000, 0, 1), mode: 0o100644};
  zip.addBuffer(json(describe(id, scene, asset)), 'manifest.json', options);
  zip.addBuffer(json(scene), 'scene.json', options);
  if (scene.asset) zip.addBuffer(asset, assetName(scene), options);
  if (scene.graph) for (const dep of dependencies(scene)) zip.addBuffer(asset.get(dep.hash),entryName(dep),options);
  const bytes = buffer(zip.outputStream);
  zip.end();
  return bytes;
}

function check(valid, message) {
  if (!valid) throw new Error(message);
}

// Closed ZIP subset. Only STORE is allowed, so no decompressor touches input.
// Both headers must describe the same regular files, without gaps or aliases.
async function entries(bytes) {
  const end = bytes.length - 22;
  const count = end >= 0 && bytes.readUInt16LE(end + 8);
  check(end >= 0 && bytes.readUInt32LE(end) === 0x06054b50 &&
    bytes.readUInt32LE(end + 4) === 0 && count>=2 && count<=6 &&
    bytes.readUInt16LE(end + 10) === count && bytes.readUInt16LE(end + 20) === 0,
  'Expected a single ZIP with 2–6 entries');
  const central = bytes.readUInt32LE(end + 16);
  const directorySize = count * 46 + 'manifest.json'.length + 'scene.json'.length + (count-2)*75;
  check(central + directorySize === end && bytes.readUInt32LE(end + 12) === directorySize &&
    bytes.readUInt32LE(end - 20) !== 0x07064b50, 'Invalid central directory or ZIP64');
  const zip = await yauzl.fromBufferPromise(bytes, {decodeStrings: false, validateEntrySizes: true});
  const files = new Map();
  let next = 0, directoryEnd = central;
  try {
    check(zip.entryCount === count, 'Invalid entry count');
    for await (const entry of zip.eachEntry()) {
      const name = entry.fileNameRaw.toString('latin1');
      const cap = /^assets\/[0-9a-f]{64}\.(png|bin)$/.test(name) ? pngLimit :
        name==='scene.json' && files.has('manifest.json') && parseJSON(files.get('manifest.json'))?.profile==='graph/1'
          ? graphLimit : limits.get(name);
      check(cap && !files.has(name), 'Unknown or duplicate ScenePack entry');
      const mode = entry.externalFileAttributes >>> 16;
      check((mode === 0 || ((mode & 0o170000) === 0o100000 && !(mode & 0o7111))) &&
        !(entry.externalFileAttributes & 0x418), 'Expected a regular non-executable file');
      check((entry.generalPurposeBitFlag & ~0x800) === 0 && entry.compressionMethod === 0 &&
        entry.compressedSize === entry.uncompressedSize && entry.uncompressedSize <= cap,
      'Expected bounded unencrypted STORE data');
      check(entry.relativeOffsetOfLocalHeader === next && entry.versionNeededToExtract <= 20 && !entry.extraFieldLength &&
        !entry.fileCommentLength && bytes.readUInt16LE(directoryEnd + 34) === 0, 'Unexpected ZIP metadata');
      directoryEnd += 46 + entry.fileNameLength;
      const local = await zip.readLocalFileHeaderPromise(entry);
      check(local.fileName.equals(entry.fileNameRaw) && local.extraField.length === 0 &&
        ['crc32', 'compressedSize', 'uncompressedSize', 'compressionMethod', 'generalPurposeBitFlag', 'versionNeededToExtract']
          .every(k => local[k] === entry[k]), 'Inconsistent ZIP headers');
      next = local.fileDataStart + entry.compressedSize;
      check(next <= central, 'Entry exceeds data region');
      const data = bytes.subarray(local.fileDataStart, next);
      check(data.length === entry.uncompressedSize && crc32(data) === entry.crc32, 'Entry CRC or size mismatch');
      files.set(name, data);
    }
    check(files.size === count && files.has('scene.json') && files.has('manifest.json') &&
      next === central && directoryEnd === end, 'Unexpected ZIP data');
    return files;
  } finally {
    zip.close();
  }
}

export async function decodePack(input) {
  check(Buffer.isBuffer(input) && input.length <= maxArchive, 'ScenePack too large or not a buffer');
  const files = await entries(Buffer.from(input));
  const sceneBytes = files.get('scene.json'), manifestBytes = files.get('manifest.json');
  const scene = validateScene(parseJSON(sceneBytes));
  const manifest = parseJSON(manifestBytes);
  check(manifest?.formatVersion === 1 && manifest.profile === profile(scene),
    'Unsupported ScenePack version or profile');
  const deps=dependencies(scene);
  check(files.size===2+deps.length,'Unexpected asset count');
  if (!scene.graph) check(sceneBytes.length<=8192 && input.length<=archiveLimit+(scene.asset?pngLimit:0),'Legacy size limit');
  const asset = scene.graph ? new Map(deps.map(dep=>[dep.hash,files.get(entryName(dep))])) : files.get(assetName(scene));
  check(sceneBytes.equals(json(scene)), 'Expected canonical scene JSON');
  // Exact canonical bytes reject duplicate keys, hidden metadata and unsupported dependencies.
  check(manifestBytes.equals(json(describe(manifest.sceneId, scene, asset))), 'Manifest, compatibility or SHA-256 mismatch');
  if (scene.graph) for (let i=0;i<scene.params.seconds*video.fps;i++) sampleGraph(scene,i,video.fps);
  return scene.asset || scene.graph ? {manifest, scene, asset} : {manifest, scene};
}

export async function readPack(path) {
  return decodePack(await readBounded(path, maxArchive));
}

export async function writePack(path, id, scene, asset) {
  check(path.endsWith('.tscene'), 'Expected a new .tscene file');
  const bytes = await encodePack(id, scene, asset);
  await writeFile(path, bytes, {flag: 'wx'});
  return {artifact: path, bytes: bytes.length};
}
