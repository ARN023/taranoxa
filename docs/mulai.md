# Mulai memakai TARANOXA

## Dari narasi ke video

Peluncur membuka studio. Tulis beberapa kalimat, pilih rasio, lalu klik **Jadikan video**. Tiap kalimat menjadi satu sampai tiga shot dengan kamera dan transisi sendiri, dan semuanya bisa diubah, dipotong, atau digeser. Tokoh yang kamu sebut masuk sendiri: di bawah kotak cerita muncul siapa saja yang bermain, di mana, dan berapa lama videonya. Klik **Ubah** untuk mengganti salah satunya. Untuk dialog, tulis satu pembicara per baris, misalnya `Haru: Tunggu!`. Cara ini berlaku di semua gaya, dan cerita, tempat, serta orangnya tetap sama waktu kamu ganti gaya. Gaya **Kota Sakura** memakai tokoh 3D imut bermata besar di kota kecil bernuansa Jepang. **Negeri Kabut** memakai pemain manusia di negeri fantasi dengan hutan bambu, pasar, gerbang batu, batik, jubah, dan zirah kulit. **Kota Kita** dan **Malam Neon** memakai baju masa kini. Penampilan dan tempatnya bisa diacak di tab **Tokoh**. Tab **Mutu** mengatur seberapa halus gaya dengan pemain manusia digambar, dari **Rendah** sampai **Sinematik**, dan siapa yang punya bayangan. Pratinjau **Ringan** selalu dibuat cepat, ekspor memakai mutu yang kamu pilih. Tekan **F** untuk melihat pratinjau sepenuh layar dan **Esc** untuk keluar. Klik **Ekspor MP4** untuk hasil ukuran penuh. Kalau ada nama atau tempat yang belum dikenal, studio memberi tahu dulu. Setelah selesai, klik **Tonton** untuk memutarnya di dalam studio. Pilih salah satu dari 25 gaya, misalnya Sinematik 2.5D untuk narasi sains, Stickman, atau Kartun 3D, lalu tambahkan karakter siap pakai dan sebut namanya di cerita. Gambar dan aksi dipilih dari kata kunci, jadi tulis dengan jelas, misalnya "Budi berlari ke sekolah".

Tulis juga waktu dan cuacanya kalau perlu. "Malamnya" mengubah jam, dan "setelah hujan reda" membuat jalan basah yang memantulkan orang dan lampu.

Sebutkan juga perasaannya, misalnya "Budi berjalan sedih" atau "Tiba-tiba Budi takut". Kalimat seperti "Budi melihat tangannya" memperlihatkan tangannya dari dekat. Perasaan menentukan wajah, gerak, jarak kamera, warna, dan musik. Panel **Suara** mengatur musik, suasana dan efek, serta gumam tokoh. Untuk memakai suara narator, klik **Buat dengan suara narator**. Kamu bisa memakai rekaman sendiri, yang dicocokkan di komputermu, atau membuat suara lewat akun ElevenLabs-mu. Biaya kreditnya ditampilkan dulu sebelum dikirim. Untuk contoh cerita yang utuh, pilih template dari kelompok **Film pendek**. Rinciannya ada di [panduan studio](studio.md) (bahasa Inggris).

## Render pertama tanpa akun atau API key

