// The reader. It turns a script into a plan: who is there, who speaks to whom, where, when, in what
// weather and with what feeling. A plan never mentions a style, so every style films the same story,
// and a film can change its style without changing what happens in it.
// It reads twice. The first time it only collects names, so that a narrator who says "Mika" in the
// first line already means the Mika who speaks in the last one.
import {answer, isMood} from './acting.mjs';
import {characters, direct, readCast, together} from './cast.mjs';
import {insideOf, spotWords} from './spots.mjs';
import {coloursOf, dressCast, guess, herNames, hisNames} from './wardrobe.mjs';

const tokens = text => String(text).toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu) ?? [];
const capital = word => word[0].toUpperCase() + word.slice(1), any = (list, flags = 'iu') => new RegExp('(?<![\\p{L}\\p{N}])(?:' + list.map(w => w.replace(/[^\p{L}\p{N} ]/gu, '.').replace(/ /g, '\\s+')).join('|') + ')(?:nya|ku|mu)?(?![\\p{L}\\p{N}])', flags);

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

// Feelings in words ----------------------------------------------------------------
// What a line makes someone feel, when the shared reading heard nothing special.
const heard = [
  ['laughing', /\b(ha(ha)+h?|wk(wk)+|tertawa|ngakak|laugh\w*)\b/i], ['crying', /\b(menangis|nangis|air mata|terisak|cry\w*|tears)\b/i], ['shocked', /\b(hah|apa\?!|astaga|ya ampun|kaget|terkejut|mustahil|hilang|what\?!|gone)\b|\?!|!\?/i], ['panic', /\b(tolong|gawat|terlambat|telat|cepat|aduh|help|hurry)\b/i],
  ['angry', /\b(marah|kesal|dasar|keterlaluan|sebal|angry)\b/i], ['stern', /\b(berhenti|jangan|dilarang|awas|diam|minggir|stop|halt)\b[^?]*!/i], ['scared', /\b(takut|seram|ngeri|gemetar|scared|afraid)\b/i], ['shy', /\b(malu|gugup|salah tingkah|shy)\b/i], ['love', /\b(cinta|sayang|kangen|rindu|suka kamu|love)\b/i], ['pleading', /\b(maaf|mohon|kumohon|please|sorry)\b/i],
  ['excited', /\b(hore|asyik|yes|berhasil|menang|akhirnya|ayo|hooray)\b/i], ['proud', /\b(bangga|hebat kan|proud)\b/i], ['smug', /\b(tentu saja|jelas|sudah kubilang|obviously)\b/i], ['tired', /\b(capek|lelah|lapar|tired)\b/i], ['sleepy', /\b(ngantuk|menguap|sleepy)\b/i], ['worried', /\b(khawatir|cemas|jangan-jangan|bagaimana kalau|worried)\b/i], ['sad', /\b(sedih|sendirian|kehilangan|sad|alone)\b/i], ['happy', /\b(senang|bahagia|terima kasih|happy|thanks?)\b/i],
];
export function feelingIn(text, mood = 'calm') { const found = heard.find(([, re]) => re.test(text)); if (found) return found[0]; if (mood && !['calm', 'curious'].includes(mood)) return mood; return /\?/.test(text) ? 'curious' : /!/.test(text) ? 'happy' : mood ?? 'calm'; }
// Drawn faces know twelve feelings. The richer ones are shown by the nearest.
const nearest = {laughing: 'happy', excited: 'happy', crying: 'sad', panic: 'scared', shy: 'worried', pleading: 'worried', smug: 'proud', sleepy: 'tired', disgust: 'angry', stern: 'angry'};
export const plainly = feeling => isMood(feeling) ? feeling : nearest[feeling] ?? 'calm';

// People ---------------------------------------------------------------------------
const human = c => ['Orang', 'Profesi', 'Petualang'].includes(c.group);
const byBase = new Map(characters.map(c => [c.id, c]));
// "budi" is a name of its character and "polisi" is a role. A role can be anybody's.
const namesOf = c => c.words.filter(w => tokens(c.name).includes(w) && !titles.test(w)), rolesOf = c => c.words.filter(w => !namesOf(c).includes(w));
const titles = /^(pak|bapak|bu|ibu|kak|kakak|mas|mbak|bang|abang|om|tante|mbah|eyang|opa|oma|kakek|kek|nenek|nek|dokter|dok|dr|profesor|prof|raja|ratu|putri|pangeran|kapten|chef|guru|paman|bibi|bude|pakde|ayah|mama|papa|bunda|tuan|nyonya|nona|mr|mrs|miss|sir)$/i;
const manly = /^(pak|bapak|mas|bang|abang|om|kakek|kek|opa|raja|pangeran|paman|pakde|ayah|papa|tuan|mr|sir)$/i, womanly = /^(bu|ibu|mbak|tante|nenek|nek|oma|ratu|putri|bibi|bude|mama|bunda|nyonya|nona|mrs|miss)$/i;
// Callings no character of the library answers to, and who plays them.
const callings = Object.entries({merchant: 'kasir pelayan barista pramusaji pemilik penjaja cashier waiter waitress', worker: 'sopir supir kurir montir ojek pengemudi masinis driver mechanic', boy: 'anak bayi murid siswa adik kid child student', teengirl: 'siswi mahasiswi', teen: 'mahasiswa teman sahabat pelajar kawan friend',
  man: 'tetangga detektif pencuri maling perampok tamu penumpang orang juri wartawan stranger thief detective guest neighbour neighbor', boss: 'manajer kepala presiden walikota gubernur bupati lurah manager president mayor', ghost: 'arwah roh setan spirit'}).flatMap(([base, words]) => words.split(' ').map(w => [w, base]));
