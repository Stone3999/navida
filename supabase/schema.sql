-- ============================================================
--  Navida · Calendario de adviento
--  Todo vive con prefijo "_navida" para no mezclarse con las
--  tablas que ya existen en este proyecto.
--
--  Ejecuta TODO este archivo en el SQL Editor de Supabase.
--  Es idempotente: puedes volver a correrlo sin romper nada.
-- ============================================================

-- ---------- Tipo ----------
do $$ begin
  create type public._navida_day_kind as enum ('text', 'photo', 'video');
exception when duplicate_object then null; end $$;

-- ---------- Tablas ----------
create table if not exists public._navida_calendars (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  slug        text not null unique
              default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  title       text not null default 'Nuestro calendario',
  subtitle    text,
  signature   text,
  year        int  not null default extract(year from now())::int,
  timezone    text not null default 'America/Mexico_City',
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public._navida_days (
  calendar_id uuid not null references public._navida_calendars (id) on delete cascade,
  day_number  int  not null,
  kind        public._navida_day_kind not null default 'text',
  message     text,
  media_path  text,
  media_name  text,
  song_title  text,
  song_url    text,
  voucher     text,
  updated_at  timestamptz not null default now(),
  primary key (calendar_id, day_number)
);

alter table public._navida_days
  drop constraint if exists _navida_days_day_number_check;
alter table public._navida_days
  add constraint _navida_days_day_number_check check (day_number between 1 and 31);
alter table public._navida_days
  add column if not exists song_title text,
  add column if not exists song_url text,
  add column if not exists voucher text;

create index if not exists _navida_days_calendar_idx
  on public._navida_days (calendar_id);

-- updated_at automático
create or replace function public._navida_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists _navida_calendars_touch on public._navida_calendars;
create trigger _navida_calendars_touch before update on public._navida_calendars
  for each row execute function public._navida_touch_updated_at();

drop trigger if exists _navida_days_touch on public._navida_days;
create trigger _navida_days_touch before update on public._navida_days
  for each row execute function public._navida_touch_updated_at();

-- ---------- RLS ----------
alter table public._navida_calendars enable row level security;
alter table public._navida_days      enable row level security;

drop policy if exists "_navida_own_calendars" on public._navida_calendars;
create policy "_navida_own_calendars" on public._navida_calendars
  for all to authenticated
  using  (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "_navida_own_days" on public._navida_days;
create policy "_navida_own_days" on public._navida_days
  for all to authenticated
  using (exists (
    select 1 from public._navida_calendars c
    where c.id = calendar_id and c.owner_id = auth.uid()
  ))
  with check (exists (
    select 1 from public._navida_calendars c
    where c.id = calendar_id and c.owner_id = auth.uid()
  ));

-- ============================================================
--  Bucket privado "  _navida-media"
--  Los archivos solo se entregan con URLs firmadas, y firmar
--  exige permiso de lectura (RLS).
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  '_navida-media', '_navida-media', false, 52428800,
  array['image/jpeg','image/png','image/webp','image/gif','image/avif',
        'video/mp4','video/webm','video/quicktime']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 52428800,
      allowed_mime_types = excluded.allowed_mime_types;

-- Helpers (security definer para consultar tablas sin RLS)
create or replace function public._navida_is_calendar_owner(p_calendar_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public._navida_calendars
    where id = p_calendar_id and owner_id = auth.uid()
  );
$$;

create or replace function public._navida_day_is_unlocked(p_calendar_id uuid, p_day int)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public._navida_calendars c
    where c.id = p_calendar_id
      and c.published
      and (now() at time zone c.timezone)::date >= make_date(c.year, 12, p_day)
  );
$$;

-- Parsea nombres tipo "<calendar_id>/<day>/<archivo>" sin tronar
create or replace function public._navida_can_read_media(p_name text)
returns boolean
language plpgsql stable security definer set search_path = public
as $$
declare
  v_cal uuid;
  v_day int;
begin
  begin
    v_cal := split_part(p_name, '/', 1)::uuid;
    v_day := split_part(p_name, '/', 2)::int;
  exception when others then
    return false;
  end;
  return public._navida_is_calendar_owner(v_cal)
      or public._navida_day_is_unlocked(v_cal, v_day);
end $$;

create or replace function public._navida_can_write_media(p_name text)
returns boolean
language plpgsql stable security definer set search_path = public
as $$
declare
  v_cal uuid;
begin
  begin
    v_cal := split_part(p_name, '/', 1)::uuid;
  exception when others then
    return false;
  end;
  return public._navida_is_calendar_owner(v_cal);
end $$;

drop policy if exists "_navida_media_read"   on storage.objects;
drop policy if exists "_navida_media_write"  on storage.objects;
drop policy if exists "_navida_media_update" on storage.objects;
drop policy if exists "_navida_media_delete" on storage.objects;

create policy "_navida_media_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = '_navida-media' and public._navida_can_read_media(name));

create policy "_navida_media_write" on storage.objects
  for insert to authenticated
  with check (bucket_id = '_navida-media' and public._navida_can_write_media(name));

create policy "_navida_media_update" on storage.objects
  for update to authenticated
  using (bucket_id = '_navida-media' and public._navida_can_write_media(name))
  with check (bucket_id = '_navida-media' and public._navida_can_write_media(name));

create policy "_navida_media_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = '_navida-media' and public._navida_can_write_media(name));

-- ============================================================
--  RPCs públicas (las usa el link de invitado)
-- ============================================================

--  Portada + estado de las 31 puertas, SIN contenido bloqueado.
create or replace function public._navida_get_public_calendar(p_slug text)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  c public._navida_calendars;
  v_owner boolean;
  v_days jsonb;
begin
  select * into c from public._navida_calendars where slug = p_slug;
  if c.id is null then
    return jsonb_build_object('error', 'not_found');
  end if;

  v_owner := auth.uid() is not null and c.owner_id = auth.uid();

  if not c.published and not v_owner then
    return jsonb_build_object('error', 'unpublished');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'day', n,
           'unlock_at', (make_date(c.year, 12, n)::timestamp at time zone c.timezone),
           'unlocked', v_owner or (now() at time zone c.timezone)::date >= make_date(c.year, 12, n)
         ) order by n), '[]'::jsonb)
    into v_days
    from generate_series(1, 31) as n;

  return jsonb_build_object(
    'id', c.id,
    'slug', c.slug,
    'title', c.title,
    'subtitle', c.subtitle,
    'signature', c.signature,
    'year', c.year,
    'timezone', c.timezone,
    'published', c.published,
    'is_owner', v_owner,
    'server_now', now(),
    'days', v_days
  );
