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
  redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 00-6 6', cast: 'M12 4a3.5 3.5 0 110 7 3.5 3.5 0 010-7zM5 20c0-4 3-6.5 7-6.5s7 2.5 7 6.5', back: 'M15 5l-7 7 7 7',
};
const icon = name => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[name] + '"/></svg>';
const brand = '<button class="brand" data-act="home" aria-label="TARANOXA, ke beranda"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffd589" d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z"/></svg>TARANOXA</button>';

const looks = ['twilight', 'jade', 'polar', 'ochre'];
const eases = ['smooth', 'out', 'backOut', 'spring', 'elasticOut', 'bounceOut'];
const sizes = {light: {'9:16': [405, 720], '1:1': [540, 540], '16:9': [854, 480]}, full: {'9:16': [720, 1280], '1:1': [720, 720], '16:9': [1280, 720]}};

const S = {view: 'home', home: null, health: null, pid: '', data: null, selected: 0, frame: 0, playing: false, loop: 0,
  zoom: 1, quality: 'light', safe: true, left: 'script', right: 'clip', undo: [], redo: [], ratio: '9:16', look: 'twilight', idea: '',
  kit: null, style: 'kosmik', format: 'none', cast: [], group: '', people: [], casting: null};
const scenes = new Map();
const scratch = document.createElement('canvas');
// What the film sounds like. Remembered on this computer.
const sound = {on: true, music: true, ambience: true, voices: false};
try { Object.assign(sound, JSON.parse(localStorage.getItem('sound') ?? '{}')); } catch {}
const soundNames = {music: ['Musik', 'Mengikuti perasaan tiap adegan'], ambience: ['Suasana dan efek', 'Udara tempat, langkah kaki, hujan, sapuan'], voices: ['Gumam tokoh', 'Suara tanpa kata saat tokoh bicara']};
const soundChecks = () => Object.entries(soundNames).map(([k, [name, about]]) => '<label class="check"><input type="checkbox" data-sound="' + k + '"' + (sound[k] ? ' checked' : '') + '><span>' + name + '<small>' + about + '</small></span></label>').join('');
let speaker, playing, reel = {key: '', buffer: null};
// The whole film is mixed once, then played from any point beside the picture.
async function mixdown() {
  const wanted = {music: sound.music, ambience: sound.ambience, voices: sound.voices};
  if (!sound.on || !Object.values(wanted).some(Boolean) || !S.total) return null;
  const key = JSON.stringify([S.pid, S.data.rev, wanted]);
  if (reel.key === key) return reel.buffer;
  notify('Menyiapkan suara…');
  const {soundtrack} = await import('/soundtrack.mjs');
  const clips = S.data.clips.map(c => ({start: c.start, length: c.length, inset: c.in, via: c.via, dissolve: c.dissolve, made: c.made ?? {}, text: c.caption}));
  const film = await soundtrack(clips, {...wanted, hz: 24000, pause: () => new Promise(done => setTimeout(done))});
  speaker ??= new AudioContext();
  const buffer = speaker.createBuffer(2, film.left.length, film.hz);
  buffer.copyToChannel(film.left, 0); buffer.copyToChannel(film.right, 1);
  reel = {key, buffer};
  return buffer;
}
function hush() { try { playing?.stop(); } catch {} playing = null; }
const pictures = new Map();

