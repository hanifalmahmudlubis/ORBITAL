# ORBITAL

Website 3D yang membawa pengunjung dari orbit Bumi ke galaksi Pusaran. Semakin jauh Anda melihat, semakin tua cahayanya: tiap perhentian menunjukkan apa yang terjadi di Bumi ketika cahayanya berangkat.

- **Planet 3D yang bisa diputar** dengan seretan, tombol, atau tombol panah.
- **Kamera mengikuti scroll** di sepanjang enam perhentian.
- **Asteroid dan bintang bergerak**, termasuk sabuk asteroid antara Mars dan Saturnus.
- **Planet sebagai navigasi**: rel berbentuk orbit berisi planet yang dirender dari shader yang sama.
- **Dua transisi antargalaksi**, menembus inti Andromeda dan Pusaran.

## Menjalankan

Butuh Node.js 22.12 atau lebih baru.

```sh
npm install
npm run dev      # server pengembangan
npm test         # tes logika perjalanan
npm run build    # hasil produksi di dist/
```

## Dokumen

| Berkas | Isi |
|---|---|
| [Dokumen desain](docs/superpowers/specs/2026-12-23-orbital-design.md) | Gagasan, perilaku, dan batas |
| [Rencana kerja](docs/superpowers/plans/2026-12-23-orbital.md) | Tugas dan pemeriksaannya |
| [Design system](design-system/orbital/MASTER.md) | Warna, huruf, tata letak, gerak |
| [Isi dan sumber](docs/CONTENT.md) | Asal setiap fakta |
| [Arsitektur](docs/ARCHITECTURE.md) | Modul dan aliran data |

## Teknologi

Vite, TypeScript, dan Three.js, dengan shader buatan sendiri untuk semua planet. Garis pantai Bumi memakai Natural Earth (domain publik). Huruf Anybody dan Instrument Sans berlisensi OFL.

PA-99-N2 b dan M51-ULS-1b masih kandidat planet, dan penampakannya di sini rekaan.
