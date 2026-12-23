# Arsitektur

Vite + TypeScript + Three.js. Tanpa framework UI. Semua isi ada di HTML, dan WebGL adalah lapisan di belakangnya.

```
scroll ─► journey/progress ─► posisi u (0..5) ─► journey/path ─► kamera
                                   │                               │
                                   ├─► journey/lightTime ─► ui/counter
                                   ├─► ui/rail, ui/copy            ▼
                                   └─► scene/* (langit, planet, galaksi, asteroid) ─► scene/post
```

## Posisi `u`

Satu angka menggerakkan segalanya. Bilangan bulat berarti perhentian (`2` = Saturnus), pecahan berarti transit (`3.5` = tepat di inti Andromeda). Bilangan ini dihitung murni dari posisi scroll, jadi maju, mundur, dan lompat memakai jalur kode yang sama.

## Modul

| Berkas | Tanggung jawab |
|---|---|
| `src/content/stops.ts` | Data enam perhentian dan lima transit |
| `src/journey/progress.ts` | Scroll menjadi `u` dan sebaliknya |
| `src/journey/path.ts` | `u` menjadi posisi dan arah kamera |
| `src/journey/lightTime.ts` | `u` menjadi umur cahaya dan teks Indonesianya |
| `src/scene/noise.glsl.ts` | Fungsi noise bersama |
| `src/scene/planets.ts` | Shader dan mesh planet, cincin, atmosfer |
| `src/scene/earthMap.ts` | Garis pantai Natural Earth menjadi tekstur |
| `src/scene/sky.ts` | Nebula per perhentian, dipanggang ke cubemap |
| `src/scene/stars.ts` | Bintang dekat dan garis kecepatan |
| `src/scene/galaxy.ts` | Galaksi spiral partikel |
| `src/scene/asteroids.ts` | Sabuk dan asteroid lepas |
| `src/scene/post.ts` | Bloom, distorsi lensa, butiran |
| `src/scene/world.ts` | Merakit semuanya dan satu fungsi `render` |
| `src/ui/*` | Rel, penghitung, teks, putar planet, terbang |
| `src/main.ts` | Menyambungkan UI, scroll, dan dunia |

## Kinerja

- Planet yang tidak sedang dikunjungi disembunyikan, jadi paling banyak satu shader planet aktif.
- Noise dihitung sekali menjadi tekstur 3D 96x96x96; shader hanya membacanya. Sebelumnya setiap piksel menghitung ulang noise dan halaman butuh sekitar 12 detik sampai tampil pada mesin uji; sekarang 1,6 sampai 3 detik.
- Nebula dipanggang sekali ke cubemap.
- Rasio piksel turun bila rata-rata frame melebihi 22 ms (batas bawah 0,7 di desktop dan 1 di ponsel), lalu bloom dimatikan.
- Render berhenti saat tab tersembunyi atau saat log perjalanan menutupi kanvas.
