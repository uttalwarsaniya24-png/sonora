// SONORA · spotify-search (Supabase Edge Function)
// Lets ANY visitor search Spotify songs without logging in to Spotify.
// Uses Spotify's "Client Credentials" flow: the Client Secret stays here on the server,
// stored as a Supabase secret (SPOTIFY_CLIENT_SECRET). It never reaches the website.
// Returns only what the player needs: id, uri, title, artists, album, artwork, length, link.
// Songs themselves are played by Spotify's official embedded player, never by SONORA.

const CLIENT_ID = Deno.env.get("SPOTIFY_CLIENT_ID") ?? "a211584f192d4a3086afeb43a2387058";
const CLIENT_SECRET = Deno.env.get("SPOTIFY_CLIENT_SECRET") ?? "";

// Websites allowed to call this function. Add your live Vercel address here later.
const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "http://127.0.0.1:5500,http://localhost:5500")
  .split(",").map((s) => s.trim()).filter(Boolean);

let token = "", tokenExpires = 0;
const cache = new Map<string, { at: number; body: string }>();   // 10-minute result cache saves Spotify quota
const hits = new Map<string, { n: number; reset: number }>();    // simple per-visitor rate limit

function cors(origin: string | null) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Vary": "Origin",
  };
}
const json = (status: number, body: unknown, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

async function getToken() {
  if (token && Date.now() < tokenExpires - 60_000) return token;
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: "Basic " + btoa(`${CLIENT_ID}:${CLIENT_SECRET}`) },
    body: "grant_type=client_credentials",
  });
  if (!r.ok) throw new Error(`token ${r.status}`);
  const d = await r.json();
  token = d.access_token; tokenExpires = Date.now() + d.expires_in * 1000;
  return token;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const h = cors(origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "GET") return json(405, { error: "Use GET" }, h);
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return json(403, { error: "This website isn't allowed to use SONORA search." }, h);
  if (!CLIENT_SECRET) return json(503, { error: "Search isn't set up yet (missing Spotify secret)." }, h);

  // rate limit: 30 searches per minute per visitor
  const ip = (req.headers.get("x-forwarded-for") ?? "?").split(",")[0].trim();
  const now = Date.now(), rec = hits.get(ip);
  if (!rec || now > rec.reset) hits.set(ip, { n: 1, reset: now + 60_000 });
  else if (++rec.n > 30) return json(429, { error: "Too many searches. Please wait a minute." }, h);

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  if (!q) return json(400, { error: "Type a song or artist to search." }, h);

  const key = q.toLowerCase();
  const hit = cache.get(key);
  if (hit && now - hit.at < 600_000) return new Response(hit.body, { headers: { ...h, "Content-Type": "application/json" } });

  try {
    const t = await getToken();
    const r = await fetch(`https://api.spotify.com/v1/search?type=track&limit=10&q=${encodeURIComponent(q)}`, { headers: { Authorization: `Bearer ${t}` } });
    if (r.status === 429) return json(429, { error: "Spotify is busy right now. Try again in a minute." }, h);
    if (!r.ok) return json(502, { error: `Spotify search failed (${r.status}).` }, h);
    const d = await r.json();
    const items = (d.tracks?.items ?? []).map((x: any) => ({
      id: x.id, uri: x.uri, name: x.name, duration_ms: x.duration_ms,
      artists: (x.artists ?? []).map((a: any) => ({ name: a.name })),
      album: { name: x.album?.name, images: (x.album?.images ?? []).map((i: any) => ({ url: i.url })) },
      external_urls: { spotify: x.external_urls?.spotify },
    }));
    const body = JSON.stringify({ tracks: { items } });
    if (cache.size > 500) cache.clear();
    cache.set(key, { at: now, body });
    return new Response(body, { headers: { ...h, "Content-Type": "application/json" } });
  } catch (_e) {
    return json(502, { error: "Couldn't reach Spotify. Try again in a moment." }, h);
  }
});
