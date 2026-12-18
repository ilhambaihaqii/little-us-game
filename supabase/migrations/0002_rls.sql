-- ═══════════════════════════════════════════════════════════════════════════
-- Little Us — 0002_rls.sql
-- Row Level Security: data dunia (world data) HANYA boleh dibaca/ditulis oleh
-- dua anggota couple pemiliknya. Definisi "anggota" diambil dari couple_members.
-- ═══════════════════════════════════════════════════════════════════════════

-- ── Helper functions (SECURITY DEFINER agar tidak rekursif terhadap RLS) ────
create or replace function public.is_couple_member(target_couple uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.couple_members m
    where m.couple_id = target_couple
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_couple_owner(target_couple uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.couple_members m
    where m.couple_id = target_couple
      and m.user_id = auth.uid()
      and m.role = 'owner'
  );
$$;

create or replace function public.current_couple_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select m.couple_id from public.couple_members m where m.user_id = auth.uid() limit 1;
$$;

create or replace function public.shares_couple_with(target_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.couple_members a
    join public.couple_members b on a.couple_id = b.couple_id
    where a.user_id = auth.uid() and b.user_id = target_user
  );
$$;

create or replace function public.memory_couple_id(target_memory uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select couple_id from public.memories where id = target_memory;
$$;

create or replace function public.gift_couple_id(target_gift uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select couple_id from public.gifts where id = target_gift;
$$;

-- Enable RLS on every table
alter table public.profiles            enable row level security;
alter table public.couples             enable row level security;
alter table public.couple_members      enable row level security;
alter table public.characters          enable row level security;
alter table public.worlds              enable row level security;
alter table public.furniture           enable row level security;
alter table public.pets                enable row level security;
alter table public.garden_plots        enable row level security;
alter table public.inventory           enable row level security;
alter table public.memories            enable row level security;
alter table public.memory_assets       enable row level security;
alter table public.memory_comments     enable row level security;
alter table public.memory_reactions    enable row level security;
alter table public.memory_objects      enable row level security;
alter table public.gift_catalog        enable row level security;
alter table public.gifts               enable row level security;
alter table public.gift_assets         enable row level security;
alter table public.gift_customizations enable row level security;
alter table public.gift_placements     enable row level security;
alter table public.gift_equipment      enable row level security;
alter table public.gift_history        enable row level security;

-- Default privileges: jangan izinkan akses anonim sama sekali
revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;

-- ── profiles ─────────────────────────────────────────────────────────────────
drop policy if exists "profiles_select_self_or_partner" on public.profiles;
create policy "profiles_select_self_or_partner" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.shares_couple_with(id));

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ── couples ──────────────────────────────────────────────────────────────────
drop policy if exists "couples_select_member" on public.couples;
create policy "couples_select_member" on public.couples
  for select to authenticated
  using (public.is_couple_member(id));

drop policy if exists "couples_update_member" on public.couples;
create policy "couples_update_member" on public.couples
  for update to authenticated
  using (public.is_couple_member(id))
  with check (public.is_couple_member(id));

drop policy if exists "couples_delete_owner" on public.couples;
create policy "couples_delete_owner" on public.couples
  for delete to authenticated
  using (public.is_couple_owner(id));

-- Insert hanya lewat RPC create_couple (SECURITY DEFINER) agar invite unik & slot 1 rapi.

-- ── couple_members ───────────────────────────────────────────────────────────
drop policy if exists "couple_members_select_member" on public.couple_members;
create policy "couple_members_select_member" on public.couple_members
  for select to authenticated
  using (public.is_couple_member(couple_id));

-- Insert/update/delete langsung ditutup: gunakan RPC create_couple, join_couple_by_code,
-- regenerate_invite_code, dan leave_couple (lihat 0003_functions.sql).

-- ── characters ───────────────────────────────────────────────────────────────
drop policy if exists "characters_member_all" on public.characters;
create policy "characters_member_all" on public.characters
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (public.is_couple_member(couple_id));

-- ── worlds ───────────────────────────────────────────────────────────────────
drop policy if exists "worlds_member_all" on public.worlds;
create policy "worlds_member_all" on public.worlds
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (public.is_couple_member(couple_id));

-- ── furniture ────────────────────────────────────────────────────────────────
drop policy if exists "furniture_member_all" on public.furniture;
create policy "furniture_member_all" on public.furniture
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (public.is_couple_member(couple_id));

-- ── pets ─────────────────────────────────────────────────────────────────────
drop policy if exists "pets_member_all" on public.pets;
create policy "pets_member_all" on public.pets
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (public.is_couple_member(couple_id));

-- ── garden_plots & inventory ─────────────────────────────────────────────────
drop policy if exists "garden_plots_member_all" on public.garden_plots;
create policy "garden_plots_member_all" on public.garden_plots
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (public.is_couple_member(couple_id));

drop policy if exists "inventory_member_all" on public.inventory;
create policy "inventory_member_all" on public.inventory
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (public.is_couple_member(couple_id));

-- ── memories ─────────────────────────────────────────────────────────────────
drop policy if exists "memories_member_all" on public.memories;
create policy "memories_member_all" on public.memories
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (public.is_couple_member(couple_id) and created_by = auth.uid());

-- ── memory_assets ────────────────────────────────────────────────────────────
drop policy if exists "memory_assets_member_all" on public.memory_assets;
create policy "memory_assets_member_all" on public.memory_assets
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (
    public.is_couple_member(couple_id)
    and public.memory_couple_id(memory_id) = couple_id
    and storage_path like (couple_id::text || '/%')
  );

-- ── memory_comments ──────────────────────────────────────────────────────────
drop policy if exists "memory_comments_member_all" on public.memory_comments;
create policy "memory_comments_member_all" on public.memory_comments
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (
    public.is_couple_member(couple_id)
    and public.memory_couple_id(memory_id) = couple_id
    and author_id = auth.uid()
  );

-- ── memory_reactions ─────────────────────────────────────────────────────────
drop policy if exists "memory_reactions_member_all" on public.memory_reactions;
create policy "memory_reactions_member_all" on public.memory_reactions
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (
    public.is_couple_member(couple_id)
    and public.memory_couple_id(memory_id) = couple_id
    and user_id = auth.uid()
  );

-- ── memory_objects (objek 3D; terpisah dari kenangan asli) ──────────────────
drop policy if exists "memory_objects_member_all" on public.memory_objects;
create policy "memory_objects_member_all" on public.memory_objects
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (
    public.is_couple_member(couple_id)
    and public.memory_couple_id(memory_id) = couple_id
  );

-- ── gift_catalog (global, read-only untuk pengguna login) ───────────────────
drop policy if exists "gift_catalog_read_authenticated" on public.gift_catalog;
create policy "gift_catalog_read_authenticated" on public.gift_catalog
  for select to authenticated
  using (is_active);

-- ── gifts ────────────────────────────────────────────────────────────────────
drop policy if exists "gifts_member_all" on public.gifts;
create policy "gifts_member_all" on public.gifts
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (
    public.is_couple_member(couple_id)
    -- pemberi & penerima harus anggota couple yang sama
    and exists (select 1 from public.couple_members m where m.couple_id = couple_id and m.user_id = giver_id)
    and exists (select 1 from public.couple_members m where m.couple_id = couple_id and m.user_id = receiver_id)
  );

-- ── gift_assets ──────────────────────────────────────────────────────────────
drop policy if exists "gift_assets_member_all" on public.gift_assets;
create policy "gift_assets_member_all" on public.gift_assets
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (
    public.is_couple_member(couple_id)
    and public.gift_couple_id(gift_id) = couple_id
    and storage_path like (couple_id::text || '/%')
  );

-- ── gift_customizations ──────────────────────────────────────────────────────
drop policy if exists "gift_customizations_member_all" on public.gift_customizations;
create policy "gift_customizations_member_all" on public.gift_customizations
  for all to authenticated
  using (public.is_couple_member(public.gift_couple_id(gift_id)))
  with check (public.is_couple_member(public.gift_couple_id(gift_id)));

-- ── gift_placements (pajangan; melepas pajangan tidak menghapus hadiah) ─────
drop policy if exists "gift_placements_member_all" on public.gift_placements;
create policy "gift_placements_member_all" on public.gift_placements
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (
    public.is_couple_member(couple_id)
    and public.gift_couple_id(gift_id) = couple_id
    and (x between -19 and 19) and (z between -11 and 19)
  );

-- ── gift_equipment ───────────────────────────────────────────────────────────
drop policy if exists "gift_equipment_member_all" on public.gift_equipment;
create policy "gift_equipment_member_all" on public.gift_equipment
  for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (
    public.is_couple_member(couple_id)
    and public.gift_couple_id(gift_id) = couple_id
    and exists (select 1 from public.couple_members m where m.couple_id = couple_id and m.user_id = user_id)
  );

-- ── gift_history ─────────────────────────────────────────────────────────────
drop policy if exists "gift_history_member_select" on public.gift_history;
create policy "gift_history_member_select" on public.gift_history
  for select to authenticated
  using (public.is_couple_member(couple_id));

drop policy if exists "gift_history_member_insert" on public.gift_history;
create policy "gift_history_member_insert" on public.gift_history
  for insert to authenticated
  with check (
    public.is_couple_member(couple_id)
    and public.gift_couple_id(gift_id) = couple_id
    and actor_id = auth.uid()
  );

-- ── Storage: bucket privat "memories" & "gifts" ─────────────────────────────
-- Path file selalu diawali "{couple_id}/...". Hanya anggota couple yang boleh
-- membaca/menulis foldernya sendiri. Publik TIDAK diberi akses; URL dibagikan
-- lewat signed URL berumur pendek (create_signed_url).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('memories', 'memories', false, 26214400, array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','audio/mpeg','audio/wav','audio/ogg','audio/mp4','audio/webm']),
  ('gifts', 'gifts', false, 10485760, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.storage_couple_id(object_name text)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  first_segment text;
begin
  first_segment := split_part(object_name, '/', 1);
  if first_segment ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return first_segment::uuid;
  end if;
  return null;
exception when others then
  return null;
end;
$$;

drop policy if exists "storage_memories_member_read" on storage.objects;
create policy "storage_memories_member_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'memories' and public.is_couple_member(public.storage_couple_id(name)));

drop policy if exists "storage_memories_member_insert" on storage.objects;
create policy "storage_memories_member_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'memories' and public.is_couple_member(public.storage_couple_id(name)));

drop policy if exists "storage_memories_member_delete" on storage.objects;
create policy "storage_memories_member_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'memories' and public.is_couple_member(public.storage_couple_id(name)));

drop policy if exists "storage_gifts_member_read" on storage.objects;
create policy "storage_gifts_member_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'gifts' and public.is_couple_member(public.storage_couple_id(name)));

drop policy if exists "storage_gifts_member_insert" on storage.objects;
create policy "storage_gifts_member_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'gifts' and public.is_couple_member(public.storage_couple_id(name)));

drop policy if exists "storage_gifts_member_delete" on storage.objects;
create policy "storage_gifts_member_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'gifts' and public.is_couple_member(public.storage_couple_id(name)));
