-- Run this in the Supabase SQL editor to set up the schema

create table sessions (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_at  timestamptz not null default now(),
  tab_count   int not null default 0
);

create table categories (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references sessions(id) on delete cascade,
  name        text not null
);

create table bookmarks (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories(id) on delete cascade,
  url         text not null,
  title       text not null default '',
  favicon     text,
  created_at  timestamptz not null default now()
);

-- Indexes for fast lookups
create index on categories(session_id);
create index on bookmarks(category_id);

-- Allow the extension to insert without auth (anon key)
-- Adjust these policies once you add auth
alter table sessions enable row level security;
alter table categories enable row level security;
alter table bookmarks enable row level security;

create policy "allow all" on sessions for all using (true) with check (true);
create policy "allow all" on categories for all using (true) with check (true);
create policy "allow all" on bookmarks for all using (true) with check (true);
