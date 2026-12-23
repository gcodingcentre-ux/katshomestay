-- Run once in the existing Supabase project: SQL Editor > New query.
-- Adds a private, single-row store for salted password hashes.
create table if not exists public.admin_credentials (
  id smallint primary key check (id = 1),
  username text not null,
  password_salt text not null,
  password_hash text not null,
  updated_at timestamptz not null default now()
);
alter table public.admin_credentials enable row level security;
