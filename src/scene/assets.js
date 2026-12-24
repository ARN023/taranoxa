import {createHash, randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {link, lstat, mkdir, unlink, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readBounded} from './files.js';

export const pngLimit = 2 * 1024 * 1024;
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export function inspectPNG(bytes, expected) {
  if (!Buffer.isBuffer(bytes) || !bytes.length || bytes.length > pngLimit) throw new Error('Expected PNG up to 2 MiB');
  const hash = sha256(bytes);
  if (expected !== undefined && hash !== expected) throw new Error('PNG SHA-256 mismatch');
  const child = spawnSync(process.execPath, ['--max-old-space-size=48',
    fileURLToPath(new URL('./png-check.js', import.meta.url))],
  {input: bytes, timeout: 5000, maxBuffer: 8192, windowsHide: true});
  if (child.status !== 0 || !child.stdout?.length) throw new Error('Invalid or unsupported PNG');
  return {sha256: hash, bytes: bytes.length, type: 'image/png', ...JSON.parse(child.stdout),
    source: 'local', license: 'NOASSERTION'};
}

async function directory(path, create) {
  if (create) await mkdir(path, {recursive: true});
  if (!(await lstat(path)).isDirectory()) throw new Error('Expected a regular asset directory');
}

async function verified(path, hash) {
  if (!(await lstat(path)).isFile()) throw new Error('Expected a regular asset');
  const bytes = await readBounded(path, pngLimit);
  if (sha256(bytes) !== hash) throw new Error('Stored asset SHA-256 mismatch');
  return bytes;
}

export async function loadAsset(project, hash, suffix='.png') {
  if (typeof hash!=='string'||!/^[0-9a-f]{64}$/.test(hash)||!['.png','.bin'].includes(suffix)) throw new Error('Invalid asset ID');
  const dir = join(project, '.taranoxa-assets');
  await directory(dir, false);
  return verified(join(dir, hash + suffix), hash);
}

// Publish complete immutable data before the DB transaction. A crash can leave an
// unreferenced blob. Retrying rechecks it and never replaces existing bytes.
export async function storeAsset(project, bytes, hash, suffix='.png') {
  if (sha256(bytes) !== hash || !['.png','.bin'].includes(suffix)) throw new Error('Asset mismatch');
  const dir = join(project, '.taranoxa-assets');
  const root = process.env.TARANOXA_ASSET_STORE ? resolve(process.env.TARANOXA_ASSET_STORE) : dir;
  await directory(dir, true);
  await directory(root, true);
  const temp = join(root, randomUUID() + '.tmp');
  const blob = join(root, hash + suffix);
  const publish = async (from, to) => {
    try { await link(from, to); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
    await verified(to, hash);
  };
  await writeFile(temp, bytes, {flag: 'wx', flush: true});
  try {
    await publish(temp, blob);
    if (dir !== root) await publish(blob, join(dir, hash + suffix));
  } finally {
    await unlink(temp);
  }
}
