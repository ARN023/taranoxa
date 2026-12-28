// One reading of a story for every style. Six scripts are read once, then filmed in each style: the
// same people speak, in the same places and hours, and no picture is shown twice in a row.
import test from 'node:test';
import assert from 'node:assert/strict';
import {isPlace, times, weathers} from '../workbench/cast.mjs';
import {compose, split, storyboard} from '../workbench/narration.mjs';
import {doubts, feelingIn, namesIn, readStory, script, spotIn, timeIn, weatherIn} from '../workbench/story.mjs';
import {isNear, isSpot, spotOfKind, spotOfPlace, spots, standIn, worldOf} from '../workbench/spots.mjs';
import {styleOf, styles} from '../workbench/styles.mjs';
import {recast, translate} from '../workbench/timeline.mjs';
import {closetOf, coloursOf, dressCast, familiar, fitted, kindsOf, lookFor, spotNames} from '../workbench/wardrobe.mjs';
import {checkLook, items, resolve} from '../src/realm/look.js';
import {airOf, checkSetting, kinds} from '../src/realm/setting.js';
import {checkRealm} from '../src/realm/spec.js';

// lines: [who speaks, place, hour] for every line, as a reader would say it.
const change = `Sore itu, Haru berlari ke minimarket.
Haru: Satu onigiri, Kek!
Kakek: Kakek nggak punya receh. Kembaliannya lima menit, ya.
Haru: Hah?! Lima menit?!
Tiba-tiba, Haru berdiri lagi di jalan sakura. Onigirinya masih ada. Uangnya juga utuh.
Haru: Hahaha! Onigiri gratis selamanya!
Malamnya, Haru kaget melihat tangannya. Keriput.
Kakek: Dulu aku juga cuma mau beli satu onigiri. Namaku... Haru.
Pagi berikutnya, Mika berlari ke minimarket.
Mika: Satu onigiri, Kek!
Kakek: Kembaliannya lima menit, ya.`;
const scripts = {
  change: {text: change, people: ['Haru', 'Kakek', 'Mika'], first: ['store', 'sore'], last: ['store', 'pagi'], has: ['store', 'sakura']},
  letter: {text: 'Malam itu hujan turun di stasiun. Dewi menunggu kereta terakhir.\nPak Joko: Belum pulang, Nak?\nDewi: Saya menunggu surat dari Raka, Pak.\nPak Joko: Suratnya sudah di sini sejak pagi.\nDewi menangis. Pak Joko tersenyum.\nKeesokan harinya, Dewi membaca surat itu di rumah.', people: ['Dewi', 'Pak Joko'], first: ['station', 'malam'], last: ['house', 'pagi'], has: ['station', 'house'], sky: 'rain'},
  gate: {text: 'Pagi itu, Raka tiba di gerbang kota.\nPenjaga: Berhenti! Siapa namamu?\nRaka: Raka, dari hutan bambu.\nPenjaga: Masuklah. Pasar ada di dalam.\nRaka berjalan ke pasar.\nBu Sri: Rempah, Nak? Murah!\nRaka: Saya mencari kuil tua, Bu.\nBu Sri: Di sana, di balik bukit.\nSorenya, Raka tiba di kuil sendirian.', people: ['Raka', 'Penjaga', 'Bu Sri'], first: ['gate', 'pagi'], last: ['shrine', 'sore'], has: ['gate', 'market', 'shrine']},
  school: {text: 'Siang itu, Mika duduk di kelas. Bu Guru membagikan ulangan.\nBu Guru: Kenapa kertasmu kosong, Mika?\nMika: Pulpenku menulis masa depan, Bu.\nBu Guru: Masa depan siapa?\nMika: Masa depan Ibu.\nSetelah hujan reda, mereka berdua berdiri di atap sekolah.', people: ['Mika', 'Bu Guru'], first: ['school', 'siang'], last: ['rooftop', 'siang'], has: ['school', 'rooftop']},
  told: {text: 'Budi bangun di kamar yang gelap. Ia mendengar suara dari dapur. Budi berjalan pelan ke dapur. Di sana, Budi melihat dirinya sendiri sedang makan. Budi lari ke jalan. Malam itu Budi tidak pernah pulang.', people: ['Budi'], first: ['room', 'siang'], last: ['street', 'malam'], has: ['room', 'kitchen', 'street']},
  english: {text: 'At night, Luna walks into the library.\nLuna: Is anyone here?\nAdam: You are standing on my grave.\nLuna screams.\nThe next morning, Luna wakes up in the park.', people: ['Luna', 'Adam'], first: ['library', 'malam'], last: ['park', 'pagi'], has: ['library', 'park']},
};
const story = Object.fromEntries(Object.entries(scripts).map(([id, s]) => [id, {...s, read: readStory(s.text, {split})}]));
const layerOf = scene => scene.graph.layers.find(l => l.space === 'realm');

