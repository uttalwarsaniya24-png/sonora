import { defineConfig } from "vite";

// Multi-page setup: new pages (login, onboarding, profile, settings) are added to `input` as they are built.
export default defineConfig({
  server: { host: "127.0.0.1", port: 5500, strictPort: true }, // Spotify redirect uses http://127.0.0.1:5500/
  build: {
    outDir: "dist",
    rollupOptions: { input: { main: "index.html", account: "account.html", onboarding: "onboarding.html" } }
  }
});
