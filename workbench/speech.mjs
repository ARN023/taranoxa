// Spoken words and when they are heard. Works on a recording the user already has, on
// the character times ElevenLabs returns, and on plain text that has no voice yet.
// Nothing here touches the network, and the same input always gives the same times.

export const hz = 48000;
const units = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan'];
// Indonesian numbers as they are said, up to the trillions.
export function spell(n) {
  if (!Number.isSafeInteger(n) || n < 0 || n >= 1e15) return String(n);
  if (n < 10) return units[n];
  if (n === 10) return 'sepuluh';
  if (n === 11) return 'sebelas';
  if (n < 20) return units[n - 10] + ' belas';
  for (const [size, one, many] of [[1e12, 'satu triliun', 'triliun'], [1e9, 'satu miliar', 'miliar'], [1e6, 'satu juta', 'juta'], [1e3, 'seribu', 'ribu'], [100, 'seratus', 'ratus'], [10, '', 'puluh']]) {
    if (n < size) continue;
    const head = Math.floor(n / size), rest = n % size;
    return (head === 1 && one ? one : spell(head) + ' ' + many) + (rest ? ' ' + spell(rest) : '');
  }
}

// Directions in square brackets are for the voice, never for the screen.
const direction = /\[[^\]\n]{1,80}\]/g;
export const spokenText = script => script.replace(direction, ' ').replace(/[ \t]+/g, ' ').replace(/ +([.,!?;:…])/g, '$1').replace(/ *\n */g, '\n').trim();
export const directions = script => script.match(direction) ?? [];

// How long a word takes, in syllables. Consonants cost a little, numbers are read out.
export function weight(word) {
  const core = word.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');
  if (!core) return 0;
  if (/^\d+$/.test(core)) return spell(Number(core)).split(' ').reduce((n, w) => n + weight(w), 0);
  const vowels = core.replace(/(ai|au|oi)(?![aiueo])/g, 'a').match(/[aiueoyéè]/g)?.length ?? 0;
  // Letters read one by one, such as DNA.
  if (/^\p{Lu}{2,5}$/u.test(word.replace(/[^\p{L}]/gu, ''))) return core.length * 1.5;
  return Math.max(1, vowels) + core.replace(/[aiueoyéè]/g, '').length * .16;
}
const breath = word => /[.!?…]["”’')]*$/.test(word) ? 2 : /[,;:—–]["”’')]*$/.test(word) ? 1 : 0;

// Speech with silence between. Frames are ten milliseconds.
export function pauses(samples, rate = hz) {
  const step = Math.round(rate / 100), count = Math.floor(samples.length / step), level = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    let sum = 0, last = 0;
    // The first difference favours consonants, which are quiet but still speech.
    for (let k = i * step; k < (i + 1) * step; k++) { const x = samples[k]; sum += x * x + 6 * (x - last) ** 2; last = x; }
    level[i] = 10 * Math.log10(sum / step + 1e-10);
  }
  const smooth = level.map((_, i) => { let sum = 0, n = 0; for (let k = Math.max(0, i - 2); k <= Math.min(count - 1, i + 2); k++) { sum += level[k]; n++; } return sum / n; });
  const sorted = Float32Array.from(smooth).sort(), at = p => sorted[Math.min(count - 1, Math.floor(count * p))];
  const loud = at(.9), floor = at(.03), gate = Math.max(loud - 34, floor + (loud - floor) * .3);
  const gaps = [];
  for (let i = 0; i < count;) {
    if (smooth[i] >= gate) { i++; continue; }
    let j = i; while (j < count && smooth[j] < gate) j++;
    if (j - i >= 5 || i === 0 || j === count) gaps.push({from: i / 100, to: j / 100});
    i = j;
  }
  return {gaps, level: smooth, silent: loud < -58, seconds: samples.length / rate};
}

