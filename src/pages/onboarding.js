/* SONORA — onboarding & edit profile: username, genres, artists, bio, avatar, privacy */
import { getSupabase } from "../lib/supabase.js";
import { requireSession, usernameAvailable, friendly, debounce, USERNAME_RE } from "../lib/auth.js";

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MAX_GENRES = 10, MAX_ARTISTS = 20, MAX_AVATAR = 2 * 1024 * 1024, TYPES = ["image/jpeg", "image/png", "image/webp"];

let sb, uid, profile, step = 1;
const picked = { genres: new Set(), artists: new Map() };   // artists: id -> name
let avatarFile = null, userOk = false;

function notice(msg, kind = "err") { const n = $("#notice"); n.hidden = !msg; n.className = "notice " + kind; n.textContent = msg || ""; if (msg) n.scrollIntoView({ block: "nearest" }); }

function go(n) {
  step = n;
  document.querySelectorAll(".onb-step").forEach((s) => (s.hidden = +s.dataset.step !== n));
  document.querySelectorAll(".steps span").forEach((s, i) => s.classList.toggle("on", i < n));
  $("#stepLabel").textContent = `Step ${n} of 4`;
  notice();
  document.querySelector(`.onb-step[data-step="${n}"] h1`).focus?.();
  scrollTo({ top: 0, behavior: "smooth" });
}

function validateStep(n) {
  if (n === 1) {
    const u = $("#obUser").value.trim().toLowerCase();
    if (!USERNAME_RE.test(u)) return "Usernames use 3–24 lowercase letters, numbers or _.";
    if (!userOk && u !== profile.username) return "Please choose a free username.";
  }
  if (n === 2 && picked.genres.size < 1) return "Pick at least one genre.";
  return null;
}

document.addEventListener("click", (e) => {
  if (e.target.closest("[data-next]")) { const err = validateStep(step); if (err) return notice(err); go(step + 1); }
  if (e.target.closest("[data-prev]")) go(step - 1);
});

// ---------- step 1: username ----------
const ui = $("#obUser"), uh = $("#obUserHint");
const check = debounce(async () => {
  const v = ui.value.trim().toLowerCase();
  if (v === profile.username) { userOk = true; uh.className = "hint ok"; uh.textContent = "That's you"; return; }
  if (!USERNAME_RE.test(v)) { userOk = false; uh.className = "hint bad"; uh.textContent = "3–24 lowercase letters, numbers or _"; return; }
  uh.className = "hint"; uh.textContent = "Checking…";
  const r = await usernameAvailable(v);
  if (ui.value.trim().toLowerCase() !== v) return;
  userOk = r.ok; uh.className = "hint " + (r.ok ? "ok" : "bad"); uh.textContent = r.ok ? `@${v} is free` : r.reason;
});
ui.addEventListener("input", () => { ui.value = ui.value.toLowerCase().replace(/\s/g, ""); userOk = false; check(); });

// ---------- step 2: genres ----------
async function loadGenres() {
  const { data, error } = await sb.from("genres").select("id,name").order("name");
  if (error) return ($("#genreGrid").innerHTML = `<span class="empty-state">Couldn't load genres. Refresh to try again.</span>`);
  $("#genreGrid").innerHTML = data.map((g) => `<button class="pick" data-genre="${g.id}" aria-pressed="${picked.genres.has(g.id)}">${esc(g.name)}</button>`).join("");
  updateGenreCount();
}
function updateGenreCount() { $("#genreCount").textContent = `${picked.genres.size} picked · choose 1–${MAX_GENRES}`; }
$("#genreGrid").addEventListener("click", (e) => {
  const b = e.target.closest("[data-genre]"); if (!b) return;
  const id = +b.dataset.genre;
  if (picked.genres.has(id)) picked.genres.delete(id);
  else { if (picked.genres.size >= MAX_GENRES) return notice(`Up to ${MAX_GENRES} genres.`); picked.genres.add(id); }
  b.setAttribute("aria-pressed", String(picked.genres.has(id))); updateGenreCount(); notice();
});

// ---------- step 3: artists (debounced search) ----------
async function loadArtists(q = "") {
  let query = sb.from("artists").select("id,name").order("name").limit(40);
  if (q) query = query.ilike("name", `%${q.replace(/[%_\\]/g, (c) => "\\" + c)}%`);
  const { data, error } = await query;
  if (error) return ($("#artistGrid").innerHTML = `<span class="empty-state">Couldn't load artists.</span>`);
  const list = [...picked.artists].map(([id, name]) => ({ id, name })).concat((data || []).filter((a) => !picked.artists.has(a.id)));
  $("#artistGrid").innerHTML = list.length ? list.map((a) => `<button class="pick" data-artist="${a.id}" data-name="${esc(a.name)}" aria-pressed="${picked.artists.has(a.id)}">${esc(a.name)}</button>`).join("") : `<span class="empty-state">No artists match “${esc(q)}” yet.</span>`;
  $("#artistCount").textContent = `${picked.artists.size} picked · optional · up to ${MAX_ARTISTS}`;
}
$("#obArtistQ").addEventListener("input", debounce((e) => loadArtists(e.target.value.trim()), 300));
$("#artistGrid").addEventListener("click", (e) => {
  const b = e.target.closest("[data-artist]"); if (!b) return;
  const id = +b.dataset.artist;
  if (picked.artists.has(id)) picked.artists.delete(id);
  else { if (picked.artists.size >= MAX_ARTISTS) return notice(`Up to ${MAX_ARTISTS} artists.`); picked.artists.set(id, b.dataset.name); }
  b.setAttribute("aria-pressed", String(picked.artists.has(id)));
  $("#artistCount").textContent = `${picked.artists.size} picked · optional · up to ${MAX_ARTISTS}`;
});

