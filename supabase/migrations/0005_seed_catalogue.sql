-- ============================================================
-- SONORA · 0005 · Starter catalogue (safe to run more than once)
-- Genres: SONORA's own list. Artists: a few real artists by NAME only,
-- with SONORA's own editorial genre tags (source = 'editorial').
-- MusicBrainz ids (mbid) get filled in later by scripts/musicbrainz-import
-- (MusicBrainz core data such as artist names/ids is CC0).
-- ============================================================

insert into public.genres (slug, name, description) values
  ('bollywood',        'Bollywood',        'Hindi film music: romance, dance and drama.'),
  ('indian-classical', 'Indian Classical', 'Hindustani and Carnatic traditions.'),
  ('punjabi',          'Punjabi',          'Bhangra, Punjabi pop and hip-hop.'),
  ('indie',            'Indie',            'Independent guitar, bedroom and alt-pop.'),
  ('alternative',      'Alternative',      'Left-of-centre rock and pop.'),
  ('rock',             'Rock',             'Guitars, riffs and big choruses.'),
  ('folk',             'Folk',             'Acoustic songs and storytelling.'),
  ('pop',              'Pop',              'Hooks, melodies and charts.'),
  ('electronic',       'Electronic',       'Synths, club music and everything in between.'),
  ('hip-hop',          'Hip-hop',          'Beats, bars and samples.'),
  ('rnb',              'R&B',              'Soul-rooted grooves and smooth vocals.'),
  ('soul',             'Soul',             'Gospel-rooted, emotional vocal music.'),
  ('jazz',             'Jazz',             'Swing, modal, fusion and free.'),
  ('lo-fi',            'Lo-fi',            'Hazy, warm, relaxed beats.'),
  ('ambient',          'Ambient',          'Texture, drift and space.'),
  ('experimental',     'Experimental',     'Sounds that break the rules.'),
  ('classical',        'Classical',        'Orchestral, chamber and solo works.'),
  ('film-score',       'Film Score',       'Music written for the screen.'),
  ('metal',            'Metal',            'Heavy, loud and fast.'),
  ('punk',             'Punk',             'Short, sharp and DIY.'),
  ('afrobeats',        'Afrobeats',        'West African pop and rhythm.'),
  ('k-pop',            'K-pop',            'Korean pop music and idol culture.'),
  ('latin',            'Latin',            'Reggaeton, salsa, cumbia and more.'),
  ('reggae',           'Reggae',           'Jamaican roots, dub and dancehall.')
on conflict (slug) do nothing;

-- Starter artists (names only; no images, no claims about popularity)
insert into public.artists (name, external_source, external_id) values
  ('The Lumineers',  'editorial', 'the-lumineers'),
  ('Radiohead',      'editorial', 'radiohead'),
  ('keshi',          'editorial', 'keshi'),
  ('Goo Goo Dolls',  'editorial', 'goo-goo-dolls'),
  ('Arijit Singh',   'editorial', 'arijit-singh'),
  ('Shreya Ghoshal', 'editorial', 'shreya-ghoshal'),
  ('A. R. Rahman',   'editorial', 'a-r-rahman'),
  ('Pritam',         'editorial', 'pritam')
on conflict (external_source, external_id) do nothing;

-- SONORA editorial genre tags
insert into public.artist_genres (artist_id, genre_id)
select a.id, g.id
  from (values
    ('the-lumineers', 'folk'), ('the-lumineers', 'indie'),
    ('radiohead', 'alternative'), ('radiohead', 'rock'), ('radiohead', 'electronic'),
    ('keshi', 'rnb'), ('keshi', 'lo-fi'), ('keshi', 'pop'),
    ('goo-goo-dolls', 'rock'), ('goo-goo-dolls', 'alternative'),
    ('arijit-singh', 'bollywood'),
    ('shreya-ghoshal', 'bollywood'),
    ('a-r-rahman', 'bollywood'), ('a-r-rahman', 'film-score'),
    ('pritam', 'bollywood'), ('pritam', 'film-score')
  ) as m(artist_key, genre_slug)
  join public.artists a on a.external_source = 'editorial' and a.external_id = m.artist_key
  join public.genres  g on g.slug = m.genre_slug
on conflict do nothing;