end $$;

-- Contenido de un día SOLO si ya se puede abrir.
create or replace function public._navida_open_day(p_slug text, p_day int)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  c public._navida_calendars;
  d public._navida_days;
  v_owner boolean;
begin
  if p_day < 1 or p_day > 31 then
    return jsonb_build_object('error', 'not_found');
  end if;

  select * into c from public._navida_calendars where slug = p_slug;
  if c.id is null then
    return jsonb_build_object('error', 'not_found');
  end if;

  v_owner := auth.uid() is not null and c.owner_id = auth.uid();

  if not c.published and not v_owner then
    return jsonb_build_object('error', 'unpublished');
  end if;

  if not v_owner
     and (now() at time zone c.timezone)::date < make_date(c.year, 12, p_day) then
    return jsonb_build_object(
      'error', 'locked',
      'unlock_at', (make_date(c.year, 12, p_day)::timestamp at time zone c.timezone)
    );
  end if;

  select * into d from public._navida_days
   where calendar_id = c.id and day_number = p_day;

  if d.calendar_id is null then
    return jsonb_build_object('error', 'empty', 'day', p_day);
  end if;

  if coalesce(trim(d.message), '') = ''
     and d.media_path is null
     and d.song_url is null
     and d.voucher is null then
    return jsonb_build_object('error', 'empty', 'day', p_day);
  end if;

  return jsonb_build_object(
    'day', p_day,
    'kind', d.kind,
    'message', d.message,
    'media_path', d.media_path,
    'media_name', d.media_name,
    'song_title', d.song_title,
    'song_url', d.song_url,
    'voucher', d.voucher
  );
end $$;

grant execute on function public._navida_get_public_calendar(text) to anon, authenticated;
grant execute on function public._navida_open_day(text, int)        to anon, authenticated;

-- Listo. Si todo salió bien verás "Success. No rows returned".
