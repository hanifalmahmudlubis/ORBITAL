# ORBITAL: dokumen desain

Tanggal: 2026-12-23. Status: dikerjakan langsung atas permintaan pemilik (brainstorming, tulis semua MD, lalu kerjakan). Pilihan desain di bawah adalah usulan perancang dan masih terbuka untuk dikoreksi.

## Niat

Pengunjung merasa menjelajahi luar angkasa lewat sebuah website. Permintaan asli:

1. Planet 3D yang bisa diputar.
2. Kamera mengikuti scroll.
3. Asteroid dan bintang bergerak.
4. Planet menjadi navigasi antarseksi.
5. Efek transisi antargalaksi.

Cocok untuk science, teknologi, edukasi, dan startup.

## Gagasan utama

**Semakin jauh Anda melihat, semakin tua cahayanya.** Scroll adalah perjalanan menjauh dari Bumi. Di tiap perhentian, situs menjawab satu pertanyaan: ketika cahaya ini berangkat, apa yang sedang terjadi di Bumi? Perjalanan mulai dari 0,0013 detik (orbit rendah Bumi) dan berakhir pada 28 juta tahun (galaksi Pusaran).

Gagasan ini membuat setiap fitur punya alasan. Kamera bergerak karena jarak adalah ceritanya. Transisi antargalaksi terjadi tepat dua kali, saat perjalanan memang berpindah galaksi.

Pembaca: pelajar, guru, dan siapa pun yang penasaran. Bahasa antarmuka: Indonesia.

## Enam perhentian

| # | Tujuan | Galaksi | Umur cahaya | Status |
|---|---|---|---|---|
| 0 | Bumi | Bima Sakti | 0,0013 detik | rumah |
| 1 | Mars | Bima Sakti | 12,5 menit (rata-rata) | dikunjungi robot |
| 2 | Saturnus | Bima Sakti | 80 menit (rata-rata) | dikunjungi wahana |
| 3 | TRAPPIST-1e | Bima Sakti | 40,7 tahun | terkonfirmasi |
| 4 | PA-99-N2 b | Andromeda | 2,5 juta tahun | kandidat |
| 5 | M51-ULS-1b | Pusaran (M51) | 28 juta tahun | kandidat |

Isi lengkap dan sumbernya ada di `docs/CONTENT.md`.

## Pendekatan yang dipertimbangkan

| Pendekatan | Kelebihan | Kekurangan |
|---|---|---|
| **A. Three.js + shader prosedural, tanpa framework (dipilih)** | Kendali penuh atas kamera dan transisi, tidak ada tekstur berat, bundel kecil | Shader ditulis sendiri |
| B. React Three Fiber + drei | Cepat merakit | Menambah React untuk halaman yang hampir tanpa state UI |
| C. Video/gambar pra-render yang digerakkan scroll | Ringan untuk GPU | Planet tidak bisa diputar, jadi gagal pada syarat 1 |

## Perilaku

- **Scroll.** Tiap perhentian punya zona tahan (kamera hampir diam, teks terbaca). Di antaranya ada zona transit (kamera terbang). Scroll tetap scroll bawaan browser; hanya kamera yang diperhalus.
- **Putar planet.** Seret mendatar atau tegak dengan inersia. Di layar sentuh, geser tegak tetap menggulir halaman dan geser mendatar memutar planet. Alternatif tanpa seret: dua tombol putar, dan tombol panah saat kanvas terfokus.
- **Navigasi.** Rel berbentuk busur orbit berisi enam planet, dirender dari shader yang sama dengan planet di layar. Klik berarti terbang ke sana. Tautan `#mars` dan seterusnya berfungsi, termasuk tanpa JavaScript.
- **Transit.** Bumi ke Mars melewati Bulan. Mars ke Saturnus melewati sabuk asteroid. Saturnus ke TRAPPIST-1e: bintang memanjang menjadi garis. Dua transit antargalaksi: galaksi tujuan tampak utuh di depan, membesar, kamera menembus intinya di tengah distorsi lensa, lalu langit berganti.
- **Penghitung umur cahaya.** Angka berjalan dalam skala logaritmik mengikuti posisi. Lebar hurufnya memuai mengikuti kecepatan kamera. Ini satu-satunya elemen tipografi yang bergerak.
- **Akhir.** Log perjalanan: tabel keenam cahaya, sumber data, dan tombol kembali ke Bumi.

## Batas

- Tidak ada backend, analitik, pelacak, atau aset dari CDN pihak ketiga.
- Target 60 fps pada laptop dengan GPU diskret. Kualitas turun otomatis pada perangkat lambat.
- `prefers-reduced-motion`: tanpa distorsi, tanpa garis bintang, kamera berpindah dengan potongan redup, tanpa putaran otomatis.
- Tanpa WebGL: semua isi tetap terbaca di atas latar warna.
- Tombol jeda gerak selalu tersedia (WCAG 2.2.2).

## Yang sengaja tidak dibuat

Suara, akun, CMS, terjemahan Inggris, data orbit waktu nyata.

## Kegagalan yang harus dihindari

- Planet cantik tetapi teks tidak terbaca.
- Ilustrasi disajikan sebagai foto. Penampakan dua planet kandidat adalah rekaan dan situs mengatakannya.
- Scroll dibajak sehingga pengguna kehilangan kendali.
