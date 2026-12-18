# Keamanan & Privasi — Little Us

Dokumen ini menjelaskan model keamanan yang diterapkan di **mode lokal default** (Express + Colyseus + SQLite) dan bagaimana padanannya di **artefak Supabase** untuk produksi.

## 1. Prinsip Utama

1. **Dunia hanya milik dua orang.** Setiap data (karakter, dunia, furnitur, pets, memori, media, hadiah, penempatan, pemakaian) terikat pada `couple_id`. Setiap request REST dan koneksi WebSocket memverifikasi JWT lalu memastikan pengguna adalah anggota couple tersebut.
2. **Server adalah sumber kebenaran.** Posisi, koin, hasil mini game, kepemilikan furnitur, batas penempatan, dan persetujuan interaksi divalidasi di server — klien tidak pernah dipercaya.
3. **Media bersifat privat.** File tidak pernah disajikan sebagai file statis publik; akses hanya lewat URL bertanda tangan yang kedaluwarsa.
4. **Persetujuan eksplisit untuk interaksi intim.** Peluk, gandengan, dansa, duduk bersama, jalan bersama, cium, dan ikuti membutuhkan `interaction:respond { accept: true }` dari pasangan.
5. **Menghapus tampilan tidak menghapus kenangan/hadiah.** Objek 3D & pajangan adalah lapisan terpisah dari data asli.

## 2. Autentikasi

| Aspek | Implementasi lokal | Padanan Supabase |
| --- | --- | --- |
| Registrasi | `POST /api/auth/register` — email unik (lowercase), password ≥ 8 karakter, di-hash **bcrypt** (cost 10) | `supabase.auth.signUp` + trigger `handle_new_user` membuat baris `profiles` |
| Login | `POST /api/auth/login` — verifikasi bcrypt, terbitkan **JWT HS256** berisi `{ sub: userId, email }`, berlaku 30 hari | `supabase.auth.signInWithPassword` (JWT dikelola Supabase) |
| Penyimpanan token | `localStorage` (`little-us-token`), dikirim sebagai `Authorization: Bearer <token>`; WebSocket mengirim token di opsi join | Sama, memakai access token Supabase |
| Rahasia | `JWT_SECRET` (default dev; **wajib diganti** di produksi) | Dikelola Supabase |
| Password | Tidak pernah dikembalikan API; tidak pernah dikirim ke pasangan | Tidak dapat dibaca klien (`auth.users` terlindungi) |

Catatan: pada mode lokal `profiles` menyimpan `password_hash`; di Supabase kolom ini tidak ada (kredensial ada di `auth.users`).

## 3. Otorisasi REST (mode lokal)

- `middleware/auth.ts` (`requireAuth`) memverifikasi tanda tangan & masa berlaku JWT, memuat profil, dan menolak akun yang tidak ada.
- Setiap route yang menyentuh data couple memanggil `requireCouple` (pengguna harus sudah tergabung di couple) lalu memuat baris target dan memeriksa `row.couple_id === profile.couple_id`. Baris milik couple lain dijawab `404` (tidak membocorkan keberadaan data).
- Aksi khusus:
  - **Regenerate kode undangan** hanya oleh pembuat couple (`owner`) dan hanya saat anggota < 2.
  - **Join by code** ditolak jika couple sudah berisi 2 anggota aktif, kode salah, atau pengguna sudah berada di couple lain.
  - **Equip hadiah** hanya untuk hadiah milik couple, bertipe wearable, dan `equipment.user_id` diisi pemanggil; slot yang sama otomatis digantikan (unik per `(user_id, slot)`). **Unequip** hanya oleh pemilik pemakaian.
  - **Place hadiah** hanya untuk hadiah display; maksimal 8 penempatan per hadiah; koordinat di-clamp ke area ruangan yang valid (balkon dinormalisasi ke ruang tengah).
  - **Memory object**: hanya objek milik memori couple tersebut; tipe objek harus cocok dengan zonanya (`garden` untuk tree/fountain/flower/bench/mailbox/monument, `memory_room` untuk photo_frame), koordinat di-clamp ke area zona.
  - **Hapus memori** boleh oleh anggota couple; menghapus objek 3D tidak menyentuh memori.
- Semua input divalidasi dengan **Zod** (skema body/params) dan helper `cleanText` (trim, buang karakter kontrol, batas panjang di `LIMITS`).

## 4. Otorisasi Realtime (Colyseus)

