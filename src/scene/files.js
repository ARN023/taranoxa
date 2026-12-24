import {open} from 'node:fs/promises';

export async function readBounded(path, limit) {
  const file = await open(path, 'r');
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size > limit) throw new Error('Expected a regular file of at most ' + limit + ' bytes');
    const buf = Buffer.alloc(limit + 1);
    let n = 0;
    while (n <= limit) {
      const {bytesRead} = await file.read(buf, n, buf.length - n);
      if (!bytesRead) break;
      n += bytesRead;
    }
    if (n > limit) throw new Error('Input too large');
    return buf.subarray(0, n);
  } finally {
    await file.close();
  }
}

export function parseJSON(bytes) {
  try {
    return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
  } catch {
    throw new Error('Expected UTF-8 JSON without markdown fences');
  }
}

export async function readJSON(path) {
  return parseJSON(await readBounded(path, 8192));
}

export async function readScene(path) {
  const bytes=await readBounded(path,131072);
  const scene=parseJSON(bytes);
  if (scene?.kind!=='graph' && bytes.length>8192) throw new Error('Legacy scene exceeds 8192 bytes');
  return scene;
}