test('a script is read the same way whatever style it is for', () => {
  for (const [id, {people, first, last, has, sky, read}] of Object.entries(story)) {
    assert.deepEqual(read.people.map(p => p.name).sort(), [...people].sort(), id); const at = b => [b.spot, b.time];
    assert.deepEqual(at(read.beats[0]), first, id + ' opens'); assert.deepEqual(at(read.beats.at(-1)), last, id + ' ends'); for (const spot of has) assert(read.beats.some(b => b.spot === spot), id + ' goes to ' + spot); if (sky) assert.equal(read.beats[0].weather, sky);
    // Whoever speaks is in the picture and leads it, and nobody answers themselves.
    for (const [i, b] of read.beats.entries()) { const said = read.lines[i].speaker; assert.equal(!!b.speaker, !!said, id); if (said) { assert.equal(b.actors[0].name, b.speaker); assert.notEqual(b.listener, b.speaker); } assert(b.actors.length <= 3); }
  }
  assert.equal(story.school.read.beats.at(-1).weather, 'wet', 'after the rain the ground is wet'); assert.equal(story.school.read.beats.at(-1).actors.length, 2, 'they both stand on the roof');
});

test('every style films every script: the people, the speakers, the places and the hours', () => {
  for (const {id: style} of styles) {
    const world = worldOf(styleOf(style)), realm = !!styleOf(style).realm;
    for (const [id, {text, people, read}] of Object.entries(story)) {
      // The cosmic pictures tell a narration without a cast in their own way: nobody is on stage.
      if (style === 'kosmik' && !read.played) continue;
      // One script is drawn in full in every style. The others are planned, which is what differs.
      const board = storyboard(text, {style, ratio: '9:16', look: 'ochre', bare: id !== 'change'}), where = style + ' ' + id, seen = new Set(board.scenes.flatMap(s => (s.made?.actors ?? s.actors).map(a => a.name)));
      for (const name of people) assert(seen.has(name), where + ' forgets ' + name); assert(board.scenes.length <= 32, where); const long = board.scenes.reduce((n, s) => n + s.frames, 0) / 30; assert(long > 8 && long <= 60, where + ' takes ' + long);
      for (const name of read.people.map(p => p.name)) assert(board.people.some(p => p.name === name), where); if (id !== 'change') continue;
      const pictures = []; let at = -1; for (const {scene, made, caption} of board.scenes) {
        assert.equal(made.style, style); assert(isSpot(made.spot)); const beat = read.beats.find((b, i) => i >= at && (b.text === (made.about ?? caption) || !caption)); if (caption) at = read.beats.indexOf(beat);
        if (caption) { assert.equal(made.spot, beat.spot, where + ' ' + caption); assert.equal(made.time, beat.time, where + ' ' + caption); assert.equal(made.speaker ?? null, beat.speaker, where + ' ' + caption); }
        if (made.speaker && caption && made.actors.length) assert(made.actors.some(a => a.name === made.speaker), where + ' ' + caption);
        if (realm) { const layer = layerOf(scene); assert.equal(layer.place.kind, standIn(made.spot, world)); assert.equal(layer.place.hour, {pagi: 'morning', siang: 'day', sore: 'dusk', malam: 'night'}[made.time]); if (layer.words) for (const w of layer.words) assert.equal(made.actors[w[0]].name, made.speaker, 'the lips of the one who speaks'); }
        else assert(isPlace(made.place), where); pictures.push([made.spot, made.time, made.shot, made.actors.map(a => a.name).join('+'), made.actors[0]?.action].join(' '));
      }
      pictures.forEach((p, i) => { if (i) assert.notEqual(p, pictures[i - 1], where + ' repeats ' + p); assert(pictures.slice(i, i + 6).filter(q => q === p).length <= 2, where + ' uses too often ' + p); });
      assert(new Set(pictures).size >= pictures.length * .85, where + ' has only ' + new Set(pictures).size + ' of ' + pictures.length);
    }
  }
});

