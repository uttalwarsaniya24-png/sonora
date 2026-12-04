# SONORA — Technical architecture

## How the pieces connect

```
Visitor's browser
  │  index.html + style.css + JS (built by Vite, hosted on Vercel)
  │
  ├──► Supabase Auth      sign up / log in / sessions (passwords never touch SONORA's code)
  ├──► Supabase Database  PostgreSQL + Row Level Security (every request checked per user)
  ├──► Supabase Storage   avatars, collection covers (each user writes only in their own folder)
  └──► Spotify            search + official embed player (separate login, max 5 listeners)

Developer laptop ──git push──► GitHub ──auto deploy──► Vercel ──► public URL
```

**Key principle:** the website only holds the *public* Supabase key. What each person may read or change is enforced **inside the database** by RLS policies, so editing the website code in a browser can't bypass it.

## Frontend

- Vite with vanilla JavaScript. The existing design (`src/styles/style.css`) and interactions (`src/legacy/*.js`) are kept as they are and loaded in their original order by `src/main.js`.
- New features are added as separate modules in `src/lib/` and `src/features/` (accounts, profiles, social…), so the design files stay untouched.
- New pages (login, onboarding, profile, settings) will be added as separate HTML pages listed in `vite.config.js`.
- `src/lib/supabase.js` starts the backend only when configured; otherwise the site runs in demo mode.

## Database tables (supabase/migrations/0001)

| Table | What it stores | Relationships |
|---|---|---|
| `profiles` | Username (unique, lowercase), name, avatar, bio, optional location, `is_private`, `discoverable`, `onboarded` | 1-to-1 with a Supabase Auth user; deleted with the account |
| `genres` | Genre catalogue (slug, name, description, optional MusicBrainz id) | used by `artist_genres`, `user_genres` |
| `artists` | Artist catalogue (name, optional MusicBrainz id, external id/source) | used by `artist_genres`, `user_artists`, `saved_artists`, `collection_items` |
| `artist_genres` | Which artist fits which genre (SONORA's own editorial mapping) | artist ↔ genre (many-to-many) |
| `user_genres` / `user_artists` | Each person's favourite genres / artists | profile ↔ genre / artist; duplicates blocked |
| `follows` | Who follows whom | profile → profile; no duplicates, no self-follow |
| `blocks` | Who blocked whom | blocking removes follows and bookmarks both ways |
| `saved_profiles` / `saved_artists` | Private bookmarks | owner only |
| `collections` | Crates: name, description, cover, public/private | owned by a profile |
| `collection_items` | Items inside a crate (artist link or external id such as a Spotify track id, title, type) | belongs to a collection |
| `reports` | Reports about profiles, reviewed by admins | one open report per person per profile |
| `notifications` | "New follower" etc. | created only by the database; user can only mark read |

**Deliberately not created:** `connection_requests` (would duplicate `follows`; private profiles currently can't be followed — approval-based following can be added later), `saved_items` (no second content type yet), moods (optional — can be added as `moods` + `user_moods` in the same pattern).

## Security rules (0002) — who can do what

| Data | Read | Write |
|---|---|---|
| Profiles | Anyone, except people in a block relationship | Only your own; can't change your id |
| Music taste, collections, follow lists | You, or anyone if your profile is public and not blocked | Only your own |
| Catalogue | Everyone | Admins only (SQL editor) |
| Blocks, saved items | Only you | Only you |
| Reports | Only your own | Create only; no editing |
| Notifications | Only yours | Mark read only |
| Storage | Public images | Only inside the folder named with your user id |

Logged-out visitors can read public data but can never write anything.

## Global Frequency (0004)

Transparent rule-based score, 0–100:

- genre match = shared genres ÷ all genres either person picked
- artist match = shared artists ÷ all artists either person picked
- **score = 100 × (0.6 × artist match + 0.4 × genre match)**; if neither person picked artists, genres alone count (and vice versa)

Runs inside the database (`global_frequency()`), returns at most 50 people who share at least one pick, never the whole user list. Private, non-discoverable and blocked people are excluded automatically. People with no picks get no list (the UI asks them to add tastes) instead of a misleading 0%. It is a simple similarity indicator, not a scientific measure.

## Music Radar (0004)

`radar_stats()` returns only counts of fans per genre/artist from SONORA's own data, excluding private profiles, and only items with **3+ fans** so individual tastes can't be identified. If there's not enough data, the UI shows clearly labelled editorial content.

## Music catalogue & MusicBrainz

- MusicBrainz **core data** (artist names/types, genre entities, ids) is CC0 — usable freely.
- MusicBrainz **genre/tag associations** are supplementary data under CC BY-NC-SA 3.0 (non-commercial, attribution, share-alike) — so SONORA keeps **its own editorial** artist→genre mapping instead.
- API rules: ~1 request/second per IP and a User-Agent with contact details (e.g. `SONORA/0.3 ( email )`). So SONORA imports artists once with a slow script (`scripts/`), stores them in Supabase, and never calls MusicBrainz from visitors' browsers.

## Future machine learning (not built)

Possible later: recommendations from SONORA's own preference tables (user_genres/user_artists/follows), e.g. taste clustering. Requirements: explicit user consent, minimal data, no Spotify data (Spotify's terms forbid it), and the rule-based score stays as a transparent fallback.
