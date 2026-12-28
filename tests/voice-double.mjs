// A stand-in for ElevenLabs. It answers the documented routes and reads scripts as short
// tones, one for each syllable, so timing can be tested without a real voice.
import {execFileSync} from 'node:child_process';
import {spokenText, weight} from '../workbench/speech.mjs';

const rate = 48000;
export function reading(script, {pace = .13} = {}) {
  const words = [], text = spokenText(script).split(/\s+/); let t = .12;
  for (const word of text) { const to = t + weight(word) * pace; words.push({text: word, from: t, to}); t = to + (/[.!?…]$/.test(word) ? .42 : /[,;:]$/.test(word) ? .2 : .012); }
  const samples = new Int16Array(Math.ceil((t + .2) * rate));
  for (const [n, w] of words.entries()) for (let i = Math.round(w.from * rate); i < w.to * rate; i++) { const x = i / rate, p = (x - w.from) / (w.to - w.from), beats = Math.max(1, Math.round(weight(w.text))); samples[i] = 9000 * (.35 + .65 * Math.abs(Math.sin(Math.PI * p * beats))) * Math.min(1, p * 14, (1 - p) * 14) * (Math.sin(x * 2 * Math.PI * (150 + n % 5 * 12)) + .5 * Math.sin(x * 2 * Math.PI * (900 + n % 3 * 210))) / 1.5; }
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + samples.length * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(samples.length * 2, 40);
  Buffer.from(samples.buffer).copy(wav, 44);
  return {wav, words, samples: Float32Array.from(samples, v => v / 32768), seconds: samples.length / rate};
}
// Times for every character sent, with directions squeezed into the breath before a word.
export function timed(script, {words}) {
  const characters = Array.from(script), start = [], end = []; let inside = false, at = -1, k = 0, now = 0, open = false;
  for (const ch of characters) {
    if (ch === '[') inside = true;
    if (inside || /\s/.test(ch)) { start.push(now); end.push(now); if (ch === ']') inside = false; open = false; continue; }
    if (!open) { at++; k = 0; open = true; }
    const w = words[at], step = (w.to - w.from) / Array.from(w.text).length;
    start.push(w.from + k * step); end.push(now = w.from + ++k * step);
  }
  return {characters, character_start_times_seconds: start, character_end_times_seconds: end};
}
const json = (body, status = 200) => new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
export function double(key, {left = 50000, alignment = timed} = {}) {
  const calls = [], spoken = [];
  return {calls, spoken, async request(url, options = {}) {
    const {pathname, hostname} = new URL(url), body = options.body && JSON.parse(options.body);
    calls.push({url: String(url), method: options.method ?? 'GET', keyed: !!options.headers?.['xi-api-key']});
    if (hostname === 'storage.googleapis.com') return new Response(reading('Halo semua.').wav);
    if (hostname !== 'api.elevenlabs.io') throw Error('Unexpected host ' + hostname);
    if (options.headers['xi-api-key'] !== key) return json({detail: {status: 'invalid_api_key', message: 'Invalid ' + options.headers['xi-api-key']}}, 401);
    if (pathname === '/v1/models') return json([{model_id: 'eleven_v4', model_rates: {character_cost_multiplier: 1}}, {model_id: 'eleven_multilingual_v2', model_rates: {character_cost_multiplier: 1}}]);
    if (pathname === '/v1/user/subscription') return json({tier: 'creator', character_count: 100000 - left, character_limit: 100000});
    if (pathname === '/v2/voices') return json({voices: [{voice_id: 'voiceRiver0001', name: 'River', category: 'premade', labels: {language: 'en'}}, {voice_id: 'voiceBintang01', name: 'Bintang', category: 'professional', labels: {language: 'id', gender: 'male'}, preview_url: 'https://storage.googleapis.com/sample.wav'}], has_more: false});
    if (/^\/v1\/text-to-speech\/[^/]+\/with-timestamps$/.test(pathname)) {
      spoken.push(body);
      const voice = reading(body.text), mp3 = execFileSync(process.env.TARANOXA_FFMPEG || 'ffmpeg', ['-v', 'error', '-f', 'wav', '-i', 'pipe:0', '-ar', '44100', '-b:a', '128k', '-f', 'mp3', 'pipe:1'], {input: voice.wav, maxBuffer: 2e7});
      return json({audio_base64: mp3.toString('base64'), alignment: alignment(body.text, voice)});
    }
    return json({detail: {status: 'not_found'}}, 404);
  }};
}