test('the misty country plays the whole story with three people and two places', () => {
  const {scenes} = storyboard(change, {style: 'kabut', look: 'ochre'}), layers = scenes.map(s => layerOf(s.scene)); assert.deepEqual([...new Set(layers.map(l => l.place.kind))], ['stall', 'hamlet']);
  assert.equal(new Set(layers.flatMap(l => l.cast.map(a => JSON.stringify(a.person)))).size, 3); assert(layers.some(l => l.cast.length === 2)); assert(new Set(scenes.map(s => [s.made.shot, s.made.angle, s.made.scenery.kind, s.made.time, s.made.actors.map(a => a.name)].join())).size >= scenes.length * .85);
});

test('every place of a story has a stand-in that exists in each world, and says when it is only near', () => {
  for (const {id} of spots) {
    assert(isPlace(standIn(id, 'flat')), id); for (const world of ['kota', 'imut', 'kabut']) { const kind = standIn(id, world); assert(Object.hasOwn(kinds, kind), id + ' in ' + world); assert(spotNames[kind]); assert.doesNotThrow(() => checkSetting({kind, hour: 'dusk', weather: 'wet', seed: 7})); assert.equal(typeof isNear(id, world), 'boolean'); }
  }
  assert.equal(standIn('store', 'imut'), 'konbini'); assert.equal(standIn('store', 'kabut'), 'stall'); assert.equal(standIn('store', 'flat'), 'store'); assert.equal(spotOfKind('konbini'), 'store'); assert.equal(spotOfPlace('kitchen'), 'kitchen'); assert(isNear('space', 'kota')); assert(!isNear('store', 'kota'));
});

test('places, hours, weather and feelings come from the words around them', () => {
  assert.equal(spotIn('Mika berjalan ke rumah sakit.').spot, 'hospital'); assert.equal(spotIn('Haru berdiri di jalan sakura.').spot, 'sakura'); assert.equal(spotIn('Kunci rumah itu hilang.'), null); assert.equal(spotIn('Ia keluar dari rumah.').spot, 'street'); assert.equal(spotIn('Mereka duduk di depan rumah.').spot, 'yard');
  assert.equal(timeIn('Keesokan harinya Budi pulang.'), 'pagi'); assert.equal(timeIn('Malam itu sepi.'), 'malam'); assert.equal(weatherIn('Setelah hujan reda, jalan berkilau.'), 'wet'); assert.equal(weatherIn('Kabut turun ke lembah.'), 'mist'); assert.equal(weatherIn('Negeri Kabut itu jauh.'), null); for (const id of ['wet', 'mist']) assert(weathers.some(w => w.id === id)); assert(times.length === 4);
  assert.equal(feelingIn('Hah?! Hilang?!'), 'shocked'); assert.equal(feelingIn('Satu onigiri, Kek!'), 'happy'); assert.equal(feelingIn('Berhenti di situ!'), 'stern'); assert.deepEqual(namesIn('Lalu Nenek Siti melihat Bara.', {}).map(n => n.name), ['Nenek Siti', 'Bara']);
  assert.deepEqual(script('Fakta: air itu basah.\nHaru: Tunggu!', split).map(l => l.speaker), [null, 'Haru']);
});

