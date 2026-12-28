// Reusable characters. A character is only a description. styles.mjs draws the same
// description as a stick figure, a pixel sprite, a block toy and so on.

import {answer, isMood, moodFor} from './acting.mjs';
import {araOf} from '../src/realm/roster.js';
import {checkLook} from '../src/realm/look.js';

export const swatches = {
  light: '#f7d3b5', tan: '#e3ac7d', brown: '#a86f45', deep: '#7a4a2e',
};
const {light, tan, brown, deep} = swatches;

// id, label, default name, group, words that call the character, description
const list = [
  ['boy', 'Anak laki-laki', 'Budi', 'Orang', 'budi bocah boy', {size: .84, skin: tan, hair: '#2b211e', cut: 'short', top: '#e8503f', bottom: '#33507d'}],
  ['girl', 'Anak perempuan', 'Sari', 'Orang', 'sari gadis girl', {size: .84, skin: tan, hair: '#33231e', cut: 'tails', top: '#ff8fb1', bottom: '#7b4fb0', skirt: true}],
  ['teen', 'Remaja laki-laki', 'Raka', 'Orang', 'raka remaja teenager', {size: .95, skin: light, hair: '#1f2430', cut: 'spiky', top: '#2fa58c', bottom: '#2c3146'}],
  ['teengirl', 'Remaja perempuan', 'Dinda', 'Orang', 'dinda', {size: .94, skin: light, hair: '#5b3122', cut: 'long', top: '#f4b63f', bottom: '#3a5a92'}],
  ['man', 'Pria', 'Andi', 'Orang', 'andi pria lelaki ayah bapak papa man father suami', {skin: brown, hair: '#1f1a19', cut: 'short', top: '#3d7dca', bottom: '#3b3f4d'}],
  ['woman', 'Wanita', 'Maya', 'Orang', 'maya wanita ibu mama perempuan woman mother istri', {size: .97, skin: tan, hair: '#2b1b18', cut: 'bun', top: '#c44f74', bottom: '#473a62', skirt: true}],
  ['hijab', 'Wanita berhijab', 'Aisyah', 'Orang', 'aisyah hijab', {size: .97, skin: tan, hair: '#3f9c94', cut: 'hijab', top: '#eadfca', bottom: '#5c7f86', skirt: true}],
  ['grandpa', 'Kakek', 'Kakek Darma', 'Orang', 'kakek grandpa grandfather', {size: .93, skin: tan, hair: '#e8e6e1', cut: 'bald', top: '#8a6f4d', bottom: '#4b4a50', beard: '#e8e6e1', glasses: true}],
  ['grandma', 'Nenek', 'Nenek Siti', 'Orang', 'nenek grandma grandmother', {size: .88, skin: tan, hair: '#dcd9d6', cut: 'bun', top: '#9a6aa8', bottom: '#5d4570', skirt: true, glasses: true}],
  ['teacher', 'Guru', 'Bu Rina', 'Profesi', 'guru dosen teacher', {skin: tan, hair: '#2b1b18', cut: 'bun', top: '#4d8f6b', bottom: '#2f3d57', skirt: true, glasses: true, tie: '#f3d27a'}],
  ['doctor', 'Dokter', 'Dokter Arif', 'Profesi', 'dokter perawat doctor nurse', {skin: brown, hair: '#1f1a19', cut: 'short', top: '#f7fafc', bottom: '#5b8fb0', tie: '#4fb3bf'}],
  ['police', 'Polisi', 'Pak Bagas', 'Profesi', 'polisi satpam police', {skin: brown, hair: '#1f1a19', cut: 'short', top: '#7a6a4f', bottom: '#3f382c', hat: 'cap', hatColor: '#3f382c', tie: '#e8c35a'}],
  ['chef', 'Koki', 'Chef Juna', 'Profesi', 'koki chef juru-masak', {skin: tan, hair: '#1f1a19', cut: 'short', top: '#fbfbf7', bottom: '#42464f', hat: 'chef', hatColor: '#ffffff', apron: '#e8503f'}],
  ['merchant', 'Penjual', 'Bu Sri', 'Profesi', 'sri penjual pedagang seller merchant shopkeeper', {size: .97, skin: brown, hair: '#1a1210', cut: 'bun', top: '#c08a35', bottom: '#24504e', skirt: true, apron: '#efe6d2'}],
  ['farmer', 'Petani', 'Pak Tani', 'Profesi', 'petani nelayan farmer', {skin: brown, hair: '#1f1a19', cut: 'short', top: '#5e8f4a', bottom: '#6b5139', hat: 'cone', hatColor: '#dcb871'}],
  ['worker', 'Tukang bangunan', 'Joko', 'Profesi', 'joko tukang pekerja buruh builder worker', {skin: brown, hair: '#1f1a19', cut: 'short', top: '#f08a2c', bottom: '#3d4c6b', hat: 'hard', hatColor: '#ffd23f'}],
  ['coder', 'Programmer', 'Kiki', 'Profesi', 'kiki programmer developer hacker', {skin: light, hair: '#3a2b5c', cut: 'spiky', top: '#4a4f63', bottom: '#2b3448', glasses: true, headphones: '#55d6be'}],
  ['boss', 'Pebisnis', 'Pak Hadi', 'Profesi', 'hadi bos pengusaha direktur boss businessman', {skin: tan, hair: '#26201f', cut: 'short', top: '#2f3650', bottom: '#2f3650', tie: '#e8503f'}],
  ['scientist', 'Ilmuwan', 'Profesor Gani', 'Profesi', 'ilmuwan profesor peneliti scientist professor', {skin: tan, hair: '#e2e2e6', cut: 'spiky', top: '#f4f7fa', bottom: '#4b5570', glasses: true, beard: '#e2e2e6'}],
  ['athlete', 'Atlet', 'Rio', 'Profesi', 'rio atlet pemain athlete player', {skin: deep, hair: '#1f1a19', cut: 'short', top: '#e33d4e', bottom: '#f6f6f2', hat: 'band', hatColor: '#ffffff'}],
  ['singer', 'Musisi', 'Nada', 'Profesi', 'penyanyi musisi singer musician', {skin: light, hair: '#d1477a', cut: 'long', top: '#26243a', bottom: '#6a4ec4', headphones: '#ffd23f'}],
  ['astronaut', 'Astronot', 'Astro', 'Petualang', 'astro astronot astronaut', {skin: tan, hair: '#26201f', cut: 'short', top: '#eef1f6', bottom: '#dfe4ec', hat: 'helmet', hatColor: '#eef1f6', pack: '#9aa6bd'}],
  ['king', 'Raja', 'Raja Surya', 'Petualang', 'raja king kaisar', {skin: tan, hair: '#4a3427', cut: 'short', top: '#a3283d', bottom: '#5a2340', hat: 'crown', hatColor: '#ffc83d', beard: '#4a3427', cape: '#7a1f3d'}],
  ['traveler', 'Pengembara', 'Arga', 'Petualang', 'arga pengembara musafir pengelana traveler wanderer', {skin: tan, hair: '#211711', cut: 'short', top: '#7d6447', bottom: '#3b352c', beard: '#2b1d15', cape: '#565541'}],
  ['queen', 'Putri', 'Putri Laras', 'Petualang', 'ratu putri queen princess', {size: .95, skin: light, hair: '#3c2620', cut: 'long', top: '#f58fb8', bottom: '#d66a9f', skirt: true, hat: 'crown', hatColor: '#ffd75e'}],
  ['knight', 'Kesatria', 'Arya', 'Petualang', 'arya kesatria ksatria prajurit pangeran penjaga pengawal knight prince guard', {skin: light, hair: '#6b4a2f', cut: 'short', top: '#a9b4c6', bottom: '#6d7890', hat: 'visor', hatColor: '#8f9bb0', cape: '#2f66b5'}],
  ['wizard', 'Penyihir', 'Eyang Kala', 'Petualang', 'penyihir dukun wizard witch', {skin: light, hair: '#eceaf5', cut: 'long', top: '#4a3a9c', bottom: '#352a74', skirt: true, hat: 'wizard', hatColor: '#4a3a9c', beard: '#eceaf5'}],
  ['ninja', 'Ninja', 'Kage', 'Petualang', 'kage ninja', {size: .95, skin: light, hair: '#1f2130', cut: 'mask', top: '#262a3d', bottom: '#1f2233', hat: 'band', hatColor: '#d8394a'}],
  ['pirate', 'Bajak laut', 'Kapten Karang', 'Petualang', 'karang bajak-laut perompak pirate', {skin: tan, hair: '#3a2a22', cut: 'long', top: '#b03a3a', bottom: '#31333f', hat: 'pirate', hatColor: '#25242e', beard: '#3a2a22'}],
  ['hero', 'Pahlawan super', 'Kapten Nova', 'Petualang', 'nova pahlawan superhero hero', {size: 1.05, skin: tan, hair: '#1f1a2b', cut: 'spiky', top: '#1fa3a3', bottom: '#3a2f7d', cape: '#ff9f3f', mask: '#3a2f7d', badge: '#ffe08a'}],
  ['robot', 'Robot', 'Robo', 'Fantasi', 'robo robot android', {skin: '#c3ccd9', hair: '#8794a8', cut: 'none', top: '#5aa0c8', bottom: '#6d7a8f', robot: true, badge: '#ff7a59'}],
  ['alien', 'Alien', 'Zogi', 'Fantasi', 'zogi alien', {size: .88, skin: '#8fdc7a', hair: '#8fdc7a', cut: 'none', top: '#7a56c9', bottom: '#4c3a94', antenna: '#ffd75e', bigEyes: true}],
  ['ghost', 'Hantu lucu', 'Bubu', 'Fantasi', 'bubu hantu ghost', {size: .85, skin: '#f3f3ff', hair: '#f3f3ff', cut: 'none', top: '#e6e6fb', bottom: '#d6d6f2', ghost: true, bigEyes: true}],
  ['cat', 'Kucing', 'Oyen', 'Hewan', 'oyen kucing cat', {size: .8, skin: '#f2a24a', hair: '#f2a24a', cut: 'none', top: '#4d8fd1', bottom: '#f2a24a', ears: 'cat', tail: 'long', muzzle: '#fff0dc'}],
  ['dog', 'Anjing', 'Moli', 'Hewan', 'moli anjing dog', {size: .82, skin: '#c98d54', hair: '#7d5230', cut: 'none', top: '#e8503f', bottom: '#c98d54', ears: 'dog', tail: 'long', muzzle: '#f7e2c8'}],
  ['rabbit', 'Kelinci', 'Cici', 'Hewan', 'cici kelinci rabbit bunny', {size: .8, skin: '#f4ece6', hair: '#f4ece6', cut: 'none', top: '#7cc36a', bottom: '#f4ece6', ears: 'rabbit', tail: 'puff', muzzle: '#ffffff'}],
  ['bear', 'Beruang', 'Bruno', 'Hewan', 'bruno beruang panda bear', {size: 1, skin: '#8a5a3b', hair: '#8a5a3b', cut: 'none', top: '#f0b43c', bottom: '#8a5a3b', ears: 'bear', tail: 'puff', muzzle: '#e7c7a2'}],
  ['fox', 'Rubah', 'Rubi', 'Hewan', 'rubi rubah serigala fox wolf', {size: .84, skin: '#e8703a', hair: '#e8703a', cut: 'none', top: '#2f7f79', bottom: '#5c3426', ears: 'cat', tail: 'bushy', muzzle: '#fff4e6'}],
  ['tardigrade', 'Tardigrada', 'Tardi', 'Hewan', 'tardi tardigrada tardigrade beruang-air', {size: .84, skin: '#e2a56f', hair: '#a86a3c', cut: 'none', top: '#d8975f', bottom: '#c4824c', muzzle: '#ffe4c2', snout: true, grub: true}],
  ['zombie', 'Zombi', 'Zomi', 'Fantasi', 'zomi zombie zombi mayat-hidup', {skin: '#8fbf7a', hair: '#3b4a35', cut: 'spiky', top: '#6b5b73', bottom: '#4a4238', scar: '#4f7a45'}],
  ['skeleton', 'Tengkorak', 'Tengko', 'Fantasi', 'tengko tengkorak kerangka tulang skeleton', {skin: '#f3efe2', hair: '#f3efe2', cut: 'none', top: '#2b2d3a', bottom: '#2b2d3a', skull: true, ribs: '#f3efe2'}],
  ['strawberry', 'Stroberi', 'Berry', 'Buah dan sayur', 'berry stroberi strawberry', {size: .9, skin: '#ee3f55', hair: '#4fae52', cut: 'none', top: '#ffd1dc', bottom: '#c23a63', skirt: true, fruit: 'strawberry'}],
  ['banana', 'Pisang', 'Nana', 'Buah dan sayur', 'nana pisang banana', {skin: '#ffd84a', hair: '#8a6a2b', cut: 'none', top: '#3d7dca', bottom: '#2c3e63', fruit: 'banana'}],
  ['avocado', 'Alpukat', 'Avo', 'Buah dan sayur', 'avo alpukat avocado', {skin: '#5f8f3e', hair: '#6b4526', cut: 'none', top: '#f4f1e6', bottom: '#7a5a3a', fruit: 'avocado'}],
  ['tomato', 'Tomat', 'Tomi', 'Buah dan sayur', 'tomi tomat tomato', {size: .92, skin: '#e8432f', hair: '#3f9d4a', cut: 'none', top: '#f7f2e6', bottom: '#3f6f4a', fruit: 'tomato'}],
  ['orange', 'Jeruk', 'Jeje', 'Buah dan sayur', 'jeje jeruk lemon', {size: .9, skin: '#ff9a2e', hair: '#3f9d4a', cut: 'none', top: '#2fa58c', bottom: '#2c4a55', fruit: 'orange'}],
  ['watermelon', 'Semangka', 'Mela', 'Buah dan sayur', 'mela semangka melon watermelon', {skin: '#3f9d58', hair: '#1f6b3a', cut: 'none', top: '#ff6f7d', bottom: '#a33a4a', fruit: 'watermelon'}],
  ['eggplant', 'Terong', 'Teo', 'Buah dan sayur', 'teo terong terung eggplant', {skin: '#7a4aa8', hair: '#4fae52', cut: 'none', top: '#f0b43c', bottom: '#4a3a68', fruit: 'eggplant'}],
  ['chili', 'Cabai', 'Rawi', 'Buah dan sayur', 'rawi cabai cabe chili', {size: .95, skin: '#d9281f', hair: '#3f9d4a', cut: 'none', top: '#2b2d3a', bottom: '#2b2d3a', fruit: 'chili'}],
  ['durian', 'Durian', 'Dudu', 'Buah dan sayur', 'dudu durian duren', {size: 1.05, skin: '#b9b04a', hair: '#8a7a35', cut: 'none', top: '#7a56c9', bottom: '#4c3a94', fruit: 'durian'}],
  ['pineapple', 'Nanas', 'Nino', 'Buah dan sayur', 'nino nanas pineapple', {skin: '#f2b632', hair: '#3f9d4a', cut: 'none', top: '#e8503f', bottom: '#8a3a2a', fruit: 'pineapple'}],
];
export const characters = list.map(([id, label, name, group, words, look]) => ({id, label, name, group, words: words.split(' '), look: {size: 1, ...look}}));
const byId = new Map(characters.map(c => [c.id, c]));

