// The narration shelf. Recordings from the user or from ElevenLabs are kept once and can
// be used in any project. The original file is stored as it arrived and never altered.
import {execFile} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {existsSync} from 'node:fs';
import {readFile, unlink, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {estimate, hz, listen, readWords, spokenText} from './speech.mjs';
const run = promisify(execFile);

export const longest = 60, largest = 25e6;
// The type comes from the bytes, not from the name the file was given.
function kind(bytes) {
  const tag = bytes.toString('latin1', 0, 12);
  if (tag.startsWith('RIFF') && tag.endsWith('WAVE')) return 'wav';
  if (tag.startsWith('ID3') || bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return 'mp3';
  if (tag.startsWith('fLaC')) return 'flac';
  if (tag.startsWith('OggS')) return 'ogg';
  if (tag.slice(4, 8) === 'ftyp') return 'm4a';
  throw Error('Pakai berkas MP3, WAV, M4A, FLAC, atau OGG.');
}
const name = (value, fallback) => (typeof value === 'string' ? value : '').replace(/[\x00-\x1f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || fallback;

export function shelf(db, folder) {
  db.exec('CREATE TABLE IF NOT EXISTS takes (id TEXT PRIMARY KEY, payload TEXT NOT NULL)');
  const recent = new Map();
  const get = id => { const row = db.prepare('SELECT payload FROM takes WHERE id=?').get(String(id)); if (!row) throw Error('Rekaman tidak ditemukan.'); return JSON.parse(row.payload); };
  const fileOf = take => join(folder(), take.id + '.' + take.type);
  async function decode(file, type) {
    try {
      const {stdout} = await run(process.env.TARANOXA_FFMPEG || 'ffmpeg', ['-v', 'error', '-nostdin', '-protocol_whitelist', 'file', '-f', {m4a: 'mov'}[type] ?? type, '-i', file, '-vn', '-t', String(longest + 2), '-ac', '1', '-ar', String(hz), '-f', 's16le', 'pipe:1'], {encoding: 'buffer', windowsHide: true, timeout: 60000, maxBuffer: 16e6});
      return stdout;
    } catch { throw Error('Berkas suara tidak terbaca. Periksa berkasnya, juga FFmpeg di komputer ini.'); }
  }
  const floats = bytes => { const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), out = new Float32Array(bytes.length >> 1); for (let i = 0; i < out.length; i++) out[i] = view.getInt16(i * 2, true) / 32768; return out; };
  async function pcm(id) {
    if (!recent.has(id)) {
      const take = get(id), bytes = await decode(fileOf(take), take.type);
      if (recent.size > 2) recent.delete(recent.keys().next().value);
      recent.set(id, bytes);
    }
    return recent.get(id);
  }
  async function keep(bytes, {script, words = null, turns = null, exact, label, source, voice = null, settings = null}) {
    if (!Buffer.isBuffer(bytes) || bytes.length < 1000 || bytes.length > largest) throw Error('Berkas suara kosong atau lebih dari 25 MB.');
    const type = kind(bytes), id = randomUUID(), file = join(folder(), id + '.' + type);
    if (typeof script !== 'string' || !spokenText(script) || script.length > 3000) throw Error('Tulis teks narasinya supaya gambar bisa mengikuti ucapannya.');
    await writeFile(file, bytes, {flag: 'wx'});
    try {
      const sound = await decode(file, type), seconds = Math.round(sound.length / hz / 2 * 1000) / 1000;
      if (seconds > longest - .5) throw Error('Rekaman ' + Math.round(seconds) + ' detik atau lebih. Batas satu video ' + longest + ' detik.');
      if (seconds < .8) throw Error('Rekaman ini terlalu pendek.');
      // Times from the service are exact. Otherwise they are measured here.
      const timed = words ? readWords(words, seconds) : listen(floats(sound), script);
      const expected = estimate(script).seconds, off = !words && (seconds > expected * 1.75 || seconds < expected * .55);
      const take = {id, type, label: name(label, spokenText(script).slice(0, 48)), script, words: timed, seconds, source, voice, settings, ...(turns ? {turns} : {}), exact: exact ?? !!words, ...(off ? {doubt: true} : {}), made: Date.now()};
      db.prepare('INSERT INTO takes VALUES(?,?)').run(id, JSON.stringify(take));
      recent.set(id, sound);
      return take;
    } catch (error) { await unlink(file).catch(() => {}); throw error; }
  }
  const brief = ({words, turns, script, ...take}) => ({...take, script, text: spokenText(script), count: words.length});
  return {
    get, pcm, keep, brief,
    samples: async id => ({samples: floats(await pcm(id)), rate: hz}),
    list: () => db.prepare('SELECT payload FROM takes ORDER BY rowid DESC LIMIT 60').all().map(r => brief(JSON.parse(r.payload))),
    // New words for the same recording, for a script that did not match it.
    async retime(id, script) {
      const take = get(id);
      if (take.turns) throw Error('Rekaman dialog menyimpan giliran bicara. Buat rekaman baru untuk mengganti dialog.');
      if (typeof script !== 'string' || !spokenText(script) || script.length > 3000) throw Error('Tulis teks narasinya.');
      const next = {...take, script, words: listen(floats(await pcm(id)), script), exact: false}; delete next.doubt;
      db.prepare('UPDATE takes SET payload=? WHERE id=?').run(JSON.stringify(next), id);
      return brief(next);
    },
    async drop(id) {
      const take = get(id);
      db.prepare('DELETE FROM takes WHERE id=?').run(take.id); recent.delete(take.id);
      if (existsSync(fileOf(take))) await unlink(fileOf(take));
      return {};
    },
    original: async id => { const take = get(id); return readFile(fileOf(take)); },
  };
}
