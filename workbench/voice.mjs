// ElevenLabs for the studio. The key lives in this process only: it is never written to
// disk, never returned to the page and never logged. One approval buys the quoted requests, and
// nothing is retried, because every request costs the user credits.
import {createHash, randomUUID} from 'node:crypto';
import {fromCharacters, spokenText} from './speech.mjs';

import {assemble, planDub} from './dub.mjs';
import {plainAra} from './dialogue.mjs';

const host = 'https://api.elevenlabs.io';
export const models = [
  {id: 'eleven_v4', name: 'Eleven v4', about: 'Paling ekspresif. Mengikuti arahan suara dalam tanda [ ].', directed: true},
  {id: 'eleven_v4_turbo', name: 'Eleven v4 Turbo', about: 'Lebih cepat, juga mengikuti arahan suara.', directed: true},
  {id: 'eleven_multilingual_v2', name: 'Multilingual v2', about: 'Stabil dan rata. Tanda [ ] dilepas sebelum dikirim.', directed: false},
];
export const defaults = {model: 'eleven_v4', stability: .4, similarity: .8, strength: 0, language: 'id'};
const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;

async function take(body, limit) {
  const parts = []; let size = 0;
  for await (const chunk of body) { size += chunk.length; if (size > limit) throw Error('large'); parts.push(chunk); }
  return Buffer.concat(parts);
}

export function readSettings(value = {}) {
  const s = {...defaults, ...value};
  if (Object.keys(s).some(k => !['model', 'stability', 'similarity', 'strength', 'language', 'seed'].includes(k)) || !models.some(m => m.id === s.model) || ![s.stability, s.similarity, s.strength].every(v => within(v, 0, 1)) ||
    !['id', 'en', 'ms', 'jv', 'su', ''].includes(s.language) || s.seed !== undefined && !(Number.isInteger(s.seed) && s.seed >= 0 && s.seed <= 4294967295)) throw Error('Periksa pengaturan suara.');
  return s;
}

