-- ═══════════════════════════════════════════════════════════════════════════
-- Little Us — 0003_functions.sql
-- RPC (SECURITY DEFINER) untuk alur yang butuh validasi lintas baris:
-- registrasi profil, membuat/menggabungkan couple (maks. 2 anggota), kode
-- undangan, keluar couple, reaksi kenangan, melepas pajangan, memakai hadiah.
-- ═══════════════════════════════════════════════════════════════════════════

-- ── 1. Buat profil otomatis saat user mendaftar lewat Supabase Auth ────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, avatar_color)
  values (
    new.id,
    coalesce(new.email, new.id::text || '@littleus.local'),
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(coalesce(new.email, 'Sayang'), '@', 1)), 24),
    coalesce(nullif(new.raw_user_meta_data ->> 'avatar_color', ''), '#F4B6C8')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── 2. Generator kode undangan ───────────────────────────────────────────────
create or replace function public.generate_invite_code()
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
  i integer;
begin
  loop
    candidate := '';
    for i in 1..6 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.couples c where c.invite_code = candidate);
  end loop;
  return candidate;
end;
$$;

-- ── 3. Buat dunia bersama (slot 1 = owner) ───────────────────────────────────
create or replace function public.create_couple(p_name text)
returns public.couples
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  clean_name text := left(trim(coalesce(p_name, '')), 32);
  new_couple public.couples;
  new_code text;
begin
  if uid is null then
    raise exception 'Harus masuk terlebih dahulu.' using errcode = '28000';
  end if;
  if char_length(clean_name) < 2 then
    raise exception 'Nama dunia minimal 2 karakter.' using errcode = '22023';
  end if;
  if exists (select 1 from public.couple_members m where m.user_id = uid) then
    raise exception 'Kamu sudah tergabung dalam sebuah dunia bersama.' using errcode = '23505';
  end if;

  new_code := public.generate_invite_code();

  insert into public.couples (name, invite_code, created_by)
  values (clean_name, new_code, uid)
  returning * into new_couple;

  insert into public.couple_members (couple_id, user_id, slot, role)
  values (new_couple.id, uid, 1, 'owner');

  insert into public.worlds (couple_id)
  values (new_couple.id);

  insert into public.characters (user_id, couple_id, name)
  values (uid, new_couple.id, left(coalesce((select display_name from public.profiles where id = uid), 'Sayang'), 20));

  return new_couple;
end;
$$;

-- ── 4. Gabung dunia lewat kode undangan (maks. 2 anggota aktif) ─────────────
create or replace function public.join_couple_by_code(p_code text)
returns public.couples
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  clean_code text := upper(trim(coalesce(p_code, '')));
  target public.couples;
  member_count integer;
begin
  if uid is null then
    raise exception 'Harus masuk terlebih dahulu.' using errcode = '28000';
  end if;
  if exists (select 1 from public.couple_members m where m.user_id = uid) then
    raise exception 'Kamu sudah tergabung dalam sebuah dunia bersama.' using errcode = '23505';
  end if;

  select * into target from public.couples where invite_code = clean_code for update;
  if not found then
    raise exception 'Kode undangan tidak ditemukan.' using errcode = 'P0002';
  end if;

  select count(*) into member_count from public.couple_members where couple_id = target.id;
  if member_count >= 2 then
    raise exception 'Dunia ini sudah penuh (maksimal 2 anggota).' using errcode = '23514';
  end if;

  insert into public.couple_members (couple_id, user_id, slot, role)
  values (target.id, uid, 2, 'partner');

  insert into public.characters (user_id, couple_id, name)
  values (uid, target.id, left(coalesce((select display_name from public.profiles where id = uid), 'Sayang'), 20))
  on conflict (user_id) do nothing;

  return target;
end;
$$;

-- ── 5. Acak ulang kode undangan (hanya owner, hanya jika masih < 2 anggota) ──
create or replace function public.regenerate_invite_code()
returns public.couples
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public.current_couple_id();
  target public.couples;
  member_count integer;
