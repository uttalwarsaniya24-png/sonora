-- ============================================================
-- SONORA · 0001 · Core schema
-- Run in Supabase → SQL Editor (in order: 0001, 0002, 0003, 0004, 0005).
-- Creates tables, constraints, indexes and timestamps. No security yet (0002).
-- ============================================================

create extension if not exists pg_trgm with schema extensions;   -- fast "contains" search

-- ---------- shared helper: keep updated_at fresh ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ============================================================
-- A. PROFILES — one per account (id = the Supabase Auth user id)
-- ============================================================
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  username      text unique
                check (username ~ '^[a-z0-9_]{3,24}$'),          -- lowercase, 3–24 chars, letters/numbers/_
  full_name     text check (char_length(full_name) <= 80),
  avatar_url    text check (char_length(avatar_url) <= 500),
  bio           text check (char_length(bio) <= 280),
  location      text check (char_length(location) <= 80),         -- optional, user-controlled
  is_private    boolean not null default false,                   -- hides music taste, collections & lists
  discoverable  boolean not null default true,                    -- appears in Global Frequency matches
  onboarded     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create index profiles_username_trgm on public.profiles using gin (username extensions.gin_trgm_ops);
create index profiles_full_name_trgm on public.profiles using gin (full_name extensions.gin_trgm_ops);

-- ============================================================
-- B. GENRES and C. ARTISTS — the music catalogue (read-only for users)
-- ============================================================
create table public.genres (
  id           bigint generated always as identity primary key,
  slug         text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name         text not null unique check (char_length(name) between 2 and 60),
  description  text check (char_length(description) <= 400),
  image_url    text,
  mbid         uuid unique,                      -- MusicBrainz genre id (core data, CC0), optional
  created_at   timestamptz not null default now()
);

create table public.artists (
  id               bigint generated always as identity primary key,
  name             text not null check (char_length(name) between 1 and 200),
  sort_name        text,
  country          text check (char_length(country) <= 2),       -- ISO code if known
  image_url        text,
  mbid             uuid unique,                  -- MusicBrainz artist id (core data, CC0)
  external_source  text check (external_source in ('musicbrainz', 'spotify', 'editorial')),
  external_id      text,
  created_at       timestamptz not null default now(),
  unique (external_source, external_id)
);
create index artists_name_trgm on public.artists using gin (name extensions.gin_trgm_ops);

-- Many-to-many: an artist can belong to several genres.
-- SONORA keeps its OWN editorial mapping (MusicBrainz genre tags are CC BY-NC-SA, so we don't import them).
create table public.artist_genres (
  artist_id  bigint not null references public.artists (id) on delete cascade,
  genre_id   bigint not null references public.genres (id) on delete cascade,
  primary key (artist_id, genre_id)
);
create index artist_genres_genre on public.artist_genres (genre_id);

-- ============================================================
-- D. MUSIC PREFERENCES — what each person loves
-- ============================================================
create table public.user_genres (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  genre_id    bigint not null references public.genres (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (user_id, genre_id)                                    -- no duplicate picks
);
create index user_genres_genre on public.user_genres (genre_id);

create table public.user_artists (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  artist_id   bigint not null references public.artists (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (user_id, artist_id)
);
create index user_artists_artist on public.user_artists (artist_id);

-- ============================================================
-- E. SOCIAL — follows, blocks, saved profiles
-- ============================================================
create table public.follows (
  id            bigint generated always as identity primary key,
  follower_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  following_id  uuid not null references public.profiles (id) on delete cascade,
  created_at    timestamptz not null default now(),
  unique (follower_id, following_id),                            -- no duplicate follows
  check (follower_id <> following_id)                            -- no self-follow
);
create index follows_following on public.follows (following_id);

create table public.blocks (
  id          bigint generated always as identity primary key,
  blocker_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked on public.blocks (blocked_id);

create table public.saved_profiles (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (user_id, profile_id),
  check (user_id <> profile_id)
);

-- ============================================================
-- F. SAVED MUSIC
-- ============================================================
create table public.saved_artists (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  artist_id   bigint not null references public.artists (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (user_id, artist_id)
);

-- ============================================================
-- G/H. COLLECTIONS ("crates") and their items
-- ============================================================
create table public.collections (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name             text not null check (char_length(name) between 1 and 80),
  description      text check (char_length(description) <= 500),
  cover_image_url  text check (char_length(cover_image_url) <= 500),
  visibility       text not null default 'public' check (visibility in ('public', 'private')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create trigger collections_updated before update on public.collections
  for each row execute function public.set_updated_at();
create index collections_user on public.collections (user_id);
create index collections_name_trgm on public.collections using gin (name extensions.gin_trgm_ops);

create table public.collection_items (
  id                 bigint generated always as identity primary key,
  collection_id      uuid not null references public.collections (id) on delete cascade,
  artist_id          bigint references public.artists (id) on delete set null,
  external_music_id  text check (char_length(external_music_id) <= 200),   -- e.g. a Spotify track id (link only)
  external_source    text check (external_source in ('spotify', 'musicbrainz', 'other')),
  title              text not null check (char_length(title) between 1 and 200),
  item_type          text not null check (item_type in ('artist', 'album', 'track', 'other')),
  created_at         timestamptz not null default now()
);
create index collection_items_collection on public.collection_items (collection_id);

-- ============================================================
-- I. SAFETY & NOTIFICATIONS
-- ============================================================
create table public.reports (
  id                bigint generated always as identity primary key,
  reporter_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reported_user_id  uuid not null references public.profiles (id) on delete cascade,
  reason            text not null check (reason in ('spam', 'harassment', 'impersonation', 'inappropriate', 'underage', 'other')),
  details           text check (char_length(details) <= 1000),
  status            text not null default 'open' check (status in ('open', 'reviewed', 'actioned', 'dismissed')),
  created_at        timestamptz not null default now(),
  check (reporter_id <> reported_user_id)
);
-- one open report per person per profile (stops report spam)
create unique index reports_one_open on public.reports (reporter_id, reported_user_id) where status = 'open';

create table public.notifications (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,   -- who receives it
  actor_id    uuid references public.profiles (id) on delete cascade,           -- who caused it
  type        text not null check (type in ('follow')),                          -- more types later
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_unread on public.notifications (user_id, created_at desc);