test('words the studio does not know are named, and known ones are not', () => {
  assert.deepEqual(doubts('Mika pergi ke planetarium.', [{name: 'Mika'}]), [{kind: 'place', word: 'planetarium'}]); assert.deepEqual(doubts('Lalu ia bertemu Bara di taman.', [{name: 'Mika'}]), [{kind: 'name', word: 'Bara'}]);
  for (const fine of ['Mika pergi ke minimarket.', 'Haru berdiri di jalan sakura.', 'Mereka tiba di Bandung.', 'Gunung Merapi terlihat dari desa.', 'Kakek duduk di sana.', 'Ia lahir di bulan Januari.']) assert.deepEqual(doubts(fine, [{name: 'Mika'}, {name: 'Haru'}, {name: 'Kakek'}]), [], fine);
});

test('a style can change and change back without losing the story', () => {
  const board = storyboard(change, {style: 'kartun', look: 'ochre'}), dressed = dressCast(board.scenes.flatMap(s => s.made.actors), 'imut');
  for (const s of board.scenes.slice(0, 9)) {
    const item = {scene: s.scene, revision: 'a'.repeat(64)}, sakura = recast(item, s.made, {style: 'imut', actors: s.made.actors.map(a => ({...a, look: dressed.get(a.name)}))}), misty = recast({scene: sakura.scene, revision: 'b'.repeat(64)}, sakura.made, {style: 'kabut'}), back = recast({scene: misty.scene, revision: 'c'.repeat(64)}, misty.made, {style: 'kartun'});
    assert.equal(layerOf(sakura.scene).place.kind, standIn(s.made.spot, 'imut')); assert.equal(layerOf(misty.scene).place.kind, standIn(s.made.spot, 'kabut')); for (const k of ['place', 'spot', 'time', 'weather', 'shot', 'angle', 'speaker']) assert.deepEqual(back.made[k], s.made[k], k); assert.deepEqual(back.made.actors.map(a => a.name), s.made.actors.map(a => a.name));
  }
  // A place chosen by hand becomes the place of the story and is carried along.
  const made = {...board.scenes[0].made}; assert.equal(translate(made, {place: 'beach'}).spot, 'beach'); assert.equal(translate({...made, spot: 'beach', place: 'beach'}, {style: 'kini'}).scenery.kind, 'shore'); assert.equal(translate({style: 'kabut', place: 'village', actors: []}, {shot: 'close'}).classic, true); assert.equal(translate({style: 'kabut', place: 'village', actors: []}, {style: 'imut'}).scenery.kind, 'village');
});

