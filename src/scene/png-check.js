// Executed in a bounded child. Accept only baseline PNGs with no text or private chunks.
import {readFileSync} from 'node:fs';
import {crc32, inflateSync} from 'node:zlib';
import assert from 'node:assert/strict';

const data = readFileSync(0);
assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
let offset = 8, width, height, stride, srgb = false;
const parts = [];
while (offset < data.length) {
  const size = data.readUInt32BE(offset);
  const start = offset + 8, end = start + size;
  const type = data.toString('latin1', offset + 4, start);
  assert.equal(data.readUInt32BE(end), crc32(data.subarray(offset + 4, end)));
  if (offset === 8) {
    assert(type === 'IHDR' && size === 13);
    width = data.readUInt32BE(start);
    height = data.readUInt32BE(start + 4);
    const color = data[start + 9];
    assert(width && width <= 1920 && height && height <= 1080);
    assert(data[start + 8] === 8 && [2, 6].includes(color));
    assert(data.readUIntBE(start + 10, 3) === 0);
    stride = width * (color === 2 ? 3 : 4) + 1;
  } else if (type === 'sRGB') {
    assert(!srgb && !parts.length && size === 1 && data[start] <= 3);
    srgb = true;
  } else if (type === 'IDAT') {
    assert(parts.length < 1024);
    parts.push(data.subarray(start, end));
  } else {
    assert(type === 'IEND' && !size && parts.length && end + 4 === data.length);
    const compressed = Buffer.concat(parts);
    const length = stride * height;
    const result = inflateSync(compressed, {maxOutputLength: length, info: true});
    assert.equal(result.engine.bytesWritten, compressed.length);
    assert.equal(result.buffer.length, length);
    for (let i = 0; i < length; i += stride) assert(result.buffer[i] <= 4);
    process.stdout.write(JSON.stringify({width, height}));
    break;
  }
  offset = end + 4;
}