begin
  if cid is null or not public.is_couple_owner(cid) then
    raise exception 'Hanya pembuat dunia yang bisa mengacak kode undangan.' using errcode = '42501';
  end if;

  select count(*) into member_count from public.couple_members where couple_id = cid;
  if member_count >= 2 then
    raise exception 'Kode undangan tidak bisa diacak karena pasanganmu sudah bergabung.' using errcode = '23514';
  end if;

  update public.couples
     set invite_code = public.generate_invite_code()
   where id = cid
  returning * into target;

  return target;
end;
$$;

-- ── 6. Keluar dari dunia bersama ─────────────────────────────────────────────
create or replace function public.leave_couple()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public.current_couple_id();
  was_owner boolean;
begin
  if cid is null then
    raise exception 'Kamu tidak tergabung dalam dunia mana pun.' using errcode = 'P0002';
  end if;

  was_owner := public.is_couple_owner(cid);
  delete from public.couple_members where couple_id = cid and user_id = uid;

  if was_owner and exists (select 1 from public.couple_members where couple_id = cid) then
    -- Promosikan anggota yang tersisa menjadi owner di slot 1.
    update public.couple_members set role = 'owner', slot = 1 where couple_id = cid;
  end if;
end;
$$;

-- ── 7. Toggle reaksi kenangan (1 reaksi per pengguna per kenangan) ──────────
create or replace function public.toggle_memory_reaction(p_memory uuid, p_emoji text)
returns setof public.memory_reactions
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public.memory_couple_id(p_memory);
  existing public.memory_reactions;
  clean_emoji text := left(trim(coalesce(p_emoji, '')), 8);
begin
  if uid is null or cid is null or not public.is_couple_member(cid) then
    raise exception 'Kamu tidak berhak mengakses kenangan ini.' using errcode = '42501';
  end if;
  if char_length(clean_emoji) < 1 then
    raise exception 'Emoji reaksi tidak valid.' using errcode = '22023';
  end if;

  select * into existing from public.memory_reactions where memory_id = p_memory and user_id = uid;
  if found then
    if existing.emoji = clean_emoji then
      delete from public.memory_reactions where id = existing.id;
    else
      update public.memory_reactions set emoji = clean_emoji, created_at = timezone('utc', now()) where id = existing.id;
    end if;
  else
    insert into public.memory_reactions (memory_id, couple_id, user_id, emoji)
    values (p_memory, cid, uid, clean_emoji);
  end if;

  return query select * from public.memory_reactions where memory_id = p_memory order by created_at;
end;
$$;

