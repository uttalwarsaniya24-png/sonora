# SONORA

**Connect through music. Discover people through sound.**

SONORA is a global music discovery and social platform. People show their musical identity (favourite genres and artists), find others with similar taste through **Global Frequency**, explore genres and artists, build collections and follow each other.

> Status: **Phase 2–3 (architecture + database foundation)**. The full visual site runs; accounts and social features are being connected phase by phase. See `docs/FEATURES.md`.

---

## 1. Tech stack

| Part | Tool | Why |
|---|---|---|
| Website | HTML + CSS + vanilla JavaScript, bundled with **Vite** | Keeps the existing design code untouched; Vite adds environment variables, bundling and fast reloads |
| Accounts, database, images | **Supabase** (PostgreSQL, Auth, Storage, Row Level Security) | Real backend without running your own server |
| Hosting | **Vercel** (connected to GitHub) | Every push to GitHub deploys automatically |
| Source code | **GitHub** | History of every change |
| Music playback | Spotify Web API + official Spotify embed | Search and play (Spotify rules limit personal apps to 5 listeners) |
| Music catalogue | SONORA's own tables, artist names/ids from **MusicBrainz** (CC0 core data) | Legitimate, flexible |

## 2. Folder structure

```
app/
├─ index.html              ← the whole current site (unchanged design)
├─ src/
│  ├─ main.js              ← entry: loads the site, then the backend
│  ├─ styles/style.css     ← the entire design system (colours/fonts at the top)
│  ├─ legacy/              ← existing site code, unchanged
│  │  ├─ data.js art.js ui.js gl.js spotify-config.js spotify.js music.js
│  └─ lib/supabase.js      ← backend connection (safe if not configured)
├─ public/                 ← icons, app manifest, service worker (copied as-is)
├─ supabase/
│  ├─ migrations/          ← database setup, run in order in the Supabase SQL Editor
│  └─ tests/               ← TEST-ONLY scripts (never run on the real project)
├─ docs/                   ← architecture, setup guides, feature lists
├─ scripts/                ← future: MusicBrainz import
├─ .env.example            ← list of settings (placeholders only)
├─ vite.config.js  vercel.json  package.json  .gitignore
```

## 3. Run it on your laptop

You need Node.js (already installed: v26 LTS).

```powershell
cd "$env:USERPROFILE\Documents\SONORA\app"
npm install --save-dev vite            # first time only
npm install @supabase/supabase-js      # first time only
npm run dev
```
Open **http://127.0.0.1:5500/**. Stop with `Ctrl + C`.

| Command | What it does |
|---|---|
| `npm run dev` | Development server with instant reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serves the production build locally |

## 4. Environment variables

Copy `.env.example` to `.env.local` and fill in **public** values only:

| Variable | Where to find it | Secret? |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase → Project Settings → API | No |
| `VITE_SUPABASE_ANON_KEY` | Supabase → Project Settings → API (anon / publishable key) | No — safe in the browser because RLS protects the data |
| `VITE_SPOTIFY_CLIENT_ID` | Spotify Developer Dashboard | No |

**Never** put the Supabase service-role/secret key, database password or Spotify Client Secret in any `VITE_` variable or in GitHub. `.env.local` is git-ignored. The app refuses to start the backend if a secret key is detected.

## 5. Supabase setup

Step-by-step guide: **`docs/SUPABASE-SETUP.md`**. In short: create a free project → run the 5 files in `supabase/migrations/` in order in the SQL Editor → set Auth redirect URLs → copy the URL + anon key into `.env.local`.

## 6. Database

Explained table by table in **`docs/ARCHITECTURE.md`**. Every user table has Row Level Security. The rules were verified with 68 automated tests (`supabase/tests/`) covering impersonation, private profiles, blocking, duplicate follows, notifications, storage folders and matching.

## 7. Deployment (GitHub → Vercel)

1. Push this `app/` folder to a GitHub repository.
2. In Vercel: **Add New → Project → Import** the repository. Framework: Vite (auto-detected). Build: `npm run build`, output `dist`.
3. Add the three `VITE_` variables in Vercel → Settings → Environment Variables.
4. Add the Vercel URL to Supabase Auth redirect URLs and as a Spotify Redirect URI.
5. Open the live URL and test (see the checklist in `docs/FEATURES.md`).

## 8. Known limitations

- Spotify playback works for at most **5 listeners** (Spotify's rule for personal apps).
- Album, demo artist and community content on the homepage is **demo content** until the catalogue is connected.
- Privacy Policy and Terms pages are still needed before public sign-ups.

## 9. Roadmap

Phase 4 accounts → 5 profiles & onboarding → 6 social → 7 Global Frequency UI → 8 catalogue, collections, Radar → 9 QA → 10 deploy → 11 live testing. Future (not now): optional recommendation models trained only on data users agreed to share — never on Spotify data.
