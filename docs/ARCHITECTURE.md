# Arsitektur — Little Us

## 1. Gambaran Umum

```
┌──────────────────────────── Browser (Desktop / Android) ────────────────────────────┐
│  React 19 + React Router + Zustand + CSS design system                              │
│                                                                                     │
│  pages/*  ──►  services/api.ts (REST, fetch + JWT)                                  │
│     │                │                                                              │
│     ├──► stores/authStore (bootstrap data couple)                                   │
│     ├──► stores/toastStore                                                          │
│     └──► stores/worldStore ◄── colyseus.js (WebSocket, state sync)                  │
│                │                                                                    │
│                ▼                                                                    │
│  game/world/WorldScene (Three.js r180, WebGL2)                                      │
│    ├─ WorldEnvironment (rumah, ruangan, taman, langit, cuaca, tema)                 │
│    ├─ CharacterRig ×2 (chibi prosedural + animasi + wearable)                      │
│    ├─ PetRig ×n, FurnitureModels, MemoryObjectModels, GiftModels                    │
│    ├─ Controls (WASD / joystick / kamera orbit)                                     │
│    └─ Preview renderer terpisah: components/ThreePreview (Character/Gift/Pet/Objek) │
└─────────────────────────────────────────────────────────────────────────────────────┘
                     │ HTTPS REST (/api/*)                  │ WebSocket (/colyseus)
                     ▼                                      ▼
┌──────────────────────────── apps/server (Node.js) ──────────────────────────────────┐
│  Express 4                                                                          │
│   ├─ middleware/auth.ts      verifikasi JWT                                         │
│   ├─ routes/auth.ts          register, login, me, profile                           │
│   ├─ routes/couple.ts        create, join (kode), update, regenerate invite         │
│   ├─ routes/character.ts     PUT karakter                                           │
│   ├─ routes/world.ts         PATCH konfigurasi dunia                                │
│   ├─ routes/pets.ts          adopsi, ubah, aksi                                     │
│   ├─ routes/memories.ts      CRUD + assets + comments + reactions + objects         │
│   ├─ routes/gifts.ts         CRUD + customize + assets + place + equip + catalog    │
│   ├─ routes/media.ts         signed URL serving (HMAC + exp)                        │
│   └─ static apps/web/dist    SPA fallback                                           │
│                                                                                     │
│  Colyseus 0.16 (WebSocketTransport)                                                 │
│   └─ WorldRoom (room "world", key = couple.id)                                      │
│       ├─ WorldState schema: players, furniture, pets, memoryObjects,                │
│       │                     giftPlacements, minigameJson, worldJson, coins, tick    │
│       ├─ systems/MovementSystem     gerak, animasi, batas dunia, follow             │
│       ├─ systems/FishingSystem      sesi memancing sinkron                          │
│       ├─ systems/MemoryMatchSystem  kartu bergiliran                                │
│       ├─ systems/GardenSystem       petak kebun (tanam/siram/panen)                 │
│       └─ handlers                   chat, emote, interaksi (consent), furnitur,     │
│                                     pets, memory objects, ping                       │
│                                                                                     │
│  store.ts (query & mutasi)   db.ts (SQLite node:sqlite)   media.ts (penyimpanan)    │
└─────────────────────────────────────────────────────────────────────────────────────┘
                     │
                     ▼
       apps/server/data/little-us.sqlite  +  apps/server/data/uploads/ (privat)
```

Satu instance server melayani banyak couple: setiap couple mendapat satu `WorldRoom` (room key = `coupleId`), dan pengguna hanya bisa bergabung ke room couple-nya sendiri.

## 2. Paket Monorepo

