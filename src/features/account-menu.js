/* SONORA — account button in the homepage navigation
   Logged out → "Log in"   ·   Logged in → "@username" with a small menu   ·   Demo mode → hidden */
import { getSession, getMyProfile, signOut, onAuthChange, isConfigured } from "../lib/auth.js";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export async function initAccountMenu() {
  const wrap = document.getElementById("acctWrap"), mobile = document.getElementById("mobileAcct");
  if (!wrap) return;
  if (!(await isConfigured())) { wrap.hidden = true; if (mobile) mobile.hidden = true; return; }

  async function render() {
    const session = await getSession();
    if (!session) {
      wrap.innerHTML = `<a class="acct-btn" href="/account.html">Log in</a>`;
      if (mobile) { mobile.textContent = "Log in"; mobile.href = "/account.html"; }
      return;
    }
    const { data: p } = await getMyProfile();
    if (p && (!p.onboarded || !p.username) && !location.pathname.includes("onboarding")) {
      wrap.innerHTML = `<a class="acct-btn" href="/onboarding.html">Finish setup →</a>`; return;
    }
    const name = p?.username ? "@" + p.username : "Account";
    wrap.innerHTML = `<button class="acct-btn" id="acctBtn" aria-haspopup="true" aria-expanded="false">${esc(name)}</button>
      <div class="acct-menu" id="acctMenu" role="menu" hidden>
        <a role="menuitem" href="/onboarding.html">Edit profile &amp; taste</a>
        <button role="menuitem" id="acctLogout">Log out</button>
      </div>`;
    if (mobile) { mobile.textContent = "Edit profile"; mobile.href = "/onboarding.html"; }
    const btn = document.getElementById("acctBtn"), menu = document.getElementById("acctMenu");
    btn.onclick = (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute("aria-expanded", String(!menu.hidden)); };
    document.addEventListener("click", () => { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); } });
    document.getElementById("acctLogout").onclick = async () => {
      const { error } = await signOut();
      window.sonoraToast?.(error ? error : "Logged out. See you soon ✺");
      render();
    };
  }
  onAuthChange(() => render());
  render();
}
