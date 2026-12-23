# Panduan Instalasi & Menjalankan — Little Us

## 1. Prasyarat

| Kebutuhan | Versi yang diuji | Catatan |
| --- | --- | --- |
| Node.js | 24.22.1 (minimal 22.12) | Server memakai modul bawaan `node:sqlite`, tersedia sejak Node 22.5+ |
| npm | 12.2.1 (minimal 10) | npm workspaces |
| Browser | Chrome/Edge/Firefox/Safari modern, Chrome Android | Butuh WebGL2 untuk dunia 3D |
| (Opsional) Supabase | — | Hanya untuk deployment produksi; mode lokal tidak memerlukannya |
| (Opsional) Blender | — | Tidak diperlukan: semua model dibuat prosedural di Three.js. Blender hanya dibutuhkan jika ingin mengekspor model GLB ber-rig sendiri untuk pipeline `AssetManager` (lihat [`apps/web/src/game/assets/README.md`](../apps/web/src/game/assets/README.md)) |

Tidak dibutuhkan Docker, database eksternal, maupun aset gambar/3D dari internet.

> **Tip performa:** di laptop lama (mis. RAM 4 GB / GPU terintegrasi), buka **Settings → Kualitas Grafis 3D → Rendah atau Sedang**. Game mendeteksi perangkat secara otomatis (mobile / core ≤ 2 / RAM ≤ 2 GB → Rendah; core ≥ 8 & RAM ≥ 8 GB → Tinggi; lainnya Sedang), dan pilihan manual langsung tersimpan di perangkat tersebut.

> **PowerShell:** jika menjalankan `npm` memunculkan error `npm.ps1 cannot be loaded because running scripts is disabled`, gunakan `npm.cmd` atau `cmd /c "npm run ..."`.

## 2. Instalasi

```powershell
cd little-us-game
npm install
```

Jika Anda menemui error native binding Vite 8 di Windows (`Cannot find native binding ... @rolldown/binding-win32-x64-msvc`), pasang binding opsionalnya secara eksplisit:

```powershell
npm install -D -w @little-us/web @rolldown/binding-win32-x64-msvc@1.5.1
```

## 3. Menjalankan

### A. Mode produksi lokal (satu port, disarankan untuk bermain berdua)

```powershell
npm run build     # build packages -> server -> web (Vite ke apps/web/dist)
npm start         # http://localhost:2567
```

Server Express menyajikan:
- REST API di `/api/*`
- WebSocket Colyseus di `/colyseus` (otomatis di origin yang sama dengan port server)
- Aplikasi web hasil build di `/` (fallback SPA untuk semua rute)

Database SQLite dan file upload berada di `apps/server/data/` (dibuat otomatis; default `little-us.sqlite` + `uploads/`).

### B. Mode pengembangan (hot reload)

```powershell
npm run dev
```

- Server: `tsx watch src/index.ts` di **http://localhost:2567**
- Web: Vite di **http://localhost:5173** dengan proxy `/api` dan `/uploads` ke server. Klien Colyseus terhubung langsung ke `ws://localhost:2567`.

Di Windows, `concurrently` menjalankan kedua proses dalam satu terminal (`-k` mematikan keduanya bila salah satu berhenti).

### C. Menjalankan server saja (tanpa build ulang web)

```powershell
npm run dev:server
# atau setelah build:
node apps/server/dist/index.js
```

## 4. Konfigurasi `.env` (opsional)

Semua pengaturan punya default yang aman untuk pengembangan. Salin `.env.example` menjadi `.env` di root monorepo atau `apps/server/.env` bila perlu mengubahnya.

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `PORT` | `2567` | Port HTTP + WebSocket server |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Origin frontend yang diizinkan CORS |
| `ALLOWED_ORIGINS` | kosong | Daftar origin tambahan dipisah koma (mis. `https://littleus.example.com`) |
| `JWT_SECRET` | dev secret | **Ganti di produksi** dengan string acak panjang |
| `DATA_DIR` | `data` (relatif ke `apps/server`) | Lokasi SQLite + uploads |
| `SEED_DEMO` | `true` | `false` untuk menonaktifkan pembuatan akun demo saat boot |
| `NODE_ENV` | — | `production` memperketat CORS (hanya origin yang diizinkan) |
| `VITE_API_URL` / `VITE_WS_URL` | kosong | Arahkan frontend ke API/WS di host lain (mis. server terpisah). Kosong = origin yang sama / proxy Vite |

Contoh `.env` produksi:

```env
PORT=2567
NODE_ENV=production
CLIENT_ORIGIN=https://littleus.example.com
ALLOWED_ORIGINS=https://www.littleus.example.com
JWT_SECRET=ganti-dengan-string-acak-minimal-48-karakter
SEED_DEMO=false
```

## 5. Data Demo & Reset

Saat boot pertama (database kosong) dan `SEED_DEMO` tidak `false`, server membuat:

