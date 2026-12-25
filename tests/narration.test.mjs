import test from 'node:test';
import assert from 'node:assert/strict';
import {compose,concepts,durations,layouts,maxSeconds,split,storyboard,understand} from '../workbench/narration.mjs';
import {sampleGraph} from '../src/graph/sample.js';

test('sentences become short scenes and long ones are divided at clauses', () => {
  assert.deepEqual(split('Saturnus punya cincin. Cincinnya sangat tipis!\nKamu tahu?'),
    ['Saturnus punya cincin.','Cincinnya sangat tipis!','Kamu tahu?']);
  const long=split('Satu dua tiga empat lima enam tujuh delapan sembilan sepuluh, lalu sebelas dua belas tiga belas empat belas lima belas enam belas tujuh belas delapan belas.');
  assert.ok(long.length>=2);
  assert.ok(long.every(p=>p.split(' ').length<=16));
  assert.equal(long[0].endsWith(','),true);
  assert.deepEqual(split('Halo {dunia} <b>'),['Halo dunia b']);
});

test('empty, oversized and overlong narration is rejected', () => {
  for (const bad of ['','   ','{}',null,42]) assert.throws(()=>split(bad),/narasinya/);
  assert.throws(()=>split('a '.repeat(900)),/maksimal/);
  assert.throws(()=>durations(Array(40).fill('satu dua tiga')),/terlalu panjang/);
  const fitted=durations(Array(14).fill('kata '.repeat(16).trim()));
  assert.ok(fitted.reduce((a,b)=>a+b,0)<=maxSeconds);
  assert.ok(fitted.every(s=>s>=2&&s<=9));
});

test('topics are recognised in Indonesian and English', () => {
  const cases={'Saturnus punya cincin.':'saturn','Ada lubang hitam di sana.':'blackhole','Tata surya kita luas.':'system',
    'Bumi itu bulat.':'earth','The moon is bright.':'moon','DNA menyimpan resep tubuh.':'helix','Hujan turun deras.':'rain',
    'Penjualan naik tajam.':'growth','Internet menghubungkan komputer.':'network','Jantungnya berdetak.':'heart',
    'Angkanya 300.':'growth','Ada 7 di sini.':'number','Benarkah begitu?':'question','Zzz qqq.':'nova'};
  for (const [sentence,concept] of Object.entries(cases)) assert.equal(understand(sentence).concept,concept,sentence);
  assert.equal(understand('Matahari sangat panas.').keyword,'matahari');
});

test('every concept composes a valid scene that samples on every ratio', () => {
  const example={saturn:'Saturnus.',blackhole:'Gravitasi kuat.',system:'Tata surya kita.',capsule:'Satelit di orbit.',microscope:'Mikroskop tua.',cell:'Sel kecil.',drop:'Tetes air.',brand:'Taranoxa.',galaxy:'Galaksi luas.',earth:'Bumi biru.',
    moon:'Bulan purnama.',sun:'Matahari terbit.',helix:'DNA kita.',ocean:'Laut dalam.',rain:'Hujan deras.',mountain:'Gunung tinggi.',
    character:'Kamu hebat.',forest:'Hutan lebat.',city:'Kota ramai.',growth:'Harga naik.',clock:'Waktu berjalan.',network:'Jaringan internet.',
    flower:'Bunga mekar.',letter:'Surat tua.',cake:'Kue manis.',gift:'Hadiah indah.',key:'Kunci emasnya.',lamp:'Lampu menyala.',fire:'Asap tebal.',photo:'Foto lama.',phone:'Telepon berdering.',boat:'Kapal berlayar.',umbrella:'Payung merah.',treasure:'Harta karun.',
    idea:'Ide cemerlang.',heart:'Cinta sejati.',rocket:'Roket meluncur.',number:'Ada 12 saja.',question:'Sungguh?',nova:'Zzz qqq.'};
  assert.deepEqual(Object.keys(example).sort(),[...concepts].sort());
  for (const ratio of Object.keys(layouts)) for (const [concept,sentence] of Object.entries(example)) {
    const {scene,concept:found}=compose(sentence,{ratio,seconds:2,index:1});
    assert.equal(found,concept,sentence);
    for (const frame of [0,1,7,30,59]) sampleGraph(scene,frame);
  }
});

test('a storyboard is deterministic and keeps the words of the narration', () => {
  const text='Saturnus punya cincin yang indah. Cincinnya terbuat dari es. Jadi, sampai jumpa!';
  const first=storyboard(text),again=storyboard(text);
  assert.deepEqual(first,again);
  assert.ok(first.scenes.length>3);
  assert.equal(first.scenes.map(s=>s.caption).join(' '),text);
  assert.equal(first.title,'Saturnus punya cincin yang indah');
  for (const {scene,caption,seconds} of first.scenes) {
    assert.equal(scene.params.seconds,seconds);
    const words=scene.graph.layers.flatMap(l=>l.nodes).find(n=>n.type==='text'&&n.reveal);
    assert.equal(words.text,caption);
    assert.ok(words.fit<=layouts['9:16'].width);
  }
  assert.throws(()=>storyboard(text,{ratio:'4:3'}),/rasio/);
  assert.throws(()=>storyboard(text,{look:'neon'}),/nuansa/);
});