1. Pasang Node.js 24 dengan npm, Chrome, Edge atau Chromium, serta FFmpeg dengan libx264 dan FFprobe. Lihat [panduan instalasi](workbench.md#setup) jika alat belum terdeteksi.
2. Di Windows, buka **Start TARANOXA.cmd**. Di Linux, jalankan `npm ci --ignore-scripts --no-audit --no-fund` lalu `npm start` dari folder proyek. Biarkan terminal terbuka saat bekerja.
3. Studio terbuka di peramban. Pilih satu cerita di **Template cerita**, atau tulis ceritamu sendiri, lalu klik **Jadikan video**.
4. Ubah klip kalau perlu, lalu klik **Ekspor MP4** dan **Mulai ekspor**. Setelah selesai, klik **Tonton** atau **Unduh MP4**. Rasio 9:16 menghasilkan video 1080 × 1920.

Jika masih tersendat, [laporkan langkah terakhir yang berhasil](https://github.com/ARN023/taranoxa/issues/new?template=idea.md). Cukup gunakan salah satu template dan tulis versi OS serta alat yang relevan.

## Studio klasik

Klik **Studio klasik** di kanan atas untuk memakai Workshop lama. Panduan di bawah ini memakai studio tersebut. Contoh render pertamanya ada di [panduan Workbench](workbench.md#a-first-render-in-studio-klasik).

## Dokumenter AI untuk topik baru

1. Tulis pertanyaan, lalu pilih **Dokumenter AI · topik bebas** dan durasi 12–60 detik.
2. Pilih **Mulai film**. Jika sudah menghubungkan model di **Pengaturan AI**, tinjau dan setujui satu permintaan. Atau salin instruksi ke ChatGPT, Claude atau Gemini, tempel jawabannya dan tekan **Susun film**.
3. Periksa fakta dan urutan gambar. Centang shot 3D lalu tekan **Arahkan kamera** untuk memilih sudut, jarak dan gerak. Gunakan **Kembali ke versi sebelumnya** untuk membatalkan perubahan terakhir.
4. Untuk suara online centang **ElevenLabs**. Klik **Buat video MP4**, baca naskah, masukkan Voice ID dan kunci API di jendela lokal, lalu setujui biaya jika sesuai. Layanan dapat memotong kredit meski render dibatalkan. Tanpa ElevenLabs, Anda dapat memilih WAV sendiri, Piper jika tersedia, atau musik saja.
5. Pilih **Simpan MP4**. Arsip film tersedia lewat **Catatan sutradara**.

Untuk mencoba tanpa layanan eksternal, gunakan durasi 18 detik dan pertanyaan “Bagaimana membandingkan curah hujan?”. Pilih **Pilih berkas jawaban** dan gunakan [contoh data ilustratif](../examples/rainfall.json).

## Jika kamera terasa patah-patah

Buka proyek lama. Jika tombol **Perhalus kamera lama** muncul, klik untuk membuat revisi lintasan. Untuk membatasi perubahan, centang dulu shot yang diinginkan. Gunakan **Kembali ke versi sebelumnya** untuk membatalkan. Gerakan baru mempercepat di awal dan memperlambat di akhir. Pada dokumenter AI, tanda **baur** berarti gambar dua shot bersebelahan bercampur selama 0,6 detik.

Pratinjau langsung dapat melambat pada adegan berat. Setelah render, klik **Putar hasil dengan suara** untuk menilai kecepatan sebenarnya. Jika peramban tidak mendukung video, pilih **Simpan MP4** dan putar di pemutar video lokal.

## Dokumenter sains lokal

Tulis **Apa isi cincin Saturnus?** lalu pilih **Dokumenter sains lokal** dan **Mulai film**. Pilihan lain yang tersedia adalah **Cincin Uranus**. Pilih 30, 48 atau 60 detik. Tinjau film, periksa pilihan suara, lalu klik **Buat video MP4**. Gunakan tombol unduh ketika render selesai.

Gunakan **Catatan sutradara** untuk menyimpan film sebagai arsip .tarfilm. Audio narasi tidak disalin ke arsip. Jika tersedia, **Narasi lokal** menggunakan suara demo saat render. Jika memasukkan WAV, suara Anda akan digunakan. Lihat [panduan dokumenter](documentary.md).

## Hasil Full HD dan penutup film

Pada langkah **Tinjau**, pilih **Resolusi video** lalu **Full HD** sebelum menekan **Buat video MP4**. Untuk format tegak hasilnya 1080 × 1920. Format lebar menghasilkan 1920 × 1080. Pilihan persegi menghasilkan 1080 × 1080.

Di bawah halaman cerita, pilih **Penutup film**. Gunakan **Simpan shot terakhir** untuk membuat arsip penutup. Di film lain pilih **Tambahkan ke salinan** dan buka arsip penutup dengan rasio yang sama. Pilih ulang narasi WAV jika diperlukan. Proyek awal tetap tersedia di **Buka proyek**.

## Pohon, karakter dan sungai di Alpha.8

Pilih **Arahan seni** dan detail film untuk hasil sinematik. Karakter yang baru dibuat memakai perbandingan panjang tulang sesuai jenis tokoh. Bila Anda membuka arsip lama, susunan tulang di dalamnya tetap dipakai. Buat ulang dari konsep awal untuk memakai rig baru. Untuk melihat pantulan di sungai pilih dunia sungai dengan hasil akhir standar atau sinematik. [Contoh alur sungai](../examples/oxbow.json) untuk SDK tersedia bersama [catatan teknis](canopy.md).

Pilih **Coba contoh 12 detik**, buka **Arahan seni**, gunakan gaya sinematik dan detail sedang atau film, lalu tekan **Mulai film**. Untuk video yang sudah disimpan, gunakan opsi membuka arsip film di halaman awal dan pilih berkas `.tarfilm`. Setelah pratinjau tersedia, geser penunjuk waktu untuk memeriksa gerak. Simpan versi baru sebelum mengganti hasil sebelumnya.

Untuk contoh fisika dan aturan penggunaan melalui chat eksternal, baca [panduan Alpha.7B](living.md). Gerak daun dan riak air merupakan efek visual. Hanya objek yang disiapkan untuk simulasi yang dapat saling bertumbukan.

## Film pertama tanpa AI

1. Klik dua kali **Start TARANOXA.cmd**. Biarkan jendela peluncur terbuka.
2. Tekan **Coba contoh 12 detik**, lalu **Mulai film**. Contoh lokal menceritakan penemuan mesin bintang. Teks Anda menjadi tulisan di layar. Untuk alur bebas, pilih chat eksternal di **Cara membuat**.
3. Tekan **Putar**. Buka **Catatan sutradara** untuk revisi sebagian atau mengunduh arsip.
4. Tekan **Buat video MP4**, tunggu sampai selesai, lalu pilih **Simpan MP4**. Untuk menonton ulang, buka **Buka proyek**.

## Tokoh manusia

Di halaman awal pilih **Kisah 3D tanpa AI**, **Manusia**, lalu **Rancang tokoh**. Pilih tampilan, ekspresi dan gerakan. Beri nama agar salinannya tersedia di pilihan **Mulai dari** untuk film lain. Setelah menekan **Gunakan tokoh**, tekan **Mulai film** untuk melihatnya. Pilihan hanya berlaku untuk film lokal ini. Profil bernama tetap tersimpan di komputer. Panel hanya menampilkan 100 simpanan terbaru.

## Arahan seni

Sebelum menekan **Mulai film**, buka **Arahan seni**. Coba tampilan sinematik, buku kertas, atau diagram ruang. Atur emosi dan pilih detail ringan untuk komputer yang lambat. Pilihan **Arahan asli** mempertahankan arahan naskah tanpa tambahan artistik. Perubahan paling terlihat pada film 3D dengan tokoh dan lanskap.

- Buka **Catatan sutradara** di bawah storyboard. Ketik “suasana lebih kaya, karakter lebih ekspresif, kamera lebih pelan”. Tekan **Tinjau perubahan**. Terapkan jika kategori yang terdeteksi sesuai. Centang shot tertentu sebelum membuka catatan untuk membatasi perubahan. **Kembali ke versi sebelumnya** menukar dua versi terakhir.
- Revisi lokal mengenali kata kunci Indonesia dan Inggris. Untuk alur cerita baru gunakan revisi naskah lewat chat. Perubahan lokal memerlukan arahan asli versi ini. Shot hasil impor, perbaikan fokus, atau penyuntingan langsung dapat memerlukan Studio. Peringatan ritme dan teks hanyalah perkiraan.
- **Simpan profil awal** menyimpan pilihan artistik dan palet di komputer ini. Gunakan profil lewat **Arahan seni** pada proyek berikutnya. Revisi setelah pembuatan dan aset pribadi tidak ikut tersalin.
- **Unduh arsip film** membuat salinan mandiri berformat .tarfilm berisi konsep, teks, adegan dan petunjuk musik. Buka lewat **Buka arsip** di halaman awal. Maksimum 12 MiB, tanpa aset eksternal, berkas narasi, riwayat atau kunci API. Tetap simpan proyek asal untuk revisi artistik.
- Pratinjau tidak bersuara. Untuk narasi, pilih WAV PCM standar 16-bit, 48 kHz, mono atau stereo, tanpa metadata, maksimum 11,52 MB. Suara dimulai dari awal saat render. Pilih ulang setelah membuka atau merevisi film. Gunakan rekaman yang boleh Anda pakai.

## AI opsional

Untuk chat manual, salin instruksi dan tempel jawaban di halaman berikutnya. **Unduh jawaban asli** menyimpan balasan sebelum penyusunan. Gunakan **Salin instruksi koreksi** jika validasi gagal. Untuk film panjang gunakan bab satu menit. Tidak ada sinkronisasi akun.

Jika sudah memiliki akses sendiri, pilih **Pengaturan AI**. Alamat Vikey terkunci. Masukkan kunci hanya di kolom sandi, lalu tekan **Uji & gunakan** untuk memeriksa daftar model. Kunci berada di memori selama layanan berjalan. Untuk menghapusnya tekan **Hapus kunci & putuskan** atau hentikan layanan. Ollama lokal memerlukan model yang sudah terpasang dan antarmuka yang sesuai. Jangan bagikan tautan sesi atau kunci.

Pada halaman pertukaran, gunakan **Pakai AI terhubung**. Periksa model tujuan, isi yang dibagikan dan cadangan biaya sebelum menyetujui satu permintaan. Batas Rp0 mencegah permintaan berbayar. Batas berlaku per sesi dan cadangan biaya adalah perkiraan. Batas penyedia tetap diperlukan untuk menjamin batas tagihan. Tidak ada percobaan ulang otomatis. Fitur ini masih eksperimental dan perbandingan Luna dengan Haiku belum terverifikasi.

## Coba film 3D pertama

1. Klik dua kali **Start TARANOXA.cmd**. Pilih **Kisah 3D tanpa AI**, durasi **12 detik**, suasana **Hijau giok**, dan format **16:9**.
2. Pilih **Rubah** dan **Hutan rindang**. Isi kotak dengan “Di balik bukit, seekor rubah mengikuti cahaya. Ia menemukan mesin kecil di tepi hutan. Bintang-bintang kembali bergerak.”
3. Klik **Mulai film**. Tekan **Putar**, lalu **Buat video MP4**. Panggung lokal ini mengatur tokoh, mesin bintang, lokasi dan kamera. Teks Anda menjadi tulisan layar. Panggung lokal memakai satu alur yang sudah disiapkan.
4. Untuk film dengan objek dan cerita baru, gunakan cara berikut. Pilih **Atur sendiri** untuk menentukan durasi khusus. Anda dapat memilih **Pakai koleksi** untuk menyertakan satu resep atau objek tersimpan. Nama dan kontrol komponen tersebut disertakan dalam instruksi AI.

## Dari ide ke video

Klik dua kali **Start TARANOXA.cmd**. Jika versi lama masih aktif, simpan perubahan dan hentikan dulu dengan Ctrl+C di jendela peluncurnya. Jalankan satu versi saja. Biarkan jendela peluncur baru terbuka.

1. **Konsep** — Tulis ide, misalnya “Ceritakan perjalanan malam dari laut ke bulan dan kembali saat matahari terbit. Gunakan bahasa Indonesia.” Pilih durasi, warna, format dan penulis. Klik **Mulai film**.
2. **Buat** — Pilih **Salin instruksi**, buka ChatGPT, Claude atau Gemini, tempel dan kirim di sana. Salin seluruh jawabannya. Kembali ke TARANOXA, tempel jawaban lalu pilih **Susun film**. Hanya bagikan konsep dan teks yang boleh dibaca penyedia. Tidak ada sinkronisasi otomatis. Untuk AI lokal gunakan aplikasi model Anda sendiri.
3. **Tinjau** — Pilih **Putar** untuk melihat seluruh film. Klik foto untuk melompat ke bagian tertentu. Untuk mengubah seluruh film klik **Revisi seluruh film**. Untuk perubahan sebagian, centang foto yang diinginkan dahulu. Tulis perubahan lalu ulangi pertukaran pesan. **Kembali ke versi sebelumnya** menukar dua versi terakhir.
4. **Render** — Pilih musik jika diinginkan, lalu **Buat video MP4**. Biarkan layanan berjalan. Klik **Simpan MP4** atau **Buka folder hasil**. Jika dibatalkan, proyek tetap tersimpan.
5. Buka ulang lewat **Buka proyek**. Konsep disimpan saat membuat proyek. Setiap jawaban yang berhasil disusun juga disimpan. Jawaban yang belum diproses, permintaan revisi, pilihan musik, antrean dan tautan unduhan sementara tidak dipertahankan saat layanan ditutup. MP4 tetap tersedia melalui folder hasil.

**Tanpa akun AI** pilih **Teks bergerak tanpa AI**. Untuk 30 detik, coba “Laut mulai tenang. Bintang mulai bersinar. Hari mulai berganti.” Teks asli dibagi rata menjadi tiga bagian dengan motif grafis bergerak. Mode ini tidak menulis cerita.

Film baru dari jawaban AI mendukung 2D, 3D, rakitan, karakter, lanskap dan kamera bergerak. Durasi total 1–300 detik. Satu adegan dapat berlangsung hingga satu menit dengan beberapa shot sepanjang 1–10 detik. Revisi sebagian menjaga durasi tiap shot. Revisi penuh dapat mengubah jumlah dan durasi shot. Belum ada suara narator otomatis atau pembuatan rekaman bebas. Format persegi dan tegak memakai potongan tengah. Baca ulang teks dan cek pratinjau sebelum render. Untuk 3 atau 5 menit, bila jawaban terpotong centang opsi satu menit lalu kirim instruksi baru untuk setiap menit. Satu jawaban lengkap juga diterima. Jika pesan ditolak, teruskan pesan kesalahan ke chat dan minta jawaban lengkap yang telah diperbaiki.

Untuk mengecek apakah objek 3D tertutup, pilih foto di storyboard film lebar, lalu **Periksa fokus**. Pilih subjek dan penghalang jika diketahui. Jika ada saran, klik **Terapkan dan simpan versi** hanya bila sesuai. Indikator piksel ini tidak menilai keindahan film.

**Contoh bebas akun** — pilih AI lokal, durasi 14 detik dan format lebar, tulis “Turbin angin di danau”, lalu tekan **Mulai film**. Klik **Pilih berkas jawaban**, buka [contoh produksi angin](../examples/film-wind.json) dan pilih **Susun film**. Ini contoh buatan lokal yang dapat diimpor tanpa mengetik JSON.

## The Workshop untuk adegan manual

1. Di Windows, klik dua kali **Start TARANOXA.cmd**. Biarkan jendela terminal terbuka selama bekerja. Browser akan terbuka sendiri. Jika belum ada dependensi npm, peluncur memasangnya saat pertama kali dijalankan.
2. Cek **Sistem siap**. Jika muncul **Periksa instalasi**, buka untuk melihat alat yang belum terpasang. Gunakan Node.js 24, Chrome atau Edge, FFmpeg dengan libx264 dan FFprobe. Setelah memperbaiki instalasi, tutup layanan dengan Ctrl+C dan jalankan kembali.
3. Pilih **The Workshop** lalu **Meridian**. Pratinjau awal berada di tengah adegan. Tekan tombol ulang di kiri tombol putar untuk mulai dari awal. Geser bilah waktu untuk memilih frame.
4. Di **Inspector**, ubah **Duration (s)**, lalu klik di luar kolom. Pilih **Save version** jika cocok atau **Reset** untuk membatalkan. Versi awal tetap ada di **Scene library**.
5. Klik **Render → Start render**. Di **Queue**, pantau progres atau pilih **Cancel**. Setelah selesai pilih **Save MP4** atau **Open output folder**. Hasil tersimpan di folder pengguna Windows, di dalam **Taranoxa Workbench → ID proyek → Exports**.

## Jurnal produksi

Hentikan peluncur versi lama dengan Ctrl+C setelah menyimpan perubahan dan menyelesaikan render. Jalankan satu versi Workbench saja untuk satu koleksi. Proyek lama tetap bisa dibuka. Salin folder Taranoxa Workbench saat layanan berhenti untuk membuat cadangan.

- **Story notes** menyimpan ide utama film. Di layar kecil buka **Tools → Story notes**.
- Pilih foto lalu buka **Inspector → Notes**. Masukkan judul shot, tujuan adegan, dan catatan kreatif. Klik **Save notes**. Setiap salinan shot dapat memiliki catatan tersendiri.
- Gunakan **All shots** untuk melihat seluruh storyboard. Seret foto ke posisi baru atau tekan Alt + panah kiri atau kanan saat foto mendapat fokus. Tombol **Left** dan **Right** juga bisa digunakan.
- **Scene** mengatur adegan. **Objects** memilih bagian objek jika tersedia. Kolom pencarian memeriksa semua kelompok.
- Catatan, tekstur kertas, dan dekorasi hanya terlihat di Workbench. Catatan tidak ikut diekspor atau dikirim ke chat. Untuk menampilkan teks di dalam film, gunakan kartu judul.

## Membuat film pendek

- Klik logo, pilih **New project** dan beri nama. Pilih **Add scene** untuk menambah contoh, bentuk, atau kartu judul. Untuk foto, gunakan **Assets → Import PNG** dengan PNG RGB/RGBA tanpa metadata hingga 2 MiB.
- Klik klip di **Timeline**. Gunakan panah untuk mengubah urutan, **Duplicate** untuk menyalin atau ikon tempat sampah untuk melepaskannya dari timeline. **Play all** memutar urutan dari awal. Suara sintetis dipilih saat render.
- Ubah satu adegan dan simpan versinya. Render kembali. Angka **reused** menunjukkan frame yang diambil dari cache. Film tetap dikodekan ulang.
- **Export → ScenePack** menyimpan satu adegan yang bisa diedit. Pilih **Download a copy**. Dari proyek baru gunakan **Import ScenePack**. Jika masih di komputer yang sama, cukup pilih **Scene library → Add version**. Gunakan **Interactive player** untuk tampilan HTML pada adegan yang mendukungnya.
- Coba **Meridian → Recipes & parts → Save recipe → Use**, ganti jumlah ticks menjadi 16 lalu **Build a new scene**. Komponen tersimpan di proyek aktif.

## Chat satu adegan di The Workshop

1. Pilih **Chat bridge → Copy instructions** atau **Export AI context**. Periksa teks sebelum membagikannya. Sertakan tujuan baru, misalnya “Buat planet jingga berputar selama tiga detik dengan latar biru. Kembalikan JSON saja.”
2. Tempel jawaban di kotak **JSON response** atau pilih **Open JSON**. Gunakan **Validate & preview**. Jika format gagal, minta chat memperbaiki respons sesuai pesan kesalahan. Untuk mencoba tanpa akun, klik **Try sample reply**.
3. Untuk revisi, pilih adegan yang ingin diubah lalu ambil konteks terbaru. Instruksi baru menambah adegan. Patch valid memperbarui satu versi. Chat tidak tersinkron otomatis.

Kembali ke beranda dengan mengeklik logo. Buka kembali proyek dari **Buka proyek**. Tutup layanan dengan Ctrl+C setelah render selesai. Jika tab tertutup, tekan Enter di jendela peluncur untuk membukanya kembali. Jangan membagikan URL sesi, konfigurasi MCP, kredensial, atau aset privat.
