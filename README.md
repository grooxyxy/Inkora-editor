# Inkora Studio 2

Editor webtoon statis dalam bahasa Indonesia. Semua pemrosesan gambar, huruf dan naskah berjalan di browser. Aplikasi tidak mengirimkan materi yang diimpor ke server dan tidak memerlukan token, model bahasa, atau instalasi Node.js.

## Menayangkan di GitHub Pages

1. Ekstrak ZIP. Untuk versi kode terpisah, buka folder `source`. Buat repositori GitHub. Untuk alamat utama, gunakan nama `username.github.io` sesuai nama akunmu. Untuk alamat proyek, gunakan nama seperti `inkora`.
2. Unggah isi folder `source` pada cabang `main`. Pastikan `index.html` langsung berada di akar repositori, sejajar dengan `assets/`, `fonts/`, `editor.js`, `cleaner.js`, dan `inkora.css`. Pertahankan huruf besar dan kecil pada nama berkas.
3. Buka **Settings → Pages → Build and deployment**. Pilih **Deploy from a branch**, cabang **main**, folder **/(root)**, lalu **Save**.
4. Setelah proses publikasi selesai, gunakan alamat yang muncul di Pages. Untuk contoh repositori proyek di atas, alamatnya `https://username.github.io/inkora/`.

Jika kamu memilih versi HTML mandiri, cukup unggah satu berkas HTML dengan nama `index.html` di akar repositori. Pilih salah satu versi. Berkas ZIP memisahkan aset dan kode supaya mudah dimodifikasi.

Jangan sertakan halaman komik pribadi, berkas proyek, naskah, atau font berlisensi terbatas di repositori publik. Pilih semuanya dari dalam editor setelah situs terbuka.