- Akun **Bunga** (`bunga@littleus.app` / `littleus123`) dan **Senja** (`senja@littleus.app` / `littleus123`).
- Dunia **"Bunga & Senja"**, kode undangan **`LOVE01`**, 940 koin bersama, karakter dengan couple outfit, furnitur awal terpasang di seluruh ruangan.
- 3 hewan: **Mochi** (kucing), **Biscuit** (anjing), **Snow** (kelinci).
- 4 kenangan dengan foto contoh (PNG dibuat prosedural), komentar, reaksi, serta objek 3D di Memory Garden dan Memory Room.
- Koleksi hadiah berisi antara lain **"Our First Teddy Bear"** (2026-12-18, model Teddy Bear, warna Soft Pink, pita Heart Ribbon) yang sudah dipajang di Gift Display Room, kalung yang dipakai Bunga, dan gelang yang dipakai Senja.

```powershell
npm run seed      # memastikan data demo ada (idempoten, tidak menghapus data lain)
npm run reset     # HAPUS database + uploads lalu buat ulang data demo segar
```

Untuk start bersih tanpa akun demo: set `SEED_DEMO=false` lalu `npm run reset` (atau hapus folder `apps/server/data`).

## 6. Bermain dari HP Android / Perangkat Lain

1. Pastikan komputer dan HP terhubung ke **Wi-Fi yang sama**.
2. Jalankan server dalam mode produksi lokal: `npm run build` lalu `npm start` (server mendengarkan di semua antarmuka `0.0.0.0`).
3. Cari IP LAN komputer:
   ```powershell
   ipconfig | Select-String "IPv4"
   # contoh: 192.168.1.12
   ```
4. Buka `http://192.168.1.12:2567` di Chrome Android (atau perangkat kedua).
5. Jika tidak bisa dibuka, izinkan Node.js melewati Windows Firewall untuk jaringan *Private* (Windows akan menampilkan dialog saat pertama kali server dijalankan) atau tambahkan aturan inbound TCP port 2567.
6. Login sebagai akun berbeda di tiap perangkat (mis. Bunga di desktop, Senja di HP) — atau daftar akun baru dan gabung dengan kode undangan.

> Microphone untuk voice note dan clipboard untuk menyalin kode undangan membutuhkan *secure context*. Di `http://localhost` keduanya aktif; dari HP via `http://192.168.x.x` browser mungkin membatasi mic/clipboard. Voice note tetap bisa diunggah sebagai file audio; kode undangan bisa disalin manual. Untuk produksi, sajikan lewat HTTPS (reverse proxy seperti Caddy/Nginx atau hosting platform).

Mode pengembangan dari HP: jalankan `npm run dev` lalu buka `http://<IP-LAN>:5173`. Vite sudah di-set `host: 0.0.0.0`; pastikan `VITE_WS_URL=ws://<IP-LAN>:2567` bila klien tidak otomatis memakai host halaman.

## 7. Uji Asap (Smoke Test)

Dengan server berjalan di port default:

```powershell
node apps/server/scripts/smoke.mjs
```

Skrip ini menguji alur REST dan realtime (auth, couple, karakter, dunia, furnitur, pets, memori + upload media bertanda tangan, hadiah + penempatan + wearable, Colyseus join/sync/interaksi/minigame). Untuk server di alamat lain: `BASE=http://host:2567 node apps/server/scripts/smoke.mjs` (di PowerShell: `$env:BASE="http://host:2567"; node apps/server/scripts/smoke.mjs`). Alamat WebSocket otomatis mengikuti `BASE`; timpa dengan `WS=ws://host:2567` bila perlu.

## 8. Typecheck & Build

```powershell
npm run typecheck     # build packages lalu tsc --noEmit untuk server & web
npm run build         # build produksi lengkap
```

## 9. Troubleshooting

| Gejala | Solusi |
| --- | --- |
| `Cannot find native binding` saat `vite build` | `npm install -D -w @little-us/web @rolldown/binding-win32-x64-msvc@1.5.1` (atau hapus `node_modules` + `package-lock.json`, lalu `npm install` ulang) |
| `EALLOWGIT` saat `npm install` | Jangan pasang paket meta `colyseus` (menarik `uWebSockets.js` dari git). Proyek ini hanya memakai `@colyseus/core`, `@colyseus/ws-transport`, `@colyseus/schema` |
| Layar 3D hitam / kosong | Pastikan WebGL2 aktif (chrome://gpu). Coba matikan akselerasi perangkat keras yang bermasalah atau perbarui driver/Chrome |
| Dunia 3D terasa berat / patah-patah | Buka **Settings → Kualitas Grafis 3D** lalu pilih **Rendah** (bayangan mati, DPR 1×, rumput/bunga/partikel lebih sedikit). Tutup tab lain yang memakai WebGL |
| Ingin mulai dari pengaturan kualitas otomatis | Settings → Kualitas Grafis 3D → **Otomatis** (menghapus `littleus.graphicsQuality` dari localStorage) |
| Pasangan tidak terlihat online | Pastikan keduanya tergabung di couple yang sama, membuka halaman Dunia 3D/Mini Games, dan server dapat dijangkau (cek firewall / `VITE_WS_URL`) |
| Upload gagal 413 | Batas ukuran: media 25 MB, audio 15 MB, foto hadiah 10 MB |
| Suara voice note tidak terekam | Browser butuh izin mikrofon & HTTPS/localhost. Alternatif: unggah file audio |
| Port 2567 terpakai | Ubah `PORT` di `.env` atau hentikan proses lain (`Get-NetTCPConnection -LocalPort 2567`) |
| Ingin mulai dari nol | `npm run reset` (menghapus semua data lokal) |