// A role that is drawn as a woman, or as a man, by its usual character. The title decides.
const other = {teacher: 'boss', merchant: 'farmer', singer: 'coder', queen: 'king', doctor: 'teacher', scientist: 'teacher', police: 'worker', boss: 'teacher', chef: 'merchant'};
const female = new Set(['girl', 'teengirl', 'woman', 'hijab', 'grandma', 'teacher', 'merchant', 'singer', 'queen']);
function playerOf(name, everything) {
  const own = tokens(name), title = own.find(w => titles.test(w)), sex = own.some(w => womanly.test(w)) ? 'f' : own.some(w => manly.test(w)) ? 'm' : null;
  const role = characters.find(c => rolesOf(c).some(w => own.includes(w) && !['ibu', 'bapak', 'ayah', 'mama', 'papa', 'putri'].includes(w))) ?? byBase.get(callings.find(([w]) => own.includes(w))?.[1]);
  if (role) return {base: sex && human(role) && (sex === 'f') !== female.has(role.id) && other[role.id] || role.id, sex: sex ?? (human(role) ? female.has(role.id) ? 'f' : 'm' : null)};
  const called = characters.find(c => namesOf(c).some(w => own.includes(w)) && (human(c) || rolesOf(c).some(w => everything.has(w))));
  if (called && !title) return {base: called.id, sex: female.has(called.id) ? 'f' : 'm'};
  // A title alone, such as "Ibu", is somebody. A title with a name is that person.
  const base = guess(name); return {base: base === 'farmer' && sex === 'm' ? 'man' : base, sex: sex ?? (female.has(base) ? 'f' : 'm')};
}
// Two people in one story never look alike in a drawn style either: whoever shares a character with
// somebody else takes the next one of the same age. The colours are those the name has in the gentle
// town, so a drawing of somebody and their figure in three dimensions are one person.
const kin = {boy: ['boy', 'teen', 'coder', 'athlete'], girl: ['girl', 'teengirl', 'singer', 'hijab'], man: ['man', 'boss', 'worker', 'farmer'], woman: ['woman', 'merchant', 'teacher', 'hijab'], teen: ['teen', 'boy', 'coder', 'athlete'], teengirl: ['teengirl', 'girl', 'singer', 'hijab'], grandpa: ['grandpa', 'scientist'], grandma: ['grandma', 'teacher']};
const closets = {top: ['#4a86c8', '#e8695a', '#3f9d8a', '#e0a030', '#8a6ac0', '#5fa8c8', '#d9789a', '#6f9a52', '#c8553d', '#4f5f9a'], bottom: ['#33507d', '#4a4b63', '#5b4a46', '#2f5a5a', '#6a4a6a', '#3d4c6b']};
const code = text => { let a = 7; for (const ch of String(text).toLowerCase()) a = Math.imul(a ^ ch.codePointAt(0), 2654435761) >>> 0; return a % 99991; };
const colourful = c => c.group !== 'Buah dan sayur' && human(c) && !c.look.hat && !c.look.apron;
function distinct(people) {
  const taken = new Set(people.filter(p => !p.auto).map(p => p.base)), dressed = new Set(), worn = new Set(people.map(p => (p.colors ?? (p.auto ? {} : byBase.get(p.base).look)).top).filter(Boolean));
  for (const p of people) if (p.auto) { p.base = (kin[p.base] ?? [p.base]).find(b => !taken.has(b)) ?? p.base; taken.add(p.base); }
  const homes = dressCast(people.filter(p => !p.look).map(({base, name, sex}) => ({base, name, sex})), 'imut');
  for (const p of people) {
    const c = byBase.get(p.base), used = p.base + JSON.stringify(p.colors ?? null);
    // Somebody new who is not the character's own namesake gets clothes of their own.
    if (!p.look && !p.colors && colourful(c) && (dressed.has(used) || p.auto && !namesOf(c).includes(tokens(p.name).at(-1)))) { const n = code(p.name), pick = (list, k) => list[Math.floor(n / k) % list.length], free = closets.top.filter(c => !worn.has(c)); const own = coloursOf(homes.get(p.name)); p.colors = {...own, ...(worn.has(own.top) || own.top === c.look.top ? {top: pick(free.length ? free : closets.top, 1)} : {}), ...(own.bottom === own.top ? {bottom: pick(closets.bottom, 11)} : {})}; worn.add(p.colors.top); }
    else if (p.auto && !p.colors && !p.look) worn.add(c.look.top);
    dressed.add(p.base + JSON.stringify(p.colors ?? null));
  }
  return people;
}

