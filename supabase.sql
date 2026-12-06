-- Jalankan sekali di Supabase: SQL Editor > New query > tempel semua > Run.

-- 1) Data tiap pengguna (satu baris per akun, isinya seluruh data kalkulator)
create table if not exists public.user_data (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.user_data enable row level security;

drop policy if exists "user_data select own" on public.user_data;
drop policy if exists "user_data insert own" on public.user_data;
drop policy if exists "user_data update own" on public.user_data;
drop policy if exists "user_data delete own" on public.user_data;
create policy "user_data select own" on public.user_data for select using (auth.uid() = user_id);
create policy "user_data insert own" on public.user_data for insert with check (auth.uid() = user_id);
create policy "user_data update own" on public.user_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_data delete own" on public.user_data for delete using (auth.uid() = user_id);

-- 2) Link bagikan (ringkasan baca-saja). Tidak ada akses baca publik ke tabel;
--    link dibuka lewat fungsi get_share yang hanya mengembalikan satu baris sesuai id.
create table if not exists public.shares (
  id         text primary key check (char_length(id) between 8 and 32),
  owner      uuid not null references auth.users (id) on delete cascade,
  data       jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.shares enable row level security;

drop policy if exists "shares select own" on public.shares;
drop policy if exists "shares insert own" on public.shares;
drop policy if exists "shares delete own" on public.shares;
create policy "shares select own" on public.shares for select using (auth.uid() = owner);
create policy "shares insert own" on public.shares for insert with check (auth.uid() = owner);
create policy "shares delete own" on public.shares for delete using (auth.uid() = owner);

create or replace function public.get_share(p_id text)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select data from public.shares where id = p_id
$$;
revoke all on function public.get_share(text) from public;
grant execute on function public.get_share(text) to anon, authenticated;

-- 3) Izin akses API untuk akun yang sudah login.
--    Wajib kalau opsi "Grant API access to new tables automatically" saat membuat proyek TIDAK dicentang.
--    Aman dijalankan ulang. Keamanan per akun tetap dijaga oleh aturan RLS di atas.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.user_data to authenticated;
grant select, insert, delete on public.shares to authenticated;
