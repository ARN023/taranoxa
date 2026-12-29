'use strict';
// The studio: narration in, a timeline out. The server owns every change. This page
// only draws, and sends the whole timeline back when it moves.
const $ = s => document.querySelector(s), app = $('#app'), modal = $('#modal'), sheet = $('#sheet');
const token = location.hash.slice(1) || sessionStorage.getItem('workbench');
if (token) sessionStorage.setItem('workbench', token);
history.replaceState({}, '', location.pathname);

const esc = x => String(x ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const icons = {
  script: 'M6 3h9l4 4v14H6zM9 10h7M9 14h7M9 18h4', template: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  sample: 'M12 3l8 5v8l-8 5-8-5V8zM4 8l8 5 8-5M12 13v8', media: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5', sound: 'M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12',
  play: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', start: 'M6 5v14M19 5L9 12l10 7z', undo: 'M9 7L4 12l5 5M4 12h10a6 6 0 016 6',
  redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 00-6 6', wide: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', cast: 'M12 4a3.5 3.5 0 110 7 3.5 3.5 0 010-7zM5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5', back: 'M15 5l-7 7 7 7',
};
const icon = name => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[name] + '"/></svg>';
const brand = '<button class="brand" data-act="home" aria-label="TARANOXA, ke beranda"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffd589" d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z"/></svg>TARANOXA</button>';

const looks = ['twilight', 'jade', 'polar', 'ochre'];
const eases = ['smooth', 'out', 'backOut', 'spring', 'elasticOut', 'bounceOut'];
const sizes = {light: {'9:16': [405, 720], '1:1': [540, 540], '16:9': [854, 480]}, full: {'9:16': [720, 1280], '1:1': [720, 720], '16:9': [1280, 720]}};

const S = {view: 'home', home: null, health: null, pid: '', data: null, selected: 0, frame: 0, playing: false, loop: 0,
  zoom: 1, quality: 'light', safe: true, left: 'script', right: 'clip', undo: [], redo: [], ratio: '9:16', look: 'twilight', idea: '',
  kit: null, style: 'kosmik', format: 'none', cast: [], group: '', people: [], casting: null, found: null};
const scenes = new Map();
const scratch = document.createElement('canvas');
// What the film sounds like. Remembered on this computer.
const sound = {on: true, narration: true, music: true, ambience: true, voices: false};
try { Object.assign(sound, JSON.parse(localStorage.getItem('sound') ?? '{}')); } catch {}
const soundNames = {narration: ['Narasi', 'Suara narator dari Ruang narasi'], music: ['Musik', 'Mengikuti perasaan tiap adegan'], ambience: ['Suasana dan efek', 'Udara tempat, langkah kaki, hujan, sapuan'], voices: ['Gumam tokoh', 'Suara tanpa kata saat tokoh bicara']};
const soundChecks = () => Object.entries(soundNames).filter(([k]) => k === 'narration' ? voiced() : k !== 'voices' || !voiced()).map(([k, [name, about]]) => '<label class="check"><input type="checkbox" data-sound="' + k + '"' + (sound[k] ? ' checked' : '') + '><span>' + name + '<small>' + about + '</small></span></label>').join('');
const voiced = () => !!S.data?.take && !S.data.take.missing;
let speaker, playing, reel = {key: '', buffer: null}, tape = {id: '', samples: null};
async function recording(id) {
  if (tape.id !== id) {
    const response = await fetch('/take', {method: 'POST', headers: {authorization: 'Bearer ' + token}, body: id});
    if (!response.ok) throw Error((await response.json().catch(() => ({}))).error || 'Rekaman narasi tidak terbaca.');
    const ints = new Int16Array(await response.arrayBuffer()), samples = new Float32Array(ints.length);
    for (let i = 0; i < ints.length; i++) samples[i] = ints[i] / 32768;
    tape = {id, samples};
  }
  return {samples: tape.samples, rate: 48000};
}
// The whole film is mixed once, then played from any point beside the picture.
async function mixdown() {
  const wanted = {music: sound.music, ambience: sound.ambience, voices: sound.voices, narration: sound.narration && voiced() && S.data.take.id};
  if (!sound.on || !Object.values(wanted).some(Boolean) || !S.total) return null;
  const key = JSON.stringify([S.pid, S.data.rev, wanted]);
  if (reel.key === key) return reel.buffer;
  notify('Menyiapkan suara…');
  const {soundtrack} = await import('/soundtrack.mjs');
  const clips = S.data.clips.map(c => ({start: c.start, length: c.length, inset: c.in, via: c.via, dissolve: c.dissolve, made: c.made ?? {}, text: c.caption}));
  const film = await soundtrack(clips, {...wanted, speech: wanted.narration ? await recording(wanted.narration) : null, hz: 24000, pause: () => new Promise(done => setTimeout(done))});
  speaker ??= new AudioContext();
  const buffer = speaker.createBuffer(2, film.left.length, film.hz);
  buffer.copyToChannel(film.left, 0); buffer.copyToChannel(film.right, 1);
  reel = {key, buffer};
  return buffer;
}
function hush() { try { playing?.stop(); } catch {} playing = null; }
const pictures = new Map();
const series = {tag: '', name: '', line: ''};
try { Object.assign(series, JSON.parse(localStorage.getItem('series') ?? '{}')); } catch {}
const seriesName = {tag: ['Label seri', 'FILE 014', 22], name: ['Nama di penutup', 'TARANOXA', 18], line: ['Kalimat di bawah nama', 'Beyond the known', 40]};
const seriesForm = () => '<div class="series">' + Object.entries(seriesName).map(([k, [name, hint, most]]) => '<label class="field"><span>' + name + '</span><input type="text" data-series="' + k + '" maxlength="' + most + '" placeholder="' + hint + '" value="' + esc(series[k]) + '"></label>').join('') + '</div>';
const chosenSeries = style => style === 'sinema' && Object.values(series).some(Boolean) ? {...series} : undefined;

let toastTimer;
function notify(message, bad = false) {
  const t = $('#toast');
  // An open dialog covers the page, so messages move into it.
  const home = modal.open ? modal : document.body;
  if (t.parentElement !== home) home.append(t);
  t.textContent = message; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = '', bad ? 7000 : 3000);
}
async function call(op, values = {}, file) {
  const response = await fetch(file ? '/' + op : '/v1', {method: 'POST', headers: {authorization: 'Bearer ' + token,
    'content-type': file ? 'application/octet-stream' : 'application/json', 'x-project': S.pid},
    body: file || JSON.stringify({pid: S.pid || undefined, op, ...values})});
  if (response.status === 403) throw Error('Sesi berakhir. Buka TARANOXA lagi dari peluncur.');
  const out = await response.json();
  if (!response.ok) throw Error(out.error || 'Permintaan gagal.');
  return out;
}
// Changes run one at a time so each sees the revision the previous one made.
let chain = Promise.resolve();
function run(task) {
  chain = chain.then(async () => {
    document.body.setAttribute('aria-busy', 'true');
    try { await task(); }
    catch (error) { notify(error.message, true); if (S.view === 'editor') await reload().catch(() => {}); }
    finally { document.body.removeAttribute('aria-busy'); }
  });
  return chain;
}

// Pictures for the pickers are drawn here from small sample scenes, then kept.
const breathe = () => new Promise(resolve => setTimeout(resolve));
async function drawPictures(names, list, tall) {
  for (const [i, scene] of list.entries()) {
    scratch.width = scratch.height = 320;
    window.Taranoxa.drawFrame(scratch, scene, 22);
    const small = document.createElement('canvas');
    small.width = 176; small.height = tall ? 190 : 116;
    // Only the figure is wanted, not the caption area under it.
    if (tall) small.getContext('2d').drawImage(scratch, 80, 36, 161, 174, 0, 0, 176, 190);
    else small.getContext('2d').drawImage(scratch, 0, 6, 320, 211, 0, 0, 176, 116);
    pictures.set(names[i], small.toDataURL('image/jpeg', .8));
    if (i % 4 === 3) await breathe();
  }
}
async function loadKit() {
  S.kit = await call('studioKit');
  for (const x of S.kit.styles) if (x.picture) pictures.set(x.id, x.picture);
  if (!S.kit.styles.every(x => pictures.has(x.id))) await drawPictures(S.kit.styles.filter(x => !x.picture).map(x => x.id), (await call('stylePreview')).scenes);
}
const faceKey = (style, p) => style + JSON.stringify([p.base, p.colors ?? {}]);
async function loadFaces(style, people) {
  const missing = people.filter((p, i) => !pictures.has(faceKey(style, p)) && people.findIndex(q => faceKey(style, q) === faceKey(style, p)) === i);
  for (let i = 0; i < missing.length; i += 40) {
    const part = missing.slice(i, i + 40);
    const {scenes: list, pictures: ready} = await call('castPreview', {style, people: part.map(({base, colors}) => ({base, colors}))});
    if (ready) part.forEach((p, k) => pictures.set(faceKey(style, p), ready[k]));
    else await drawPictures(part.map(p => faceKey(style, p)), list, true);
  }
}
const faceOf = (style, p) => p.face ? '<img alt="" src="' + p.face + '">' : pictures.has(faceKey(style, p)) ? '<img alt="" src="' + pictures.get(faceKey(style, p)) + '">' : '<span class="blank"></span>';
const styleName = id => S.kit.styles.find(x => x.id === id)?.name ?? id;
const styleCards = (current, act) => S.kit.styles.map(x => '<button class="card style' + (x.id === current ? ' on' : '') + '" data-act="' + act + '" data-arg="' + x.id + '" title="' + esc(x.about) + '" aria-pressed="' + (x.id === current) + '"><img alt="" src="' + pictures.get(x.id) + '"><b>' + esc(x.name) + '</b></button>').join('');
const storyGroups = () => [...new Set(S.kit.stories.map(x => x.group))];
const storyCards = act => S.kit.stories.filter(x => !S.group || x.group === S.group).map(x => '<button class="card template" data-act="' + act + '" data-arg="' + x.id + '"><img alt="" src="' + (x.picture ?? pictures.get(x.style)) + '"><b>' + esc(x.name) + '</b><small>' + esc(styleName(x.style) + (x.cast.length ? ' · ' + x.cast.map(c => c.name ?? S.kit.characters.find(k => k.id === c.base).name).join(', ') : '')) + '</small></button>').join('');
const groupChips = () => '<div class="chips groups" role="group" aria-label="Kelompok template">' + ['', ...storyGroups()].map(g => '<button data-act="group" data-arg="' + esc(g) + '" class="' + (g === S.group ? 'on' : '') + '">' + esc(g || 'Semua') + '</button>').join('') + '</div>';
const named = p => ({...p, name: p.name || S.kit.characters.find(k => k.id === p.base).name});

// The cast under the story: people picked by hand, then those the story brings along itself.
function castRow() {
  const chosen = new Set(S.cast.map(p => named(p).name.toLowerCase())), extra = (S.found?.people ?? []).map((p, i) => [p, i]).filter(([p]) => p.auto && !chosen.has(p.name.toLowerCase())), F = S.found;
  return S.cast.map((p, i) => '<span class="person">' + (S.style === 'ara' && p.ara ? araFace(p.ara) : faceOf(S.style, p)) + '<b>' + esc(named(p).name) + '</b><button class="quiet" data-act="dropCast" data-arg="' + i + '" aria-label="Hapus ' + esc(named(p).name) + '">✕</button></span>').join('') +
    extra.map(([p, i]) => '<span class="person found" title="Ditemukan di ceritamu">' + faceOf(S.style, p) + '<b>' + esc(p.name) + '</b><button class="quiet" data-act="editFound" data-arg="' + i + '" aria-label="Ubah ' + esc(p.name) + '">Ubah</button></span>').join('') +
    (S.cast.length < 6 ? '<button data-act="castDialog">+ Tambah pemeran</button>' : '') +
    (S.cast.length || extra.length ? '' : '<span class="muted">Sebut nama di cerita, atau tulis dialog seperti <b>Haru: Tunggu!</b> Tokohnya masuk sendiri.</span>') +
    (F ? '<p class="muted reading">' + (F.error ? esc(F.error) : F.scenes + ' adegan, sekitar ' + Math.round(F.seconds) + ' detik' + (F.places.length ? ' di ' + F.places.map(p => esc(p.name) + (p.near ? ' (diganti ' + esc(p.shown) + ')' : '')).join(', ') : '') + '.' + doubtLine(F.doubts)) + '</p>' : '');
}
const doubtLine = list => (list ?? []).length ? ' <span class="warn">Belum dikenal: ' + list.map(d => '“' + esc(d.word) + '”' + (d.kind === 'place' ? ' (tempat)' : ' (nama)')).join(', ') + '.</span>' : '';
// The story is read a moment after the last key, so typing never waits for it.
let reading, asked = 0;
function readSoon(wait = 650) { clearTimeout(reading); reading = setTimeout(readNow, wait); }
async function readNow() {
  const box = $('#idea'), text = box?.value.trim(), turn = ++asked; if (S.view !== 'home' || !box) return;
  let found = null;
  if (text) try { found = await call('readStory', {text, style: S.style, cast: S.cast.map(({base, name, colors, look}) => ({base, name, colors, look}))}); } catch (error) { found = {error: error.message, people: [], places: [], doubts: []}; }
  if (turn !== asked || S.view !== 'home') return;
  S.found = found; if (found?.people.length) await loadFaces(S.style, found.people.filter(p => p.auto)).catch(() => {});
  if (turn === asked && $('#cast')) $('#cast').innerHTML = castRow();
}

// Home
async function goHome() {
  stop(); S.view = 'home'; S.pid = '';
  [S.home, S.health] = await Promise.all([call('home'), S.health ?? call('system')]);
  await loadKit();
  await loadFaces(S.style, S.cast);
  drawHome();
}
const araFace = id => '<img alt="" src="/press/realm/' + esc(id) + '.jpg">';
function araGallery() {
  const cards = S.kit.roster.map(p => {
    const active = S.cast.some(a => a.ara === p.id);
    return '<button type="button" data-act="pickAra" data-arg="' + p.id + '" class="card' + (active ? ' on' : '') +
      '" aria-pressed="' + active + '" title="' + esc(p.outfit) + '">' + araFace(p.id) +
      '<b>' + esc(p.name) + '</b><small>' + esc(p.outfit) + '</small></button>';
  });
  return '<section class="ara-library"><b>Koleksi Ara</b> <span class="muted">Pilih pemeran atau sebut namanya dalam cerita.</span>' +
    '<div class="ara-grid">' + cards.join('') + '</div></section>';
}

