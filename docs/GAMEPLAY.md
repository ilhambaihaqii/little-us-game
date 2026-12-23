# Panduan Bermain — Little Us

> **A little world, made for two.** Dua orang, satu dunia kecil.

## 1. Memulai

1. Buka aplikasi → **Landing Page** → **Mulai / Masuk**.
2. **Daftar** akun baru (nama, email, password ≥ 8 karakter) atau **Masuk** dengan akun demo:
   - `ilham@littleus.app` / `littleus123`
   - `biyaa@littleus.app` / `littleus123`
3. Setelah masuk, **Dashboard** menampilkan ringkasan couple: hari bersama, koin bersama, pengingat anniversary/ulang tahun, status pasangan (online/offline), dan pintasan ke semua fitur.

### Membuat & menggabungkan dunia
- **Buat dunia berdua**: isi nama dunia → dapatkan **kode undangan 6 karakter** (contoh demo: `LOVE01`). Bagikan ke pasangan.
- **Gabung dengan kode**: pasangan mendaftar akun sendiri, lalu di Dashboard memasukkan kode undangan → langsung tergabung (maksimal **2 anggota aktif**).
- Kode undangan dapat dibuat ulang oleh pembuat dunia selama anggota masih < 2 (Settings → Dunia).
- Status online pasangan tampil di Dashboard & HUD dunia (titik hijau = online).

## 2. Character Creator

Buka **Karakter** di sidebar. Semua perubahan tampil langsung pada pratinjau 3D (putar dengan seret, zoom dengan scroll):

- **Tipe tubuh** (Mungil, Standar, Tinggi) dan **warna kulit**
- **Bentuk & warna mata** (Bulat, Ngantuk, Berbinar, Ceria) — mata punya pupil, highlight, dan alis yang bisa menyesuaikan ekspresi
- **Gaya rambut** (Pendek, Bob, Panjang, Kuncir Dua, Sanggul, Bergelombang, Kuncir Kuda) dengan poni/ layer dan **warna rambut**
- **Atasan**: Sweater, Hoodie, Kaos, Dress, Cardigan, Overall, Piyama, Musim Panas, Musim Dingin — lengkap dengan lipatan kain, kerah, dan saku; **bawahan** (celana panjang, rok, celana pendek); **sepatu** (sneakers, boots, Mary Janes, sandal) dengan sol & tali detail
- **Aksesori**: kacamata, pita rambut, headphone, bunga, topi
- **Ekspresi** wajah (senyum, malu, kedip, ngantuk, cemberut, gembira) dengan mulut, blush, dan alis berbeda
- **Couple Outfit** — pilih satu tema pasangan agar serasi (Strawberry Milk, Lavender Sky, Matcha Latte, Peach Sunset, Midnight Stars, Ocean Breeze)
- **14 animasi pratinjau**: idle, walk, run, jump, wave, dance, sit, hug, hold hands, kiss, happy, sad, sleep, interact

Simpan → karakter langsung terlihat di dunia dan oleh pasangan.

> **Catatan teknis:** karakter memakai rig prosedural bersegmen (bukan skeletal mesh GLB). Pipeline untuk memuat GLB ber-rig berlisensi legal sudah disiapkan di `apps/web/src/game/assets/AssetManager.ts` (lihat `apps/web/src/game/assets/README.md`).

## 3. Dunia 3D (Game World)

Buka **Dunia 3D** (`/world`). Kamera default menampilkan seluruh lot rumah & taman dari sudut isometrik, lalu bisa diganti ke mode **Ikuti** (kamera *follow* halus di belakang karakter), **Dekat**, atau **Atas**.

### Kontrol
| Aksi | Desktop | Android / Sentuh |
| --- | --- | --- |
| Gerak | `W A S D` / panah | Joystick virtual kiri-bawah |
| Lari | `Shift` + gerak | Dorong joystick penuh |
| Kamera orbit | Seret mouse + tahan | Seret satu jari di area dunia |
| Zoom | Scroll mouse | Cubit dua jari |
| Preset kamera | Tombol HUD: Dunia / Ikuti / Dekat / Atas | Tombol HUD |
| Lompat | `Spasi` (atau panel 🎭 Aksi) | Panel 🎭 Aksi |
| Lambai | `Q` | Panel 🎭 Aksi |
| Interaksi / ambil objek | `E` | Panel 🎭 Aksi |
| Senang / Sedih / Tidur | `H` / `J` / `Z` | Panel 🎭 Aksi |
| Menari | Panel 🎭 Aksi (💃 Menari) | Panel 🎭 Aksi |

