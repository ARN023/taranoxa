// Writing and directing narration for a synthetic voice. Three jobs: read a script the
// way an editor would, place directions the way a voice director would, and brief an AI
// that writes the first draft. Runs in Node and in the browser, without a network.
//
// Directions follow the ElevenLabs guide for v4: square brackets, describe the voice and
// never a sound effect, place them just before the words they change, and leave every
// word of the script alone. Pauses come from punctuation, because v4 has no SSML.
import {feelingIn} from './cast.mjs';
import {directions, estimate, spokenText, weight} from './speech.mjs';

export const tones = [
  {id: 'dokumenter', name: 'Dokumenter', about: 'Rendah, dekat, tidak buru-buru.', base: 'low, intimate documentary narration', back: 'steady, intimate narration', settings: {stability: .4, similarity: .8}},
  {id: 'misteri', name: 'Misteri', about: 'Berbisik ke telinga, menahan rahasia.', base: 'hushed, suspenseful narration', back: 'low, suspenseful narration', settings: {stability: .35, similarity: .8}},
  {id: 'cerita', name: 'Cerita hangat', about: 'Seperti mendongeng untuk satu orang.', base: 'warm, gentle storytelling', back: 'warm storytelling', settings: {stability: .4, similarity: .75}},
  {id: 'edukasi', name: 'Penjelasan', about: 'Jelas dan akrab, mudah diikuti.', base: 'clear, friendly explainer voice', back: 'clear, friendly narration', settings: {stability: .5, similarity: .75}},
  {id: 'semangat', name: 'Semangat', about: 'Cerah dan bertenaga.', base: 'bright, energetic delivery', back: 'upbeat narration', settings: {stability: .35, similarity: .75}},
  {id: 'horor', name: 'Horor', about: 'Pelan, dingin, tidak nyaman.', base: 'quiet, uneasy narration', back: 'quiet, uneasy narration', settings: {stability: .3, similarity: .8}},
];
export const toneOf = id => tones.find(t => t.id === id) ?? tones[0];

