# SONORA — feature status

Updated: 4 Dec 2026 (Phase 4)

## Working now
- Full visual site: hero, Play anything, shelf, wheel, fan, genres, favourites, particle wave, artist cards, globe, radar strips, My Sound, footer, motion system, installable app
- Spotify sign-in + search + playback (max 5 listeners — Spotify rule)
- Vite project structure, environment variables, Vercel config, security headers
- Database schema, Row Level Security, storage rules, Global Frequency + Radar functions, starter catalogue — **68/68 automated security tests passing** on a local PostgreSQL 16 copy

## Phase 4 — accounts & onboarding (built, tested with a stand-in Supabase)
- `account.html`: log in, join (live username check, password rules, 16+ confirmation), forgot password, set new password, friendly errors, loading states, demo-mode state
- `onboarding.html`: 4 steps — username/name, genres (1–10), artists (search, up to 20), avatar (type/size checks, preview, progress), bio, location, Global Frequency + privacy switches; also used to edit your profile later
- Homepage nav: "Log in" → "@username" menu (Edit profile, Log out); "Finish setup" if onboarding isn't done
- Protected pages send logged-out visitors to log in and back
- Needs a real Supabase project to test end-to-end (see SUPABASE-SETUP.md)

## Built but not yet connected to the website
- Supabase connection (`src/lib/supabase.js`) — waits for your project URL + anon key
- Database functions: `username_available`, `global_frequency`, `compatibility_with`, `radar_stats`

## Still to build (by phase)
- Phase 5: public profile page (/u/username), followers/following counts, profile view for others
- Phase 6: follow/unfollow, followers/following lists, block, report, saved profiles, people search (debounced), notifications
- Phase 7: Global Frequency section (matches, %, shared taste, follow)
- Phase 8: artist & genre pages, saved artists, collections UI, Radar from real data, MusicBrainz import script
- Before public launch: Privacy Policy, Terms, age requirement
- Phase 9–11: full QA, GitHub, Vercel, live testing

## Launch checklist
- [ ] Existing design preserved
- [ ] Public URL works
- [ ] Desktop + mobile
- [~] Register / log in / log out (built; test on real Supabase)
- [~] Profile + preferences saved in Supabase (built; test on real Supabase)
- [~] Profile editing (built)
- [ ] Artist & genre discovery
- [ ] Global Frequency
- [ ] Follow / unfollow
- [ ] Search
- [ ] Saved artists + collections
- [x] RLS policies (tested locally)
- [x] No secret keys in code
- [ ] Loading / error / empty states
- [ ] Production build on Vercel
- [x] README + setup docs (first version)
- [ ] Production site tested