// Actions, with the words that call them. Order settles ties.
const verbs = [
  ['scold', 'Marah', 'marah mengomel ngomel kesal protes membentak memarahi angry mad scold'],
  ['stagger', 'Berjalan zombi', 'terinfeksi menghantui infected'],
  ['flex', 'Pamer otot', 'huss otot pamer kuat berotot nge-gym flex strong muscle'],
  ['eat', 'Makan atau minum', 'makan memakan minum meminum mengunyah jajan eat eating drink drinking'],
  ['sleep', 'Tidur', 'tidur tertidur mengantuk ngantuk lelap sleep sleeping asleep'],
  ['run', 'Berlari', 'lari berlari kabur mengejar dikejar bergegas buru-buru run running ran chase'],
  ['jump', 'Melompat', 'lompat melompat meloncat loncat jump jumping'],
  ['shrink', 'Menyusut', 'menyusut mengecil mengerut mengering menciut shrink shrinks shrinking'],
  ['grow', 'Mengembang', 'mengembang membesar pulih mekar grow grows growing recover'],
  ['ball', 'Meringkuk', 'meringkuk bergelung curl'],
  ['float', 'Melayang', 'melayang mengapung mengambang hanyut float floating drift drifting'],
  ['fly', 'Terbang', 'terbang fly flying'],
  ['dance', 'Menari', 'menari joget berjoget menyanyi bernyanyi dance dancing sing'],
  ['fall', 'Terjatuh', 'jatuh terjatuh terpeleset tersandung fall fell slip'],
  ['fight', 'Bertarung', 'bertarung melawan lawan memukul berkelahi perang fight attack battle'],
  ['scared', 'Ketakutan', 'takut ketakutan seram kaget terkejut panik scared afraid shocked'],
  ['sad', 'Sedih', 'sedih menangis nangis kecewa gagal kehilangan kesepian sakit lapar miskin sad cry crying failed lost'],
  ['cheer', 'Bersorak', 'senang bahagia gembira berhasil sukses menang bersorak hore juara bebas tertawa happy win won success'],
  ['hug', 'Memeluk', 'memeluk dipeluk memeluknya berpelukan pelukan hug hugs hugged'],
  ['love', 'Jatuh cinta', 'jatuh-cinta cinta mencintai sayang menyayangi rindu love loves'],
  ['think', 'Berpikir', 'berpikir bermimpi bingung penasaran bertanya mencari memutuskan heran think wonder confused curious'],
  ['read', 'Membaca', 'membaca baca buku belajar surat read reading book study'],
  ['work', 'Bekerja', 'memasak masak bekerja kerja mengetik laptop komputer membuat menulis merancang memperbaiki work working typing build'],
  ['sit', 'Duduk', 'duduk beristirahat istirahat menunggu sit sitting wait rest'],
  ['point', 'Menunjuk', 'lihat melihat menoleh menunjuk menemukan perhatikan look found point see'],
  ['walk', 'Berjalan', 'berjalan jalan pergi melangkah berangkat pulang menuju berpetualang tiba datang walk walking went go journey'],
  ['wave', 'Melambai', 'halo hai selamat perkenalkan namanya bernama melambai jumpa hello hi welcome bye'],
  ['talk', 'Berbicara', 'berkata bilang berbicara bercerita berbisik berteriak menjawab ujar mengatakan menjelaskan said says tell talk'],
  ['idle', 'Berdiri', 'berdiri diam stand'],
].map(([id, label, words]) => ({id, label, words: words.split(' ')}));
const feelings = [
  ['shocked', 'kaget terkejut tercengang terbelalak mendadak shocked surprised suddenly'],
  ['scared', 'takut ketakutan ngeri panik gemetar seram scared afraid terrified'],
  ['sad', 'sedih menangis nangis kecewa kesepian sendirian kehilangan rindu murung gagal kalah hilang sad cry lonely lost'],
  ['angry', 'marah kesal geram jengkel mengomel ngomel protes angry mad'],
  ['love', 'jatuh-cinta cinta sayang menyukai menyayangi memeluk love loves hug'],
  ['proud', 'bangga percaya-diri hebat juara proud'],
  ['happy', 'senang bahagia gembira tertawa tersenyum ceria lega menang berhasil bersorak syukur happy smile laugh relieved won'],
  ['worried', 'khawatir cemas gugup ragu bingung gelisah tersesat menunggu worried nervous unsure'],
  ['determined', 'bertahan melindungi survive protect berani bertekad nekat semangat berjuang bangkit mencoba memutuskan harus brave determined'],
  ['tired', 'lelah capek letih lemas mengantuk kelelahan lapar kelaparan tired hungry'],
  ['curious', 'menariknya anehnya misterius misteri rahasia strange mystery penasaran heran menemukan melihat mencari berpikir curious wonder'],
  ['calm', 'tenang damai diam calm quiet'],
].map(([id, words]) => ({id, words: words.split(' ')}));
export const actions = verbs.map(({id, label}) => ({id, label}));
// Everyone in the scene joins these. For the others, companions watch.
const shared = new Set(['run', 'jump', 'dance', 'walk', 'cheer', 'sleep', 'fly', 'scared', 'wave', 'sit', 'stagger', 'flex', 'eat', 'hug']);