| Paket | Isi |
| --- | --- |
| `@little-us/types` | Seluruh tipe domain TypeScript: `Profile`, `Couple`, `CoupleMember`, `CharacterLook`, `WorldConfig`, `FurnitureItem`, `Pet`, `Memory`, `MemoryAsset`, `MemoryObject`, `Gift`, `GiftCatalogItem`, `GiftCustomization`, `GiftPlacement`, `GiftEquipment`, `BootstrapResponse`, state mini game, dll. |
| `@little-us/shared` | Sumber kebenaran tunggal untuk UI & server: `PALETTE`, opsi karakter (`CHARACTER_OPTIONS`, `COUPLE_OUTFITS`), `EMOJIS`, `INTERACTIONS`, zona `ZONES`/`zoneAt`/`WORLD_BOUNDS`, `FURNITURE_CATALOG` (35 item), `GIFT_CATALOG_SEED` (14 model) + helper kustomisasi, `FISH_CATALOG`, `FLOWER_CATALOG`, `DEFAULT_GARDEN_PLOTS`, `MEMORY_CATEGORIES`, `MEMORY_OBJECTS`, `REACTION_EMOJIS`, `PET_SPECIES`, `PET_ACCESSORIES`, `PET_ACTIONS`, `PET_ADOPTION_FEE`, `WORLD_THEMES`, `WEATHER_OPTIONS`, `LIMITS`, helper tanggal (`daysTogether`, `nextAnnualOccurrence`, `buildReminders`, `formatDateId`, `timeAgo`). |
| `@little-us/server` | REST + Colyseus + SQLite + seed + smoke test. |
| `@little-us/web` | Aplikasi React + Three.js. |

Kedua paket bersama di-build ke `dist/` (`npm run build:packages`) sebelum server/web di-typecheck atau di-build.

## 3. Model Data (SQLite lokal ⇄ Supabase)

Tabel di SQLite lokal (`apps/server/src/db.ts`) dibuat 1:1 dengan migrasi Supabase (`supabase/migrations/0001_schema.sql`):

`profiles, couples, couple_members, characters, worlds, furniture, pets, garden_plots, inventory, memories, memory_assets, memory_comments, memory_reactions, memory_objects, gift_catalog, gifts, gift_assets, gift_customizations, gift_placements, gift_equipment, gift_history`.

Perbedaan implementasi lokal vs Supabase:

| Aspek | Lokal (default) | Supabase (produksi) |
| --- | --- | --- |
| ID | string acak (`nanoid`) | `uuid` (`gen_random_uuid()`) |
| Auth | JWT HS256 + bcrypt (`profiles.password_hash`) | Supabase Auth (`auth.users`) + trigger `handle_new_user` |
| Otorisasi | Dicek di setiap handler (`requireAuth` + `requireCouple` + cek `couple_id`) | RLS di PostgreSQL + RPC `SECURITY DEFINER` |
| Media | File di `data/uploads/`, diakses via HMAC signed URL | Bucket privat `memories` & `gifts` + Storage RLS + signed URL |
| Waktu | string ISO UTC | `timestamptz` |
| JSON | TEXT (`safeJsonParse`) | `jsonb` |

### Alur "Bootstrap"

Setelah login/refresh, klien menyimpan satu objek `BootstrapResponse` di `authStore`:

```
profile, couple, members, character, world, furniture, pets, inventory,
memories (dengan assets/comments/reactions/objects), memoryObjects,
gifts (dengan assets/customization/placements/equipment), giftCatalog,
giftHistory, fishCatalog, flowerCatalog, reminders
```

Hampir semua mutasi REST mengembalikan `{ ..., bootstrap }` sehingga UI langsung sinkron lewat `applyBootstrapResponse(res)`. Untuk aksi realtime kecil, `WorldRoom` mengirim pesan `refresh { scope }` agar klien memanggil `refresh()` (GET `/api/auth/me`) — misalnya setelah pembelian furnitur atau perubahan dari pasangan.

## 4. REST API

Semua endpoint (kecuali register/login/health) membutuhkan header `Authorization: Bearer <token>`.