test('people change clothes with the world, and nothing else about them changes', () => {
  for (const [base, name] of [['boy', 'Haru'], ['girl', 'Mika'], ['grandpa', 'Kakek'], ['police', 'Pak Polisi'], ['hijab', 'Aisyah']]) {
    const own = lookFor({base, name}, 'kota'), misty = fitted(own, 'kabut', base), {wear: a, ...one} = own, {wear: b, ...two} = misty; assert.deepEqual(one, two, name); assert(b.some(w => ['tunic', 'kebaya'].includes(w.item)), name); assert(!b.some(w => ['hoodie', 'jeans', 'sneakers', 'cap'].includes(w.item))); assert.equal(a.some(w => w.item === 'hijab'), b.some(w => w.item === 'hijab')); assert.deepEqual(fitted(own, 'kota', base), own); assert.deepEqual(misty, fitted(own, 'kabut', base));
  }
  for (const {id, sex} of closetOf('kabut')) for (const s of sex) assert.doesNotThrow(() => checkLook(lookFor({base: s === 'f' ? 'girl' : 'boy', name: id}, 'kabut'))); for (const {look} of familiar) { assert.doesNotThrow(() => checkLook(look)); assert.match(coloursOf(look).top, /^#[0-9a-f]{6}$/); } assert(kindsOf('kabut').includes('temple')); assert(!kindsOf('kota').includes('temple'));
});

test('somebody is the same person in every world', () => {
  const cast = [['boy', 'Haru'], ['grandpa', 'Kakek'], ['girl', 'Mika'], ['boy', 'Raka'], ['girl', 'Sari'], ['farmer', 'Pak Jaya'], ['woman', 'Bu Rina']].map(([base, name]) => ({base, name})), homes = dressCast(cast, 'imut');
  for (const theme of ['kota', 'neon', 'kabut']) for (const [name, look] of dressCast(cast, theme)) {
    const home = homes.get(name), same = l => [l.sex, l.age > .42, l.frame ?? 'usual', l.tall ?? 0, l.hair?.cut, l.hair?.seed]; assert.deepEqual(same(look), same(home), theme + ' ' + name); assert.notEqual(look.figure, 'cute');
    // Their faces lean the same way, and the shades are ones that people there really have.
    for (const k of ['jaw', 'eyes', 'brow']) assert(Math.sign(look.face[k]) === Math.sign(home.face[k]) || Math.abs(home.face[k]) < .02, theme + ' ' + name + ' ' + k); if (theme !== 'neon' && look.hair) { const [r, g, b] = [1, 3, 5].map(i => parseInt(look.hair.color.slice(i, i + 2), 16)); assert(r >= b - 6 && r - g < 40, name + ' ' + look.hair.color); }
  }
});

test('faces stay clear of shoulders and titles, and eggs are carried', () => {
  const stage = more => compose(more.text ?? 'Ini uangnya.', {style: 'kabut', seconds: 3, seed: 7, shot: 'ots', scenery: {kind: 'bazaar', seed: 5}, place: 'plain', actors: [{base: 'merchant', name: 'Bu Sri', action: 'talk', mood: 'calm'}, {base: 'traveler', name: 'Raka', action: 'idle', mood: 'calm'}], ...more}).scene.graph.layers.find(l => l.space === 'realm');
  const ots = stage({speaker: 'Bu Sri'}), [cut] = ots.camera; assert.deepEqual([cut.of, cut.over], [0, 1]); for (const bad of [0, 2, -1, .5]) assert.throws(() => checkRealm({...ots, camera: [{...cut, over: bad}]}, 3), /camera/); assert.throws(() => checkRealm({...ots, camera: [{...cut, of: undefined}]}, 3), /camera/);
  // Under a title everybody is framed lower, so the look goes up.
  const one = [{base: 'traveler', name: 'Raka', action: 'idle', mood: 'calm'}]; for (const shot of ['full', 'medium', 'wide']) assert(stage({shot, actors: one, label: 'MISI BARU | Beli Telur'}).camera[0].look[1] > stage({shot, actors: one}).camera[0].look[1] + .05, shot);
  const eggs = stage({shot: 'medium', actors: one, text: 'Akhirnya, telur itu ada di tangannya.'}).cast[0]; assert.equal(eggs.hold, 'eggs'); assert.equal(eggs.glow, true); assert(!eggs.prop); assert.equal(stage({shot: 'medium', actors: one, text: 'Raka mencari telur.'}).cast[0].hold, undefined);
  // Six ways to look at somebody who is alone are six different ones, also when they carry a staff.
  for (const time of ['siang', 'malam']) { const views = Array.from({length: 6}, (_, angle) => { const {eye} = stage({shot: 'full', actors: one, angle, time}).camera[0]; return [Math.atan2(eye[0], eye[2]), eye[1]]; }); for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) assert(Math.abs(views[i][0] - views[j][0]) > .09 || Math.abs(views[i][1] - views[j][1]) > .09, time + ' ' + i + ' ' + j); }
});

test('two people walk together, and share one umbrella', () => {
  const pair = (action, more = {}) => compose('Mereka pergi bersama.', {style: 'imut', seconds: 4, seed: 7, shot: 'full', scenery: {kind: 'street', seed: 5}, place: 'plain', actors: [{base: 'boy', name: 'Budi', action, mood: 'calm'}, {base: 'girl', name: 'Ani', action, mood: 'calm'}], ...more}).scene.graph.layers.find(l => l.space === 'realm');
  for (const action of ['walk', 'run']) for (const shot of ['wide', 'medium', 'low']) { const [a, b] = pair(action, {shot}).cast, apart = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]); assert(a.walk && b.walk, action); assert.equal(a.walk.from, b.walk.from); assert.equal(a.at[2], b.at[2]); assert(apart > .4 && apart < .7, String(apart)); }
  // In the rain one of them holds it, in every shot and whoever speaks.
  const held = []; for (const shot of ['two', 'ots', 'close', 'medium', 'full']) for (const turn of [0, 1]) { const actors = [{base: 'boy', name: 'Budi', action: 'talk', mood: 'calm'}, {base: 'girl', name: 'Ani', action: 'idle', mood: 'calm'}]; if (turn) actors.reverse(); const cast = pair('idle', {shot, weather: 'rain', actors, speaker: actors[0].name}).cast, list = cast.map((c, i) => c.thing?.item === 'umbrella' ? actors[i].name + c.thing.color + JSON.stringify(c.right) : null).filter(Boolean); assert.equal(list.length, 1, shot); held.push(list[0]); } assert.equal(new Set(held).size, 1, [...new Set(held)].join(' ')); assert(held[0].startsWith('Ani') && held[0].includes('shelter'));
  // The six places to watch a conversation from are apart.
  const eyes = Array.from({length: 6}, (_, angle) => pair('idle', {shot: 'two', angle}).camera[0].eye); for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) assert(Math.hypot(...eyes[i].map((v, k) => v - eyes[j][k])) > .25, i + ' ' + j);
});