let toastTimer;
function notify(message, bad = false) {
  const t = $('#toast');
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
  if (!S.kit.styles.every(x => pictures.has(x.id))) await drawPictures(S.kit.styles.map(x => x.id), (await call('stylePreview')).scenes);
}
const faceKey = (style, p) => style + JSON.stringify([p.base, p.colors ?? {}]);
async function loadFaces(style, people) {
  const missing = people.filter((p, i) => !pictures.has(faceKey(style, p)) && people.findIndex(q => faceKey(style, q) === faceKey(style, p)) === i);
  for (let i = 0; i < missing.length; i += 40) {
    const part = missing.slice(i, i + 40);
    const {scenes: list} = await call('castPreview', {style, people: part.map(({base, colors}) => ({base, colors}))});
    await drawPictures(part.map(p => faceKey(style, p)), list, true);
  }
}
const faceOf = (style, p) => pictures.has(faceKey(style, p)) ? '<img alt="" src="' + pictures.get(faceKey(style, p)) + '">' : '<span class="blank"></span>';
const styleName = id => S.kit.styles.find(x => x.id === id)?.name ?? id;
const styleCards = (current, act) => S.kit.styles.map(x => '<button class="card style' + (x.id === current ? ' on' : '') + '" data-act="' + act + '" data-arg="' + x.id + '" title="' + esc(x.about) + '" aria-pressed="' + (x.id === current) + '"><img alt="" src="' + pictures.get(x.id) + '"><b>' + esc(x.name) + '</b></button>').join('');
const storyGroups = () => [...new Set(S.kit.stories.map(x => x.group))];
const storyCards = act => S.kit.stories.filter(x => !S.group || x.group === S.group).map(x => '<button class="card template" data-act="' + act + '" data-arg="' + x.id + '"><img alt="" src="' + pictures.get(x.style) + '"><b>' + esc(x.name) + '</b><small>' + esc(styleName(x.style) + (x.cast.length ? ' · ' + x.cast.map(c => c.name ?? S.kit.characters.find(k => k.id === c.base).name).join(', ') : '')) + '</small></button>').join('');
const groupChips = () => '<div class="chips groups" role="group" aria-label="Kelompok template">' + ['', ...storyGroups()].map(g => '<button data-act="group" data-arg="' + esc(g) + '" class="' + (g === S.group ? 'on' : '') + '">' + esc(g || 'Semua') + '</button>').join('') + '</div>';
const named = p => ({...p, name: p.name || S.kit.characters.find(k => k.id === p.base).name});

