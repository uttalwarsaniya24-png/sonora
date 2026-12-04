/* ============================================================
   SONORA — SPOTIFY SETTINGS
   1. Create an app at https://developer.spotify.com/dashboard
   2. Add this exact Redirect URI to the app:  http://127.0.0.1:5500/
   3. Paste the app's CLIENT ID between the quotes below and save.

   The Client ID is not a secret. NEVER put the Client Secret here
   (this page uses the PKCE flow, which does not need it).
   ============================================================ */
window.SONORA_SPOTIFY = {
  // Public Client ID (not a secret). Set VITE_SPOTIFY_CLIENT_ID in .env.local / Vercel to change it.
  clientId: (import.meta.env && import.meta.env.VITE_SPOTIFY_CLIENT_ID) || "a211584f192d4a3086afeb43a2387058",
  // Works both on your laptop (http://127.0.0.1:5500/) and online (e.g. https://NAME.github.io/sonora/).
  // Add each address as a Redirect URI in your Spotify app.
  redirectUri: location.origin + location.pathname.replace(/index\.html$/, ""),
  scopes: ["user-read-private", "playlist-read-private", "user-top-read"]
};