test('no two people of one story look alike', () => {
  const names = ['Haru', 'Raka', 'Budi', 'Dimas', 'Bima', 'Arga']; for (const theme of ['kota', 'imut', 'kabut']) { const looks = [...dressCast(names.map(name => ({base: 'boy', name})), theme).values()], face = l => JSON.stringify([l.hair?.cut, l.hair?.color, l.face, l.skin]); assert.equal(new Set(looks.map(face)).size, names.length, theme); assert.equal(new Set(looks.map(l => JSON.stringify(l.wear))).size, names.length, theme); }
  const flat = readStory('Andi: Halo!\nBayu: Halo juga.\nCitra: Kalian ribut.\nDewa: Maaf.', {split}).people; assert.equal(new Set(flat.map(p => p.colors?.top ?? p.base)).size, 4);
});

test('builds, heights and ages reach the body, and a plain look stays as it was', () => {
  const body = more => resolve({sex: 'm', figure: 'cute', wear: [{item: 'tee'}, {item: 'jeans'}, {item: 'sneakers'}], ...more}), usual = body({}); assert.deepEqual(body({frame: 'usual', tall: 0}).build, usual.build); assert(body({frame: 'firm'}).build.shoulder > usual.build.shoulder); assert(body({frame: 'full'}).build.chest[2] > usual.build.chest[2]); assert(body({frame: 'slim'}).build.arms[0] < usual.build.arms[0]); assert(body({tall: 1}).build.thigh > usual.build.thigh); assert(body({tall: -1}).build.thigh < usual.build.thigh);
  assert(body({age: .86}).drawn.old > .8); assert.equal(body({age: .1}).drawn.old, 0); assert(body({age: .86}).manner.stoop > .1); assert(body({face: {jaw: 1}}).drawn.jaw > body({face: {jaw: -1}}).drawn.jaw); for (const bad of [{frame: 'giant'}, {tall: 3}]) assert.throws(() => checkLook({sex: 'm', wear: [{item: 'tee'}, {item: 'jeans'}, {item: 'sneakers'}], ...bad}));
  for (const n of ['robe', 'cuirass', 'cloak', 'hood']) assert(items[n]); assert.equal(airOf({kind: 'street', weather: 'wet'}).wet, 1); assert(airOf({kind: 'woods', mood: 'haze'}).thick > airOf({kind: 'woods'}).thick);
});