const strong = new Set(['walk', 'run', 'sit', 'sleep', 'fly', 'stagger', 'eat', 'work', 'read', 'dance', 'jump', 'fall', 'fight', 'flex', 'shrink', 'grow', 'ball', 'float']);

const settings = [
  ['park', 'Taman', 'taman lapangan bermain park garden'],
  ['house', 'Rumah', 'rumah kamar pintu home house room door'],
  ['kitchen', 'Dapur', 'dapur kulkas kompor kitchen fridge'],
  ['villa', 'Vila tepi kolam', 'vila villa kolam resor pool resort'],
  ['egypt', 'Mesir kuno', 'mesir piramida firaun gurun egypt pyramid desert'],
  ['ruins', 'Kota hancur', 'reruntuhan hancur kiamat wabah mal mall ruins apocalypse'],
  ['school', 'Sekolah', 'sekolah kelas kampus school class'],
  ['office', 'Kantor', 'kantor rapat office meeting perusahaan startup'],
  ['city', 'Kota', 'kota jalanan jakarta gedung city street'],
  ['village', 'Desa', 'desa sawah kampung ladang village farm'],
  ['town', 'Kota kecil', 'gang kompleks komplek perumahan tetangga trotoar town suburb neighborhood'],
  ['forest', 'Hutan', 'hutan rimba pohon forest jungle woods'],
  ['mountain', 'Gunung', 'gunung bukit puncak lembah mountain hill'],
  ['beach', 'Pantai', 'pantai laut pulau kapal samudra beach sea island ocean'],
  ['castle', 'Istana', 'istana kerajaan kastil gerbang benteng castle kingdom palace'],
  ['orbit', 'Orbit Bumi', 'orbit mengorbit hampa satelit wahana satellite vacuum'],
  ['lab', 'Laboratorium', 'laboratorium lab mikroskop eksperimen percobaan laboratory microscope experiment'],
  ['moss', 'Hutan lumut', 'lumut moss mikroskopis'],
  ['water', 'Dalam air', 'mikroba plankton bakteri mikroorganisme microbe'],
  ['space', 'Luar angkasa', 'angkasa antariksa galaksi planet saturnus mars jupiter bintang bulan roket space galaxy star moon'],
  ['shop', 'Pasar', 'pasar toko warung kedai market shop store'],
  ['store', 'Minimarket', 'minimarket swalayan supermarket konbini'],
  ['cafe', 'Kafe', 'kafe cafe warkop restoran kantin restaurant'],
  ['station', 'Stasiun', 'stasiun peron halte terminal station'],
  ['shrine', 'Kuil', 'kuil candi pura vihara shrine temple'],
  ['sakura', 'Jalan sakura', 'sakura'],
  ['rooftop', 'Atap gedung', 'atap balkon loteng menara rooftop balcony'],
  ['plain', 'Polos', ''],
].map(([id, label, words]) => ({id, label, words: words.split(' ').filter(Boolean)}));
export const places = settings.map(({id, label}) => ({id, label}));

