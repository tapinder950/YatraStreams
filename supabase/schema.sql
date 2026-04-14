create extension if not exists pgcrypto;

create table if not exists public.streamers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  character_name text not null,
  youtube_id text,
  twitch_id text,
  kick_id text,
  profile_pic text,
  bio text,
  is_live boolean not null default false,
  platform text check (platform in ('youtube', 'twitch', 'kick')),
  last_live_at timestamptz default timezone('utc', now())
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  date timestamptz not null,
  image_url text,
  type text not null default 'event' check (type in ('event', 'highlight'))
);

create table if not exists public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  role text not null default 'user' check (role in ('admin', 'user')),
  favorites text[] not null default '{}',
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.streamers enable row level security;
alter table public.events enable row level security;
alter table public.user_profiles enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.user_profiles
    where id = auth.uid()
      and role = 'admin'
  ) or auth.jwt() ->> 'email' = 'tapinder950@gmail.com';
$$;

drop policy if exists "Public can view streamers" on public.streamers;
create policy "Public can view streamers"
on public.streamers
for select
to anon, authenticated
using (true);

drop policy if exists "Admins can manage streamers" on public.streamers;
create policy "Admins can manage streamers"
on public.streamers
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Public can view events" on public.events;
create policy "Public can view events"
on public.events
for select
to anon, authenticated
using (true);

drop policy if exists "Admins can manage events" on public.events;
create policy "Admins can manage events"
on public.events
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Users can view own profile" on public.user_profiles;
create policy "Users can view own profile"
on public.user_profiles
for select
to authenticated
using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.user_profiles;
create policy "Users can insert own profile"
on public.user_profiles
for insert
to authenticated
with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.user_profiles;
create policy "Users can update own profile"
on public.user_profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

alter publication supabase_realtime add table public.streamers;
alter publication supabase_realtime add table public.events;
alter publication supabase_realtime add table public.user_profiles;
