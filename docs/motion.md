# Advanced Generative Graphics

Gunakan [runtime lokal](graph.md) dengan Node, Chromium WebGL 2, FFmpeg dan FFprobe. Perintah berikut memakai direktori proyek dan nama keluaran baru.

```sh
node tools/visual.mjs actors capabilities
node tools/visual.mjs actors examples/graph/fox.request.json
node tools/scene.mjs library actors interactive courier fox.html
node tools/visual.mjs actors examples/graph/trail.request.json --asset examples/graph/ridge.png --asset examples/graph/pennant.glb
node tools/scene.mjs library actors export trail trail.tscene
node tools/scene.mjs library journey import trail.tscene
node tools/scene.mjs library journey render trail trip.mp4
```

Buka HTML lokal, geser waktu, atur langkah dan angin lalu simpan patch. Terapkan dengan `node tools/scene.mjs library actors adapt courier patch.json` memakai nama berkas unduhan. Gunakan referensi lengkap `id@hash` yang dikembalikan untuk memilih versi secara eksplisit.

## Dari parameter ke graph

```js
import {createRuntime} from './src/graph/runtime.js';
const run = createRuntime({project:'cast'});
const hero = await run({version:1, op:'generate', id:'hero',
  character:{species:'hare', seed:41, seconds:4, leg:0.48, cadence:1.2,
    stride:0.74, heading:0.8, wind:1.1, coat:'#23568e'}});
const {scene} = await run({version:1, op:'inspect', ref:hero.ref});
```

Generator menerima fox, hare atau bear. Seed mengubah detail dan proporsi. Warna fur, coat dan scarf menerima #RRGGBB. Durasi 1–10 detik. Generator menyimpan graph/1 lengkap sehingga pemutaran tidak memerlukan generator, layanan AI atau akses jaringan. Lihat [komposisi jembatan](../tests/author-trail.mjs) untuk memakai buildCharacter tanpa panggung bawaan. Saat menggabungkan beberapa karakter, pisahkan nama kontrol, kanal, material dan ID yang sama.

- **Rig.** Node 3D rig berisi bones berurutan dari induk ke anak. Setiap bone mempunyai name dan offset XYZ lokal, dengan parent, rotation (radian), shift serta children opsional. Setiap elemen skins memakai chain berisi tulang bertetangga dan radii sepanjang chain. Geometri tabung ber-UV memakai bobot yang membaur di sambungan. Gunakan flat untuk lebar relatif, misalnya pada syal. Maksimum 48 tulang per rig, 8 rig, 192 tulang dan 192 segmen kulit per graph.
- **Gerak.** Kanal walk dengan name step menghasilkan stepDistance, stepHeight, stepSwing dan sudut stepHipL, stepKneeL, stepAnkleL serta pasangan kanan. IK mengasumsikan dua ruas sama panjang dan bidang datar. Gunakan stepDistance untuk memajukan karakter atau menggeser lingkungan berlawanan arah. Studio menampilkan siklus di tempat. Kanal spring, pendulum dan bounce memakai integrasi Euler semi-implisit 120 Hz dan tabel sampel yang dapat diakses acak. Batas delapan kanal. Ini simulasi gerak terbatas tanpa tumbukan antarbenda atau simulasi kain penuh.
- **Permukaan.** graph.materials mendefinisikan material bernama. Gunakan roughness, metalness, emissive, clearcoat, sheen dan bump. Peta warna sekaligus menjadi sumber relief. Texture weave, fleck, checker dan timber dibuat lokal pada 128 × 128. Texture png memakai asset berupa SHA-256, dengan data yang diberikan host. Satu lampu directional dengan shadow aktif memakai peta 1024 × 1024 dengan cakupan ±5 unit pada bidang kamera cahaya.
- **Model.** Selain model statis, subset GLB/glTF 2.0 menerima satu skin dengan maksimal 64 joint, inverseBindMatrices, JOINTS_0 dan WEIGHTS_0 float untuk bobot. Satu klip opsional menggerakkan rotasi atau translasi joint dengan LINEAR atau STEP. clipTime pada node model memilih waktu dalam detik secara berulang. Tekstur PNG dipasang lewat material graph. URI eksternal, gambar di glTF, ekstensi dan skrip tidak diterima. Pack mencatat kebutuhan rig-v1, pbr-v1, motion-v1 dan gltf2-rig sesuai isi.

## Verifikasi

`npm run test:motion` membuat empat scene, mengekspor dan mengimpor pack lintas proyek, menguji seek, reset dan unduhan patch di Chromium offline, membandingkan PNG dan menguji cache saat crossfade. `npm run demo:motion` juga merender cast.mp4, trail.mp4 dan adapted.mp4 di direktori output/advanced-* baru. Hasil lokal disimpan di results.json. Kesamaan hash diuji pada lingkungan yang sama. Perangkat, browser dan sistem font dapat memengaruhi piksel.

[Fixture lokal](../tests/motion-fixtures.mjs) membuat panji bertulang dan lencana PNG. Setelah mengubah fixture jalankan `node tests/motion-fixtures.mjs --write` lalu `node tests/author-trail.mjs` untuk memperbarui digest pada request.
