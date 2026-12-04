/* ============================================================
   SONORA — SUPABASE CLIENT
   Reads PUBLIC settings from environment variables:
     VITE_SUPABASE_URL       e.g. https://xxxx.supabase.co
     VITE_SUPABASE_ANON_KEY  the "anon" / "publishable" key (safe in the browser)
   NEVER put the service_role / secret key in the frontend.
   Security comes from Row Level Security in the database, not from hiding keys.
   ============================================================ */

// In Vite builds settings come from import.meta.env. (__SONORA_TEST_ENV__ is only used by local tests without Vite.)
const env = (import.meta && import.meta.env) || globalThis.__SONORA_TEST_ENV__ || {};
const URL_ = env.VITE_SUPABASE_URL || "";
const KEY = env.VITE_SUPABASE_ANON_KEY || "";

let clientPromise = null;

export function backendStatus() {
  if (!URL_ || !KEY) return "not-configured";
  if (/service_role|sb_secret_/i.test(KEY)) return "unsafe-key";
  return "configured";
}

export function getSupabase() {
  if (clientPromise) return clientPromise;
  const status = backendStatus();
  if (status === "unsafe-key") {
    console.error("SONORA: a SECRET Supabase key was found in the frontend settings. Use the anon/publishable key instead.");
    return (clientPromise = Promise.resolve(null));
  }
  if (status !== "configured") return (clientPromise = Promise.resolve(null));
  // Loaded only when configured, so the site still runs without the package.
  clientPromise = import("@supabase/supabase-js")
    .then(({ createClient }) =>
      createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
    )
    .catch((e) => { console.error("SONORA: could not start Supabase", e); return null; });
  return clientPromise;
}
