-- ============================================================
-- SONORA · 0002 · Security: Row Level Security, helpers, triggers
-- Every user-related table is locked down HERE, in the database.
-- Hiding a button in the website is never the security layer.
-- ============================================================

-- Helper functions live in a PRIVATE schema, so they can't be called through the public API.
create schema if not exists private;
grant usage on schema private to anon, authenticated;

-- true if either person has blocked the other
create or replace function private.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select a is not null and b is not null and exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

create or replace function private.is_private(p uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select is_private from public.profiles where id = p), true);
$$;

-- can the current viewer see this person's basic profile card?
create or replace function private.profile_visible(owner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select owner = auth.uid() or not private.is_blocked_between(owner, auth.uid());
$$;

-- can the current viewer see this person's music taste, collections and follow lists?
create or replace function private.can_see_details(owner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select owner = auth.uid()
      or (not private.is_private(owner) and not private.is_blocked_between(owner, auth.uid()));
$$;

grant execute on all functions in schema private to anon, authenticated;

-- ---------- turn on RLS everywhere ----------
alter table public.profiles          enable row level security;
alter table public.genres            enable row level security;
alter table public.artists           enable row level security;
alter table public.artist_genres     enable row level security;
alter table public.user_genres       enable row level security;
alter table public.user_artists      enable row level security;
alter table public.follows           enable row level security;
alter table public.blocks            enable row level security;
alter table public.saved_profiles    enable row level security;
alter table public.saved_artists     enable row level security;
alter table public.collections       enable row level security;
alter table public.collection_items  enable row level security;
alter table public.reports           enable row level security;
alter table public.notifications     enable row level security;

-- ---------- PROFILES ----------
create policy "profiles: visible unless blocked" on public.profiles
  for select to anon, authenticated using (private.profile_visible(id));
create policy "profiles: create own" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles: edit own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------- CATALOGUE (read-only; only admins write via the SQL editor) ----------
create policy "genres: readable" on public.genres for select to anon, authenticated using (true);
create policy "artists: readable" on public.artists for select to anon, authenticated using (true);
create policy "artist_genres: readable" on public.artist_genres for select to anon, authenticated using (true);

-- ---------- MUSIC PREFERENCES ----------
create policy "user_genres: read if allowed" on public.user_genres
  for select to anon, authenticated using (private.can_see_details(user_id));
create policy "user_genres: add own" on public.user_genres
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "user_genres: remove own" on public.user_genres
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "user_artists: read if allowed" on public.user_artists
  for select to anon, authenticated using (private.can_see_details(user_id));
create policy "user_artists: add own" on public.user_artists
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "user_artists: remove own" on public.user_artists
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- FOLLOWS ----------
create policy "follows: read if allowed" on public.follows
  for select to anon, authenticated using (
    follower_id = (select auth.uid()) or following_id = (select auth.uid())
    or (private.can_see_details(follower_id) and private.can_see_details(following_id))
  );
create policy "follows: follow as yourself, not blocked, not private" on public.follows
  for insert to authenticated with check (
    follower_id = (select auth.uid())
    and not private.is_blocked_between(follower_id, following_id)
    and not private.is_private(following_id)
  );
create policy "follows: unfollow or remove a follower" on public.follows
  for delete to authenticated using (follower_id = (select auth.uid()) or following_id = (select auth.uid()));

-- ---------- BLOCKS (only you see who you blocked) ----------
create policy "blocks: read own" on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "blocks: add own" on public.blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "blocks: remove own" on public.blocks for delete to authenticated using (blocker_id = (select auth.uid()));

-- ---------- SAVED (private bookmarks) ----------
create policy "saved_profiles: read own" on public.saved_profiles for select to authenticated using (user_id = (select auth.uid()));
create policy "saved_profiles: add own" on public.saved_profiles for insert to authenticated
  with check (user_id = (select auth.uid()) and not private.is_blocked_between(user_id, profile_id));
create policy "saved_profiles: remove own" on public.saved_profiles for delete to authenticated using (user_id = (select auth.uid()));

create policy "saved_artists: read own" on public.saved_artists for select to authenticated using (user_id = (select auth.uid()));
create policy "saved_artists: add own" on public.saved_artists for insert to authenticated with check (user_id = (select auth.uid()));
create policy "saved_artists: remove own" on public.saved_artists for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- COLLECTIONS ----------
create policy "collections: own, or public from visible people" on public.collections
  for select to anon, authenticated using (
    user_id = (select auth.uid()) or (visibility = 'public' and private.can_see_details(user_id))
  );
create policy "collections: create own" on public.collections for insert to authenticated with check (user_id = (select auth.uid()));
create policy "collections: edit own" on public.collections for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "collections: delete own" on public.collections for delete to authenticated using (user_id = (select auth.uid()));

create policy "collection_items: readable with their collection" on public.collection_items
  for select to anon, authenticated using (exists (select 1 from public.collections c where c.id = collection_id));
create policy "collection_items: add to own collection" on public.collection_items for insert to authenticated
  with check (exists (select 1 from public.collections c where c.id = collection_id and c.user_id = (select auth.uid())));
create policy "collection_items: edit in own collection" on public.collection_items for update to authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from public.collections c where c.id = collection_id and c.user_id = (select auth.uid())));
create policy "collection_items: remove from own collection" on public.collection_items for delete to authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id and c.user_id = (select auth.uid())));