Dokumentasi [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Memperbarui dari versi pertama

Unduh proyek lama dalam format .inkora untuk cadangan. Unggah versi mandiri sebagai index.html atau perbarui semua berkas dari ZIP. Jangan mencampur skrip lama dengan skrip baru. Gunakan alamat situs yang sama supaya penyimpanan lokal tetap dapat diakses. Versi ini bisa membuka proyek versi pertama. Simpan salinan proyek terpisah jika ingin mempertahankan versi lama.

## Smart Repair

1. Mulai dari gambar asli. Jika gambar sudah telanjur buram, urungkan perubahan terlebih dahulu. Alat ini memperkirakan bagian yang tertutup dari contoh piksel lain.
2. Pilih **Pulihkan** dan gunakan **Otomatis** dahulu. Untuk titik raster atau garis tekstur rapat, bandingkan hasil dengan **Pola**. Untuk bidang warna polos, gunakan **Halus**.
3. Saat menghapus efek suara besar, aktifkan **Gabungkan sapuan**, lalu tandai seluruh huruf beserta garis tepinya dengan kuas. Sisakan pola sehat di sekeliling huruf. Ketuk **Pulihkan** pada bilah di atas kanvas. Jika tumpukan sapuan dimatikan, alat bekerja setelah setiap sapuan.
4. Untuk huruf dengan bingkai putih yang tertutup, pilih **Kotak → Huruf bertepi putih** dan seret kotak rapat di sekeliling satu huruf. Hindari memasukkan bagian putih lain. Tingkatkan **Penutup celah** bila tepi terputus sedikit. Jika huruf bertumpuk, coba kuas manual dengan **Seluruh sapuan**. Ada juga mode tepi hitam.
5. Tekan dan tahan **Tahan untuk lihat awal** untuk membandingkan dengan kondisi sesaat sebelum pemulihan. Gunakan **Urungkan** jika hasilnya kurang baik. Untuk garis wajah atau bagian gambar yang unik, gunakan kloning manual.

## Warna dan perspektif

- Pilih satu layer teks. Ketuk **Perspektif** dan tarik keempat simpul di kanvas. Preset Kiri, Atas, dan Kanan bisa menjadi titik awal. **Reset** meluruskan kembali sudut. **Hapus perspektif** mengembalikan kendali ukuran dan rotasi biasa. Teks tetap dapat disunting.
- Di **Tampilan**, aktifkan **Gradasi teks**. Ketuk warna awal dan akhir, geser pengatur sudut, atau tukar arah kedua warna. Aktifkan **Garis luar** untuk mengatur tebal dan **Gradasi garis luar** secara terpisah.
- Ketuk bidang warna untuk membuka palet, pemilih rona, saturasi, kecerahan, HEX dan RGB. Warna terakhir tersedia selama sesi berlangsung. Pakai warna menyimpan perubahan. Batal mengembalikan warna semula.
- Ikon **Pipet** mengambil warna dari gambar dan layer teks yang terlihat. Geser untuk memeriksa piksel yang diperbesar, lalu lepaskan jari atau tombol mouse. Pipet tersedia untuk kuas, teks, bayangan, garis luar, dan tiap ujung gradasi. Tombol I mengambil warna untuk layer aktif atau kuas.

## Mencoba alur scanlation

1. Buka menu judul **Senja Terakhir** dan pilih **Tambah contoh mentah**. Halaman baru memuat tulisan Inggris yang sudah menyatu dengan gambar. Untuk mencoba materi sendiri, gunakan **Impor** atau seret gambar ke kanvas.
2. Untuk menghapus tulisan saja, pilih **Bersih** lalu klik bagian dalam balon. Area tertutup dan warna latar yang merata memberi hasil paling baik. Jika hasil tidak sesuai, segera urungkan. Toleransi dapat diatur di **Properti**.
3. Untuk memasang terjemahan, buka **Naskah**. Tempel dua baris ini.

   ```text
   Kau masih menungguku?
   Ya, aku sudah berjanji.
   ```

4. Pilih **Pilih beberapa balon** atau **Multi**. Klik balon atas lalu bawah. Nomor menunjukkan urutan baca. Klik ulang untuk membatalkan satu pilihan. Pilih **Isi naskah**. Pilihan **Bersihkan saat diisi** menghapus teks lama, termasuk layer teks yang titik tengahnya ada di balon. Matikan opsi tersebut jika ingin mempertahankan tulisan lama.
5. Untuk menempatkan satu per satu, pilih **Pasang berurutan**. Klik balonnya. Jika tidak ada balon tertutup yang terdeteksi, teks dipasang bebas. Tekan Esc atau **Selesai** untuk berhenti. Klik salah satu baris pada antrean untuk mulai dari sana.
6. Klik dua kali pada dialog untuk mengeditnya. Tarik kotak untuk memindahkan, titik sudut untuk mengubah ukuran dan lingkaran bawah untuk memutar. Gunakan **Tengahkan ke balon** jika perlu. **Layer** mengatur urutan, duplikasi, dan visibilitas teks.
7. Pilih **Ekspor** untuk mengunduh halaman aktif dalam PNG, JPEG, WebP, PNG teks transparan, atau PNG latar tanpa layer teks. Gambar memakai resolusi asli. Garis seleksi, penanda, dan kontrol tidak ikut diekspor.

## Detail alat

- **Naskah** menerima TXT UTF-8 (satu baris nonkosong per dialog), TSV (kolom terakhir), dan SRT (satu blok per dialog). Gunakan `\n` untuk membuat baris baru dalam satu dialog. Masukkan terjemahan yang sudah tersedia. Aplikasi tidak melakukan OCR atau menerjemahkan bahasa secara otomatis.
- **Pulihkan** menggunakan kuas atau kotak. Untuk kotak, coba mode **Teks gelap** atau **Teks terang** agar bagian lain lebih terjaga. Atur kontras minimum dan perluasan seleksi. Mode **Seluruh sapuan** mengisi seluruh area yang ditandai.
- **Kuas** dapat mengecat dengan warna pilihan atau menyalin tekstur lewat **Kloning**. Pilih sumber, lalu usapkan pada tujuan. Alt + klik memilih sumber baru. Pada layar sentuh, gunakan tombol penentu sumber.
- **Teks** menambah layer di titik bebas atau di tengah balon tertutup. **Properti → Impor font** menerima TTF, OTF, WOFF dan WOFF2 hingga 30 MB per berkas. Gunakan font yang mendukung aksara bahasa tujuan. Inkora Comic merupakan font kapital Latin. Gunakan font impor untuk aksara lain.
- Tambahkan beberapa halaman lewat tombol **+** di bawah kanvas. Saat contoh pertama belum diubah, tombol **Impor** menggantikan contoh. Setelah proyek diubah, impor berikutnya menambahkan halaman. Gunakan menu judul untuk **Proyek baru**.
- Satu proyek terakhir dicadangkan di penyimpanan lokal browser jika tersedia. Tampilan **Tersimpan** berarti penyimpanan lokal selesai. Simpan juga berkas **.inkora** melalui menu judul atau Ekspor sebelum pindah perangkat, menghapus data browser, atau mengganti proyek. Berkas ini memuat gambar hasil pembersihan, layer teks, font impor dan naskah. Riwayat undo hanya tersedia selama sesi berjalan.

## Batas teknis

Pembersih balon mencari warna dominan, membatasi wilayah yang terhubung, dan mengisi bagian tertutup di dalamnya. Balon terbuka, dua balon yang bagian dalamnya menyambung, dan dekorasi di bagian dalam dapat memberi hasil yang keliru. Pulihkan menggunakan pencarian potongan tekstur lokal, koreksi warna, dan penyatuan bagian yang bertumpang tindih. Mode Halus memakai interpolasi piksel dari tepi seleksi. Garis, tulisan timbul, tekstur padat, dan objek yang tertutup tulisan bisa membutuhkan kloning manual. Simpan gambar asli secara terpisah.

Impor halaman dibatasi hingga 43 juta piksel dan 32.767 piksel per sisi. Batas efektif bisa lebih rendah, tergantung browser serta RAM. Potong strip panjang menjadi beberapa halaman jika dibutuhkan. Proses pemulihan dibatasi sekitar 1,9 juta piksel per seleksi termasuk tepi sampel. Bekerjalah per kata atau per baris untuk mengurangi beban.

## Pintasan

| Tombol | Fungsi |
| --- | --- |
| I | Pipet untuk teks atau kuas |
| V, B, R, K | Pilih, Bersih, Pulihkan, Kuas |
| T, M, H, Z | Teks, Multi, Geser, Zoom |
| Spasi + seret | Geser sementara |
| Ctrl + roda gulir | Perbesar atau perkecil di sekitar kursor |
| 0, P, Esc | Paskan halaman, pratinjau, keluar |
| Ctrl + Z, Ctrl + Y | Urungkan, ulangi |
| Ctrl + D, Delete | Duplikat, hapus layer |
| Ctrl + S, Ctrl + E | Simpan proyek, ekspor PNG |

## Pengembangan

Untuk menjalankan versi kode sumber di komputer, dari folder hasil ekstraksi jalankan `python3 -m http.server 8000`, lalu buka `http://localhost:8000/`. Untuk memeriksa algoritma pembersih jika Node.js tersedia, jalankan `node tests/cleaner.cjs` dari akar folder.

- `editor.js` mengatur kanvas, alat, tipografi, berkas dan proyek.
- `cleaner.js` berisi algoritma pembersihan piksel. `repair-ui.js` mengatur seleksi, pemrosesan di Web Worker, dan perbandingan hasil.
- `effects.js` menangani pemetaan perspektif empat titik dan gradasi warna.
- `colors.js` mengatur palet, pipet, serta pratinjau warna.
- `inkora.css` mengatur tata letak desktop dan seluler.
- `assets/` memuat ilustrasi contoh yang dibuat untuk editor, ikon, serta lisensi Lucide.
- `fonts/` memuat font lokal. Lisensi SIL Open Font License disertakan untuk masing-masing keluarga yang menggunakannya. Inkora Comic dibuat khusus untuk editor ini dan bebas digunakan, disematkan, diubah, atau dibagikan.


## Pengujian versi 2

Uji regresi tanpa dependensi tambahan tersedia melalui `node tests/cleaner.cjs` dan `node tests/effects.cjs`. Pengujian mencakup balon terbuka dan tertutup, huruf bertepi putih atau hitam, pola titik, perlindungan piksel di luar seleksi, serta geometri perspektif dan pemetaan balik.

Untuk uji pola, enam potongan dari satu tangkapan layar JPEG 674 × 1536 piksel diberi gangguan buatan berbentuk lingkaran, kotak, dan goresan. Ada 18 kasus dengan seleksi yang sudah diketahui, tanpa perluasan. Setiap hasil dibandingkan dengan piksel asli sebelum ditutupi pada area uji. Angka tiap baris berupa rerata dari 18 nilai per kasus. MAE adalah rata-rata selisih absolut nilai kanal warna pada skala 0–255. Nilai MAE lebih kecil dan PSNR lebih tinggi berarti lebih dekat ke piksel asli.

| Metode | MAE | PSNR |
| --- | ---: | ---: |
| Halus, algoritma versi pertama | 14,97 | 22,73 dB |
| Otomatis | 8,52 | 27,48 dB |
| Pola | 8,61 | 27,44 dB |

Uji ini tidak mengukur akurasi deteksi huruf, tidak menggunakan model ML sebagai pembanding, dan tidak menjamin hasil pada gambar lain. Gambar pengguna tidak disertakan. Untuk mengulang pengukuran, gunakan JPEG sumber yang sama dan pustaka jpeg-js pada lingkungan uji Node, kemudian jalankan `node tests/benchmark.cjs lokasi-gambar.jpg`. Pustaka itu hanya untuk menguji, aplikasi tetap berfungsi tanpa instalasi.
