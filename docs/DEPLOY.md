# Deploy & Bermain dari HP — Little Us

Little Us bukan situs statis: game ini membutuhkan **server Node.js** yang menjalankan Express (REST API), Colyseus (WebSocket realtime), dan SQLite (`node:sqlite`). Karena itu **GitHub Pages tidak bisa dipakai** untuk menjalankan game-nya — GitHub Pages hanya menyajikan file statis. Repo GitHub dipakai sebagai sumber kode + pemicu deploy otomatis, sedangkan server-nya berjalan di hosting yang mendukung WebSocket dan disk lokal.

Konfigurasi siap pakai di repo ini: [`render.yaml`](../render.yaml) (Render Blueprint, paket gratis).

---

## 1. Deploy ke Render (disarankan, gratis)

Repo: `https://github.com/ilhambaihaqii/little-us-game` (branch `main`).

1. Buka <https://dashboard.render.com> lalu login memakai akun GitHub **ilhambaihaqii**.
2. Klik **New +** → **Blueprint**.
3. Pilih repo **little-us-game** (beri izin akses repo bila diminta). Render akan membaca `render.yaml`.
4. Klik **Apply / Deploy Blueprint**, lalu tunggu build selesai (±2–5 menit; build menjalankan `npm ci --include=dev && npm run build`).
5. Setelah status **Live**, buka URL yang tertera di dashboard, biasanya:
   `https://little-us-game.onrender.com` (jika nama itu sudah dipakai akun lain, Render memakai akhiran acak — lihat URL di dashboard).

Setiap `git push` ke branch `main` otomatis memicu deploy ulang.

### Yang diatur `render.yaml`

| Item | Nilai |
| --- | --- |
| Runtime / region / paket | Node `24.22.1`, `singapore`, `free` |
| Build | `npm ci --include=dev && npm run build` (packages → server → web) |
| Start | `npm start` → `node apps/server/dist/index.js` (menyajikan REST, WebSocket, dan web hasil build sekaligus di port dari env `PORT`) |
| Health check | `/api/health` |
| `JWT_SECRET` | dibuat acak oleh Render |
| `NODE_ENV` | `production` |
| `SEED_DEMO` | `"true"` (akun demo Bunga & Senja otomatis dibuat saat boot) |

Frontend hasil build memakai origin yang sama untuk REST (`/api`) dan WebSocket (`wss://<domain-render>`), jadi tidak perlu mengisi `VITE_API_URL` / `VITE_WS_URL`.

### Catatan paket gratis Render (penting)

- **Tidur setelah idle:** layanan gratis dihentikan setelah ±15 menit tanpa traffic. Saat dibuka lagi, permintaan pertama bisa terasa lambat (±30–60 detik) selagi instance dinyalakan.
- **Disk sementara (ephemeral):** file SQLite (`apps/server/data/little-us.sqlite`) dan upload hilang setiap restart/redeploy. Server otomatis membuat ulang database + data demo (Bunga, Senja, kode undangan `LOVE01`). Cocok untuk main-main; jangan dipakai menyimpan kenangan yang penting.
- **Ingin data permanen?** Upgrade web service ke paket berbayar, lalu:
  1. Tambahkan **Disk** di dashboard Render: mount path `/data` (mis. 1 GB).
  2. Tambahkan environment variable `DATA_DIR=/data`.
  3. (Opsional) Aktifkan `SEED_DEMO=false` bila ingin mulai dari database kosong.

---

## 2. Bermain dari HP

1. Buka URL Render (`https://...onrender.com`) di Chrome Android / Safari iOS. Jika baru dibuka setelah idle, tunggu ±1 menit lalu muat ulang.
2. Login dengan akun demo:
   - **Bunga** — `bunga@littleus.app` / `littleus123`
   - **Senja** — `senja@littleus.app` / `littleus123`
   - Atau daftar akun baru lalu gabung dunia dengan kode undangan `LOVE01`.
3. Di halaman **Dunia 3D**: gunakan **joystick kiri-bawah** untuk jalan, **seret layar** untuk memutar kamera, dan panel HUD kanan untuk chat, interaksi, emote, hewan, dan mini game.
4. Untuk bermain berdua: buka di dua perangkat dengan akun berbeda (mis. Bunga di HP, Senja di laptop). Satu dunia (`couple`) berisi maksimal 2 pemain online.
5. Kualitas grafis menyesuaikan perangkat mobile secara otomatis; bisa diubah di **Settings → Kualitas Grafis 3D** (pilih **Rendah** bila terasa berat).

> Karena memakai HTTPS, fitur yang butuh *secure context* (mikrofon voice note, clipboard) ikut aktif di HP.

---

## 3. Alternatif tanpa Render

**A. LAN (komputer + HP di Wi-Fi yang sama)**

```powershell
npm run build
npm start
# buka http://<IP-LAN-komputer>:2567 dari HP
```

Lihat [SETUP.md §6](./SETUP.md#6-bermain-dari-hp-android--perangkat-lain) untuk detailnya.

**B. Tunnel HTTPS dari komputer ini (tanpa akun hosting)**

```powershell
npm run build
npm start
# di terminal lain (butuh cloudflared):
cloudflared tunnel --url http://localhost:2567
```

Cloudflare akan memberi URL `https://....trycloudflare.com` yang bisa dibuka dari HP selama komputer menyala. Data tetap tersimpan lokal di `apps/server/data/` (tidak ikut ter-reset).

---

## 4. Menjalankan seperti di Render (uji lokal mode produksi)

```powershell
$env:NODE_ENV="production"; $env:JWT_SECRET="ganti-dengan-string-acak-panjang"; $env:SEED_DEMO="true"
npm run build
npm start
# http://localhost:2567
```

## 5. Pemecahan masalah singkat

| Gejala | Penyebab / solusi |
| --- | --- |
| Build Render gagal `Cannot find module ...` | Pastikan `package-lock.json` ikut ter-push (tidak di-ignore) dan build memakai `npm ci --include=dev`. |
| Halaman terbuka tapi dunia tidak tersambung | Pastikan URL yang dibuka `https://` dari Render (bukan `http://`), dan layanan sudah berstatus **Live**. Cek `/api/health`. |
| Login gagal setelah restart | Database gratis ter-reset; gunakan akun demo atau daftar ulang. |
| Pertama kali buka terasa lama | Instance gratis sedang bangun dari tidur; tunggu lalu muat ulang. |