// Home
async function goHome() {
  stop(); S.view = 'home'; S.pid = '';
  [S.home, S.health] = await Promise.all([call('home'), S.health ?? call('system')]);
  await loadKit();
  await loadFaces(S.style, S.cast);
  drawHome();
}
function drawHome() {
  const projects = S.home.projects.slice(0, 12), strip = $('#styles')?.scrollLeft ?? 0, top = $('.home')?.scrollTop ?? 0;
  if ($('#idea')) S.idea = $('#idea').value;
  app.innerHTML = '<div class="home"><header>' + brand + '<span class="spacer"></span><a class="btn quiet" href="/">Studio klasik</a></header><main class="hero">' +
    '<h1>Mau bikin konten apa hari ini?</h1><p>Tulis ceritanya, pilih gaya dan pemeran. TARANOXA menyusun adegan yang bisa Anda ubah satu per satu.</p>' +
    (S.health.ffmpeg && S.health.ffprobe && S.health.browser ? '' : '<p class="banner">Ekspor MP4 butuh Chrome atau Edge serta FFmpeg (dengan libx264) dan FFprobe. Lengkapi dulu, lalu jalankan ulang TARANOXA.</p>') +
    '<div class="ask"><textarea id="idea" maxlength="1500" aria-label="Narasi" placeholder="Contoh: Sore itu Budi berjalan pulang sendirian. Tiba-tiba hujan turun. Budi melihat seekor kucing kedinginan.">' + esc(S.idea) + '</textarea>' +
    '<div class="strip" id="styles" role="group" aria-label="Gaya">' + styleCards(S.style, 'pickStyle') + '</div>' +
    '<div class="row people" aria-label="Pemeran">' + S.cast.map((p, i) => '<span class="person">' + faceOf(S.style, p) + '<b>' + esc(named(p).name) + '</b><button class="quiet" data-act="dropCast" data-arg="' + i + '" aria-label="Hapus ' + esc(named(p).name) + '">✕</button></span>').join('') +
    (S.cast.length < 6 ? '<button data-act="castDialog">+ Tambah pemeran</button>' : '') + (S.cast.length ? '' : '<span class="muted">Opsional. Sebut namanya di cerita, lalu tokohnya muncul dan beraksi.</span>') + '</div>' +
    '<div class="row"><div class="seg" role="group" aria-label="Rasio">' + ['9:16', '1:1', '16:9'].map(r => '<button data-act="pickRatio" data-arg="' + r + '" class="' + (r === S.ratio ? 'on' : '') + '">' + r + '</button>').join('') + '</div>' +
    '<div class="chips" role="group" aria-label="Nuansa">' + looks.map(l => '<button data-act="pickLook" data-arg="' + l + '" class="' + (l === S.look ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
    '<select id="format" aria-label="Format">' + S.kit.formats.map(f => '<option value="' + f.id + '"' + (f.id === S.format ? ' selected' : '') + '>Format: ' + esc(f.name) + '</option>').join('') + '</select>' +
    '<span class="spacer"></span><button class="primary" data-act="create">Jadikan video ✦</button></div></div>' +
    '<div class="row helpers"><button class="quiet" data-act="copyPrompt">Salin prompt untuk ChatGPT / Claude</button><button class="quiet" data-act="localAI">Tulis dengan AI lokal</button><button class="quiet" data-act="blank">Proyek kosong</button></div>' +
    '<h3>Template cerita</h3>' + groupChips() + '<div class="grid">' + storyCards('template') + '</div>' +
    (projects.length ? '<h3>Proyek saya</h3><div class="grid">' + projects.map(p => '<button class="card" data-act="' + (p.film ? 'classic' : 'open') + '" data-arg="' + p.id + '">' +
      (p.thumb ? '<img alt="" src="' + esc(p.thumb) + '">' : '<span class="blank"></span>') + '<b>' + esc(p.title) + '</b><small>' +
      (p.film ? 'Film terpandu · Studio klasik' : p.refs.length + ' klip') + '</small></button>').join('') + '</div>' : '') + '</main></div>';
  $('#styles').scrollLeft = strip; $('.home').scrollTop = top;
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
const chosenPerson = () => ({base: S.casting.base, name: $('#person').value.trim(), ...(S.casting.colors ? {colors: S.casting.colors} : {})});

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
  const entry = {...item, image, light};
  scenes.set(ref, entry);
  if (scenes.size > 96) scenes.delete(scenes.keys().next().value);
  return entry;
}
async function reload() {
  S.data = await call('clips');
  let start = 0;
  for (const clip of S.data.clips) {
    clip.start = start; clip.length = clip.out - clip.in; start += clip.length;
    clip.item = await sceneOf(clip.ref);
  }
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
    (d.ratio === '9:16' ? '<button data-act="safe" aria-pressed="' + S.safe + '">Area</button>' : '') + '</div></main>' +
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
    '<h3>Gaya semua adegan</h3><div class="grid">' + styleCards(S.data.style, 'restyleAll') + '</div>';
  if (S.left === 'template') box.innerHTML = '<h2>Template cerita</h2>' + groupChips() + '<p class="muted" style="margin:8px 0">Ditambahkan di akhir lini masa.</p><div class="grid">' + storyCards('appendTemplate') + '</div>';
  if (S.left === 'sample') box.innerHTML = '<h2>Adegan contoh</h2><div class="grid">' + S.home.starters.map(([id, name, kind]) =>
    '<button class="card" data-act="starter" data-arg="' + id + '"><img alt="" src="/' + id + '.jpg"><b>' + esc(name) + '</b><small>' + esc(kind) + '</small></button>').join('') + '</div>';
  if (S.left === 'sound') box.innerHTML = '<h2>Suara</h2><p class="muted">Dibuat otomatis dari cerita, lalu ikut diekspor. Tidak memakai rekaman siapa pun.</p>' + soundChecks() + '<label class="check"><input type="checkbox" data-sound="on"' + (sound.on ? ' checked' : '') + '><span>Putar di pratinjau</span></label>';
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
    body = '<label class="field"><span>Judul klip</span><input type="text" id="caption" maxlength="64" value="' + esc(clip.caption) + '"></label>' +
      fields.filter(f => f.type === 'text').map(f => '<label class="field"><span>Teks di layar</span>' + input(f) + '</label>').join('') +
      (duration ? '<label class="field"><span>Durasi adegan (detik)</span>' + input(duration) + '</label>' : '') +
      '<p class="muted">Terpakai ' + (clip.in / 30).toFixed(1) + '–' + (clip.out / 30).toFixed(1) + ' dtk dari ' + clip.frames / 30 + ' dtk. Seret tepi klip untuk memangkas.</p>' +
      (S.selected ? '<label class="field"><span>Transisi dari klip sebelumnya</span><select id="via">' + S.kit.joins.map(j => '<option value="' + j.id + '"' + (j.id === joinOf(clip) ? ' selected' : '') + '>' + esc(j.name) + '</option>').join('') + '</select></label>' : '') +
      '<details><summary>Semua properti (' + fields.length + ')</summary>' + fields.filter(f => f.type !== 'text' && f !== duration).map(f =>
        '<label class="prop"><span title="' + esc(f.group + ' · ' + f.label) + '">' + esc(f.group.split(' · ')[0] + ' ' + f.label) + '</span>' + input(f) + '</label>').join('') + '</details>';
  }
  if (S.right === 'camera') body = clip.made ? cameraForm(clip.made) : '<p class="muted">Kamera hanya bisa diatur pada adegan yang dibuat dari naskah.</p>';
  if (S.right === 'actor') body = clip.made ? stageForm(clip.made) : '<p class="muted">Tokoh hanya bisa diatur pada adegan yang dibuat dari naskah.</p>';
  if (S.right === 'lens') {
    if (!graph?.layers.some(l => l.space === '3d')) body = '<p class="muted">Efek lensa hanya berlaku pada adegan 3D. Klip ini adegan 2D.</p>';
    else {
      const lens = graph.direction?.lens ?? {};
      body = '<h3>Preset</h3><div class="chips">' + ['mati', 'clean', 'soft', 'film'].map(p => '<button data-act="preset" data-arg="' + p + '">' + p + '</button>').join('') + '</div><h3>Atur sendiri</h3>' +
        [['focus', 'Fokus'], ['bloom', 'Bloom'], ['grain', 'Grain'], ['vignette', 'Vignette']].map(([k, n]) =>
          '<label class="slider"><span>' + n + '</span><input type="range" min="0" max="1" step=".01" data-lens="' + k + '" value="' + (lens[k] ?? 0) + '"><span class="num">' + (lens[k] ?? 0) + '</span></label>').join('') +
        '<label class="check"><input type="checkbox" id="smooth"' + (lens.smooth ? ' checked' : '') + '>Tepi halus (render lebih lama)</label>' +
        '<p class="muted">Pratinjau Ringan melewati tepi halus dan fokus. Ekspor selalu penuh.</p>';
    }
  }
  if (S.right === 'motion') {
    const enter = graph?.bindings?.find(([name]) => name === 'enter');
    body = enter?.[1]?.keys ? '<h3>Gerak masuk</h3><div class="chips">' + eases.map(e => '<button data-act="ease" data-arg="' + e + '" class="' + (enter[1].ease === e ? 'on' : '') + '">' + e + '</button>').join('') +
      '</div><p class="muted" style="margin-top:10px">Bentuk geraknya terlihat di Jalur gerak di bawah.</p>' : '<p class="muted">Gerak masuk tersedia pada adegan yang dibuat dari naskah.</p>';
  }
  box.innerHTML = '<div class="tabs" role="tablist">' + [['clip', 'Klip'], ['actor', 'Tokoh'], ['camera', 'Kamera'], ['lens', 'Lensa'], ['motion', 'Gerak']].map(([k, n]) =>
    '<button role="tab" aria-selected="' + (k === S.right) + '" data-act="right" data-arg="' + k + '" class="' + (k === S.right ? 'on' : '') + '">' + n + '</button>').join('') + '</div>' + body;
}

// Who is on stage, what they do and where. Every change redraws the scene.
function stageForm(made) {
  const known = new Map();
  for (const p of [...made.actors, ...S.data.cast, ...S.kit.personas, ...S.kit.characters.map(c => ({base: c.id, name: c.name}))]) if (!known.has(p.name)) known.set(p.name, {base: p.base, name: p.name, ...(p.colors ? {colors: p.colors} : {})});
  S.people = [...known.values()];
  const options = (list, value) => list.map(x => '<option value="' + esc(x.id) + '"' + (x.id === value ? ' selected' : '') + '>' + esc(x.label ?? x.name) + '</option>').join('');
  return made.actors.map((a, i) => '<div class="actor"><select data-stage="who:' + i + '" aria-label="Tokoh ' + (i + 1) + '">' + S.people.map((p, n) => '<option value="' + n + '"' + (p.name === a.name ? ' selected' : '') + '>' + esc(p.name + ' · ' + S.kit.characters.find(c => c.id === p.base).label) + '</option>').join('') + '</select>' +
      '<select data-stage="action:' + i + '" aria-label="Aksi ' + esc(a.name) + '">' + options(S.kit.actions, a.action) + '</select><select class="mood" data-stage="mood:' + i + '" aria-label="Perasaan ' + esc(a.name) + '">' + options(S.kit.moods, a.mood) + '</select><button class="quiet" data-act="dropActor" data-arg="' + i + '" aria-label="Keluarkan ' + esc(a.name) + '">✕</button></div>').join('') +
    (made.actors.length < 3 ? '<button data-act="addActor">+ Tokoh</button>' : '') +
    '<label class="field" style="margin-top:12px"><span>Tempat</span><select data-stage="place">' + options(S.kit.places, made.place) + '</select></label>' +
    '<div class="pair"><label class="field"><span>Waktu</span><select data-stage="time">' + options(S.kit.times, made.time ?? (made.night ? 'malam' : 'siang')) + '</select></label><label class="field"><span>Cuaca</span><select data-stage="weather">' + options(S.kit.weathers, made.weather ?? 'clear') + '</select></label></div>' +
    '<label class="field"><span>Gaya adegan ini</span><select data-stage="style">' + options(S.kit.styles, made.style) + '</select></label>' +
    '<label class="field"><span>Format</span><select data-stage="format">' + options(S.kit.formats, made.format ?? 'none') + '</select></label>' +
    '<label class="field"><span>Nuansa</span><select data-stage="look">' + looks.map(l => '<option' + (l === made.look ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
    '<p class="muted">Mengubah ini menggambar ulang adegan. Teks, durasi, lensa, dan gerak masuk tetap. Perubahan di Semua properti kembali ke awal.</p>';
}
// Shot size, camera move and which side of the place it looks at.
function cameraForm(made) {
  const chips = (key, list, value) => '<div class="chips">' + list.map(x => '<button data-act="camera" data-arg="' + key + ':' + x.id + '" class="' + (x.id === value ? 'on' : '') + '" aria-pressed="' + (x.id === value) + '">' + esc(x.name) + '</button>').join('') + '</div>';
  const usable = S.kit.shots.filter(x => (x.id !== 'ots' || made.actors.length > 1) && (x.id !== 'insert' || made.topic) && (!['track', 'eyes', 'dutch', 'back', 'pov', 'close', 'medium'].includes(x.id) || made.actors.length));
  return '<h3>Ukuran gambar</h3>' + chips('shot', usable, made.shot) + '<h3>Gerak kamera</h3>' + chips('move', S.kit.moves, made.move) +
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
    return [clips[i - 1], c].map((s, j) => ({clip: s, frame: Math.min(s.out - 1, Math.max(s.in, s.in + frame - s.start)), alpha: j ? alpha : 1, via: j && c.via || undefined}));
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
  for (const [i, source] of active.entries()) {
    if (!i) { draw(canvas, source); continue; }
    scratch.width = canvas.width; scratch.height = canvas.height;
    draw(scratch, source);
    window.Taranoxa.mixFrame(canvas, scratch, source.alpha, source.via);
  }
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
    const {id} = await call('narrate', {text, ratio: S.ratio, look: S.look, style: S.style, format: S.format, cast: S.cast.map(({base, name, colors}) => ({base, name, colors}))});
    S.idea = ''; S.cast = []; S.format = 'none'; S.selected = 0;
    await openProject(id);
    notify('Storyboard siap. Semua bisa diubah.');
  });
}
const prompt_ = idea => 'Tulis naskah narasi untuk video pendek tentang: ' + (idea.trim() || '[isi topik]') +
  (S.cast.length ? '. Tokohnya: ' + S.cast.map(p => named(p).name).join(', ') + '. Sebut nama tokoh di tiap kalimat dan beri satu aksi yang jelas, misalnya berlari, tidur, menari, sedih, atau bertarung' : '') +
  '. Tulis seperti film pendek: tokoh menginginkan sesuatu, muncul rintangan, ada titik balik yang mengejutkan, lalu penutup yang membekas. Tunjukkan perasaan lewat tindakan, jangan menasihati. Aturan: 7 sampai 9 kalimat, tiap kalimat maksimal 12 kata dan berisi satu kejadian. Sebut tempatnya setiap kali berpindah (misalnya rumah, hutan, pantai, kota) dan waktunya (pagi, sore, malam, hujan). Pakai kata perasaan yang jelas (sedih, takut, kaget, marah, bangga). Jawab hanya naskahnya, tanpa nomor, judul, atau tanda kutip.';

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
      (j.state === 'done' ? '<div class="row" style="margin-top:8px"><button class="primary" data-act="download" data-arg="' + j.artifact.ticket + '" data-name="' + esc(j.artifact.name) + '">Unduh MP4</button><button data-act="folder">Buka folder</button></div>' : '') +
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
function exportDialog() {
  stop();
  const size = {'9:16': '1080 × 1920', '1:1': '1080 × 1080', '16:9': '1920 × 1080'}[S.data.ratio];
  return showQueue('<p class="muted">' + size + ' · 30 fps · H.264 · ' + (S.total / 30).toFixed(1) + ' detik</p>' + soundChecks() + '<button class="primary" data-act="render">Mulai ekspor</button>');
}
async function download(ticket, name) {
  const response = await fetch('/file', {method: 'POST', headers: {authorization: 'Bearer ' + token}, body: ticket});
  if (!response.ok) throw Error('Berkas tidak tersedia. Periksa folder proyek.');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await response.blob()); link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

// Input
const actions = {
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
  dropCast: i => { S.cast.splice(Number(i), 1); drawHome(); },
  addActor: () => { const {actors} = S.data.clips[S.selected].made, next = S.people.find(p => !actors.some(a => a.name === p.name)); restage({actors: [...actors, {...next, action: 'idle'}]}); },
  dropActor: i => restage({actors: S.data.clips[S.selected].made.actors.filter((_, n) => n !== Number(i))}),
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
  preset: name => restyle({lens: name === 'mati' ? null : name}),
  ease: name => restyle({ease: name}),
  export: () => run(exportDialog),
  queue: () => run(() => showQueue()),
  render: () => run(async () => { await call('studioRender', {rev: S.data.rev, sound: {music: sound.music, ambience: sound.ambience, voices: sound.voices}}); await showQueue(); }),
  cancel: id => run(() => call('cancel', {id})),
  download: (ticket, button) => run(() => download(ticket, button.dataset.name)),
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
  if (t.dataset.sound) { sound[t.dataset.sound] = t.checked; try { localStorage.setItem('sound', JSON.stringify(sound)); } catch {} if (S.playing) stop(); }
  else if (t.dataset.tint) { S.casting.name = $('#person').value; S.casting.colors = {...S.casting.colors, [t.dataset.tint]: t.value}; run(drawCasting); }
  else if (t.dataset.stage) {
    const [key, i] = t.dataset.stage.split(':'), {actors} = S.data.clips[S.selected].made;
    if (key === 'who') restage({actors: actors.map((a, n) => n === Number(i) ? {...S.people[t.value], action: a.action, mood: a.mood} : a)});
    else if (key === 'mood') restage({actors: actors.map((a, n) => n === Number(i) ? {...a, mood: t.value, prior: undefined} : a)});
    else if (key === 'action') restage({actors: actors.map((a, n) => n === Number(i) ? {...a, action: t.value, mood: undefined, prior: undefined} : a)});
    else restage({[key]: t.value});
  }
  else if (t.dataset.field !== undefined) field(Number(t.dataset.field), t.value);
  else if (t.id === 'format') S.format = t.value;
  else if (t.id === 'caption') edit(list => { list[S.selected].caption = t.value; });
  else if (t.id === 'via') setJoin(S.selected, t.value);
  else if (t.dataset.lens !== undefined || t.id === 'smooth') {
    const lens = {};
    document.querySelectorAll('[data-lens]').forEach(el => { if (Number(el.value) > 0) lens[el.dataset.lens] = Number(el.value); });
    if ($('#smooth').checked) lens.smooth = true;
    const extra = S.data.clips[S.selected].item.scene.graph.direction?.lens ?? {};
    for (const key of ['saturation', 'contrast', 'warmth']) if (extra[key] !== undefined) lens[key] = extra[key];
    restyle({lens: Object.keys(lens).length ? lens : null});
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
  else if (t.id === 'zoom') { S.zoom = Number(t.value); drawTimeline(); paint(); }
  else if (t.dataset.lens !== undefined) t.nextElementSibling.textContent = t.value;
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
  else if (key === 's') split();
  else if (key === 'delete') removeClip();
  else if (!event.target.closest('input') && (key === 'arrowleft' || key === 'arrowright')) { stop(); seek(S.frame + (key === 'arrowleft' ? -1 : 1) * (event.shiftKey ? 30 : 1)); }
});
addEventListener('resize', () => { if (S.view === 'editor') { drawTimeline(); paint(); } });
modal.addEventListener('close', () => { clearInterval(polling); modal.className = ''; });

run(async () => {
  if (!token) throw Error('Buka TARANOXA dari peluncur (Start TARANOXA atau npm start).');
  await document.fonts.ready;
  await goHome();
});
