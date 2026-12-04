-- TEST ONLY. Run on a local test database after 00_mock + all migrations. Never run on the real project (it creates fake users).
\set QUIET on
\pset format unaligned
\pset tuples_only on
create schema if not exists t;
create table if not exists t.results (n serial, name text, ok boolean, detail text);
truncate t.results;
-- run SQL as a given user (null = logged-out visitor); expect success or failure
create or replace function t.check(p_name text, p_uid uuid, p_sql text, p_expect text) returns void language plpgsql as $$
declare v_rows bigint; v_err text; v_val text;
begin
  begin
    perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
    execute format('set local role %I', case when p_uid is null then 'anon' else 'authenticated' end);
    if p_expect like 'value:%' then
      execute p_sql into v_val;
    else
      execute p_sql; get diagnostics v_rows = row_count;
    end if;
    reset role;
    if p_expect = 'error' then insert into t.results(name, ok, detail) values (p_name, false, 'expected error, got success ('||v_rows||' rows)');
    elsif p_expect = 'zero' then insert into t.results(name, ok, detail) values (p_name, v_rows = 0, v_rows||' rows');
    elsif p_expect like 'value:%' then insert into t.results(name, ok, detail) values (p_name, coalesce(v_val,'<null>') = substr(p_expect, 7), 'got '||coalesce(v_val,'<null>'));
    else insert into t.results(name, ok, detail) values (p_name, true, v_rows||' rows'); end if;
  exception when others then
    get stacked diagnostics v_err = message_text;
    reset role;
    insert into t.results(name, ok, detail) values (p_name, p_expect = 'error', 'error: '||v_err);
  end;
end $$;

-- ---------- users sign up (trigger creates profiles) ----------
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','a@x.test','{"username":"Saniya","full_name":"Saniya U"}'),
 ('00000000-0000-0000-0000-00000000000b','b@x.test','{"username":"bob_beats"}'),
 ('00000000-0000-0000-0000-00000000000c','c@x.test','{"username":"cara"}'),
 ('00000000-0000-0000-0000-00000000000d','d@x.test','{"username":"dev_private"}'),
 ('00000000-0000-0000-0000-00000000000e','e@x.test','{"username":"saniya"}'),         -- taken → null
 ('00000000-0000-0000-0000-00000000000f','f@x.test','{"username":"x!"}'),             -- invalid → null
 ('00000000-0000-0000-0000-000000000010','g@x.test','{"username":"gia"}'),
 ('00000000-0000-0000-0000-000000000011','h@x.test','{"username":"hana"}');
update profiles set is_private = true where username = 'dev_private';
insert into t.results(name, ok, detail) select 'signup creates 8 profiles', count(*) = 8, count(*)::text from profiles;
insert into t.results(name, ok, detail) select 'username lowercased (Saniya→saniya)', username = 'saniya', username from profiles where id = '00000000-0000-0000-0000-00000000000a';
insert into t.results(name, ok, detail) select 'duplicate username left empty for onboarding', username is null, coalesce(username,'null') from profiles where id = '00000000-0000-0000-0000-00000000000e';
insert into t.results(name, ok, detail) select 'invalid username left empty', username is null, coalesce(username,'null') from profiles where id = '00000000-0000-0000-0000-00000000000f';

\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
\set C '''00000000-0000-0000-0000-00000000000c'''
\set D '''00000000-0000-0000-0000-00000000000d'''
\set G '''00000000-0000-0000-0000-000000000010'''
\set H '''00000000-0000-0000-0000-000000000011'''

-- ---------- profiles ----------
select t.check('edit own profile', :A, $$update profiles set bio = 'indie + bollywood' where id = auth.uid()$$, 'ok');
select t.check('cannot edit someone else''s profile', :A, $$update profiles set bio = 'hacked' where id = '00000000-0000-0000-0000-00000000000b'$$, 'zero');
select t.check('cannot change own id to impersonate', :A, $$update profiles set id = '00000000-0000-0000-0000-00000000000b' where id = auth.uid()$$, 'error');
select t.check('cannot take an existing username', :B, $$update profiles set username = 'saniya' where id = auth.uid()$$, 'error');
select t.check('username must be valid format', :B, $$update profiles set username = 'Bad Name!' where id = auth.uid()$$, 'error');
select t.check('bio max 280 chars', :B, $$update profiles set bio = repeat('x', 281) where id = auth.uid()$$, 'error');
select t.check('visitor can read public profiles', null, $$select count(*)::text from profiles$$, 'value:8');
select t.check('visitor cannot edit profiles', null, $$update profiles set bio = 'x'$$, 'error');
select t.check('username_available: taken', null, $$select username_available('cara')::text$$, 'value:false');
select t.check('username_available: free', null, $$select username_available('new_user')::text$$, 'value:true');

