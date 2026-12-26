// Every place a story can be set in, once: the words that call it, and what stands for it in each
// world. A story only knows the place. A world without exactly that place shows its nearest one, and
// `near` says so, which lets the studio tell people before they export.
// strong words always mean the place. weak ones only suggest it.
const row = (id, name, strong, weak, worlds, more = {}) => ({id, name, strong, weak, worlds, ...more});
const at = (flat, kota, imut, kabut) => ({flat, kota, imut, kabut});
const list = [
  row('street', 'Jalan kota', 'trotoar, jalanan, jalan raya, tengah jalan, pinggir jalan, tepi jalan, di jalan, ke jalan, persimpangan, perempatan, pertigaan, lampu merah, pusat kota, di kota, ke kota, kota besar, kota ini, kota itu, kota yang, jakarta, bandung, surabaya, street, downtown, the city', 'kota, gedung, jalan, city, downtown', at('city', 'street', 'sakura', 'hamlet')),
  row('alley', 'Gang', 'gang, lorong, kompleks, komplek, perumahan, kota kecil, alley, suburb, neighborhood, neighbourhood', 'tetangga', at('town', 'alley', 'arcade', 'hamlet')),
  row('yard', 'Depan rumah', 'halaman rumah, depan rumah, teras rumah, pekarangan, front yard, porch', '', at('town', 'alley', 'sakura', 'hut')),
  row('park', 'Taman', 'taman, lapangan, alun-alun, taman bermain, park, garden, playground', 'bangku, bermain', at('park', 'park', 'park', 'woods')),
  row('cafe', 'Kafe', 'kafe, cafe, warkop, kedai kopi, restoran, rumah makan, kantin, coffee shop, restaurant, diner', 'kopi, kedai, coffee', at('cafe', 'cafe', 'cafe', 'stall'), {inside: true}),
  row('kitchen', 'Dapur', 'dapur, membuka kulkas, menyalakan kompor, kitchen', 'kompor, kulkas, fridge, stove', at('kitchen', 'cafe', 'cafe', 'hut'), {inside: true, near: ['kota', 'imut', 'kabut']}),
  row('house', 'Rumah', 'rumah, ruang tamu, ruang tengah, ruang keluarga, membuka pintu, menutup pintu, mengunci pintu, mengetuk pintu, home, house, living room', 'pintu, door', at('house', 'room', 'tatami', 'hut'), {inside: true}),
  row('room', 'Kamar', 'kamar, tempat tidur, kasur, ranjang, kos, kost, kosan, apartemen, bedroom, apartment', 'selimut, bantal', at('house', 'room', 'tatami', 'hut'), {inside: true}),
  row('store', 'Minimarket', 'minimarket, mini market, konbini, supermarket, swalayan, toserba, convenience store', 'kasir', at('store', 'konbini', 'konbini', 'stall')),
  row('shop', 'Toko', 'toko, warung, kios, lapak, gerobak, toko buku, shop, store', '', at('shop', 'street', 'arcade', 'stall')),
  row('market', 'Pasar', 'pasar, bazar, bazaar, pasar malam, market', '', at('shop', 'alley', 'arcade', 'bazaar')),
  row('mall', 'Mal', 'mal, mall, plaza, pusat perbelanjaan', '', at('shop', 'arcade', 'arcade', 'bazaar'), {near: ['flat', 'kabut']}),
  row('arcade', 'Pertokoan', 'pertokoan, deretan toko, arcade', '', at('shop', 'arcade', 'arcade', 'bazaar')),
  row('shrine', 'Kuil', 'kuil, torii, candi, pura, vihara, klenteng, shrine, temple', 'berdoa', at('shrine', 'shrine', 'shrine', 'temple')),
  row('sakura', 'Jalan sakura', 'sakura, jalan sakura, pohon sakura, bunga sakura, cherry blossom, cherry blossoms, cherry trees', '', at('sakura', 'sakura', 'sakura', 'hamlet')),
  row('post', 'Pos polisi', 'pos polisi, kantor polisi, pos satpam, pos ronda, police station, police post, police box', '', at('city', 'post', 'post', 'gate'), {near: ['flat']}),
  row('station', 'Stasiun', 'stasiun, peron, halte, terminal, stasiun kereta, station, platform, bus stop', 'kereta, train, bus', at('station', 'station', 'station', 'gate'), {near: ['kabut']}),
  row('rooftop', 'Atap', 'atap, atap gedung, balkon, loteng, menara, rooftop, balcony, tower', '', at('rooftop', 'rooftop', 'rooftop', 'gate'), {near: ['kabut']}),
  row('school', 'Sekolah', 'sekolah, kelas, ruang kelas, kampus, school, classroom, campus, class', 'ujian, ulangan', at('school', 'school', 'school', 'hut'), {inside: true, near: ['kabut']}),
  row('library', 'Perpustakaan', 'perpustakaan, perpus, library, museum', '', at('school', 'school', 'school', 'temple'), {inside: true, near: ['flat', 'kota', 'imut', 'kabut']}),
  row('office', 'Kantor', 'kantor, ruang rapat, office', 'rapat, meeting, perusahaan, startup', at('office', 'cafe', 'cafe', 'hut'), {inside: true, near: ['kota', 'imut', 'kabut']}),
  row('hospital', 'Rumah sakit', 'rumah sakit, klinik, puskesmas, ruang tunggu dokter, hospital, clinic', '', at('lab', 'school', 'school', 'hut'), {inside: true, near: ['flat', 'kota', 'imut', 'kabut']}),
  row('village', 'Desa', 'desa, sawah, kampung, kampung halaman, ladang, kebun, village, farm, rice field', 'padi', at('village', 'village', 'village', 'hamlet')),
  row('forest', 'Hutan', 'hutan, rimba, hutan bambu, semak, forest, jungle, woods', 'pohon', at('forest', 'woods', 'woods', 'woods')),
  row('mountain', 'Gunung', 'gunung, bukit, puncak, lembah, jurang, tebing, mountain, hill, cliff', '', at('mountain', 'village', 'village', 'woods'), {near: ['kota', 'imut', 'kabut']}),
  row('beach', 'Pantai', 'pantai, pulau, dermaga, pesisir, pelabuhan, tepi laut, pinggir laut, tepi pantai, melihat kapal, kapal penyelamat, beach, island, pier, harbour, harbor, seaside', 'laut, ombak, kapal, samudra, sea, ocean', at('beach', 'shore', 'shore', 'shore')),
  row('river', 'Sungai', 'sungai, jembatan, danau, air terjun, tepi sungai, river, bridge, lake', '', at('village', 'park', 'park', 'woods'), {near: ['flat', 'kota', 'imut', 'kabut']}),
  row('castle', 'Istana', 'istana, kastil, benteng, kerajaan, castle, palace, fortress, kingdom', '', at('castle', 'shrine', 'shrine', 'gate'), {near: ['kota', 'imut']}),
  row('gate', 'Gerbang', 'gerbang, gerbang kota, pintu gerbang, gate', '', at('castle', 'street', 'shrine', 'gate'), {near: ['flat', 'kota']}),
  row('villa', 'Vila', 'vila, villa, resor, resort, hotel, kolam renang, tepi kolam, swimming pool', 'kolam, pool', at('villa', 'shore', 'shore', 'hut'), {near: ['kota', 'imut', 'kabut']}),
  row('egypt', 'Gurun', 'mesir, mesir kuno, piramida, gurun, padang pasir, egypt, pyramid, pyramids, desert', 'firaun', at('egypt', 'shore', 'shore', 'temple'), {near: ['kota', 'imut', 'kabut']}),
  row('ruins', 'Reruntuhan', 'reruntuhan, kota yang hancur, kota hancur, ruins', 'hancur, kiamat, wabah, apocalypse', at('ruins', 'alley', 'alley', 'temple'), {near: ['kota', 'imut']}),
  row('lab', 'Laboratorium', 'laboratorium, lab, laboratory', 'mikroskop, eksperimen, percobaan, microscope, experiment', at('lab', 'school', 'school', 'hut'), {inside: true, near: ['kota', 'imut', 'kabut']}),
  row('orbit', 'Orbit Bumi', 'orbit, stasiun luar angkasa, space station', 'mengorbit, hampa, satelit, wahana, satellite, vacuum', at('orbit', 'rooftop', 'rooftop', 'gate'), {near: ['kota', 'imut', 'kabut']}),
  row('space', 'Luar angkasa', 'luar angkasa, angkasa, antariksa, di bulan, ke bulan, di mars, ke mars, planet lain, planet jauh, outer space, on the moon', 'galaksi, planet, saturnus, mars, jupiter, bintang, bulan, roket, space, galaxy, star, moon', at('space', 'rooftop', 'rooftop', 'gate'), {near: ['kota', 'imut', 'kabut']}),
  row('moss', 'Hutan lumut', 'lumut, moss', 'mikroskopis', at('moss', 'woods', 'woods', 'woods'), {near: ['kota', 'imut', 'kabut']}),
  row('water', 'Dalam air', 'dalam air, dasar laut, bawah laut, setetes air, underwater', 'mikroba, plankton, bakteri, mikroorganisme, microbe', at('water', 'shore', 'shore', 'shore'), {near: ['kota', 'imut', 'kabut']}),
];
const byId = new Map(list.map(s => [s.id, s]));
const pattern = words => words ? new RegExp('(?<![\\p{L}\\p{N}])(?:' + words.split(',').map(w => w.trim()).filter(Boolean).sort((a, b) => b.length - a.length).map(w => w.replace(/[^\p{L}\p{N} ]/gu, '.').replace(/ /g, '\\s+')).join('|') + ')(?:nya|ku|mu)?(?![\\p{L}\\p{N}])', 'giu') : null;
export const spotWords = list.map(({id, strong, weak}) => ({id, strong: pattern(strong), weak: pattern(weak)}));
export const spots = list.map(({id, name}) => ({id, name}));
export const isSpot = id => byId.has(id);
export const insideOf = id => !!byId.get(id)?.inside;
export const nameOfSpot = id => byId.get(id)?.name ?? null;
// Worlds are the drawn styles and the themes of described people. The neon night is the same city.
export const worldOf = style => !style.theme || !style.realm ? 'flat' : style.theme === 'neon' ? 'kota' : style.theme;
// Where a story begins in each world while it has not said so itself.
export const starts = {flat: 'park', kota: 'street', imut: 'sakura', kabut: 'woods'};
export const standIn = (id, world) => byId.get(id)?.worlds[world] ?? starts[world];
export const isNear = (id, world) => !!byId.get(id)?.near?.includes(world);
// Back from what a world shows to the place in the story, for a change made by hand.
export const spotOfKind = kind => list.find(s => s.worlds.kota === kind && !s.near?.includes('kota'))?.id ?? list.find(s => s.worlds.kabut === kind && !s.near?.includes('kabut'))?.id ?? list.find(s => s.worlds.imut === kind)?.id ?? 'street';
export const spotOfPlace = place => list.find(s => s.worlds.flat === place && !s.near?.includes('flat'))?.id ?? list.find(s => s.worlds.flat === place)?.id ?? null;