-- ---------- REPORTS (write-only for users; reviewed by admins in the dashboard) ----------
create policy "reports: file as yourself" on public.reports for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy "reports: see your own reports" on public.reports for select to authenticated using (reporter_id = (select auth.uid()));
revoke update, delete on public.reports from anon, authenticated;

-- ---------- NOTIFICATIONS (created only by the database; you can only mark yours as read) ----------
create policy "notifications: read own" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: mark own read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications: delete own" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
revoke insert, update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Logged-out visitors can only read; they can never write.
revoke insert, update, delete on all tables in schema public from anon;

-- ============================================================
-- TRIGGERS
-- ============================================================

-- 1. Create a profile automatically when someone signs up.
--    Username comes from sign-up metadata if valid and free; otherwise it's chosen in onboarding.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  wanted text := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  fname  text := left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 80);
begin
  if wanted !~ '^[a-z0-9_]{3,24}$' or exists (select 1 from public.profiles where username = wanted) then
    wanted := null;
  end if;
  begin
    insert into public.profiles (id, username, full_name) values (new.id, wanted, nullif(fname, ''));
  exception when unique_violation then
    -- someone took the username at the same moment: create the profile without it
    insert into public.profiles (id, username, full_name) values (new.id, null, nullif(fname, ''))
    on conflict (id) do nothing;
  end;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- 2. "New follower" notification.
create or replace function private.notify_follow()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, actor_id, type) values (new.following_id, new.follower_id, 'follow');
  return new;
end $$;
create trigger follows_notify after insert on public.follows
  for each row execute function private.notify_follow();

-- 3. Blocking someone removes follows and bookmarks in both directions.
create or replace function private.apply_block()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows
   where (follower_id = new.blocker_id and following_id = new.blocked_id)
      or (follower_id = new.blocked_id and following_id = new.blocker_id);
  delete from public.saved_profiles
   where (user_id = new.blocker_id and profile_id = new.blocked_id)
      or (user_id = new.blocked_id and profile_id = new.blocker_id);
  delete from public.notifications
   where (user_id = new.blocker_id and actor_id = new.blocked_id);
  return new;
end $$;
create trigger blocks_apply after insert on public.blocks
  for each row execute function private.apply_block();

-- Trigger functions are not meant to be called directly.
revoke execute on function private.handle_new_user(), private.notify_follow(), private.apply_block() from anon, authenticated, public;