-- ---------- preferences ----------
select t.check('add own genres', :A, $$insert into user_genres (genre_id) select id from genres where slug in ('indie','bollywood','electronic','folk')$$, 'ok');
select t.check('duplicate genre pick rejected', :A, $$insert into user_genres (genre_id) select id from genres where slug = 'indie'$$, 'error');
select t.check('cannot add genres for another user', :A, $$insert into user_genres (user_id, genre_id) select '00000000-0000-0000-0000-00000000000b', id from genres where slug = 'rock'$$, 'error');
select t.check('add own artists', :A, $$insert into user_artists (artist_id) select id from artists where external_id in ('the-lumineers','radiohead','arijit-singh')$$, 'ok');
select t.check('C picks overlapping taste', :C, $$insert into user_genres (genre_id) select id from genres where slug in ('indie','bollywood','pop')$$, 'ok');
select t.check('C picks artists', :C, $$insert into user_artists (artist_id) select id from artists where external_id in ('the-lumineers','radiohead','keshi')$$, 'ok');
select t.check('G picks only genres', :G, $$insert into user_genres (genre_id) select id from genres where slug in ('indie','rock')$$, 'ok');
select t.check('H picks unrelated taste', :H, $$insert into user_genres (genre_id) select id from genres where slug in ('metal')$$, 'ok');
select t.check('private D picks same taste as A', :D, $$insert into user_genres (genre_id) select id from genres where slug in ('indie','bollywood','electronic','folk')$$, 'ok');
select t.check('B picks taste', :B, $$insert into user_genres (genre_id) select id from genres where slug in ('indie','bollywood')$$, 'ok');
select t.check('private profile taste hidden from others', :A, $$select count(*)::text from user_genres where user_id = '00000000-0000-0000-0000-00000000000d'$$, 'value:0');
select t.check('private profile sees own taste', :D, $$select count(*)::text from user_genres where user_id = auth.uid()$$, 'value:4');
select t.check('cannot delete another user''s picks', :A, $$delete from user_genres where user_id = '00000000-0000-0000-0000-00000000000c'$$, 'zero');
select t.check('catalogue is read-only for users', :A, $$insert into genres (slug, name) values ('fake','Fake')$$, 'error');

-- ---------- follows ----------
select t.check('follow someone', :A, $$insert into follows (following_id) values ('00000000-0000-0000-0000-00000000000c')$$, 'ok');
select t.check('duplicate follow rejected', :A, $$insert into follows (following_id) values ('00000000-0000-0000-0000-00000000000c')$$, 'error');
select t.check('self-follow rejected', :A, $$insert into follows (following_id) values (auth.uid())$$, 'error');
select t.check('cannot follow on behalf of someone else', :A, $$insert into follows (follower_id, following_id) values ('00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000c')$$, 'error');
select t.check('cannot follow a private profile (v1 rule)', :A, $$insert into follows (following_id) values ('00000000-0000-0000-0000-00000000000d')$$, 'error');
select t.check('B follows A', :B, $$insert into follows (following_id) values ('00000000-0000-0000-0000-00000000000a')$$, 'ok');
select t.check('A follows B', :A, $$insert into follows (following_id) values ('00000000-0000-0000-0000-00000000000b')$$, 'ok');

-- ---------- notifications ----------
select t.check('follow created a notification for C', :C, $$select count(*)::text from notifications$$, 'value:1');
select t.check('cannot read other people''s notifications', :A, $$select count(*)::text from notifications where user_id <> auth.uid()$$, 'value:0');
select t.check('mark own notification read', :C, $$update notifications set read_at = now()$$, 'ok');
select t.check('cannot rewrite notification contents', :C, $$update notifications set actor_id = auth.uid()$$, 'error');
select t.check('cannot create fake notifications', :A, $$insert into notifications (user_id, type) values ('00000000-0000-0000-0000-00000000000c','follow')$$, 'error');

