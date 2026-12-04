-- ============================================================
-- SONORA · 0004 · App functions (called from the website)
--   username_available(name)        → true/false for sign-up and onboarding
--   global_frequency(limit, offset) → compatible people for the signed-in user
--   compatibility_with(user_id)     → score + shared taste with one person
--   radar_stats()                   → aggregate trends from SONORA's own data
--
-- GLOBAL FREQUENCY SCORE (simple and explainable — not a scientific measure):
--   genre match  = shared genres  / all genres either of you picked   (0–1)
--   artist match = shared artists / all artists either of you picked  (0–1)
--   score = 100 × (0.6 × artist match + 0.4 × genre match)
--   If neither of you picked artists, the score uses genres only (and vice versa).
--   Only people who share at least one genre or artist are returned.
--   Private, non-discoverable and blocked people never appear (enforced by RLS).
-- ============================================================

create or replace function public.username_available(p_username text)
returns boolean language sql stable security definer set search_path = '' as $$
  select lower(p_username) ~ '^[a-z0-9_]{3,24}$'
     and not exists (select 1 from public.profiles where username = lower(p_username));
$$;

-- Core scoring, shared by the two public functions below. Runs with the caller's
-- permissions (security invoker), so RLS hides private/blocked people automatically.
create or replace function private.match_scores(p_me uuid, p_only uuid default null)
returns table (user_id uuid, score int, shared_genres text[], shared_artists text[])
language sql stable security invoker set search_path = '' as $$
  with mg as (select genre_id  from public.user_genres  where user_id = p_me),
       ma as (select artist_id from public.user_artists where user_id = p_me),
       cand as (
         select ug.user_id from public.user_genres ug
          where ug.genre_id in (select genre_id from mg) and ug.user_id <> p_me
            and (p_only is null or ug.user_id = p_only)
         union
         select ua.user_id from public.user_artists ua
          where ua.artist_id in (select artist_id from ma) and ua.user_id <> p_me
            and (p_only is null or ua.user_id = p_only)
       ),
       counts as (
         select c.user_id,
                (select count(*) from mg)::numeric                                                          as g_mine,
                (select count(*) from ma)::numeric                                                          as a_mine,
                (select count(*) from public.user_genres g  where g.user_id = c.user_id)::numeric           as g_theirs,
                (select count(*) from public.user_artists a where a.user_id = c.user_id)::numeric           as a_theirs,
                (select count(*) from public.user_genres g  where g.user_id = c.user_id
                                                             and g.genre_id in (select genre_id from mg))::numeric   as g_shared,
                (select count(*) from public.user_artists a where a.user_id = c.user_id
                                                             and a.artist_id in (select artist_id from ma))::numeric as a_shared
           from cand c
       ),
       j as (
         select user_id,
                case when g_mine + g_theirs - g_shared > 0 then g_shared / (g_mine + g_theirs - g_shared) end as jg,
                case when a_mine + a_theirs - a_shared > 0 then a_shared / (a_mine + a_theirs - a_shared) end as ja
           from counts
       )
  select j.user_id,
         round(100 * case when j.ja is null then j.jg
                          when j.jg is null then j.ja
                          else 0.6 * j.ja + 0.4 * j.jg end)::int,
         array(select gn.name from public.user_genres x join public.genres gn on gn.id = x.genre_id
                where x.user_id = j.user_id and x.genre_id in (select genre_id from mg) order by gn.name),
         array(select ar.name from public.user_artists y join public.artists ar on ar.id = y.artist_id
                where y.user_id = j.user_id and y.artist_id in (select artist_id from ma) order by ar.name)
    from j;
$$;

create or replace function public.global_frequency(p_limit int default 20, p_offset int default 0)
returns table (user_id uuid, username text, full_name text, avatar_url text, location text,
               score int, shared_genres text[], shared_artists text[])
language sql stable security invoker set search_path = '' as $$
  select p.id, p.username, p.full_name, p.avatar_url, p.location, m.score, m.shared_genres, m.shared_artists
    from private.match_scores(auth.uid()) m
    join public.profiles p on p.id = m.user_id          -- RLS: hides people who blocked you / you blocked
   where auth.uid() is not null
     and p.discoverable and not p.is_private and p.username is not null
   order by m.score desc, p.username
   limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$$;

create or replace function public.compatibility_with(p_user uuid)
returns table (score int, shared_genres text[], shared_artists text[])
language sql stable security invoker set search_path = '' as $$
  select m.score, m.shared_genres, m.shared_artists
    from private.match_scores(auth.uid(), p_user) m
   where auth.uid() is not null;
$$;

-- Music Radar: counts only, never names of people. An item needs at least 3 fans to appear,
-- so nobody's individual taste can be worked out from the chart. Private profiles are excluded.
create or replace function public.radar_stats()
returns table (kind text, name text, fans int)
language sql stable security definer set search_path = '' as $$
  (select 'genre', g.name, count(*)::int
     from public.user_genres ug
     join public.genres g on g.id = ug.genre_id
     join public.profiles p on p.id = ug.user_id and not p.is_private
    group by g.name having count(*) >= 3
    order by count(*) desc limit 10)
  union all
  (select 'artist', a.name, count(*)::int
     from public.user_artists ua
     join public.artists a on a.id = ua.artist_id
     join public.profiles p on p.id = ua.user_id and not p.is_private
    group by a.name having count(*) >= 3
    order by count(*) desc limit 10);
$$;

revoke execute on function private.match_scores(uuid, uuid) from public, anon;
grant execute on function private.match_scores(uuid, uuid) to authenticated;
grant execute on function public.username_available(text), public.radar_stats() to anon, authenticated;
revoke execute on function public.global_frequency(int, int), public.compatibility_with(uuid) from public, anon;
grant execute on function public.global_frequency(int, int), public.compatibility_with(uuid) to authenticated;