// Finds where each word of a known text is spoken. Phrases are matched to the pauses
// first, because punctuation is where people breathe. Words then share their phrase.
export function listen(samples, text, rate = hz) {
  const words = spokenText(text).split(/\s+/).filter(w => weight(w) > 0);
  if (!words.length) throw Error('Tulis teks narasinya supaya waktunya bisa dicocokkan.');
  const {gaps, level, silent, seconds} = pauses(samples, rate);
  if (silent) throw Error('Suara tidak terdengar di berkas ini.');
  const begin = gaps[0]?.from === 0 ? gaps[0].to : 0, finish = gaps.length && gaps.at(-1).to >= seconds - .02 ? gaps.at(-1).from : seconds;
  if (finish - begin < .3) throw Error('Suara tidak terdengar di berkas ini.');
  const rests = gaps.filter(g => g.from > begin && g.to < finish);
  const phrases = [];
  for (const [i, w] of words.entries()) {
    if (!i || breath(words[i - 1])) phrases.push({from: i, size: 0});
    const phrase = phrases.at(-1); phrase.to = i + 1; phrase.size += weight(w); phrase.rest = breath(w);
  }
  // Voiced time between two moments, without the rests inside.
  const marks = [{from: begin, to: begin}, ...rests, {from: finish, to: finish}], quiet = [0];
  for (let i = 1; i < marks.length; i++) quiet.push(quiet[i - 1] + (marks[i].to - marks[i].from));
  const voiced = (a, b) => marks[b].from - marks[a].to - (quiet[b - 1] - quiet[a]);
  const size = phrases.reduce((n, p) => n + p.size, 0), pace = voiced(0, marks.length - 1) / size;
  const n = phrases.length, m = marks.length, best = Array.from({length: n + 1}, () => new Float64Array(m).fill(Infinity)), back = Array.from({length: n + 1}, () => new Array(m));
  best[0][0] = 0;
  for (let i = 0; i < n; i++) for (let a = 0; a < m; a++) {
    if (best[i][a] === Infinity) continue;
    // A comma may be read straight through, so up to three phrases can share one breath.
    let sum = 0, skipped = 0;
    for (let k = i; k < Math.min(n, i + 3); k++) {
      sum += phrases[k].size;
      if (k > i) skipped += phrases[k - 1].rest === 2 ? 9 : 1.6;
      const expected = sum * pace;
      for (let b = a + 1; b < m; b++) {
        const long = voiced(a, b);
        if (long > expected * 2.6 + .6) break;
        if (k + 1 === n !== (b === m - 1)) continue;
        const rest = marks[b].to - marks[b].from, wanted = phrases[k].rest === 2 ? .34 : .17;
        const off = (long - expected) / (.1 + .13 * Math.sqrt(expected) + .06 * expected);
        // A rest passed over inside a phrase is a missed breath if it is long.
        let passed = 0; for (let x = a + 1; x < b; x++) { const d = marks[x].to - marks[x].from; if (d > .16) passed += (d - .16) * 14; }
        const cost = best[i][a] + off * off + skipped + passed + (b === m - 1 ? 0 : Math.max(0, wanted - rest) * 12);
        if (cost < best[k + 1][b]) { best[k + 1][b] = cost; back[k + 1][b] = [i, a]; }
      }
    }
  }
  const spans = [];
  if (best[n][m - 1] < Infinity) for (let i = n, b = m - 1; i > 0;) { const [j, a] = back[i][b]; spans.unshift({from: phrases[j].from, to: phrases[i - 1].to, start: marks[a].to, end: marks[b].from}); i = j; b = a; }
  else spans.push({from: 0, to: words.length, start: begin, end: finish});
  const out = [];
  for (const span of spans) {
    const list = words.slice(span.from, span.to), inside = rests.filter(r => r.from > span.start && r.to < span.end), total = list.reduce((k, w) => k + weight(w), 0);
    const still = inside.reduce((k, r) => k + r.to - r.from, 0), speed = (span.end - span.start - still) / total;
    let t = span.start, sum = 0;
    list.forEach((text, i) => {
      const from = t;
      sum += weight(text);
      let to = span.end;
      if (i < list.length - 1) {
        // The even split, moved past the rests before it, then to the quietest moment nearby.
        to = span.start + sum * speed; for (const r of inside) if (r.from < to) to += r.to - r.from;
        const reach = Math.min(.09, (to - from) * .35), rest = inside.find(r => Math.abs(r.from - to) < .22 || r.from <= to && r.to >= to);
        if (rest && rest.from > from + .05) to = rest.from;
        else { let low = Infinity, where = to; for (let k = Math.ceil((to - reach) * 100); k <= (to + reach) * 100; k++) { const v = (level[k] ?? 0) + Math.abs(k / 100 - to) * 40; if (v < low) { low = v; where = k / 100; } } to = Math.max(from + .04, where); }
        t = inside.find(r => Math.abs(r.from - to) < .005)?.to ?? to;
      }
      out.push({text, from: round(from), to: round(Math.max(from + .03, to))});
    });
  }
  return out;
}
const round = x => Math.round(x * 1000) / 1000;