-- ── 8. Melepas pajangan hadiah (hadiah, foto, dan kustomisasi TETAP ada) ────
create or replace function public.remove_gift_placement(p_placement uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  pl public.gift_placements;
begin
  select * into pl from public.gift_placements where id = p_placement;
  if not found or not public.is_couple_member(pl.couple_id) then
    raise exception 'Pajangan tidak ditemukan.' using errcode = 'P0002';
  end if;

  delete from public.gift_placements where id = p_placement;
  insert into public.gift_history (gift_id, couple_id, actor_id, action, details)
  values (pl.gift_id, pl.couple_id, uid, 'placement_removed', 'Pajangan dilepas dari ' || pl.room || ' (hadiah tetap di koleksi)');
end;
$$;

-- ── 9. Memakai hadiah wearable ───────────────────────────────────────────────
create or replace function public.equip_gift(p_gift uuid)
returns public.gift_equipment
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  g public.gifts;
  slot text;
  eq public.gift_equipment;
begin
  select * into g from public.gifts where id = p_gift;
  if not found or not public.is_couple_member(g.couple_id) then
    raise exception 'Hadiah tidak ditemukan.' using errcode = 'P0002';
  end if;

  select wearable_slot into slot from public.gift_catalog where id = g.catalog_id and category = 'wearable';
  if slot is null then
    raise exception 'Hadiah display tidak bisa dipakai di karakter — pajang di dunia sebagai gantinya.' using errcode = '22023';
  end if;

  -- Satu slot hanya untuk satu aksesori per pengguna.
  delete from public.gift_equipment where couple_id = g.couple_id and user_id = uid and slot = slot and gift_id <> g.id;

  insert into public.gift_equipment (gift_id, couple_id, user_id, slot)
  values (g.id, g.couple_id, uid, slot)
  on conflict (gift_id) do update set user_id = excluded.user_id, slot = excluded.slot
  returning * into eq;

  insert into public.gift_history (gift_id, couple_id, actor_id, action, details)
  values (g.id, g.couple_id, uid, 'equipped', 'Dipakai di slot ' || slot);

  return eq;
end;
$$;

create or replace function public.unequip_gift(p_gift uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  eq public.gift_equipment;
begin
  select * into eq from public.gift_equipment where gift_id = p_gift;
  if not found then
    return;
  end if;
  if eq.user_id <> uid or not public.is_couple_member(eq.couple_id) then
    raise exception 'Hanya pemakai yang bisa melepas aksesori ini.' using errcode = '42501';
  end if;

  delete from public.gift_equipment where gift_id = p_gift;
  insert into public.gift_history (gift_id, couple_id, actor_id, action, details)
  values (p_gift, eq.couple_id, uid, 'unequipped', 'Dilepas dari karakter');
end;
$$;

-- ── 10. Ringkasan hari kebersamaan (dipakai Dashboard) ───────────────────────
create or replace function public.couple_summary()
returns table (
  couple_id uuid,
  name text,
  invite_code text,
  coins integer,
  days_together integer,
  member_count integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    c.name,
    c.invite_code,
    c.coins,
    greatest(0, (current_date - coalesce(c.together_since, c.anniversary_date, c.created_at::date)))::int,
    (select count(*)::int from public.couple_members m where m.couple_id = c.id)
  from public.couples c
  where public.is_couple_member(c.id);
$$;

-- ── Grants ───────────────────────────────────────────────────────────────────
revoke execute on function public.generate_invite_code() from public, anon, authenticated;
revoke execute on function public.is_couple_member(uuid) from anon;
revoke execute on function public.is_couple_owner(uuid) from anon;
revoke execute on function public.current_couple_id() from anon;
revoke execute on function public.shares_couple_with(uuid) from anon;
revoke execute on function public.memory_couple_id(uuid) from anon;
revoke execute on function public.gift_couple_id(uuid) from anon;
revoke execute on function public.storage_couple_id(text) from anon;

grant execute on function public.is_couple_member(uuid) to authenticated;
grant execute on function public.is_couple_owner(uuid) to authenticated;
grant execute on function public.current_couple_id() to authenticated;
grant execute on function public.shares_couple_with(uuid) to authenticated;
grant execute on function public.memory_couple_id(uuid) to authenticated;
grant execute on function public.gift_couple_id(uuid) to authenticated;
grant execute on function public.storage_couple_id(text) to authenticated;
grant execute on function public.create_couple(text) to authenticated;
grant execute on function public.join_couple_by_code(text) to authenticated;
grant execute on function public.regenerate_invite_code() to authenticated;
grant execute on function public.leave_couple() to authenticated;
grant execute on function public.toggle_memory_reaction(uuid, text) to authenticated;
grant execute on function public.remove_gift_placement(uuid) to authenticated;
grant execute on function public.equip_gift(uuid) to authenticated;
grant execute on function public.unequip_gift(uuid) to authenticated;
grant execute on function public.couple_summary() to authenticated;

-- Realtime (opsional): publikasikan perubahan tabel dunia ke channel couple.
-- alter publication supabase_realtime add table public.furniture, public.pets, public.gifts, public.gift_placements, public.memories, public.memory_objects;
