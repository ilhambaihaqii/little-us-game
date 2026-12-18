-- ═══════════════════════════════════════════════════════════════════════════
-- Little Us — 0001_schema.sql
-- Skema inti untuk Supabase (PostgreSQL 15+).
-- Semua tabel dunia (world data) memiliki couple_id dan hanya boleh diakses
-- oleh dua anggota couple tersebut (lihat 0002_rls.sql).
-- ═══════════════════════════════════════════════════════════════════════════

create extension if not exists "pgcrypto";

-- ── Helper: updated_at trigger ───────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ── profiles ─────────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  display_name text not null check (char_length(display_name) between 2 and 24),
  avatar_color text not null default '#F4B6C8' check (avatar_color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default timezone('utc', now())
);

-- ── couples ──────────────────────────────────────────────────────────────────
create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 32),
  invite_code text not null unique check (invite_code ~ '^[A-Z0-9]{4,12}$'),
  created_by uuid not null references public.profiles (id) on delete cascade,
  coins integer not null default 600 check (coins >= 0),
  anniversary_date date,
  together_since date,
  created_at timestamptz not null default timezone('utc', now())
);

-- ── couple_members (maksimal 2 anggota aktif per couple) ────────────────────
create table if not exists public.couple_members (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  slot smallint not null check (slot in (1, 2)),
  role text not null check (role in ('owner', 'partner')),
  joined_at timestamptz not null default timezone('utc', now()),
  unique (couple_id, user_id),
  unique (couple_id, slot),
  unique (user_id) -- satu pengguna hanya boleh berada di satu couple aktif
);
create index if not exists idx_couple_members_user on public.couple_members (user_id);
create index if not exists idx_couple_members_couple on public.couple_members (couple_id);

-- ── characters ───────────────────────────────────────────────────────────────
create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  body_type text not null default 'slim',
  skin_color text not null default '#FBE0CE',
  eye_shape text not null default 'round',
  eye_color text not null default '#5B4636',
  hair_style text not null default 'bob',
  hair_color text not null default '#6B4A3A',
  top_style text not null default 'sweater',
  top_color text not null default '#F8DCE8',
  bottom_style text not null default 'skirt',
  bottom_color text not null default '#E8DDF8',
  shoes_style text not null default 'sneakers',
  shoes_color text not null default '#FFFFFF',
  accessory text not null default 'none',
  expression text not null default 'smile',
  couple_outfit integer not null default 0 check (couple_outfit in (0, 1)),
  couple_color text not null default '#F8DCE8',
  updated_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_characters_couple on public.characters (couple_id);

