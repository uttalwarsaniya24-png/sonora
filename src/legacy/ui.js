/* ============================================================
   SONORA v2 — PAGE LOGIC + MOTION (no libraries)
   ============================================================ */
(function () {
  "use strict";
  const D = window.SONORA, ART = window.SonoraArt;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = { get(k, f) { try { const v = localStorage.getItem("sonora2:" + k); return v ? JSON.parse(v) : f; } catch { return f; } }, set(k, v) { try { localStorage.setItem("sonora2:" + k, JSON.stringify(v)); } catch {} } };
  const albumById = (id) => D.albums.find((a) => a.id === id);
  const coverOf = (a, label) => ART.cover(a.id || a.name, a.art, a.palette, label);
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, nx: 0.5, ny: 0.5 };
  addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.nx = e.clientX / innerWidth; mouse.ny = e.clientY / innerHeight; });

  $$("[data-brand]").forEach((el) => (el.textContent = D.brand));

  // ---------- Toast ----------
  let tt; function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2800); }
  window.sonoraToast = toast;

  // ---------- Preloader ----------
  const pre = $("#preloader");
  $("#preWord").innerHTML = [...D.brand].map((c, i) => `<span style="animation-delay:${i * 60}ms">${c}</span>`).join("");
  if (reduce) pre.classList.add("done");
  else { let n = 0; const c = $("#preCount"); const iv = setInterval(() => { n = Math.min(100, n + 4 + Math.floor(Math.random() * 12)); c.textContent = String(n).padStart(3, "0"); if (n >= 100) { clearInterval(iv); setTimeout(() => pre.classList.add("done"), 200); } }, 60); }

  // ---------- Ticker ----------
  $("#ticker").innerHTML = D.ticker.concat(D.ticker).map((t) => `<span>${esc(t)}</span>`).join("");

  // ---------- Hero contour lines (SVG) ----------
  (function contours() {
    const svg = $("#contours"); let html = "";
    for (let i = 0; i < 26; i++) {
      const r = 120 + i * 34, pts = [];
      for (let k = 0; k <= 64; k++) { const a = (k / 64) * Math.PI * 2, w = Math.sin(a * 3 + i * 0.4) * (8 + i * 1.6) + Math.cos(a * 5 - i * 0.3) * 6; pts.push(`${(Math.cos(a) * (r + w)).toFixed(1)},${(Math.sin(a) * (r + w) * 0.62).toFixed(1)}`); }
      html += `<polyline points="${pts.join(" ")}" fill="none" stroke="#ff4b2b" stroke-opacity="${0.5 - i * 0.016}" stroke-width="1"/>`;
    }
    svg.setAttribute("viewBox", "-900 -560 1800 1120"); svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    svg.innerHTML = `<g id="contourG">${html}</g>`;
  })();

  // ---------- Crate ----------
  let crate = store.get("crate", []);
  const inCrate = (k) => crate.some((c) => c.key === k);
  function toggleCrate(item) {
    if (inCrate(item.key)) { crate = crate.filter((c) => c.key !== item.key); toast(`Removed “${item.title}”`); }
    else { crate.unshift(item); toast(`Saved “${item.title}” to your crate`); }
    store.set("crate", crate); renderCrate(); renderSleeves(); updateSave();
  }
  function renderCrate() {
    $("#crateCount").textContent = crate.length;
    $("#crateList").innerHTML = crate.length ? crate.map((c) => { const a = albumById(c.albumId); return `<li><span class="mini">${a ? coverOf(a) : ""}</span><span><strong>${esc(c.title)}</strong><br><span class="muted small">${esc(c.artist)} · ${c.kind}</span></span><button class="text-btn" data-rm="${esc(c.key)}" aria-label="Remove ${esc(c.title)}">✕</button></li>`; }).join("") : `<li class="muted" style="display:block">Empty for now. Hit + Crate on any record.</li>`;
  }
  $("#crateList").addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { const it = crate.find((c) => c.key === b.dataset.rm); if (it) toggleCrate(it); } });
  $("#clearCrate").addEventListener("click", () => { crate = []; store.set("crate", crate); renderCrate(); renderSleeves(); updateSave(); toast("Crate cleared"); });

  // ---------- Shelf: sleeves with vinyl ----------
  let shelfFilter = "all", genreFilter = null;
  function renderSleeves() {
    const list = D.albums.filter((a) => (shelfFilter === "all" || a.section === shelfFilter) && (!genreFilter || a.genre === genreFilter)).slice(0, 8);
    const box = $("#sleeves");
    if (!list.length) { box.innerHTML = `<p class="empty">No demo records here yet. <button class="text-btn" id="resetShelf">Show all</button></p>`; $("#resetShelf").onclick = () => { genreFilter = null; setShelfTab("all"); }; return; }
    box.innerHTML = list.map((a) => { const k = "album:" + a.id, s = inCrate(k); return `
      <article class="sleeve" data-album="${a.id}" tabindex="0" role="button" aria-label="Play a demo tone for ${esc(a.title)}">
        <div class="rec">${ART.vinyl(a.vinyl)}</div>
        <div class="art">${coverOf(a, a.artist)}</div>
        <div class="sleeve-meta"><div><h3>${esc(a.title)}</h3><p>${esc(a.artist)}</p><div class="tags">${a.year} · ${esc(a.genre)} · demo</div></div></div>
        <div class="sleeve-actions"><button class="text-btn ${s ? "saved" : ""}" data-save="${a.id}" aria-pressed="${s}">${s ? "✓ In crate" : "+ Crate"}</button><button class="text-btn" data-find="${esc(a.genre)}">More ${esc(a.genre)} on Spotify</button></div>
      </article>`; }).join("");
    if (genreFilter) $("#sleeves").insertAdjacentHTML("afterbegin", `<p class="empty">Showing ${esc(genreFilter)} · <button class="text-btn" id="clearGenre">Show all</button></p>`), ($("#clearGenre").onclick = () => { genreFilter = null; renderSleeves(); });
  }
  $("#sleeves").addEventListener("click", (e) => {
    const s = e.target.closest("[data-save]"); if (s) { e.stopPropagation(); const a = albumById(s.dataset.save); toggleCrate({ key: "album:" + a.id, kind: "Album", title: a.title, artist: a.artist, albumId: a.id }); return; }
    const f = e.target.closest("[data-find]"); if (f) { e.stopPropagation(); spotifySearch(f.dataset.find + " hits"); return; }
    const card = e.target.closest("[data-album]"); if (card) playAlbum(card.dataset.album, card);
  });
  $("#sleeves").addEventListener("keydown", (e) => { const c = e.target.closest("[data-album]"); if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); playAlbum(c.dataset.album, c); } });
  function setShelfTab(f) { shelfFilter = f; $$("#shelfTabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.f === f))); renderSleeves(); }
  $("#shelfTabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setShelfTab(b.dataset.f); });

  // ---------- Spotify search bridge (music.js owns the form) ----------
  function spotifySearch(q) {
    const input = $("#anyInput"); input.value = q;
    go("play");
    setTimeout(() => $("#anyForm").requestSubmit(), reduce ? 0 : 700);
  }

  // ---------- Wheel ----------
  let wheelIdx = 0, wheelRot = 0;
  const wheelAlbums = D.albums;
  $("#wheelRing").innerHTML = wheelAlbums.map((a, i) => `<div class="wheel-item" data-w="${i}" role="button" tabindex="0" aria-label="${esc(a.title)}">${coverOf(a)}</div>`).join("");
  function layoutWheel() {
    const n = wheelAlbums.length, R = $("#wheelStage").clientWidth * 0.39;
    $$(".wheel-item").forEach((el, i) => {
      const ang = (i / n) * 360 - 90;
      el.style.transform = `rotate(${ang}deg) translate(${R}px) rotate(${90}deg)`;
      el.classList.toggle("on", i === wheelIdx);
    });
    $("#wheelRing").style.transform = `rotate(${wheelRot}deg)`;
    const a = wheelAlbums[wheelIdx]; $("#wheelTitle").textContent = a.title; $("#wheelArtist").textContent = `${a.artist} · ${a.year} · demo`;
  }
  function wheelTo(i) { const n = wheelAlbums.length; const d = ((i - wheelIdx) % n + n) % n; const step = d > n / 2 ? d - n : d; wheelIdx = (i + n) % n; wheelRot -= step * (360 / n); layoutWheel(); }
  $("#wheelPrev").onclick = () => wheelTo(wheelIdx - 1); $("#wheelNext").onclick = () => wheelTo(wheelIdx + 1);
  $("#wheelPlay").onclick = () => playAlbum(wheelAlbums[wheelIdx].id);
  $("#wheelRing").addEventListener("click", (e) => { const it = e.target.closest("[data-w]"); if (it) wheelTo(+it.dataset.w); });
  addEventListener("resize", layoutWheel);
  // drag to spin
  (function () { const st = $("#wheelStage"); let down = false, sx = 0; st.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; down = true; sx = e.clientX; }); addEventListener("pointerup", () => (down = false)); addEventListener("pointermove", (e) => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 60) { wheelTo(wheelIdx + (dx < 0 ? 1 : -1)); sx = e.clientX; } }); })();

  // ---------- Fan stack ----------
  const fanAlbums = D.albums.slice(2, 9); let fanFront = 3;
  $("#fanStage").innerHTML = fanAlbums.map((a, i) => `<div class="fan-card" data-fan="${i}" role="button" tabindex="0" aria-label="${esc(a.title)}">${coverOf(a)}<span class="fan-label">${esc(a.title)} — ${esc(a.artist)}</span></div>`).join("");
  function layoutFan() {
    const w = $("#fanStage").clientWidth;
    $$(".fan-card").forEach((el, i) => {
      const d = i - fanFront, ad = Math.abs(d);
      el.style.transform = d === 0 ? `translateZ(120px)` : `translateX(${d * Math.min(120, w / 9)}px) translateZ(${-ad * 90}px) rotateY(${d < 0 ? 52 : -52}deg)`;
      el.style.zIndex = 50 - ad; el.style.filter = `brightness(${1 - ad * 0.13})`; el.classList.toggle("front", d === 0);
    });
  }
  $("#fanStage").addEventListener("click", (e) => { const c = e.target.closest("[data-fan]"); if (!c) return; const i = +c.dataset.fan; if (i === fanFront) playAlbum(fanAlbums[i].id); else { fanFront = i; layoutFan(); } });
  $("#fanStage").addEventListener("mousemove", (e) => { if (!fine) return; const r = $("#fanStage").getBoundingClientRect(); const i = Math.round(((e.clientX - r.left) / r.width) * (fanAlbums.length - 1)); if (i !== fanFront) { fanFront = i; layoutFan(); } });
  addEventListener("resize", layoutFan);

  // ---------- Genres hover list ----------
  const floatEl = $("#genreFloat");
  $("#genreList").innerHTML = D.genres.map((g, i) => `<li><button class="genre-row" data-genre="${esc(g.name)}" style="--c:${g.color}"><span class="g-num">${String(i + 1).padStart(2, "0")}</span><span class="g-name">${esc(g.name)}</span><span class="g-count">${g.count === "live" ? "LIVE ON SPOTIFY" : g.count + " DEMO RECORDS"}</span></button></li>`).join("");
  $("#genreList").addEventListener("pointerover", (e) => { const r = e.target.closest(".genre-row"); if (!r || !fine) return; const a = D.albums.find((x) => x.genre === r.dataset.genre) || D.albums[0]; floatEl.innerHTML = coverOf(a); floatEl.classList.add("on"); });
  $("#genreList").addEventListener("pointerleave", () => floatEl.classList.remove("on"));
  $("#genreList").addEventListener("click", (e) => {
    const r = e.target.closest(".genre-row"); if (!r) return;
    const g = D.genres.find((x) => x.name === r.dataset.genre);
    if (g.count === "live") spotifySearch(g.name + " hits");
    else { genreFilter = g.name; shelfFilter = "all"; $$("#shelfTabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.f === "all"))); renderSleeves(); go("shelf"); }
  });

  // ---------- Bento favourites ----------
  $("#bento").innerHTML = D.favourites.map((f) => `<button class="tile ${f.wide ? "wide" : ""} ${f.orange ? "orange" : ""}" data-fav="${esc(f.name)}"><span class="t-name">${esc(f.name)}</span><span class="t-art">${ART.cover(f.name, f.art, f.palette)}</span><span class="t-cta">▶ Play on Spotify</span></button>`).join("");
  $("#bento").addEventListener("click", (e) => { const t = e.target.closest("[data-fav]"); if (t) spotifySearch(t.dataset.fav); });

  // ---------- Artist card carousel ----------
  let cardIdx = 0;
  const follows = store.get("follows", {});
  function renderCards() {
    $("#cardStage").innerHTML = D.artists.map((a, i) => `<article class="a-card" data-card="${i}"><div class="frame">
      <div class="c-art">${coverOf(a)}</div>
      <div class="c-meta"><span class="mono small">${esc(a.genre)} · ${esc(a.city)}</span><span class="mono small muted">DEMO</span></div>
      <h3>${esc(a.name)}</h3><p>${esc(a.bio)}</p>
      <button class="btn btn-ghost follow ${follows[a.name] ? "on" : ""}" data-follow="${esc(a.name)}" style="padding:10px 16px">${follows[a.name] ? "✓ Following" : "Follow"}</button>
    </div></article>`).join("");
    layoutCards();
  }
  function layoutCards() {
    const n = D.artists.length, w = $("#cardStage").clientWidth;
    $$(".a-card").forEach((el, i) => {
      let d = i - cardIdx; if (d > n / 2) d -= n; if (d < -n / 2) d += n;
      const ad = Math.abs(d);
      el.style.transform = `translateX(${d * Math.min(300, w * 0.26)}px) translateZ(${-ad * 220}px) rotateY(${-d * 28}deg)`;
      el.style.opacity = ad > 2 ? "0" : String(1 - ad * 0.25); el.style.zIndex = 10 - ad; el.style.filter = ad ? "brightness(.6) saturate(.8)" : "";
      el.classList.toggle("front", d === 0);
    });
    $("#cardCount").textContent = `${String(cardIdx + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
  }
  $("#cardPrev").onclick = () => { cardIdx = (cardIdx - 1 + D.artists.length) % D.artists.length; layoutCards(); };
  $("#cardNext").onclick = () => { cardIdx = (cardIdx + 1) % D.artists.length; layoutCards(); };
  $("#cardStage").addEventListener("click", (e) => {
    const f = e.target.closest("[data-follow]"); if (f) { const n = f.dataset.follow; follows[n] = !follows[n]; store.set("follows", follows); renderCards(); toast(follows[n] ? `Following ${n} (saved in this browser)` : `Unfollowed ${n}`); return; }
    const c = e.target.closest("[data-card]"); if (c) { cardIdx = +c.dataset.card; layoutCards(); }
  });
  addEventListener("resize", layoutCards);

  // ---------- Radar strips ----------
  $("#strips").innerHTML = D.radar.map((r) => `<article class="strip"><span class="s-disc" aria-hidden="true"></span><div><span class="s-type">${esc(r.type)}</span><h3>${esc(r.title)}</h3><div class="s-meta">${esc(r.meta)}</div></div><span class="s-pattern ${r.pattern}" aria-hidden="true"></span></article>`).join("");

  // ---------- Profile (editable, local) ----------
  ["profileName", "profileBio"].forEach((id) => { const el = document.getElementById(id); const v = store.get(id, null); if (v) el.textContent = v; el.addEventListener("blur", () => { store.set(id, el.textContent.trim()); toast("Profile saved in this browser"); }); el.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); el.blur(); } }); });

  // ---------- Globe ----------
  (function globe() {
    const cv = $("#globe"), ctx = cv.getContext("2d"); let rotY = -1.2, rotX = 0.3, drag = false, lx = 0, ly = 0, sel = 0, on = false;
    const dots = []; const N = 1000; for (let i = 0; i < N; i++) { const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = Math.PI * (3 - Math.sqrt(5)) * i; dots.push([Math.cos(th) * r, y, Math.sin(th) * r]); }
    const V = D.communities.map((c) => { const la = c.lat * Math.PI / 180, lo = c.lon * Math.PI / 180; return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; });
    const cols = ["#FF4B2B", "#3DF5B0", "#25D9FF", "#FF3DA8", "#FFB800", "#7B2CFF"];
    const P = (v) => { let [x, y, z] = v; const cy = Math.cos(rotY), sy = Math.sin(rotY); [x, z] = [x * cy + z * sy, -x * sy + z * cy]; const cx = Math.cos(rotX), sx = Math.sin(rotX); [y, z] = [y * cx - z * sx, y * sx + z * cx]; return [x, y, z]; };
    function size() { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); cv.width = r.width * d; cv.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
    function draw(t) {
      if (!on) return;
      const w = cv.clientWidth, h = cv.clientHeight, R = Math.min(w, h) * 0.42, cx = w / 2, cy = h / 2; ctx.clearRect(0, 0, w, h);
      const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R * 1.1); g.addColorStop(0, "rgba(123,44,255,.25)"); g.addColorStop(1, "rgba(14,14,14,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.1, 0, 7); ctx.fill();
      for (const d of dots) { const [x, y, z] = P(d); if (z < 0) continue; ctx.fillStyle = `rgba(242,237,228,${0.06 + z * 0.4})`; ctx.fillRect(cx + x * R, cy - y * R, 1.7, 1.7); }
      const pts = V.map(P);
      pts.forEach((p, i) => { if (i === sel) return; const a = pts[sel]; if (a[2] < -0.2 && p[2] < -0.2) return; const m = [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2, (a[2] + p[2]) / 2], L = Math.hypot(...m) || 1; ctx.beginPath(); ctx.moveTo(cx + a[0] * R, cy - a[1] * R); ctx.quadraticCurveTo(cx + (m[0] / L) * 1.4 * R, cy - (m[1] / L) * 1.4 * R, cx + p[0] * R, cy - p[1] * R); ctx.strokeStyle = "rgba(255,138,31,.45)"; ctx.lineWidth = 1; ctx.stroke(); });
      pts.forEach((p, i) => { if (p[2] < 0) return; const x = cx + p[0] * R, y = cy - p[1] * R, o = i === sel, pl = reduce ? 0 : (Math.sin(t / 400 + i) + 1) * 3; ctx.fillStyle = cols[i % 6] + "44"; ctx.beginPath(); ctx.arc(x, y, (o ? 8 : 4) + pl, 0, 7); ctx.fill(); ctx.fillStyle = cols[i % 6]; ctx.beginPath(); ctx.arc(x, y, o ? 5 : 3, 0, 7); ctx.fill(); if (o || p[2] > 0.5) { ctx.font = `${o ? 13 : 11}px "Space Mono", monospace`; ctx.fillStyle = o ? "#F2EDE4" : "rgba(242,237,228,.6)"; ctx.fillText(D.communities[i].city.toUpperCase(), x + 10, y - 8); } });
      if (!drag && !reduce) rotY += 0.002;
      requestAnimationFrame(draw);
    }
    cv.addEventListener("pointerdown", (e) => { drag = true; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", (e) => { if (!drag) return; rotY += (e.clientX - lx) * 0.006; rotX = clamp(rotX + (e.clientY - ly) * 0.006, -1.2, 1.2); lx = e.clientX; ly = e.clientY; });
    cv.addEventListener("pointerup", () => (drag = false));
    function select(i) { sel = i; const c = D.communities[i]; rotY = -c.lon * Math.PI / 180; rotX = c.lat * Math.PI / 180 * 0.8; $$("#cityList button").forEach((b, k) => b.classList.toggle("on", k === i)); $("#globeCard").innerHTML = `<p class="mono small muted">${esc(c.country)} · demo community</p><h4>${esc(c.city)}</h4><p class="small muted">${esc(c.scene)}</p>`; }
    $("#cityList").innerHTML = D.communities.map((c, i) => `<li><button data-city="${i}"><span>${esc(c.city)}</span><span class="mono small muted">${esc(c.country)}</span></button></li>`).join("");
    $("#cityList").addEventListener("click", (e) => { const b = e.target.closest("[data-city]"); if (b) select(+b.dataset.city); });
    new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) { size(); requestAnimationFrame(draw); } }).observe(cv);
    addEventListener("resize", size); select(0);
    window.sonoraSelectCity = select;
  })();

  // ---------- Site search overlay ----------
  const ov = $("#searchOverlay"), si = $("#searchInput");
  function openS() { ov.hidden = false; si.value = ""; renderS(""); setTimeout(() => si.focus(), 30); }
  function closeS() { ov.hidden = true; $("#openSearch").focus(); }
  function renderS(q) {
    q = q.trim().toLowerCase();
    const items = [
      ...(q ? [{ kind: "Spotify", label: `Search “${q}” on Spotify`, sub: "every song", go: () => spotifySearch(q) }] : []),
      ...D.albums.map((a) => ({ kind: "Album", label: a.title, sub: a.artist, go: () => { genreFilter = null; setShelfTab("all"); go("shelf"); } })),
      ...D.genres.map((g) => ({ kind: "Genre", label: g.name, sub: g.count === "live" ? "live on Spotify" : "demo records", go: () => $(`.genre-row[data-genre="${g.name}"]`).click() })),
      ...D.favourites.map((f) => ({ kind: "Favourite", label: f.name, sub: "play on Spotify", go: () => spotifySearch(f.name) })),
      ...D.artists.map((a, i) => ({ kind: "Artist", label: a.name, sub: "demo artist", go: () => { cardIdx = i; layoutCards(); go("artists"); } })),
      ...D.communities.map((c, i) => ({ kind: "Community", label: c.city, sub: c.scene, go: () => { window.sonoraSelectCity(i); go("global"); } }))
    ];
    const hits = q ? items.filter((i) => i.kind === "Spotify" || (i.label + " " + i.sub).toLowerCase().includes(q)) : items.slice(0, 8);
    $("#searchResults").innerHTML = hits.map((h, i) => `<li><button data-h="${i}"><span>${esc(h.label)} <span class="muted">— ${esc(h.sub)}</span></span><span class="kind">${h.kind}</span></button></li>`).join("");
    $("#searchResults").onclick = (e) => { const b = e.target.closest("[data-h]"); if (b) { closeS(); hits[+b.dataset.h].go(); } };
  }
  $("#openSearch").onclick = openS; $("#closeSearch").onclick = closeS; si.addEventListener("input", () => renderS(si.value));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden) closeS(); if (e.key === "/" && ov.hidden && !e.target.closest("input,[contenteditable='true']")) { e.preventDefault(); openS(); } });

  // ---------- Mobile menu ----------
  const mm = $("#mobileMenu"), mb = $("#menuBtn");
  mb.onclick = () => { const o = mm.hidden; mm.hidden = !o; mb.setAttribute("aria-expanded", String(o)); };
  mm.addEventListener("click", (e) => { if (e.target.closest("a")) { mm.hidden = true; mb.setAttribute("aria-expanded", "false"); } });

  // ---------- Curtain transitions for every in-page link ----------
  const curtain = $("#curtain");
  function go(id) {
    const t = document.getElementById(id); if (!t) return;
    if (reduce) { t.scrollIntoView(); return; }
    curtain.className = "curtain in";
    setTimeout(() => { t.scrollIntoView({ behavior: "instant" }); history.replaceState(null, "", "#" + id); curtain.className = "curtain out"; setTimeout(() => (curtain.className = "curtain"), 900); }, 560);
  }
  document.addEventListener("click", (e) => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const id = a.getAttribute("href").slice(1); if (!id || !document.getElementById(id)) return; e.preventDefault(); go(id); });

  // ---------- Active nav ----------
  const navIO = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) $$(".nav-links a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id)); }), { rootMargin: "-45% 0px -50% 0px" });
  ["play", "shelf", "genres", "archive", "global", "radar"].forEach((id) => navIO.observe(document.getElementById(id)));

  // ---------- 3D split headlines ----------
  $$(".display, .archive-title > span:not(.archive-disc), .hero-word.bottom").forEach((el) => {
    let i = 0; const label = el.textContent.replace(/\s+/g, " ").trim();
    const walk = (n) => [...n.childNodes].forEach((c) => { if (c.nodeType === 3) { const f = document.createDocumentFragment(); [...c.textContent].forEach((ch) => { const s = document.createElement("span"); if (ch === " ") { s.innerHTML = "&nbsp;"; s.style.display = "inline-block"; } else { s.className = "ch"; s.textContent = ch; s.style.setProperty("--i", i++); } f.appendChild(s); }); c.replaceWith(f); } else if (c.nodeType === 1 && c.tagName !== "BR") walk(c); });
    walk(el); el.classList.add("split"); if (!el.getAttribute("aria-label")) el.setAttribute("aria-label", label);
  });
  const sIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); sIO.unobserve(e.target); } }), { threshold: 0.25 });
  $$(".split").forEach((el) => sIO.observe(el));

  // ---------- Footer word: letters jump to the music / mouse ----------
  const fw = $("#footerWord"); fw.innerHTML = [...fw.textContent].map((c) => `<span>${c}</span>`).join("");

  // ---------- Cursor + magnetic buttons ----------
  const cur = $("#cursor"), cl = $("#cursor span");
  const cp = { x: mouse.x, y: mouse.y };
  if (fine && !reduce) {
    document.documentElement.classList.add("has-cursor");
    document.addEventListener("pointerover", (e) => {
      const lab = e.target.closest(".sleeve") ? "Play" : e.target.closest(".wheel-item,.fan-card") ? "Spin" : e.target.closest(".tile") ? "Spotify" : e.target.closest(".genre-row") ? "Open" : e.target.closest("#globe") ? "Drag" : "";
      const hot = e.target.closest("a,button,[role='button'],input[type='range']");
      cur.classList.toggle("label", !!lab); cur.classList.toggle("hover", !lab && !!hot); cl.textContent = lab;
    });
    document.addEventListener("pointermove", (e) => {
      $$(".btn,.icon-btn,.pill-btn,.p-btn.play").forEach((b) => { const r = b.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); b.style.translate = Math.hypot(dx, dy) < 100 ? `${dx * 0.25}px ${dy * 0.3}px` : ""; });
      const art = e.target.closest(".sleeve .art"); if (art) { const r = art.getBoundingClientRect(); art.style.transform = `perspective(800px) rotateY(${((e.clientX - r.left) / r.width - 0.5) * 24}deg) rotateX(${(0.5 - (e.clientY - r.top) / r.height) * 24}deg) translateX(-4%)`; }
    });
    document.addEventListener("pointerout", (e) => { const art = e.target.closest(".sleeve .art"); if (art && !art.contains(e.relatedTarget)) art.style.transform = ""; });
  }

  // ---------- Player (demo tones via Web Audio) ----------
  const player = $("#player");
  let ti = store.get("track", 0) % D.tracks.length, playing = false, elapsed = 0, last = 0, actx = null, gain = null, voices = [], playingSleeve = null;
  const DUR = 30, fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  function loadTrack() {
    const t = D.tracks[ti], a = albumById(t.albumId);
    $("#pTitle").textContent = t.title; $("#pArtist").textContent = t.artist + " · demo tone";
    $("#pArt").innerHTML = coverOf(a); $("#pArtBig").innerHTML = coverOf(a);
    $("#pQueue").innerHTML = D.tracks.map((q, i) => `<li><button data-q="${i}" class="${i === ti ? "on" : ""}">${String(i + 1).padStart(2, "0")} · ${esc(q.title)} — ${esc(q.artist)}</button></li>`).join("");
    elapsed = 0; prog(); updateSave(); store.set("track", ti);
  }
  function startV() {
    if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); gain = actx.createGain(); gain.connect(actx.destination); const an = actx.createAnalyser(); an.fftSize = 256; gain.connect(an); window.sonoraAnalyser = an; }
    actx.resume(); stopV(); gain.gain.value = ($("#pVol").value / 100) * 0.18;
    voices = D.tracks[ti].notes.map((f, i) => { const o = actx.createOscillator(), g = actx.createGain(), l = actx.createOscillator(), lg = actx.createGain(); o.type = i ? "triangle" : "sine"; o.frequency.value = f; l.frequency.value = 0.15 + i * 0.07; lg.gain.value = 0.25; l.connect(lg); lg.connect(g.gain); g.gain.value = 0.35; o.connect(g); g.connect(gain); o.start(); l.start(); return [o, l]; });
  }
  function stopV() { voices.forEach(([o, l]) => { try { o.stop(); l.stop(); } catch {} }); voices = []; }
  function setPlaying(p) {
    playing = p; player.classList.toggle("playing", p); $("#pPlay").setAttribute("aria-label", p ? "Pause" : "Play");
    $$(".sleeve.playing").forEach((s) => s.classList.remove("playing")); if (p && playingSleeve) playingSleeve.classList.add("playing");
    if (p) { player.classList.remove("spotify-mode"); startV(); last = performance.now(); requestAnimationFrame(tick); } else stopV();
  }
  function tick(now) { if (!playing) return; elapsed += (now - last) / 1000; last = now; if (elapsed >= DUR) { next(); return; } prog(); requestAnimationFrame(tick); }
  function prog() { $("#pSeek").value = (elapsed / DUR) * 100; $("#pCur").textContent = fmt(elapsed); $("#pDur").textContent = fmt(DUR); }
  function next() { ti = (ti + 1) % D.tracks.length; loadTrack(); if (playing) startV(); }
  function prev() { if (elapsed > 3) { elapsed = 0; prog(); return; } ti = (ti - 1 + D.tracks.length) % D.tracks.length; loadTrack(); if (playing) startV(); }
  function playAlbum(id, el) {
    const i = D.tracks.findIndex((t) => t.albumId === id);
    if (i >= 0) { ti = i; loadTrack(); } else { const a = albumById(id); $("#pTitle").textContent = a.title; $("#pArtist").textContent = a.artist + " · demo tone"; $("#pArt").innerHTML = coverOf(a); $("#pArtBig").innerHTML = coverOf(a); }
    playingSleeve = el || null; document.dispatchEvent(new CustomEvent("sonora:demo")); setPlaying(true);
  }
  function updateSave() { const s = inCrate("track:" + ti), b = $("#pSave"); b.textContent = s ? "✓ In crate" : "+ Crate"; b.classList.toggle("saved", s); }
  window.sonoraPauseDemo = () => { if (playing) setPlaying(false); };
  const toggle = () => { document.dispatchEvent(new CustomEvent("sonora:demo")); setPlaying(!playing); };
  $("#pPlay").onclick = toggle; $("#pPlay2").onclick = toggle; $("#pNext").onclick = next; $("#pPrev").onclick = prev;
  $("#pSeek").oninput = (e) => { elapsed = (e.target.value / 100) * DUR; prog(); };
  $("#pVol").oninput = (e) => { if (gain) gain.gain.value = (e.target.value / 100) * 0.18; };
  $("#pExpand").onclick = () => { const x = player.classList.toggle("expanded"); $("#pExpand").setAttribute("aria-expanded", String(x)); };
  $("#pQueueBtn").onclick = () => { const q = $("#pQueue"); q.hidden = !q.hidden; $("#pQueueBtn").setAttribute("aria-expanded", String(!q.hidden)); };
  $("#pQueue").onclick = (e) => { const b = e.target.closest("[data-q]"); if (b) { ti = +b.dataset.q; loadTrack(); setPlaying(true); } };
  $("#pSave").onclick = () => { const t = D.tracks[ti]; toggleCrate({ key: "track:" + ti, kind: "Track", title: t.title, artist: t.artist, albumId: t.albumId }); };
  $("#pSpotify").onclick = () => spotifySearch(D.tracks[ti].artist.includes("Okonkwo") ? "ambient electronic" : D.genres[0].name + " hits");

  // ---------- Main animation loop: scroll scenes, hero, cursor, viz, footer ----------
  const scenes = $$(".scene"), heroDisc = $("#heroDisc"), heroWordTop = $(".hero-word.top"), heroBottom = $(".hero-word.bottom"), contourG = () => $("#contourG"), viz = $("#pViz"), vctx = viz.getContext("2d"), freq = new Uint8Array(128), fwSpans = $$("#footerWord span");
  let level = 0, discRot = 0;
  window.sonoraLevel = () => level;
  function frame(t) {
    const vh = innerHeight, y = scrollY;
    $("#progressLine").style.transform = `scaleX(${y / (document.documentElement.scrollHeight - vh || 1)})`;
    const an = window.sonoraAnalyser;
    if (an && playing) { an.getByteFrequencyData(freq); let s = 0; for (let i = 0; i < 24; i++) s += freq[i]; level = lerp(level, Math.min(1, s / (24 * 150)), 0.25); } else level = lerp(level, 0, 0.06);
    if (!reduce) {
      // hero: disc spins faster with scroll + tilts to mouse; words part
      const hp = clamp(y / (vh * 0.9));
      discRot += 0.25 + hp * 4 + level * 3;
      heroDisc.style.transform = `rotateX(${(mouse.ny - 0.5) * -30 + hp * 50}deg) rotateY(${(mouse.nx - 0.5) * 30}deg) rotateZ(${discRot}deg) scale(${1 + hp * 0.4 + level * 0.06})`;
      heroWordTop.style.transform = `translateY(${-hp * 120}px) scale(${1 + hp * 0.15})`; heroWordTop.style.letterSpacing = `${hp * 0.25}em`;
      heroBottom.style.transform = `translateY(${hp * 120}px)`;
      const cg = contourG(); if (cg) cg.setAttribute("transform", `rotate(${t / 400 % 360}) scale(${1 + hp * 0.6 + level * 0.1})`);
      // sections fly up from 3D space and sink away
      scenes.forEach((s) => {
        const r = s.getBoundingClientRect(); if (r.bottom < -200 || r.top > vh + 200) return;
        const enter = 1 - Math.pow(1 - clamp((vh - r.top) / (vh * 0.7)), 3), leave = clamp((vh * 0.5 - r.bottom) / (vh * 0.6));
        s.style.transform = `perspective(1400px) translateY(${(1 - enter) * 160}px) rotateX(${(1 - enter) * 30 - leave * 12}deg) scale(${0.8 + enter * 0.2 - leave * 0.08})`;
        s.style.opacity = String(clamp(0.1 + enter * 0.9 - leave * 0.5));
      });
      // footer letters bounce with music + mouse proximity
      fwSpans.forEach((sp, i) => { const r = sp.getBoundingClientRect(); if (r.top > vh || r.bottom < 0) return; const d = Math.abs(mouse.x - (r.left + r.width / 2)) / innerWidth; sp.style.transform = `translateY(${-Math.max(0, 0.25 - d) * 160 - level * 40 * Math.sin(t / 120 + i)}px) scaleY(${1 + Math.max(0, 0.25 - d) * 0.8})`; });
      // cursor
      if (fine) { cp.x = lerp(cp.x, mouse.x, 0.2); cp.y = lerp(cp.y, mouse.y, 0.2); cur.style.transform = `translate(${cp.x}px,${cp.y}px) scale(${1 + level * 0.5})`; floatEl.style.left = mouse.x + "px"; floatEl.style.top = mouse.y + "px"; }
    }
    // visualizer
    if (player.classList.contains("expanded")) {
      const w = (viz.width = viz.clientWidth), h = (viz.height = viz.clientHeight), n = 48; vctx.clearRect(0, 0, w, h);
      for (let i = 0; i < n; i++) { const v = an && playing ? freq[Math.floor(i * 1.4)] / 255 : 0.05 + 0.03 * Math.sin(t / 300 + i); const bh = Math.max(2, v * h); vctx.fillStyle = ["#FF4B2B", "#FF8A1F", "#7B2CFF"][i % 3]; vctx.fillRect(i * (w / n), h - bh, w / n - 2, bh); }
    }
    requestAnimationFrame(frame);
  }

  // ---------- Start ----------
  renderSleeves(); renderCrate(); renderCards(); loadTrack(); layoutWheel(); layoutFan();
  requestAnimationFrame(frame);
  if (!reduce) setInterval(() => { if (!document.hidden && $("#wheel").getBoundingClientRect().top < innerHeight && $("#wheel").getBoundingClientRect().bottom > 0) wheelTo(wheelIdx + 1); }, 3200);
})();
