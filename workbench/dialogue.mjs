// Lines ----------------------------------------------------------------------------
// Words before a colon that open a line without anyone saying it.
const headings = /^(catatan|fakta|mitos|tips?|judul|contoh|jawab(an)?|pertanyaan|tanya|soal|kesimpulan|ingat|episode|bagian|bab|adegan|sumber|solusi|masalah|moral|pelajaran|penutup|pembuka|misi|waktu|tempat|lokasi|pukul|jam|tahun|bahan|cara|hasil|aturan|peringatan|langkah|hari|artinya|note|fact|myth|question|answer|step|rule|warning|scene|title|chapter|part)\b/i;
// Dialogue is written like a play, one line per speaker: "Ibu: Beli telur!". A line without a
// name belongs to the narrator. "[MISI BARU | Beli Telur | Kesabaran +1]" shows a notice over
// the sentence before it.
export function script(text, split) {
  const lines = [];
  for (const raw of text.split(/\n+/)) {
    let line = raw.trim(), label = null; if (!line) continue;
    line = line.replace(/\[([^\[\]|]{1,40}(?:\|[^\[\]|]{1,40}){1,2})\]/g, (_, found) => { label = found.split('|').map(s => s.trim()).join(' | ').slice(0, 60); return ' '; }).trim();
    if (!line) { if (label && lines.length) lines.at(-1).label = label; continue; }
    const found = line.match(/^(\p{L}[\p{L} .'-]{1,22}):\s+(\S.*)$/u), narrator = found && /^(narator|narrator)$/i.test(found[1].trim());
    const speaker = found && !narrator && !headings.test(found[1]) && found[1].trim().split(/\s+/).length <= 3 ? found[1].trim() : null, said = split(speaker || narrator ? found[2] : line);
    said.forEach((part, i) => lines.push({text: part, speaker, label: i === said.length - 1 ? label : null}));
  }
  return lines;
}

// Ara's *word* is an acting cue. Leave unmatched stars, multiplication and
// other styles' markup alone. Punctuation can sit inside or outside the pair.
const emphasis = /(?<![\p{L}\p{N}*])\*([\p{L}\p{N}][^\s*]*)\*(?![\p{L}\p{N}*])/gu;
export const plainAra = text => text.replace(emphasis, '$1');
const normalized = text => plainAra(text).replace(/\r/g, '').trim();
export const sameAraScript = (a, b) => normalized(a) === normalized(b);

// A label is direction for the cast, never part of a paid utterance.
const preferences = {
  narator: 'Bram', surya: 'Eyang', naya: 'Sari', dimas: 'Slamet', dita: 'Shamalia',
  jati: 'Dipta', raka: 'Angga',
};
const keyOf = name => (name || 'Narator').toLowerCase().replace(/\s+/g, ' ');
const identity = name => keyOf(name).replace(/^(pak|bu|mas|mbak|kak|bang|bapak|ibu) /, '');

export function dialogue(text, cast = []) {
  const lines = script(text, s => [s]);
  if (!lines.some(l => l.speaker)) return null;
  const roles = new Map();
  for (const line of lines) {
    const label = keyOf(line.speaker);
    const actor = line.speaker && cast.find(p => typeof p?.name === 'string' && keyOf(p.name) === label);
    const base = actor?.ara || identity(label);
    const key = !actor && Object.hasOwn(preferences, base) && base !== 'narator' ? base : label;
    const speaker = key !== label ? base[0].toUpperCase() + base.slice(1) : line.speaker;
    if (!roles.has(key)) roles.set(key, {key, speaker, base, type: actor?.base});
    line.role = roles.get(key);
  }
  return {roles: [...roles.values()], lines};
}

// Prefer the named Indonesian library when present. Reserve explicit choices first,
// then allocate distinct voices in a stable order independent of the script order.
export function assign(roles, voices, choices = {}) {
  const used = new Set(), picks = new Map();
  const set = (role, voice) => { used.add(voice.id); picks.set(role.key, voice); };
  for (const role of roles) {
    if (!Object.hasOwn(choices, role.key)) continue;
    const voice = voices.find(v => v.id === choices[role.key]);
    if (!voice) throw Error('Pilih ulang suara untuk ' + (role.speaker ?? 'Narator') + '.');
    set(role, voice);
  }
  const sorted = roles.slice().sort((a,b) => a.key.localeCompare(b.key));
  const pool = voices.slice().sort((a,b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  for (const role of sorted) {
    const name = preferences[role.base];
    const voice = name && pool.find(v => !used.has(v.id) && v.name.split(/[\s-]/)[0] === name);
    if (voice && !picks.has(role.key)) set(role, voice);
  }
  for (const role of sorted) {
    if (picks.has(role.key)) continue;
    const female = ['naya','dita','woman','girl','teengirl','grandma'].includes(role.base) || ['woman','girl','teengirl','grandma'].includes(role.type);
    const age = role.base === 'surya' || role.type === 'grandpa' ? 'old' : 'young';
    const score = v => (v.indonesian ? 8 : 0) + (v.about?.startsWith(female ? 'female' : 'male') ? 4 : 0) + (v.about?.includes(age) ? 2 : 0);
    const voice = pool.filter(v => !used.has(v.id)).sort((a,b) => score(b) - score(a))[0];
    if (!voice) throw Error('Suara berbeda belum cukup. Cari suara lagi atau pilih manual untuk tiap tokoh.');
    set(role, voice);
  }
  return roles.map(({key, speaker}) => ({key, speaker, voiceId: picks.get(key).id, name: picks.get(key).name}));
}