// ---------- step 4: avatar, bio ----------
$("#obBio").addEventListener("input", (e) => ($("#bioCount").textContent = `${e.target.value.length} / 280`));
$("#obAvatar").addEventListener("change", (e) => {
  const f = e.target.files[0]; const hint = $("#avHint"); avatarFile = null;
  if (!f) return;
  if (!TYPES.includes(f.type)) { hint.className = "hint bad"; hint.textContent = "Please choose a JPG, PNG or WebP image."; e.target.value = ""; return; }
  if (f.size > MAX_AVATAR) { hint.className = "hint bad"; hint.textContent = `That image is ${(f.size / 1048576).toFixed(1)} MB — max 2 MB.`; e.target.value = ""; return; }
  avatarFile = f; hint.className = "hint ok"; hint.textContent = "Looks great — it uploads when you press Finish.";
  const url = URL.createObjectURL(f); $("#avPreview").innerHTML = `<img src="${url}" alt="">`;
});

async function uploadAvatar() {
  if (!avatarFile) return profile.avatar_url || null;
  const bar = $("#avBar"); let p = 10; bar.style.width = "10%";
  const tick = setInterval(() => { p = Math.min(90, p + 8); bar.style.width = p + "%"; }, 150);   // progress estimate while uploading
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[avatarFile.type];
  const path = `${uid}/avatar-${Date.now()}.${ext}`;                                              // inside the user's own folder
  const { error } = await sb.storage.from("avatars").upload(path, avatarFile, { contentType: avatarFile.type, upsert: true, cacheControl: "3600" });
  clearInterval(tick);
  if (error) { bar.style.width = "0"; throw new Error("Avatar upload failed: " + (friendly(error) || "please try another image")); }
  bar.style.width = "100%";
  return sb.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}

async function syncPicks(table, col, ids) {
  const { data: current, error: e0 } = await sb.from(table).select(col).eq("user_id", uid);
  if (e0) throw new Error(friendly(e0));
  const have = new Set((current || []).map((r) => r[col]));
  const add = ids.filter((id) => !have.has(id));
  if (add.length) { const { error } = await sb.from(table).insert(add.map((id) => ({ [col]: id }))); if (error) throw new Error(friendly(error)); }
  const remove = [...have].filter((id) => !ids.includes(id));
  if (remove.length) { const { error } = await sb.from(table).delete().eq("user_id", uid).in(col, remove); if (error) throw new Error(friendly(error)); }
}

// ---------- finish: save everything ----------
$("#finish").addEventListener("click", async () => {
  for (const n of [1, 2]) { const err = validateStep(n); if (err) { go(n); return notice(err); } }
  const btn = $("#finish"); btn.classList.add("loading"); btn.disabled = true; notice();
  try {
    const avatar_url = await uploadAvatar();
    const update = {
      username: $("#obUser").value.trim().toLowerCase(),
      full_name: $("#obName").value.trim() || null,
      bio: $("#obBio").value.trim() || null,
      location: $("#obLoc").value.trim() || null,
      discoverable: $("#obDiscover").checked,
      is_private: $("#obPrivate").checked,
      avatar_url, onboarded: true
    };
    const r1 = await sb.from("profiles").update(update).eq("id", uid);
    if (r1.error) throw new Error(friendly(r1.error));
    // Update preferences safely: add new picks first, then remove the ones you unticked
    await syncPicks("user_genres", "genre_id", [...picked.genres]);
    await syncPicks("user_artists", "artist_id", [...picked.artists.keys()]);
    notice("Saved! Your frequency is tuned. ✺", "ok");
    setTimeout(() => (location.href = "/"), 900);
  } catch (e) {
    notice(e.message || "Couldn't save. Please try again.");
    btn.classList.remove("loading"); btn.disabled = false;
  }
});

// ---------- start ----------
(async function start() {
  sb = await getSupabase();
  if (!sb) { notice("Accounts aren't switched on yet — SONORA is running in demo mode."); document.querySelectorAll("button,input,textarea").forEach((el) => (el.disabled = true)); return; }
  const session = await requireSession(); if (!session) return;
  uid = session.user.id;
  const { data, error } = await sb.from("profiles").select("*").eq("id", uid).single();
  if (error || !data) { notice("We couldn't find your profile. Please log out and in again."); return; }
  profile = data;
  ui.value = profile.username || ""; if (profile.username) { userOk = true; uh.className = "hint ok"; uh.textContent = "That's you"; }
  $("#obName").value = profile.full_name || ""; $("#obBio").value = profile.bio || ""; $("#obLoc").value = profile.location || "";
  $("#bioCount").textContent = `${(profile.bio || "").length} / 280`;
  $("#obDiscover").checked = profile.discoverable; $("#obPrivate").checked = profile.is_private;
  if (profile.avatar_url) $("#avPreview").innerHTML = `<img src="${esc(profile.avatar_url)}" alt="">`;
  else $("#avPreview").textContent = (profile.username || "?")[0].toUpperCase();
  const [g, a] = await Promise.all([
    sb.from("user_genres").select("genre_id").eq("user_id", uid),
    sb.from("user_artists").select("artist_id, artists(name)").eq("user_id", uid)
  ]);
  (g.data || []).forEach((r) => picked.genres.add(r.genre_id));
  (a.data || []).forEach((r) => picked.artists.set(r.artist_id, r.artists?.name || "Artist"));
  if (profile.onboarded) { document.title = "SONORA — Edit your profile"; $("#finish").textContent = "Save changes ✺"; }
  go(1); loadGenres(); loadArtists();
})();
