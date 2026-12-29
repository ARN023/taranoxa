// Each distinct voice records all its lines once. Reassemble at the pauses,
// keeping word offsets and speaker changes on the same 48 kHz sample clock.
import {spawn} from 'node:child_process';
import {assign, dialogue, plainAra} from './dialogue.mjs';
import {estimate, hz, listen, spokenText} from './speech.mjs';

export function planDub(script, cast, choices, voices, directed) {
  const scene = dialogue(plainAra(script), Array.isArray(cast) ? cast : []);
  if (!scene) return null;
  if (scene.roles.filter(r => r.speaker).length > 6) throw Error('Maksimal enam pemeran Ara di luar narator.');
  const roles = assign(scene.roles, voices, choices ?? {});
  const jobs = new Map(), turns = [];
  let total = 0;
  for (const {role, text} of scene.lines) {
    const {voiceId, speaker} = roles.find(r => r.key === role.key);
    const said = directed ? text : spokenText(text), count = estimate(said).words.length;
    if (!count) throw Error('Lengkapi ucapan ' + (speaker ?? 'Narator') + '.');
    if (!jobs.has(voiceId)) jobs.set(voiceId, {voiceId, text: '', size: 0});
    const job = jobs.get(voiceId);
    turns.push({speaker, voiceId, start: job.size, count});
    job.text += (job.size ? '\n' : '') + said;
    job.size += count; total += count;
  }
  if (total > 600 || turns.length > 32) throw Error('Ringkas dialog menjadi maksimal 32 baris dan 600 kata.');
  return {roles, jobs: [...jobs.values()], turns};
}

function pcm(bytes, speed = null) {
  return new Promise((resolve, reject) => {
    const args = ['-v','error','-nostdin','-protocol_whitelist','pipe'];
    if (speed) args.push('-ar',String(hz),'-ac','1');
    args.push('-f',speed ? 's16le' : 'mp3','-i','pipe:0','-vn');
    if (speed) args.push('-af','atempo=' + speed);
    args.push('-t','90','-ac','1','-ar',String(hz),'-f','s16le','pipe:1');
    const child = spawn(process.env.TARANOXA_FFMPEG || 'ffmpeg', args, {windowsHide:true, timeout:60000, stdio:['pipe','pipe','ignore']});
    const chunks = [], fail = () => reject(Error('Audio dialog gagal dibaca. Periksa FFmpeg.'));
    child.on('error', fail);
    child.stdin.on('error', fail);
    child.stdout.on('data', b => chunks.push(b));
    child.on('close', code => code || !chunks.length ? fail() : resolve(Buffer.concat(chunks)));
    child.stdin.end(bytes);
  });
}

function wav(data) {
  const header = Buffer.alloc(44);
  header.write('RIFF'); header.writeUInt32LE(data.length + 36, 4);
  header.write('WAVEfmt ', 8); header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(hz, 24); header.writeUInt32LE(hz * 2, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

export async function assemble(plan, recordings) {
  const tracks = new Map();
  let exact = true;
  for (const {voiceId, bytes, script, words} of recordings) {
    const data = await pcm(bytes), samples = new Int16Array(data.buffer, data.byteOffset, data.length / 2);
    if (!words) exact = false;
    const timing = words ?? listen(Float32Array.from(samples, s => s / 32768), script);
    if (timing.at(-1).to > samples.length / hz + .3 || samples.length >= hz * 90) throw Error('Balasan dialog terlalu panjang atau tidak lengkap.');
    let power = 0, peak = 1;
    for (const sample of samples) { power += sample * sample; peak = Math.max(peak, Math.abs(sample)); }
    const gain = Math.min(2, 31000 / peak, 3300 / Math.sqrt(power / samples.length));
    tracks.set(voiceId, {samples, timing, gain});
  }
  const chunks = [], words = [], turns = [];
  let cursor = 0;
  for (const {speaker, voiceId, start, count} of plan.turns) {
    const {samples, timing, gain} = tracks.get(voiceId);
    const slice = timing.slice(start, start + count), first = slice[0].from, last = slice.at(-1).to;
    const from = Math.max(0, first - .09, start ? (timing[start-1].to + first) / 2 : 0);
    const next = timing[start + count], to = Math.min(last + .13, next ? (last + next.from) / 2 : Infinity);
    const begin = Math.round(from * hz), stop = Math.min(samples.length, Math.round(to * hz));
    if (stop <= begin) throw Error('Jeda dialog tidak terbaca.');
    const chunk = Buffer.alloc((stop - begin) * 2);
    for (let i = begin; i < stop; i++) {
      const fade = Math.min(1, (i - begin) / 240, (stop - i - 1) / 240);
      chunk.writeInt16LE(Math.round(samples[i] * fade * gain), (i - begin) * 2);
    }
    const offset = (cursor - begin) / hz;
    turns.push({speaker, start: words.length, count});
    for (const w of slice) words.push({text:w.text, from:Math.max(cursor / hz, w.from + offset), to:w.to + offset});
    chunks.push(chunk);
    cursor += chunk.length / 2;
    // Keep a short beat for a reply even when adjacent words touch in the source.
    const rest = Math.round(.07 * hz);
    chunks.push(Buffer.alloc(rest * 2)); cursor += rest;
  }
  let audio = Buffer.concat(chunks);
  if (cursor / hz > 59.4) {
    const speed = cursor / hz / 59.1;
    if (speed > 1.5) throw Error('Dialog terlalu panjang untuk satu menit. Ringkas naskahnya.');
    audio = await pcm(audio, speed);
    for (const w of words) { w.from /= speed; w.to /= speed; }
  }
  return {bytes:wav(audio), words, turns, exact};
}
