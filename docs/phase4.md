# Phase 4 · Proyek multiadegan lokal

Jalankan dari akar workspace atau salinan [Canvas mandiri](standalone.md). Perlu Node 22.24 atau 24.18, Chromium, FFmpeg dengan libx264, FFprobe serta volume lokal yang mendukung hard link. Lingkungan uji ini privat. Tidak ada akun, panggilan model, unduhan aset atau kunci API. Pilih nama keluaran baru setiap kali.

## Contoh siap pakai

```sh
node tools/scene.mjs library lesson add speed examples/gears.scene.json
node tools/scene.mjs library lesson add triangle examples/triangle.scene.json
npm run project -- lesson validate examples/lesson.project.json
npm run project -- lesson preview examples/lesson.project.json 102 blend.png
npm run project -- lesson render examples/lesson.project.json lesson.mp4
npm run project -- lesson render examples/lesson.project.json reference.mp4 --full
```

Contoh menghasilkan video 1280 × 720 pada 30 fps sepanjang 216 frame (7,2 detik). Periksa `lesson.mp4.json` untuk hasil FFprobe, peringatan kontras, identitas renderer, SHA-256 video, revisi, aset dan jumlah frame yang dipakai ulang. Preview menghasilkan laporan rentang satu frame tanpa pemeriksaan video. Hasil MP4 tanpa audio.

Untuk memilih urutan sendiri, jalankan `npm run project -- lesson init edit.json triangle speed`. ID pendek hanya bisa dipakai saat revisi tunggal. Perintah init mengunci referensi lengkap dan memakai durasi penuh dengan cut. Sesuaikan JSON lalu jalankan validate dan render. Gunakan `node tools/scene.mjs library lesson adapt speed examples/reduction.patch.json` untuk membuat revisi. Salin nilai ref keluaran ke shot yang ingin diganti. Timeline dan sumber lama tetap tersedia.

## Kontrak dan SDK

- Dokumen JSON UTF-8 sampai 16 KiB. Objek berisi version 1 dan shots berurutan. Lihat [contoh lengkap](../examples/lesson.project.json). Setiap shot menyimpan ref berbentuk id@sha256, in inklusif, out eksklusif, dan overlap dalam bilangan bulat frame. Rentang sumber harus valid. Properti tambahan ditolak.
- Overlap nol menghasilkan cut. Nilai 1–30 membuat crossfade dengan bobot gambar masuk (i+1)/(overlap+1) pada indeks lokal i. Shot pertama mulai tanpa overlap. Setiap shot harus punya sedikitnya satu frame sendiri sehingga tidak ada campuran tiga adegan. Batas 32 shot, 1.800 frame dan anggaran aset unik 64 MiB termasuk estimasi RGBA.
- Status rejected di pustaka tujuan memblokir shot saat kompilasi sebelum mengambil cache. Pending boleh dirender untuk ditinjau. Review berlaku lokal per revisi, tidak menandai seluruh turunannya atau proyek lain. Gunakan [perintah pustaka](scenepack.md) untuk mengelola ulasan.
- `src/scene/project.js` menyediakan createProject, readProject, compileProject, sourcesAt dan frameKey. Kompilasi membaca library serta aset dan menghasilkan snapshot dalam memori. Spesifikasi tetap berkas JSON terpisah. Untuk memindahkan timeline, bawa JSON dan ekspor lalu impor setiap ref unik dengan ID yang sama. CLI init membuat berkas baru dan tidak menyunting proyek lama.

```js
import {readProject} from './src/scene/project.js';
import {renderProject} from './tools/project-render.mjs';

const spec = await readProject('examples/lesson.project.json');
const controller = new AbortController();
const result = await renderProject('lesson', spec, 'run.mp4', {
  signal: controller.signal,
  onProgress: ({frame, hit}) => console.log(frame, hit),
});
console.log(result.sidecar);
```

Panggil controller.abort() untuk membatalkan pekerjaan aktif. CLI memakai Ctrl+C. Opsi SDK frame memilih preview PNG pada frame absolut. Opsi full menonaktifkan pembacaan dan penulisan cache.

## Mengedit satu shot dan memakai chat eksternal secara opsional

Gunakan contoh dua shot di atas. Indeks dimulai dari nol.

```sh
node tools/project.mjs lesson context examples/lesson.project.json 0
node tools/project.mjs lesson diff examples/lesson.project.json 0 examples/lesson.response.json
node tools/project.mjs lesson apply examples/lesson.project.json 0 examples/lesson.response.json edited.json
node tools/project.mjs lesson render edited.json edited.mp4
```

