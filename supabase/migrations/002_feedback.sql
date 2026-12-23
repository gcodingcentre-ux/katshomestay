-- Run once in the existing Supabase project: SQL Editor > New query.
-- Additive only: this creates a new table and leaves existing rooms/bookings untouched.
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  guest_name text not null check (char_length(guest_name) between 2 and 80),
  rating int not null check (rating between 1 and 5),
  experience text not null check (char_length(experience) between 15 and 1200),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create index if not exists feedback_public_idx on public.feedback (status, created_at desc);
alter table public.feedback enable row level security;
