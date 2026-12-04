/* ============================================================
   SONORA — APP ENTRY
   Loads the existing site (unchanged design + interactions) in the
   original order, then starts the backend connection (Supabase).
   ============================================================ */

// 1. Existing site, in the same order the old <script> tags used
import "./legacy/data.js";            // demo content
import "./legacy/art.js";             // generated album art
import "./legacy/ui.js";              // all sections, player, motion
import "./legacy/gl.js";              // WebGL hero, particle wave, terrain
import "./legacy/spotify-config.js";  // Spotify Client ID (public)
import "./legacy/spotify.js";         // Spotify sign-in
import "./legacy/music.js";           // "Play anything"

// 2. Backend (Supabase). The site keeps working if it isn't configured yet.
import { getSupabase, backendStatus } from "./lib/supabase.js";
import { initAccountMenu } from "./features/account-menu.js";

getSupabase().then((sb) => {
  window.SonoraBackend = { supabase: sb, status: backendStatus() };
  document.dispatchEvent(new CustomEvent("sonora:backend", { detail: backendStatus() }));
  if (!sb) console.info("SONORA: backend not configured yet — running in demo mode.");
  initAccountMenu();
});

// 3. Installable app (service worker) — production only
if ("serviceWorker" in navigator && location.protocol !== "file:" && import.meta.env?.PROD) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