- Kamera mengikuti karakter dengan gerak halus, mendukung zoom & rotasi 360°, dan **tidak menembus dinding/rumah** (tabrakan kamera otomatis mendorong kamera ke depan saat terhalang).
- Karakter selalu menghadap arah gerak; kecepatan langkah kaki mengikuti kecepatan jalan/lari (tanpa *foot sliding*), dan aksi solo (lompat, lambai, menari, dll.) disinkronkan ke pasangan lewat realtime.

### HUD
- **Kiri atas**: nama & avatar karakter, zona saat ini (Ruang Tengah, Kamar Tidur, Dapur, Kamar Mandi, Balkon, Taman, Memory Room), koin bersama, status koneksi dan kehadiran pasangan.
- **Kanan**: panel **Chat** (pesan real-time, riwayat 40 pesan), **Emote** (😊), **Interaksi** (💞), **Aksi** (panel gerakan solo 🎭), **Hewan**, **Mini Games**, **Kamera**, dan tombol **Edit Rumah**.
- **Klik/tap objek** di dunia → kartu detail: pasangan (ajak interaksi), pet (aksi cepat), furnitur (info), hadiah terpajang, objek kenangan.
- **Kiri bawah (mobile)**: joystick virtual.

### Siklus Siang–Malam & Cuaca
- Dunia memiliki **siklus siang–malam otomatis ±6 menit**: pagi → siang → senja (langit jingga-ungu, cahaya hangat) → malam berbintang → fajar.
- Saat senja/malam: **lampu taman, lampu dinding rumah, string light balkon & garland hati, jendela rumah, dan kunang-kunang** menyala; langit menampilkan bulan, bintang, dan awan yang bergerak perlahan.
- Cuaca **Kunang-kunang** dan tema **Starry** memaksa suasana malam. Cuaca lain (Cerah, Kelopak Sakura, Gerimis, Salju, Senja) tetap mengikuti siklus.
- Pengaturan **tema, cuaca, gaya taman, warna lantai & dinding** ada di Settings → Dunia.

### Kualitas Grafis 3D
Buka **Settings → Kualitas Grafis 3D** (tersimpan di perangkat itu saja):
| Mode | Bayangan | Resolusi (DPR) | Rumput, bunga liar, partikel |
| --- | --- | --- | --- |
| **Rendah** | Nonaktif | maks. 1× | ±28% |
| **Sedang** | Lembut 1024px | maks. 1.25× (HP) / 1.5× (desktop) | ±60% |
| **Tinggi** | Lembut 2048px | maks. 1.4× (HP) / 2× (desktop) | 100% |
| **Otomatis** | Dipilih dari perangkat (jumlah core, perkiraan RAM, mobile/desktop) | — | — |

Perubahan langsung diterapkan ke dunia yang sedang terbuka tanpa perlu memuat ulang. Perangkat lama (mis. RAM 2–4 GB) disarankan memakai **Rendah** atau **Sedang**.

### Elemen Dunia
- **Taman**: jalan batu hati melengkung, air mancur, kolam ikan koi, bangku taman, ayunan, gazebo, area bermain (bak pasir & kincir), 6 tiang lampu, batu hias, semak, pohon beragam, rumput & bunga liar yang bergoyang tertiup angin, pagar putih dengan gerbang berhias lentera & planter.
- **Rumah**: atap & dinding bertekstur, listplank, jendela berbingkai dengan daun jendela & kotak bunga, pintu utama, teras & balkon dengan string light, lampu dinding.
- **Interior**: Ruang Tengah (sofa, karpet oval, meja kopi, lampu lantai, lukisan dinding), Kamar Tidur (karpet, bingkai foto, hiasan hati & bintang, string light), Dapur (rak bumbu, rak piring), Memory Room (garland hati). Furnitur yang dibeli lewat House Editor tetap tampil dan bisa diatur seperti biasa.

### Interaksi berpasangan
Pilih pasangan (klik karakternya atau lewat panel Interaksi):
| Interaksi | Butuh persetujuan pasangan |
| --- | --- |
| Lambai (wave), Emote, Chat | — |
| Peluk (hug) | ✅ |
| Gandengan (hold hands) | ✅ |
| Dansa bersama (dance) | ✅ |
| Duduk bersama (sit) | ✅ |
| Jalan bersama (walk together / follow) | ✅ |
| Cium (kiss) | ✅ |
| Ikuti aku (follow) | ✅ |

Saat meminta, pasangan melihat dialog **Permintaan Interaksi** dengan tombol **Terima / Tolak**. Jika diterima, kedua karakter memainkan animasi bersama (saling berhadapan); jika ditolak, permintaan hilang. Selama aksi berlangsung, gerakan dibatasi sampai aksi selesai/dibatalkan.

## 4. Shared Home & House Editor