const turning = /^["“]?(tapi|tetapi|namun|sayangnya|anehnya|ternyata|padahal|sampai suatu|tiba-tiba|but|yet|however|strangely|suddenly)\b/i;
const naming = /\b(namanya adalah|dinamai|menamainya|dikenal sebagai|disebut|bernama|itulah|is called|known as|its name is)\b/i;
const calling = /\b(tulis|komentar|ikuti|follow|bagikan|menurutmu|kalau kamu|share|comment)\b/i;
export const lines = text => text.trim().split(/(?<=[.!?…]["”’)]*)\s+|\n+/).map(s => s.trim()).filter(s => spokenText(s));

// What each sentence does for the listener. The order of the tests is the order of force.
export function outline(text) {
  const list = lines(text), last = list.length - 1;
  return list.map((raw, i) => {
    const line = spokenText(raw), words = line.split(/\s+/).length, mood = feelingIn(line);
    const role = !i ? 'hook' : i === last && words <= 2 ? 'sign' : /\?["”]?$/.test(line) ? 'question' : naming.test(line) ? 'reveal' : turning.test(line) ? 'turn' : calling.test(line) && i >= last - 1 ? 'invite' : mood ? 'feeling' : i === last ? 'close' : 'tell';
    return {text: line, raw, words, mood, role, seconds: words ? line.split(/\s+/).reduce((n, w) => n + weight(w), 0) * .128 : 0};
  });
}
export const roles = {hook: 'Pembuka', turn: 'Belokan', question: 'Pertanyaan', reveal: 'Pengungkapan', feeling: 'Perasaan', invite: 'Ajakan', close: 'Penutup', sign: 'Tanda tangan', tell: 'Cerita'};

const moods = {
  scared: ['tense, voice tightening', 'barely above a whisper, afraid'], shocked: ['stunned', 'sharp intake, startled'], sad: ['softly, with sorrow', 'heavy-hearted, slower'], angry: ['controlled anger', 'firm, clipped'],
  worried: ['uneasy, measured pace', 'concerned, quieter'], love: ['tenderly', 'soft and affectionate'], happy: ['brighter, with quiet joy', 'smiling voice'], proud: ['warm and proud', 'assured, glowing'],
  determined: ['steady resolve, building', 'firm, rising energy'], tired: ['weary, slowing down', 'drained, quiet'], curious: ['intrigued, leaning in', 'curious, lighter'], calm: ['calm, unhurried', 'settled, gentle'],
};
const parts = {
  turn: ['lowering voice, intrigued', 'quieter, more serious', 'slower, as if sharing a secret'], question: ['genuinely wondering', 'curious, inviting an answer'], reveal: ['slower, with quiet awe', 'savoring the words, reverent'],
  invite: ['warm, conversational', 'friendly, direct'], close: ['softening, reflective', 'slower, letting it land'], sign: ['low, confident'],
};

// Units and symbols that voices stumble over. Plain numbers stay as digits: the service
// reads them in the chosen language, and they are easier to read on screen.
const spoken = [[/(\d)\s?km\/jam\b/gi, '$1 kilometer per jam'], [/(\d)\s?km\b/gi, '$1 kilometer'], [/(\d)\s?cm\b/g, '$1 sentimeter'], [/(\d)\s?mm\b/g, '$1 milimeter'], [/(\d)\s?kg\b/gi, '$1 kilogram'], [/(\d)\s?m\b/g, '$1 meter'], [/(\d)\s?°\s?C\b/g, '$1 derajat Celsius'], [/(\d)\s?%/g, '$1 persen'],
  [/(\d)\s?x\b/gi, '$1 kali'], [/\s&\s/g, ' dan '], [/\bdll\.?(?=\s|$|,)/gi, 'dan lain-lain'], [/\byg\b/gi, 'yang'], [/\bdgn\b/gi, 'dengan'], [/\btdk\b/gi, 'tidak'], [/\bkrn\b/gi, 'karena'], [/\butk\b/gi, 'untuk'], [/\bThn\.?\s/g, 'Tahun '], [/\bthn\.?\s/g, 'tahun '],
  [/\bRp\s?(\d{1,3}(?:\.\d{3})*|\d+)(?:,\d+)?/g, (_, n) => n + ' rupiah'], [/\s[-–—]\s/g, ', '], [/[*_#~`]+/g, ''], [/\p{Extended_Pictographic}\uFE0F?/gu, '']];
export function readable(text) {
  let out = text.normalize('NFC').replace(/\r/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/<[^>]{0,60}>/g, ' ').replace(/[<>{}]/g, ' ');
  for (const [from, to] of spoken) out = out.replace(from, to);
  return out.replace(/[ \t]+/g, ' ').replace(/ +([.,!?;:…])/g, '$1').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

// Adds directions to a script. A line that already has one is left as the writer made it.
export function perform(text, {tone = 'dokumenter', fresh = false} = {}) {
  const voice = toneOf(tone), source = readable(fresh ? spokenText(text) : text), list = outline(source), used = new Map(), out = [];
  const choose = options => { const key = options[0], n = used.get(key) ?? 0; used.set(key, n + 1); return options[n % options.length]; };
  let since = 0, away = false, before = '';
  list.forEach(({raw, text: line, words, mood, role}, i) => {
    if (directions(raw).length) { out.push(raw); since = 0; away = true; return; }
    let direction = null, body = line;
    if (role === 'hook') direction = voice.base;
    else if (role === 'sign') direction = parts.sign[0];
    else {
      // Room to breathe: only strong lines may follow another direction closely.
      const strong = ['reveal', 'question', 'turn'].includes(role), room = since >= (strong ? 7 : 14);
      if (room && (strong || ['close', 'invite'].includes(role))) direction = choose(parts[role]);
      else if (room && mood && moods[mood]) direction = choose(moods[mood]);
      // Directions carry on until something replaces them, so lead the voice back.
      else if (away && since >= 14) direction = voice.back;
    }
    if (direction === before) direction = null;
    // Hold the name back for a beat. Words stay the same, only the breath changes.
    if (role === 'reveal') body = body.replace(/\b(adalah|sebagai|disebut|menamainya|bernama)\s+(?=[\p{Lu}\p{L}][^.!?]{2,40}[.!?]$)(?!\.\.\.)/u, '$1... ');
    const pause = role === 'sign' || role === 'reveal' && i === list.length - 1 ? '[short pause] ' : '';
    out.push((direction ? pause + '[' + direction + '] ' : '') + body);
    since = direction ? words : since + words;
    if (direction) { away = role !== 'hook' && direction !== voice.back; before = direction; }
  });
  return out.join('\n\n');
}

const stiff = [[/\bmerupakan\b/i, 'merupakan'], [/\badalah merupakan\b/i, 'adalah merupakan'], [/\bdalam rangka\b/i, 'dalam rangka'], [/\bdikarenakan\b/i, 'dikarenakan'], [/\bdimana\b/i, 'dimana'], [/\bpada dasarnya\b/i, 'pada dasarnya'], [/\bguna (untuk|me)/i, 'guna untuk'], [/\btersebut\b.*\btersebut\b/i, 'tersebut (berulang)']];
// Notes an editor would leave. Every one names the line and says what to do.
export function review(text, {limit = 60, directed = true} = {}) {
  const clean = spokenText(readable(text)), list = outline(text), notes = [], say = (level, message, line) => notes.push({level, message, ...(line === undefined ? {} : {line})});
  if (!clean) return {seconds: 0, characters: 0, words: 0, notes, score: 0};
  const {seconds} = estimate(text), words = clean.split(/\s+/).length, quote = s => '“' + (s.length > 46 ? s.slice(0, 44).trim() + '…' : s) + '”';
  if (seconds > limit - .5) say('penting', 'Perkiraan ' + Math.round(seconds) + ' detik, batasnya ' + limit + '. Potong sekitar ' + Math.ceil((seconds - limit + 2) * 2.2) + ' kata.');
  const [first] = list;
  if (/^(halo|hai|hi|hello|selamat (pagi|siang|sore|malam|datang)|pada video|di video|kali ini|jumpa|welcome)/i.test(first.text)) say('penting', 'Pembuka ini menyapa, belum memancing. Mulai dari hal paling aneh atau paling mengancam di ceritamu.', 0);
  else if (first.words > 16) say('saran', 'Kalimat pembuka ' + first.words + ' kata. Padatkan ke 6–14 kata supaya janjinya sampai sebelum orang menggeser layar.', 0);
  else if (!/\?|\d|kamu|bayangkan|pernah|satu-satunya|mampu|tanpa|tidak|tak|bukan|hilang|rahasia|aneh|tak satu pun|suatu|setiap|you|imagine|never|only/i.test(first.text)) say('saran', 'Pembuka belum meninggalkan pertanyaan. Tambahkan hal yang janggal, taruhannya, atau “kamu”.', 0);
  else say('baik', 'Pembuka langsung memancing rasa ingin tahu.', 0);
  if (list.length > 3 && !list.some(x => x.role === 'turn' || /\b(tapi|tetapi|namun|ternyata|anehnya|sayangnya|padahal|but|yet|however)\b/i.test(x.text))) say('saran', 'Belum ada belokan. Selipkan satu kalimat “Tapi…”, “Anehnya…”, atau “Ternyata…” di tengah.');
  list.forEach((x, i) => { if (x.words > 20) say('penting', quote(x.text) + ' panjangnya ' + x.words + ' kata. Pecah jadi dua, satu gagasan per napas.', i); });
  const sizes = list.map(x => x.words), mean = words / list.length, spread = Math.sqrt(sizes.reduce((n, w) => n + (w - mean) ** 2, 0) / sizes.length) / mean;
  if (list.length > 4 && spread < .26) say('saran', 'Panjang kalimatnya hampir sama semua, jadi iramanya rata. Selingi dengan kalimat 3–5 kata setelah kalimat panjang.');
  for (const [find, name] of stiff) { const i = list.findIndex(x => find.test(x.text)); if (i >= 0) say('saran', 'Kata “' + name + '” terdengar seperti laporan. Ucapkan seperti bercerita ke teman.', i); }
  const starts = list.map(x => x.text.split(/\s+/)[0].toLowerCase());
  starts.forEach((w, i) => { if (i > 1 && w === starts[i - 1] && w === starts[i - 2]) say('saran', 'Tiga kalimat berturut-turut diawali “' + w + '”. Ubah salah satunya.', i); });
  const end = list.filter(x => x.role !== 'sign').at(-1);
  if (list.length > 3 && /^(jadi kesimpulannya|kesimpulannya|sekian|demikian|jangan lupa|terima kasih)/i.test(end.text)) say('saran', 'Penutupnya mengakhiri, belum membekas. Simpan fakta atau nama paling kuat untuk kalimat terakhir.', list.indexOf(end));
  else if (list.length > 3 && end.words > 18) say('saran', 'Kalimat terakhir terlalu panjang untuk diingat. Akhiri dengan kalimat pendek.', list.indexOf(end));
  if (/<break|<\/?(speak|prosody|emphasis)/i.test(text)) say('penting', 'Eleven v4 tidak mengenal tag <…>. Pakai titik, elipsis, atau [short pause].');
  const tags = directions(text), rate = tags.length / Math.max(1, words);
  if (directed && !tags.length) say('saran', 'Belum ada arahan suara. Tekan Arahkan suara supaya emosinya naik turun.');
  if (tags.length > 3 && rate > 1 / 7) say('saran', 'Arahan suaranya terlalu rapat (' + tags.length + ' untuk ' + words + ' kata). Sisakan yang paling penting, kira-kira satu tiap 10–20 kata.');
  const noise = tags.find(t => /music|gunshot|explosion|applause|clap|thunder|wind|rain|door|footstep/i.test(t));
  if (noise) say('saran', noise + ' meminta efek, bukan cara bicara. Efek sudah dibuat studio, jadi arahan ini sebaiknya dihapus.');
  const odd = clean.match(/\b\d{5,}\b|\b\d+[./]\d+[./]\d+\b|https?:\S+/);
  if (odd) say('saran', '“' + odd[0] + '” rawan salah baca. Tulis dengan kata-kata.');
  const penalty = notes.reduce((n, x) => n + ({penting: 22, saran: 9}[x.level] ?? 0), 0);
  return {seconds, characters: Array.from(text.trim()).length, words, notes, score: Math.max(5, 100 - penalty)};
}

// A brief for whichever AI the user likes. The answer can be pasted straight back.
export function brief(topic, {tone = 'dokumenter', seconds = 50, cast = []} = {}) {
  const voice = toneOf(tone), words = Math.round(seconds * 2.15);
  return ['Kamu penulis narasi video pendek berbahasa Indonesia, sekaligus pengarah suara untuk ElevenLabs Eleven v4.', 'Topik: ' + (topic.trim() || '[isi topik]') + '.', ...(cast.length ? ['Tokoh yang harus disebut namanya: ' + cast.join(', ') + '.'] : []),
    'Nada: ' + voice.name.toLowerCase() + '. ' + voice.about + ' Panjang ' + (words - 12) + ' sampai ' + (words + 6) + ' kata, sekitar ' + seconds + ' detik.', '',
    'Susunan:', '1. Pembuka 6–14 kata. Langsung ke hal paling janggal atau paling berisiko. Tanpa sapaan, tanpa “di video ini”.', '2. Kapan, di mana, siapa, dalam satu kalimat.', '3. Naikkan taruhannya. Tiap kalimat memberi satu fakta baru dan memunculkan satu pertanyaan.', '4. Satu belokan yang jelas, diawali “Tapi”, “Anehnya”, atau “Ternyata”.', '5. Jelaskan sebab-akibatnya dengan gambar yang bisa dibayangkan, bukan istilah.', '6. Tahan nama atau fakta terkuat sampai hampir akhir, lalu tutup dengan kalimat pendek yang membekas.', '',
    'Aturan bahasa: satu gagasan per kalimat, maksimal 18 kata. Campur kalimat panjang dengan kalimat 3–5 kata. Pakai “kamu”. Hindari “merupakan”, “dikarenakan”, dan “dalam rangka”. Tulis satuan dengan kata, misalnya “10 kilometer”. Jangan mengarang fakta, angka, atau kutipan. Kalau sesuatu masih dugaan, katakan itu dugaan.', '',
    'Arahan suara: tulis dalam bahasa Inggris di dalam kurung siku, tepat sebelum kata yang diubah. Mulai dengan [' + voice.base + ']. Setelah itu satu arahan tiap 10–20 kata, hanya saat emosinya berubah, misalnya [lowering voice, intrigued] atau [slower, with quiet awe]. Gambarkan cara bicara, jangan efek suara atau musik. Jeda memakai titik, elipsis (...), atau [short pause]. Jangan memakai SSML seperti <break>.', '',
    'Jawab hanya dengan naskahnya. Satu kalimat per baris, tanpa judul, nomor, emoji, atau penjelasan.'].join('\n');
}