| Grup | Endpoint utama |
| --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/profile` |
| Couple | `POST /api/couple` (buat), `POST /api/couple/join` (kode), `PATCH /api/couple`, `POST /api/couple/regenerate` |
| Character | `PUT /api/character` |
| World | `PATCH /api/world` |
| Pets | `POST /api/pets`, `PATCH /api/pets/:id`, `POST /api/pets/:id/action` |
| Memories | `POST/GET /api/memories`, `PATCH/DELETE /api/memories/:id`, `POST /api/memories/:id/assets` (multipart), `DELETE /api/memories/:id/assets/:assetId`, `POST /api/memories/:id/comments`, `POST /api/memories/:id/reactions`, `POST /api/memories/objects`, `PATCH/DELETE /api/memories/objects/:objectId` |
| Gifts | `GET /api/gifts/catalog`, `GET/POST /api/gifts`, `PATCH/DELETE /api/gifts/:id`, `POST /api/gifts/:id/customize`, `POST /api/gifts/:id/assets`, `DELETE /api/gifts/:id/assets/:assetId`, `POST /api/gifts/:id/place`, `DELETE /api/gifts/:id/placements/:placementId`, `POST /api/gifts/:id/equip`, `POST /api/gifts/:id/unequip` |
| Media | `GET /api/media/:scope/:assetId?exp=<unix>&sig=<hmac>` (scope: `memory` \| `gift`) |

Error dikembalikan sebagai `{ "error": "pesan berbahasa Indonesia" }` dengan status HTTP yang sesuai.

## 5. Realtime Multiplayer (Colyseus 0.16)

### Koneksi
1. Klien memanggil `connect(coupleId, token)` di `worldStore`.
2. `new Client(wsUrl())` → `joinOrCreate("world", { token, coupleId })`.
3. `WorldRoom.onAuth` memverifikasi JWT dan memastikan `coupleId` adalah couple milik user. Jika user sudah punya sesi aktif di room, sesi lama dikeluarkan dengan kode `4002` (seat takeover) dan sesi baru mengambil alih.
4. Room di-key oleh `coupleId`, sehingga hanya dua anggota couple yang pernah berada di room yang sama.

### State (`WorldState` schema)
`players` (per userId: posisi, rotasi, animasi, `lookJson`, `equipmentJson`, `interaction`, `interactionWith`), `furniture`, `pets`, `memoryObjects`, `giftPlacements` (MapSchema), serta `minigameJson`, `worldJson`, `coins`, `tick`.

Sinkronisasi state dilakukan otomatis oleh `@colyseus/schema` (binary patch). Klien `worldStore` mem-parse perubahan menjadi `ClientWorldSnapshot` untuk `WorldScene.updateContext(...)`.

### Protokol pesan

**Klien → Server**

| Tipe | Payload | Keterangan |
| --- | --- | --- |
| `move` | `{ x, z, rotation, animation }` | Divalidasi & di-clamp ke batas dunia oleh `MovementSystem`, rate-limited |
| `chat` | `{ text }` | Maks 160 karakter, throttle 350 ms; disimpan 40 pesan terakhir di room |
| `emote` | `{ emoji }` | Emoji dari daftar `EMOJIS` |
| `interaction:request` | `{ type, targetUserId }` | Meminta persetujuan pasangan |
| `interaction:respond` | `{ fromUserId, type, accept }` | Menerima/menolak permintaan |
| `interaction:cancel` | `{}` | Membatalkan permintaan/aksi berjalan |
| `furniture:buy` | `{ catalogId }` | Cek koin bersama, potong harga, tambah ke inventaris |
| `furniture:update` | `{ id, x?, z?, y?, rotation?, color?, placed?, room? }` | Validasi pemilik couple, clamp posisi per ruangan |
| `pet:action` | `{ petId, action }` | `feed`, `play`, `pet`, `bathe`, `walk`, `follow` |
| `pet:customize` | `{ petId, name?, accessory?, color? }` | Ganti nama/warna/aksesori |
| `memory_object:update` | `{ id, x?, z?, rotation?, scale?, label? }` | Clamp skala 0.6–1.8, label ≤ 48 |
| `fishing:join` / `fishing:reel` | `{}` | Lempar pancing / tarik |
| `match:start` / `match:flip` / `match:end` | `{ cardId }` | Permainan kartu bergiliran |
| `garden:plant` / `garden:water` / `garden:harvest` | `{ plotId, flowerKey? }` | Petak kebun |
| `ping` | `{}` | Balasan `pong` |

**Server → Klien**

| Tipe | Payload |
| --- | --- |
| `welcome` | `{ userId, coupleId, serverTime, chat[] }` |
| `presence` | `{ onlineUserIds[] }` |
| `chat` | `{ id, userId, name, text, at, system? }` |
| `toast` | `{ kind, message }` |
| `refresh` | `{ scope }` — minta klien memuat ulang bootstrap |
| `emote` | `{ userId, emoji, at }` |
| `interaction:request` | `{ id, fromUserId, fromName, targetUserId, type, at }` |
| `furniture:bought` | `{ id }` |
| `inventory:changed` | — |
| `pong` | `{ t }` |

### Sistem Mini Game (server-authoritative)
- **Fishing Together** (`FishingSystem.ts`): pemain melempar pancing (`fishing:join`), server menjadwalkan waktu gigitan acak, fase `waiting → bite → caught/missed`; `fishing:reel` saat fase `bite` menangkap ikan dari `FISH_CATALOG`, menambah koin bersama & `inventory` (`item_type = 'fish'`).
- **Memory Match** (`MemoryMatchSystem.ts`): 16 kartu (8 pasang) diacak; pemain bergiliran `match:flip`; cocok = poin + giliran tetap, tidak cocok = giliran pindah; selesai saat semua kartu terbuka; skor & pemenang tersimpan di state.
- **Garden Together** (`GardenSystem.ts`): 6 petak (`DEFAULT_GARDEN_PLOTS`); `garden:plant` memakai koin untuk benih, `garden:water` (disiram kedua pemain mempercepat pertumbuhan), tahap `seeded → sprout → bud → bloom` berbasis waktu, `garden:harvest` memberi koin + koleksi bunga. State persisten di tabel `garden_plots`.

## 6. Frontend

### Routing (`apps/web/src/App.tsx`)
- Publik: `/` (Landing), `/login`, `/register`.
- Fullscreen (tanpa AppShell): `/world` (Dunia 3D; `?mode=editor`, `?panel=minigames|pets|chat`, `?tab=fishing|match|garden`, `?focus=garden|memory_room|...`), `/editor` (membungkus `WorldPage initialMode="editor"`).
- Shell (`AppShell` dengan sidebar desktop + tab bar mobile): `/dashboard`, `/character`, `/home`, `/pets`, `/minigames`, `/memories`, `/memories/gallery`, `/memories/timeline`, `/memories/garden`, `/memories/room`, `/gifts`, `/gifts/catalog`, `/gifts/add`, `/gifts/customize`, `/gifts/customize/:id`, `/gifts/display`, `/gifts/:id`, `/settings`.
- Guard: `RequireAuth` (token + bootstrap) dan `RequireCouple` (harus punya couple).

### Store (Zustand)
- `authStore`: `token` (localStorage), `bootstrap`, `init()`, `login/register/logout/refresh/setBootstrap/applyBootstrapResponse`.
- `worldStore`: koneksi Colyseus, `snapshot` (state realtime ter-parse), `onlineUserIds`, `status` (`idle|connecting|connected|reconnecting|error`), `chat`, `lastEmote`, `lastBought`, permintaan interaksi, `send()`, `respondInteraction()`, `connect()`, reconnect dengan backoff.
- `toastStore`: notifikasi ringan.

### Lapisan 3D (`apps/web/src/game/`)
| Modul | Peran |
| --- | --- |
| `world/WorldEnvironment.ts` | Membangun lot dunia prosedural: lantai, dinding potong (cutaway tanpa atap), 7 zona ruangan, taman, kolam, pagar, langit, pencahayaan lembut, partikel cuaca (kelopak, gerimis, kunang-kunang, salju), tema warna. |
| `characters/CharacterRig.ts` | Karakter chibi low-poly: kepala besar, rambut per gaya, mata per bentuk/warna, pakaian (atasan/bawahan/sepatu), aksesori, ekspresi, model couple outfit; animasi prosedural `idle/walk/run/sit/wave/dance/hug/holdHands/kiss/follow`; memasang model hadiah wearable (kalung, gelang, cincin, jam, jepit rambut, gantungan kunci). |
| `pets/PetRig.ts` | Model kucing/anjing/kelinci prosedural + aksesori + animasi jalan/idle. |
| `furniture/FurnitureModels.ts` | 35 model furnitur prosedural dengan warna kustom. |
| `gifts/GiftModels.ts` | 14 model hadiah 3D (teddy, bunny plush, bouquet, gift box, music box, photo frame, mug, letter, necklace, bracelet, ring, watch, hair clip, keychain) dengan warna, pita, aksesori, charm, ukiran (tekstur kanvas), skala, dan opsional foto. |
| `memories/MemoryObjectModels.ts` | 7 objek kenangan: tree, fountain, flower, bench, mailbox, monument, photo_frame (menampilkan foto kenangan sebagai tekstur). |
| `world/WorldEntities.ts` | Menyelaraskan snapshot realtime ke mesh Three.js (pemain, pet, furnitur, objek kenangan, hadiah) dan memilih objek lewat raycast. |
| `world/WorldScene.ts` | Orkestrasi renderer WebGL2, kamera orbit/preset (`world`, `follow`, `near`, `top`), input (keyboard, mouse, sentuh, joystick), mode `play`/`editor`, animasi loop, dispose resource. |
| `previews.ts` | Konten pratinjau untuk `ThreePreview` (pasangan, karakter, pet, hadiah, furnitur). |
| `utils.ts` | Helper tekstur kanvas, `disposeTree`, `loadPhotoTexture`, material pastel. |

`ThreePreview` adalah renderer ringan terpisah per pratinjau (digunakan di Character Creator, Pet Collection, Gift Catalog/Customizer/Detail/Display, Memory Zone Manager, Landing) dengan pedestal, cahaya lembut, auto-rotate, dan drag-to-orbit.

### Koordinat Dunia
- Batas dunia: `x ∈ [-19, 19]`, `z ∈ [-11, 19]` (`WORLD_BOUNDS`).
- Rumah: `x ∈ [-16, 18.5]`, `z ∈ [-9, 4.6]`; ruangan ditentukan `zoneAt(x, z)` di `@little-us/shared`:
  - **Kamar Tidur** `x -16..-3, z -9..-2.2`
  - **Dapur** `x 3..18.5, z -9..-2.2`
  - **Ruang Tengah** `x -4..4, z -2.2..4.6` (+ koridor `x -3..3, z -9..-2.2`)
  - **Kamar Mandi** `x -16..-4, z -2.2..4.6`
  - **Memory Room** `x 4..18.5, z -2.2..4.6` (sekaligus Gift Display Room)
  - **Balkon** `x -4..4, z 4.6..6.26`
  - **Taman** `z > 5.6`
- Area penempatan objek 3D: Memory Garden `x ±18, z 6.4..18.4`; Memory Room `x 4.8..18, z -1.8..4.4`; hadiah display mengikuti aturan yang sama (balkon dinormalisasi ke ruang tengah).

## 7. Performa & Kompatibilitas

- **Tanpa aset eksternal**: seluruh geometri & tekstur dibuat di runtime (primitif low-poly, tekstur kanvas untuk ukiran/foto). Tidak ada permintaan jaringan untuk model/teksur.
- **Low-poly & material hemat**: `MeshStandardMaterial`/`MeshLambertMaterial` sederhana, jumlah draw call dijaga; objek statis lingkungan digabung sejauh praktis.
- **WebGL2**, `powerPreference: "high-performance"` opsional, `devicePixelRatio` dibatasi (`Math.min(dpr, 2)`), resize responsif.
- **Realtime hemat bandwidth**: posisi dikirim ~10–15 Hz hanya saat berubah; state lain via patch biner Colyseus.
- **Reconnect**: `worldStore` mencoba `room.reconnect(token)` / join ulang dengan backoff saat koneksi putus; indikator status di HUD.
- **Mobile**: layout responsif (sidebar → tab bar bawah), joystick virtual, tombol HUD besar, kamera sentuh; panel menjadi bottom sheet.
- **Preview terpisah**: renderer pratinjau membuang resource (`disposeTree`) saat konten berganti untuk mencegah kebocoran GPU.

## 8. Alur Data Penting

### Memori → Objek 3D
1. `MemoriesPage` / `MemoryDetailModal` membuat kenangan (`POST /api/memories`) dan mengunggah media (`POST /api/memories/:id/assets` → file privat + signed URL).
2. "Jadikan Objek 3D" memanggil `POST /api/memories/objects` → baris `memory_objects` (zone `garden` atau `memory_room`).
3. `WorldRoom` menyinkronkan `memoryObjects` ke dunia; `WorldEntities` merender model dan menempelkan foto kenangan pada bingkai/pohon.
4. Menghapus objek (`DELETE /api/memories/objects/:objectId`) hanya menghapus baris `memory_objects`; baris `memories`, `memory_assets` (file fisik), komentar, dan reaksi tidak tersentuh.

### Hadiah Nyata
1. `AddGiftPage` → `POST /api/gifts` (tanpa persetujuan) → `gifts` + `gift_customizations` + entri `gift_history('created')`, broadcast `refresh` ke room.
2. Foto hadiah → `POST /api/gifts/:id/assets` (`gift_assets`, bucket/folder privat).
3. Customizer → `POST /api/gifts/:id/customize`.
4. Wearable → `POST /api/gifts/:id/equip` (unik per `(user_id, slot)`) → `equipmentJson` pemain di room ikut berubah, model aksesori menempel di `CharacterRig`.
5. Display → `POST /api/gifts/:id/place` → baris `gift_placements` → objek 3D muncul di dunia. `DELETE /api/gifts/:id/placements/:placementId` hanya menghapus pajangan; `gifts`, foto, kustomisasi, dan riwayat tetap ada.