Periksa objek context. Bila diinginkan, salin hanya objek itu dan permintaan perubahan ke chat pilihan. Simpan respons UTF-8 sesuai bentuk [contoh](../examples/lesson.response.json), tanpa pagar Markdown, maksimum 8 KiB. Ganti path contoh pada diff dan apply. Tidak ada koneksi provider otomatis. Data konteks mencakup parameter, batas, jenis, trim dan digest. Konteks tidak memuat ID pustaka, jalur file, catatan, gambar atau isi shot lain. Parameter dan digest masih dapat memuat informasi sensitif.

diff memvalidasi bentuk respons, digest timeline, indeks, revisi asal, parameter dan durasi hasil terhadap trim. apply menyimpan revisi lalu menulis JSON baru yang hanya mengganti satu referensi. Bila penulisan JSON gagal, revisi tetap tersedia di pustaka dan perintah dapat diulang dengan nama file baru. Tidak ada evaluasi kode atau eksekusi perintah dari respons.

SDK `src/scene/shot-bridge.js` menyediakan `proposeShot(plan, index, provider)`. Provider adalah fungsi asinkron milik aplikasi yang menerima satu konteks dan mengembalikan objek respons. Proposal mengembalikan respons serta diff tanpa menulis. Kompilasi ulang proyek terbaru sebelum memanggil applyResponse. Tes menggunakan fungsi lokal dan fixture JSON. Sesi chat nyata serta layanan API eksternal belum diuji.

## Kartu PNG dan pertukaran antarproyek

Contoh memakai hasil preview lokal sebagai input. Gunakan PNG milik sendiri yang sesuai batas profil. Jalankan dalam PowerShell dari workspace yang sama dengan contoh di atas.

```powershell
node tools/scene.mjs library lesson preview triangle title.png
$env:TARANOXA_ASSET_STORE = Join-Path (Get-Location) 'local-blobs'
node tools/scene.mjs library lesson card title title.png
node tools/scene.mjs library lesson export title title.tscene
node tools/scene.mjs library second import title.tscene
node tools/scene.mjs library second preview title imported.png
node tools/scene.mjs library second context title
node tools/project.mjs second init card.json title
node tools/project.mjs second render card.json card.mp4
```

Kartu image-card memakai PNG yang mengisi kanvas dengan crop tengah dan latar gelap di belakang transparansi. Durasi 1–10 detik, zoom akhir 100–125 persen, tone original atau mono. Nilai awal 2 detik, 104 persen dan original. Ubah melalui patch yang terikat ke revisi. Hasil checkout hanya memuat digest aset. Render kartu melalui pustaka atau proyek Canvas. HTML interaktif dan Remotion hanya untuk jenis yang didukung sebelumnya.

**Profil png-card/1** mewarisi batas ZIP STORE [procedural/1](scenepack.md) dengan tambahan satu entri `assets/<sha256>.png` wajib. Maksimum arsip 2 MiB + 64 KiB. Manifest menyimpan hash, ukuran, dimensi, tipe, sumber local dan lisensi NOASSERTION. Hak distribusi tetap local-only. Verifikasi kedua header ZIP, ukuran aktual, CRC, hash dan bentuk kanonik dilakukan sebelum impor. Tidak ada ekstraksi berdasarkan path arsip.

PNG maksimum 2 MiB, 1920 × 1080, RGB/RGBA 8 bit tanpa interlace. Hanya IHDR, sRGB opsional, 1–1024 IDAT dan IEND. Teks, profil tambahan, APNG, palet, data berlebih dan metadata lain ditolak. Validasi stream zlib berjalan di proses Node terpisah dengan batas waktu 5 detik, batas hasil inflasi sesuai dimensi dan pemeriksaan filter tiap baris. Chromium mendekode gambar pada halaman offline. Proses terpisah ini tidak menyediakan sandbox OS. Gunakan sumber tepercaya dan periksa isi visual sebelum ekspor.

File disimpan secara lokal di .taranoxa-assets dengan nama SHA-256. Secara default proyek independen. Variabel opsional TARANOXA_ASSET_STORE mengaktifkan deduplikasi untuk penambahan dan impor baru dalam satu volume. Kembalikan variabel ke nilai awal setelah percobaan. Hard link membuat byte yang sama tersedia di dua direktori proyek tanpa berbagi SQLite atau metadata. Perlakukan blob sebagai immutable karena perubahan langsung berdampak pada semua tautannya. Tidak ada pencarian otomatis ke proyek lain saat membaca. Simpan cadangan database, file proyek dan aset bersama-sama. Aset lengkap diterbitkan sebelum transaksi revisi. Jika terhenti, jalankan ulang impor untuk memeriksa dan memakai kembali blob yatim. Tidak ada penghapusan otomatis.

