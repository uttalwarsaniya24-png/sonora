/* ============================================================
   SONORA v2 — GRAPHICS
   1. Hero: WebGL holographic liquid with grain (mouse + music reactive)
   2. "Why SONORA": flowing particle wave (orange → yellow)
   3. Footer: 3D wave terrain of dots
   Each canvas only runs while it's on screen.
   ============================================================ */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mouse = { x: 0.5, y: 0.5 };
  addEventListener("mousemove", (e) => { mouse.x = e.clientX / innerWidth; mouse.y = e.clientY / innerHeight; });
  const level = () => (window.sonoraLevel ? window.sonoraLevel() : 0);

  function whenVisible(el, cb) { let on = false; new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) cb(); }).observe(el); return () => on; }

  // ---------- 1. Hero liquid ----------
  (function () {
    const cv = $("#liquid"); if (!cv) return;
    const gl = cv.getContext("webgl", { antialias: false, premultipliedAlpha: false }); if (!gl) return;
    const vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
    const fs = `precision mediump float;uniform vec2 r;uniform float t;uniform vec2 m;uniform float lv;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.02;a*=.5;}return v;}
      vec3 pal(float x){return .5+.5*cos(6.2831*(vec3(1.,.9,.8)*x+vec3(.0,.33,.67)));}
      void main(){
        vec2 uv=gl_FragCoord.xy/r; vec2 q=(gl_FragCoord.xy-.5*r)/r.y;
        vec2 mm=(m-.5)*vec2(r.x/r.y,-1.);
        float tt=t*.05;
        vec2 w=vec2(fbm(q*1.5+tt),fbm(q*1.5-tt+5.2));
        vec2 w2=vec2(fbm(q*2.+4.*w+vec2(1.7,9.2)+tt),fbm(q*2.+4.*w+vec2(8.3,2.8)-tt));
        float f=fbm(q*1.2+3.5*w2+lv);
        f+=.35*exp(-length(q-mm)*3.);
        vec3 holo=pal(f*1.4+w.x*.6+tt*.5);
        vec3 ink=vec3(.055);
        vec3 hot=mix(vec3(1.,.29,.17),vec3(.48,.17,1.),smoothstep(.3,.8,w2.y));
        vec3 c=mix(ink,hot,smoothstep(.35,.75,f));
        c=mix(c,holo,smoothstep(.62,.95,f)*.85);
        float rib=smoothstep(.02,0.,abs(fract(f*7.-tt*1.5)-.5)-.47);
        c+=rib*.12;
        float g=h(gl_FragCoord.xy+fract(t))*.12-.06; c+=g;
        float vig=smoothstep(1.25,.2,length(q*vec2(.8,1.)));
        gl_FragColor=vec4(mix(ink,c,vig*(.8+lv*.4)),1.);
      }`;
    const sh = (ty, s) => { const o = gl.createShader(ty); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    let pr; try { pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr); } catch (e) { console.warn("SONORA: liquid off", e.message); return; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const L = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(L); gl.vertexAttribPointer(L, 2, gl.FLOAT, false, 0, 0);
    const U = { r: gl.getUniformLocation(pr, "r"), t: gl.getUniformLocation(pr, "t"), m: gl.getUniformLocation(pr, "m"), lv: gl.getUniformLocation(pr, "lv") };
    const size = () => { cv.width = Math.max(1, cv.clientWidth * 0.5); cv.height = Math.max(1, cv.clientHeight * 0.5); gl.viewport(0, 0, cv.width, cv.height); };
    size(); addEventListener("resize", size);
    const sm = { x: 0.5, y: 0.5 }, t0 = performance.now();
    const isOn = whenVisible(cv, () => requestAnimationFrame(f));
    function f(now) { if (!isOn()) return; sm.x += (mouse.x - sm.x) * 0.05; sm.y += (mouse.y - sm.y) * 0.05; gl.uniform2f(U.r, cv.width, cv.height); gl.uniform1f(U.t, reduce ? 30 : (now - t0) / 1000); gl.uniform2f(U.m, sm.x, sm.y); gl.uniform1f(U.lv, level()); gl.drawArrays(gl.TRIANGLES, 0, 6); if (!reduce) requestAnimationFrame(f); }
    cv.classList.add("ready");
  })();

  // ---------- helper for 2D canvases ----------
  function canvas2d(cv, draw) {
    if (!cv) return; const ctx = cv.getContext("2d"); let w = 0, h = 0;
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * d; cv.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    const isOn = whenVisible(cv, () => { size(); requestAnimationFrame(loop); });
    addEventListener("resize", size);
    function loop(t) { if (!isOn()) return; draw(ctx, w, h, t); if (!reduce) requestAnimationFrame(loop); }
  }

  // ---------- 2. Particle wave ----------
  canvas2d($("#waveCanvas"), (ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h);
    const time = t / 1000, lv = level(), strands = 46, steps = Math.floor(w / 6);
    for (let s = 0; s < strands; s++) {
      const k = s / strands;
      for (let i = 0; i < steps; i++) {
        const x = (i / steps) * w, u = i / steps;
        const env = Math.sin(u * Math.PI) * (0.6 + 0.4 * Math.sin(time * 0.6 + u * 3));
        const y = h / 2 + Math.sin(u * 7 + time * 1.3 + k * 1.8) * h * 0.22 * env + Math.sin(u * 13 - time * 2 + k * 4) * h * 0.05 * env * (1 + lv * 3) + (k - 0.5) * h * 0.28 * env;
        const hue = u + k * 0.2;
        const r = 255, g = Math.floor(70 + 150 * Math.min(1, hue)), b = Math.floor(20 + 30 * k);
        ctx.fillStyle = `rgba(${r},${g},${b},${0.25 + 0.6 * env})`;
        ctx.fillRect(x, y, 1.6, 1.6);
      }
    }
  });

  // ---------- 3. Footer terrain ----------
  canvas2d($("#terrain"), (ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h);
    const cols = 72, rows = 32, lv = level(), time = t / 1000, fov = 320, horizon = h * 0.42;
    for (let j = rows - 1; j >= 0; j--) {
      const z = 60 + j * 22;
      for (let i = 0; i < cols; i++) {
        const x = (i - cols / 2) * 26, mx = (mouse.x - 0.5) * 900, d = Math.hypot(x - mx, z - 300) / 120;
        const y = Math.sin(i * 0.28 + time * 1.4) * 16 + Math.cos(j * 0.35 + time) * 16 + Math.sin(d * 2 - time * 4) * 18 / (1 + d * 0.4) + lv * 40 * Math.sin(i + time * 8);
        const s = fov / z, px = w / 2 + x * s, py = horizon + (y + 110) * s;
        if (px < -10 || px > w + 10 || py > h + 10) continue;
        const a = 0.9 - (j / rows) * 0.8, hue = (i / cols + time * 0.05) % 1;
        ctx.fillStyle = hue < 0.4 ? `rgba(255,75,43,${a})` : hue < 0.7 ? `rgba(255,138,31,${a})` : `rgba(123,44,255,${a})`;
        const r = Math.max(0.6, 2.4 * s); ctx.fillRect(px - r / 2, py - r / 2, r, r);
      }
    }
  });
})();
