-- ═══════════════════════════════════════════════════════════════════════════
-- Little Us — seed.sql
-- Katalog model hadiah 3D global (gift_catalog). Aman dijalankan berulang kali.
-- Data contoh pasangan (Ilham & Biyaa) dibuat otomatis oleh server lokal
-- (apps/server/src/seed.ts); untuk Supabase, daftar akun lewat Auth lalu buat
-- couple lewat RPC public.create_couple('Ilham & Biyaa').
-- ═══════════════════════════════════════════════════════════════════════════

insert into public.gift_catalog
  (id, name, category, model_type, description, base_colors, accessories, default_accessory, default_color, wearable_slot, rarity, is_active)
values
  ('teddy', 'Teddy Bear', 'display', 'teddy', 'Boneka beruang klasik yang lembut untuk dipeluk.', '["#F4B6C8","#E8C9A8","#C7B2EC","#FFF0D5","#C7D9F5","#FFFFFF"]', '["Heart Ribbon","Satin Bow","Star Tag","Tanpa Aksesori"]', 'Heart Ribbon', '#F4B6C8', null, 'common', true),
  ('bunny_plush', 'Bunny Plush', 'display', 'bunny_plush', 'Kelinci mungil bertelinga panjang dengan ekspresi ramah.', '["#FFFFFF","#F8DCE8","#E8DDF8","#DDF0DE","#FFF0D5"]', '["Heart Ribbon","Satin Bow","Pearl Detail","Tanpa Aksesori"]', 'Satin Bow', '#F8DCE8', null, 'common', true),
  ('bouquet', 'Buket Bunga', 'display', 'bouquet', 'Buket bunga cantik yang tidak pernah layu.', '["#F4B6C8","#F7D08A","#C7B2EC","#F5A9A0","#FFFFFF"]', '["Satin Bow","Heart Ribbon","Pearl Detail","Tanpa Aksesori"]', 'Satin Bow', '#F4B6C8', null, 'special', true),
  ('gift_box', 'Kotak Hadiah', 'display', 'gift_box', 'Kotak hadiah dengan pita yang bisa disesuaikan.', '["#F8DCE8","#E8DDF8","#DDF0DE","#FFF0D5","#C7D9F5"]', '["Heart Ribbon","Satin Bow","Star Tag","Little Charm","Tanpa Aksesori"]', 'Satin Bow', '#F8DCE8', null, 'common', true),
  ('music_box', 'Kotak Musik', 'display', 'music_box', 'Memutar melodi lembut saat tutupnya dibuka.', '["#E8C9A8","#F8DCE8","#E8DDF8","#FFF0D5"]', '["Heart Ribbon","Pearl Detail","Tanpa Aksesori"]', 'Heart Ribbon', '#E8C9A8', null, 'special', true),
  ('photo_frame', 'Bingkai Foto', 'display', 'photo_frame', 'Bingkai foto untuk memajang kenangan favorit.', '["#FFFFFF","#E8C9A8","#F8DCE8","#E8DDF8","#DDF0DE"]', '["Heart Ribbon","Little Charm","Tanpa Aksesori"]', 'Little Charm', '#FFFFFF', null, 'common', true),
  ('mug', 'Mug Berdua', 'display', 'mug', 'Mug hangat untuk cokelat panas berdua.', '["#FFFFFF","#F8DCE8","#E8DDF8","#DDF0DE","#FFF0D5"]', '["Heart Ribbon","Little Charm","Tanpa Aksesori"]', 'Heart Ribbon', '#FFFFFF', null, 'common', true),
  ('necklace', 'Kalung Hati', 'wearable', 'necklace', 'Kalung liontin hati yang bisa dipakai karakter.', '["#F4CE7A","#E6E6F0","#F4B6C8","#C7B2EC"]', '["Heart Pendant","Star Charm","Pearl Drop","Tanpa Aksesori"]', 'Heart Pendant', '#F4CE7A', 'neck', 'treasure', true),
  ('bracelet', 'Gelang Janji', 'wearable', 'bracelet', 'Gelang manik-manik dengan liontin kecil.', '["#F4B6C8","#C7B2EC","#A8D8C0","#F4CE7A","#C7D9F5"]', '["Heart Charm","Star Tag","Pearl Detail","Tanpa Aksesori"]', 'Heart Charm', '#F4B6C8', 'wrist', 'special', true),
  ('ring', 'Cincin Janji', 'wearable', 'ring', 'Cincin mungil dengan permata berbentuk hati.', '["#F4CE7A","#E6E6F0","#F4B6C8"]', '["Heart Gem","Star Gem","Pearl Detail","Tanpa Aksesori"]', 'Heart Gem', '#F4CE7A', 'finger', 'treasure', true),
  ('watch', 'Jam Tangan', 'wearable', 'watch', 'Jam tangan klasik untuk mengingat setiap detik bersama.', '["#E8C9A8","#F8DCE8","#5C4A58","#C7D9F5","#FFFFFF"]', '["Heart Charm","Star Tag","Tanpa Aksesori"]', 'Tanpa Aksesori', '#E8C9A8', 'wrist', 'special', true),
  ('hair_clip', 'Jepit Rambut Bunga', 'wearable', 'hair_clip', 'Jepit rambut lucu untuk mempercantik gaya rambut.', '["#F4B6C8","#F7D08A","#C7B2EC","#FFFFFF","#F5A9A0"]', '["Heart Ribbon","Pearl Detail","Tanpa Aksesori"]', 'Pearl Detail', '#F4B6C8', 'hair', 'common', true),
  ('keychain', 'Gantungan Kunci', 'wearable', 'keychain', 'Gantungan kunci mungil yang bisa dikaitkan di tas karakter.', '["#F8DCE8","#F4CE7A","#C7B2EC","#DDF0DE","#F5A9A0"]', '["Heart Charm","Star Tag","Little Charm","Tanpa Aksesori"]', 'Heart Charm', '#F4CE7A', 'charm', 'common', true),
  ('letter', 'Surat Cinta', 'display', 'letter', 'Amplop surat dengan segel lilin hati.', '["#FFF0D5","#F8DCE8","#FFFFFF","#E8DDF8"]', '["Heart Seal","Star Seal","Tanpa Aksesori"]', 'Heart Seal', '#FFF0D5', null, 'common', true)
on conflict (id) do update set
  name = excluded.name,
  category = excluded.category,
  model_type = excluded.model_type,
  description = excluded.description,
  base_colors = excluded.base_colors,
  accessories = excluded.accessories,
  default_accessory = excluded.default_accessory,
  default_color = excluded.default_color,
  wearable_slot = excluded.wearable_slot,
  rarity = excluded.rarity,
  is_active = excluded.is_active;