## Cache, mutu dan pemulihan

Cache PNG SQLite dalam .render-cache/frames-v1.sqlite terpisah dari .taranoxa.sqlite. Setiap commit berisi satu frame komposit. Kunci memuat visual tiap sumber termasuk hash PNG, indeks lokal, bobot, hash bundle dan fungsi komposisi, platform, browser, konfigurasi Canvas dan sampel raster font. Pergeseran posisi global tidak membatalkan piksel yang sama. Perubahan satu shot membatalkan frame komposit yang memuatnya. Kedua sumber digambar bersama pada overlap yang berubah. Angka overlap per shot dihitung pada kedua sisi, sehingga gunakan angka cache tingkat proyek untuk total unik.

Checksum mendeteksi kerusakan isi entri. Database cache dibatasi 131.072 halaman (sekitar 512 MiB pada halaman 4 KiB). Jika penuh, penulisan baru bisa dilewati dan dicatat sebagai skipped. Gunakan --full bila database rusak atau lingkungan font berubah. Sampel font tidak mencakup semua glyph. Cache lokal diasumsikan tepercaya dan tidak diimpor dari pack. FFmpeg tetap mengenkode seluruh video. Frame yang lolos cache menghemat pekerjaan Canvas, bukan seluruh biaya ekspor.

Pembatalan normal membersihkan direktori kerja dan mempertahankan frame yang sudah di-commit. Ulangi perintah untuk melanjutkan dari cache. Proses mati mendadak dapat meninggalkan direktori .taranoxa-job-*. Video dan laporan dipublikasikan sebagai dua berkas lengkap secara terpisah setelah validasi. Bila terhenti di antaranya, gunakan nama baru. Tidak ada overwrite keluaran.

QC memeriksa satu stream H.264 yuv420p, ukuran, fps dan jumlah frame melalui FFprobe. FFmpeg mendekode ulang ke sampel abu-abu 32 × 18. Rentang luminans di bawah 8 menghasilkan peringatan lowContrast. Periksa transisi, keterbacaan dan kebenaran materi secara manual.

## Pengujian

Jalankan npm test dan npm run test:project. Uji integrasi membuat direktori output/phase4-* baru, dua proyek, PNG asli, dua pack, demo.json, before.json, after.json, empat MP4 dan results.json. Untuk merender demo dari sana, gunakan node tools/project.mjs OUTPUT/B render OUTPUT/demo.json OUTPUT/demo.mp4 dengan mengganti OUTPUT memakai direktori yang dicetak tes.

### Hasil lokal pada 15 Desember 2026

Windows dengan Node 24.18 dan Ubuntu 22.04 WSL2 dengan Node 22.24 menjalankan uji mandiri dari allowlist. Uji kesetaraan selalu membandingkan keluaran dalam lingkungan yang sama. Hash MP4 berbeda antar-OS.

| Skenario | Hasil |
| --- | --- |
| Impor A ke B | ID revisi sama, link ke satu PNG, impor kedua idempoten, zoom 104 menjadi 106 pada revisi baru |
| Batal sesudah frame ketiga | Tidak ada keluaran final, tiga frame cache dipakai saat menjalankan ulang |
| Edit shot indeks 4 dari 10 | Hanya frame 24–31 digambar, empat frame solo dan empat overlap. Sebanyak 54 frame dipakai kembali |
| Acuan tanpa cache | 62 dari 62 SHA-256 frame dekode dan SHA-256 MP4 sama dengan render selektif |
| Satu entri rusak | Satu frame diperbaiki, 61 dipakai kembali, 62 hasil dekode tetap sama |
| Proses keluar di tengah transaksi cache | Data yang sudah di-commit bertahan, transaksi terbuka dibatalkan dan integrity_check lulus |

Pada satu run Windows di workspace, render selektif memerlukan 8,67 detik dan render penuh 12,01 detik. Sampel sangat pendek ini mencakup startup, komposisi, encode dan QC. Waktu tersebut bukan tolok ukur umum.

### Berkas implementasi

Kontrak, penyimpanan dan adapter ada di `src/scene/` dalam project.js, frame-cache.js, assets.js, png-check.js dan shot-bridge.js. Perubahan pada spec.js, bridge.js, draw.js, library.js dan pack.js menambahkan jenis kartu. Runner ada di `tools/project.mjs` dan `tools/project-render.mjs`, dengan integrasi Canvas, pustaka, interactive dan staging di folder yang sama. Contoh lesson, tes project dan skrip package tersedia di workspace serta build mandiri. Lock dependencies dan schema SQLite pustaka tetap sama.