function modelPicker(a, i) {
  const role = S.kit.roster.find(p => p.id === (a.ara ?? a.name.toLowerCase())) ?? (!i && S.kit.roster[0]);
  const list = S.kit.roster.map(p => '<option value="' + p.id + '"' + (role === p ? ' selected' : '') + '>' + esc(p.name + ' · ' + p.outfit) + '</option>');
  const location = S.kit.araSpots.find(p => p.id === role?.kind)?.name;
  return '<div class="ara-model">' + (role ? araFace(role.id) : '') + '<label class="field"><span>Model Ara</span>' +
    '<select data-stage="ara:' + i + '" aria-label="Model Ara ' + (i + 1) + '">' +
    (i && !S.kit.roster.some(p => p.id === a.name.toLowerCase()) ? '<option value=""' + (!role ? ' selected' : '') + '>Pemain kota</option>' : '') + list.join('') + '</select></label>' +
    (!i && location ? '<button class="quiet" data-act="araSet" data-arg="' + role.id + '">Pakai latar ' + esc(location) + '</button>' : '') +
    '</div>' + (role ? '' : dressForm(a));
}

function drawHome() {
  const projects = S.home.projects.slice(0, 12), strip = $('#styles')?.scrollLeft ?? 0, top = $('.home')?.scrollTop ?? 0;
  if ($('#idea')) S.idea = $('#idea').value;
  app.innerHTML = '<div class="home"><header>' + brand + '<span class="spacer"></span><a class="btn quiet" href="/">Studio klasik</a></header><main class="hero">' +
    '<h1>Mau bikin konten apa hari ini?</h1><p>Tulis ceritanya, pilih gaya dan pemeran. TARANOXA menyusun adegan yang bisa Anda ubah satu per satu.</p>' +
    (S.health.ffmpeg && S.health.ffprobe && S.health.browser ? '' : '<p class="banner">Ekspor MP4 butuh Chrome atau Edge serta FFmpeg (dengan libx264) dan FFprobe. Lengkapi dulu, lalu jalankan ulang TARANOXA.</p>') +
    '<div class="ask"><textarea id="idea" maxlength="1500" aria-label="Narasi" placeholder="Contoh: Sore itu Budi berjalan pulang sendirian. Tiba-tiba hujan turun. Budi melihat seekor kucing kedinginan.">' + esc(S.idea) + '</textarea>' +
    '<div class="strip" id="styles" role="group" aria-label="Gaya">' + styleCards(S.style, 'pickStyle') + '</div>' +
    (S.style === 'ara' ? araGallery() : '') + (S.style === 'sinema' ? seriesForm() : '') + '<div class="row people" id="cast" aria-label="Pemeran">' + castRow() + '</div>' +
    '<div class="row"><div class="seg" role="group" aria-label="Rasio">' + ['9:16', '1:1', '16:9'].map(r => '<button data-act="pickRatio" data-arg="' + r + '" class="' + (r === S.ratio ? 'on' : '') + '">' + r + '</button>').join('') + '</div>' +
    '<div class="chips" role="group" aria-label="Nuansa">' + looks.map(l => '<button data-act="pickLook" data-arg="' + l + '" class="' + (l === S.look ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
    '<select id="format" aria-label="Format">' + S.kit.formats.map(f => '<option value="' + f.id + '"' + (f.id === S.format ? ' selected' : '') + '>Format: ' + esc(f.name) + '</option>').join('') + '</select>' +
    '<span class="spacer"></span><button class="primary" data-act="create">Jadikan video ✦</button></div></div>' +
    '<div class="row helpers"><button data-act="voiceRoom">' + icon('sound') + 'Buat dengan suara narator</button><button class="quiet" data-act="copyPrompt">Salin prompt untuk ChatGPT / Claude</button><button class="quiet" data-act="localAI">Tulis dengan AI lokal</button><button class="quiet" data-act="blank">Proyek kosong</button></div>' +
    '<h3>Template cerita</h3>' + groupChips() + '<div class="grid">' + storyCards('template') + '</div>' +
    (projects.length ? '<h3>Proyek saya</h3><div class="grid">' + projects.map(p => '<button class="card" data-act="' + (p.film ? 'classic' : 'open') + '" data-arg="' + p.id + '">' +
      (p.thumb ? '<img alt="" src="' + esc(p.thumb) + '">' : '<span class="blank"></span>') + '<b>' + esc(p.title) + '</b><small>' +
      (p.film ? 'Film terpandu · Studio klasik' : p.refs.length + ' klip') + '</small></button>').join('') + '</div>' : '') + '</main></div>';
  $('#styles').scrollLeft = strip; $('.home').scrollTop = top; readSoon(S.found ? 0 : 120);
}

// Character picker. Choosing someone opens a small form for their name and colours.
async function castDialog() {
  if (S.view === 'home') S.idea = $('#idea').value;
  const style = S.view === 'home' ? S.style : S.data.style;
  const mine = S.kit.personas, base = S.kit.characters.map(({id}) => ({base: id}));
  sheet.innerHTML = '<p>Menggambar karakter…</p>';
  if (!modal.open) modal.showModal();
  modal.className = 'wide';
  await loadFaces(style, [...mine, ...base]);
  if (!modal.open) return;
  const card = (p, act, arg, title, about) => '<button class="card face" data-act="' + act + '" data-arg="' + arg + '">' + faceOf(style, p) + '<b>' + esc(title) + '</b><small>' + esc(about) + '</small></button>';
  sheet.innerHTML = '<div class="row"><h2 id="modal-title">Pilih karakter</h2><span class="spacer"></span><button class="quiet" data-act="close">Tutup</button></div>' +
    (mine.length ? '<h3>Karakter saya</h3><div class="grid faces">' + mine.map(p => card(p, 'casting', 'mine:' + p.id, p.name, S.kit.characters.find(c => c.id === p.base).label)).join('') + '</div>' : '') +
    [...new Set(S.kit.characters.map(c => c.group))].map(g => '<h3>' + esc(g) + '</h3><div class="grid faces">' + S.kit.characters.filter(c => c.group === g).map(c => card({base: c.id}, 'casting', 'base:' + c.id, c.name, c.label)).join('') + '</div>').join('');
}
const colorNames = {skin: 'Kulit', hair: 'Rambut', top: 'Baju', bottom: 'Bawahan'};
async function drawCasting() {
  const c = S.casting, base = S.kit.characters.find(k => k.id === c.base), style = S.view === 'home' ? S.style : S.data.style;
  await loadFaces(style, [c]);
  sheet.innerHTML = '<div class="row"><button class="quiet" data-act="castDialog">' + icon('back') + 'Semua karakter</button><span class="spacer"></span><button class="quiet" data-act="close">Tutup</button></div>' +
    '<div class="casting">' + faceOf(style, c) + '<div><h2 id="modal-title">' + esc(base.label) + '</h2><label class="field"><span>Nama di cerita</span><input type="text" id="person" maxlength="24" value="' + esc(c.name) + '"></label>' +
    '<div class="row">' + Object.entries(colorNames).map(([k, n]) => '<label class="tint"><input type="color" data-tint="' + k + '" value="' + (c.colors?.[k] ?? base.colors[k]) + '">' + n + '</label>').join('') + '</div>' +
    '<div class="row" style="margin-top:14px"><button class="primary" data-act="useCast">Pakai di cerita</button><button data-act="savePersona">' + (c.id ? 'Simpan perubahan' : 'Simpan ke Karakter saya') + '</button>' + (c.id ? '<button class="quiet" data-act="deletePersona">Hapus</button>' : '') + '</div></div></div>';
}
const chosenPerson = () => ({base: S.casting.base, name: $('#person').value.trim() || S.casting.name, ...(S.casting.colors ? {colors: S.casting.colors} : {}), ...(S.casting.look ? {look: S.casting.look} : {})});

// The people of Negeri Kabut are sewn on this computer the first time they are needed.
async function realm(body) {
  const response = await fetch('/realm', {method: 'POST', headers: {authorization: 'Bearer ' + token, 'content-type': 'application/json'}, body: JSON.stringify(body)});
  if (!response.ok) throw Error((await response.json().catch(() => ({}))).error || 'Pemain belum bisa disiapkan.');
  return response;
}
async function prepareRealm(list) {
  const {realmNeeds, realmName, hasResource, installResource, warm} = window.Taranoxa, found = list.filter(s => s.graph?.layers.some(l => l.space === 'realm'));
  if (!found.length) return;
  await document.fonts.load('700 20px "Cormorant Garamond"');
  const needs = [...new Map(found.flatMap(realmNeeds).map(n => [realmName(n), n])).entries()].filter(([name]) => !hasResource(name));
  const tell = text => { let box = $('#ready'); if (!text) { box?.remove(); return; } if (!box) { box = document.createElement('div'); box.id = 'ready'; box.setAttribute('role', 'status'); document.body.append(box); } box.textContent = text; };
  try {
    if (needs.length) { tell('Menyiapkan pemain…'); await realm({prepare: needs.slice(0, 120).map(([, need]) => need)}); }
    for (const [i, [name, need]] of needs.entries()) { tell('Menyiapkan pemain dan kain ' + (i + 1) + ' dari ' + needs.length + '. Hanya sekali untuk adegan ini.'); await installResource(name, 'realm', new Uint8Array(await (await realm({need})).arrayBuffer())); }
    // Each new place and face is prepared before it is drawn, so the page keeps responding.
    const seen = new Set(), [w, h] = sizes.light[S.data?.ratio ?? '9:16'], sheet_ = document.createElement('canvas'); sheet_.width = w; sheet_.height = h;
    for (const scene of found) { const layer = scene.graph.layers.find(l => l.space === 'realm'), parts = [JSON.stringify(layer.place), ...layer.cast.map(c => c.who ?? JSON.stringify(c.person))]; if (parts.every(p => seen.has(p))) continue; parts.forEach(p => seen.add(p)); tell('Menata panggung…'); await breathe(); await warm(sheet_, scene); }
  } finally { tell(''); }
}

// Editor
async function openProject(id) {
  stop(); S.pid = id; S.view = 'editor'; S.selected = 0; S.frame = 0; S.undo = []; S.redo = [];
  await reload();
}
async function sceneOf(ref) {
  if (scenes.has(ref)) return scenes.get(ref);
  const item = await call('scene', {ref});
  for (const file of item.files) await window.Taranoxa.installResource(...file);
  let image;
  if (item.image) { image = new Image(); image.src = 'data:image/png;base64,' + item.image; await image.decode(); }
  // The light preview skips supersampling and depth of field. Export never does.
  let light = item.scene;
  const lens = item.scene.graph?.direction?.lens;
  if (lens) {
    light = structuredClone(item.scene);
    const {focus, ...rest} = lens;
    light.graph.direction.lens = {...rest, smooth: false};
  }
  const entry = {...item, image, light, stored: item.scene};
  scenes.set(ref, entry);
  if (scenes.size > 96) scenes.delete(scenes.keys().next().value);
  return entry;
}
// Scenes with 3D people carry the finish of the film. The light preview draws them as a draft.
function polished(entry) {
  if (!entry.stored.graph?.layers.some(l => l.space === 'realm')) return entry;
  const key = JSON.stringify(S.data.finish ?? null);
  if (entry.finish === key) return entry;
  entry.finish = key; entry.scene = window.Taranoxa.refine(entry.stored, S.data.finish);
  entry.light = structuredClone(entry.scene); entry.light.graph.layers.find(l => l.space === 'realm').draft = true;
  return entry;
}
async function reload() {
  S.data = await call('clips');
  let start = 0;
  for (const clip of S.data.clips) {
    clip.start = start; clip.length = clip.out - clip.in; start += clip.length;
    clip.item = polished(await sceneOf(clip.ref));
  }
  await prepareRealm(S.data.clips.map(c => c.item.scene));
  await loadFaces(S.data.style, S.data.cast);
  S.total = start;
  S.selected = Math.max(0, Math.min(S.selected, S.data.clips.length - 1));
  S.frame = Math.max(0, Math.min(S.frame, S.total - 1));
  render();
  await thumbnails();
}
async function thumbnails() {
  let made = false;
  for (const clip of S.data.clips) {
    if (clip.thumb) continue;
    const [w, h] = sizes.light[S.data.ratio];
    scratch.width = w; scratch.height = h;
    window.Taranoxa.drawFrame(scratch, clip.item.light, Math.floor(clip.frames * .6), clip.item.image);
    const small = document.createElement('canvas');
    small.width = Math.round(w / 3); small.height = Math.round(h / 3);
    small.getContext('2d').drawImage(scratch, 0, 0, small.width, small.height);
    const thumb = small.toDataURL('image/jpeg', .72);
    for (const other of S.data.clips) if (other.ref === clip.ref) other.thumb = thumb;
    if (thumb.length <= 54000) await call('thumb', {ref: clip.ref, thumb});
    made = true;
  }
  if (made && S.view === 'editor') { drawTimeline(); paint(); }
}

function render() {
  const d = S.data;
  if (document.fullscreenElement && S.view === 'editor' && $('.stage')) document.exitFullscreen().catch(() => {});
  app.innerHTML = '<div class="editor"><header>' + brand + '<button class="quiet" data-act="home">' + icon('back') + 'Beranda</button><span class="title">' + esc(d.title) + '</span><span class="spacer"></span>' +
    '<div class="seg" role="group" aria-label="Rasio">' + ['9:16', '1:1', '16:9'].map(r => '<button data-act="ratio" data-arg="' + r + '" class="' + (r === d.ratio ? 'on' : '') + '">' + r + '</button>').join('') + '</div>' +
    '<button class="quiet" data-act="undo" title="Urungkan (Ctrl+Z)" aria-label="Urungkan"' + (S.undo.length ? '' : ' disabled') + '>' + icon('undo') + '</button>' +
    '<button class="quiet" data-act="redo" title="Ulangi (Ctrl+Y)" aria-label="Ulangi"' + (S.redo.length ? '' : ' disabled') + '>' + icon('redo') + '</button>' +
    '<button data-act="queue">Antrean</button><button class="primary" data-act="export"' + (d.clips.length && !d.film ? '' : ' disabled') + '>Ekspor MP4</button></header>' +
    '<div class="work"><nav aria-label="Alat">' + [['script', 'Naskah'], ['cast', 'Tokoh'], ['template', 'Template'], ['sample', 'Contoh'], ['media', 'Media'], ['sound', 'Suara']].map(([k, n]) =>
      '<button data-act="left" data-arg="' + k + '" class="' + (k === S.left ? 'on' : '') + '">' + icon(k) + n + '</button>').join('') + '</nav>' +
    '<aside class="left" id="left"></aside>' +
    '<main class="stage"><div class="screen"><div class="frame" data-ratio="' + d.ratio + '"><canvas id="canvas"></canvas>' +
    (S.safe && d.ratio === '9:16' ? '<div class="safe"><span>area aman</span></div>' : '') + '</div></div>' +
    (d.composed && d.composed !== d.ratio && d.narration ? '<div class="banner row">Adegan disusun untuk ' + d.composed + '. Teks bisa terpotong. <button data-act="recompose" title="Membuat proyek baru dari narasi awal. Proyek ini tetap tersimpan.">Proyek baru ' + d.ratio + ' dari narasi awal</button></div>' : '') +
    '<div class="transport"><button data-act="start" aria-label="Ke awal">' + icon('start') + '</button><button class="primary" data-act="play" id="play" aria-label="Putar">' + icon('play') + '</button>' +
    '<input type="range" id="scrub" min="0" max="' + Math.max(0, S.total - 1) + '" value="' + S.frame + '" aria-label="Posisi"><span class="time" id="time"></span>' +
    '<div class="seg" role="group" aria-label="Mutu pratinjau"><button data-act="quality" data-arg="light" class="' + (S.quality === 'light' ? 'on' : '') + '">Ringan</button><button data-act="quality" data-arg="full" class="' + (S.quality === 'full' ? 'on' : '') + '">Penuh</button></div>' +
    (d.ratio === '9:16' ? '<button data-act="safe" aria-pressed="' + S.safe + '">Area</button>' : '') + '<button data-act="full" id="full" title="Layar penuh (F)" aria-label="Layar penuh">' + icon('wide') + '</button></div></main>' +
    '<aside class="right" id="right"></aside></div>' +
    '<section class="timeline" aria-label="Lini masa"><div class="tools"><button data-act="split" title="Potong di posisi putar (S)">✂ Potong</button><button data-act="duplicate">⧉ Gandakan</button><button data-act="remove" title="Hapus (Delete)">✕ Hapus</button>' +
    '<span class="muted">' + d.clips.length + ' klip · ' + (S.total / 30).toFixed(1) + ' dtk</span><span class="spacer"></span><label class="muted" for="zoom">Zoom</label><input type="range" id="zoom" min="1" max="6" step=".25" value="' + S.zoom + '"></div>' +
    '<div class="tracks"><div class="names"><span></span><span>Adegan</span><span>Caption</span><span>Jalur gerak</span></div><div class="scroll" id="scroll"><div class="lanes" id="lanes"></div></div></div></section></div>';
  const canvas = $('#canvas');
  [canvas.width, canvas.height] = sizes[S.quality][d.ratio];
  drawLeft(); drawRight(); drawTimeline(); paint();
}

function drawLeft() {
  const box = $('#left');
  if (!box) return;
  if (S.left === 'script') box.innerHTML = '<h2>Naskah</h2><textarea id="more" rows="8" maxlength="1500" placeholder="Tulis kalimat tambahan. Tiap kalimat menjadi satu adegan.">' + '</textarea>' +
    '<div class="row" style="margin-top:8px"><button class="primary" data-act="append">Tambah adegan</button></div>' +
    (S.data.narration ? '<h3>Narasi awal</h3><p class="muted">' + esc(S.data.narration) + '</p>' : '');
  if (S.left === 'cast') box.innerHTML = '<h2>Tokoh dan gaya</h2><div class="row people">' + S.data.cast.map(p => '<span class="person">' + faceOf(S.data.style, p) + '<b>' + esc(p.name) + '</b></span>').join('') +
    (S.data.cast.length ? '' : '<p class="muted">Belum ada. Tambahkan supaya naskah berikutnya mengenali namanya.</p>') + '</div>' + (S.data.cast.length < 6 ? '<button data-act="castDialog" style="margin-top:8px">+ Tambah pemeran</button>' : '') +
    (S.data.style === 'sinema' ? '<h3>Identitas seri</h3>' + seriesForm() + '<button data-act="applySeries">Pakai di semua adegan</button>' : '') + '<h3>Gaya semua adegan</h3><div class="grid">' + styleCards(S.data.style, 'restyleAll') + '</div>';
  if (S.left === 'template') box.innerHTML = '<h2>Template cerita</h2>' + groupChips() + '<p class="muted" style="margin:8px 0">Ditambahkan di akhir lini masa.</p><div class="grid">' + storyCards('appendTemplate') + '</div>';
  if (S.left === 'sample') box.innerHTML = '<h2>Adegan contoh</h2><div class="grid">' + S.home.starters.map(([id, name, kind]) =>
    '<button class="card" data-act="starter" data-arg="' + id + '"><img alt="" src="/' + id + '.jpg"><b>' + esc(name) + '</b><small>' + esc(kind) + '</small></button>').join('') + '</div>';
  if (S.left === 'sound') box.innerHTML = '<h2>Suara</h2>' + (voiced() ? '<p class="muted">Narator: <b>' + esc(S.data.take.label) + '</b>, ' + S.data.take.seconds.toFixed(1) + ' detik. Kalau klip dipindah atau dipotong, suaranya ikut.</p>' : S.data.take ? '<p class="banner">Rekaman narasinya sudah tidak ada di komputer ini.</p>' : '<p class="muted">Musik dan efek dibuat otomatis dari cerita, lalu ikut diekspor.</p>') + '<button data-act="voiceRoom" style="margin:8px 0">Buka Ruang narasi</button>' + soundChecks() + '<label class="check"><input type="checkbox" data-sound="on"' + (sound.on ? ' checked' : '') + '><span>Putar di pratinjau</span></label>';
  if (S.left === 'media') box.innerHTML = '<h2>Media</h2><p class="muted">Tambahkan kartu PNG (maks 2 MB) atau berkas .tscene ke akhir lini masa. Impor video dan musik belum tersedia.</p><div class="row" style="margin-top:10px"><button class="primary" data-act="upload">Pilih berkas</button></div>';
}

const joinOf = clip => !clip.dissolve ? 'cut' : clip.via ?? 'dissolve';
function drawRight() {
  const box = $('#right');
  if (!box) return;
  const clip = S.data.clips[S.selected];
  if (!clip) { box.innerHTML = '<p class="muted">Belum ada klip.</p>'; return; }
  const item = clip.item, graph = item.scene.graph;
  let body = '';
  if (S.right === 'clip') {
    const fields = item.fields.map((f, i) => ({...f, i}));
    const input = f => f.type === 'text' ? '<textarea rows="3" data-field="' + f.i + '">' + esc(f.value) + '</textarea>'
      : '<input type="' + f.type + '" data-field="' + f.i + '" value="' + esc(f.value) + '"' + (f.type === 'number' ? ' min="' + f.min + '" max="' + f.max + '" step="' + f.step + '"' : '') + '>';
    const duration = fields.find(f => f.label === 'Duration (s)');
    // Signs on a shop are lettering too, but the words of the clip are the ones that are being read.
    const read_ = new Set((graph?.layers ?? []).flatMap(l => l.nodes ?? []).filter(n => n.type === 'text' && n.reveal !== undefined).map(n => n.text)), spoken = f => f.label === 'Text' && (!read_.size || read_.has(f.value));
    const big = clip.made && S.kit.styles.find(s => s.id === clip.made.style)?.big, line = big ? graph.layers.flatMap(l => l.nodes ?? []).filter(n => n.type === 'text' && n.reveal !== undefined).map(n => n.text).join(' ') : '';
    body = '<label class="field"><span>Judul klip</span><input type="text" id="caption" maxlength="64" value="' + esc(clip.caption) + '"></label>' +
      // Large words are many small texts. They are edited as the one line they make.
      (big ? line && '<label class="field"><span>Teks di layar</span><textarea rows="3" id="line" maxlength="240">' + esc(line) + '</textarea></label>' : fields.filter(spoken).map(f => '<label class="field"><span>Teks di layar</span>' + input(f) + '</label>').join('')) +
      (duration ? '<label class="field"><span>Durasi adegan (detik)</span>' + input(duration) + '</label>' : '') +
      '<p class="muted">Terpakai ' + (clip.in / 30).toFixed(1) + '–' + (clip.out / 30).toFixed(1) + ' dtk dari ' + clip.frames / 30 + ' dtk. Seret tepi klip untuk memangkas.</p>' +
      (S.selected ? '<label class="field"><span>Transisi dari klip sebelumnya</span><select id="via">' + ['', ...new Set(S.kit.joins.flatMap(j => j.group ?? []))].map(g => { const list = S.kit.joins.filter(j => (j.group ?? '') === g).map(j => '<option value="' + j.id + '"' + (j.id === joinOf(clip) ? ' selected' : '') + '>' + esc(j.name) + '</option>').join(''); return g ? '<optgroup label="' + esc(g) + '">' + list + '</optgroup>' : list; }).join('') + '</select></label>' : '') +
      '<details><summary>Semua properti (' + fields.length + ')</summary>' + fields.filter(f => !spoken(f) && f !== duration).map(f =>
        '<label class="prop"><span title="' + esc(f.group + ' · ' + f.label) + '">' + esc(f.group.split(' · ')[0] + ' ' + f.label) + '</span>' + input(f) + '</label>').join('') + '</details>';
  }
  if (S.right === 'camera') body = clip.made ? cameraForm(clip.made) : '<p class="muted">Kamera hanya bisa diatur pada adegan yang dibuat dari naskah.</p>';
  if (S.right === 'actor') body = clip.made ? stageForm(clip.made) : '<p class="muted">Tokoh hanya bisa diatur pada adegan yang dibuat dari naskah.</p>';
  if (S.right === 'lens') {
    if (!graph?.layers.some(l => ['3d', 'matte'].includes(l.space))) body = '<p class="muted">Efek lensa berlaku pada adegan 3D dan lukisan 2.5D. Klip ini gambar datar.</p>';
    else {
      const lens = lensOf(graph);
      body = '<h3>Preset</h3><div class="chips">' + ['mati', 'clean', 'soft', 'film'].map(p => '<button data-act="preset" data-arg="' + p + '">' + p + '</button>').join('') + '</div><h3>Atur sendiri</h3>' +
        [['focus', 'Fokus'], ['bloom', 'Bloom'], ['grain', 'Grain'], ['vignette', 'Vignette']].map(([k, n]) =>
          '<label class="slider"><span>' + n + '</span><input type="range" min="0" max="1" step=".01" data-lens="' + k + '" value="' + (lens[k] ?? 0) + '"><span class="num">' + (lens[k] ?? 0) + '</span></label>').join('') +
        (matteOf(graph) ? '' : '<label class="check"><input type="checkbox" id="smooth"' + (lens.smooth ? ' checked' : '') + '>Tepi halus (render lebih lama)</label>' +
        '<p class="muted">Pratinjau Ringan melewati tepi halus dan fokus. Ekspor selalu penuh.</p>');
    }
  }
  if (S.right === 'motion') {
    const enter = graph?.bindings?.find(([name]) => name === 'enter');
    body = enter?.[1]?.keys ? '<h3>Gerak masuk</h3><div class="chips">' + eases.map(e => '<button data-act="ease" data-arg="' + e + '" class="' + (enter[1].ease === e ? 'on' : '') + '">' + e + '</button>').join('') +
      '</div><p class="muted" style="margin-top:10px">Bentuk geraknya terlihat di Jalur gerak di bawah.</p>' : '<p class="muted">Gerak masuk tersedia pada adegan yang dibuat dari naskah.</p>';
  }
  if (S.right === 'finish') body = finishForm(clip);
  box.innerHTML = '<div class="tabs" role="tablist">' + [['clip', 'Klip'], ['actor', 'Tokoh'], ['camera', 'Kamera'], ['lens', 'Lensa'], ['finish', 'Mutu'], ['motion', 'Gerak']].map(([k, n]) =>
    '<button role="tab" aria-selected="' + (k === S.right) + '" data-act="right" data-arg="' + k + '" class="' + (k === S.right ? 'on' : '') + '">' + n + '</button>').join('') + '</div>' + body;
}

// Painted scenes keep the same settings in their own layer.
const matteOf = graph => graph?.layers.find(l => l.space === 'matte');
const lensOf = graph => { const m = matteOf(graph); if (!m) return graph?.direction?.lens ?? {}; const {exposure, bloom, ...rest} = m.grade ?? {}, a = m.view?.aperture; return {...rest, ...(bloom ? {bloom: +(bloom / 1.2).toFixed(2)} : {}), ...(typeof a === 'number' ? {focus: Math.min(1, +(a / .9).toFixed(2))} : {})}; };
// Who is on stage, what they do and where. Every change redraws the scene.
// Human actors of the modern styles can be dressed, combed and shuffled. A change follows the
// person into every clip.
function dressForm(a, world) {
  const sex = a.look?.sex, name = esc(a.name), sets = world.outfits.filter(o => !sex || o.sex.includes(sex));
  return '<div class="dress"><button data-act="reroll" data-arg="' + name + '">Acak penampilan</button>' +
    '<select data-dress="sex" data-who="' + name + '" aria-label="Pemeran ' + name + '"><option value="m"' + (sex === 'm' ? ' selected' : '') + '>Cowok</option><option value="f"' + (sex === 'f' ? ' selected' : '') + '>Cewek</option></select>' +
    '<select data-dress="outfit" data-who="' + name + '" aria-label="Setelan ' + name + '"><option value="">Ganti setelan…</option>' + sets.map(o => '<option value="' + o.id + '">' + esc(o.name) + '</option>').join('') + '</select>' +
    (world.ready.length ? '<select data-dress="ready" data-who="' + name + '" aria-label="Tampilan jadi ' + name + '"><option value="">Tampilan jadi…</option>' + world.ready.map(o => '<option value="' + o.id + '">' + esc(o.name) + '</option>').join('') + '</select>' : '') +
    '<select data-dress="cut" data-who="' + name + '" aria-label="Rambut ' + name + '">' + (a.look?.hair ? '' : '<option value="">Pilih rambut…</option>') + S.kit.cuts.map(c => '<option value="' + c.id + '"' + (c.id === a.look?.hair?.cut ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select>' +
    '<label><input type="color" data-dress="dye" data-who="' + name + '" value="' + (a.look?.hair?.color ?? '#1a1311') + '">Warna rambut</label><label><input type="color" data-dress="top" data-who="' + name + '" value="' + (a.look?.wear[0]?.color ?? '#39424f') + '">Warna baju</label><button class="quiet" data-act="keepLook" data-arg="' + name + '">Simpan ke Karakter saya</button></div>';
}
const dress = (who, change) => mutate(() => call('dress', {rev: S.data.rev, name: who, ...change}));
const roll = () => Math.floor(Math.random() * 90000);
function stageForm(made) {
  const themed = S.kit.styles.find(x => x.id === made.style)?.theme, world = S.kit.worlds[themed];
  const spots = made.style === 'ara' ? S.kit.araSpots : world?.spots;
  const known = new Map();
  for (const p of [...made.actors, ...S.data.cast, ...S.kit.personas, ...S.kit.characters.map(c => ({base: c.id, name: c.name}))]) if (!known.has(p.name)) known.set(p.name, {base: p.base, name: p.name, ...(p.colors ? {colors: p.colors} : {})});
  S.people = [...known.values()];
  const options = (list, value) => list.map(x => '<option value="' + esc(x.id) + '"' + (x.id === value ? ' selected' : '') + '>' + esc(x.label ?? x.name) + '</option>').join('');
  return made.actors.map((a, i) => '<div class="actor"><select data-stage="who:' + i + '" aria-label="Tokoh ' + (i + 1) + '">' + S.people.map((p, n) => '<option value="' + n + '"' + (p.name === a.name ? ' selected' : '') + '>' + esc(p.name + ' · ' + S.kit.characters.find(c => c.id === p.base).label) + '</option>').join('') + '</select>' +
      '<select data-stage="action:' + i + '" aria-label="Aksi ' + esc(a.name) + '">' + options(S.kit.actions, a.action) + '</select><select class="mood" data-stage="mood:' + i + '" aria-label="Perasaan ' + esc(a.name) + '">' + options(S.kit.moods, a.mood) + '</select><button class="quiet" data-act="dropActor" data-arg="' + i + '" aria-label="Keluarkan ' + esc(a.name) + '">✕</button>' + (made.style === 'ara' ? modelPicker(a, i) : themed ? dressForm(a, world) : '') + '</div>').join('') +
    (made.actors.length < 3 ? '<button data-act="addActor">+ Tokoh</button>' : '') +
    (themed ? '<div class="pair" style="margin-top:12px"><label class="field"><span>Tempat</span><select data-stage="spot">' + options(spots.some(x => x.id === made.scenery?.kind) || !made.scenery ? spots : [...spots, ...Object.values(S.kit.worlds).flatMap(w => w.spots).filter((x, i, all) => x.id === made.scenery.kind && all.findIndex(y => y.id === x.id) === i)], made.scenery?.kind) + '</select></label><label class="field"><span>Warna suasana</span><select data-stage="air">' + options(S.kit.airs, made.scenery?.mood ?? world.mood) + '</select></label></div>' +
    (made.style === 'ara' && spots.find(p => p.id === made.scenery?.kind)?.crowd ? '<label class="field"><span>Warga latar</span><select data-stage="crowd">' + options([{id:'auto',name:'Otomatis'},{id:'off',name:'Sepi'},{id:'light',name:'Sedikit'},{id:'busy',name:'Ramai'}], made.scenery?.crowd ?? 'auto') + '</select></label>' : '') + '<button data-act="redecorate">Acak bangunan dan warna</button>' :
    '<label class="field" style="margin-top:12px"><span>Tempat</span><select data-stage="place">' + options(S.kit.places, made.place) + '</select></label>') +
    '<div class="pair"><label class="field"><span>Waktu</span><select data-stage="time">' + options(S.kit.times, made.time ?? (made.night ? 'malam' : 'siang')) + '</select></label><label class="field"><span>Cuaca</span><select data-stage="weather">' + options(S.kit.weathers, made.weather ?? 'clear') + '</select></label></div>' +
    '<label class="field"><span>Gaya adegan ini</span><select data-stage="style">' + options(S.kit.styles, made.style) + '</select></label>' +
    '<label class="field"><span>Format</span><select data-stage="format">' + options(S.kit.formats, made.format ?? 'none') + '</select></label>' +
    '<label class="field"><span>Nuansa</span><select data-stage="look">' + looks.map(l => '<option' + (l === made.look ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
    '<p class="muted">Mengubah ini menggambar ulang adegan. Teks, durasi, lensa, dan gerak masuk tetap. Perubahan di Semua properti kembali ke awal.</p>';
}
// How finely 3D people and places are drawn: one level, then a slider for every part of the look.
const levelTexts = {low: ['Rendah', 'Paling cepat, untuk komputer lama'], medium: ['Sedang', 'Cepat, untuk memeriksa cerita'], high: ['Tinggi', 'Bawaan, halus di layar HP'], ultra: ['Ultra', 'Lebih tajam, render lebih lama'], cinematic: ['Sinematik', 'Paling halus, render paling lama']};
const knobTexts = [['Wajah dan mata', true, [['face', 'Bayangan wajah'], ['skin', 'Rona kulit'], ['eyes', 'Kilau mata']]], ['Rambut dan kain', false, [['hair', 'Kilau rambut', true], ['sway', 'Ayunan rambut', true], ['cloth', 'Ayunan kain']]], ['Garis dan cahaya', true, [['outline', 'Tebal garis'], ['rim', 'Cahaya tepi'], ['ramp', 'Lembut bayangan']]], ['Bayangan', false, [['contact', 'Bayangan di kaki'], ['ao', 'Bayangan celah']]], ['Kamera', false, [['bloom', 'Pendar cahaya'], ['exposure', 'Terang gambar'], ['dof', 'Latar kabur'], ['grade', 'Pewarnaan']]]];
const knobValue = (k, v) => k === 'exposure' ? (v > 0 ? '+' : '') + Number(v).toFixed(1) : Math.round(v * 100) + '%';
function finishForm(clip) {
  const people = S.data.clips.filter(c => c.item.stored.graph?.layers.some(l => l.space === 'realm')), F = S.data.finish ?? {}, level = F.level ?? 'high';
  if (!people.length) return '<p class="muted">Mutu 3D berlaku untuk gaya dengan pemain manusia: Ara, Kota Sakura, Kota Kita, Malam Neon, dan Negeri Kabut.</p>';
  const ara = clip.made?.style === 'ara';
  const drawn = people.some(c => c.item.stored.graph.layers.some(l => l.drawn)), {knobs} = S.kit.finish, pick = (key, name, list, value) => '<label class="field"><span>' + name + '</span><select data-finish="' + key + '">' + list.map(([id, text]) => '<option value="' + id + '"' + (String(id) === String(value) ? ' selected' : '') + '>' + text + '</option>').join('') + '</select></label>';
  const slider = ([k, name]) => '<label class="slider wide"><span>' + name + '</span><input type="range" min="' + knobs[k][0] + '" max="' + knobs[k][1] + '" step=".05" data-finish="' + k + '" value="' + (F[k] ?? (ara && k === 'contact' ? 1.25 : knobs[k][2])) + '"><span class="num">' + knobValue(k, F[k] ?? (ara && k === 'contact' ? 1.25 : knobs[k][2])) + '</span></label>';
  return '<h3>Tingkat</h3><div class="levels" role="group" aria-label="Tingkat mutu">' + S.kit.finish.levels.map(id => '<button data-act="finishLevel" data-arg="' + id + '" class="' + (id === level ? 'on' : '') + '" aria-pressed="' + (id === level) + '"><b>' + levelTexts[id][0] + '</b><small>' + levelTexts[id][1] + '</small></button>').join('') + '</div>' +
    '<p class="muted">Berlaku untuk seluruh video dan tersimpan di proyek. Pratinjau Ringan memakai paling tinggi tingkat Sedang, ekspor memakai tingkat yang dipilih.</p>' +
    (ara ? '<p class="muted">Ara memakai tekstur kain berfilter anisotropik. Tingkat Tinggi ke atas menggabungkan MSAA dan penghalusan tepi saat ekspor.</p>' : '') +
    knobTexts.filter(([title, only]) => drawn || !only || (ara && title === 'Wajah dan mata')).map(([title, , list]) => '<h3>' + title + '</h3>' + list.filter(([key, , only]) => ara ? !['face', 'sway', 'cloth'].includes(key) : drawn || !only).map(slider).join('') +
      (title === 'Bayangan' ? '<div style="margin-top:10px">' + pick('shadow', 'Ketajaman bayangan', [['', 'Ikut tingkat'], ['low', 'Rendah'], ['medium', 'Sedang'], ['high', 'Tinggi']], F.shadow ?? '') + '</div>' : '') +
      (title === 'Kamera' ? '<div class="pair" style="margin-top:10px">' + pick('aa', 'Tepi halus', [['', 'Ikut tingkat'], ['off', 'Mati'], ['fast', 'Cepat'], ['fine', 'Halus']], F.aa ?? '') + pick('scale', 'Resolusi gambar', [['', 'Ikut tingkat'], [.5, '50%'], [.75, '75%'], [1, '100%'], [1.25, '125%'], [1.6, '160%'], [2, '200%']], F.scale ?? '') + '</div>' : '')).join('') +
    '<button class="quiet" data-act="finishReset" style="margin-top:10px"' + (S.data.finish ? '' : ' disabled') + '>Kembali ke bawaan</button>' + shadeForm(clip);
}
// A shadow can be part of the story, so it is chosen for each person and not by the level.
const shadeTexts = {cast: 'Punya bayangan', receive: 'Terkena bayangan', contact: 'Bayangan di kaki', ao: 'Bayangan celah'};
function shadeForm(clip) {
  const layer = clip.item.stored.graph?.layers.find(l => l.space === 'realm'), {made} = clip;
  if (!layer || !made) return '';
  const row = (who, now) => '<div class="shades"><b>' + esc(who ?? 'Semua di klip ini') + '</b>' + Object.entries(shadeTexts).map(([k, n]) => '<label class="check"><input type="checkbox" data-shade="' + k + '" data-who="' + esc(who ?? '') + '"' + (now[k] ? ' checked' : '') + '>' + n + '</label>').join('') + '</div>';
  const idle = window.Taranoxa.shadesOf(layer, {});
  return '<h3>Bayangan tokoh</h3><p class="muted">Untuk cerita yang bermain dengan bayangan. Pilihan per tokoh ikut ke semua klipnya.</p>' + row(null, idle) + made.actors.slice(0, layer.cast.length).map((a, i) => row(a.name, window.Taranoxa.shadesOf(layer, layer.cast[i]))).join('') +
    (made.shades ? '<button class="quiet" data-act="shadeReset">Kembalikan bayangan klip ini</button>' : '');
}
// The finish changes how scenes are drawn, not which scenes there are, so the timeline stays as it is.
const setFinish = finish => { stop(); return run(async () => { const {rev} = await call('finish', {rev: S.data.rev, finish}); S.data = {...S.data, rev, finish: (await call('clips')).finish}; S.data.clips.forEach(c => polished(c.item)); drawRight(); paint(); }); };
const setShades = (name, key, on) => { const made = S.data.clips[S.selected].made, now = name ? made.shades?.people?.[name] : made.shades?.all; return mutate(() => call('shades', {rev: S.data.rev, name: name || null, set: {...now, [key]: on}, ...(name ? {} : {index: S.selected})})); };
// Shot size, camera move and which side of the place it looks at.
function cameraForm(made) {
  const chips = (key, list, value) => '<div class="chips">' + list.map(x => '<button data-act="camera" data-arg="' + key + ':' + x.id + '" class="' + (x.id === value ? 'on' : '') + '" aria-pressed="' + (x.id === value) + '">' + esc(x.name) + '</button>').join('') + '</div>';
  const usable = S.kit.shots.filter(x => (!['ots', 'two'].includes(x.id) || made.actors.length > 1) && (x.id !== 'insert' || made.topic) && (!['track', 'eyes', 'dutch', 'back', 'pov', 'close', 'medium'].includes(x.id) || made.actors.length));
  const thing = '<h3>Benda sisipan</h3><select data-stage="topic" aria-label="Benda sisipan"><option value="">Tidak ada, tampilkan tokoh</option>' + S.kit.inserts.map(x => '<option value="' + x.id + '"' + (made.shot === 'insert' && x.id === made.topic ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select>';
  const words = made.style === 'sinema' ? '<h3>Label di layar</h3><input type="text" data-stage="label" maxlength="60" value="' + esc(made.label ?? '') + '" placeholder="10 HARI | TERPAPAR RUANG HAMPA"><p class="muted">Tanda | memisahkan label besar dan keterangan kecil.</p>' : '';
  return thing + words + '<h3>Ukuran gambar</h3>' + chips('shot', usable, made.shot) + '<h3>Gerak kamera</h3>' + chips('move', S.kit.moves, made.move) +
    '<h3>Sisi lokasi</h3>' + chips('angle', [0, 1, 2, 3, 4, 5].map(id => ({id, name: String(id + 1)})), (made.angle ?? 0) % 6);
}
const restage = (set, all) => {
  const index = S.selected;
  return mutate(() => call('restage', {rev: S.data.rev, ...(all ? {} : {index}), set}));
};

// Timeline
const pps = () => Math.max(28, (($('#scroll')?.clientWidth ?? 900) - 24) / Math.max(1, S.total / 30)) * S.zoom;
const px = frame => frame / 30 * S.scale;
function drawTimeline() {
  const lanes = $('#lanes');
  if (!lanes) return;
  const clips = S.data.clips;
  S.scale = pps();
  if (!clips.length) { lanes.style.width = '100%'; lanes.innerHTML = '<div></div><div class="empty">Belum ada klip. Tulis naskah di panel kiri, atau tambahkan adegan contoh.</div>'; return; }
  lanes.style.width = Math.ceil(px(S.total) + 24) + 'px';
  const step = Math.max(1, Math.ceil(60 / S.scale));
  let ruler = '';
  for (let s = 0; s < S.total / 30; s += step) ruler += '<span style="left:' + px(s * 30) + 'px">' + s + 's</span>';
  lanes.innerHTML = '<div class="ruler" id="ruler">' + ruler + '</div>' +
    '<div class="lane" id="track">' + clips.map((c, i) => '<button class="clip' + (i === S.selected ? ' on' : '') + '" data-clip="' + i + '" aria-label="Klip ' + (i + 1) + ': ' + esc(c.caption || c.title) + '" style="left:' + px(c.start) + 'px;width:' + px(c.length) + 'px">' +
      (c.thumb ? '<img alt="" src="' + esc(c.thumb) + '">' : '') + '<span>' + esc(c.caption || c.title) + '</span><i class="trim l" data-trim="in"></i><i class="trim r" data-trim="out"></i></button>').join('') +
    clips.map((c, i) => i ? '<button class="join' + (c.dissolve ? ' on' : '') + '" data-act="join" data-arg="' + i + '" style="left:' + px(c.start) + 'px" title="Transisi: ' + esc(S.kit.joins.find(j => j.id === joinOf(c)).name) + '" aria-label="Transisi sebelum klip ' + (i + 1) + '" aria-pressed="' + !!c.dissolve + '"></button>' : '').join('') + '</div>' +
    '<div class="lane">' + clips.map(c => '<div class="caption" style="left:' + px(c.start) + 'px;width:' + px(c.length) + 'px">' + esc(c.caption) + '</div>').join('') + '</div>' +
    '<div class="lane motion">' + motionPath() + '</div><div class="playhead" id="playhead"></div>';
}
// Keyframes are stars, and the easing between them is the line that joins them.
function motionPath() {
  const clip = S.data.clips[S.selected];
  const enter = clip?.item.scene.graph?.bindings?.find(([name]) => name === 'enter')?.[1];
  if (!enter?.keys) return '';
  const height = matchMedia('(max-height:820px)').matches ? 56 : 68;
  const x = u => px(clip.start + u * clip.frames - clip.in), y = v => height - 12 - v * (height - 30);
  const [[u0], [u1]] = enter.keys;
  const points = Array.from({length: 49}, (_, i) => { const p = i / 48; return x(u0 + (u1 - u0) * p).toFixed(1) + ',' + y(window.Taranoxa.curve(enter.ease, p)).toFixed(1); });
  const star = (cx, cy) => '<path transform="translate(' + cx + ' ' + cy + ')" fill="#ffd589" d="M0-7L1.8-1.8 7 0 1.8 1.8 0 7-1.8 1.8-7 0-1.8-1.8z"/>';
  return '<svg><polyline fill="none" stroke="#8b7bff" stroke-width="1.8" points="' + points.join(' ') + '"/>' + star(x(u0), y(0)) + star(x(u1), y(1)) +
    '<text x="' + (x(u1) + 12) + '" y="' + (y(1) + 4) + '">' + esc(enter.ease) + '</text></svg>';
}

// Preview
function sources(frame) {
  const clips = S.data.clips;
  for (let i = 1; i < clips.length; i++) {
    const c = clips[i], alpha = window.Taranoxa.dissolveAt(frame, c.start, c.dissolve);
    if (alpha === undefined) continue;
    return [clips[i - 1], c].map((s, j) => ({clip: s, frame: Math.min(s.out - 1, Math.max(s.in, s.in + frame - s.start)), alpha: j ? alpha : 1, via: j && c.via || undefined, span: 2 * c.dissolve}));
  }
  const c = clips.find(c => frame >= c.start && frame < c.start + c.length);
  return c ? [{clip: c, frame: c.in + frame - c.start, alpha: 1}] : [];
}
function paint() {
  const canvas = $('#canvas');
  if (!canvas) return;
  const draw = (surface, {clip, frame}) => window.Taranoxa.drawFrame(surface, S.quality === 'light' ? clip.item.light : clip.item.scene, frame, clip.item.image);
  const active = sources(S.frame);
  if (!active.length) { const g = canvas.getContext('2d'); g.reset(); g.fillStyle = '#07071a'; g.fillRect(0, 0, canvas.width, canvas.height); }
  if (active.length === 1) draw(canvas, active[0]);
  else if (active.length) window.Taranoxa.drawJoin(canvas, ...active.map(({clip, ...rest}) => ({...rest, scene: S.quality === 'light' ? clip.item.light : clip.item.scene, image: clip.item.image})));
  const clock = f => String(Math.floor(f / 1800)).padStart(2, '0') + ':' + String(Math.floor(f / 30) % 60).padStart(2, '0') + ':' + String(f % 30).padStart(2, '0');
  $('#time').innerHTML = '<b>' + clock(S.frame) + '</b> / ' + clock(S.total);
  $('#scrub').value = S.frame;
  const head = $('#playhead');
  if (head) head.style.left = px(S.frame) + 'px';
}
function seek(frame) { S.frame = Math.max(0, Math.min(Math.round(frame), S.total - 1)); paint(); }
function stop() {
  hush();
  cancelAnimationFrame(S.loop); S.playing = false;
  const button = $('#play');
  if (button) { button.innerHTML = icon('play'); button.setAttribute('aria-label', 'Putar'); }
}
async function play() {
  if (S.playing) return stop();
  if (!S.total) return;
  const from = S.frame >= S.total - 1 ? 0 : S.frame;
  S.playing = true;
  $('#play').innerHTML = icon('pause'); $('#play').setAttribute('aria-label', 'Jeda');
  // Picture never waits on a failure of sound.
  let track = null;
  try { track = await mixdown(); if (track) await Promise.race([speaker.resume(), new Promise(done => setTimeout(done, 600))]); } catch (error) { notify('Suara tidak bisa diputar. ' + error.message, true); }
  if (!S.playing || S.view !== 'editor') return;
  const audible = track && speaker.state === 'running';
  if (audible) { hush(); playing = speaker.createBufferSource(); playing.buffer = track; playing.connect(speaker.destination); playing.start(0, from / 30); }
  const began = audible ? speaker.currentTime : performance.now();
  const tick = now => {
    const frame = from + Math.floor(audible ? (speaker.currentTime - began) * 30 : (now - began) * 30 / 1000);
    S.frame = Math.min(S.total - 1, Math.max(from, frame)); paint();
    if (frame >= S.total - 1) return stop();
    S.loop = requestAnimationFrame(tick);
  };
  S.loop = requestAnimationFrame(tick);
}

// Changes
const plain = () => S.data.clips.map(({ref, in: from, out, dissolve, via, caption, purpose, notes}) => ({ref, in: from, out, dissolve, via, caption, purpose, notes}));
function remember(before) { S.undo.push(before); if (S.undo.length > 60) S.undo.shift(); S.redo = []; }
// Trimming or splitting can leave a dissolve longer than its clips, so shorten it.
function fit(clips) {
  let before;
  return clips.map(c => {
    const dissolve = before ? Math.max(0, Math.min(c.dissolve, c.out - c.in, before.out - before.in - before.dissolve)) : 0;
    return before = {...c, dissolve};
  });
}
const compose = (clips, more = {}) => call('compose', {rev: S.data.rev, clips: fit(clips), ...more});
// Makes one undoable change to the clip list.
function edit(change) {
  stop();
  return run(async () => {
    const before = plain(), next = structuredClone(before);
    if (change(next) === false) return;
    await compose(next);
    remember(before);
    await reload();
  });
}
// Operations that create new scene revisions are undone by restoring the old list.
function mutate(task) {
  stop();
  return run(async () => {
    const before = plain();
    await task();
    remember(before);
    await reload();
  });
}
function history_(from, to) {
  stop();
  return run(async () => {
    if (!from.length) return;
    const current = plain();
    await compose(from.at(-1));
    from.pop(); to.push(current);
    await reload();
  });
}
function split() {
  const at = S.data.clips.findIndex(c => S.frame >= c.start && S.frame < c.start + c.length), c = S.data.clips[at];
  if (!c) return;
  const local = c.in + S.frame - c.start;
  if (local - c.in < 8 || c.out - local < 8) return notify('Geser posisi putar menjauh dari tepi klip untuk memotong.', true);
  edit(list => {
    list.splice(at, 1, {...list[at], out: local}, {...list[at], in: local, dissolve: 0});
    S.selected = at + 1;
  });
}
const removeClip = () => edit(list => { if (!list[S.selected]) return false; list.splice(S.selected, 1); });
const duplicate = () => edit(list => { if (!list[S.selected]) return false; list.splice(S.selected + 1, 0, {...list[S.selected]}); S.selected++; });
const move = (from, to) => edit(list => {
  if (to === from || to < 0 || to >= list.length) return false;
  // Transitions belong to the joins, so they stay put while clips trade places.
  const joins = list.map(c => [c.dissolve, c.via]);
  list.splice(to, 0, ...list.splice(from, 1)); S.selected = to;
  list.forEach((c, i) => { [c.dissolve, c.via] = joins[i]; });
});
const setJoin = (i, id) => edit(list => { list[i].dissolve = S.kit.joins.find(j => j.id === id).frames; list[i].via = ['cut', 'dissolve'].includes(id) ? undefined : id; });
const toggleJoin = i => setJoin(i, S.data.clips[i].dissolve ? 'cut' : 'dissolve');
function restyle(change) {
  const index = S.selected, clip = S.data.clips[index];
  return mutate(() => call('style', {rev: S.data.rev, index, ref: clip.ref, ...change}));
}
function field(index, value) {
  const at = S.selected, clip = S.data.clips[at], info = clip.item.fields[index];
  return mutate(async () => {
    await call('edit', {ref: clip.ref, index: at, edits: [[index, info.type === 'number' ? Number(value) : value]]});
    if (info.label !== 'Duration (s)') return;
    // A new scene length replaces the old trim.
    S.data = await call('clips');
    const next = S.data.clips.map(({ref, in: from, out, dissolve, via, caption, purpose, notes}) => ({ref, in: from, out, dissolve, via, caption, purpose, notes}));
    next[at].in = 0; next[at].out = Number(value) * 30;
    await compose(next);
  });
}
const narrate = (text, more = {}) => mutate(() => call('narrate', {text, ratio: S.data.composed ?? S.data.ratio, look: S.data.look, ...more}));

async function create(text) {
  await run(async () => {
    notify('Menyusun adegan…');
    const {id} = await call('narrate', {text, ratio: S.ratio, look: S.look, style: S.style, format: S.format, series: chosenSeries(S.style), cast: S.cast.map(({base, name, colors, look, ara}) => ({base, name, colors, look, ara}))});
    S.idea = ''; S.found = null; S.cast = []; S.format = 'none'; S.selected = 0;
    await openProject(id);
    notify('Storyboard siap. Semua bisa diubah.');
  });
}
const prompt_ = idea => 'Tulis naskah narasi untuk video pendek tentang: ' + (idea.trim() || '[isi topik]') +
  (S.cast.length ? '. Tokohnya: ' + S.cast.map(p => named(p).name).join(', ') + '. Sebut nama tokoh di tiap kalimat dan beri satu aksi yang jelas, misalnya berlari, tidur, menari, sedih, atau bertarung' : '') +
  '. Tulis seperti film pendek: tokoh menginginkan sesuatu, muncul rintangan, ada titik balik yang mengejutkan, lalu penutup yang membekas. Tunjukkan perasaan lewat tindakan, jangan menasihati. Aturan: 7 sampai 9 kalimat, tiap kalimat maksimal 12 kata dan berisi satu kejadian. Sebut tempatnya setiap kali berpindah (misalnya rumah, hutan, pantai, kota) dan waktunya (pagi, sore, malam, hujan). Pakai kata perasaan yang jelas (sedih, takut, kaget, marah, bangga). Jawab hanya naskahnya, tanpa nomor, judul, atau tanda kutip.';

// The narration room: a script, an editor's notes on it, and a voice to read it.
const V = {automatic: true, assignments: {}, library: [], script: '', tone: 'dokumenter', kit: null, status: null, takes: [], take: '', voices: [], voice: '', find: '', settings: {}, quote: null, busy: ''};
try { Object.assign(V, JSON.parse(localStorage.getItem('narration') ?? '{}')); } catch {}
const keepVoice = () => { try { localStorage.setItem('narration', JSON.stringify({tone: V.tone, voice: V.voice, settings: V.settings})); } catch {} };
const setting = k => V.settings[k] ?? V.status.tones.find(t => t.id === V.tone).settings[k] ?? V.status.defaults[k];
const chosenTake = () => V.takes.find(t => t.id === V.take);
const araRoom = () => (S.view === 'home' ? S.style : S.data?.style) === 'ara';
const araCast = () => (S.view === 'home' ? S.cast : S.data?.cast) ?? [];
const araLines = () => araRoom() && V.automatic && V.kit.dialogue(V.script, araCast());
function directLines(fn) {
  const scene = araLines();
  if (!scene) return fn(V.script);
  return scene.lines.map(l => (l.speaker ? l.speaker + ': ' : '') + fn(l.text).replace(/\s*\n\s*/g, ' ') + (l.label ? ' [' + l.label + ']' : '')).join('\n');
}
function castPanel() {
  if (!araRoom()) return '';
  const scene = araLines();
  let html = '<label class="row"><input type="checkbox" id="araAuto"' + (V.automatic ? ' checked' : '') + '> Suara per tokoh otomatis</label>' +
    '<p class="muted">Tandai kata untuk ditekankan lewat gerakan, misalnya “Kenapa *saya*?” Tekanan bisa diubah tanpa merekam ulang.</p>';
  if (!V.automatic) return html;
  html += '<p class="muted">Tulis satu giliran per baris, misalnya “Naya: Sudah bangun?” Baris tanpa nama dibaca narator.</p>';
  if (!scene) return html;
  let picks = [];
  try { picks = V.kit.assign(scene.roles, V.library, V.assignments); } catch (e) { html += '<p class="banner">' + esc(e.message) + '</p>'; }
  return html + scene.roles.map(({key, speaker}) => {
    const auto = picks.find(p => p.key === key)?.name, chosen = Object.hasOwn(V.assignments,key) && V.assignments[key];
    return '<label class="field"><span>' + esc(speaker ?? 'Narator') + '</span><select data-role-voice="' + esc(key) + '">' +
      '<option value="">Otomatis' + (auto && !chosen ? ' · ' + esc(auto) : '') + '</option>' +
      V.library.map(v => '<option value="' + v.id + '"' + (chosen === v.id ? ' selected' : '') + '>' + esc(v.name) + '</option>').join('') + '</select></label>';
  }).join('');
}
function quoteRoles(q) {
  return q.roles ? '<p>' + q.requests + ' permintaan, satu per suara</p>' +
    q.roles.map(r => '<div><b>' + esc(r.speaker ?? 'Narator') + '</b> · ' + esc(r.name) + '</div>').join('') : '';
}
async function voiceRoom() {
  V.quote = null;
  V.kit ??= {...await import('/delivery.mjs'), ...await import('/speech.mjs'), ...await import('/dialogue.mjs')};
  const {takes, ...status} = await call('voiceStatus');
  V.status = status; V.takes = takes;
  V.script ||= S.view === 'home' ? $('#idea').value : S.data.take?.script ?? '';
  if (S.view === 'editor' && !V.take && voiced()) V.take = S.data.take.id;
  if (status.waiting) await call('voiceConnect').then(next => { V.status = next; }).catch(error => notify(error.message, true));
  if (V.status.connected && !V.voices.length) await loadVoices().catch(error => notify(error.message, true));
  sheet.innerHTML = '<div class="row"><h2 id="modal-title">Ruang narasi</h2><span class="spacer"></span><button class="quiet" data-act="close">Tutup</button></div><div class="booth"><section>' +
    '<div class="chips" role="group" aria-label="Nada">' + status.tones.map(t => '<button data-act="tone" data-arg="' + t.id + '" title="' + esc(t.about) + '" class="' + (t.id === V.tone ? 'on' : '') + '">' + esc(t.name) + '</button>').join('') + '</div>' +
    '<textarea id="script" maxlength="3000" rows="13" spellcheck="false" aria-label="Naskah narasi" placeholder="Tulis atau tempel naskah di sini. Satu kalimat, satu gagasan.">' + esc(V.script) + '</textarea>' +
    '<div class="row"><button class="primary" data-act="perform" title="Menambah arahan emosi dan jeda tanpa mengubah kata">Arahkan suara ✦</button><button data-act="undirect">Lepas arahan</button><button class="quiet" data-act="briefAI">Salin prompt penulis AI</button></div>' +
    '<div id="coach"></div></section><section id="desk"></section><input type="file" id="ownVoice" accept=".mp3,.wav,.m4a,.flac,.ogg,audio/*" hidden></div>';
  modal.className = 'wide voice';
  if (!modal.open) modal.showModal();
  drawCoach(); drawDesk();
}
function drawCoach() {
  const box = $('#coach');
  if (!box) return;
  const directed = V.status.models.find(m => m.id === setting('model')).directed, source = araLines()?.lines?.map(l => l.text).join('\n') ?? V.script;
  const r = V.kit.review(araRoom() ? V.kit.plainAra(source) : source, {directed});
  box.innerHTML = !r.words ? '<p class="muted">Catatan editor muncul di sini saat naskah ditulis.</p>' : '<p class="tally"><b>' + r.score + '</b><span>Kekuatan naskah</span><b>' + Math.round(r.seconds) + '</b><span>detik, perkiraan</span><b>' + r.characters + '</b><span>karakter</span></p>' +
    '<ul class="notes">' + r.notes.map(n => '<li class="' + n.level + '">' + esc(n.message) + '</li>').join('') + '</ul>';
}
const slider = (k, name, about, value) => '<label class="slider" title="' + esc(about) + '"><span>' + name + '</span><input type="range" min="0" max="1" step=".05" data-voice="' + k + '" value="' + value + '"><span class="num">' + Math.round(value * 100) + '</span></label>';
function drawDesk() {
  const box = $('#desk');
  if (!box) return;
  const {status} = V, take = chosenTake(), spoken = V.kit.spokenText(V.script);
  const same = take && (araRoom() ? V.kit.sameAraScript(spoken, take.text) : spoken === take.text);
  const shelf = V.takes.length ? V.takes.map(t => '<div class="take' + (t.id === V.take ? ' on' : '') + '"><button class="quiet" data-act="hearTake" data-arg="' + t.id + '" aria-label="Putar ' + esc(t.label) + '">' + icon('play') + '</button><button class="pick" data-act="pickTake" data-arg="' + t.id + '" aria-pressed="' + (t.id === V.take) + '"><b>' + esc(t.label) + '</b><small>' + t.seconds.toFixed(1) + ' dtk · ' + esc(t.voice?.name ?? 'rekaman sendiri') + '</small></button><button class="quiet" data-act="dropTake" data-arg="' + t.id + '" aria-label="Hapus ' + esc(t.label) + '">✕</button></div>').join('') : '<p class="muted">Belum ada. Buat dengan ElevenLabs atau pakai rekaman sendiri.</p>';
  let cloud;
  if (!status.connected) cloud = '<p class="muted">Tempel kunci API dari akun ElevenLabs-mu, bagian Developers lalu API Keys. Izinnya cukup Text to Speech, Voices, Models, dan User. Kunci hanya disimpan di memori sampai TARANOXA ditutup.</p><div class="row"><input type="password" id="voiceKey" autocomplete="off" spellcheck="false" placeholder="Kunci API" aria-label="Kunci API ElevenLabs" style="flex:1"><button class="primary" data-act="connectVoice">Hubungkan</button></div>';
  else {
    const voice = V.voices.find(v => v.id === V.voice), model = setting('model'), left = status.account.left;
    cloud = '<p class="muted">Terhubung' + (left === null ? '' : ' · sisa ' + left.toLocaleString('id-ID') + ' kredit') + ' <button class="quiet" data-act="leaveVoice">Putuskan</button></p>' +
      castPanel() + '<div class="row"><input type="search" id="findVoice" value="' + esc(V.find) + '" maxlength="60" placeholder="Cari suara, misalnya Bram" aria-label="Cari suara" style="flex:1"><button data-act="findVoices">Cari</button></div>' +
      (araLines() ? '' : '<div class="row"><select id="voiceId" aria-label="Suara" style="flex:1">' + (voice ? '' : '<option value="">Pilih suara</option>') + V.voices.map(v => '<option value="' + v.id + '"' + (v.id === V.voice ? ' selected' : '') + '>' + esc(v.name + (v.pro ? ' · Pro' : v.category === 'cloned' ? ' · Klon' : '') + (v.indonesian ? ' · Indonesia' : '')) + '</option>').join('') + '</select><button data-act="hearVoice"' + (voice?.hearable ? '' : ' disabled') + ' aria-label="Dengar contoh suara">' + icon('play') + '</button></div>') +
      '<label class="field"><span>Model</span><select id="voiceModel">' + status.models.map(m => '<option value="' + m.id + '"' + (m.id === model ? ' selected' : '') + ' title="' + esc(m.about) + '">' + esc(m.name) + '</option>').join('') + '</select></label>' +
      slider('stability', 'Stabil', 'Rendah lebih ekspresif, tinggi lebih rata', setting('stability')) + slider('similarity', 'Kemiripan', 'Seberapa dekat dengan suara aslinya', setting('similarity')) + (voice?.pro && model.startsWith('eleven_v4') ? slider('strength', 'Kekuatan klon', 'Untuk suara Pro. Nol cocok untuk kebanyakan suara', setting('strength')) : '') +
      (V.quote ? '<div class="confirm">' + quoteRoles(V.quote) + '<p>Kirim <b>' + V.quote.characters.toLocaleString('id-ID') + ' karakter</b> ke ElevenLabs dengan suara <b>' + esc(V.quote.voice) + '</b>. Biayanya sekitar <b>' + V.quote.cost.toLocaleString('id-ID') + ' kredit</b>' + (V.quote.left === null ? '' : ' dari sisa ' + V.quote.left.toLocaleString('id-ID')) + '.</p><div class="row"><button class="primary" data-act="speak">Ya, buat suaranya</button><button data-act="cancelQuote">Batal</button></div></div>' : '<button class="primary" data-act="quote" style="margin-top:12px"' + (voice ? '' : ' disabled') + '>Buat suara</button>');
  }
  box.innerHTML = '<h3>Rekaman</h3><div class="shelf">' + shelf + '</div>' +
    (take ? (same ? '' : take.voice?.roles ? '<p class="banner">Dialog berubah. Buat suara baru agar giliran bicara sesuai.</p>' : '<p class="banner">Naskah di kiri berbeda dari rekaman ini. Kalau rekamannya memang mengucapkan naskah baru, <button data-act="retime">cocokkan ulang</button></p>') + (take.doubt ? '<p class="banner">Panjang rekaman tidak sebanding dengan teksnya. Pastikan teks sama persis dengan yang diucapkan.</p>' : '') + '<button class="primary" data-act="filmTake">Jadikan video dari rekaman ini</button>' : '') +
    '<h3>Rekaman sendiri</h3><p class="muted">Isi naskah persis seperti yang diucapkan, lalu pilih berkasnya. Rekaman tidak dikirim ke mana pun.</p><button data-act="ownVoice">Pilih MP3, WAV, atau M4A</button><h3>ElevenLabs</h3>' + cloud;
}
async function loadVoices() { V.voices = (await call('voiceList', {search: V.find})).voices; V.library = [...new Map([...V.library, ...V.voices].map(v => [v.id,v])).values()]; if (!V.voices.some(v => v.id === V.voice)) V.voice = V.voices[0]?.id ?? ''; }
async function hear(bytes, raw) {
  hush(); speaker ??= new AudioContext(); await speaker.resume();
  let buffer;
  if (raw) { buffer = speaker.createBuffer(1, bytes.length, 48000); buffer.copyToChannel(bytes, 0); } else buffer = await speaker.decodeAudioData(bytes);
  playing = speaker.createBufferSource(); playing.buffer = buffer; playing.connect(speaker.destination); playing.start();
}
function useTake(take) { V.takes = [take, ...V.takes.filter(t => t.id !== take.id)]; V.take = take.id; V.quote = null; drawDesk(); }

// Export
let polling;
async function showQueue(intro = '') {
  const draw = async () => {
    if (!modal.open) return clearInterval(polling);
    const jobs = await call('jobs');
    const box = $('#jobs');
    if (!box) return;
    const html = jobs.length ? jobs.map(j => '<div class="job"><div class="row"><b>' + esc(j.file) + '</b><span class="spacer"></span><span class="muted">' +
      ({queued: 'Menunggu', rendering: 'Menggambar', encoding: 'Menyusun video', done: 'Selesai', failed: 'Gagal', cancelled: 'Dibatalkan', cancelling: 'Membatalkan'}[j.state] ?? j.state) + '</span></div>' +
      (['rendering', 'queued', 'encoding'].includes(j.state) ? '<progress max="' + j.frames + '" value="' + j.framesDone + '"></progress><div class="row"><span class="muted">' + j.framesDone + ' / ' + j.frames + ' frame</span><span class="spacer"></span><button data-act="cancel" data-arg="' + j.id + '">Batalkan</button></div>' : '') +
      (j.error ? '<p class="banner">' + esc(j.error) + '</p>' : '') +
      (j.state === 'done' ? '<div class="row" style="margin-top:8px"><button class="primary" data-act="watch" data-arg="' + j.artifact.ticket + '" data-name="' + esc(j.artifact.name) + '">' + icon('play') + 'Tonton</button><button data-act="download" data-arg="' + j.artifact.ticket + '" data-name="' + esc(j.artifact.name) + '">Unduh MP4</button><button data-act="folder">Buka folder</button></div>' : '') +
      '</div>').join('') : '<p class="muted">Belum ada ekspor.</p>';
    // Redrawing an unchanged list would swallow a click that is under way.
    if (box.dataset.html !== html) { box.dataset.html = html; box.innerHTML = html; }
  };
  sheet.innerHTML = '<div class="row"><h2 id="modal-title">Ekspor</h2><span class="spacer"></span><button class="quiet" data-act="close">Tutup</button></div>' + intro + '<div id="jobs"></div>';
  if (!modal.open) modal.showModal();
  clearInterval(polling);
  await draw();
  polling = setInterval(() => draw().catch(error => notify(error.message, true)), 1000);
}
const clipsAt = list => 'klip ' + list.map(i => i + 1).join(', ');
// What the studio was not sure about. Each line leads to its first clip.
function checks() {
  const {doubts = [], stand = []} = S.data, go = at => '<button class="quiet" data-act="goClip" data-arg="' + at[0] + '">Lihat</button>';
  const rows = [...doubts.map(d => '<li>' + (d.kind === 'place' ? 'Tempat <b>“' + esc(d.word) + '”</b> belum dikenal, jadi adegannya tetap di tempat sebelumnya' : 'Nama <b>“' + esc(d.word) + '”</b> belum menjadi tokoh') + ' (' + clipsAt(d.at) + '). ' + go(d.at) + '</li>'), ...stand.map(p => '<li><b>' + esc(p.name) + '</b> tidak ada di gaya ini dan diganti <b>' + esc(p.shown) + '</b> (' + clipsAt(p.at) + '). ' + go(p.at) + '</li>')];
  return rows.length ? '<div class="banner checks"><b>Periksa dulu sebelum ekspor</b><ul>' + rows.join('') + '</ul><p class="muted">Video tetap bisa diekspor. Tempat dan tokoh diubah lewat tab Tokoh.</p></div>' : '';
}
function exportDialog() {
  stop();
  const size = {'9:16': '1080 × 1920', '1:1': '1080 × 1080', '16:9': '1920 × 1080'}[S.data.ratio];
  return showQueue('<p class="muted">' + size + ' · 30 fps · H.264 · ' + (S.total / 30).toFixed(1) + ' detik</p>' + checks() + soundChecks() + '<button class="primary" data-act="render">Mulai ekspor</button>');
}
async function fileOf(ticket) {
  const response = await fetch('/file', {method: 'POST', headers: {authorization: 'Bearer ' + token}, body: ticket});
  if (!response.ok) throw Error('Berkas tidak tersedia. Periksa folder proyek.');
  return response.blob();
}
async function download(ticket, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await fileOf(ticket)); link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
// The finished film, played here: with sound, at any point, as large as the screen or as small as a phone.
let shown = '';
const watching = () => $('#film');
async function watch(ticket, name) {
  stop(); clearInterval(polling); notify('Membuka video…');
  const blob = await fileOf(ticket); if (shown) URL.revokeObjectURL(shown);
  shown = URL.createObjectURL(new Blob([blob], {type: 'video/mp4'}));
  modal.className = 'player';
  sheet.innerHTML = '<div class="row"><h2 id="modal-title">' + esc(name) + '</h2><span class="spacer"></span><button class="quiet" data-act="queue">Antrean</button><button class="quiet" data-act="close">Tutup</button></div>' +
    '<div class="viewer" id="viewer"><video id="film" controls playsinline preload="auto" src="' + shown + '"></video></div>' +
    '<div class="row"><div class="seg" role="group" aria-label="Ukuran tampilan"><button data-act="viewSize" data-arg="fit" class="on" aria-pressed="true">Pas layar</button><button data-act="viewSize" data-arg="phone" aria-pressed="false">Ukuran HP</button></div>' +
    '<button data-act="filmFull">' + icon('wide') + 'Layar penuh</button><span class="spacer"></span><button data-act="download" data-arg="' + ticket + '" data-name="' + esc(name) + '">Unduh MP4</button><button data-act="folder">Buka folder</button></div>' +
    '<p class="muted">Spasi putar atau jeda, panah kiri dan kanan maju mundur 2 detik, F layar penuh, Esc keluar.</p>';
  if (!modal.open) modal.showModal();
  await watching().play().catch(() => {});
}
async function fill(element) { if (document.fullscreenElement) await document.exitFullscreen(); else if (element.requestFullscreen) await element.requestFullscreen(); else notify('Peramban ini tidak punya layar penuh.', true); }

// Input
const actions = {
  voiceRoom: () => run(async () => { stop(); await voiceRoom(); }),
  tone: id => { V.tone = id; V.settings = {model: V.settings.model}; V.quote = null; keepVoice(); document.querySelectorAll('[data-act="tone"]').forEach(b => b.classList.toggle('on', b.dataset.arg === id)); drawDesk(); },
  perform: () => { if (!V.script.trim()) return notify('Tulis naskahnya dulu.', true); V.script = $('#script').value = directLines(text => V.kit.perform(text, {tone: V.tone, fresh: true})); V.quote = null; drawCoach(); drawDesk(); notify('Arahan ditambahkan. Kata-katanya tidak berubah.'); },
  undirect: () => { V.script = $('#script').value = directLines(text => V.kit.lines(V.kit.spokenText(text)).join('\n\n')); V.quote = null; drawCoach(); drawDesk(); },
  briefAI: () => run(async () => { await navigator.clipboard.writeText(V.kit.brief(V.script.length < 200 ? V.script : '', {tone: V.tone, cast: (S.view === 'home' ? S.cast.map(p => named(p).name) : [])})); notify('Prompt disalin. Tempel ke ChatGPT atau Claude, lalu bawa hasilnya ke sini.'); }),
  connectVoice: () => run(async () => { const field = $('#voiceKey'), key = field.value.trim(); field.value = ''; V.status = {...V.status, ...await call('voiceConnect', {key})}; await loadVoices(); keepVoice(); drawDesk(); notify('ElevenLabs terhubung.'); }),
  leaveVoice: () => run(async () => { V.status = {...V.status, ...await call('voiceClear')}; V.voices = []; V.library = []; V.assignments = {}; V.quote = null; drawDesk(); }),
  findVoices: () => run(async () => { V.find = $('#findVoice').value; V.quote = null; await loadVoices(); drawDesk(); }),
  hearVoice: () => run(async () => { const {audio} = await call('voiceSample', {voiceId: V.voice}); await hear(Uint8Array.from(atob(audio), c => c.charCodeAt(0)).buffer); }),
  quote: () => run(async () => { V.quote = await call('voiceQuote', {...(araRoom() ? {style:'ara', automatic:V.automatic, assignments:V.assignments, cast:araCast()} : {}), script: V.script, voiceId: V.voice, settings: Object.fromEntries(['model', 'stability', 'similarity', 'strength'].map(k => [k, setting(k)]))}); drawDesk(); }),
  cancelQuote: () => { V.quote = null; drawDesk(); },
  speak: () => run(async () => { const {ticket} = V.quote; V.quote = null; drawDesk(); notify('ElevenLabs sedang membaca naskahmu…'); const take = await call('voiceSpeak', {ticket, approve: true}); V.status = {...V.status, ...await call('voiceStatus')}; useTake(take); notify('Suara siap, ' + take.seconds.toFixed(1) + ' detik. Dengarkan dulu sebelum dijadikan video.'); }),
  ownVoice: () => { if (!V.script.trim()) return notify('Tulis dulu teks yang diucapkan di rekaman itu.', true); $('#ownVoice').click(); },
  pickTake: id => { V.take = id; V.script = $('#script').value = chosenTake().script; V.quote = null; drawCoach(); drawDesk(); },
  hearTake: id => run(async () => hear((await recording(id)).samples, true)),
  dropTake: id => run(async () => { if (!confirm('Hapus rekaman ini dari komputer? Berkasnya tidak bisa dikembalikan.')) return; await call('takeDrop', {id}); V.takes = V.takes.filter(t => t.id !== id); if (V.take === id) V.take = ''; drawDesk(); }),
  retime: () => run(async () => { useTake(await call('takeRetime', {id: V.take, script: V.script})); }),
  filmTake: () => run(async () => {
    const editing = S.view === 'editor', cast = editing ? S.data.cast : S.cast;
    hush(); modal.close(); notify('Menyusun adegan mengikuti suara…');
    const {id} = await call('narrate', {pid: undefined, take: V.take, ...(araRoom() ? {araScript: V.script} : {}), ratio: editing ? S.data.ratio : S.ratio, look: editing ? S.data.look : S.look, style: editing ? S.data.style : S.style, format: editing ? 'none' : S.format, series: chosenSeries(editing ? S.data.style : S.style), cast: cast.map(({base, name, colors, ara}) => ({base, name, colors, ...(araRoom() && ara ? {ara} : {})}))});
    if (!editing) { S.idea = ''; S.cast = []; S.format = 'none'; }
    await openProject(id);
    notify('Storyboard siap. Gambar dan teksnya mengikuti narator.');
  }),
  home: () => run(goHome),
  classic: () => location.assign('/'),
  open: id => run(() => openProject(id)),
  pickRatio: r => { S.ratio = r; drawHome(); },
  pickLook: l => { S.look = l; drawHome(); },
  pickStyle: id => run(async () => { S.style = id; S.look = S.kit.styles.find(x => x.id === id).look; await loadFaces(id, S.cast); drawHome(); }),
  group: g => { S.group = g; if (S.view === 'home') drawHome(); else drawLeft(); },
  castDialog: () => run(castDialog),
  casting: arg => run(async () => {
    const [kind, id] = arg.split(':'), from = kind === 'mine' ? S.kit.personas.find(p => p.id === id) : S.kit.characters.find(c => c.id === id);
    S.casting = kind === 'mine' ? {...from} : {base: id, name: from.name};
    await drawCasting();
  }),
  useCast: () => run(async () => {
    const person = chosenPerson();
    if (S.view === 'home') {
      if (S.cast.some(p => named(p).name.toLowerCase() === (person.name || named(person).name).toLowerCase())) throw Error('Nama itu sudah dipakai di cerita ini.');
      S.cast.push(named(person)); modal.close();
      await loadFaces(S.style, S.cast); drawHome();
    } else {
      await call('setCast', {rev: S.data.rev, cast: [...S.data.cast, person]}); modal.close(); await reload();
    }
  }),
  savePersona: () => run(async () => {
    const saved = await call('savePersona', {id: S.casting.id, persona: chosenPerson()});
    S.casting = saved; S.kit = {...S.kit, personas: (await call('studioKit')).personas};
    await drawCasting(); notify(saved.name + ' tersimpan. Bisa dipakai di semua proyek.');
  }),
  deletePersona: () => run(async () => { await call('deletePersona', {id: S.casting.id}); S.kit.personas = S.kit.personas.filter(p => p.id !== S.casting.id); await castDialog(); }),
  pickAra: id => {
    const {name, base} = S.kit.roster.find(p => p.id === id), index = S.cast.findIndex(a => a.ara === id);
    if (index >= 0) S.cast.splice(index, 1);
    else {
      if (S.cast.length >= 6) return notify('Pilih maksimal enam pemeran untuk satu cerita.');
      if (S.cast.some(p => named(p).name.toLowerCase() === id)) return notify(name + ' sudah ada di daftar pemeran.');
      S.cast.push({base, name, ara: id});
    }
    drawHome();
  },
  araSet: id => {
    const {kind, time, mood} = S.kit.roster.find(p => p.id === id);
    restage({time, scenery: {kind, mood, full: .94, seed: S.data.clips[S.selected].made.scenery?.seed ?? 1}});
  },
  dropCast: i => { S.cast.splice(Number(i), 1); drawHome(); },
  // Somebody the story brought along becomes one of the chosen, ready to be changed.
  editFound: i => run(async () => { S.idea = $('#idea').value; const p = S.found.people[Number(i)]; S.casting = {base: p.base, name: p.name, ...(p.colors ? {colors: p.colors} : {})}; if (!modal.open) modal.showModal(); await drawCasting(); }),
  addActor: () => { const {actors} = S.data.clips[S.selected].made, next = S.people.find(p => !actors.some(a => a.name === p.name)); restage({actors: [...actors, {...next, action: 'idle'}]}); },
  dropActor: i => restage({actors: S.data.clips[S.selected].made.actors.filter((_, n) => n !== Number(i))}),
  reroll: who => dress(who, {shuffle: roll()}),
  // A person worth keeping can play in other stories.
  keepLook: who => run(async () => { const a = S.data.clips[S.selected].made.actors.find(a => a.name === who), old = S.kit.personas.find(p => p.name.toLowerCase() === who.toLowerCase()); await call('savePersona', {...(old ? {id: old.id} : {}), persona: {base: a.base, name: a.name, ...(a.colors ? {colors: a.colors} : {}), look: a.look}}); S.kit = {...S.kit, personas: (await call('studioKit')).personas}; notify(who + ' tersimpan di Karakter saya.'); }),
  redecorate: () => mutate(() => call('redecorate', {rev: S.data.rev, index: S.selected, seed: roll()})),
  applySeries: () => restage({series: Object.values(series).some(Boolean) ? {...series} : null}, true),
  camera: arg => { const [key, value] = arg.split(':'); restage({[key]: key === 'angle' ? Number(value) : value}); },
  restyleAll: id => restage({style: id, look: S.kit.styles.find(x => x.id === id).look}, true),
  create: () => create($('#idea').value),
  template: id => run(async () => {
    const story = S.kit.stories.find(x => x.id === id);
    S.style = story.style; S.look = story.look; S.format = story.format; S.cast = story.cast.map(named);
    await loadFaces(S.style, S.cast);
    $('#idea').value = S.idea = story.text; drawHome();
    $('.home').scrollTop = 0; $('#styles .on')?.scrollIntoView({block: 'nearest', inline: 'center'});
    notify('Ganti kalimat, gaya, atau pemerannya sesukamu, lalu tekan Jadikan video.');
  }),
  blank: () => run(async () => { const {id} = await call('create', {title: 'Proyek baru'}); await openProject(id); }),
  copyPrompt: () => run(async () => { await navigator.clipboard.writeText(prompt_($('#idea').value)); notify('Prompt disalin. Tempel jawaban AI ke kotak narasi.'); }),
  localAI: () => {
    S.idea = $('#idea').value;
    let model = '';
    try { model = localStorage.getItem('model') ?? ''; } catch {}
    sheet.innerHTML = '<div class="row"><h2 id="modal-title">AI lokal</h2><span class="spacer"></span><button class="quiet" data-act="close">Tutup</button></div>' +
      '<p class="muted">Topik di kotak narasi dikirim ke ' + esc(S.health.provider) + '. Bawaannya Ollama di komputer ini.</p><label class="field" style="margin-top:10px"><span>Nama model yang terpasang</span><input type="text" id="model" value="' + esc(model) + '" placeholder="llama3.2"></label><button class="primary" data-act="askAI">Tulis narasi</button>';
    modal.showModal();
  },
  askAI: () => run(async () => {
    const model = $('#model').value.trim();
    try { localStorage.setItem('model', model); } catch {}
    notify('AI sedang menulis…');
    const {text} = await call('chat', {model, prompt: prompt_(S.idea)});
    modal.close();
    S.idea = text.trim().slice(0, 1500); $('#idea').value = S.idea;
    notify('Narasi terisi. Periksa dulu, lalu tekan Jadikan video.');
  }),
  left: k => { S.left = k; document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.arg === k)); drawLeft(); },
  right: k => { S.right = k; drawRight(); },
  append: () => { const text = $('#more').value; narrate(text); },
  appendTemplate: id => { const story = S.kit.stories.find(x => x.id === id), cast = [...S.data.cast]; for (const p of story.cast.map(named)) if (cast.length < 6 && !cast.some(q => q.name === p.name)) cast.push(p); narrate(story.text, {style: story.style, look: story.look, format: story.format, cast}); },
  starter: name => mutate(() => call('starter', {name})),
  upload: () => $('#upload').click(),
  ratio: ratio => run(async () => { if (ratio === S.data.ratio) return; stop(); await compose(plain(), {ratio}); await reload(); }),
  recompose: () => run(async () => {
    const {id} = await call('narrate', {text: S.data.narration, ratio: S.data.ratio, look: S.data.look, style: S.data.style, cast: S.data.cast, pid: undefined});
    await openProject(id);
  }),
  undo: () => history_(S.undo, S.redo),
  redo: () => history_(S.redo, S.undo),
  play, start: () => { stop(); seek(0); },
  quality: q => { S.quality = q; render(); },
  safe: () => { S.safe = !S.safe; render(); },
  split, duplicate, remove: removeClip,
  join: i => toggleJoin(Number(i)),
  finishLevel: level => setFinish({...S.data.finish, level}),
  finishReset: () => setFinish(null),
  shadeReset: () => mutate(async () => { const index = S.selected; for (const name of [null, ...Object.keys(S.data.clips[index].made.shades?.people ?? {})]) { const {rev} = await call('shades', {rev: S.data.rev, name, set: null, index}); S.data.rev = rev; } }),
  preset: name => restyle({lens: name === 'mati' ? null : name}),
  ease: name => restyle({ease: name}),
  export: () => run(exportDialog),
  queue: () => run(() => showQueue()),
  render: () => run(async () => { await call('studioRender', {rev: S.data.rev, sound: {music: sound.music, ambience: sound.ambience, voices: sound.voices, narration: sound.narration}}); await showQueue(); }),
  cancel: id => run(() => call('cancel', {id})),
  download: (ticket, button) => run(() => download(ticket, button.dataset.name)),
  watch: (ticket, button) => run(() => watch(ticket, button.dataset.name)),
  viewSize: size => { $('#viewer').classList.toggle('phone', size === 'phone'); document.querySelectorAll('[data-act="viewSize"]').forEach(b => { const on = b.dataset.arg === size; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); },
  filmFull: () => fill(watching()).catch(error => notify(error.message, true)),
  full: () => fill($('.stage')).catch(error => notify(error.message, true)),
  goClip: i => { modal.close(); S.selected = Number(i); S.frame = S.data.clips[S.selected].start + Math.floor(S.data.clips[S.selected].length * .6); S.right = 'actor'; drawRight(); drawTimeline(); paint(); },
  folder: () => run(() => call('folder')),
  close: () => modal.close(),
};
document.addEventListener('click', event => {
  const button = event.target.closest('[data-act]');
  if (!button || button.disabled) return;
  actions[button.dataset.act]?.(button.dataset.arg, button);
});
document.addEventListener('change', event => {
  const t = event.target;
  if (t.dataset.series) { series[t.dataset.series] = t.value.trim(); try { localStorage.setItem('series', JSON.stringify(series)); } catch {} }
  else if (t.dataset.sound) { sound[t.dataset.sound] = t.checked; try { localStorage.setItem('sound', JSON.stringify(sound)); } catch {} if (S.playing) stop(); }
  else if (t.dataset.tint) { S.casting.name = $('#person').value; S.casting.colors = {...S.casting.colors, [t.dataset.tint]: t.value}; run(drawCasting); }
  else if (t.dataset.dress) { if (t.value) dress(t.dataset.who, {[t.dataset.dress]: t.value, ...(['outfit', 'sex'].includes(t.dataset.dress) ? {seed: roll()} : {})}); }
  else if (t.dataset.stage) {
    const [key, i] = t.dataset.stage.split(':'), {actors} = S.data.clips[S.selected].made;
    if (key === 'who') restage({actors: actors.map((a, n) => n === Number(i) ? {...S.people[t.value], action: a.action, mood: a.mood} : a)});
    else if (key === 'ara') restage({actors: actors.map((a, n) => n === Number(i) ? {...a, ara: t.value || undefined} : a)});
    else if (key === 'mood') restage({actors: actors.map((a, n) => n === Number(i) ? {...a, mood: t.value, prior: undefined} : a)});
    else if (key === 'action') restage({actors: actors.map((a, n) => n === Number(i) ? {...a, action: t.value, mood: undefined, prior: undefined} : a)});
    else if (key === 'label') restage({label: t.value.trim() || null});
    else if (key === 'crowd') {
      const scenery = {...S.data.clips[S.selected].made.scenery};
      if (t.value === 'auto') delete scenery.crowd;
      else scenery.crowd = t.value;
      restage({scenery});
    }
    else if (key === 'spot') restage({scenery: {...S.data.clips[S.selected].made.scenery, kind: t.value}});
    else if (key === 'air') mutate(() => call('redecorate', {rev: S.data.rev, index: S.selected, mood: t.value}));
    else if (key === 'topic') restage(t.value ? {shot: 'insert', topic: t.value} : {shot: actors.length ? 'medium' : 'wide', topic: null});
    else restage({[key]: t.value});
  }
  else if (t.dataset.field !== undefined) field(Number(t.dataset.field), t.value);
  else if (t.id === 'format') S.format = t.value;
  else if (t.id === 'line') { if (t.value.trim()) restage({text: t.value.trim().replace(/\s+/g, ' ')}); }
  else if (t.id === 'caption') edit(list => { list[S.selected].caption = t.value; });
  else if (t.id === 'via') setJoin(S.selected, t.value);
  else if (t.dataset.finish) { const {[t.dataset.finish]: old, ...rest} = S.data.finish ?? {}; setFinish({...rest, ...(t.value === '' ? {} : {[t.dataset.finish]: ['shadow', 'aa'].includes(t.dataset.finish) ? t.value : Number(t.value)})}); }
  else if (t.dataset.shade) setShades(t.dataset.who, t.dataset.shade, t.checked);
  else if (t.dataset.lens !== undefined || t.id === 'smooth') {
    const lens = {};
    document.querySelectorAll('[data-lens]').forEach(el => { if (Number(el.value) > 0) lens[el.dataset.lens] = Number(el.value); });
    if ($('#smooth')?.checked) lens.smooth = true;
    const extra = lensOf(S.data.clips[S.selected].item.scene.graph);
    for (const key of ['saturation', 'contrast', 'warmth']) if (extra[key] !== undefined) lens[key] = extra[key];
    restyle({lens: Object.keys(lens).length ? lens : null});
  }
  else if (t.dataset.voice) { V.settings[t.dataset.voice] = Number(t.value); V.quote = null; keepVoice(); drawDesk(); }
  else if (t.id === 'araAuto') { V.automatic = t.checked; V.quote = null; drawCoach(); drawDesk(); }
  else if (t.dataset.roleVoice) {
    const key = t.dataset.roleVoice;
    if (t.value) V.assignments[key] = t.value; else delete V.assignments[key];
    V.quote = null; drawDesk();
  }
  else if (t.id === 'voiceId') { V.voice = t.value; V.quote = null; keepVoice(); drawDesk(); }
  else if (t.id === 'voiceModel') { V.settings.model = t.value; V.quote = null; keepVoice(); drawCoach(); drawDesk(); }
  else if (t.id === 'ownVoice' && t.files[0]) {
    const file = t.files[0]; t.value = '';
    run(async () => {
      if (file.size > 25e6) throw Error('Berkas suara maksimal 25 MB.');
      notify('Mencocokkan kata dengan suara…');
      const {id} = await call('takeDraft', {script: V.script, label: file.name.replace(/\.[^.]+$/, '')});
      const response = await fetch('/speech', {method: 'POST', headers: {authorization: 'Bearer ' + token, 'content-type': 'application/octet-stream', 'x-draft': id}, body: file}), take = await response.json();
      if (!response.ok) throw Error(take.error || 'Rekaman tidak terbaca.');
      useTake(take); notify('Rekaman siap, ' + take.seconds.toFixed(1) + ' detik.');
    });
  }
  else if (t.id === 'upload' && t.files[0]) {
    const file = t.files[0], png = /\.png$/i.test(file.name);
    mutate(() => call(png ? 'png' : 'pack', {}, file));
    t.value = '';
  }
});
document.addEventListener('input', event => {
  const t = event.target;
  if (t.id === 'scrub') { stop(); seek(Number(t.value)); }
  else if (t.id === 'idea') readSoon();
  else if (t.id === 'script') { V.script = t.value; const stale = !!V.quote; V.quote = null; drawCoach(); if (stale || V.take || araRoom() && V.status.connected) drawDesk(); }
  else if (t.dataset.voice) t.nextElementSibling.textContent = Math.round(t.value * 100);
  else if (t.id === 'zoom') { S.zoom = Number(t.value); drawTimeline(); paint(); }
  else if (t.dataset.lens !== undefined) t.nextElementSibling.textContent = t.value;
  else if (t.dataset.finish && t.type === 'range') t.nextElementSibling.textContent = knobValue(t.dataset.finish, t.value);
});

// Dragging: the ruler scrubs, a clip edge trims, a clip body moves.
document.addEventListener('pointerdown', event => {
  if (S.view !== 'editor' || event.button) return;
  const ruler = event.target.closest('#ruler'), element = event.target.closest('[data-clip]');
  if (ruler) {
    stop();
    const to = e => seek((e.clientX - ruler.getBoundingClientRect().left) / S.scale * 30);
    to(event);
    drag(to, () => {});
    return;
  }
  if (!element) return;
  event.preventDefault();
  const i = Number(element.dataset.clip), clip = S.data.clips[i], side = event.target.dataset.trim;
  const origin = event.clientX;
  let delta = 0, moved = false;
  drag(e => {
    delta = Math.round((e.clientX - origin) / S.scale * 30);
    moved ||= Math.abs(e.clientX - origin) > 5;
    if (!moved) return;
    if (side === 'in') delta = Math.max(-clip.in, Math.min(delta, clip.length - 15));
    if (side === 'out') delta = Math.max(15 - clip.length, Math.min(delta, clip.frames - clip.out));
    if (side) element.style.width = px(clip.length + (side === 'out' ? delta : -delta)) + 'px';
    if (side === 'in') element.style.left = px(clip.start + delta) + 'px';
    if (!side) { element.classList.add('lifted'); element.style.left = px(clip.start + delta) + 'px'; }
  }, () => {
    if (!moved) {
      S.selected = i;
      if (S.frame < clip.start || S.frame >= clip.start + clip.length) S.frame = clip.start + Math.floor(clip.length * .6);
      drawRight(); drawTimeline(); paint();
      return;
    }
    if (side) return void edit(list => { list[i][side] += delta; S.selected = i; });
    const centre = clip.start + delta + clip.length / 2;
    const to = S.data.clips.filter((c, n) => n !== i && c.start + c.length / 2 < centre).length;
    if (to === i) drawTimeline(); else move(i, to);
  });
});
function drag(onMove, onEnd) {
  const end = () => { removeEventListener('pointermove', onMove); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); onEnd(); };
  addEventListener('pointermove', onMove); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
// Keyboard activation of a clip selects it, as a pointer click does.
document.addEventListener('keydown', event => {
  if (S.view !== 'editor' || modal.open) return;
  const typing = event.target.closest('input:not([type=range]),textarea,select');
  if (typing) return;
  const key = event.key.toLowerCase(), clip = event.target.closest?.('[data-clip]');
  if (clip && (key === 'enter' || key === ' ')) { event.preventDefault(); S.selected = Number(clip.dataset.clip); S.frame = S.data.clips[S.selected].start; drawRight(); drawTimeline(); paint(); }
  else if (event.altKey && (key === 'arrowleft' || key === 'arrowright')) { event.preventDefault(); move(S.selected, S.selected + (key === 'arrowleft' ? -1 : 1)); }
  else if ((event.ctrlKey || event.metaKey) && key === 'z') { event.preventDefault(); actions[event.shiftKey ? 'redo' : 'undo'](); }
  else if ((event.ctrlKey || event.metaKey) && key === 'y') { event.preventDefault(); actions.redo(); }
  else if (event.ctrlKey || event.metaKey || event.altKey) return;
  else if (key === ' ' && !event.target.closest('button')) { event.preventDefault(); play(); }
  else if (key === 'f') actions.full();
  else if (key === 's') split();
  else if (key === 'delete') removeClip();
  else if (!event.target.closest('input') && (key === 'arrowleft' || key === 'arrowright')) { stop(); seek(S.frame + (key === 'arrowleft' ? -1 : 1) * (event.shiftKey ? 30 : 1)); }
});
// Keys for the player. The video keeps its own controls, these work wherever the focus is.
document.addEventListener('keydown', event => {
  const film = modal.open && watching(); if (!film || event.ctrlKey || event.metaKey || event.altKey) return; const key = event.key.toLowerCase();
  if (key === 'f') { event.preventDefault(); actions.filmFull(); }
  else if (key === ' ' && !event.target.closest('button,video')) { event.preventDefault(); if (film.paused) film.play().catch(() => {}); else film.pause(); }
  else if ((key === 'arrowleft' || key === 'arrowright') && event.target !== film) { event.preventDefault(); film.currentTime = Math.max(0, Math.min(film.duration || 0, film.currentTime + (key === 'arrowleft' ? -2 : 2))); }
});
// Filling the screen, the controls step back while nobody touches anything.
let still;
const wake = () => { const stage = document.fullscreenElement?.closest?.('.stage'); clearTimeout(still); document.querySelector('.stage')?.classList.remove('idle'); if (stage) still = setTimeout(() => S.playing && stage.classList.add('idle'), 2200); };
for (const name of ['pointermove', 'pointerdown', 'keydown']) document.addEventListener(name, wake);
document.addEventListener('fullscreenchange', () => { wake(); const on = !!document.fullscreenElement?.closest?.('.stage'), canvas = $('#canvas'); if (S.view !== 'editor' || !canvas) return; const [w, h] = sizes[on ? 'full' : S.quality][S.data.ratio]; if (canvas.width !== w) { canvas.width = w; canvas.height = h; } $('#full')?.setAttribute('aria-label', on ? 'Keluar dari layar penuh' : 'Layar penuh'); drawTimeline(); paint(); });
addEventListener('resize', () => { if (S.view === 'editor') { drawTimeline(); paint(); } });
modal.addEventListener('close', () => { if (modal.classList.contains('voice')) hush(); watching()?.pause(); if (shown) { URL.revokeObjectURL(shown); shown = ''; } clearInterval(polling); modal.className = ''; });

run(async () => {
  if (!token) throw Error('Buka TARANOXA dari peluncur (Start TARANOXA atau npm start).');
  await Promise.all(['700 40px "Plus Jakarta Sans"', '500 12px "IBM Plex Mono"'].map(f => document.fonts.load(f)));
  await document.fonts.ready;
  await goHome();
});
