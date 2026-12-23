-- Run this once in Supabase: SQL Editor > New query
create extension if not exists btree_gist;

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  capacity int not null default 2 check (capacity > 0),
  price_per_night numeric(10,2),          -- leave null to hide the price
  image_url text,
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id),
  guest_name text not null,
  phone text not null,
  guests int not null check (guests > 0),
  check_in date not null,
  check_out date not null,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled')),
  created_at timestamptz not null default now(),
  constraint stay_order check (check_out > check_in),
  -- the database itself refuses overlapping bookings for the same room
  constraint no_double_booking exclude using gist (
    room_id with =, daterange(check_in, check_out, '[)') with &&
  ) where (status <> 'cancelled')
);
create index if not exists bookings_check_in_idx on public.bookings (check_in);

-- Guest feedback is private until an admin changes its status to approved.
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  guest_name text not null check (char_length(guest_name) between 2 and 80),
  rating int not null check (rating between 1 and 5),
  experience text not null check (char_length(experience) between 15 and 1200),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create index if not exists feedback_public_idx on public.feedback (status, created_at desc);

-- Admin password overrides are stored as salted scrypt hashes, never as plain text.
create table if not exists public.admin_credentials (
  id smallint primary key check (id = 1),
  username text not null,
  password_salt text not null,
  password_hash text not null,
  updated_at timestamptz not null default now()
);

-- Lock the tables: only the server (service role key) can read or write.
alter table public.rooms enable row level security;
alter table public.bookings enable row level security;
alter table public.feedback enable row level security;
alter table public.admin_credentials enable row level security;

insert into public.rooms (slug, name, description, capacity, image_url, sort_order) values
 ('mountain-view-room','Mountain View Room','A double bed by a wide window facing the ridge, with attached bathroom.',2,'/images/room-mountain-view.jpg',1),
 ('tea-garden-room','Tea Garden Room','A quiet twin room that opens towards the greenery.',2,'/images/room-tea-garden.jpg',2),
 ('family-suite','Family Suite','Space for four, with a sitting corner for long evenings.',4,'/images/room-family-suite.jpg',3)
on conflict (slug) do nothing;