-- ---------- global frequency ----------
select t.check('A sees compatible people', :A, $$select string_agg(username||':'||score, ',' order by score desc, username) from global_frequency()$$, 'value:cara:46,bob_beats:20,gia:8');
select t.check('private D never appears in matches', :A, $$select count(*)::text from global_frequency() where username = 'dev_private'$$, 'value:0');
select t.check('shared taste listed', :A, $$select array_to_string(shared_genres,'|')||' / '||array_to_string(shared_artists,'|') from global_frequency() where username = 'cara'$$, 'value:Bollywood|Indie / Radiohead|The Lumineers');
select t.check('compatibility_with C', :A, $$select score::text from compatibility_with('00000000-0000-0000-0000-00000000000c')$$, 'value:46');
select t.check('no picks → no matches (not a fake 0%)', '00000000-0000-0000-0000-00000000000e', $$select count(*)::text from global_frequency()$$, 'value:0');
select t.check('visitors cannot run matching', null, $$select count(*) from global_frequency()$$, 'error');

-- ---------- blocks ----------
select t.check('B blocks A', :B, $$insert into blocks (blocked_id) values ('00000000-0000-0000-0000-00000000000a')$$, 'ok');
select t.check('block removed follows both ways', :B, $$select count(*)::text from follows where follower_id in ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b') and following_id in ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b')$$, 'value:0');
select t.check('blocked A cannot see B''s profile', :A, $$select count(*)::text from profiles where username = 'bob_beats'$$, 'value:0');
select t.check('blocked A cannot follow B', :A, $$insert into follows (following_id) values ('00000000-0000-0000-0000-00000000000b')$$, 'error');
select t.check('blocked B gone from A''s matches', :A, $$select count(*)::text from global_frequency() where username = 'bob_beats'$$, 'value:0');
select t.check('A cannot see who blocked them', :A, $$select count(*)::text from blocks$$, 'value:0');

-- ---------- collections ----------
select t.check('C creates public crate', :C, $$insert into collections (name, visibility) values ('Monsoon mix','public')$$, 'ok');
select t.check('C creates private crate', :C, $$insert into collections (name, visibility) values ('Secret crate','private')$$, 'ok');
select t.check('A sees only C''s public crate', :A, $$select string_agg(name, ',') from collections$$, 'value:Monsoon mix');
select t.check('A cannot add to C''s crate', :A, $$insert into collection_items (collection_id, title, item_type) select id, 'spam', 'other' from collections where name = 'Monsoon mix'$$, 'error');
select t.check('C adds to own crate', :C, $$insert into collection_items (collection_id, title, item_type) select id, 'Kesariya', 'track' from collections where name = 'Monsoon mix'$$, 'ok');
select t.check('C cannot move crate to A', :C, $$update collections set user_id = '00000000-0000-0000-0000-00000000000a' where name = 'Monsoon mix'$$, 'error');

-- ---------- saved & reports ----------
select t.check('save an artist', :A, $$insert into saved_artists (artist_id) select id from artists where external_id = 'keshi'$$, 'ok');
select t.check('saved artists are private', :C, $$select count(*)::text from saved_artists$$, 'value:0');
select t.check('report a profile', :A, $$insert into reports (reported_user_id, reason) values ('00000000-0000-0000-0000-000000000011','spam')$$, 'ok');
select t.check('no duplicate open report', :A, $$insert into reports (reported_user_id, reason) values ('00000000-0000-0000-0000-000000000011','spam')$$, 'error');
select t.check('reports hidden from others', :C, $$select count(*)::text from reports$$, 'value:0');
select t.check('reporter cannot edit report', :A, $$update reports set status = 'dismissed'$$, 'error');

-- ---------- storage ----------
select t.check('upload own avatar', :A, $$insert into storage.objects (bucket_id, name) values ('avatars', auth.uid()::text || '/avatar.webp')$$, 'ok');
select t.check('cannot upload into someone else''s folder', :A, $$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-00000000000c/avatar.webp')$$, 'error');
select t.check('cannot overwrite someone else''s file', :C, $$update storage.objects set name = name where bucket_id = 'avatars'$$, 'zero');

-- ---------- radar ----------
select t.check('radar shows only items with 3+ fans (no private)', null, $$select string_agg(name||'='||fans, ',' order by name) from radar_stats()$$, 'value:Bollywood=3,Indie=4');

\pset tuples_only off
select n, case when ok then 'PASS' else 'FAIL' end as result, name, detail from t.results order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from t.results;