// Names a narrator says --------------------------------------------------------------
const doing = /^((ber|me|mem|men|meng|meny|di|ter|ke)\p{L}{3,}|lari|jalan|pulang|pergi|datang|tiba|tidur|duduk|makan|minum|kaget|takut|senang|sedih|marah|nangis|naik|turun|jatuh|masuk|keluar|ingin|mau|akan|sudah|belum|tidak|nggak|juga|pun|langsung|mulai|selalu|hanya|cuma|punya|adalah|yang|sang|si|lalu|akhirnya|sendirian|terus|kembali|kini|masih|hampir|bangun|lupa|ingat|percaya|hidup|kerja|main|diam|bilang|is|was|runs?|ran|walks?|walked|says?|said|goes|went|wants?|has|had|feels?|looks?|sees?|saw|finds?|found)$/iu;
const leads = /^(bernama|namanya|panggil|si|sang|teman|sahabat|adik|kakak|anak|dan|dengan|bersama|kepada|untuk|melihat|memeluk|bertemu|mengejar|menolong|memanggil|menunggu|mencari|menghampiri|memandang|menatap|ajak|mengajak|named|called|and|with|meets?|sees?|calls?)$/iu;
// Capital letters that are no names of people.
const nobody = new Set(('senin selasa rabu kamis jumat sabtu minggu januari februari maret april mei juni juli agustus september oktober november desember indonesia jakarta bandung surabaya yogyakarta jogja bali jawa sumatra sumatera kalimantan sulawesi papua medan semarang malang bogor depok bekasi tokyo jepang korea cina china amerika inggris eropa asia afrika australia mesir arab india belanda jerman prancis tuhan allah islam kristen bumi matahari bulan mars venus jupiter saturnus uranus neptunus merkurius bima sakti ' +
  'aku saya kamu anda dia ia kami kita mereka ini itu negeri kota kabut sakura neon senja monday tuesday wednesday thursday friday saturday sunday january february march june july august october december earth sun moon god i he she they we you it the').split(' '));
