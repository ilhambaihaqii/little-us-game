# Supabase (Produksi) — Little Us

Mode lokal default **tidak membutuhkan Supabase**: server Express + SQLite + penyimpanan file privat dengan HMAC signed URL sudah menjalankan seluruh fitur. Folder `supabase/` berisi artefak produksi lengkap (skema, RLS, RPC, Storage, seed) yang mencerminkan model data dan aturan keamanan yang sama.

## 1. Isi Folder

```
supabase/
├─ migrations/
│  ├─ 0001_schema.sql      # tabel, tipe, constraint, indeks, trigger, bucket privat
│  ├─ 0002_rls.sql         # helper + RLS semua tabel + policy Storage
│  └─ 0003_functions.sql   # RPC SECURITY DEFINER + trigger handle_new_user
└─ seed.sql                # 14 item gift_catalog (id = katalog frontend)
```

### Tabel

**Inti couple & profil**
- `profiles` — 1:1 dengan `auth.users` (nama, warna avatar, `created_at`).
- `couples` — `id`, `name`, `invite_code` (unik), `owner_id`, `coins` (default 500), `anniversary_date`, `together_since`, `created_at`, `updated_at`.
- `couple_members` — `(couple_id, user_id)` unik, `role` (`owner`/`partner`), `joined_at`; trigger/constraint membatasi maksimal **2 anggota aktif**.

**Karakter & dunia**
- `characters` — 1:1 `user_id`, `couple_id`, kolom look (`body_type`, `skin_tone`, `eye_shape`, `eye_color`, `hair_style`, `hair_color`, `top`, `bottom`, `shoes`, `accessory`, `expression`, `outfit_id`) dengan check nilai yang sah.
- `worlds` — 1:1 `couple_id`, `theme`, `weather`, `floor_color`, `wall_color`, `garden_style`, `time_mode`, konfigurasi lain (JSONB).
- `furniture` — item furnitur milik couple (`catalog_id`, `room`, `x, y, z`, `rotation`, `color`, `placed`), check `catalog_id` & rentang koordinat.
- `pets` — `species` (`cat`/`dog`/`rabbit`), `name`, `color`, `accessory`, `hunger`, `happiness`, `cleanliness` (0–100), `x, z`.
- `garden_plots` — 6 petak kebun persisten (`plot_id`, `flower_key`, `stage`, `planted_at`, `watered_by`, `coins_invested`).

**Inventaris**
- `inventory` — item hasil mini game (`item_type` `fish`/`flower`, `item_key`, `quantity`), unik per `(couple_id, item_type, item_key)`.

**Kenangan**
- `memories` — `title`, `description`, `category`, `mood`, `memory_date`, `location`, `is_favorite`, `created_by`, `created_at`, `updated_at`.
- `memory_assets` — `memory_id`, `kind` (`photo`/`video`/`audio`), `storage_path` (bucket `memories`, folder `couple/<couple_id>/...`), `mime_type`, `size_bytes`, `duration_seconds`, `caption`.
- `memory_comments` — `memory_id`, `author_id`, `body` (maks 500).
- `memory_reactions` — unik `(memory_id, user_id, emoji)`.
- `memory_objects` — `memory_id`, `object_type` (`tree`/`fountain`/`flower`/`bench`/`mailbox`/`monument`/`photo_frame`), `zone` (`garden`/`memory_room`), `x, z`, `rotation`, `scale`, `label`; check bahwa tipe cocok dengan zona dan koordinat berada di area zona. **FK `memory_id` tanpa `ON DELETE` objek** — menghapus objek tidak pernah menghapus memori; menghapus memori menghapus objeknya (cascade) tetapi bukan file di Storage (dibersihkan aplikasi).

**Hadiah nyata**
- `gift_catalog` — 14 model 3D (`id` teks sama dengan katalog frontend: `teddy`, `bunny_plush`, `bouquet`, …), nama, kategori (`wearable`/`display`), slot, deskripsi, kelangkaan (`common`/`special`/`treasure`).
- `gifts` — `couple_id`, `catalog_id`, `name`, `given_date`, `giver_id`, `receiver_id`, `message`, `story`, `created_by`, `created_at`.
- `gift_assets` — foto hadiah nyata: `storage_path` (bucket `gifts`), `mime_type`, `size_bytes`.
- `gift_customizations` — 1:1 `gift_id`: `color`, `ribbon_color`, `accessory`, `charm`, `engraving`, `scale`, `updated_at`.
- `gift_placements` — pajangan 3D (`room`, `x, z`, `rotation`, `y`); koordinat dibatasi check constraint; maks 8 per hadiah ditegakkan di RPC/aplikasi; **FK terpisah dari `gifts`** sehingga menghapus pajangan tidak menyentuh hadiah/foto.
- `gift_equipment` — `gift_id`, `user_id`, `slot`, unik `(user_id, slot)`.
- `gift_history` — log aktivitas hadiah (`created`, `customized`, `placed`, `unplaced`, `equipped`, `unequipped`, `asset_added`, `asset_removed`, `updated`), `actor_id`, `detail`, `created_at`.

## 2. Menerapkan ke Proyek Supabase

