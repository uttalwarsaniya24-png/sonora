/* ============================================================
   SONORA — SPOTIFY CONNECTION (Authorization Code + PKCE)
   Official docs: https://developer.spotify.com/documentation/web-api
   - No client secret is used or stored.
   - The access token stays in this browser only (localStorage).
   - Only works when the page is opened from http://127.0.0.1:5500/
   ============================================================ */
(function () {
  "use strict";
  const cfg = window.SONORA_SPOTIFY || {};
  const toast = window.sonoraToast || ((m) => console.log(m));
  const $ = (s) => document.querySelector(s);
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const KEY = "sonora:spotify";
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} }
  };

  // ---------- Helpers ----------
  function randomString(len) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    const v = crypto.getRandomValues(new Uint8Array(len));
    return Array.from(v, (x) => chars[x % chars.length]).join("");
  }
  async function challengeFrom(verifier) {
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    return btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  }
  function whyCantConnect() {
    if (!cfg.clientId) return "Spotify isn't set up yet: paste your app's Client ID into spotify-config.js (see the steps at the top of that file).";
    if (location.protocol === "file:") return "Open SONORA from http://127.0.0.1:5500/ (or its online address) to connect Spotify.";
    if (location.origin + "/" !== new URL(cfg.redirectUri).origin + "/") return `Open SONORA from ${cfg.redirectUri} to connect Spotify (right now it's opened from ${location.protocol === "file:" ? "a file on your computer" : location.origin}).`;
    if (!window.crypto || !crypto.subtle) return "This browser can't create the secure login code. Try the latest Chrome.";
    return null;
  }

  // ---------- Step 1: send the user to Spotify's login page ----------
  async function connect() {
    const problem = whyCantConnect();
    if (problem) { toast(problem); return; }
    const verifier = randomString(64);
    const state = randomString(16);
    sessionStorage.setItem("sonora:pkce", JSON.stringify({ verifier, state }));
    const params = new URLSearchParams({
      client_id: cfg.clientId,
      response_type: "code",
      redirect_uri: cfg.redirectUri,
      code_challenge_method: "S256",
      code_challenge: await challengeFrom(verifier),
      scope: (cfg.scopes || []).join(" "),
      state
    });
    location.assign("https://accounts.spotify.com/authorize?" + params);
  }

  // ---------- Step 2: Spotify sends the user back with ?code= ----------
  async function handleRedirect() {
    const q = new URLSearchParams(location.search);
    if (!q.has("code") && !q.has("error")) return;
    history.replaceState(null, "", location.pathname + "#universe"); // clean the address bar
    if (q.get("error")) { toast(q.get("error") === "access_denied" ? "Spotify connection cancelled." : "Spotify said: " + q.get("error")); return; }
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem("sonora:pkce")); } catch {}
    sessionStorage.removeItem("sonora:pkce");
    if (!saved || saved.state !== q.get("state")) { toast("That Spotify login didn't match this page. Please try Connect again."); return; }
    try {
      const res = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "authorization_code", code: q.get("code"), redirect_uri: cfg.redirectUri, client_id: cfg.clientId, code_verifier: saved.verifier })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error_description || data.error || res.status);
      store.set(KEY, { access: data.access_token, refresh: data.refresh_token, expires: Date.now() + data.expires_in * 1000 });
      toast("Spotify connected 🎧");
    } catch (e) { toast("Couldn't finish the Spotify login: " + e.message); }
  }

  // ---------- Tokens ----------
  async function token() {
    const t = store.get(KEY);
    if (!t) return null;
    if (Date.now() < t.expires - 60000) return t.access;
    if (!t.refresh) return null;
    try {
      const res = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: t.refresh, client_id: cfg.clientId })
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      store.set(KEY, { access: d.access_token, refresh: d.refresh_token || t.refresh, expires: Date.now() + d.expires_in * 1000 });
      return d.access_token;
    } catch { store.del(KEY); return null; }
  }
  async function api(path) {
    const tk = await token();
    if (!tk) throw Object.assign(new Error("not connected"), { status: 401 });
    const res = await fetch("https://api.spotify.com/v1" + path, { headers: { Authorization: "Bearer " + tk } });
    if (!res.ok) throw Object.assign(new Error("Spotify error " + res.status), { status: res.status });
    return res.json();
  }

  function disconnect() {
    store.del(KEY);
    render(null);
    toast("Disconnected from Spotify on this browser. To fully remove access, visit spotify.com/account/apps.");
  }

  // ---------- Show the result on the page ----------
  function render(me, playlists, tops) {
    const box = $("#spotifyState"), btn2 = $("#spotifyBtn2"), btn = $("#spotifyBtn");
    if (!me) {
      box.innerHTML = `<p class="muted">Sign in on Spotify's own page — SONORA never sees your password.</p>`;
      btn.textContent = "Spotify"; btn2.textContent = "Connect Spotify";
      btn.onclick = btn2.onclick = connect;
      return;
    }
    const name = me.display_name || me.id;
    btn.textContent = "Spotify: " + name;
    btn2.textContent = "Disconnect";
    btn.onclick = () => document.getElementById("universe").scrollIntoView();
    btn2.onclick = disconnect;
    const pl = (playlists || []).map((p) => `<li><a href="${esc(p.external_urls?.spotify)}" target="_blank" rel="noopener">${esc(p.name)} ↗</a></li>`).join("");
    const ta = (tops || []).map((a) => `<span class="chip">${esc(a.name)}</span>`).join("");
    box.innerHTML = `
      <p class="mint">✓ Connected as <strong>${esc(name)}</strong></p>
      ${ta ? `<p class="mono small">Your top artists</p><div class="chips">${ta}</div>` : ""}
      ${pl ? `<p class="mono small">Your playlists</p><ul class="sp-list">${pl}</ul>` : `<p class="muted small">No playlists found.</p>`}`;
  }

  async function load() {
    if (!store.get(KEY)) { render(null); return; }
    try {
      const me = await api("/me");
      let playlists = [], tops = [];
      try { playlists = (await api("/me/playlists?limit=10")).items || []; } catch {}
      try { tops = (await api("/me/top/artists?limit=6&time_range=medium_term")).items || []; } catch { /* may be unavailable for some apps */ }
      render(me, playlists, tops);
    } catch (e) {
      if (e.status === 403) toast("Spotify playback on SONORA is open to a small group of test listeners for now. You can still explore everything else!");
      else if (e.status === 401) toast("Spotify login expired — please connect again.");
      else toast("Couldn't load your Spotify data (" + e.message + ").");
      store.del(KEY);
      render(null);
    }
  }

  // ---------- Shared with music.js ----------
  window.SonoraSpotify = { api, connect, isConnected: () => !!store.get(KEY), problem: whyCantConnect };

  // ---------- Start ----------
  $("#spotifyBtn").onclick = $("#spotifyBtn2").onclick = connect;
  handleRedirect().then(load).then(() => document.dispatchEvent(new CustomEvent("sonora:spotify")));
})();
