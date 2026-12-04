/* SONORA — account page: log in, join, forgot password, set new password */
import { signIn, signUp, sendReset, updatePassword, usernameAvailable, getSession, getMyProfile, onAuthChange, isConfigured, debounce, USERNAME_RE } from "../lib/auth.js";

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const next = (params.get("next") || "").replace(/[^a-z0-9_-]/gi, "");   // only simple page names allowed
const forms = { in: $("#formIn"), up: $("#formUp"), forgot: $("#formForgot"), reset: $("#formReset") };
const titles = { in: 'Welcome <span class="accent">back</span>', up: 'Join the <span class="accent">frequency</span>', forgot: 'Reset <span class="accent">password</span>', reset: 'New <span class="accent">password</span>' };

function show(mode) {
  Object.entries(forms).forEach(([k, f]) => (f.hidden = k !== mode));
  $("#authTitle").innerHTML = titles[mode];
  $("#tabIn").setAttribute("aria-selected", String(mode === "in"));
  $("#tabUp").setAttribute("aria-selected", String(mode === "up"));
  $(".auth-tabs").hidden = mode === "reset";
  notice();
  forms[mode].querySelector("input")?.focus();
}
function notice(msg, kind = "err") { const n = $("#notice"); n.hidden = !msg; n.className = "notice " + kind; n.textContent = msg || ""; }
function busy(form, on) { const b = form.querySelector('button[type="submit"]'); b.classList.toggle("loading", on); b.disabled = on; }
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
const strongPw = (p) => p.length >= 8 && /[a-z]/i.test(p) && /\d/.test(p);

async function goAfterLogin() {
  const { data: profile } = await getMyProfile();
  location.href = !profile || !profile.onboarded || !profile.username ? "/onboarding.html" : next ? `/${next}.html` : "/";
}

// tabs & links
$("#tabIn").onclick = () => show("in");
$("#tabUp").onclick = () => show("up");
$("#toForgot").onclick = () => show("forgot");
document.querySelectorAll("[data-back]").forEach((b) => (b.onclick = () => show("in")));
document.querySelectorAll("[data-toggle]").forEach((b) => (b.onclick = () => {
  const i = document.getElementById(b.dataset.toggle); const vis = i.type === "password";
  i.type = vis ? "text" : "password"; b.textContent = vis ? "Hide" : "Show"; b.setAttribute("aria-label", vis ? "Hide password" : "Show password");
}));

// live username check (debounced: one request after typing stops)
const userInput = $("#upUser"), userHint = $("#upUserHint");
let userOk = false;
const checkUser = debounce(async () => {
  const v = userInput.value.trim().toLowerCase();
  if (!USERNAME_RE.test(v)) { userOk = false; userHint.className = "hint bad"; userHint.textContent = "3–24 lowercase letters, numbers or _"; return; }
  userHint.className = "hint"; userHint.textContent = "Checking…";
  const r = await usernameAvailable(v);
  if (userInput.value.trim().toLowerCase() !== v) return;     // user kept typing
  userOk = r.ok; userHint.className = "hint " + (r.ok ? "ok" : "bad"); userHint.textContent = r.ok ? `@${v} is free` : r.reason;
  userInput.setAttribute("aria-invalid", String(!r.ok));
});
userInput.addEventListener("input", () => { userInput.value = userInput.value.toLowerCase().replace(/\s/g, ""); userOk = false; checkUser(); });

// LOG IN
forms.in.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("#inEmail").value, pw = $("#inPw").value;
  if (!validEmail(email) || !pw) return notice("Please enter your email and password.");
  busy(forms.in, true);
  const { error } = await signIn(email, pw);
  busy(forms.in, false);
  if (error) return notice(error);
  notice("Logged in. Taking you in…", "ok");
  goAfterLogin();
});

// JOIN
forms.up.addEventListener("submit", async (e) => {
  e.preventDefault();
  const u = userInput.value.trim().toLowerCase(), email = $("#upEmail").value, pw = $("#upPw").value;
  if (!USERNAME_RE.test(u)) return notice("Usernames use 3–24 lowercase letters, numbers or _.");
  if (!validEmail(email)) return notice("Please enter a valid email address.");
  if (!strongPw(pw)) return notice("Please use at least 8 characters with letters and numbers.");
  if (!$("#upAge").checked) return notice("Please confirm you're 16 or older.");
  busy(forms.up, true);
  if (!userOk) { const r = await usernameAvailable(u); if (!r.ok) { busy(forms.up, false); return notice(`Username: ${r.reason}`); } }
  const { data, error } = await signUp(email, pw, u);
  busy(forms.up, false);
  if (error) return notice(error);
  if (data && data.session) return goAfterLogin();   // email confirmation turned off
  forms.up.reset(); userHint.className = "hint"; userHint.textContent = "";
  notice(`Almost there! We sent a confirmation link to ${email.trim()}. Open it to finish creating your account (check spam too).`, "ok");
});

// FORGOT
forms.forgot.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("#fgEmail").value;
  if (!validEmail(email)) return notice("Please enter a valid email address.");
  busy(forms.forgot, true);
  const { error } = await sendReset(email);
  busy(forms.forgot, false);
  // Same message whether or not the email exists, so nobody can test which emails have accounts
  if (error && !/rate|wait/i.test(error)) return notice(error);
  notice(error || "If that email has a SONORA account, a reset link is on its way.", error ? "err" : "ok");
});

// NEW PASSWORD
forms.reset.addEventListener("submit", async (e) => {
  e.preventDefault();
  const pw = $("#rsPw").value;
  if (!strongPw(pw)) return notice("Please use at least 8 characters with letters and numbers.");
  busy(forms.reset, true);
  const { error } = await updatePassword(pw);
  busy(forms.reset, false);
  if (error) return notice(error);
  notice("Password updated. Taking you in…", "ok");
  setTimeout(goAfterLogin, 900);
});

// Start
(async function start() {
  if (!(await isConfigured())) {
    Object.values(forms).forEach((f) => f.querySelectorAll("input,button").forEach((el) => (el.disabled = true)));
    notice("Accounts aren't switched on yet — SONORA is running in demo mode. (Developer: add Supabase settings to .env.local.)");
    return;
  }
  onAuthChange((event) => { if (event === "PASSWORD_RECOVERY") show("reset"); });
  if (params.get("mode") === "reset") { show("reset"); return; }
  if (params.get("mode") === "join") show("up");
  if (await getSession()) goAfterLogin();   // already logged in
})();
