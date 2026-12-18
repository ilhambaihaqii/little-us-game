# Little Us 💗

> **A little world, made for two.** — Simulasi kehidupan pasangan 3D bergaya *cozy* yang bisa dimainkan berdua secara real-time dari perangkat berbeda.

Little Us adalah game web 3D di mana dua orang (pasangan) memiliki dunia kecil bersama: rumah pastel dengan enam ruangan + balkon dan taman, karakter chibi yang bisa dikustomisasi, hewan peliharaan lucu, tiga mini game real-time, kenangan yang bisa diwujudkan menjadi objek 3D, dan **koleksi hadiah nyata** dengan model 3D yang bisa dikustomisasi, dipajang, atau dipakai sebagai aksesori.

Semua UI berbahasa Indonesia. Semua model 3D dibuat **prosedural dengan Three.js** (tanpa aset eksternal), sehingga ringan dan cepat dimuat.

---

## ✨ Fitur Utama

| Area | Yang bisa dilakukan |
| --- | --- |
| **Akun & Dunia Berdua** | Daftar/masuk, buat dunia bersama, bagikan kode undangan (maks. 2 anggota aktif), status online/offline pasangan, reconnect otomatis. |
| **Character Creator** | Tipe tubuh, warna kulit, bentuk & warna mata, gaya & warna rambut, atasan, bawahan, sepatu, aksesori, ekspresi, dan *couple outfit*. Pratinjau 3D real-time. |
| **Dunia 3D (Game World)** | Berjalan (WASD / joystick virtual), berlari, kamera mouse/sentuh, preset kamera, emote, chat, interaksi berdua (lambai, peluk, gandengan, dansa, duduk bersama, jalan bersama, cium, ikuti) dengan **persetujuan pasangan**. |
| **Shared Home & House Editor** | Ruang Tengah, Kamar Tidur, Dapur, Kamar Mandi, Balkon, Taman, dan Memory Room. Beli furnitur dengan koin bersama, geser, putar, warnai, simpan/lepas — semua tersinkron real-time. |
| **Pet Collection** | Adopsi kucing, anjing, atau kelinci; beri makan, main, belai, mandikan, ajak jalan, suruh ikuti; ganti nama, warna, dan aksesori. |
| **Mini Games (2 pemain)** | 🎣 **Fishing Together**, 🃏 **Memory Match** (bergiliran), 🌷 **Garden Together** (tanam, siram, panen). Semua state tersinkron di server. |
| **Memories** | Foto, video, voice note (rekam langsung dari mikrofon atau unggah), surat/cerita, tanggal, lokasi, mood; komentar & reaksi; **Gallery**, **Timeline**, pengingat tahunan. |
| **Memory Garden & Memory Room** | Ubah kenangan menjadi pohon, air mancur, bunga, bangku, kotak surat, monumen, atau bingkai foto 3D. Menghapus objek 3D **tidak pernah** menghapus kenangan asli & medianya. |
| **Real Gift Collection** | Tambah hadiah nyata **tanpa persetujuan pasangan** — langsung terlihat berdua. Katalog 14 model 3D, kustomisasi warna/pita/aksesori/charm/ukiran/ukuran, foto hadiah asli, **Wearable** (dipakai karakter) & **Display** (dipajang di dunia). Kepemilikan terpisah dari pajangan. |
| **Settings** | Profil, nama dunia, tanggal anniversary & "bersama sejak", kode undangan, tema, cuaca, gaya taman, warna lantai & dinding. |

Contoh data demo sudah termasuk hadiah **"Our First Teddy Bear"** (18 Desember 2026, model Teddy Bear, warna *Soft Pink*, pita *Heart Ribbon*).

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
| Bunga (pembuat dunia) | `bunga@littleus.app` | `littleus123` |
| Senja (pasangan) | `senja@littleus.app` | `littleus123` |

Kode undangan dunia demo: **`LOVE01`**. Untuk mencoba alur undangan, daftar akun baru lalu masukkan kode tersebut di Dashboard (atau buat dunia baru dan bagikan kode 6 karakternya).

---

## 🎮 Kontrol Singkat

| Aksi | Desktop | Android / Sentuh |
| --- | --- | --- |
| Jalan | `W A S D` / panah | Joystick virtual kiri-bawah |
| Lari | `Shift` + jalan | Dorong joystick penuh |
| Kamera | Seret mouse (tahan) / scroll zoom | Seret di area dunia (satu jari) |
| Ganti kamera | Tombol HUD (Dunia, Ikuti, Dekat, Atas) | Tombol HUD |
| Emote | Panel 😊 di HUD | Panel 😊 di HUD |
| Chat / Interaksi / Pet / Mini game | Panel HUD kanan | Panel HUD kanan |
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
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — struktur monorepo, alur data, protokol Colyseus, sistem 3D, performa.
- [docs/SECURITY.md](./docs/SECURITY.md) — autentikasi, otorisasi per-couple, RLS, storage privat, validasi.
- [docs/SUPABASE.md](./docs/SUPABASE.md) — menerapkan migrasi, RLS, RPC, Storage, dan catatan integrasi.
- [docs/GAMEPLAY.md](./docs/GAMEPLAY.md) — panduan bermain lengkap & kontrol.
