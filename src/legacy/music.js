/* ============================================================
   SONORA — PLAY ANYTHING (Spotify search + official Spotify player)
   - Anyone can search: visitors use SONORA's server search (no login);
     people who connected their own Spotify search with their account
   - Plays the chosen song in Spotify's official embedded player
     (full songs when you're logged in to Spotify Premium in this
      browser, otherwise Spotify's short previews)
   - No song files are copied or stored by SONORA.
   ============================================================ */
(function () {
  "use strict";
  const D = window.SONORA;
  const $ = (s) => document.querySelector(s);
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const toast = (m) => (window.sonoraToast || console.log)(m);
  const SP = () => window.SonoraSpotify;
  const ENV = (import.meta && import.meta.env) || globalThis.__SONORA_TEST_ENV__ || {};
  const SEARCH_URL = ENV.VITE_SUPABASE_URL ? `${ENV.VITE_SUPABASE_URL.replace(/\/$/, "")}/functions/v1/spotify-search` : "";

  // Public search through SONORA's server (the Spotify secret stays on the server)
  async function publicSearch(q) {
    const r = await fetch(`${SEARCH_URL}?q=${encodeURIComponent(q)}`, {
      headers: { apikey: ENV.VITE_SUPABASE_ANON_KEY || "", Authorization: `Bearer ${ENV.VITE_SUPABASE_ANON_KEY || ""}` },
    });
    let body = {}; try { body = await r.json(); } catch {}
    if (!r.ok) { const e = new Error(body.error || `error ${r.status}`); e.status = r.status; e.friendly = body.error; throw e; }
    return body;
  }
  const canSearch = () => (SP() && SP().isConnected()) || !!SEARCH_URL;
  const status = $("#anyStatus"), results = $("#anyResults"), input = $("#anyInput");
  const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;

  // ---------- Quick search chips ----------
  $("#anyChips").innerHTML = (D.quickSearches || []).map((q) => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join("");
  $("#anyChips").addEventListener("click", (e) => { const b = e.target.closest("[data-q]"); if (b) { input.value = b.dataset.q; search(b.dataset.q); } });
  $("#anyForm").addEventListener("submit", (e) => { e.preventDefault(); search(input.value); });

  function notConnected() {
    const why = SP()?.problem?.();
    status.innerHTML = `<span>To search every song, connect your Spotify account first.</span> <button class="text-btn" id="anyConnect">Connect Spotify →</button>${why ? `<br><span class="muted">${esc(why)}</span>` : ""}`;
    $("#anyConnect").onclick = () => SP()?.connect();
  }

  // ---------- Search ----------
  async function search(q) {
    q = (q || "").trim(); if (!q) return;
    if (!canSearch()) { notConnected(); return; }
    const mine = SP() && SP().isConnected();
    status.textContent = `Searching Spotify for “${q}”…`;
    results.innerHTML = Array.from({ length: 5 }, () => `<li class="sk"></li>`).join("");
    try {
      const data = mine ? await SP().api(`/search?type=track&limit=10&q=${encodeURIComponent(q)}`) : await publicSearch(q);
      const items = data.tracks?.items || [];
      if (!items.length) { results.innerHTML = ""; status.textContent = `No songs found for “${q}”. Try another spelling.`; return; }
      status.innerHTML = `${items.length} songs from Spotify for “${esc(q)}” · click ▶ to play`;
      results.innerHTML = items.map((t, i) => {
        const img = t.album?.images?.[t.album.images.length > 1 ? 1 : 0]?.url;
        return `<li style="--i:${i}">
          <button class="any-play" data-uri="${esc(t.uri)}" data-title="${esc(t.name)}" data-artist="${esc(t.artists.map((a) => a.name).join(", "))}" aria-label="Play ${esc(t.name)}">
            <span class="any-art">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : ""}<span class="any-icon">▶</span></span>
            <span class="any-txt"><strong>${esc(t.name)}</strong><span>${esc(t.artists.map((a) => a.name).join(", "))} · ${esc(t.album?.name)}</span></span>
            <span class="mono small muted">${mmss(t.duration_ms)}</span>
          </button>
          <a class="text-btn" href="${esc(t.external_urls?.spotify)}" target="_blank" rel="noopener">Spotify ↗</a>
        </li>`;
      }).join("");
    } catch (e) {
      results.innerHTML = "";
      if (mine && e.status === 401) notConnected();
      else status.textContent = e.friendly || `Spotify search didn't work (${e.message}). Try again in a moment.`;
    }
  }

  // Bollywood poster → live Spotify search instead of the demo filter
  document.addEventListener("click", (e) => {
    const p = e.target.closest('[data-genre="Bollywood"]'); if (!p) return;
    e.stopImmediatePropagation(); e.preventDefault();
    document.getElementById("anything").scrollIntoView({ behavior: "smooth" });
    input.value = "Bollywood hits"; search("Bollywood hits");
  }, true);

  // ---------- Spotify official embed player ----------
  let controller = null, apiLoading = null;
  function loadEmbedApi() {
    if (apiLoading) return apiLoading;
    apiLoading = new Promise((resolve, reject) => {
      window.onSpotifyIframeApiReady = (IFrameAPI) => resolve(IFrameAPI);
      const s = document.createElement("script");
      s.src = "https://open.spotify.com/embed/iframe-api/v1"; s.async = true;
      s.onerror = () => reject(new Error("Spotify player couldn't load (check your internet)."));
      document.body.appendChild(s);
      setTimeout(() => reject(new Error("Spotify player took too long to load.")), 12000);
    });
    return apiLoading;
  }
  async function play(uri, title, artist) {
    const box = $("#spEmbed"), player = $("#player");
    window.sonoraPauseDemo?.();
    player.classList.add("expanded", "spotify-mode"); box.hidden = false;
    $("#pTitle").textContent = title; $("#pArtist").textContent = artist + " · via Spotify";
    try {
      const IFrameAPI = await loadEmbedApi();
      if (!controller) {
        await new Promise((res) => IFrameAPI.createController($("#spEmbedFrame"), { uri, width: "100%", height: 152 }, (c) => { controller = c; res(); }));
      } else controller.loadUri(uri);
      controller.addListener?.("ready", () => controller.play());
      setTimeout(() => controller.play(), 700);
      toast(`Playing “${title}” from Spotify`);
    } catch (e) {
      // Fallback: plain embed
      const id = uri.split(":").pop();
      $("#spEmbedFrame").innerHTML = `<iframe title="Spotify player" src="https://open.spotify.com/embed/track/${encodeURIComponent(id)}?utm_source=sonora" width="100%" height="152" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
      toast("Press ▶ in the Spotify player to start the song.");
    }
  }
  results.addEventListener("click", (e) => { const b = e.target.closest(".any-play"); if (b) play(b.dataset.uri, b.dataset.title, b.dataset.artist); });
  // Going back to demo tones hides Spotify mode
  document.addEventListener("sonora:demo", () => { $("#player").classList.remove("spotify-mode"); try { controller?.pause(); } catch {} $("#spEmbed").hidden = true; });

  // Initial status
  function initStatus() {
    if (SP()?.isConnected()) status.textContent = "Spotify connected — search anything.";
    else if (SEARCH_URL) status.textContent = "Search any song and press ▶. Full songs play if you're logged in to Spotify in this browser; otherwise Spotify plays a short preview.";
    else notConnected();
  }
  document.addEventListener("sonora:spotify", initStatus);
  initStatus();
})();