const words = text => text.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu) ?? [];
const root = word => word.replace(/(nya|lah|kah|pun)$/, '');
function finder(text) {
  const all = words(text), roots = all.map(root), joined = '-' + all.join('-') + '-';
  return key => key.includes('-') ? joined.includes('-' + key + '-') ? all.indexOf(key.split('-')[0]) : -1
    : all.findIndex((w, i) => w === key || roots[i] === key);
}
const first = (entries, find) => {
  let best;
  for (const entry of entries) for (const key of entry.words) {
    const at = find(key);
    // A phrase such as "jatuh cinta" beats its own first word.
    if (at >= 0 && (!best || at < best.at || at === best.at && key.includes('-'))) best = {at, id: entry.id};
  }
  return best;
};

const colorKeys = ['skin', 'hair', 'top', 'bottom'];
// A person the user picked: a base character with an optional name and colours.
export function persona(input) {
  if (typeof input === 'string') input = {base: input};
  const base = byId.get(input?.base);
  if (!base) throw Error('Karakter tidak ditemukan.');
  const extra = Object.keys(input).find(k => !['base', 'name', 'colors', 'look', 'action', 'mood', 'prior', 'ara', 'regard', 'aged'].includes(k));
  if (extra) throw Error('Data karakter tidak dikenal: ' + extra);
  const name = input.name === undefined || input.name === '' ? base.name : input.name;
  if (typeof name !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} .'-]{0,23}$/u.test(name.trim())) throw Error('Nama karakter maksimal 24 huruf.');
  const colors = {};
  for (const [key, value] of Object.entries(input.colors ?? {})) {
    if (!colorKeys.includes(key) || !/^#[0-9a-f]{6}$/i.test(value)) throw Error('Warna karakter tidak valid.');
    if (value.toLowerCase() !== base.look[key]) colors[key] = value.toLowerCase();
  }
  // A described appearance is only used by the styles with human actors.
  if (input.ara !== undefined && !araOf(input.ara)) throw Error('Model Ara tidak tersedia.');
  return {base: base.id, name: name.trim(), ...(input.ara ? {ara: input.ara} : {}), ...(Object.keys(colors).length ? {colors} : {}), ...(input.look ? {look: checkLook(input.look)} : {})};
}
export const lookOf = ({base, colors}) => ({...byId.get(base).look, ...colors});
export function readCast(value = []) {
  if (!Array.isArray(value) || value.length > 6) throw Error('Pemeran maksimal 6 karakter.');
  const cast = value.map(persona), names = new Set(cast.map(c => c.name.toLowerCase()));
  if (names.size !== cast.length) throw Error('Beri nama yang berbeda untuk tiap karakter.');
  return cast;
}
export function readActors(value) {
  if (!Array.isArray(value) || value.length > 3) throw Error('Satu adegan memuat maksimal 3 karakter.');
  return value.map(actor => {
    if (!verbs.some(v => v.id === actor?.action)) throw Error('Pilih aksi yang tersedia.');
    if (actor.mood !== undefined && !isMood(actor.mood)) throw Error('Pilih suasana hati yang tersedia.');
    return {...persona(actor), action: actor.action, mood: actor.mood ?? moodFor(actor.action), ...(isMood(actor.prior) ? {prior: actor.prior} : {}), ...(['hand', 'closer'].includes(actor.regard) ? {regard: actor.regard} : {}), ...(actor.aged === true ? {aged: true} : {})};
  });
}
export const isPlace = id => settings.some(s => s.id === id);

export const times = [{id: 'pagi', name: 'Pagi'}, {id: 'siang', name: 'Siang'}, {id: 'sore', name: 'Sore'}, {id: 'malam', name: 'Malam'}];
export const weathers = [{id: 'clear', name: 'Cerah'}, {id: 'wet', name: 'Sehabis hujan'}, {id: 'rain', name: 'Hujan'}, {id: 'mist', name: 'Berkabut'}, {id: 'snow', name: 'Salju'}];
const hours = [['malam', ['malam', 'night', 'gelap', 'midnight']], ['sore', ['sore', 'senja', 'petang', 'sunset', 'evening']], ['pagi', ['pagi', 'paginya', 'subuh', 'fajar', 'morning', 'sunrise']], ['siang', ['siang', 'esok', 'besok', 'besoknya', 'hari-ini', 'today', 'noon']]];
const skies = [['rain', ['hujan', 'badai', 'gerimis', 'rain', 'storm']], ['snow', ['salju', 'bersalju', 'snow']], ['clear', ['cerah', 'reda', 'sunny']]];
// Until the story names a place, what people do suggests one.
const habit = {sleep: 'house', work: 'office', read: 'school', eat: 'kitchen'};

export function verbIn(text) {
  const find = finder(text.replace(/tiba-tiba/gi, 'mendadak').replace(/\b(jangan|tidak|tak|bukan|tanpa|belum|berhenti|don't|not|never|without|stop)\s+(?:(?:perlu|usah|harus|akan|bisa|dapat|boleh|pernah|need to|have to|can)\s+)?[\p{L}-]+/giu, '$1'));
  return find('jatuh-cinta') >= 0 ? 'love' : first(verbs.filter(v => strong.has(v.id) || v.id === 'hug'), find)?.id ?? null;
}
export const feelingIn = text => { const plainly = text.replace(/tiba-tiba/gi, 'mendadak').replace(/\b(jangan|tidak|tak|bukan|tanpa|belum|don't|not|never|without)\s+(?:(?:perlu|usah|harus|akan|bisa|dapat|boleh|pernah|need to|have to|can)\s+)?[\p{L}-]+/giu, '$1'); return first(feelings, finder(plainly))?.id ?? null; };
export const together = action => shared.has(action);
// Words that carry the story: what is done, felt, or where.
const telling = new Set([...verbs, ...feelings, ...settings].flatMap(entry => entry.words));
export const tells = word => telling.has(word) || telling.has(root(word));

// Reads the whole story once, so a pronoun can refer to whoever came before.
export function direct(parts, cast = [], {voiceover = false} = {}) {
  const known = readCast(cast);
  let present = [], recent = [], place = 'park', time = 'siang', weather = 'clear', named = false;
  const hearts = new Map(), curled = new Set();
  return parts.map((part, index) => {
    const plainly = part.replace(/tiba-tiba/gi, 'mendadak'), find = finder(plainly), sense = finder(plainly.replace(/\b(jangan|tidak|tak|bukan|tanpa|belum|berhenti|don't|not|never|without|stop)\s+(?:(?:perlu|usah|harus|akan|bisa|dapat|boleh|pernah|need to|have to|can)\s+)?[\p{L}-]+/giu, '$1')), found = [];
    const include = (person, at) => {
      if (at >= 0 && !found.some(f => f.person.name === person.name)) found.push({person, at});
    };
    for (const person of known) {
      // Titles such as "Kakek" are shared, so only the distinctive part of a name counts.
      const own = words(person.name), last = own.at(-1);
      include(person, find(last));
      // "The animal" and "this creature" mean the one the story is about.
      if (byId.get(person.base).group === 'Hewan') include(person, Math.max(...['hewan', 'binatang', 'makhluk', 'satwa', 'animal', 'creature'].map(find)));
    }
    for (const c of characters) {
      const at = Math.min(...c.words.map(find).filter(i => i >= 0));
      if (!Number.isFinite(at) || found.some(f => f.at === at)) continue;
      const member = known.find(p => p.base === c.id);
      // "Menjadi astronot" is a wish, not a new person walking in.
      if (!member && ['menjadi', 'jadi', 'sebagai', 'seperti', 'become', 'as', 'like'].includes(words(part)[at - 1])) continue;
      include(member ?? persona(c.id), at);
    }
    found.sort((a, b) => a.at - b.at);
    const sense_ = id => verbs.find(v => v.id === id).words.some(w => find(w) >= 0), heard = words(plainly), away = f => f.at > 0 && /^(menunggu|mencari|mencarinya|merindukan|rindu|kehilangan|memikirkan|mengingat|untuk|dari|milik|surat|foto|kursi|waiting|missing|for)$/.test(heard[f.at - 1]);
    let people = found.filter((f, i) => !i || !away(f)).slice(0, 3).map(f => f.person);
    const plural = ['mereka', 'keduanya', 'berdua', 'bersama', 'they', 'them', 'together'].some(w => find(w) >= 0);
    if (!people.length) people = plural ? (recent.length > 1 ? recent.slice(0, 2) : known.slice(0, 2)) : present.length ? present : known.slice(0, 1);
    else if (plural && people.length === 1) people = [...people, ...recent.filter(p => p.name !== people[0].name)].slice(0, 2);
    const gone = /\b(hilang|menghilang|lenyap|pergi selamanya|tidak ada|kosong|meninggal|tiada|gone|missing|vanished|empty)\b/i.test(part.replace(/\b(tidak|tak|belum|bukan|jangan|not|never)\s+(?:(?:pernah|akan|bisa|boleh|ever|be)\s+)?(hilang|menghilang|lenyap|kosong|gone|missing|vanished|empty)\b/gi, '')) && people.length === 1 && recent.find(p => p.name !== people[0].name);
    if (gone) people = [gone];
    // Nobody hugs the air.
    if (sense_('hug') && people.length === 1) { const other = recent.find(p => p.name !== people[0].name); if (other) people = [...people, other]; }
    if (people.length) present = people;
    recent = [...people, ...recent.filter(p => !people.some(q => q.name === p.name))];

    const setting = first(settings, find);
    if (setting) { if (setting.id !== place) weather = 'clear'; place = setting.id; named = true; }
    const said_ = list => list.find(([, keys]) => keys.some(w => find(w) >= 0))?.[0];
    const before_ = time;
    time = said_(hours) ?? time;
    // Rain does not follow the story into the next morning by itself.
    weather = said_(skies) ?? (time !== before_ && time !== 'malam' ? 'clear' : weather);

    const moving = first(verbs.filter(v => strong.has(v.id)), sense), stirring = first(verbs.filter(v => !strong.has(v.id)), sense);
    const love = sense('jatuh-cinta') >= 0, named_ = love ? 'love' : first(feelings, sense)?.id, felt = gone ? /kosong|meninggal|tiada|empty/i.test(part) ? 'sad' : 'shocked' : named_;
    // A storm that suddenly comes is not a person walking in.
    const steps = moving?.id === 'walk' && felt === 'shocked' && !/\b(berjalan|melangkah|walk)/i.test(plainly) ? undefined : moving;
    const said = /["“”]/.test(part);
    const action = gone && !steps ? felt === 'sad' ? 'sad' : 'scared' : love ? 'love' : steps?.id ?? (felt === 'determined' && stirring?.id === 'cheer' ? 'idle' : stirring?.id) ?? (felt === 'shocked' ? 'scared' : felt ? 'idle' : null) ?? (said ? 'talk' : voiceover ? 'idle' : index === 0 ? 'wave' : index % 2 ? 'talk' : 'point');
    if (!named && people.length && habit[action]) place = habit[action];
    if (action === 'shrink') people.slice(0, 1).forEach(q => curled.add(q.name)); else if (action === 'grow') people.forEach(q => curled.delete(q.name));
    // Nothing stands or walks where there is no ground.
    const settle = (person, does) => ['idle', 'talk', 'wave', 'point', 'think', 'walk'].includes(does) ? curled.has(person.name) && does === 'idle' ? 'ball' : ['orbit', 'water'].includes(place) ? 'float' : does : does;
    const act = (person, i) => settle(person, acts(person, i));
    const acts = (person, i) => person.base === 'zombie' && ['idle', 'talk', 'wave', 'point', 'walk', 'run'].includes(action) ? 'stagger' : !i || shared.has(action) ? action : action === 'fight' ? 'scared' : action === 'love' ? 'love' : 'idle';
    return {place, time, weather, felt: !!felt, actors: people.map((person, i) => {
      const does = act(person, i), before = hearts.get(person.name);
      // A feeling lingers for a sentence or two unless something replaces it.
      // Curiosity does not wash away grief or fear.
      const heavy = before && index - before.at < 3 && ['sad', 'scared', 'worried', 'shocked'].includes(before.mood);
      const lead = ['curious', 'calm'].includes(felt) && heavy ? 'worried' : felt ?? (moodFor(does) !== 'calm' && !['point', 'wave', 'run', 'eat', 'think'].includes(does) ? moodFor(does) : before && index - before.at < 3 ? before.mood : moodFor(does));
      const mood = does === 'sleep' ? 'calm' : i ? answer[hearts.get(people[0].name)?.mood ?? 'calm'] : lead;
      hearts.set(person.name, {mood, at: felt || !before || mood !== before.mood ? index : before.at});
      return {...person, action: does, mood, ...(before && before.mood !== mood ? {prior: before.mood} : {})};
    })};
  });
}