- **Shared Home** (`/home`): ringkasan rumah — galeri ruangan, furnitur terpasang per ruangan, koin bersama, status anggota, tombol cepat ke Editor/Dunia.
- **House Editor** (`/editor` atau `/world?mode=editor`): buka dunia dalam mode edit.
  - **Beli furnitur**: katalog 35 item (Ruang Tengah, Kamar Tidur, Dapur, Kamar Mandi, Balkon, Taman, Dekorasi). Harga memakai **koin bersama**; saldo dicek di server.
  - **Pilih furnitur** di dunia atau daftar → **geser** (klik-tahan/seret atau tombol arah di panel), **putar** (90°), **warnai** (palet + color picker), **simpan ke inventaris** (unplace) atau **pasang kembali** (place) ke ruangan.
  - Semua perubahan langsung tersinkron ke pasangan lewat Colyseus dan tersimpan permanen.
- **Memory Room** adalah zona di dalam rumah (kanan-tengah) yang dipakai untuk memajang bingkai foto kenangan (`photo_frame`).
- **Settings → Dunia**: ganti nama dunia, tanggal anniversary, "bersama sejak", tema warna, cuaca, gaya taman, warna lantai & dinding.

## 5. Pet Collection

Buka **Pets** (`/pets`). Kamu bisa memelihara kucing, anjing, dan kelinci (biaya adopsi 80 koin bersama per hewan).

- **Adopsi**: pilih spesies, beri nama, pilih warna & aksesori.
- **Aksi** (tersinkron real-time & memengaruhi stat): 🍖 Beri makan (hunger ↑), 🎾 Ajak main (happiness ↑), 🤚 Belai (happiness ↑), 🛁 Mandikan (cleanliness ↑), 🚶 Ajak jalan (keliling dunia), 🐾 Ikuti aku (pet mengikuti pemain di dunia).
- **Kustomisasi**: ganti nama, warna, aksesori (pita, lonceng, syal, bunga, kacamata).
- **Stat** (0–100): hunger, happiness, cleanliness — turun perlahan seiring waktu (1 poin per 2 menit saat dunia aktif; 1 poin per 15 menit saat offline, maksimal 30 poin dan tidak pernah di bawah 10); mood (senang/netral/lapar/kotor) tampil di kartu & dunia.
- Di dunia, hewan berjalan-jalan di sekitar rumah; saat diajak jalan/ikuti, mereka bergerak mengikuti pemain.

## 6. Mini Games (2 pemain, sinkron)

Buka **Mini Games** (`/minigames`) atau panel **Aksi → Mini Game** di dunia. Ketiga game berjalan di `WorldRoom` yang sama sehingga pemain di perangkat berbeda melihat state yang sama.

### 🎣 Fishing Together
- Tekan **Lempar Pancing** → status `menunggu` → setelah beberapa detik muncul **gigitan!** (indikator & timer).
- Tekan **Tarik!** tepat saat gigitan → ikan dari katalog tertangkap, menambah **koin bersama** dan tercatat di inventaris. Jika terlambat → ikan lepas.
- Kalian bisa memancing bergantian atau bersamaan.

### 🃏 Memory Match
- 16 kartu (8 pasang) diacak server; pemain bergiliran membuka 2 kartu (`match:flip`).
- Cocok → skor +1 dan giliran tetap; tidak cocok → giliran pindah.
- Selesai saat semua kartu terbuka → pemenang & skor diumumkan. Koin bonus untuk keduanya.

### 🌷 Garden Together
- 6 petak kebun. **Tanam** bunga (biaya benih dari koin bersama, pilih dari katalog bunga), **Siram** (mempercepat pertumbuhan; disiram berdua lebih cepat), lalu **Panen** saat bunga mekar → dapat koin + koleksi bunga.
- Tahapan: benih → tunas → kuncup → mekar. Pertumbuhan berjalan berdasarkan waktu nyata dan tetap tersimpan meski kalian keluar.

## 7. Memories

Buka **Kenangan** (`/memories`) — pusat semua kenangan:

- **Buat kenangan**: judul, deskripsi/cerita, kategori (Kenangan, Kencan, Liburan, Tanggal Spesial, Anniversary, Ulang Tahun, Lainnya), mood, tanggal, lokasi, favorit.
- **Detail kenangan**: tambah **foto**, **video**, **voice note** (rekam langsung dari mikrofon atau unggah file audio), **surat/cerita**; beri **komentar** dan **reaksi** (7 emoji); lihat riwayat.
- **Gallery** (`/memories/gallery`): grid foto & video dengan lightbox; filter kategori.
- **Timeline** (`/memories/timeline`): kenangan dikelompokkan per bulan/tahun dengan penanda tanggal.
- **Pengingat**: anniversary, ulang tahun, dan tanggal spesial muncul di Dashboard (H-berapa hari) dihitung otomatis tiap tahun.

