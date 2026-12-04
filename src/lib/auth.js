/* ============================================================
   SONORA — ACCOUNTS (Supabase Auth)
   Passwords are handled entirely by Supabase; SONORA never sees or stores them.
   Every function returns { data, error } with a friendly error message.
   ============================================================ */
import { getSupabase } from "./supabase.js";

export const USERNAME_RE = /^[a-z0-9_]{3,24}$/;
export const page = (name) => `${location.origin}/${name}.html`;

// Turn Supabase errors into plain language
export function friendly(error) {
  if (!error) return null;
  const m = String(error.message || error).toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match. Try again or reset your password.";
  if (m.includes("email not confirmed")) return "Please confirm your email first — check your inbox for the SONORA link.";
  if (m.includes("already registered") || m.includes("already been registered")) return "An account with this email already exists. Try logging in.";
  if (m.includes("password") && (m.includes("least") || m.includes("short") || m.includes("weak"))) return "Please choose a stronger password (at least 8 characters, mixing letters and numbers).";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("network") || m.includes("fetch")) return "Can't reach SONORA's servers. Check your internet connection.";
  if (m.includes("duplicate key") && m.includes("username")) return "That username was just taken. Please pick another.";
  if (m.includes("username_check")) return "Usernames use 3–24 lowercase letters, numbers or _.";
  return "Something went wrong. Please try again.";
}

async function sb() {
  const s = await getSupabase();
  if (!s) throw new Error("not-configured");
  return s;
}
async function wrap(fn) {
  try { const { data, error } = await fn(await sb()); return { data, error: friendly(error), raw: error }; }
  catch (e) { return { data: null, error: e.message === "not-configured" ? "Accounts aren't switched on yet." : friendly(e), raw: e }; }
}

export const isConfigured = async () => !!(await getSupabase());

export async function getSession() {
  const s = await getSupabase(); if (!s) return null;
  const { data } = await s.auth.getSession();
  return data.session || null;
}

export function onAuthChange(cb) {
  getSupabase().then((s) => s && s.auth.onAuthStateChange((event, session) => cb(event, session)));
}

export const signUp = (email, password, username) =>
  wrap((s) => s.auth.signUp({
    email: email.trim(), password,
    options: { data: { username: username.toLowerCase() }, emailRedirectTo: page("onboarding") }
  }));

export const signIn = (email, password) => wrap((s) => s.auth.signInWithPassword({ email: email.trim(), password }));
export const signOut = () => wrap((s) => s.auth.signOut());
export const sendReset = (email) => wrap((s) => s.auth.resetPasswordForEmail(email.trim(), { redirectTo: page("account") + "?mode=reset" }));
export const updatePassword = (password) => wrap((s) => s.auth.updateUser({ password }));

export async function usernameAvailable(name) {
  name = (name || "").toLowerCase();
  if (!USERNAME_RE.test(name)) return { ok: false, reason: "3–24 lowercase letters, numbers or _" };
  const { data, error } = await wrap((s) => s.rpc("username_available", { p_username: name }));
  if (error) return { ok: false, reason: error };
  return data ? { ok: true } : { ok: false, reason: "Taken — try another" };
}

export async function getMyProfile() {
  const session = await getSession(); if (!session) return { data: null, error: null };
  return wrap((s) => s.from("profiles").select("*").eq("id", session.user.id).single());
}

/** Send logged-out visitors to the account page, then back here afterwards. */
export async function requireSession() {
  const session = await getSession();
  if (!session) {
    location.replace(page("account") + "?next=" + encodeURIComponent(location.pathname.replace(/^\//, "").replace(/\.html$/, "")));
    return null;
  }
  return session;
}

export function debounce(fn, ms = 350) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
