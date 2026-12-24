// Ready-made stories. Each one is ordinary narration with a cast and a style, so
// every line, character and look can be changed before or after it becomes scenes.
const story = (id, name, group, style, look, cast, text, format = 'none') => ({id, name, group, style, look, format,
  cast: cast.map(entry => typeof entry === 'string' ? {base: entry} : {base: entry[0], name: entry[1]}), text});

export const stories = [
  story('drama-buah', 'Drama buah di vila', 'Lagi viral', 'kartun3d', 'ochre', ['strawberry', 'banana', 'avocado'], 'Sore pertama di vila, Berry dan Nana menari berdua. Avo melihat dari tepi kolam. Malam itu Avo sedih sendirian di pantai. Paginya Nana marah besar di dapur! Berry berlari pergi ke kota.', 'episode'),
  story('sayur-marah', 'Makanan mengomel', 'Lagi viral', 'kartun3d', 'jade', ['tomato', 'chili'], 'Tomi si tomat marah di dapur. Jangan simpan aku di kulkas terlalu lama! Rasaku jadi hambar kalau kedinginan. Rawi si cabai tertawa. Simpan kami di tempat sejuk, ya.'),
  story('tubuh-kopi', 'Kopi di dalam tubuh', 'Lagi viral', 'rontgen', 'polar', [['man', 'Andi']], 'Andi minum kopi di pagi hari. Kurang dari satu jam, kadar kafeinnya paling tinggi. Jantung bisa berdebar lebih cepat. Sekitar lima jam kemudian, separuhnya masih tersisa. Makanya kopi sore bisa membuat Andi susah tidur.'),
  story('zombi-hari', 'Zombi, hari 1', 'Lagi viral', 'polos', 'jade', [['teen', 'Raka'], 'zombie'], 'Hari 1, Raka terjebak di mal. Zomi berjalan di luar. Hari 2, Raka kelaparan dan ketakutan. Raka berlari ke atap. Hari 3, ternyata Zomi cuma ingin berteman.', 'day'),
  story('bertahan', 'Terdampar di pulau', 'Lagi viral', 'kartun3d', 'jade', [['man', 'Andi']], 'Hari 1, Andi terdampar di pantai. Hari 2, Andi mencari air di hutan. Hari 4, Andi sedih karena lapar. Hari 6, Andi terjatuh kelelahan. Hari 7, Andi melihat kapal penyelamat!', 'survive'),
  story('pov-mesir', 'POV di Mesir kuno', 'Lagi viral', 'kertas', 'ochre', [['boy', 'Budi']], 'Kamu bangun di Mesir kuno, 4.500 tahun lalu. Budi kaget melihat piramida belum selesai. Ribuan pekerja bekerja menarik batu. Budi berlari mencari jalan pulang. Apa yang akan kamu lakukan?', 'pov'),
  story('cctv', 'Terekam CCTV', 'Lagi viral', 'cctv', 'polar', ['cat', 'ghost'], 'Pukul dua malam, Oyen berjalan di dapur. Bubu melayang di belakangnya. Oyen kaget setengah mati. Ternyata mereka menari sampai subuh.'),
  story('aturan-kota', 'Aturan aneh kota ini', 'Lagi viral', 'balok', 'jade', [['teen', 'Raka'], 'police'], 'Di kota ini semua orang wajib menari. Raka berdiri diam. Pak Bagas marah dan menunjuk Raka. Raka menari ketakutan. Ternyata Pak Bagas juga lupa menari!'),
  story('horor-pintu', 'Jangan buka pintu', 'Lagi viral', 'horor', 'polar', [['girl', 'Sari'], ['skeleton', 'Tengko']], 'Malam itu Sari sendirian di rumah. Ada yang mengetuk pintu tiga kali. Sari berjalan pelan ke pintu. Tengko berdiri di sana. Sari ketakutan dan berteriak!', 'episode'),
  story('jika-bulan', 'Bagaimana jika bulan hilang?', 'Lagi viral', 'kartun3d', 'twilight', ['scientist'], 'Profesor Gani bertanya, bagaimana jika bulan hilang? Pasang laut akan jauh lebih kecil. Malam menjadi sangat gelap. Dalam waktu sangat lama, poros bumi bisa goyah. Untung bulan masih di sana.'),
  story('disko', 'Pesta kaset 80-an', 'Lagi viral', 'kaset', 'twilight', ['singer', 'skeleton'], 'Tahun 1987, Nada menyalakan kaset lama. Tengko menari sampai pagi. Nada bernyanyi paling keras. Mereka menari bersama!'),

  story('hook', 'Hook 3 detik', 'Konten cepat', 'kosmik', 'twilight', [], 'Kamu pasti belum tahu ini! Bulan pelan-pelan menjauh dari bumi. Setiap tahun jaraknya bertambah beberapa sentimeter. Ikuti untuk fakta berikutnya.'),
  story('fakta', 'Fakta cepat', 'Konten cepat', 'komik', 'jade', ['scientist'], 'Profesor Gani punya tiga fakta tentang Saturnus. Cincinnya tersusun dari es dan batu. Satu tahun di sana hampir 29 tahun bumi. Massa jenis Saturnus lebih ringan daripada air.'),
  story('konsep', 'Jelaskan konsep', 'Konten cepat', 'kapur', 'jade', ['teacher'], 'Bu Rina bertanya, bagaimana internet bekerja? Data dipecah menjadi paket kecil. Paket melewati jaringan komputer di seluruh dunia. Lalu semuanya disusun lagi di layar kamu.'),
  story('tips', 'Tiga tips', 'Konten cepat', 'kartun', 'jade', ['coder'], 'Kiki punya tiga tips supaya fokus. Pertama, matikan notifikasi saat bekerja. Kedua, istirahat sebentar setiap satu jam. Ketiga, tidur cukup setiap malam. Coba hari ini!'),
  story('mitos', 'Mitos atau fakta', 'Konten cepat', 'manga', 'polar', ['doctor', 'boy'], 'Budi takut ke dokter. Katanya semua obat itu pahit. Dokter Arif tertawa mendengarnya. Dokter menjelaskan bahwa itu cuma mitos. Budi senang sekali!'),

  story('stick-telat', 'Telat ke sekolah', 'Komedi', 'stickman', 'jade', ['boy', 'teacher'], 'Budi tidur terlalu lelap. Budi kaget melihat jam! Budi berlari ke sekolah. Budi terjatuh di jalan. Bu Rina bilang, ini hari Minggu.'),
  story('stick-diet', 'Janji diet', 'Komedi', 'stickman', 'jade', ['man'], 'Andi berjanji akan mulai diet. Andi berlari setiap pagi. Lalu Andi melihat warung gorengan. Andi jatuh cinta lagi. Dietnya mulai besok saja.'),
  story('kucing-bos', 'Kucing jadi bos', 'Komedi', 'balok', 'jade', ['cat', 'worker'], 'Oyen si kucing punya kantor baru. Joko bekerja keras setiap hari. Oyen tidur di jam kerja. Joko pulang sambil berpikir di kota. Besoknya di kantor, Oyen tetap menang.'),
  story('hantu', 'Hantu penakut', 'Komedi', 'kartun', 'twilight', ['ghost', 'girl'], 'Malam itu Bubu si hantu pergi ke rumah tua. Bubu ingin menakuti Sari. Sari malah melambai sambil bilang hai. Bubu ketakutan dan berlari. Akhirnya mereka menari bersama.'),

  story('sahabat', 'Dua sahabat', 'Cerita', 'kertas', 'ochre', ['rabbit', 'bear'], 'Cici dan Bruno berjalan di hutan. Cici sedih karena kehilangan wortelnya. Bruno berpikir keras. Bruno menemukan wortel di balik pohon. Mereka bersorak gembira!'),
  story('mimpi', 'Mimpi besar', 'Cerita', 'tanahliat', 'ochre', ['girl', 'grandpa'], 'Sari bermimpi menjadi astronot. Kakek Darma bilang, mulai dari buku. Sari membaca setiap malam. Sari terbang ke luar angkasa. Kakek Darma bersorak bangga.'),
  story('kerajaan', 'Rahasia istana', 'Cerita', 'siluet', 'ochre', ['king', 'knight', 'wizard'], 'Raja Surya duduk sedih di istana. Arya sang kesatria datang menolong. Eyang Kala bilang, bahaya ada di gunung. Arya bertarung dengan berani. Raja Surya bersorak, kerajaan selamat!'),
  story('romansa', 'Cinta di pasar', 'Cerita', 'kartun', 'ochre', ['farmer', ['woman', 'Maya']], 'Pak Tani berjualan di pasar. Maya datang membeli sayur. Pak Tani jatuh cinta seketika. Maya melambai lalu pulang. Besok Pak Tani menunggu lagi.'),
  story('keluarga', 'Pulang kampung', 'Cerita', 'kertas', 'jade', [['man', 'Andi'], 'grandma'], 'Andi bekerja di kota setiap hari. Andi rindu masakan Nenek Siti. Andi berjalan pulang ke desa. Nenek Siti melambai di depan rumah. Mereka senang bertemu lagi.'),

  story('pixel-quest', 'Misi pahlawan piksel', 'Petualangan', 'piksel', 'jade', ['knight', 'queen'], 'Arya memulai misi di hutan. Arya melompat melewati jurang. Arya bertarung di depan istana. Putri Laras akhirnya bebas. Mereka bersorak, level selesai!'),
  story('retro', 'Robot tersesat', 'Petualangan', 'retro', 'jade', ['robot'], 'Robo tersesat di kota besar. Robo bingung mencari jalan. Robo berlari menuju taman. Robo menemukan rumahnya!'),
  story('bajak-laut', 'Harta karun', 'Petualangan', 'balok', 'jade', ['pirate', 'fox'], 'Kapten Karang tiba di pantai. Rubi menunjuk peta rahasia. Kapten Karang berlari ke gunung. Ternyata hartanya sebuah buku. Rubi membaca sambil tertawa.'),
  story('superhero', 'Pahlawan kota', 'Petualangan', 'komik', 'jade', ['hero', 'boss'], 'Kapten Nova terbang di atas kota. Pak Hadi ketakutan di kantor. Kapten Nova bertarung melawan robot jahat. Pak Hadi bersorak. Kota aman lagi!'),
  story('alien', 'Tamu dari planet jauh', 'Petualangan', 'neon', 'twilight', ['alien', 'singer'], 'Zogi terbang dari planet jauh. Zogi mendengar Nada bernyanyi. Zogi menari tanpa henti. Nada tertawa senang. Mereka menari bersama!'),
  story('astronot', 'Sendiri di bulan', 'Petualangan', 'kosmik', 'twilight', ['astronaut'], 'Astro berjalan di bulan. Astro melihat bumi dari jauh. Astro rindu keluarganya. Astro melambai ke bumi. Sampai jumpa besok!'),

  story('usaha', 'Kisah usaha', 'Edukasi dan bisnis', 'kartun', 'jade', ['chef', 'boss'], 'Chef Juna membuka warung kecil. Penjualan turun, Chef Juna sedih. Chef Juna berpikir mencari ide baru. Penjualan naik lagi! Pak Hadi datang menawarkan kerja sama.'),
  story('sains', 'Kelas sains', 'Edukasi dan bisnis', 'tanahliat', 'jade', ['scientist', 'teen'], 'Raka bertanya, kenapa langit punya matahari? Profesor Gani menjelaskan, matahari adalah bintang terdekat. Bumi berputar mengelilinginya. Raka bersorak karena paham.'),
  story('bahasa', 'Belajar kata baru', 'Edukasi dan bisnis', 'piksel', 'ochre', ['dog', 'cat'], 'Moli belajar kata baru. Moli berlari, artinya run. Oyen tidur, artinya sleep. Moli melompat, artinya jump. Hebat, sekarang giliran kamu!'),
  story('motivasi', 'Motivasi atlet', 'Edukasi dan bisnis', 'siluet', 'ochre', ['athlete'], 'Rio gagal di lomba pertama. Rio menangis sendirian. Besoknya Rio berlari lagi. Rio jatuh, lalu bangkit. Hari ini Rio juara!'),
];
