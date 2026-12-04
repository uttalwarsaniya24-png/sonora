/* ============================================================
   SONORA v2 — CONTENT
   Demo artists/albums are fictional. "favourites" are real artists:
   SONORA only shows their names and searches Spotify for them.
   Album art is generated from "art" + "palette" (see art.js).
   ============================================================ */
window.SONORA = {
  brand: "SONORA",

  // art styles: orb | rings | blob | pixel | bubble | moon | ribbon | type | heads
  albums: [
    { id: "a1", title: "Drifted Entities", artist: "Healing Static", year: 2026, genre: "Electronic", section: "new", art: "rings", palette: ["#7B2CFF", "#FF8A1F", "#1B0F2E"], vinyl: "black" },
    { id: "a2", title: "Flashover", artist: "Petra Sextet", year: 2026, genre: "Jazz", section: "new", art: "moon", palette: ["#9FE3CF", "#FF513B", "#101010"], vinyl: "splatter" },
    { id: "a3", title: "Phönix", artist: "Lowlight Bloom", year: 2025, genre: "Ambient", section: "featured", art: "orb", palette: ["#FF8FB1", "#25D9FF", "#2A1030"], vinyl: "teal" },
    { id: "a4", title: "Echoes of the Child's Mind", artist: "Face the Day", year: 2025, genre: "Experimental", section: "featured", art: "bubble", palette: ["#0E2A47", "#F5D6B0", "#FF513B"], vinyl: "blue" },
    { id: "a5", title: "Inherited Dream", artist: "Lemańczyk Electric Band", year: 2024, genre: "Jazz", section: "trending", art: "ribbon", palette: ["#0B1F14", "#FF513B", "#F2EDE4"], vinyl: "red" },
    { id: "a6", title: "Unity III", artist: "Ignu", year: 2026, genre: "Hip-hop", section: "trending", art: "heads", palette: ["#3A1D2E", "#F0A8A0", "#FFB800"], vinyl: "pinkfog" },
    { id: "a7", title: "Liquid Hands", artist: "Northfall", year: 2025, genre: "Metal", section: "recent", art: "blob", palette: ["#101010", "#D8D8D8", "#C8F52A"], vinyl: "lime" },
    { id: "a8", title: "Kre", artist: "Signal / Noise", year: 2026, genre: "Electronic", section: "new", art: "type", palette: ["#7B2CFF", "#FF3DA8", "#101010"], vinyl: "violet" },
    { id: "a9", title: "Grid Theory", artist: "Amara Vale", year: 2024, genre: "R&B", section: "recent", art: "pixel", palette: ["#5B3BFF", "#3DF5B0", "#101010"], vinyl: "green" },
    { id: "a10", title: "Saltwater Static", artist: "Mira Okonkwo", year: 2026, genre: "Electronic", section: "featured", art: "orb", palette: ["#FF513B", "#7B2CFF", "#0D0D12"], vinyl: "splatter" },
    { id: "a11", title: "Monsoon Tapes", artist: "Kaveri Sound System", year: 2026, genre: "Bollywood", section: "new", art: "ribbon", palette: ["#FF8A1F", "#FF3DA8", "#1B0F2E"], vinyl: "red" },
    { id: "a12", title: "Blue Hour Sessions", artist: "Inés Duarte Quartet", year: 2024, genre: "Jazz", section: "trending", art: "moon", palette: ["#1A2BFF", "#25D9FF", "#F2EDE4"], vinyl: "blue" }
  ],

  genres: [
    { name: "Bollywood", count: "live", color: "#FF8A1F" },
    { name: "Electronic", count: "03", color: "#25D9FF" },
    { name: "Indie", count: "live", color: "#3DF5B0" },
    { name: "Rock", count: "live", color: "#FF513B" },
    { name: "Jazz", count: "03", color: "#1A2BFF" },
    { name: "Hip-hop", count: "01", color: "#FFB800" },
    { name: "R&B", count: "01", color: "#FF3DA8" },
    { name: "Ambient", count: "01", color: "#0E3B4A" },
    { name: "Experimental", count: "01", color: "#7B2CFF" },
    { name: "Metal", count: "01", color: "#D8D8D8" }
  ],

  // Your favourites (real artists): name only + a search word for Spotify.
  favourites: [
    { name: "The Lumineers", art: "moon", palette: ["#F2EDE4", "#FF513B", "#1B1410"], wide: true },
    { name: "Radiohead", art: "pixel", palette: ["#FF513B", "#101010", "#F2EDE4"] },
    { name: "keshi", art: "orb", palette: ["#FF8FB1", "#7B2CFF", "#101010"] },
    { name: "Goo Goo Dolls", art: "ribbon", palette: ["#25D9FF", "#FF8A1F", "#0B1220"], orange: true },
    { name: "Arijit Singh", art: "rings", palette: ["#FF8A1F", "#FF3DA8", "#1B0F2E"] },
    { name: "A. R. Rahman", art: "bubble", palette: ["#0E2A47", "#FFB800", "#FF513B"], wide: true, orange: true },
    { name: "Shreya Ghoshal", art: "blob", palette: ["#3A1D2E", "#FF8FB1", "#F2EDE4"] },
    { name: "Pritam", art: "type", palette: ["#FF513B", "#FFB800", "#101010"] }
  ],

  // Fictional demo artists for the card carousel
  artists: [
    { name: "Mira Okonkwo", genre: "Electronic", city: "Lagos", art: "orb", palette: ["#FF513B", "#7B2CFF", "#0D0D12"], bio: "Builds glowing club music from harbour field recordings." },
    { name: "Kaito Arai", genre: "Ambient", city: "Tokyo", art: "moon", palette: ["#25D9FF", "#FF3DA8", "#0D1030"], bio: "Slow synth drift recorded on late trains." },
    { name: "Velvet Ruin", genre: "Rock", city: "Berlin", art: "blob", palette: ["#FF8A1F", "#101010", "#FF513B"], bio: "Four friends, one amp, too much reverb." },
    { name: "Kaveri Sound System", genre: "Bollywood", city: "Mumbai", art: "ribbon", palette: ["#FF8A1F", "#FF3DA8", "#1B0F2E"], bio: "Filmi samples flipped into monsoon dance music." },
    { name: "Amara Vale", genre: "R&B", city: "Nairobi", art: "pixel", palette: ["#5B3BFF", "#3DF5B0", "#101010"], bio: "Soft gravity, slow grooves, late hours." }
  ],

  communities: [
    { city: "Mumbai", country: "India", lat: 19.1, lon: 72.9, scene: "Bollywood, indie & electronic" },
    { city: "Lagos", country: "Nigeria", lat: 6.5, lon: 3.4, scene: "Afrobeats & alté" },
    { city: "Tokyo", country: "Japan", lat: 35.7, lon: 139.7, scene: "City pop & ambient" },
    { city: "Berlin", country: "Germany", lat: 52.5, lon: 13.4, scene: "Techno & experimental" },
    { city: "São Paulo", country: "Brazil", lat: -23.5, lon: -46.6, scene: "MPB & baile" },
    { city: "Seoul", country: "South Korea", lat: 37.6, lon: 127.0, scene: "R&B & indie" },
    { city: "Mexico City", country: "Mexico", lat: 19.4, lon: -99.1, scene: "Cumbia & post-punk" },
    { city: "Reykjavík", country: "Iceland", lat: 64.1, lon: -21.9, scene: "Ambient & post-rock" }
  ],

  radar: [
    { type: "Release", title: "Monsoon Tapes — full album", meta: "Kaveri Sound System · demo listing", pattern: "circles" },
    { type: "Festival", title: "Tide & Static Weekend", meta: "Demo festival · 3 stages", pattern: "lines" },
    { type: "Article", title: "Why the vinyl crate is still the best search engine", meta: "Demo editorial · 6 min read", pattern: "dots" }
  ],

  // Demo player: tones generated in the browser (not recordings)
  tracks: [
    { title: "Harbour Drift", artist: "Mira Okonkwo", albumId: "a10", notes: [220, 277.18, 329.63] },
    { title: "Drifted Entities", artist: "Healing Static", albumId: "a1", notes: [196, 246.94, 293.66] },
    { title: "Phönix", artist: "Lowlight Bloom", albumId: "a3", notes: [174.61, 220, 261.63] },
    { title: "Blue Hour", artist: "Inés Duarte Quartet", albumId: "a12", notes: [146.83, 185, 220] }
  ],

  quickSearches: ["Arijit Singh", "Shreya Ghoshal", "A. R. Rahman", "Pritam", "Bollywood party", "Lo-fi Bollywood", "The Lumineers", "Radiohead", "keshi", "Goo Goo Dolls"],

  ticker: ["SIDE A: Drifted Entities", "MUMBAI community: monsoon listening night (demo)", "PLAY ANYTHING: search every song on Spotify", "GENRE OF THE WEEK: Bollywood", "COLLECT: start your first crate", "RADAR: Tide & Static Weekend (demo)"]
};
