/* ============================================================
   SONORA v2 — GENERATIVE ALBUM ART (SVG, no image files)
   Grainy, psychedelic, 3D-looking covers + coloured vinyl.
   window.SonoraArt.cover(seed, art, palette, label?)
   window.SonoraArt.vinyl(kind)
   ============================================================ */
(function () {
  "use strict";
  let uid = 0;
  function rng(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function blobPath(r, cx, cy, rad, pts, wob) {
    const P = [];
    for (let i = 0; i < pts; i++) { const a = (i / pts) * Math.PI * 2, rr = rad * (1 - wob / 2 + r() * wob); P.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
    let d = "";
    for (let i = 0; i < pts; i++) {
      const p0 = P[(i - 1 + pts) % pts], p1 = P[i], p2 = P[(i + 1) % pts], p3 = P[(i + 2) % pts];
      if (i === 0) d += `M${p1[0].toFixed(1)},${p1[1].toFixed(1)}`;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d + "Z";
  }

  function cover(seed, art, pal, label) {
    const r = rng(seed + art), id = "s" + uid++;
    const [a, b, bg] = pal;
    const defs = `
      <radialGradient id="${id}o" cx=".34" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".18" stop-color="${a}"/><stop offset=".7" stop-color="${b}"/><stop offset="1" stop-color="${bg}"/></radialGradient>
      <radialGradient id="${id}r" cx=".5" cy=".5" r=".5"><stop offset=".6" stop-color="${a}" stop-opacity="0"/><stop offset=".95" stop-color="${a}" stop-opacity=".9"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient>
      <radialGradient id="${id}g" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="${b}" stop-opacity=".55"/><stop offset="1" stop-color="${bg}" stop-opacity="0"/></radialGradient>
      <filter id="${id}n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="${Math.floor(r() * 99)}"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
      <filter id="${id}b"><feGaussianBlur stdDeviation="6"/></filter>
      <filter id="${id}w"><feTurbulence type="turbulence" baseFrequency=".012" numOctaves="2" seed="${Math.floor(r() * 50)}"/><feDisplacementMap in="SourceGraphic" scale="26"/></filter>`;
    let body = "";
    switch (art) {
      case "orb": {
        body = `<circle cx="100" cy="100" r="88" fill="url(#${id}g)"/>
          <circle cx="100" cy="96" r="58" fill="url(#${id}o)"/>
          <path d="M44 104 C70 150 140 150 158 92" fill="none" stroke="${a}" stroke-width="2" opacity=".8" filter="url(#${id}w)"/>
          <path d="M50 120 C90 140 130 120 150 108" fill="none" stroke="#fff" stroke-width="1.2" opacity=".5" filter="url(#${id}w)"/>
          <ellipse cx="80" cy="74" rx="14" ry="8" fill="#fff" opacity=".35" filter="url(#${id}b)"/>`;
        break;
      }
      case "rings": {
        for (let i = 0; i < 6; i++) body += `<circle cx="100" cy="104" r="${86 - i * 13}" fill="none" stroke="url(#${id}l)" stroke-width="${7 - i * 0.6}" opacity="${0.35 + i * 0.12}"/>`;
        for (let i = 0; i < 4; i++) { const ang = r() * 6.28, rr = 30 + r() * 50; body += `<circle cx="${100 + Math.cos(ang) * rr}" cy="${104 + Math.sin(ang) * rr}" r="${5 + r() * 8}" fill="url(#${id}o)"/>`; }
        body += `<circle cx="100" cy="104" r="16" fill="url(#${id}o)"/>`;
        break;
      }
      case "moon": {
        body = `<circle cx="100" cy="74" r="44" fill="${a}"/><rect x="0" y="120" width="200" height="80" fill="${bg}"/>
          <ellipse cx="100" cy="152" rx="34" ry="30" fill="${a}" opacity=".55" filter="url(#${id}b)"/>
          <rect x="62" y="122" width="76" height="2" fill="${b}" opacity=".8"/>
          <circle cx="100" cy="74" r="44" fill="url(#${id}g)" opacity=".6"/>`;
        break;
      }
      case "bubble": {
        const p = blobPath(r, 100, 104, 74, 8, 0.35);
        body = `<rect width="200" height="200" fill="${a}"/>
          <path d="${p}" fill="url(#${id}o)" opacity=".95"/>
          <path d="${blobPath(r, 100, 104, 56, 7, 0.3)}" fill="${a}"/>
          <path d="${p}" fill="none" stroke="${b}" stroke-width="6" opacity=".6" filter="url(#${id}b)"/>
          <rect x="97" y="96" width="6" height="22" rx="3" fill="${b}"/><circle cx="100" cy="92" r="4" fill="${b}"/>`;
        break;
      }
      case "blob": {
        body = "";
        for (let i = 0; i < 7; i++) {
          const x = 30 + r() * 140, y = 40 + r() * 120, h = 30 + r() * 60;
          body += `<path d="M${x} ${y + h} C${x - 10} ${y + h / 2} ${x - 6} ${y} ${x + 4} ${y} C${x + 14} ${y} ${x + 16} ${y + h / 2} ${x + 8} ${y + h}Z" fill="url(#${id}o)" opacity=".95"/>`;
          body += `<circle cx="${x + r() * 20}" cy="${y - 10 - r() * 20}" r="${2 + r() * 4}" fill="${b}"/>`;
        }
        body += `<rect x="150" y="18" width="22" height="3" fill="${pal[2] === "#101010" ? b : a}"/><rect x="18" y="180" width="6" height="6" fill="${b}"/>`;
        break;
      }
      case "pixel": {
        const n = 16, s = 200 / n;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = r(); body += `<rect x="${x * s}" y="${y * s}" width="${s + 0.5}" height="${s + 0.5}" fill="${v < 0.45 ? a : v < 0.8 ? b : bg}"/>`; }
        [[1, 1], [11, 1], [1, 11]].forEach(([x, y]) => (body += `<rect x="${x * s}" y="${y * s}" width="${s * 4}" height="${s * 4}" fill="${bg}"/><rect x="${(x + 1) * s}" y="${(y + 1) * s}" width="${s * 2}" height="${s * 2}" fill="${b}"/>`));
        break;
      }
      case "ribbon": {
        for (let i = 0; i < 9; i++) {
          const o = i * 6;
          body += `<path d="M-20 ${150 - o} C40 ${40 - o} 120 ${200 - o} 220 ${60 - o}" fill="none" stroke="url(#${id}l)" stroke-width="${10 - i}" opacity="${0.25 + i * 0.08}" filter="url(#${id}w)"/>`;
        }
        body += `<circle cx="150" cy="56" r="3" fill="${b}"/>`;
        break;
      }
      case "type": {
        const word = (label || "SND").slice(0, 3).toUpperCase();
        body = `<rect width="200" height="200" fill="url(#${id}l)"/>
          <path d="${blobPath(r, 100, 110, 84, 9, 0.5)}" fill="${bg}" filter="url(#${id}w)"/>
          <text x="16" y="66" font-family="Anton,Impact,sans-serif" font-size="56" fill="${pal[2] === "#101010" ? "#F2EDE4" : bg}" letter-spacing="2">${esc(word)}</text>
          <rect x="16" y="150" width="168" height="1" fill="#F2EDE4" opacity=".5"/><circle cx="100" cy="150" r="2.5" fill="#F2EDE4"/>`;
        break;
      }
      case "heads": {
        body = `<rect x="18" y="18" width="164" height="164" rx="82" fill="none" stroke="${b}" stroke-width="1.5" opacity=".7"/>`;
        for (let i = 0; i < 9; i++) body += `<rect x="40" y="${120 + i * 7}" width="120" height="3" fill="${b}" opacity=".5"/>`;
        [[62, 0.8], [138, 0.8], [100, 1]].forEach(([x, s]) => {
          body += `<g transform="translate(${x} 104) scale(${s})"><ellipse cx="0" cy="-12" rx="22" ry="28" fill="url(#${id}o)"/><rect x="-12" y="12" width="24" height="26" fill="url(#${id}o)"/><path d="M-34 52 Q0 20 34 52Z" fill="url(#${id}o)"/></g>`;
        });
        for (let i = 0; i < 16; i++) { const ang = -Math.PI + (i / 15) * Math.PI; body += `<line x1="100" y1="40" x2="${100 + Math.cos(ang) * 40}" y2="${40 + Math.sin(ang) * 30}" stroke="${b}" stroke-width="1" opacity=".6"/>`; }
        break;
      }
    }
    return `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>${defs}</defs>
      <rect width="200" height="200" fill="${bg}"/>${body}
      <rect width="200" height="200" fill="#000" filter="url(#${id}n)" opacity=".28" style="mix-blend-mode:overlay"/>
      ${label ? `<text x="12" y="190" font-family="Space Mono,monospace" font-size="7" fill="${pal[0]}" opacity=".9" letter-spacing="1">${esc(label.toUpperCase())}</text>` : ""}
    </svg>`;
  }

  // Coloured vinyl backgrounds (CSS)
  const vinyls = {
    black: "repeating-radial-gradient(circle,#141414 0 2px,#0a0a0a 2px 4px)",
    splatter: "radial-gradient(circle at 30% 40%,#FF513B 0 3%,transparent 3.5%),radial-gradient(circle at 62% 30%,#FF513B 0 2%,transparent 2.5%),radial-gradient(circle at 70% 66%,#FF8A1F 0 4%,transparent 4.5%),radial-gradient(circle at 40% 72%,#FF513B 0 2.5%,transparent 3%),radial-gradient(circle at 24% 60%,#FF8A1F 0 1.5%,transparent 2%),radial-gradient(circle,#8FCFBF,#6FB3A6)",
    teal: "radial-gradient(circle at 60% 40%,#ff9fb8 0 12%,transparent 30%),radial-gradient(circle,#3BB3B0,#2B8C8E)",
    blue: "radial-gradient(circle,#1E6F9F,#0E3B5A)",
    red: "radial-gradient(circle,#FF6B5B,#E0463A)",
    pinkfog: "radial-gradient(circle at 60% 60%,#ff9e8a 0 10%,transparent 35%),radial-gradient(circle,#2F8F95,#16505A)",
    lime: "radial-gradient(circle,#C8F52A,#A6D41A)",
    violet: "radial-gradient(circle at 40% 40%,#ff7ad9 0 10%,transparent 40%),radial-gradient(circle,#B067FF,#7B2CFF)",
    green: "radial-gradient(circle,#3DD68C,#1F9E63)"
  };
  function vinyl(kind) {
    return `<span class="vinyl-disc" style="background:radial-gradient(circle,transparent 0 17%,rgba(0,0,0,.35) 17.5% 18%,transparent 18.5%),repeating-radial-gradient(circle,rgba(255,255,255,.05) 0 1px,transparent 1px 3px),${vinyls[kind] || vinyls.black}"><i></i></span>`;
  }
  window.SonoraArt = { cover, vinyl };
})();