- `WorldRoom.onAuth` memverifikasi JWT dan memastikan `coupleId` di opsi join adalah couple milik pengguna. Room di-key oleh `coupleId`, sehingga dua pengguna dari couple berbeda tidak pernah berbagi room.
- Bila pengguna yang sama membuka sesi kedua, sesi lama dikeluarkan dengan kode `4002` (seat takeover) — mencegah duplikasi pemain & eksploitasi state.
- Semua handler memeriksa bahwa `petId`, `furniture id`, `memory object id`, `fromUserId`, dan target interaksi memang milik couple/room yang sama.
- **Validasi & rate limit:** `move` di-clamp ke `WORLD_BOUNDS` dan dibatasi lajunya; `chat` maksimal 160 karakter dengan throttle 350 ms; `emote` harus dari daftar `EMOJIS`; `fishing:reel` hanya berlaku pada fase `bite`; `match:flip` hanya pada giliran pemain yang sah; `garden:*` hanya untuk petak yang ada dan cukup koin.
- **Persetujuan interaksi:** `interaction:request` hanya untuk `targetUserId` yang merupakan anggota lain di couple yang sama; `interaction:respond` hanya diproses bila ada permintaan tertunda yang cocok (`fromUserId`, `type`). Permintaan kedaluwarsa setelah batas waktu.

## 5. Unggahan File & Media Privat

| Jenis | Batas ukuran | Tipe MIME diizinkan |
| --- | --- | --- |
| Foto/video/audio memori | 25 MB (media), 15 MB (audio) | `image/jpeg, image/png, image/webp, image/gif, video/mp4, video/webm, audio/webm, audio/mpeg, audio/ogg, audio/wav, audio/mp4` |
| Foto hadiah | 10 MB | `image/jpeg, image/png, image/webp` |

- File ditulis ke `DATA_DIR/uploads/<scope>/<coupleId>/<assetId>.<ext>`; nama file dibuat server (bukan dari nama unggahan pengguna).
- Ekstensi diturunkan dari MIME yang lolos daftar izin (`mediaKindFromMime`), bukan dari nama file klien.
- Penyajian melalui `GET /api/media/:scope/:assetId?exp=<unix>&sig=<hmac>`:
  - `sig = HMAC-SHA256(MEDIA_SECRET, scope + ":" + assetId + ":" + exp)` dan harus cocok (perbandingan waktu-konstan).
  - `exp` harus di masa depan; URL kedaluwarsa ditolak `403`.
  - Respons memakai `Content-Type` dari metadata aset, `Content-Disposition: inline` / `attachment` sesuai kebutuhan, `Cache-Control: private, max-age=...`, `X-Content-Type-Options: nosniff`.
  - Klien tidak pernah menerima path fisik; `bootstrap` hanya mengembalikan `url` bertanda tangan yang dibuat ulang saat dimuat.
- Menghapus aset (`DELETE .../assets/:assetId`) menghapus baris DB dan file fisiknya.

## 6. Artefak Supabase (produksi)

File di `supabase/`:

| File | Isi |
| --- | --- |
| `migrations/0001_schema.sql` | Seluruh tabel (21 tabel spesifikasi + `garden_plots`), tipe enum/domain, PK/FK, indeks, constraint validasi (panjang teks, rentang angka, koordinat dalam batas ruangan, tipe objek vs zona, `gift_equipment` unik `(user_id, slot)`), trigger `updated_at`, bucket privat `memories` & `gifts` dengan batas ukuran/MIME. |
| `migrations/0002_rls.sql` | Helper `SECURITY DEFINER`: `is_couple_member`, `is_couple_owner`, `current_couple_id`, `shares_couple_with`, `memory_couple_id`, `gift_couple_id`, `storage_couple_id`. **RLS diaktifkan di semua tabel publik.** Kebijakan select/insert/update/delete hanya untuk anggota couple yang bersangkutan; `couple_members` tidak dapat ditulis langsung (hanya lewat RPC). Storage objects: baca/tulis hanya untuk objek di folder `couple/<coupleId>/...` milik pengguna. |
| `migrations/0003_functions.sql` | RPC `SECURITY DEFINER` dengan `search_path` terkunci: `create_couple`, `join_couple_by_code`, `regenerate_invite_code`, `leave_couple`, `toggle_memory_reaction`, `remove_gift_placement` (hanya hapus pajangan), `equip_gift`, `unequip_gift`, `couple_summary`, `generate_invite_code`, trigger `handle_new_user`. Hak eksekusi diberikan ke `authenticated`; fungsi internal dicabut dari `anon`/`public`. |
| `seed.sql` | Upsert 14 item `gift_catalog` (id sama dengan `GIFT_CATALOG_SEED`). |

Detail penerapan: [SUPABASE.md](./SUPABASE.md).

## 7. Batasan & Rekomendasi Produksi

- **Jangan pernah** memakai `JWT_SECRET` default atau `SEED_DEMO=true` di produksi.
- Sajikan di balik **HTTPS** (wajib untuk microphone/voice note dan clipboard di browser HP).
- Untuk produksi, gunakan Supabase (RLS + Storage privat + Auth) atau setara; backend lokal adalah target pengembangan/uji dua perangkat di LAN.
- Rate limit tambahan (reverse proxy seperti Nginx/Caddy/Cloudflare) disarankan untuk endpoint login/register.
- Backup: salin `apps/server/data/` (SQLite + uploads) secara berkala; di Supabase gunakan backup bawaan.
- Tidak ada rahasia yang di-hardcode di frontend; konfigurasi hanya URL publik.