### Memory Garden (3D)
- Objek 3D yang dapat diklik: **pohon (tree)**, **air mancur (fountain)**, **bunga (flower)**, **bangku (bench)**, **kotak surat (mailbox)**, **monumen (monument)**.
- Dari detail kenangan → **Jadikan Objek 3D** → pilih tipe, label, posisi di taman (x ±18, z 6.4–18.4) & skala → muncul di dunia.
- Di halaman Memory Garden / dunia, klik objek untuk melihat kenangannya; pindahkan, ubah skala/label, atau **hapus objek 3D**.
- **Penting:** menghapus objek 3D **tidak pernah** menghapus kenangan asli, foto/video/voice note, komentar, atau reaksi. Kenangan tetap utuh di Memories/Gallery/Timeline.

### Memory Room (3D, di dalam rumah)
- Bingkai foto (`photo_frame`) dipajang di zona Memory Room rumah (x 4.8–18, z -1.8..4.4) dan menampilkan foto kenangan pada bingkainya.

## 8. Real Gift Collection

Buka **Koleksi Hadiah** (`/gifts`). Hadiah adalah **hadiah nyata** yang kalian catat dan rayakan di dunia.

- **Tambah hadiah tanpa persetujuan**: siapa pun dari kalian bisa menambah hadiah kapan saja — **langsung terlihat oleh keduanya**.
  - Isi: nama hadiah, tanggal diberikan, pemberi & penerima, pesan, cerita, katalog model 3D, kustomisasi awal, dan **foto hadiah asli**.
  - Contoh: *"Our First Teddy Bear"*, 18 Desember 2026, model **Teddy Bear**, warna **Soft Pink**, pita **Heart Ribbon**.
- **Gift Catalog** (`/gifts/catalog`): 14 model 3D dalam dua kategori:
  - **Wearable**: kalung (neck), gelang (wrist), cincin (finger), jam tangan (wrist), jepit rambut (hair), gantungan kunci (charm).
  - **Display**: teddy bear, kelinci boneka, buket bunga, kotak kado, kotak musik, bingkai foto, mug, surat.
- **Gift Customizer** (`/gifts/customize/:id`): warna utama, warna pita, aksesori, charm, ukiran/pesan (tampil di model), skala; pratinjau 3D langsung.
- **Gift Detail** (`/gifts/:id`): foto asli, model 3D, detail, riwayat (`gift_history`), aksi:
  - **Pajang (Display)** — pilih ruangan & posisi (maks 8 pajangan per hadiah) → muncul di dunia. **Lepas pajangan** hanya menghapus penempatan; hadiah, foto, kustomisasi, dan riwayat tetap aman.
  - **Pakai (Wearable)** — pilih pemakai (kamu atau pasangan) dan slot → model menempel di karakter di dunia. Satu slot hanya satu item; memakai item lain di slot sama menggantikan yang lama.
- **Gift Display Room** (`/gifts/display`): ruangan khusus (zona Memory Room rumah) untuk melihat semua hadiah terpajang dalam 3D; klik hadiah untuk detail.
- **Kepemilikan terpisah dari pajangan**: hadiah tetap milik koleksi kalian meski tidak dipajang/dipakai.

## 9. Settings

- **Profil**: nama tampilan, warna avatar.
- **Dunia**: nama dunia, tanggal anniversary, bersama sejak, tema (Sakura, Lavender, Mint, Sunset, Starry), cuaca (Cerah, Kelopak Sakura, Gerimis, Kunang-kunang, Salju, Senja), gaya taman, warna lantai & dinding.
- **Kualitas Grafis 3D**: Rendah / Sedang / Tinggi / Otomatis (lihat bagian [Kualitas Grafis 3D](#kualitas-grafis-3d)); tersimpan di perangkat, tidak mengubah data dunia.
- **Undangan**: lihat/salin kode, buat ulang (jika masih sendiri).
- **Keluar** dari akun.

## 10. Tips Bermain Berdua

1. Buka dunia di dua perangkat (desktop + HP di Wi-Fi yang sama) dan login sebagai Ilham & Biyaa.
2. Berjalan berdampingan → coba **Gandengan** atau **Ikuti aku**.
3. Kumpulkan koin dari **Fishing** & **Garden** untuk membeli furnitur baru.
4. Abadikan momen → jadikan **objek 3D di Memory Garden** atau **pajangan di Memory Room**.
5. Tambahkan hadiah nyata (mis. teddy bear) → pajang di **Gift Display Room** atau pakai kalungnya di karakter.