export function voiceStudio({request = fetch, key = ''} = {}) {
  let account = null, busy = false, known = new Map();
  const grants = new Map(), valid = k => typeof k === 'string' && /^[!-~]{16,200}$/.test(k);
  if (!valid(key)) key = '';
  const status = () => ({connected: !!account, waiting: !!key && !account, account, models, defaults});
  function forget() { key = ''; account = null; known = new Map(); grants.clear(); }
  async function remote(path, {body, limit = 2e6, timeout = 30000, signal} = {}) {
    let response;
    try {
      response = await request(host + path, {method: body ? 'POST' : 'GET', redirect: 'error', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(timeout)]) : AbortSignal.timeout(timeout),
        headers: {'xi-api-key': key, accept: 'application/json', ...(body ? {'content-type': 'application/json'} : {})}, body: body && JSON.stringify(body)});
    } catch (error) {
      signal?.throwIfAborted();
      throw Error(error.name === 'TimeoutError' ? 'ElevenLabs tidak menjawab tepat waktu. Periksa riwayat di akunmu sebelum mencoba lagi.' : 'ElevenLabs tidak terjangkau. Periksa koneksi internet.');
    }
    if (response.ok) {
      try { return JSON.parse((await take(response.body, limit)).toString('utf8')); } catch { signal?.throwIfAborted(); throw Error('Jawaban ElevenLabs tidak terbaca.'); }
    }
    let code = '';
    // Only the short machine code is kept. Messages from the service are not repeated.
    try { const {detail} = JSON.parse((await take(response.body, 20000)).toString('utf8')); code = String(detail?.status ?? detail?.code ?? ''); } catch {}
    const problem = Error({401: 'Kunci ElevenLabs ditolak. Salin ulang dari halaman API Keys.', 402: 'Paket ElevenLabs ini belum mendukung permintaan itu.', 403: 'Kunci ini tidak punya izin untuk itu. Aktifkan akses Text to Speech dan Voices.', 404: 'Suara itu tidak ada di akunmu.', 422: 'ElevenLabs menolak naskah atau pengaturannya.', 429: 'ElevenLabs sedang sibuk atau batas akun tercapai. Coba lagi sebentar.'}[response.status] ?? 'ElevenLabs gagal (HTTP ' + response.status + ').');
    if (/quota|credit/i.test(code)) problem.message = 'Kredit ElevenLabs tidak cukup untuk naskah ini.';
    if (/voice_not_fine_tuned|fine_tun/i.test(code)) problem.message = 'Suara ini belum siap untuk model itu. Pilih model atau suara lain.';
    if (/missing_permissions/i.test(code)) problem.message = 'Kunci ini tidak punya izin untuk itu. Aktifkan akses Text to Speech dan Voices.';
    problem.status = response.status;
    throw problem;
  }
  // The account view is optional: a key limited to speech is still a good key.
  async function look() {
    const rates = {};
    const list = await remote('/v1/models');
    if (!Array.isArray(list)) throw Error('Jawaban ElevenLabs tidak terbaca.');
    for (const m of list) if (models.some(x => x.id === m?.model_id)) rates[m.model_id] = within(m.model_rates?.character_cost_multiplier, 0, 20) ? m.model_rates.character_cost_multiplier : 1;
    let plan = null;
    try { const s = await remote('/v1/user/subscription'); if (Number.isFinite(s?.character_limit)) plan = {tier: String(s.tier ?? '').slice(0, 30), used: s.character_count ?? 0, limit: s.character_limit, resets: s.next_character_count_reset_unix ?? null}; } catch (error) { if (error.status === 401 && !Object.keys(rates).length) throw error; }
    return {rates, plan, left: plan ? Math.max(0, plan.limit - plan.used) : null};
  }
  const tidy = v => ({id: v.voice_id, name: String(v.name ?? 'Tanpa nama').slice(0, 80), category: String(v.category ?? ''), pro: v.category === 'professional', about: [v.labels?.gender, v.labels?.age, v.labels?.accent, v.labels?.use_case].filter(x => typeof x === 'string').join(' · ').slice(0, 90),
    indonesian: [v.labels?.language, ...(v.verified_languages ?? []).map(x => x?.language)].includes('id'), sample: typeof v.preview_url === 'string' ? v.preview_url : null});

  async function record({text, voiceId}, s, signal) {
    const voice = known.get(voiceId), v4 = s.model.startsWith('eleven_v4');
    const answer = await remote('/v1/text-to-speech/' + voiceId + '/with-timestamps?output_format=mp3_44100_128', {limit: 16e6, timeout: 180000, signal, body: {text, model_id: s.model,
      voice_settings: {stability: s.stability, similarity_boost: s.similarity, ...(v4 && voice?.pro ? {clone_strength: s.strength} : {})}, ...(v4 && s.language ? {language_code: s.language} : {}), ...(s.seed === undefined ? {} : {seed: s.seed})}});
    if (typeof answer?.audio_base64 !== 'string' || !/^[a-zA-Z0-9+/]+=*$/.test(answer.audio_base64)) throw Error('Jawaban ElevenLabs tidak berisi suara.');
    // The audio is paid for. If its times cannot be read, the caller measures them.
    let words = null;
    try { words = fromCharacters(text, answer.alignment); } catch {}
    if (account.left !== null) account.left = Math.max(0, account.left - Math.ceil(Array.from(text).length * (account.rates[s.model] ?? 1)));
    return {bytes: Buffer.from(answer.audio_base64, 'base64'), words, script: text, voice: voice?.name ?? voiceId, voiceId, settings: s};
  }

  return {
    status,
    clear() { if (busy) throw Error('Suara masih dibuat.'); forget(); return status(); },
    async connect(next) {
      if (busy) throw Error('Suara masih dibuat.');
      if (next !== undefined && next !== '') { if (!valid(next)) throw Error('Kunci API tidak lengkap. Salin seluruhnya dari ElevenLabs.'); account = null; known = new Map(); grants.clear(); key = next; }
      if (!key) throw Error('Masukkan kunci API ElevenLabs.');
      try { account = await look(); } catch (error) { if ([401, 403].includes(error.status)) forget(); throw error; }
      return status();
    },
    async voices(search = '') {
      if (!account) throw Error('Hubungkan ElevenLabs dulu.');
      if (typeof search !== 'string' || search.length > 60) throw Error('Pencarian terlalu panjang.');
      const found = await remote('/v2/voices?page_size=100&include_total_count=false' + (search.trim() ? '&search=' + encodeURIComponent(search.trim()) : ''), {limit: 12e6});
      if (!Array.isArray(found?.voices)) throw Error('Daftar suara tidak terbaca.');
      const list = found.voices.filter(v => /^[a-zA-Z0-9_-]{6,80}$/.test(v?.voice_id ?? '')).map(tidy);
      for (const v of list) known.set(v.id, v);
      // Voices trained for the user come first, then those that speak Indonesian.
      const rank = v => (['professional', 'cloned', 'generated'].includes(v.category) ? 0 : 2) + (v.indonesian ? 0 : 1);
      return {voices: list.sort((a, b) => rank(a) - rank(b) || (a.name < b.name ? -1 : 1)).map(({sample, ...v}) => ({...v, hearable: !!sample})), more: !!found.has_more};
    },
    // Samples come from public addresses, so the key is not sent with them.
    async sample(id) {
      const url = known.get(id)?.sample;
      if (!url) throw Error('Contoh suara tidak tersedia.');
      const {protocol, hostname} = new URL(url);
      if (protocol !== 'https:' || !(hostname === 'storage.googleapis.com' || hostname.endsWith('.elevenlabs.io'))) throw Error('Contoh suara tidak tersedia.');
      const response = await request(url, {redirect: 'error', signal: AbortSignal.timeout(20000)}).catch(() => null);
      if (!response?.ok) throw Error('Contoh suara tidak terbaca.');
      return {audio: (await take(response.body, 4e6).catch(() => { throw Error('Contoh suara terlalu besar.'); })).toString('base64')};
    },
    quote({script, voiceId, settings, style, cast, assignments, automatic = true}) {
      if (!account) throw Error('Hubungkan ElevenLabs dulu.');
      const s = readSettings(settings), directed = models.find(m => m.id === s.model).directed;
      if (typeof script !== 'string' || !spokenText(script) || script.length > 3000 || /[\x00-\x08\x0b-\x1f<>{}]/.test(script)) throw Error('Tulis naskahnya dulu, maksimal 3000 karakter dan tanpa tanda < > { }.');
      const dub = style === 'ara' && automatic === true ? planDub(script, cast, assignments, [...known.values()], directed) : null;
      if (!dub && (typeof voiceId !== 'string' || !/^[a-zA-Z0-9_-]{6,80}$/.test(voiceId))) throw Error('Pilih suara dulu.');
      const text = (directed ? script : spokenText(script)).replace(/\r/g, '').trim();
      const jobs = dub?.jobs ?? [{voiceId, text: style === 'ara' ? plainAra(text) : text}], sizes = jobs.map(job => Array.from(job.text).length);
      const characters = sizes.reduce((n, size) => n + size, 0);
      const cost = sizes.reduce((n, size) => n + Math.ceil(size * (account.rates[s.model] ?? 1)), 0);
      if (account.left !== null && cost > account.left) throw Error('Butuh sekitar ' + cost + ' kredit, sisa ' + account.left + '.');
      const ticket = randomUUID();
      if (grants.size >= 12) grants.delete(grants.keys().next().value);
      grants.set(ticket, {text, jobs, dub, s, until: Date.now() + 300000});
      const voice = dub ? jobs.length + ' suara Ara' : known.get(voiceId)?.name ?? voiceId;
      return {ticket, characters, cost, left: account.left, model: s.model, voice, ...(dub ? {roles:dub.roles, requests:jobs.length} : {}),
        digest: createHash('sha256').update(dub ? JSON.stringify(jobs) : jobs[0].text).digest('hex').slice(0, 12)};
    },
    async speak(ticket, approve, signal) {
      const grant = grants.get(ticket);
      grants.delete(ticket);
      if (!account || approve !== true || !grant || grant.until < Date.now()) throw Error('Tinjau naskah dan setujui satu permintaan suara.');
      if (busy) throw Error('Suara sebelumnya masih dibuat.');
      busy = true;
      try {
        const {text, jobs, dub, s} = grant;
        if (!dub) return {...await record(jobs[0], s, signal), script: text};
        const recordings = [];
        try {
          for (const job of jobs) recordings.push(await record(job, s, signal));
          const result = await assemble(dub, recordings);
          return {...result, script: text, voice: jobs.length + ' suara Ara', voiceId:'ara', settings:s, roles:dub.roles};
        } catch (error) {
          if (recordings.length) throw Error(error.message + ' ' + recordings.length + ' dari ' + jobs.length + ' rekaman sudah dibuat. Cek riwayat ElevenLabs sebelum mengulang.');
          throw error;
        }
      } finally { busy = false; }
    },
  };
}