### Opsi A — SQL Editor (cepat)
1. Buat proyek di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, lalu jalankan berurutan isi file:
   1. `supabase/migrations/0001_schema.sql`
   2. `supabase/migrations/0002_rls.sql`
   3. `supabase/migrations/0003_functions.sql`
   4. `supabase/seed.sql`
3. Pastikan di **Storage** muncul dua bucket **privat**: `memories` dan `gifts` (dibuat oleh `0001`).

### Opsi B — Supabase CLI
```bash
supabase link --project-ref <project-ref>
supabase db push          # menerapkan migrations/*
psql "$DATABASE_URL" -f supabase/seed.sql   # atau tempel seed.sql di SQL Editor
```

> Catatan: `0001` membuat bucket lewat `insert into storage.buckets ... on conflict do nothing`; jika kebijakan proyek Anda melarang penulisan langsung ke `storage.buckets`, buat bucket `memories` dan `gifts` secara manual (privat, batas 25 MB / 10 MB, MIME sesuai) lalu lanjutkan migrasi.

## 3. RLS & Fungsi Bantuan

Semua tabel publik memakai `alter table ... enable row level security`. Helper `SECURITY DEFINER` (search_path dikunci) mencegah rekursi policy:

| Helper | Fungsi |
| --- | --- |
| `is_couple_member(couple_id)` | `auth.uid()` anggota couple tersebut? |
| `is_couple_owner(couple_id)` | `auth.uid()` pembuat couple? |
| `current_couple_id()` | couple milik pengguna saat ini (anggota) |
| `shares_couple_with(user_id)` | apakah `auth.uid()` satu couple dengan user tsb. |
| `memory_couple_id(memory_id)` / `gift_couple_id(gift_id)` | couple pemilik baris turunan |
| `storage_couple_id(name)` | mengekstrak `couple_id` dari path `couple/<id>/...` |

Kebijakan utama:
- `profiles`: baca diri sendiri + anggota couple yang sama; ubah hanya baris sendiri.
- `couples`: baca jika anggota; update hanya oleh anggota (kolom `owner_id`/`id` tidak diubah bebas); insert/delete melalui RPC.
- `couple_members`: hanya `select` untuk anggota couple; semua penulisan lewat `create_couple` / `join_couple_by_code` / `leave_couple` (RPC memeriksa batas 2 anggota dan kode undangan).
- Tabel anak (`characters`, `worlds`, `furniture`, `pets`, `garden_plots`, `inventory`, `memories`, `memory_*`, `gifts`, `gift_*`): CRUD hanya untuk anggota couple pemilik (`couple_id = current_couple_id()` dst.).
- Storage: `select`/`insert`/`update`/`delete` pada `storage.objects` hanya jika bucket `memories`/`gifts` dan `storage_couple_id(name)` adalah couple pengguna.
- RPC `equip_gift` memakai `on conflict (user_id, slot) do update` sehingga satu slot hanya punya satu hadiah; `remove_gift_placement` hanya menghapus baris `gift_placements` (hadiah & foto tetap).
- `handle_new_user` (trigger `on auth.users`): membuat `profiles` + `characters` default untuk pengguna baru.

## 4. Integrasi Aplikasi (jika ingin memakai Supabase penuh)

Aplikasi saat ini berbicara dengan REST/WS lokal. Untuk memindahkan backend ke Supabase:

1. **Auth**: ganti `services/api.ts` token lokal dengan `supabase.auth`. Panggil `supabase.rpc('create_couple', { p_name })` / `supabase.rpc('join_couple_by_code', { p_code })` sebagai pengganti endpoint couple.
2. **Data**: `BootstrapResponse` dapat dirakit dari query `select` biasa (RLS otomatis memfilter per couple) atau dari `couple_summary()`.
3. **Realtime state dunia**: tetap gunakan server Colyseus (rekomendasi) — verifikasi JWT Supabase di `WorldRoom.onAuth` dengan `supabase.auth.getUser(token)` dan simpan data persisten via service role. Alternatif tanpa server: Supabase Realtime Presence/Broadcast untuk posisi & aksi, dengan mini game dijalankan otomatis oleh host.
4. **Media**: unggah ke bucket `memories` / `gifts` di path `couple/<couple_id>/<asset_id>.<ext>`; tampilkan dengan `supabase.storage.from(bucket).createSignedUrl(path, 3600)` (padanan HMAC signed URL lokal).
5. **Validasi server**: constraint SQL + RPC menggantikan validasi handler Express; tetap validasi di klien untuk UX.

## 5. Perbedaan yang Disengaja

| Hal | Lokal | Supabase |
| --- | --- | --- |
| ID | teks `nanoid` | `uuid` |
| Hak akses | dicek di handler | RLS + RPC |
| Media | file di disk + HMAC | Storage privat + signed URL |
| Koin & pembelian | transaksi langsung di SQLite | fungsi RPC (tambahkan `purchase_furniture` serupa `equip_gift` bila memindahkan logika room ke DB) |
| Mini game | state di memori `WorldRoom` + persistensi hasil | idem (state realtime di room) |

Karena backend lokal dan artefak Supabase berbagi id katalog, nama kolom, dan aturan validasi yang sama, pemindahan bertahap dapat dilakukan tanpa mengubah kontrak data frontend.