const plainWords = new Set('semua setiap tiba malam pagi sore siang hari hujan lampu pintu angin langit orang anak daun bunga pohon rumah jalan mobil motor kereta kapal sungai gunung laut pantai hutan api air batu tanah awan salju badai petir suara cahaya bayangan waktu dunia hidup cinta hati mata tangan kaki kepala makanan uang buku surat ponsel telepon jam bel musik lagu cerita mimpi kabar berita tamu tempat ruang kursi meja kunci jendela dinding atap lantai kucing anjing burung ikan sapi kuda ular tikus nasi roti kopi teh kue telur sepatu baju tas topi payung sepeda bola hadiah pesta sekolah kantor pasar toko warung kelas guru dokter polisi raja ratu putri pangeran penjaga kakek nenek ibu ayah bapak paman bibi kakak adik'.split(' '));
export function namesIn(text, {sure = new Set(), often = new Set()} = {}) {
  const found = [], list = [...text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu)].map(m => ({word: m[0], at: m.index, end: m.index + m[0].length}));
  for (let i = 0; i < list.length; i++) {
    const {word, at, end} = list[i], low = word.toLowerCase(); if (!/^\p{Lu}[\p{Ll}'-]+$/u.test(word)) continue;
    const opens = i === 0 || /[.!?…"“]\s*$/.test(text.slice(0, at)), next = list[i + 1], before = list[i - 1]?.word ?? '', close = next && /^\s+$/.test(text.slice(end, next.at));
    // "Pak Joko" and "Nenek Siti" are one person.
    if (titles.test(word) && close && /^\p{Lu}\p{Ll}+$/u.test(next.word) && !nobody.has(next.word.toLowerCase())) { found.push({name: word + ' ' + next.word, at}); i++; continue; }
    if (nobody.has(low)) continue;
    const known = herNames.test(low) || hisNames.test(low) || sure.has(low), told = !opens && !plainWords.has(low) && (leads.test(before) || !next || !close || doing.test(next.word)) || opens && often.has(low) && close && doing.test(next.word);
    if (titles.test(word) ? !opens || close && doing.test(next.word) : known || told) found.push({name: word, at});
  }
  return found;
}

// The first reading: everybody the story needs.
function gather(lines, cast) {
  const everything = new Set(lines.flatMap(l => tokens(l.text))), people = cast.map(p => ({...p, said: 0, auto: false})), told = lines.filter(l => !l.speaker).map(l => l.text);
  // A title alone means whoever carries it: "Kakek" is Kakek Darma when he is the only grandfather.
  const known = name => { const own = tokens(name), key = own.join(' '), bare = own.every(w => titles.test(w)); return people.find(p => tokens(p.name).join(' ') === key) ?? (bare ? people.find(p => own.every(w => tokens(p.name).includes(w) || rolesOf(byBase.get(p.base)).includes(w))) : null) ?? people.find(p => { const theirs = tokens(p.name).filter(w => !titles.test(w)), mine = own.filter(w => !titles.test(w)); return theirs.length && mine.length && (theirs.every(w => mine.includes(w)) || mine.every(w => theirs.includes(w))); }); };
  const meet = (name, more = {}) => { let p = known(name); if (!p) { const {base, sex} = playerOf(name, everything), sameRole = !sex && people.find(q => q.base === base); if (sameRole) return sameRole; p = {base, name: capital(name).slice(0, 24), sex, said: 0, auto: true, ...more}; people.push(p); } return p; };
  // Those who speak come first. They are certain.
  for (const l of lines) if (l.speaker) { const base = !known(l.speaker) && people.find(p => !p.auto && p.base === playerOf(l.speaker, everything).base && tokens(l.speaker).every(w => titles.test(w) || rolesOf(byBase.get(p.base)).includes(w))); const p = base || meet(l.speaker); p.said++; l.who = p; }
  // Then whoever the narrator names, by name or by role.
  const opening = new Map(); for (const text of told) { const first = text.match(/^\p{Lu}[\p{Ll}'-]+/u)?.[0].toLowerCase(); if (first && !cast.length && !plainWords.has(first) && !/^(pe|per|ke|se)\p{L}+an$/u.test(first)) opening.set(first, (opening.get(first) ?? 0) + 1); }
  const lower = new Set(told.flatMap(t => t.match(/(?<![\p{L}])\p{Ll}[\p{L}'-]+/gu) ?? [])), often = new Set([...opening].filter(([w, n]) => n > 1 && !lower.has(w)).map(([w]) => w)), sure = new Set(told.flatMap(t => namesIn(t, {often}).map(f => f.name.toLowerCase())));
  for (const text of told) for (const {name} of namesIn(text, {sure, often})) if (people.length < 12) meet(name);
  return {people, everything, meet};
}

// Where someone is mentioned in a sentence, or -1. A name that is also an ordinary word, such as
// Bintang, needs its capital letter.
const ordinary = /^(bintang|bulan|surya|cahaya|mawar|melati|putri|raja|indah|intan|mega|tari|wulan|dewi|fajar|bayu|langit|hujan|senja|embun|kota|cinta|kasih|bunga|berlian|mutiara|satria|guntur|angkasa|samudra|awan)$/i;
function placeOfName(text, p, people) {
  const own = tokens(p.name), last = own.at(-1), c = byBase.get(p.base), alone = people.filter(q => q.base === p.base).length === 1, spots = [];
  const look = (word, strict) => { const m = text.match(any([word], strict ? 'u' : 'iu')); if (m) spots.push(m.index); };
  if (ordinary.test(last)) look(capital(last), true); else look(last, false);
  if (own.length > 1 && !titles.test(own[0])) look(own[0], false);
  // "Kakek" is the only grandfather here, whatever his name is.
  if (alone) for (const w of rolesOf(c)) if (w.length > 2 && !['like', 'putri'].includes(w)) look(w, false);
  if (alone && c.group === 'Hewan') for (const w of ['hewan', 'binatang', 'makhluk', 'satwa', 'animal', 'creature']) look(w, false);
  return spots.length ? Math.min(...spots) : -1;
}

// Time, weather and place ------------------------------------------------------------
const clocks = [['malam', any(['malam', 'malam-malam', 'tengah malam', 'larut', 'midnight', 'night', 'tonight'])], ['sore', any(['sore', 'senja', 'petang', 'magrib', 'maghrib', 'sunset', 'evening', 'dusk', 'matahari terbenam'])], ['pagi', any(['pagi', 'subuh', 'fajar', 'morning', 'sunrise', 'dawn', 'matahari terbit'])], ['siang', any(['siang', 'tengah hari', 'hari ini', 'noon', 'today', 'afternoon'])]];
const tomorrow = any(['besok', 'esok', 'keesokan', 'keesokan hari', 'hari berikut', 'hari selanjut', 'next day', 'the next morning', 'tomorrow', 'lusa']), afterwards = /\b(hari|minggu|bulan|tahun|days?|weeks?|months?|years?)(-\w+)?\s+(kemudian|berlalu|berselang|later|passed)\b/i;
export function timeIn(text) { const said = clocks.map(([id, re]) => [text.search(re), id]).filter(([at]) => at >= 0).sort((a, b) => a[0] - b[0])[0]?.[1]; return said ?? (tomorrow.test(text) ? 'pagi' : afterwards.test(text) ? 'siang' : null); }
const skies = [['wet', /\b(sehabis|setelah|selepas|usai|habis)\s+hujan|\bhujan(nya)?\s+(sudah\s+)?(reda|berhenti|usai|selesai)|\b(genangan( air)?|after the rain)\b/i], ['clear', /\b(cerah|reda|terik|sunny)\b/i], ['snow', /\b(salju|bersalju|snow\w*)\b/i], ['rain', /\b(hujan|gerimis|badai|kehujanan|rain\w*|storm\w*)\b/i], ['mist', /\b(berkabut|kabut|foggy|fog|mist\w*)\b/i]];
export const weatherIn = text => skies.find(([, re]) => re.test(text.replace(/\bNegeri Kabut\b/g, '')))?.[0] ?? null;
// Little words that may stand between "di" and the place itself.
const small = '(?:(?:sebuah|suatu|seluruh|semua|dalam|depan|belakang|dekat|samping|sebelah|atas|bawah|tengah|tepi|pinggir|ujung|seberang|sekitar|luar|sudut|arah|sana|si|the|a|an|his|her|their|my)\\s+){0,3}$';
const towards = new RegExp('(?<![\\p{L}])(?:di|ke|menuju|sampai|hingga|memasuki|tiba|mencapai|in|at|to|into|inside|near|on|toward|towards)\\s+' + small, 'iu'), passing = new RegExp('(?<![\\p{L}])(?:melewati|menyusuri|menyeberangi|through|along|past)\\s+' + small, 'iu'), from = new RegExp('(?<![\\p{L}])(?:dari|meninggalkan|keluar|from|leaving|out of)\\s+' + small, 'iu');
const unseen = /(?<![\p{L}])(?:tentang|soal|foto|gambar|lukisan|peta|membayangkan|teringat|mengingat|merindukan|rindu|bermimpi|mimpi|kunci|nama|seperti|bukan|about|photo of|dreams? of|like)\s+(?:(?:pada|akan|ke|di|sebuah|the|a)\s+){0,2}$/iu;
const front = /(?<![\p{L}])(?:depan|luar|halaman|teras|beranda|pekarangan|pagar|serambi|outside|in front of)\s+(?:(?:sebuah|the|a|his|her|my)\s+)?$/iu, leave = /\b(pulang|keluar|pergi|meninggalkan|bergegas|berangkat|leaves?|left|goes out|heads? home)\b/i;
// The place a sentence is set in: {spot, sure}. A word that only suggests one counts while the story
// has not said where it is, or when nobody is on stage.
export function spotIn(text, {loose = false, first = false} = {}) {
  const found = []; for (const {id, strong, weak} of spotWords) for (const [re, weight] of [[strong, 2], [weak, 1]]) for (const m of re ? text.matchAll(re) : []) {
    const before = text.slice(0, m.index); if (unseen.test(before) && !(loose && weight === 1)) continue;
    const opens = ['street', 'beach'].includes(id) && !before.trim(), at = towards.test(before) || /^(di|ke|in|at|to|on)\s/i.test(m[0]), left = !at && from.test(before);
    found.push({id: front.test(before) ? {house: 'yard', room: 'yard'}[id] ?? (insideOf(id) ? 'street' : id) : id, at: m.index, long: m[0].length, rank: left ? -1 : at ? 4 : passing.test(before) ? 2 : weight === 2 || opens ? 3 : 1, weak: weight === 1 && !opens});
  }
  // Where two names overlap, the longer one is meant: "rumah sakit" is not a home, and "di jalan
  // sakura" is not any street.
  const list = found.filter(f => !found.some(g => g !== f && g.long > f.long && g.at < f.at + f.long && f.at < g.at + g.long)), left = list.find(f => f.rank < 0), best = list.filter(f => f.rank > 0 && (!f.weak || loose || f.rank === 4)).sort((a, b) => b.rank - a.rank || a.at - b.at)[0];
  if (best) return {spot: best.id, sure: !best.weak}; if (left && leave.test(text)) return {spot: insideOf(left.id) ? 'street' : left.id, sure: true}; if (left && first) return {spot: left.id, sure: false}; return null;
}
// Things that follow "di" or "ke" and are no places, so nobody is told that a hand is unknown.
const noPlace = new Set('tangan tangannya tanganku tanganmu mata matanya hati hatinya kaki kepala wajah bahu pundak punggung pelukan pikiran mimpi dunia langit udara tanah lantai sini situ sana mana depan belakang samping atas bawah dalam luar tengah antara sekitar dekat sebelah kanan kiri arah tempat meja kursi lemari kotak tas saku dompet buku surat ponsel layar foto kertas dinding jendela pintu balik sela ujung akhir awal saat waktu hari jam menit tahun masa hadapan hadapannya sisi sisinya seluruh setiap semua jalan rumah bumi bulan air api hujan'.split(' '));
const spoken = /(?<![\p{L}])(?:di|ke)\s+(?:(?:sebuah|suatu|dalam|depan|dekat|sebelah|atas|belakang)\s+)?(\p{Ll}[\p{Ll}-]{3,})(?:\s+(\p{Ll}[\p{Ll}-]{3,}))?/gu;
const strangePlace = text => { for (const m of text.matchAll(spoken)) { const word = m[1].replace(/(nya|ku|mu)$/, ''); if (!noPlace.has(word) && !noPlace.has(m[1]) && !doing.test(word) && !characters.some(c => c.words.includes(word))) return word; } return null; };

// What a sentence names that the studio does not know: a place after "di" or "ke", or somebody with a
// capital letter who is not in the cast. The page shows these before a film is exported.
const before_ = /^(gunung|bukit|kota|jalan|jl|desa|pulau|sungai|danau|pantai|laut|sekolah|toko|warung|hotel|gedung|taman|pasar|stasiun|kampung|negeri|kerajaan|kabupaten|provinsi|planet|bintang|hari|bulan|tahun|film|lagu|buku|merek|gang|blok|pt|cv|the|mount|city|street|lake|river|planet)$/iu, goes = /^(di|ke|dari|menuju|in|at|to|from|near)$/iu;
export function doubts(text, people = []) {
  const out = [], own = new Set(people.flatMap(p => tokens(p.name))), list = [...text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu)].map(m => ({word: m[0], at: m.index})), known = spotIn(text, {loose: true});
  const strange = !known && strangePlace(text); if (strange) out.push({kind: 'place', word: strange});
  for (const [i, {word, at}] of list.entries()) { const low = word.toLowerCase().replace(/(nya|ku|mu)$/, ''), last = list[i - 1]?.word ?? ''; if (!/^\p{Lu}[\p{Ll}'-]{2,}$/u.test(word) || !i || /[.!?…:"“]\s*$/.test(text.slice(0, at)) || nobody.has(low) || titles.test(low) || plainWords.has(low) || own.has(low) || own.has(word.toLowerCase()) || before_.test(last) || /^\p{Lu}/u.test(last) && !own.has(last.toLowerCase()) || spotWords.some(w => w.strong && (w.strong.lastIndex = 0, w.strong.test(low)))) continue; const kind = goes.test(last) ? 'place' : 'name'; if (kind === 'place' && known) continue; if (!out.some(o => o.word === word)) out.push({kind, word}); }
  return out;
}

// The plan --------------------------------------------------------------------------
// People who belong somewhere are found there when they start a conversation nobody led into.
const homes = {woman: 'house', grandma: 'house', knight: 'gate', police: 'post', merchant: 'shop', teacher: 'school', doctor: 'hospital', king: 'castle', queen: 'castle'};
// What someone can do while they talk. Other verbs in a line are what they talk about.
const aloud = ['point', 'scold', 'wave', 'cheer', 'think', 'love', 'hug', 'sad', 'scared'], greeting = /\b(melambai\w*|halo|hai|dadah|salam|sampai jumpa|wav\w+|hello|goodbye)\b/i, telling = /\b(ber(kata|bicara|cerita|bisik|teriak)|bilang|menjawab|bertanya|said|says|ask\w*|tell\w*|whisper\w*|shout\w*)\b/i;
const both = /\b(mereka|keduanya|berdua|they|both)\b/i, crowd = /\b(semua orang|semuanya|everyone|everybody)\b/i, single = /\b(ia|dia|beliau|he|she)\b/i, theirs = /\p{L}{3,}nya(?!\p{L})|\b(his|her)\b/iu, resting = /\b(berdiri|diam|berhenti|menunggu|terdiam|mematung|duduk|stands?|stood|waits?|waited|stops?|stopped)\b/i, own = /\b(aku|saya|i|my|me|ku\p{Ll}{3,})\b/iu;
const lasting = new Set(['sad', 'crying', 'angry', 'scared', 'worried', 'love', 'tired', 'pleading']);
// Whoever listens feels something of their own about it.
const listening = {happy: 'happy', sad: 'worried', angry: 'worried', scared: 'worried', shocked: 'curious', love: 'happy', worried: 'worried', curious: 'calm', proud: 'happy', determined: 'curious', tired: 'worried'};
const habit = {sleep: 'house', work: 'office', read: 'school', eat: 'kitchen'};
// How people are called when they are spoken to.
const calls = [['grandpa', /^(kek|kakek|opa|mbah|eyang)$/i], ['grandma', /^(nek|nenek|oma)$/i], ['f', /^(bu|ibu|bunda|mama|mah|tante|bi|bibi|mbak|nyonya|madam|mom)$/i], ['m', /^(pak|bapak|ayah|yah|pa|papa|om|paman|mas|bang|abang|tuan|sir|dad)$/i], ['doctor', /^(dok|dokter|doctor)$/i], ['young', /^(nak|dik|adik|kid)$/i]];
function addressed(text, speaker, people, near) {
  const others = people.filter(p => p !== speaker), named = others.map(p => [placeOfName(text, p, people), p]).filter(([at]) => at >= 0).sort((a, b) => a[0] - b[0]);
  // "Haru, tunggu!" and "Satu lagi, Kek!" call someone. "Aku kira Budi" only talks about them.
  for (const [at, p] of named) { const rest = text.slice(at).replace(/^[\p{L}\p{N}'-]+(\s+\p{Lu}[\p{Ll}]+)?/u, ''), before = text.slice(0, at); if (/^\s*[,!?.…]/.test(rest) && (!before.trim() || /[,!?.…]\s*(tolong|hei|hai|halo)?\s*$/i.test(before) || /^\s*(hei|hai|halo|oi|eh|hey|hi|hello)\s*$/i.test(before)) || /^\s*(hei|hai|halo|oi|eh|hey|hi|hello)\s*$/i.test(before)) return p; }
  for (const m of text.matchAll(/(?<![\p{L}])([\p{L}]+)(?=\s*(?:[,!?.…]|$))/gu)) {
    const call = calls.find(([, re]) => re.test(m[1])); if (!call) continue; const before = text.slice(0, m.index); if (before.trim() && !/,\s*$/.test(before)) continue;
    // "Bu" is the one called Bu Ratna before it is any other woman.
    const suits = p => call[0] === 'young' ? ['grandpa', 'grandma', 'wizard'].includes(p.base) ? 0 : 1 : call[0].length > 1 ? p.base === call[0] ? 3 : 0 : sexOf(p) !== call[0] ? 0 : tokens(p.name).some(w => call[1].test(w)) ? 3 : ['boy', 'girl', 'teen', 'teengirl', 'hijab', 'singer'].includes(p.base) ? 0 : 2;
    const found = [...near, ...others.filter(p => !near.includes(p))].filter(p => p !== speaker && suits(p)).sort((a, b) => suits(b) - suits(a))[0]; if (found) return found;
  }
  return null;
}
const sexOf = p => p.look?.sex ?? p.sex ?? (female.has(p.base) ? 'f' : 'm');

// Somebody who looks at their own hands is filmed with their hands in the picture, and a short line right
// after it, such as "Wrinkled.", is about the hands too. Hands that have grown old stay old.
const ownHands = /(?<!\p{L})(?:melihat|lihat|menatap|tatap|memandang\w*|pandang\w*|memperhatikan|mengamati|menengok|look(?:s|ed|ing)?(?: down)? at|star(?:es?|ed|ing) at|gaz(?:es?|ed|ing) at)\s+(?:(?:kedua|dua|telapak|punggung|his|her|my|their|own|both)\s+){0,3}(?:tangan|jari|jemari|lengan|hands?|palms?|fingers?)(?:-\p{L}+)?(?:nya|ku)?(?:\s+sendiri)?(?!\s+\p{Lu}|\p{L})/iu, theirHands = /(?<!\p{L})(?:tangan|jari|jemari|kulit|lengan)(?:-\p{L}+)?(?:nya|ku)(?!\p{L})|(?<!\p{L})(?:his|her|my|their) (?:hands?|skin|fingers?)(?!\p{L})/iu, grown = /(?<!\p{L})(?:keriput|berkerut|menua|kisut|wrinkl\w*|aged)(?!\p{L})/iu;
function handsOf(beats) {
  let run = null; const old = new Set();
  beats.forEach((b, i) => {
    const who = b.actors[0], short = b.text.split(/\s+/).length <= 5, looks = !b.speaker && who && ownHands.test(b.text), goes = !b.speaker && who && run?.name === who.name && run.last === i - 1 && short && (theirHands.test(b.text) || grown.test(b.text) || b.text.split(/\s+/).length <= 2);
    if (looks) run = {name: who.name, from: i, last: i}; else if (goes) run.last = i; else if (run && run.last < i - 1) run = null;
    if (looks || goes) who.regard = goes ? 'closer' : 'hand';
    if (who && !b.speaker && grown.test(b.text) && (looks || goes || theirHands.test(b.text))) { old.add(who.name); if (run?.name === who.name) for (let k = run.from; k < i; k++) for (const a of beats[k].actors) if (a.name === who.name) a.aged = true; }
    for (const a of b.actors) if (old.has(a.name)) a.aged = true;
  });
}
export function readStory(text, {cast = [], split, parts = null, voiceover = false} = {}) {
  const lines = parts ? parts.map(part => ({text: part, speaker: null, label: null})) : script(text, split), chosen = readCast(cast), played = lines.some(l => l.speaker);
  const {people: all, meet} = gather(lines, chosen), told = lines.filter(l => !l.speaker).map(l => l.text).join(' ');
  // Somebody who tells the story as "I" is in it, unless the cast says who they are.
  if (!played && !chosen.length && all.length < 6 && !all.some(p => /^(aku|saya)$/i.test(p.name)) && /(?<![\p{L}])(aku|saya)(?![\p{L}])/iu.test(told)) meet('Aku', {base: 'boy', sex: 'm'});
  // Whoever the library finds by a role in the narrator's words joins under that role.
  const roles = direct(lines.map(l => l.speaker ? '' : l.text), all.slice(0, 6).map(({base, name}) => ({base, name}))).flatMap((s, i) => lines[i].speaker ? [] : s.actors);
  for (const a of roles) if (all.length < 6 && !all.some(p => p.name === a.name || p.base === a.base)) { const word = rolesOf(byBase.get(a.base)).find(w => any([w]).test(told)); all.push({base: a.base, name: word ? capital(word) : a.name, sex: human(byBase.get(a.base)) ? female.has(a.base) ? 'f' : 'm' : null, said: 0, auto: true, role: true}); }
  const weight = p => (p.auto ? 0 : 100) + p.said * 3 + lines.filter(l => placeOfName(l.text, p, all) >= 0).length, people = distinct(all.length > 6 ? [...all].sort((a, b) => weight(b) - weight(a)).slice(0, 6) : all), in_ = p => people.includes(p);
  const known = people.map(({base, name, colors, look}) => ({base, name, ...(colors ? {colors} : {}), ...(look ? {look} : {})})), happening = t => t.replace(/(?<!\p{L})(sebelum|before)\s+([\p{L}-]+)(\s+[\p{L}-]+)?/giu, (all, w, verb) => doing.test(verb) ? ' ' : all), steps = direct(lines.map(l => l.speaker ? l.speaker + ' berkata: ' + l.text : happening(l.text)), known, {voiceover: played || voiceover || !!parts}), calmly = played || voiceover || !!parts;
  const actor = (p, action, mood, prior) => ({...known[people.indexOf(p)], action, mood, ...(prior ? {prior} : {})}), mentioned = t => people.map(p => [placeOfName(t, p, people), p]).filter(([at]) => at >= 0).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
  // Whom the story follows: the first person the narrator names, or the first who speaks.
  const lead = people.find(p => !p.auto) ?? lines.filter(l => !l.speaker).map(l => mentioned(l.text)[0]).find(Boolean) ?? lines.find(l => l.who && in_(l.who))?.who ?? people[0] ?? null;
  const doomed = /\b(zombi\w*|zombie\w*|kiamat|wabah|apocalypse)\b/i.test(lines.map(l => l.text).join(' ')) || people.some(p => p.base === 'zombie');
  let spot = null, sure = false, time = null, weather = 'clear', subject = null, talk = [], company = [], shown = [], placed = -1; const notes = [], beats = [];
  lines.forEach((line, i) => {
    const {text: words, label} = line, step = steps[i], mine = step.actors[0], speaker = line.who && in_(line.who) ? line.who : null, base = {text: words, speaker: null, listener: null, label, felt: step.felt};
    if (line.speaker) {
      // A name alone after a question is the answer to it, not a call.
      // What people talk about does not move them, and does not change the hour. Only the narrator does.
      const who = speaker ?? lead, next = lines.slice(i + 1).find((l, k) => !l.speaker ? true : l.who !== line.who), asked = i && lines[i - 1].speaker && lines[i - 1].who !== line.who && /\?\s*$/.test(lines[i - 1].text) && /^[\p{L}'-]+(\s+[\p{L}'-]+)?\s*[.!]*$/u.test(words.trim()), called = asked ? null : addressed(words, who, people, company.filter(p => p !== who));
      const fresh = !company.includes(who) && !(i && lines[i - 1].called === who), home = homes[who.base], before = i && lines[i - 1].who === line.who ? lines[i - 1].partner : null; let moved = false; line.called = called;
      if (home && fresh && who !== lead && placed !== i - 1 && (company.length || !sure) && !talk.includes(who)) { if (spot !== home) { spot = home; company = []; talk = []; moved = true; } sure = true; }
      const partner = called ?? before ?? talk.findLast(p => p !== who) ?? (subject && subject !== who && (moved || i && !lines[i - 1].speaker && company.includes(subject)) ? subject : null) ?? (next?.speaker && in_(next.who) && next.who !== who ? next.who : null) ?? company.find(p => p !== who) ?? (subject && subject !== who ? subject : null);
      line.partner = partner; if (partner && !company.includes(partner)) company.push(partner); if (!company.includes(who)) company.push(who); talk = [...talk.filter(p => p !== who), who];
      // A feeling lasts for a few lines when nothing new is said about it. What someone was doing on the
      // way here is over once they talk.
      const plain_ = feelingIn(words, step.felt ? mine?.mood ?? 'calm' : 'calm'), kept = who.heart && i - who.heart.at < 4 && ['calm', 'curious'].includes(plain_) && lasting.has(who.heart.mood) ? who.heart.mood : who.heart && i - who.heart.at < 4 && plain_ === 'calm' && ['shocked', 'panic'].includes(who.heart.mood) ? 'worried' : plain_, feeling = plainly(kept); who.heart = {mood: kept, at: kept === plain_ || !who.heart ? i : who.heart.at};
      const action = aloud.includes(mine?.action) && !(mine.action === 'hug' && !partner) ? mine.action : 'talk';
      beats.push({...base, speaker: who.name, listener: partner?.name ?? null, spot, sure, time: time ?? 'siang', weather, actors: [actor(who, action, feeling), ...(partner ? [actor(partner, 'idle', listening[feeling] ?? 'calm')] : [])]}); return;
    }
    // The narrator ------------------------------------------------------------------
    const hour = timeIn(words), sky = weatherIn(words), nextDay = tomorrow.test(words) || afterwards.test(words) || hour === 'pagi' && time !== null && time !== 'pagi';
    if (sky) weather = sky; else if (nextDay) weather = 'clear'; if (hour) time = hour;
    const seen = mentioned(words), empty = !people.length, where = spotIn(words, {loose: empty || !sure, first: !spot}), strange = !where && strangePlace(words);
    if (where && doomed && ['mall', 'street', 'alley', 'shop', 'market'].includes(where.spot)) where.spot = 'ruins';
    if (strange) notes.push({kind: 'place', word: strange, line: i});
    if (where && (where.sure || !sure)) { if (!where.sure && mine && habit[mine.action] && where.spot !== 'cafe') where.spot = habit[mine.action]; if (where.spot !== spot) { company = company.filter(p => seen.includes(p)); talk = []; } spot = where.spot; sure = where.sure; placed = i; }
    else if (!sure && mine && habit[mine.action]) spot = habit[mine.action];
    else if (sure && insideOf(spot) && leave.test(words) && (seen.length || single.test(words) || theirs.test(words) || both.test(words))) { spot = 'street'; talk = []; }
    // Who is in the picture: those named, those meant by "they", the one meant by "he" or "she", or
    // everybody who was just talking.
    const listed = step.actors.map(a => people.find(p => p.name === a.name)).filter(Boolean), pair = both.test(words), recent = [...new Set([...talk].reverse().concat([...company].reverse(), subject ?? []))]; let present;
    // Those who talk right after "they" are the ones who were meant.
    const until = lines.findIndex((l, k) => k > i && !l.speaker), coming = [...new Set(lines.slice(i + 1, until < 0 ? undefined : until).filter(l => l.who && in_(l.who)).map(l => l.who))].filter(p => recent.includes(p));
    if (seen.length) { present = listed.length ? listed : seen.slice(0, 2); if (pair && present.length === 1) present = [...present, ...recent.filter(p => p !== present[0]).slice(0, 1)]; subject = present[0]; }
    else if (pair) { present = (coming.length > 1 && recent.length > 2 ? coming : recent.length > 1 ? recent : people).slice(0, 2); if (subject && present.includes(subject)) present = [subject, ...present.filter(p => p !== subject)]; }
    else if (crowd.test(words)) present = recent.length > 1 ? recent.slice(0, 3) : [subject ?? lead].filter(Boolean);
    else if (own.test(words) && people.some(p => /^(aku|saya)$/i.test(p.name))) present = [people.find(p => /^(aku|saya)$/i.test(p.name))];
    else if (!single.test(words) && !where && i && !lines[i - 1].speaker && shown.length > 1) present = shown;
    else if (!single.test(words) && !theirs.test(words) && !where && i && lines[i - 1].speaker && talk.length > 1) present = [...talk].reverse().slice(0, 2);
    else present = [subject ?? lead].filter(Boolean);
    if (mine?.action === 'hug' && present.length === 1) { const friend = recent.find(p => p !== present[0]); if (friend) present = [...present, friend]; }
    subject ??= present[0] ?? null; shown = present; company = [...company.filter(p => !present.includes(p)), ...present]; if (seen.length && !seen.some(p => talk.includes(p))) talk = []; if (present.length > 1) talk = [...present].reverse();
    // The narrator is talking, so the person in the picture only greets or speaks when told to.
    const does = (a, k) => { let action = a?.action ?? 'idle', mood = a?.mood ?? 'calm'; if (calmly) { if (action === 'wave' && !greeting.test(words)) { action = 'idle'; mood = 'calm'; } if (action === 'talk' && !telling.test(words)) action = 'idle'; } return [action, mood]; };
    const cast_ = present.slice(0, 3).map((p, k) => { const own_ = seen.length && step.actors.find(a => a.name === p.name) || (k ? {action: together(mine?.action) ? mine.action : 'idle', mood: answer[mine?.mood ?? 'calm']} : mine) || {}, [action, mood] = does(own_, k); return actor(p, action, mood, own_?.prior); });
    if (step.felt) for (const [k, p] of present.slice(0, 3).entries()) if (!k || cast_[k].mood !== 'calm') p.heart = {mood: cast_[k].mood, at: i};
    // Someone alone on a road is on their way, unless the line says that they stand.
    if (cast_.length === 1 && cast_[0].action === 'idle' && played && spot && !insideOf(spot) && !resting.test(words) && !step.felt && (single.test(words) || theirs.test(words)) && /\b(jalan|langkah|menuju|arah)\b/i.test(words)) cast_[0].action = 'walk';
    beats.push({...base, spot, sure, time: time ?? 'siang', weather, actors: cast_});
  });
  handsOf(beats);
  // Lines before the first word about the hour share it, when the story opens in one breath.
  return {lines, beats, played, notes, people: people.map((p, k) => ({...known[k], sex: sexOf(p), auto: p.auto, said: p.said}))};
}
