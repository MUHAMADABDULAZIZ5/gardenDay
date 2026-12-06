# Kebun Pakar 3D

Simulasi perkebunan 3D berbasis Three.js dan sistem pakar untuk mendiagnosa penyakit tanaman.

## Persyaratan

- Node.js 18 atau lebih baru
- npm

## Menjalankan

```powershell
npm install
npm run dev
```

Buka alamat yang ditampilkan Vite, biasanya `http://localhost:5173`.

## Perintah

```powershell
npm run build
npm run preview
npm test
```

## Deploy ke Vercel

1. Push proyek ke repository Git dan impor repository tersebut dari Vercel.
2. Pilih preset **Vite** dan pastikan **Root Directory** menunjuk ke folder proyek ini.
3. Gunakan `npm run build` sebagai **Build Command** dan `dist` sebagai **Output Directory**.
4. Deploy tanpa environment variables tambahan. Model, backsound, dan ikon sudah disajikan dari `public/`.

Tidak diperlukan `vercel.json` khusus untuk aplikasi satu halaman ini.

## Kontrol

- `WASD` atau tombol panah: Gerakkan petani
- `E` atau `Space`: Aksi konteks
- Klik petak: Berinteraksi dengan petak
- `1-8`: Pilih alat
- Klik kanan + seret: Putar kamera
- Layar sentuh: gunakan joystick, tombol Aksi, dan seret area kosong untuk memutar kamera

Panduan bermain muncul otomatis saat pertama kali bermain dan dapat dibuka kembali dari menu. Tombol suara ON/OFF dan pengaturan volume musik latar serta efek suara tersedia di menu Pengaturan; preferensi audio disimpan di perangkat.

## Fitur

- Dunia pertanian 3D
- Pemilihan bibit, penyiraman, pemupukan, dan panen
- Diagnosa forward/backward chaining dengan Certainty Factor
- Penyakit dan rekomendasi pengobatan
- Toko bibit, obat, dan pasar panen
- Lima misi utama dengan bonus tamat 150 G, lalu tiga misi harian berulang setiap pergantian hari
- Misi utama memberi total 275 G; setiap misi harian memberi 15–20 G
- Penyimpanan progres otomatis melalui `localStorage`
- Panduan interaktif, petunjuk kondisi petak, dan kontrol ramah layar sentuh
- Model alat GLB hasil ekspor Blender di `public/models/held_*.glb`

## Audio

- Backsound: `public/audio/spring-valley.mp3`
- SFX sintetis: langkah kaki bertekstur, cangkul, tanam, siram, panen, diagnosa, pengobatan, pangkas, transaksi, ternak, pergantian hari, dan kesalahan
- Suara ON/OFF serta volume musik dan SFX tersedia melalui menu Pengaturan