-- ── worlds ───────────────────────────────────────────────────────────────────
create table if not exists public.worlds (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null unique references public.couples (id) on delete cascade,
  name text not null default 'Little Us Cottage' check (char_length(name) between 2 and 32),
  theme text not null default 'sakura' check (theme in ('sakura', 'lavender', 'mint', 'sunset', 'starry')),
  weather text not null default 'clear' check (weather in ('clear', 'petals', 'drizzle', 'fireflies', 'snow', 'sunset')),
  floor_color text not null default '#FBE8EF' check (floor_color ~ '^#[0-9A-Fa-f]{6}$'),
  wall_color text not null default '#FFF8F2' check (wall_color ~ '^#[0-9A-Fa-f]{6}$'),
  garden_style text not null default 'classic' check (garden_style in ('classic', 'wild', 'zen')),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ── furniture ────────────────────────────────────────────────────────────────
create table if not exists public.furniture (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  catalog_id text not null,
  name text not null,
  room text not null default 'living'
    check (room in ('living', 'bedroom', 'kitchen', 'bathroom', 'balcony', 'garden', 'memory_room')),
  x real not null default 0 check (x between -19 and 19),
  y real not null default 0,
  z real not null default 0 check (z between -11 and 19),
  rotation real not null default 0,
  color text not null default '#F8DCE8',
  placed boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_furniture_couple_room on public.furniture (couple_id, room);
create trigger trg_furniture_updated before update on public.furniture
  for each row execute function public.set_updated_at();

-- ── pets ─────────────────────────────────────────────────────────────────────
create table if not exists public.pets (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  species text not null check (species in ('cat', 'dog', 'rabbit')),
  name text not null check (char_length(name) between 1 and 14),
  color text not null default '#FFF0D5',
  accessory text not null default 'none' check (accessory in ('none', 'ribbon', 'bell', 'scarf', 'flower', 'glasses')),
  hunger integer not null default 80 check (hunger between 0 and 100),
  happiness integer not null default 80 check (happiness between 0 and 100),
  cleanliness integer not null default 80 check (cleanliness between 0 and 100),
  room text not null default 'living',
  x real not null default 0,
  z real not null default 0,
  following_user_id uuid references public.profiles (id) on delete set null,
  last_interaction_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_pets_couple on public.pets (couple_id);
create trigger trg_pets_updated before update on public.pets
  for each row execute function public.set_updated_at();

-- ── garden_plots + inventory (dipakai mini game Garden & koleksi ikan/bunga) ─
create table if not exists public.garden_plots (
  couple_id uuid not null references public.couples (id) on delete cascade,
  plot_id integer not null check (plot_id between 0 and 5),
  stage text not null default 'empty' check (stage in ('empty', 'seeded', 'sprout', 'bud', 'bloom')),
  flower_key text,
  planted_by uuid references public.profiles (id) on delete set null,
  planted_at bigint not null default 0,
  ready_at bigint not null default 0,
  watered_by jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (couple_id, plot_id)
);

create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  item_type text not null check (item_type in ('fish', 'flower')),
  item_key text not null,
  quantity integer not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (couple_id, item_type, item_key)
);

-- ── memories ─────────────────────────────────────────────────────────────────
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 3000),
  personal_message text not null default '' check (char_length(personal_message) <= 3000),
  event_date date not null,
  location text not null default '' check (char_length(location) <= 80),
  category text not null default 'kenangan'
    check (category in ('kenangan', 'kencan', 'liburan', 'tanggal_spesial', 'anniversary', 'ulang_tahun', 'lainnya')),
  mood text not null default '🥰' check (char_length(mood) <= 8),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_memories_couple_date on public.memories (couple_id, event_date desc);
create trigger trg_memories_updated before update on public.memories
  for each row execute function public.set_updated_at();

-- ── memory_assets (file privat di Storage bucket "memories") ────────────────
create table if not exists public.memory_assets (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  kind text not null check (kind in ('photo', 'video', 'audio')),
  storage_path text not null, -- mis. "{couple_id}/{memory_id}/{asset_id}.jpg" di bucket privat "memories"
  mime_type text not null,
  file_name text not null,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  duration_seconds real check (duration_seconds is null or duration_seconds >= 0),
  created_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_memory_assets_memory on public.memory_assets (memory_id);
create index if not exists idx_memory_assets_couple on public.memory_assets (couple_id);

-- ── memory_comments ─────────────────────────────────────────────────────────
create table if not exists public.memory_comments (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_memory_comments_memory on public.memory_comments (memory_id, created_at);

-- ── memory_reactions (satu reaksi per pengguna per kenangan) ────────────────
create table if not exists public.memory_reactions (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null check (char_length(emoji) <= 8),
  created_at timestamptz not null default timezone('utc', now()),
  unique (memory_id, user_id)
);
create index if not exists idx_memory_reactions_memory on public.memory_reactions (memory_id);

-- ── memory_objects (objek 3D di Memory Garden / Memory Room) ────────────────
-- Menghapus baris di sini TIDAK menghapus kenangan asli maupun media.
create table if not exists public.memory_objects (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  memory_id uuid not null references public.memories (id) on delete cascade,
  object_type text not null check (object_type in ('tree', 'fountain', 'flower', 'bench', 'mailbox', 'monument', 'photo_frame')),
  zone text not null default 'garden' check (zone in ('garden', 'memory_room')),
  x real not null,
  y real not null default 0,
  z real not null,
  rotation real not null default 0,
  scale real not null default 1 check (scale between 0.6 and 1.8),
  label text not null default '' check (char_length(label) <= 48),
  created_at timestamptz not null default timezone('utc', now()),
  constraint memory_objects_zone_bounds check (
    (zone = 'garden' and x between -18 and 18 and z between 6.4 and 18.4)
    or (zone = 'memory_room' and x between 4.8 and 18 and z between -1.8 and 4.4)
  ),
  constraint memory_objects_type_zone check (
    (zone = 'memory_room' and object_type = 'photo_frame')
    or (zone = 'garden' and object_type <> 'photo_frame')
  )
);
create index if not exists idx_memory_objects_couple on public.memory_objects (couple_id);
create index if not exists idx_memory_objects_memory on public.memory_objects (memory_id);

-- ── gift_catalog (katalog model 3D hadiah, global read-only) ────────────────
create table if not exists public.gift_catalog (
  id text primary key, -- slug stabil: teddy, bouquet, necklace, ...
  name text not null,
  category text not null check (category in ('wearable', 'display')),
  model_type text not null,
  description text not null,
  base_colors jsonb not null default '[]'::jsonb,
  accessories jsonb not null default '[]'::jsonb,
  default_accessory text not null,
  default_color text not null,
  wearable_slot text check (wearable_slot is null or wearable_slot in ('neck', 'wrist', 'finger', 'hair', 'charm')),
  rarity text not null default 'common' check (rarity in ('common', 'special', 'treasure')),
  is_active boolean not null default true
);

-- ── gifts (kepemilikan hadiah; langsung terlihat oleh kedua anggota) ────────
create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  catalog_id text not null references public.gift_catalog (id),
  name text not null check (char_length(name) between 1 and 80),
  given_date date not null,
  giver_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  message text not null default '' check (char_length(message) <= 500),
  story text not null default '' check (char_length(story) <= 2000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_gifts_couple on public.gifts (couple_id, given_date desc);
create trigger trg_gifts_updated before update on public.gifts
  for each row execute function public.set_updated_at();

-- ── gift_assets (foto hadiah nyata, privat di bucket "gifts") ───────────────
create table if not exists public.gift_assets (
  id uuid primary key default gen_random_uuid(),
  gift_id uuid not null references public.gifts (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  storage_path text not null, -- mis. "{couple_id}/{gift_id}/{asset_id}.jpg" di bucket privat "gifts"
  mime_type text not null,
  file_name text not null,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  created_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_gift_assets_gift on public.gift_assets (gift_id);
create index if not exists idx_gift_assets_couple on public.gift_assets (couple_id);

-- ── gift_customizations (1-1 dengan gifts) ──────────────────────────────────
create table if not exists public.gift_customizations (
  gift_id uuid primary key references public.gifts (id) on delete cascade,
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  accessory text not null default 'Tanpa Aksesori' check (char_length(accessory) <= 40),
  ribbon_color text not null check (ribbon_color ~ '^#[0-9A-Fa-f]{6}$'),
  charm text check (charm is null or char_length(charm) <= 24),
  engraving text check (engraving is null or char_length(engraving) <= 40),
  scale real not null default 1 check (scale between 0.75 and 1.35)
);

-- ── gift_placements (pajangan 3D; terpisah dari kepemilikan hadiah) ─────────
-- Menghapus pajangan TIDAK menghapus gifts / gift_assets / gift_customizations.
create table if not exists public.gift_placements (
  id uuid primary key default gen_random_uuid(),
  gift_id uuid not null references public.gifts (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  room text not null default 'memory_room'
    check (room in ('living', 'bedroom', 'kitchen', 'bathroom', 'balcony', 'garden', 'memory_room')),
  x real not null check (x between -19 and 19),
  y real not null default 0,
  z real not null check (z between -11 and 19),
  rotation real not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_gift_placements_couple on public.gift_placements (couple_id, room);
create index if not exists idx_gift_placements_gift on public.gift_placements (gift_id);

-- ── gift_equipment (wearable yang dipakai karakter; 1 hadiah = 1 pemakai) ───
create table if not exists public.gift_equipment (
  id uuid primary key default gen_random_uuid(),
  gift_id uuid not null unique references public.gifts (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  slot text not null check (slot in ('neck', 'wrist', 'finger', 'hair', 'charm')),
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, slot) -- satu slot hanya bisa dipakai satu aksesori per pengguna
);
create index if not exists idx_gift_equipment_couple on public.gift_equipment (couple_id);

-- ── gift_history (audit trail sederhana untuk setiap hadiah) ────────────────
create table if not exists public.gift_history (
  id uuid primary key default gen_random_uuid(),
  gift_id uuid not null references public.gifts (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in ('created', 'updated', 'customized', 'placed', 'placement_removed', 'equipped', 'unequipped', 'photo_added', 'photo_removed')),
  details text not null default '' check (char_length(details) <= 300),
  created_at timestamptz not null default timezone('utc', now())
);
create index if not exists idx_gift_history_gift on public.gift_history (gift_id, created_at desc);
create index if not exists idx_gift_history_couple on public.gift_history (couple_id);
