# ORBITAL: design system

Sumber: UI/UX Pro Max (gaya *3D & Hyperrealism*, panduan stack `threejs`, aturan UX `Reduced Motion`, `Motion Sensitivity`, `Dragging Movements`) dan prinsip skill frontend-design.

Rekomendasi otomatis `--design-system` untuk brief ini adalah Brutalism dengan Cinzel + Josefin Sans, yang berasal dari profil real estat. Rekomendasi itu ditolak karena tidak berhubungan dengan subjek. Palet dan huruf di bawah disusun sendiri.

## Prinsip

1. **Langit punya warna.** Hitam bukan latar bawaan. Tiap perhentian punya warna langit sendiri, seperti astrofotografi warna palsu.
2. **Satu keberanian.** Penghitung umur cahaya dengan huruf yang memuai mengikuti kecepatan. Selebihnya tenang.
3. **Planet adalah antarmuka.** Tidak ada kartu, panel kaca, atau ikon planet datar.
4. **Struktur berarti informasi.** Tidak ada label huruf kapital berjarak, nomor hiasan, atau garis dekoratif.

## Warna

| Token | Hex | Peran |
|---|---|---|
| `--starlight` | `#F2F5FF` | teks utama, tombol |
| `--dust` | `#C3CAE0` | teks pendukung |
| `--ink` | `#0A1030` | teks di atas tombol terang |

| Perhentian | `--sky` | `--accent` |
|---|---|---|
| Bumi | `#0B1640` | `#8FD0FF` |
| Mars | `#34131A` | `#FFA873` |
| Saturnus | `#2A2210` | `#F4D88F` |
| TRAPPIST-1e | `#360D17` | `#FF9A8A` |
| PA-99-N2 b | `#062F33` | `#7FE8D6` |
| M51-ULS-1b | `#210F48` | `#C9B0FF` |

`--accent` hanya dipakai untuk posisi aktif pada rel, cincin fokus, dan tautan. Teks isi selalu `--starlight` atau `--dust`, kontras minimal 7:1 terhadap semua `--sky`.

## Tipografi

- **Anybody** (variabel, sumbu lebar 50 sampai 150): judul dan penghitung. Dipilih karena sumbu lebarnya bisa menggambarkan kecepatan.
- **Instrument Sans**: isi, tombol, tabel.

| Peran | Ukuran | Lebar / tebal |
|---|---|---|
| h1 | `clamp(2.25rem, 5.2vw, 4.75rem)` | 100 / 700 |
| h2 | `clamp(2.25rem, 5vw, 4.5rem)` | 110 / 700 |
| Penghitung | `clamp(1.75rem, 4vw, 3.5rem)` | 75 sampai 150 / 600 |
| Isi | `1.0625rem`, tinggi baris 1.6, maksimal 46 karakter | 400 |

## Tata letak

Desktop: teks rata kiri, planet di kanan.

```
ORBITAL                                  Log perjalanan  Jeda gerak
|
| Mars                                          .-""-.
| Kalimat tentang Bumi saat itu               /        \
| Fakta                                       \        /
|                                               '-..-'
| Umur cahaya di depan Anda                      _.-o-O-o-._
| 12,5 menit                                  o-'           '-o
```

Seluler: planet di atas, teks di bawah, rel menempel di tepi bawah.

```
ORBITAL            [jeda]
12,5 menit
        ( planet )
Mars
Kalimat tentang Bumi
o  o  O  o  o  o
```

## Gerak

| Gerak | Nilai |
|---|---|
| Penghalusan kamera | eksponensial, laju 5 per detik |
| Terbang lewat rel | 1,6 sampai 6 detik menurut jumlah transit |
| Teks muncul/hilang | mengikuti posisi scroll, bukan animasi waktu |
| Hover/tekan | 180 ms |

Mode gerak dikurangi: tanpa distorsi, garis bintang, dan putaran otomatis; perpindahan berupa potongan redup.

## Sentuhan dan aksesibilitas

- Target sentuh minimal 44x44 px.
- Cincin fokus 2 px `--accent`, jarak 3 px.
- Setiap gestur seret punya tombol dan tombol panah.
- Kanvas punya nama aksesibel yang menyebut planet saat ini.
- Rasio piksel maksimal 2, lalu turun otomatis.
