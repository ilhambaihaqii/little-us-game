# Little Us 💗

> **A little world, made for two.** — Simulasi kehidupan pasangan 3D bergaya *cozy* yang bisa dimainkan berdua secara real-time dari perangkat berbeda.

Little Us adalah game web 3D di mana dua orang (pasangan) memiliki dunia kecil bersama: rumah pastel dengan enam ruangan + balkon dan taman, karakter chibi yang bisa dikustomisasi, hewan peliharaan lucu, tiga mini game real-time, kenangan yang bisa diwujudkan menjadi objek 3D, dan **koleksi hadiah nyata** dengan model 3D yang bisa dikustomisasi, dipajang, atau dipakai sebagai aksesori.

Semua UI berbahasa Indonesia. Semua model 3D dibuat **prosedural dengan Three.js** (tanpa aset eksternal), sehingga ringan dan cepat dimuat. Visual dunia & karakter sudah di-overhaul (dekorasi taman lebih kaya, rumah & interior detail, karakter chibi dengan wajah/rambut/outfit baru, animasi lebih halus, siklus siang–malam, dan pengaturan kualitas grafis **Rendah / Sedang / Tinggi**). Pipeline untuk memasukkan model **GLB ber-rig** berlisensi legal sudah tersedia di `apps/web/src/game/assets/` — lihat [catatan jujur](#-catatan-visual--aset) di bawah.

---

## ✨ Fitur Utama

| Area | Yang bisa dilakukan |
| --- | --- |
| **Akun & Dunia Berdua** | Daftar/masuk, buat dunia bersama, bagikan kode undangan (maks. 2 anggota aktif), status online/offline pasangan, reconnect otomatis. |
| **Character Creator** | Tipe tubuh, warna kulit, bentuk & warna mata, 7 gaya rambut (pendek, bob, panjang, kuncir dua, sanggul, bergelombang, kuncir kuda), warna rambut, 9 atasan (sweater, hoodie, kaos, dress, cardigan, overall, piyama, musim panas, musim dingin), bawahan, sepatu, aksesori (kacamata, pita, headphone, bunga, topi), ekspresi, dan 6 *couple outfit*. Pratinjau 3D real-time dengan 14 animasi. |
| **Dunia 3D (Game World)** | Berjalan (WASD / joystick virtual), berlari, berbalik, lompat, kamera *follow* halus dengan zoom/rotasi + tabrakan dinding, preset kamera, emote, chat, **panel Aksi** (lompat, lambai, menari, senang, sedih, tidur, interaksi), interaksi berdua (lambai, peluk, gandengan, dansa, duduk bersama, jalan bersama, cium, ikuti) dengan **persetujuan pasangan**, siklus siang–malam otomatis, dan dekorasi taman/rumah yang lebih detail. |
| **Shared Home & House Editor** | Ruang Tengah, Kamar Tidur, Dapur, Kamar Mandi, Balkon, Taman, dan Memory Room. Beli furnitur dengan koin bersama, geser, putar, warnai, simpan/lepas — semua tersinkron real-time. |
| **Pet Collection** | Adopsi kucing, anjing, atau kelinci; beri makan, main, belai, mandikan, ajak jalan, suruh ikuti; ganti nama, warna, dan aksesori. |
| **Mini Games (2 pemain)** | 🎣 **Fishing Together**, 🃏 **Memory Match** (bergiliran), 🌷 **Garden Together** (tanam, siram, panen). Semua state tersinkron di server. |
| **Memories** | Foto, video, voice note (rekam langsung dari mikrofon atau unggah), surat/cerita, tanggal, lokasi, mood; komentar & reaksi; **Gallery**, **Timeline**, pengingat tahunan. |
| **Memory Garden & Memory Room** | Ubah kenangan menjadi pohon, air mancur, bunga, bangku, kotak surat, monumen, atau bingkai foto 3D. Menghapus objek 3D **tidak pernah** menghapus kenangan asli & medianya. |
| **Real Gift Collection** | Tambah hadiah nyata **tanpa persetujuan pasangan** — langsung terlihat berdua. Katalog 14 model 3D, kustomisasi warna/pita/aksesori/charm/ukiran/ukuran, foto hadiah asli, **Wearable** (dipakai karakter) & **Display** (dipajang di dunia). Kepemilikan terpisah dari pajangan. |
| **Settings** | Profil, nama dunia, tanggal anniversary & "bersama sejak", kode undangan, tema, cuaca, gaya taman, warna lantai & dinding, dan **Kualitas Grafis 3D** (Rendah / Sedang / Tinggi / Otomatis, tersimpan per perangkat). |

Contoh data demo sudah termasuk hadiah **"Our First Teddy Bear"** (18 Desember 2026, model Teddy Bear, warna *Soft Pink*, pita *Heart Ribbon*).

### 🎨 Catatan Visual & Aset

- **Yang sudah aktif:** dekorasi dunia baru (`WorldDecor.ts`: jalan batu hati melengkung, gazebo, area bermain, 6 tiang lampu taman, bangku, air mancur, kolam ikan, batu, rumput & bunga liar ber-*instancing* dengan ayunan angin, pagar & gerbang, dekorasi eksterior rumah, balkon, built-in interior, kunang-kunang malam), karakter prosedural baru (wajah lembut, mata berhighlight, blush, alis, rambut berlayer, lipatan pakaian, sepatu detail, aksesori), animasi prosedural lengkap (`idle/walk/run/sit/wave/dance/hug/hold_hands/kiss/follow/jump/happy/sad/sleep/interact`) dengan fase langkah yang tersinkron ke kecepatan gerak, siklus siang–malam 6 menit + cuaca, dan 3 tingkat kualitas grafis.
- **Rig karakter bersifat prosedural (segmented rig), bukan skeletal skinning GLB.** Belum ada model GLB/GLTF ber-rig yang dibundel karena tidak tersedia aset berlisensi legal di lingkungan pengembangan dan Blender tidak terpasang. Sebagai gantinya, `apps/web/src/game/assets/AssetManager.ts` + `README.md` menyediakan pipeline siap pakai (lazy `GLTFLoader`, cache, `SkeletonUtils.clone`, pemetaan nama clip) untuk menaruh GLB ber-rig di `apps/web/public/assets/models/` dan mendaftarkannya di `RIGGED_MODELS` tanpa membongkar arsitektur.

---

## 🧱 Teknologi

- **Frontend:** React 19 + TypeScript + Vite 8 + Three.js 0.180 + Zustand + React Router 7 + lucide-react (CSS murni buatan sendiri, tanpa framework CSS).
- **Realtime:** Colyseus 0.16 (`@colyseus/core`, `@colyseus/ws-transport`, `@colyseus/schema`) di server, `colyseus.js` di klien — WebSocket state sync + pesan room.
- **Backend REST:** Node.js + Express 4 + JWT + bcrypt + Zod + Multer.
- **Penyimpanan lokal (mode default, tanpa konfigurasi):** SQLite bawaan Node (`node:sqlite`) + folder uploads privat dengan **HMAC signed URL** yang kedaluwarsa.
- **Supabase (artefak produksi):** skema PostgreSQL lengkap, **Row Level Security**, fungsi RPC, dan kebijakan Storage privat di folder [`supabase/`](./supabase). Lihat [docs/SUPABASE.md](./docs/SUPABASE.md).
- **Monorepo npm workspaces:**

```
little-us-game/
├─ apps/
│  ├─ server/               # Express REST + Colyseus WorldRoom + SQLite + static hosting
│  │  ├─ src/
│  │  │  ├─ routes/         # auth, couple, character, world, pets, memories, gifts, media
│  │  │  ├─ rooms/          # WorldRoom (Colyseus)
│  │  │  ├─ schemas/        # WorldState (@colyseus/schema)
│  │  │  ├─ systems/        # Movement, Fishing, Garden, MemoryMatch
│  │  │  ├─ middleware/     # auth JWT
│  │  │  ├─ db.ts, store.ts, seed.ts, media.ts, config.ts, index.ts
│  │  ├─ scripts/smoke.mjs  # uji asap REST + realtime (45+ pemeriksaan)
│  │  └─ data/              # SQLite + uploads (dibuat otomatis)
│  └─ web/                  # React + Vite + Three.js
│     └─ src/
│        ├─ pages/          # Landing, Login, Register, Dashboard, CharacterCreator, World, HouseEditor,
│        │                  # SharedHome, PetCollection, MiniGames, Memories*, Gifts*, Settings
│        ├─ components/     # ui, AppShell, Modal, ThreePreview, world/*, memories/*, gifts/*
│        ├─ game/           # characters, pets, gifts, memories, furniture, world, previews
│        ├─ stores/         # authStore, worldStore, toastStore
│        ├─ services/       # api.ts (REST client)
│        └─ styles/         # global.css (design system pastel)
├─ packages/
│  ├─ types/                # @little-us/types — tipe domain bersama
│  └─ shared/               # @little-us/shared — palet, katalog, zona dunia, helper
├─ supabase/
│  ├─ migrations/0001_schema.sql
│  ├─ migrations/0002_rls.sql
│  ├─ migrations/0003_functions.sql
│  └─ seed.sql
└─ docs/                    # SETUP, ARCHITECTURE, SECURITY, SUPABASE, GAMEPLAY
```

---

## 🚀 Menjalankan Cepat (mode lokal, tanpa Supabase/Docker)

Prasyarat: **Node.js ≥ 22.12** (diuji di Node 24.22.1) dan npm.

```powershell
cd little-us-game
npm install                # sekali saja
npm run build              # build packages + server + web (produksi)
npm start                  # server di http://localhost:2567 (menyajikan API + web hasil build)
```

Buka **http://localhost:2567** di browser desktop atau Android. Untuk pengujian dua perangkat, buka `http://<IP-LAN-komputer>:2567` dari HP yang terhubung ke Wi-Fi yang sama (lihat [docs/SETUP.md](./docs/SETUP.md#bermain-dari-hp-android--perangkat-lain)).

**Mau dimainkan dari HP lewat internet (HTTPS)?** Deploy ke Render memakai `render.yaml` yang sudah tersedia — ikuti [docs/DEPLOY.md](./docs/DEPLOY.md). (GitHub Pages tidak bisa dipakai karena game butuh server Node + WebSocket.)

Mode pengembangan dengan hot-reload:

```powershell
npm run dev                # server (tsx watch, :2567) + web (Vite, http://localhost:5173)
```

Perintah lain:

| Perintah | Fungsi |
| --- | --- |
| `npm run dev:server` / `npm run dev:web` | Menjalankan server / web saja |
| `npm run build:packages` | Build `@little-us/types` & `@little-us/shared` |
| `npm run typecheck` | Typecheck seluruh workspace |
| `npm run seed` | Menanam ulang data demo (tanpa menghapus data lain) |
| `npm run reset` | **Menghapus** database & uploads lalu menanam data demo segar |
| `node apps/server/scripts/smoke.mjs` | Uji asap REST + realtime terhadap server yang berjalan |

> Di PowerShell, jika `npm` terblokir kebijakan eksekusi skrip, gunakan `npm.cmd` atau `cmd /c "npm run ..."`.

### Akun Demo

Data demo otomatis dibuat saat boot pertama (matikan dengan `SEED_DEMO=false`):

| Peran | Email | Password |
| --- | --- | --- |
| Ilham (pasangan) | `ilham@littleus.app` | `littleus123` |
| Biyaa (pembuat dunia) | `biyaa@littleus.app` | `littleus123` |

Kode undangan dunia demo: **`LOVE01`**. Untuk mencoba alur undangan, daftar akun baru lalu masukkan kode tersebut di Dashboard (atau buat dunia baru dan bagikan kode 6 karakternya).

---

## 🎮 Kontrol Singkat

| Aksi | Desktop | Android / Sentuh |
| --- | --- | --- |
| Jalan | `W A S D` / panah | Joystick virtual kiri-bawah |
| Lari | `Shift` + jalan | Dorong joystick penuh |
| Kamera | Seret mouse (tahan) / scroll zoom | Seret di area dunia (satu jari) + cubit dua jari |
| Ganti kamera | Tombol HUD (Dunia, Ikuti, Dekat, Atas) | Tombol HUD |
| Aksi solo | Panel 🎭 **Aksi** di HUD, atau `Spasi` lompat · `Q` lambai · `E` interaksi · `H` senang · `J` sedih · `Z` tidur | Panel 🎭 **Aksi** di HUD |
| Emote | Panel 😊 di HUD | Panel 😊 di HUD |
| Chat / Interaksi / Pet / Mini game | Panel HUD kanan | Panel HUD kanan |
| Kualitas grafis 3D | Settings → **Kualitas Grafis 3D** (Rendah / Sedang / Tinggi / Otomatis) | Settings → **Kualitas Grafis 3D** |
| Mode House Editor | `?mode=editor` atau tombol di HUD | Tombol Edit di HUD |

Panduan lengkap ada di [docs/GAMEPLAY.md](./docs/GAMEPLAY.md).

---

## 🔐 Keamanan & Privasi (ringkas)

- Setiap request REST dan koneksi WebSocket diverifikasi JWT lalu dicek keanggotaan couple di server — data dunia hanya bisa diakses dua anggota couple tersebut.
- Validasi input ketat (Zod/helper `cleanText`, batas panjang, clamp koordinat, batas ukuran & tipe file).
- Media (foto/video/voice note/foto hadiah) disimpan **privat** dan hanya dilayani lewat URL bertanda tangan HMAC yang kedaluwarsa (`/api/media/:scope/:id?exp=...&sig=...`).
- Aksi yang butuh persetujuan (peluk, cium, dansa, dll.) memakai handshake `interaction:request` → `interaction:respond` dengan validasi target harus pasangan di room yang sama.
- Detail skema RLS, kebijakan Storage, dan model ancaman: [docs/SECURITY.md](./docs/SECURITY.md).

> **Catatan transparansi:** agar proyek bisa langsung dijalankan tanpa akun cloud, backend default berjalan **lokal** (Express + Colyseus + SQLite + penyimpanan file privat). Artefak Supabase (skema, RLS, RPC, Storage, seed) tersedia lengkap dan siap dipakai untuk deployment produksi sesuai [docs/SUPABASE.md](./docs/SUPABASE.md).

---

## 📚 Dokumentasi

- [docs/SETUP.md](./docs/SETUP.md) — instalasi, konfigurasi `.env`, menjalankan, bermain dari HP Android, troubleshooting.
- [docs/DEPLOY.md](./docs/DEPLOY.md) — deploy ke Render lewat GitHub, catatan paket gratis, dan bermain dari HP via HTTPS.
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — struktur monorepo, alur data, protokol Colyseus, sistem 3D, performa.
- [docs/SECURITY.md](./docs/SECURITY.md) — autentikasi, otorisasi per-couple, RLS, storage privat, validasi.
- [docs/SUPABASE.md](./docs/SUPABASE.md) — menerapkan migrasi, RLS, RPC, Storage, dan catatan integrasi.
- [docs/GAMEPLAY.md](./docs/GAMEPLAY.md) — panduan bermain lengkap & kontrol.