test('whoever looks at their own hands is filmed with them, and old hands stay old', () => {
  const read = text => readStory(text, {split}).beats, own = (b, name) => b.actors.find(a => a.name === name) ?? {};
  const beats = read('Haru berlari ke warung.\nMalamnya, Haru kaget melihat tangannya. Keriput.\nHaru: Kek, aku sudah berapa lama di sini?\nKakek: Lima menit.'); assert.deepEqual(beats.map(b => b.actors[0]?.regard ?? null), [null, 'hand', 'closer', null, null]); assert.deepEqual(beats.map(b => !!own(b, 'Haru').aged), [false, true, true, true, true]); assert(!beats.some(b => own(b, 'Kakek').aged));
  for (const text of ['Sari menatap kedua tangannya.', 'Sari memandangi telapak tangannya sendiri.', 'Sari stares at her hands.', 'Sari looked down at her own fingers.']) assert.equal(read(text)[0].actors[0].regard, 'hand', text);
  for (const text of ['Sari melihat tangan Budi.', 'Sari melihat toko itu.', 'Telur itu ada di tangannya.', 'Kakek yang keriput tersenyum.']) assert(!read(text)[0].actors.some(a => a.regard || a.aged), text);
  for (const style of ['kabut', 'imut', 'kini']) { const {scenes} = storyboard('Haru berlari ke warung.\nMalamnya, Haru kaget melihat tangannya. Keriput.', {style, ratio: '9:16'}), stage = s => s.scene.graph.layers.find(l => l.space === 'realm'), seen = scenes.filter(s => /tangannya|Keriput/.test(s.caption)).map(stage); assert(seen.length >= 2); for (const l of seen) { checkRealm(l); assert(l.cast[0].right.some(g => ['behold', 'turned'].includes(g[1])), style); assert(l.cast[0].aged > 0 && l.cast[0].look.at(-1)[2] > .2); } assert.notDeepEqual(seen[0].camera, seen[1].camera); }
  assert.throws(() => checkRealm({...compose('Halo.', {style: 'kabut', seconds: 2, scenery: {kind: 'street', seed: 1}, place: 'plain', actors: [{base: 'boy', name: 'Haru', action: 'idle', mood: 'calm'}]}).scene.graph.layers.find(l => l.space === 'realm'), cast: [{who: 'hero', at: [0, 0, 0], aged: 2}]}), /aged/);
});

test('hands do what fits the picture and what they carry', () => {
  const stage = (text, more = {}) => compose(text, {style: 'kabut', seconds: 3, seed: 7, shot: 'medium', scenery: {kind: 'stall', seed: 5}, place: 'plain', actors: [{base: 'boy', name: 'Haru', action: 'idle', mood: 'happy'}], ...more}).scene.graph.layers.find(l => l.space === 'realm').cast[0], used = a => [...(a.left ?? []), ...(a.right ?? [])].map(g => g[1]);
  // One hand cannot clap, pray or fold itself, and nobody clenches their fists because they ran.
  for (let seed = 1; seed < 12; seed++) { const a = stage('Satu onigiri, Kek!', {seed, speaker: 'Haru', actors: [{base: 'boy', name: 'Haru', action: 'talk', mood: 'happy'}]}); assert.equal(a.thing?.item ?? a.thing, 'onigiri'); assert(!used(a).some(g => ['clap', 'pray', 'cross', 'hug'].includes(g)), used(a).join()); const ran = stage('Haru berlari ke warung.', {seed, shot: 'wide', actors: [{base: 'boy', name: 'Haru', action: 'run', mood: 'determined'}]}); assert(ran.walk && !used(ran).includes('clench')); }
  // Close to a face a hand is at the face, or not in the picture.
  for (const mood of ['worried', 'shocked', 'scared', 'happy', 'angry']) for (let seed = 1; seed < 8; seed++) for (const g of used(stage('Haru diam.', {seed, shot: 'close', actors: [{base: 'boy', name: 'Haru', action: 'idle', mood}]}))) assert(['hang', 'cover', 'cheek', 'wipe', 'palm', 'chin', 'peace'].includes(g), mood + ' ' + g);
});