// ElevenLabs times every character it was sent, directions included.
export function fromCharacters(script, alignment) {
  const {characters, character_start_times_seconds: start, character_end_times_seconds: end} = alignment ?? {}, letters = Array.from(script);
  if (![characters, start, end].every(a => Array.isArray(a) && a.length === characters.length) || !characters.length) throw Error('Data waktu suara tidak lengkap.');
  if (start.some((s, i) => !Number.isFinite(s) || !Number.isFinite(end[i]) || s < 0 || end[i] < s)) throw Error('Data waktu suara tidak valid.');
  // The service may drop directions from its answer, so match text, not positions.
  const same = characters.join('') === script, source = same ? letters : characters, out = [];
  let inside = false, word = null;
  source.forEach((ch, i) => {
    if (ch === '[') { inside = true; word = null; return; }
    if (inside) { if (ch === ']') inside = false; return; }
    if (/\s/.test(ch)) { word = null; return; }
    if (!word) out.push(word = {text: '', from: start[i], to: end[i]});
    word.text += ch; word.to = Math.max(word.to, end[i]);
  });
  const words = out.filter(w => weight(w.text) > 0).map(w => ({text: w.text, from: round(w.from), to: round(w.to)})), wanted = spokenText(script).split(/\s+/).filter(w => weight(w) > 0);
  const bare = w => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (words.length !== wanted.length || words.some((w, i) => bare(w.text) !== bare(wanted[i]))) throw Error('Waktu suara tidak cocok dengan naskah.');
  words.forEach((w, i) => { w.text = wanted[i]; if (i) w.from = Math.max(w.from, words[i - 1].from); w.to = Math.max(w.to, w.from + .02); });
  return words;
}

// Times for text that has not been spoken. The defaults come from calm documentary
// narration in Indonesian: about five and a half syllables a second, with rests.
export function estimate(script, {pace = .128} = {}) {
  let t = .15;
  const words = spokenText(script).split(/\s+/).filter(w => weight(w) > 0).map(text => {
    const from = t; t += weight(text) * pace;
    const to = t; t += [0, .17, .36][breath(text)] + (/(\.\.\.|…)/.test(text) ? .3 : 0);
    return {text, from: round(from), to: round(to)};
  });
  return {words, seconds: round((words.at(-1)?.to ?? 0) + .3)};
}

// Words grouped by sentence, with the breath that follows each.
export function sentences(words) {
  const out = [];
  words.forEach((w, i) => { if (!i || breath(words[i - 1].text) === 2) out.push([]); out.at(-1).push(w); });
  return out;
}

export function readWords(value, seconds) {
  if (!Array.isArray(value) || !value.length || value.length > 600) throw Error('Waktu kata tidak valid.');
  let last = 0;
  return value.map(({text, from, to}) => {
    if (typeof text !== 'string' || !text || text.length > 60 || ![from, to].every(Number.isFinite) || from < last - .001 || to <= from || to > seconds + .5) throw Error('Waktu kata tidak valid.');
    last = from;
    return {text, from, to};
  });
}
