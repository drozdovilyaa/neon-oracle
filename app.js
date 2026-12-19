/* NEON ORACLE
 * Flow: dreaming -> idle (home) -> scanning (hold finger) -> decrypting -> result (prediction + unique animation)
 * The oracle is Nova, a 3D anime girl (nova.js).
 */
import { Nova } from './nova.js?v=1797686597';
import { createMind } from './mind.js?v=1797686597';
import { createDirector } from './director.js?v=1797686597';
import { recognize, normalise, isCross } from './shapes.js?v=1797686597';
import * as story from './story.js?v=1797686597';
import { startSenses, createTaps } from './senses.js?v=1797686597';
import { createProgress } from './progress.js?v=1797686597';
import { ALL, readout, choosePrediction } from './predictions.js?v=1797686597';
import { createLayers } from './layers.js?v=1797686597';
import { TRANCE_LINES as tranceLines, APP_LINES, STARTER, voiceOrder } from './voice-plan.js?v=1797686597';
import { makeScenes } from './scenes.js?v=1797686597';

  const $ = (s) => document.querySelector(s);
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  const app = $('#app');
  let booting = true; // the loading screen is up: no input, no idle timer (see boot())
  app.inert = true;
  const cv = $('#fx');
  const ctx = cv.getContext('2d');
  const ov = $('#ov');          // overlay canvas: particles, shockwave, flash (above the UI)
  const octx = ov.getContext('2d');
  let tranceOrigin = { x: 0, y: 0 };
  const pad = $('#pad');
  const hint = $('#hint');
  const log = $('#log');
  const ringFg = $('#ringFg');

  const now = new Date();
  // Late in the year, the "upcoming year" is next year.
  const YEAR = now.getFullYear() + (now.getMonth() >= 8 ? 1 : 0);
  $('#yearA').textContent = YEAR;

  /* ------------------------------------------------------------------ */
  /* Predictions                                                         */
  /* ------------------------------------------------------------------ */
  // Predictions live in predictions.js; never the same twice in a row
  let lastId = '';
  function choose(seed, opts = {}) {
    const pred = choosePrediction({ seed, lastId, ...opts });
    lastId = pred.id;
    return pred;
  }

  /* ------------------------------------------------------------------ */
  /* Canvas + scenes                                                     */
  /* ------------------------------------------------------------------ */
  let W = 0, H = 0, DPR = 1;
  const FY = () => H * 0.3; // focal Y for result scenes (card sits lower)

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ov.width = cv.width; ov.height = cv.height;
    if (scene && scene.init) scene.init();
  }

  function reset() {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }
  function clear(c = '#05010d') { ctx.fillStyle = c; ctx.fillRect(0, 0, W, H); }
  function fade(a, rgb = '5,1,13') { ctx.fillStyle = `rgba(${rgb},${a})`; ctx.fillRect(0, 0, W, H); }

  /* glyph rain (home + wealth) */
  function rainScene({ chars, colors, size = 16, speed = 1, fadeA = 0.12, alpha = 1, big = 0 }) {
    let cols, drops, rates;
    return {
      intensity: 1,
      init() {
        cols = Math.ceil(W / size);
        drops = Array.from({ length: cols }, () => rand(-H / size, (H / size) * 0.6));
        rates = Array.from({ length: cols }, () => rand(0.55, 1.25));
        clear();
      },
      draw(dt) {
        fade(fadeA);
        ctx.font = `${size}px "Share Tech Mono", monospace`;
        ctx.globalAlpha = alpha;
        for (let i = 0; i < cols; i++) {
          const y = drops[i] * size;
          const head = Math.random() < 0.06;
          ctx.fillStyle = head ? '#ffffff' : colors[i % colors.length];
          if (big && Math.random() < big) {
            ctx.font = `${size * 2}px "Share Tech Mono", monospace`;
            ctx.fillText(pick(chars), i * size, y);
            ctx.font = `${size}px "Share Tech Mono", monospace`;
          } else {
            ctx.fillText(pick(chars), i * size, y);
          }
          drops[i] += speed * this.intensity * rates[i] * dt * 0.02;
          if (y > H && Math.random() > 0.97) drops[i] = rand(-8, 0);
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  const SCENES = {
    /* golden god-rays, sacred geometry and rising motes for legendary prophecies */
    legendary: () => {
      let motes;
      return {
        init() {
          clear('#0a0600');
          motes = Array.from({ length: 130 }, () => ({ x: rand(0, W), y: rand(0, H), v: rand(0.01, 0.05), s: rand(1, 3), ph: rand(0, TAU) }));
        },
        draw(dt, t) {
          clear('#0a0600');
          const cx = W / 2, cy = FY(), R = Math.min(W, H) * 0.2, far = Math.hypot(W, H);
          // rays
          const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, far * 0.8);
          rg.addColorStop(0, 'rgba(255,215,0,.55)'); rg.addColorStop(0.4, 'rgba(255,157,0,.12)'); rg.addColorStop(1, 'rgba(255,157,0,0)');
          ctx.fillStyle = rg;
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * TAU + t * 0.00015, w = 0.07 + 0.03 * Math.sin(t * 0.002 + i);
            ctx.beginPath(); ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(a - w) * far, cy + Math.sin(a - w) * far);
            ctx.lineTo(cx + Math.cos(a + w) * far, cy + Math.sin(a + w) * far);
            ctx.closePath(); ctx.fill();
          }
          // sacred geometry
          ctx.strokeStyle = '#ffd700'; ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 16; ctx.lineWidth = 2;
          const poly = (n, r, rot) => {
            ctx.beginPath();
            for (let i = 0; i <= n; i++) { const a = rot + (i / n) * TAU; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
            ctx.stroke();
          };
          ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, TAU); ctx.stroke();
          poly(3, R * 1.25, t * 0.0004 - Math.PI / 2);
          poly(3, R * 1.25, t * 0.0004 + Math.PI / 2);
          ctx.strokeStyle = '#fff1a8'; ctx.lineWidth = 1.2;
          poly(6, R * 0.7, -t * 0.0007);
          poly(4, R * 0.45, t * 0.0011);
          ctx.beginPath(); ctx.arc(cx, cy, R * 1.55, 0, TAU); ctx.setLineDash([2, 10]); ctx.stroke(); ctx.setLineDash([]);
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU - t * 0.0005;
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * 1.55, cy + Math.sin(a) * R * 1.55, 2.5, 0, TAU); ctx.fill();
          }
          ctx.shadowBlur = 0;
          // core
          const pulse = 0.5 + 0.5 * Math.sin(t * 0.004);
          const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * (0.5 + pulse * 0.2));
          cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.35, 'rgba(255,215,0,.9)'); cg.addColorStop(1, 'rgba(255,157,0,0)');
          ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
          // motes
          for (const m of motes) {
            m.y -= m.v * dt; m.ph += dt * 0.004;
            if (m.y < -5) { m.y = H + 5; m.x = rand(0, W); }
            ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(m.ph));
            ctx.fillStyle = m.s > 2.3 ? '#ffffff' : '#ffd700';
            ctx.fillRect(m.x + Math.sin(m.ph * 0.5) * 6, m.y, m.s, m.s);
          }
          ctx.globalAlpha = 1;
        },
      };
    },

    /* hypnotic spiral shown between the scan and the prediction */
    trance: () => {
      let t0 = null;
      return {
        init() { clear(); t0 = null; },
        draw(_dt, t) {
          if (t0 === null) t0 = t;
          const e = t - t0;
          fade(0.2);
          const k = Math.min(1, e / 2600), ease = k * k * (3 - 2 * k);
          const grow = Math.min(1, e / 1600);
          const cx = tranceOrigin.x + (W / 2 - tranceOrigin.x) * ease;
          const cy = tranceOrigin.y + (H * 0.34 - tranceOrigin.y) * ease;
          const maxR = Math.hypot(W, H) * 0.6;
          const armR = Math.max(8, maxR * grow * grow);
          const spin = e * 0.0009 + e * e * 0.00000005; // slowly accelerating
          // rings sinking towards the centre
          ctx.lineWidth = 1.5;
          ctx.globalAlpha = grow;
          for (let i = 0; i < 14; i++) {
            const r = maxR * (1 - ((i / 14 + e * 0.00018) % 1));
            const a = Math.min(1, r / maxR) * 0.6;
            ctx.strokeStyle = i % 2 ? `rgba(255,43,214,${a})` : `rgba(0,240,255,${a})`;
            ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
          }
          ctx.globalAlpha = 1;
          // logarithmic spiral arms
          const arms = 6;
          for (let k = 0; k < arms; k++) {
            const col = k % 2 ? '#ff2bd6' : '#00f0ff';
            ctx.strokeStyle = col;
            ctx.beginPath();
            let first = true;
            for (let r = 3; r < armR; r *= 1.05) {
              const a = (k * TAU) / arms + Math.log(r) * 1.7 - spin;
              const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
              if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
            }
            // cheap glow: wide translucent stroke under a thin bright one (no shadowBlur)
            ctx.globalAlpha = 0.25; ctx.lineWidth = 10; ctx.stroke();
            ctx.globalAlpha = 1; ctx.lineWidth = 3; ctx.stroke();
          }
          // breathing core
          const pulse = 0.5 + 0.5 * Math.sin(e * 0.0035);
          const R = (26 + pulse * 26) * (0.3 + 0.7 * grow);
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.2);
          g.addColorStop(0, 'rgba(255,255,255,1)');
          g.addColorStop(0.3, 'rgba(0,240,255,.8)');
          g.addColorStop(1, 'rgba(255,43,214,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 2.2, 0, TAU); ctx.fill();
        },
      };
    },

    // after the ending her rain turns warm (stage 3)
    home: () => (progress.ended ? SCENES.dawn() : rainScene({
      chars: '01ABCDEF<>/\\=+*#░▒アイウエオカキクケコ'.split(''),
      colors: ['#00f0ff', '#ff2bd6', '#3a7bff', '#00f0ff'],
      alpha: 0.4, fadeA: 0.1,
    })),

    credits: () => rainScene({
      chars: '$¥€₿£¢₵0123456789'.split(''),
      colors: ['#f9f002', '#ffb300', '#ffe066', '#ff9d00'],
      size: 22, speed: 0.75, fadeA: 0.1, alpha: 0.95, big: 0.015,
    }),

    /* ECG line + floating pixel hearts */
    heartbeat: () => {
      const HEART = ['01100110', '11111111', '11111111', '01111110', '00111100', '00011000'];
      let hearts = [], spawnT = 0;
      const ecg = (p) => {
        const g = (c, w, a) => a * Math.exp(-((p - c) ** 2) / (2 * w * w));
        return g(0.15, 0.025, 0.12) + g(0.28, 0.008, -0.15) + g(0.31, 0.01, 1) + g(0.34, 0.009, -0.3) + g(0.55, 0.04, 0.25);
      };
      function drawHeart(x, y, s, color, a) {
        ctx.globalAlpha = a; ctx.fillStyle = color;
        for (let r = 0; r < HEART.length; r++)
          for (let c = 0; c < 8; c++)
            if (HEART[r][c] === '1') ctx.fillRect(x + (c - 4) * s, y + (r - 3) * s, s - 1, s - 1);
        ctx.globalAlpha = 1;
      }
      return {
        init() { clear(); hearts = []; },
        draw(dt, t) {
          clear('#0a0110');
          // faint monitor grid
          ctx.strokeStyle = 'rgba(255,43,106,.08)'; ctx.lineWidth = 1;
          for (let x = 0; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
          for (let y = 0; y < H; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
          // hearts
          spawnT -= dt;
          if (spawnT <= 0) { spawnT = rand(180, 420); hearts.push({ x: rand(0, W), y: H + 20, s: rand(2, 6) | 0, v: rand(0.03, 0.09), w: rand(0, TAU), c: pick(['#ff2b6a', '#ff2bd6', '#ff7aa8']) }); }
          hearts = hearts.filter((h) => h.y > -40);
          for (const h of hearts) { h.y -= h.v * dt; h.w += dt * 0.003; drawHeart(h.x + Math.sin(h.w) * 12, h.y, h.s, h.c, Math.min(1, h.y / H + 0.2)); }
          // ECG trace
          const beatW = Math.max(220, W * 0.45), amp = Math.min(H * 0.14, 110), cy = FY();
          const scroll = t * 0.22;
          ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff2b6a'; ctx.shadowColor = '#ff2b6a'; ctx.shadowBlur = 14;
          ctx.beginPath();
          for (let x = 0; x <= W; x += 2) {
            const p = (((x + scroll) / beatW) % 1 + 1) % 1;
            const y = cy - ecg(p) * amp;
            x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.stroke(); ctx.shadowBlur = 0;
          // big pulsing heart synced to the R peak
          const phase = (((W * 0.5 + scroll) / beatW) % 1 + 1) % 1;
          const pulse = 1 + 0.35 * Math.exp(-((phase - 0.31) ** 2) / 0.002);
          ctx.shadowColor = '#ff2b6a'; ctx.shadowBlur = 25 * pulse;
          drawHeart(W / 2, cy - amp * 1.25, Math.round(5 * pulse), '#ff2b6a', 0.95);
          ctx.shadowBlur = 0;
        },
      };
    },

    /* synthwave sunset + infinite grid */
    synthwave: () => {
      let stars, mtn;
      return {
        init() {
          stars = Array.from({ length: 140 }, () => [rand(0, W), rand(0, H * 0.6), rand(0.4, 1.6), rand(0, TAU)]);
          const n = 36;
          mtn = Array.from({ length: n + 1 }, (_, i) => {
            const edge = Math.abs(i / n - 0.5) * 2; // 0 center -> 1 edge
            return [(i / n) * W, rand(0.3, 1) * H * 0.12 * (0.25 + edge)];
          });
        },
        draw(_dt, t) {
          const hz = H * 0.5, cx = W / 2, r = Math.min(W, H) * 0.24, cy = hz - r * 0.3;
          ctx.clearRect(0, 0, W, H);
          // sun
          const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
          g.addColorStop(0, '#f9f002'); g.addColorStop(0.5, '#ff6a3d'); g.addColorStop(1, '#ff2bd6');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
          // stripes cut out of sun
          ctx.globalCompositeOperation = 'destination-out';
          for (let k = 0; k < 8; k++) {
            const p = (k / 8 + t * 0.00006) % 1;
            const y = cy + p * r;
            ctx.fillRect(cx - r, y, r * 2, 1 + p * r * 0.1);
          }
          // stars + sky behind sun
          ctx.globalCompositeOperation = 'destination-over';
          for (const s of stars) {
            ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * Math.abs(Math.sin(t * 0.001 + s[3]))})`;
            ctx.fillRect(s[0], s[1], s[2], s[2]);
          }
          const sky = ctx.createLinearGradient(0, 0, 0, hz);
          sky.addColorStop(0, '#05010d'); sky.addColorStop(0.6, '#1d0638'); sky.addColorStop(1, '#5a0f5e');
          ctx.fillStyle = sky; ctx.fillRect(0, 0, W, hz);
          ctx.globalCompositeOperation = 'source-over';
          // sun glow
          ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 0;
          // mountains
          ctx.beginPath(); ctx.moveTo(0, hz);
          for (const [x, h] of mtn) ctx.lineTo(x, hz - h);
          ctx.lineTo(W, hz); ctx.closePath();
          ctx.fillStyle = '#0d0220'; ctx.fill();
          ctx.strokeStyle = '#ff2bd6'; ctx.lineWidth = 1.5; ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 10; ctx.stroke();
          ctx.shadowBlur = 0;
          // ground
          const gg = ctx.createLinearGradient(0, hz, 0, H);
          gg.addColorStop(0, '#12032a'); gg.addColorStop(1, '#05010d');
          ctx.fillStyle = gg; ctx.fillRect(0, hz, W, H - hz);
          // grid
          ctx.strokeStyle = '#ff2bd6'; ctx.lineWidth = 1.2;
          const N = 16, off = (t * 0.0009) % 1;
          for (let i = 0; i < N; i++) {
            const p = (i + off) / N, y = hz + (H - hz) * p * p;
            ctx.globalAlpha = Math.min(1, p * 1.5);
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
          }
          ctx.globalAlpha = 0.8;
          for (let j = -24; j <= 24; j++) {
            ctx.beginPath(); ctx.moveTo(cx + j * 8, hz); ctx.lineTo(cx + j * W * 0.12, H); ctx.stroke();
          }
          ctx.globalAlpha = 1;
          // horizon line
          ctx.strokeStyle = '#00f0ff'; ctx.shadowColor = '#00f0ff'; ctx.shadowBlur = 12; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(0, hz); ctx.lineTo(W, hz); ctx.stroke(); ctx.shadowBlur = 0;
        },
      };
    },

    /* rotating wireframe icosahedron with orbit ring */
    wireframe: () => {
      const phi = (1 + Math.sqrt(5)) / 2;
      const V = [[-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0], [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi], [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]];
      const E = [];
      for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) {
        const d = Math.hypot(V[i][0] - V[j][0], V[i][1] - V[j][1], V[i][2] - V[j][2]);
        if (Math.abs(d - 2) < 0.01) E.push([i, j]);
      }
      let stars;
      const rot = ([x, y, z], ax, ay) => {
        let c = Math.cos(ay), s = Math.sin(ay);
        [x, z] = [x * c - z * s, x * s + z * c];
        c = Math.cos(ax); s = Math.sin(ax);
        [y, z] = [y * c - z * s, y * s + z * c];
        return [x, y, z];
      };
      function solid(scale, ax, ay, color, width) {
        const cx = W / 2, cy = FY();
        const P = V.map((v) => { const [x, y, z] = rot(v, ax, ay); const k = 4 / (4 + z); return [cx + x * scale * k, cy + y * scale * k, z]; });
        ctx.strokeStyle = color; ctx.lineWidth = width; ctx.shadowColor = color; ctx.shadowBlur = 12;
        ctx.beginPath();
        for (const [a, b] of E) { ctx.moveTo(P[a][0], P[a][1]); ctx.lineTo(P[b][0], P[b][1]); }
        ctx.stroke(); ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        for (const p of P) { const s = 2 + (2 - p[2]) * 0.8; ctx.fillRect(p[0] - s / 2, p[1] - s / 2, s, s); }
      }
      return {
        init() { stars = Array.from({ length: 160 }, () => [rand(0, W), rand(0, H), rand(0.3, 1.5)]); },
        draw(dt, t) {
          clear();
          for (const s of stars) { s[1] += s[2] * dt * 0.02; if (s[1] > H) s[1] = 0; ctx.fillStyle = `rgba(0,240,255,${s[2] / 2})`; ctx.fillRect(s[0], s[1], s[2], s[2] * 4); }
          const R = Math.min(W, H) * 0.16;
          // orbit ring
          const cx = W / 2, cy = FY();
          for (let i = 0; i < 60; i++) {
            const a = (i / 60) * TAU + t * 0.0007;
            const x = cx + Math.cos(a) * R * 2.1, y = cy + Math.sin(a) * R * 0.45;
            ctx.fillStyle = Math.sin(a) > 0 ? '#7a5cff' : 'rgba(122,92,255,.35)';
            ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
          }
          solid(R, t * 0.0005, t * 0.0007, '#00f0ff', 1.6);
          solid(R * 0.5, -t * 0.0011, t * 0.0009, '#7a5cff', 1.2);
          // level-up bar
          const bw = Math.min(W * 0.6, 280), p = (t * 0.0003) % 1;
          ctx.strokeStyle = 'rgba(0,240,255,.5)'; ctx.strokeRect(cx - bw / 2, cy + R * 1.7, bw, 8);
          ctx.fillStyle = '#00f0ff'; ctx.fillRect(cx - bw / 2 + 2, cy + R * 1.7 + 2, (bw - 4) * p, 4);
          ctx.font = '14px "Share Tech Mono", monospace'; ctx.fillStyle = '#00f0ff'; ctx.textAlign = 'center';
          ctx.fillText(`INSTALLING UPGRADE ${(p * 100).toFixed(0).padStart(3, '0')}%`, cx, cy + R * 1.7 - 6);
          ctx.textAlign = 'left';
        },
      };
    },

    /* horizontal DNA double helix */
    helix: () => {
      let bubbles;
      return {
        init() { bubbles = Array.from({ length: 50 }, () => [rand(0, W), rand(0, H), rand(1, 4), rand(0.01, 0.04)]); },
        draw(dt, t) {
          clear('#020a08');
          for (const b of bubbles) {
            b[1] -= b[3] * dt; if (b[1] < -10) { b[1] = H + 10; b[0] = rand(0, W); }
            ctx.strokeStyle = 'rgba(57,255,136,.35)'; ctx.beginPath(); ctx.arc(b[0], b[1], b[2], 0, TAU); ctx.stroke();
          }
          const cy = FY(), A = Math.min(H * 0.11, 80), step = 16;
          const pts = [];
          for (let x = -step; x <= W + step; x += step) {
            const a = x * 0.025 + t * 0.0018;
            pts.push([x, cy + Math.sin(a) * A, Math.cos(a), cy - Math.sin(a) * A]);
          }
          // rungs
          for (const [x, y1, z, y2] of pts) {
            ctx.strokeStyle = `rgba(255,255,255,${0.15 + 0.25 * Math.abs(z)})`; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.stroke();
          }
          // strands
          for (const [idx, color] of [[1, '#39ff88'], [3, '#00f0ff']]) {
            ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.shadowColor = color; ctx.shadowBlur = 12;
            ctx.beginPath();
            pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[idx]) : ctx.moveTo(p[0], p[idx])));
            ctx.stroke(); ctx.shadowBlur = 0;
            for (const p of pts) {
              const z = idx === 1 ? p[2] : -p[2];
              ctx.fillStyle = color; ctx.globalAlpha = 0.4 + 0.6 * (z + 1) / 2;
              const s = 3 + 3 * (z + 1) / 2; ctx.beginPath(); ctx.arc(p[0], p[idx], s, 0, TAU); ctx.fill();
            }
            ctx.globalAlpha = 1;
          }
          // vitals readout
          ctx.font = '14px "Share Tech Mono", monospace'; ctx.fillStyle = '#39ff88';
          const hr = 62 + Math.round(Math.sin(t * 0.002) * 3);
          ctx.fillText(`HR ${hr}  O2 99%  SYNC ${(97 + Math.sin(t * 0.001) * 2).toFixed(1)}%`, 16, cy - A - 24);
        },
      };
    },

    /* growing circuit traces from a central chip */
    circuits: () => {
      const G = 16;
      let walkers;
      const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      const chip = () => ({ cx: W / 2, cy: FY(), w: 90, h: 60 });
      function spawn() {
        const c = chip(), side = (Math.random() * 4) | 0;
        let x, y, d;
        if (side === 0) { x = c.cx + c.w / 2; y = c.cy + rand(-c.h / 2, c.h / 2); d = 0; }
        else if (side === 1) { x = c.cx + rand(-c.w / 2, c.w / 2); y = c.cy + c.h / 2; d = 1; }
        else if (side === 2) { x = c.cx - c.w / 2; y = c.cy + rand(-c.h / 2, c.h / 2); d = 2; }
        else { x = c.cx + rand(-c.w / 2, c.w / 2); y = c.cy - c.h / 2; d = 3; }
        x = Math.round(x / G) * G; y = Math.round(y / G) * G;
        return { x, y, d, seg: 0, len: 0, max: rand(120, Math.max(W, H) * 0.7), color: Math.random() < 0.8 ? '#00ffd5' : '#f9f002' };
      }
      return {
        init() { clear(); walkers = Array.from({ length: 26 }, spawn); },
        draw(dt, t) {
          fade(0.025);
          ctx.lineWidth = 2; ctx.lineCap = 'round';
          for (let i = 0; i < walkers.length; i++) {
            const w = walkers[i];
            const sp = 0.18 * dt;
            const [dx, dy] = dirs[w.d];
            const nx = w.x + dx * sp, ny = w.y + dy * sp;
            ctx.strokeStyle = w.color; ctx.shadowColor = w.color; ctx.shadowBlur = 8;
            ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(nx, ny); ctx.stroke();
            w.x = nx; w.y = ny; w.seg += sp; w.len += sp;
            if (w.seg >= G) {
              w.seg = 0; w.x = Math.round(w.x / G) * G; w.y = Math.round(w.y / G) * G;
              if (Math.random() < 0.28) w.d = (w.d + (Math.random() < 0.5 ? 1 : 3)) % 4;
            }
            if (w.len > w.max || w.x < -20 || w.x > W + 20 || w.y < -20 || w.y > H + 20) {
              ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(w.x, w.y, 3.5, 0, TAU); ctx.fill();
              walkers[i] = spawn();
            }
          }
          ctx.shadowBlur = 0;
          // chip
          const c = chip();
          ctx.fillStyle = '#05010d'; ctx.strokeStyle = '#00ffd5'; ctx.lineWidth = 2;
          ctx.shadowColor = '#00ffd5'; ctx.shadowBlur = 20 + 10 * Math.sin(t * 0.004);
          ctx.fillRect(c.cx - c.w / 2, c.cy - c.h / 2, c.w, c.h); ctx.strokeRect(c.cx - c.w / 2, c.cy - c.h / 2, c.w, c.h);
          ctx.shadowBlur = 0;
          ctx.font = 'bold 12px "Orbitron", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#00ffd5';
          ctx.fillText('CORTEX', c.cx, c.cy - 2);
          ctx.font = '12px "Share Tech Mono", monospace'; ctx.fillStyle = '#f9f002';
          ctx.fillText(`${(t / 1000 * 1.7).toFixed(1)} TFLOPS`, c.cx, c.cy + 14);
          ctx.textAlign = 'left';
        },
      };
    },

    /* lightning + glitch blocks */
    lightning: () => {
      let bolts = [], next = 300, flash = 0;
      function build(x1, y1, x2, y2, disp, out) {
        if (disp < 3) { out.push([x1, y1, x2, y2]); return; }
        const mx = (x1 + x2) / 2 + rand(-disp, disp) * 0.5;
        const my = (y1 + y2) / 2 + rand(-disp, disp) * 0.15;
        build(x1, y1, mx, my, disp / 2, out);
        build(mx, my, x2, y2, disp / 2, out);
        if (Math.random() < 0.1) build(mx, my, mx + rand(-120, 120), my + rand(40, 160), disp / 2, out);
      }
      return {
        init() { clear('#0b0418'); bolts = []; },
        draw(dt, t) {
          fade(0.18, '11,4,24');
          next -= dt;
          if (next <= 0) {
            next = rand(500, 1500);
            const segs = [], x = rand(W * 0.1, W * 0.9);
            build(x, -10, x + rand(-W * 0.3, W * 0.3), rand(H * 0.5, H), 220, segs);
            bolts.push({ segs, life: 1, color: pick(['#b388ff', '#00f0ff', '#ffffff']) });
            flash = 0.35;
          }
          if (flash > 0) { ctx.fillStyle = `rgba(179,136,255,${flash})`; ctx.fillRect(0, 0, W, H); flash -= dt * 0.002; }
          bolts = bolts.filter((b) => b.life > 0);
          for (const b of bolts) {
            ctx.globalAlpha = b.life; ctx.strokeStyle = b.color; ctx.shadowColor = b.color; ctx.shadowBlur = 18; ctx.lineWidth = 2.2 * b.life + 0.5;
            ctx.beginPath(); for (const s of b.segs) { ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); } ctx.stroke();
            b.life -= dt * 0.0025;
          }
          ctx.shadowBlur = 0; ctx.globalAlpha = 1;
          // glitch slices
          if (Math.random() < 0.15) {
            ctx.fillStyle = pick(['rgba(0,240,255,.25)', 'rgba(255,43,214,.25)', 'rgba(249,240,2,.2)']);
            ctx.fillRect(rand(0, W), rand(0, H), rand(30, 200), rand(2, 10));
          }
          // lucky numbers slot
          ctx.font = 'bold 28px "Orbitron", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f9f002';
          ctx.shadowColor = '#f9f002'; ctx.shadowBlur = 14;
          const lock = (t % 4000) > 2500;
          const nums = lock ? '7  7  7' : `${(Math.random() * 10) | 0}  ${(Math.random() * 10) | 0}  ${(Math.random() * 10) | 0}`;
          ctx.fillText(nums, W / 2, FY());
          ctx.shadowBlur = 0; ctx.textAlign = 'left';
        },
      };
    },

    /* node network with travelling pulses */
    network: () => {
      let nodes, pulses;
      const LINK = () => Math.min(140, Math.max(W, H) * 0.16);
      return {
        init() {
          const n = Math.round(Math.min(90, (W * H) / 9000));
          nodes = Array.from({ length: n }, () => ({ x: rand(0, W), y: rand(0, H), vx: rand(-0.02, 0.02), vy: rand(-0.02, 0.02), r: rand(1.5, 3.5) }));
          nodes.push({ x: W / 2, y: FY(), vx: 0, vy: 0, r: 7, you: true });
          pulses = [];
        },
        draw(dt, t) {
          clear('#030614');
          const L = LINK();
          for (const p of nodes) {
            if (p.you) continue;
            p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.x < 0 || p.x > W) p.vx *= -1;
            if (p.y < 0 || p.y > H) p.vy *= -1;
          }
          const links = [];
          ctx.lineWidth = 1;
          for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
            const a = nodes[i], b = nodes[j];
            const d = Math.hypot(a.x - b.x, a.y - b.y), lim = a.you || b.you ? L * 1.6 : L;
            if (d < lim) {
              links.push([a, b]);
              ctx.strokeStyle = `rgba(58,155,255,${(1 - d / lim) * 0.6})`;
              ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
            }
          }
          if (links.length && Math.random() < 0.25) {
            const [a, b] = pick(links); pulses.push({ a, b, p: 0 });
          }
          pulses = pulses.filter((q) => q.p < 1);
          ctx.fillStyle = '#ff2bd6'; ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 10;
          for (const q of pulses) {
            q.p += dt * 0.0015;
            ctx.beginPath(); ctx.arc(q.a.x + (q.b.x - q.a.x) * q.p, q.a.y + (q.b.y - q.a.y) * q.p, 2.2, 0, TAU); ctx.fill();
          }
          ctx.shadowBlur = 0;
          for (const p of nodes) {
            if (p.you) {
              const pr = 7 + 3 * Math.sin(t * 0.005);
              ctx.fillStyle = '#fff'; ctx.shadowColor = '#3a9bff'; ctx.shadowBlur = 25;
              ctx.beginPath(); ctx.arc(p.x, p.y, pr, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
              ctx.strokeStyle = 'rgba(58,155,255,.6)';
              const rr = ((t * 0.06) % 80) + 10; ctx.globalAlpha = 1 - rr / 90;
              ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
              ctx.font = '14px "Share Tech Mono", monospace'; ctx.fillStyle = '#3a9bff'; ctx.textAlign = 'center';
              ctx.fillText('YOU', p.x, p.y - 18); ctx.textAlign = 'left';
            } else {
              ctx.fillStyle = '#9fd0ff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
            }
          }
        },
      };
    },

    /* hyperspace starfield */
    warp: () => {
      let stars;
      const make = () => ({ x: rand(-1, 1), y: rand(-1, 1), z: rand(0.05, 1), pz: 0 });
      return {
        init() { clear('#000'); stars = Array.from({ length: 420 }, make); stars.forEach((s) => (s.pz = s.z)); },
        draw(dt, t) {
          fade(0.35, '0,0,4');
          const cx = W / 2, cy = FY(), k = Math.max(W, H) * 0.5;
          const speed = 0.0006 + 0.0005 * (0.5 + 0.5 * Math.sin(t * 0.0007));
          for (const s of stars) {
            s.pz = s.z; s.z -= speed * dt;
            if (s.z <= 0.01) { Object.assign(s, make()); s.z = 1; s.pz = 1; continue; }
            const x = cx + (s.x / s.z) * k, y = cy + (s.y / s.z) * k;
            const px = cx + (s.x / s.pz) * k, py = cy + (s.y / s.pz) * k;
            if (x < -50 || x > W + 50 || y < -50 || y > H + 50) { Object.assign(s, make()); s.z = 1; s.pz = 1; continue; }
            const b = 1 - s.z;
            ctx.strokeStyle = Math.random() < 0.1 ? '#00f0ff' : `rgba(255,255,255,${b})`;
            ctx.lineWidth = b * 2.5;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
          }
          // tunnel rings
          ctx.strokeStyle = 'rgba(0,240,255,.25)'; ctx.lineWidth = 1;
          for (let i = 0; i < 5; i++) {
            const r = (((t * 0.15 + i * 80) % 400) / 400) ** 2 * Math.max(W, H);
            ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
          }
        },
      };
    },

    /* audio spectrum "voice print" */
    spectrum: () => ({
      init() { clear(); },
      draw(_dt, t) {
        clear('#07020f');
        const cy = FY(), N = 56, totalW = Math.min(W * 0.92, 720), bw = totalW / N, x0 = (W - totalW) / 2;
        const maxH = Math.min(H * 0.2, 150);
        for (let i = 0; i < N; i++) {
          const f = i / N;
          const v = Math.abs(
            Math.sin(t * 0.004 + i * 0.35) * 0.5 +
            Math.sin(t * 0.0027 + i * 0.13) * 0.35 +
            Math.sin(t * 0.011 + i * 0.9) * 0.15
          ) * (1 - Math.abs(f - 0.5) * 0.9);
          const h = 4 + v * maxH;
          const hue = 300 - f * 120;
          ctx.fillStyle = `hsl(${hue} 100% 60%)`;
          ctx.shadowColor = `hsl(${hue} 100% 60%)`; ctx.shadowBlur = 10;
          ctx.fillRect(x0 + i * bw + 1, cy - h, bw - 2, h);
          ctx.globalAlpha = 0.35;
          ctx.fillRect(x0 + i * bw + 1, cy + 2, bw - 2, h * 0.7);
          ctx.globalAlpha = 1;
        }
        ctx.shadowBlur = 0;
        // waveform
        ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 1.5; ctx.shadowColor = '#00f0ff'; ctx.shadowBlur = 8;
        ctx.beginPath();
        const wy = cy + maxH * 1.1;
        for (let x = 0; x <= W; x += 3) {
          const y = wy + Math.sin(x * 0.03 + t * 0.006) * 14 * Math.sin(x * 0.004 + t * 0.001) + Math.sin(x * 0.11 + t * 0.013) * 4;
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke(); ctx.shadowBlur = 0;
        // concentric broadcast rings (kept clear of the HUD)
        const ry = Math.max(70, cy - maxH - 30);
        ctx.strokeStyle = 'rgba(255,43,214,.35)';
        for (let i = 0; i < 4; i++) {
          const r = ((t * 0.08 + i * 60) % 240);
          ctx.globalAlpha = 1 - r / 240;
          ctx.beginPath(); ctx.arc(W / 2, ry, r * 0.3 + 4, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ff2bd6'; ctx.beginPath(); ctx.arc(W / 2, ry, 4, 0, TAU); ctx.fill();
      },
    }),
  };
  // ten new futures, SIGNAL BLEED, the ending and the dawn home after it
  Object.assign(SCENES, makeScenes({
    ctx, TAU, rand, clear, fade, W: () => W, H: () => H, FY,
    layers: () => layers, found: () => progress.found,
  }));

  let scene = null, sceneKey = '';
  function setScene(key) {
    sceneKey = key;
    if (tracing) { window.__sceneKey = key; if (key === 'home') window.__homeScene = progress.ended ? 'dawn' : 'home'; }
    reset();
    scene = SCENES[key]();
    scene.init();
  }
  // only the glyph-rain scenes react to the ritual's energy
  const setIntensity = (v) => { if (scene && 'intensity' in scene) scene.intensity = v; };

  const params = new URLSearchParams(location.search);
  const Audio = window.NeonAudio;
  const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* optional */ } };
  const beep = (f, d, type, v) => Audio.tone(f, d, type, v);

  /* ------------------------------------------------------------------ */
  /* Overlay effects (drawn above the UI)                                */
  /* ------------------------------------------------------------------ */
  let fxList = [];
  const addFx = (f) => fxList.push(f);
  let ovDirty = false;
  function drawOverlay(dt) {
    if (!fxList.length && !ovDirty) return; // nothing to draw: skip the full-screen clear
    octx.setTransform(DPR, 0, 0, DPR, 0, 0);
    octx.clearRect(0, 0, W, H);
    ovDirty = fxList.length > 0;
    fxList = fxList.filter((f) => {
      octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over'; octx.shadowBlur = 0;
      return f.step(dt) !== false;
    });
    octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over';
  }

  // fingerprint dissolves into particles that stream to Nova
  function printParticles(target, color) {
    const box = printEl.getBoundingClientRect();
    const s = Math.min(box.width / 100, box.height / 120);
    const ox = box.left + (box.width - 100 * s) / 2, oy = box.top + (box.height - 120 * s) / 2;
    const parts = [];
    for (const r of RIDGES) {
      for (let a = 0; a < TAU; a += 0.14) {
        const x = r.cx + Math.cos(a) * r.rx, y = r.cy + Math.sin(a) * r.ry;
        if (((x - 50) / 42) ** 2 + ((y - 60) / 56) ** 2 > 1) continue;
        const px = ox + x * s, py = oy + y * s;
        const dx = target.x - px, dy = target.y - py, len = Math.hypot(dx, dy) || 1;
        const sw = rand(-0.7, 0.7) * len;
        parts.push({
          x0: px, y0: py, px, py,
          cx: (px + target.x) / 2 - (dy / len) * sw, cy: (py + target.y) / 2 + (dx / len) * sw,
          delay: rand(0, 450), dur: rand(700, 1100), c: Math.random() < 0.7 ? color : '#ffffff',
        });
      }
    }
    let el = 0;
    addFx({
      step(dt) {
        el += dt;
        let alive = false;
        octx.globalCompositeOperation = 'lighter';
        octx.lineCap = 'round';
        for (const p of parts) {
          const k = (el - p.delay) / p.dur;
          if (k >= 1) continue;
          alive = true;
          if (k < 0) { octx.fillStyle = p.c; octx.fillRect(p.x0 - 1, p.y0 - 1, 2, 2); continue; }
          const e = k * k, u = 1 - e;
          const x = u * u * p.x0 + 2 * u * e * p.cx + e * e * target.x;
          const y = u * u * p.y0 + 2 * u * e * p.cy + e * e * target.y;
          octx.strokeStyle = p.c; octx.globalAlpha = 0.9; octx.lineWidth = 2.4 * (1 - k) + 0.8;
          octx.beginPath(); octx.moveTo(p.px, p.py); octx.lineTo(x, y); octx.stroke();
          p.px = x; p.py = y;
        }
        return alive;
      },
    });
    return 450 + 1100;
  }

  // white flash + expanding shockwave
  function shockwave(x, y, color) {
    let el = 0;
    const max = Math.hypot(W, H);
    addFx({
      step(dt) {
        el += dt;
        const k = el / 1000;
        if (k >= 1) return false;
        if (el < 500) { octx.fillStyle = `rgba(255,255,255,${(1 - el / 500) * 0.95})`; octx.fillRect(0, 0, W, H); }
        const r = max * (1 - (1 - k) ** 3);
        octx.globalCompositeOperation = 'lighter';
        octx.strokeStyle = color; octx.globalAlpha = 1 - k; octx.lineWidth = 34 * (1 - k) + 2;
        octx.beginPath(); octx.arc(x, y, r, 0, TAU); octx.stroke();
        octx.strokeStyle = '#ffffff'; octx.lineWidth = 6 * (1 - k) + 1; octx.globalAlpha = (1 - k) * 0.8;
        octx.beginPath(); octx.arc(x, y, r * 0.72, 0, TAU); octx.stroke();
        return true;
      },
    });
  }

  function swipeTrail(sw) {
    addFx({
      step() {
        const now = performance.now();
        sw.trail = sw.trail.filter((p) => now - p.t < 380);
        if (!sw.trail.length && swipe !== sw) return false;
        octx.globalCompositeOperation = 'lighter';
        octx.lineCap = 'round'; octx.lineJoin = 'round';
        for (let i = 1; i < sw.trail.length; i++) {
          const a = sw.trail[i - 1], b = sw.trail[i], k = 1 - (now - b.t) / 380;
          octx.strokeStyle = '#00f0ff'; octx.globalAlpha = k * 0.35; octx.lineWidth = 18 * k;
          octx.beginPath(); octx.moveTo(a.x, a.y); octx.lineTo(b.x, b.y); octx.stroke();
          octx.strokeStyle = '#ffffff'; octx.globalAlpha = k; octx.lineWidth = 4 * k;
          octx.beginPath(); octx.moveTo(a.x, a.y); octx.lineTo(b.x, b.y); octx.stroke();
        }
        return true;
      },
    });
  }

  function glitchDom() {
    document.body.classList.remove('glitching');
    void document.body.offsetWidth;
    document.body.classList.add('glitching');
    setTimeout(() => document.body.classList.remove('glitching'), 550);
  }

  /* ------------------------------------------------------------------ */
  /* Render loop (capped at ~60 fps so 120 Hz phones don't do double work) */
  /* ------------------------------------------------------------------ */
  let last = performance.now();
  function frame(t) {
    requestAnimationFrame(frame);
    const elapsed = t - last;
    if (elapsed < 15) return;
    const dt = Math.min(50, elapsed);
    last = t;
    reset();
    scene.draw(dt, t);
    if (sceneKey === 'home') layers.draw(ctx, W, H, t); // what she remembers, behind everything
    drawOverlay(dt);
    idleLife(dt);
    mind.setMode(mindMode());
    mind.tick(dt);
    Nova.update(dt, t);
  }

  /* ------------------------------------------------------------------ */
  /* Fingerprint                                                         */
  /* ------------------------------------------------------------------ */
  const printEl = $('#print');
  const RIDGES = [];
  let scanRect;
  function buildPrint() {
    const ridges = [];
    for (let k = 0; k < 12; k++) {
      const rx = 3 + k * 3.8, ry = 4 + k * 4.6;
      const cx = 50, cy = 58 + k * 0.6;
      RIDGES.push({ cx, cy, rx, ry });
      const circ = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
      const dashes = [];
      let total = 0;
      while (total < circ) { const a = rand(8, 40), b = rand(2, 6); dashes.push(a.toFixed(1), b.toFixed(1)); total += a + b; }
      ridges.push(`<ellipse class="ridge" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" stroke-dasharray="${dashes.join(' ')}" stroke-dashoffset="${rand(0, circ).toFixed(1)}"/>`);
    }
    printEl.innerHTML = `
      <defs>
        <clipPath id="fingerClip"><ellipse cx="50" cy="60" rx="42" ry="56"/></clipPath>
        <clipPath id="scanClip"><rect id="scanRect" x="0" y="120" width="100" height="0"/></clipPath>
      </defs>
      <g clip-path="url(#fingerClip)">
        <g class="base">${ridges.join('')}</g>
        <g class="lit" clip-path="url(#scanClip)">${ridges.join('')}</g>
      </g>`;
    scanRect = printEl.querySelector('#scanRect');
  }

  /* ------------------------------------------------------------------ */
  /* Nova (nova.js); idle "dreaming" when untouched                      */
  /* ------------------------------------------------------------------ */
  const HINT_IDLE = 'PLACE YOUR FINGER ON THE SCANNER';
  // the idle hint line: her story's prompt while a chapter waits on you, else the scanner hint
  let storyPrompt = null;
  // (dreaming: the story prompt still shows, since she dozes 5 s after your last touch and most chapter actions work
  // on her asleep; else the wake hint)
  function showIdleHint() {
    hint.classList.toggle('story', !!storyPrompt);
    hint.textContent = storyPrompt || (app.classList.contains('dreaming') ? 'SWIPE TO WAKE NOVA' : HINT_IDLE);
  }
  const novaEl = $('#nova');
  const IDLE_MS = (parseFloat(params.get('idle')) || 5) * 1000; // back to dreaming after this long without any action
  const lineEl = $('#line');
  let lineTimer = 0, idleT = 0, lastLookT = 0;

  // Nova's lines (mind.js): one at a time; the text stays exactly as long as her voice (or a reading time when
  // silent: muted, audio still locked, or no clip yet). onDone is always called once, also when a line is cut.
  let lineToken = 0, lineDone = null;
  const tracing = params.get('test') === '1' || params.get('debug') === '1';
  if (tracing) window.__lines = [];
  function endLine(cut = false) {
    lineToken++;
    clearTimeout(lineTimer);
    lineEl.classList.remove('show'); app.classList.remove('speaking-line');
    if (tracing && window.__lines.length) { const l = window.__lines[window.__lines.length - 1]; if (l.off == null) l.off = performance.now(); }
    const done = lineDone; lineDone = null; if (done) done(cut ? { cut: true } : undefined);
  }
  function showLine(text, say, onDone) {
    // another voice is playing (her greeting): skip the words rather than show text she isn't saying
    if (!lineDone && Audio.speaking) { if (onDone) onDone({ cut: true }); return; } // cut: the mind may say it again
    if (lineDone || lineEl.classList.contains('show')) { endLine(true); Audio.stopVoice(); } // a new line cuts the old one
    const my = ++lineToken;
    lineDone = onDone || (() => {});
    lineEl.textContent = text;
    lineEl.style.top = `${hint.offsetTop - 6}px`; // she speaks where the hint sits (the hint hides meanwhile)
    lineEl.classList.add('show');
    app.classList.add('speaking-line');
    if (tracing) window.__lines.push({ text, on: performance.now(), off: null });
    const shownAt = performance.now(), readMs = 1400 + text.length * 35; // long enough to read, even for short lines
    const finish = () => {
      if (my !== lineToken) return;
      clearTimeout(lineTimer);
      lineTimer = setTimeout(() => { if (my === lineToken) endLine(); }, Math.max(500, readMs - (performance.now() - shownAt)));
    };
    const voiced = Audio.line(text, finish, { soft: app.classList.contains('dreaming') });
    if (!voiced) { const ms = silentLips(text); lineTimer = setTimeout(finish, ms); }
    else lineTimer = setTimeout(finish, 12000); // safety net if the clip never reports its end
  }
  // her lips move without sound: muted, or the clip hasn't downloaded yet (it never starts late). Returns the time.
  function silentLips(text) {
    const ms = Math.min(2400, 500 + text.length * 70);
    Nova.say(ms - 300);
    if (tracing) window.__lipsSilent = (window.__lipsSilent || 0) + 1;
    return ms;
  }
  const speakOrLips = (text) => { if (!Audio.speak(text)) silentLips(text); };
  Nova.init(novaEl);
  // what this visitor has found (kept across visits) and the background it paints
  const progress = createProgress({ chapters: story.CHAPTERS });
  if (params.get('reset') === '1') {
    progress.reset(); params.delete('reset');
    history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : '') + location.hash);
  }
  progress.startVisit();
  const layers = createLayers();
  layers.set(progress.found, progress.shapes);
  Nova.setWarmth(progress.found.length / 10);
  const askEl = $('#ask');

  const actor = {
    say: showLine,
    discover: (id) => { // a memory comes back: glitch, her world changes, a little buzz
      glitchDom(); Nova.glitch();
      layers.add(id, performance.now(), progress.shapes[id]);
      Nova.setWarmth(progress.found.length / 10);
      buzz([20, 40, 20]);
    },
    chime: () => Audio.chime(),
    ask: () => { askEl.hidden = false; },
    prompt: (text) => { // her story's on-screen prompt (H3), cleared when the chapter moves on
      storyPrompt = text || null;
      if (app.dataset.state === 'idle') showIdleHint();
    },
    feel: (name, ms) => Nova.feel(name, ms),
    sign: (k) => Nova.act('sign', k),
    base: (face, amt) => Nova.setBase(face, amt),
    act: (name, data) => { if (name === 'crackle') Audio.crackle(); Nova.act(name, data); },
  };
  if (tracing) window.__actor = actor;

  // her mind decides when she speaks, feels or acts; her senses tell it what you do
  // her story: which chapter is open, what she asks of you, when she hints (director.js)
  // Hints and the on-screen prompt: on in the browser, off in the installed app until you draw a cross (toggles, remembered).
  const HINTS_KEY = 'neon-oracle-hints';
  const installed = () => ['standalone', 'fullscreen', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
  const hintsOn = () => {
    let v = null; try { v = localStorage.getItem(HINTS_KEY); } catch (e) { /* storage blocked */ }
    return v === 'on' ? true : v === 'off' ? false : !installed();
  };
  const director = createDirector({ chapters: story.CHAPTERS, progress, now: () => performance.now(), avail: () => senses.available(), hints: hintsOn });
  const mind = createMind({ actor, story, now: () => performance.now(), progress, director });
  const mindMode = () => {
    const st = app.dataset.state;
    return st === 'idle' ? (app.classList.contains('dreaming') ? 'dream' : 'idle') : st === 'result' ? 'result' : 'busy';
  };
  const senses = startSenses({ emit: (e) => mind.event(e), getMode: () => mind.state.mode });
  if (tracing) { window.__hints = hintsOn; window.__mind = mind; window.__director = director; window.__senses = senses; window.__progress = progress; window.__layers = layers; }
  const answerAsk = async (yes) => {
    askEl.hidden = true;
    let ok = false;
    if (yes) { const r = await senses.enableMedia(); ok = r.cam; }
    mind.event({ type: 'media', ok });
  };
  // switching away: the line she was saying stops (the mind says a cut memory line again when you're back)
  document.addEventListener('visibilitychange', () => { if (document.hidden && lineDone) { endLine(true); Audio.stopVoice(); } });
  askEl.querySelector('.yes').addEventListener('click', () => answerAsk(true));
  askEl.querySelector('.no').addEventListener('click', () => answerAsk(false));
  if (params.get('debug') === '1') import('./debug.js?v=1797686597').then((m) => m.startDebug({ mind, director, senses, progress }));
  Audio.onSpeech = (on) => Nova.talk(on);
  Audio.onWord = () => Nova.wordPulse();
  Audio.onLevel = (v, shapes) => Nova.voiceLevel(v, shapes);

  const placeNova = (pos) => { novaEl.dataset.pos = pos; };

  function startDreaming() {
    app.classList.add('dreaming');
    placeNova('dream');
    Nova.setMode('dream');
    showIdleHint();
    setIntensity(0.45);
  }

  function wake(x, y) {
    idleT = 0;
    if (!app.classList.contains('dreaming')) return;
    app.classList.remove('dreaming');
    if (lineDone) { endLine(true); Audio.stopVoice(); } // voice and text go together
    hint.classList.remove('error');
    showIdleHint();
    setIntensity(1);
    placeNova('awake');
    Nova.setMode('awake');
    Nova.startle();
    if (x != null) { Nova.lookAtScreen(x, y); lastLookT = performance.now(); }
  }

  function idleLife(dt) {
    const st = app.dataset.state;
    if (st !== 'idle') { idleT = 0; return; }
    if (!app.classList.contains('dreaming')) {
      idleT += dt;
      if (idleT > IDLE_MS && !booting) startDreaming(); // never under the loading screen
      // after looking at your finger for a moment, she returns to eye contact
      if (performance.now() - lastLookT > 1400) Nova.lookAtScreen(null);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Text effects                                                        */
  /* ------------------------------------------------------------------ */
  const GLYPHS = '!<>-_\\/[]{}=+*^?#01ABCDEF';
  function scramble(el, text, dur = 800) {
    const start = performance.now();
    return new Promise((resolve) => {
      (function step(n) {
        const p = Math.min(1, (n - start) / dur);
        const k = Math.floor(p * text.length);
        let s = text.slice(0, k);
        for (let i = k; i < text.length; i++) s += text[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        el.textContent = s;
        el.dataset.text = s;
        if (p < 1) requestAnimationFrame(step); else resolve();
      })(start);
    });
  }

  let typeTimer = 0;
  function typewrite(text, onDone) {
    const typed = $('#pTyped'), rest = $('#pRest');
    clearInterval(typeTimer);
    let i = 0;
    typed.textContent = ''; rest.textContent = text;
    typeTimer = setInterval(() => {
      i = Math.min(text.length, i + 1);
      typed.textContent = text.slice(0, i);
      rest.textContent = text.slice(i);
      if (i >= text.length) { clearInterval(typeTimer); onDone && onDone(); }
    }, 38);
  }

  /* ------------------------------------------------------------------ */
  /* Personal reading from the touch itself                              */
  /* ------------------------------------------------------------------ */
  let reading = null;
  function fnv(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  const pad2 = (n) => String(n).padStart(2, '0');
  function analyze() {
    const r = reading || { w: 0, h: 0, pressures: [0], type: 'mouse', x0: 0, y0: 0, tremor: 0 };
    const mm = (v) => v * 0.16; // ≈ CSS px → mm on a phone
    const touch = r.type === 'touch' || r.type === 'pen';
    const hasSize = touch && r.w > 2 && r.h > 2;
    const ps = r.pressures.filter((p) => p > 0);
    const pAvg = ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : 0;
    const pReal = ps.some((p) => p !== 0.5 && p !== 1);
    const d = new Date(), hour = d.getHours();
    const phase = hour >= 5 && hour < 11 ? 'DAWN SIGNAL' : hour >= 11 && hour < 17 ? 'SOLAR SIGNAL' : hour >= 17 && hour < 22 ? 'DUSK SIGNAL' : 'NIGHT-BORN';
    const steady = r.tremor < 2 ? 'STEADY HAND' : r.tremor < 10 ? 'RESTLESS SPARK' : 'WILD CURRENT';
    const seed = fnv(`${r.w.toFixed(2)}|${r.h.toFixed(2)}|${pAvg.toFixed(4)}|${r.tremor.toFixed(2)}|${hour}|${r.x0 | 0}|${r.y0 | 0}|${d.toDateString()}`);
    return {
      seed, phase, steady, pAvg, pReal, tremor: r.tremor,
      contact: hasSize ? `${mm(r.w).toFixed(1)}×${mm(r.h).toFixed(1)} MM` : null,
      touch, time: `${pad2(hour)}:${pad2(d.getMinutes())}`,
    };
  }

  const LOG_LINES = [
    () => '> HANDSHAKE ........ OK',
    (a) => a.contact ? `> CONTACT ${a.contact}` : a.touch ? '> CONTACT: PRINT MASKED' : '> CONTACT: NO SKIN // GHOST',
    (a) => `> PRESSURE ${a.pAvg.toFixed(2)}${a.pReal ? '' : ' (EST)'}`,
    (a) => `> TREMOR ${a.tremor.toFixed(1)} PX // ${a.steady}`,
    (a) => `> RIDGE HASH 0x${a.seed.toString(16).toUpperCase().padStart(8, '0')}`,
    (a) => `> LOCAL ${a.time} // ${a.phase}`,
    () => `> LOCKING ${YEAR} PROBABILITY FIELD`,
    () => '> QUERYING THE ORACLE CORE',
  ];

  /* ------------------------------------------------------------------ */
  /* Flow                                                                */
  /* ------------------------------------------------------------------ */
  const HOLD_MS = 3000;
  const RING_LEN = 2 * Math.PI * 74;
  document.documentElement.style.setProperty('--ring-len', RING_LEN.toFixed(1));

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let run = 0; // bumps on every new reading / reset, cancels stale timers
  const TRANCE_LINES = tranceLines(YEAR);
  const LINE_MS = 1500, LINE_FADE_MS = 700, REVEAL_DELAY_MS = 2200;

  const root = document.documentElement.style;
  const screenResult = $('.screen-result');
  const card = $('.card');
  let holdStart = 0, holdRaf = 0, logIdx = 0, lastTick = 0, abortTimer = 0;

  const setState = (s) => {
    app.dataset.state = s;
    document.body.classList.toggle('result', s === 'result' || s === 'trance');
  };

  function setProgress(p) {
    ringFg.style.strokeDashoffset = (RING_LEN * (1 - p)).toFixed(1);
    const h = 120 * p;
    scanRect.setAttribute('y', (120 - h).toFixed(1));
    scanRect.setAttribute('height', h.toFixed(1));
  }

  function pushLog(line) {
    const lines = log.textContent ? log.textContent.split('\n') : [];
    lines.push(line);
    log.textContent = lines.slice(-5).join('\n');
  }

  function startScan(e) {
    if (app.dataset.state !== 'idle') return;
    clearTimeout(abortTimer);
    reading = e
      ? { w: e.width || 0, h: e.height || 0, pressures: [e.pressure || 0], type: e.pointerType || 'mouse', x0: e.clientX, y0: e.clientY, tremor: 0, id: e.pointerId }
      : { w: 0, h: 0, pressures: [0], type: 'keyboard', x0: 0, y0: 0, tremor: 0, id: -1 };
    hint.classList.remove('error');
    if (lineDone) { endLine(true); Audio.stopVoice(); } // the scan has her full attention
    Nova.setMode('scan');
    setState('scanning');
    log.textContent = '';
    logIdx = 0; lastTick = 0;
    holdStart = performance.now();
    beep(440, 0.08, 'sawtooth', 0.03);
    buzz(20);
    cancelAnimationFrame(holdRaf);
    holdRaf = requestAnimationFrame(tickScan);
  }

  function tickScan(n) {
    if (app.dataset.state !== 'scanning') return;
    const p = Math.max(0, Math.min(1, (n - holdStart) / HOLD_MS));
    setProgress(p);
    Nova.setScanProgress(p); // her pupils dilate as she reads you
    hint.textContent = `SCANNING ${String(Math.floor(p * 100)).padStart(2, '0')}%  HOLD STILL`;
    setIntensity(1 + p * 5);
    const want = Math.floor(p * LOG_LINES.length);
    if (logIdx < want) { const a = analyze(); while (logIdx < want) pushLog(LOG_LINES[logIdx++](a)); }
    const tick = Math.floor(p * 12);
    if (tick > lastTick) { lastTick = tick; beep(500 + tick * 60, 0.04, 'square', 0.02); }
    if (p >= 1) { completeScan(); return; }
    holdRaf = requestAnimationFrame(tickScan);
  }

  function abortScan() {
    if (app.dataset.state !== 'scanning') return;
    cancelAnimationFrame(holdRaf);
    setState('idle');
    hint.classList.add('error');
    hint.textContent = 'SIGNAL LOST — HOLD LONGER';
    Nova.feel('pout', 2600); // hmph — you let go too early
    pushLog('> ERR: CONTACT INTERRUPTED');
    Audio.fail();
    buzz([40, 40, 40]);
    Nova.setMode('awake');
    Nova.glitch();
    setIntensity(1);
    const from = parseFloat(scanRect.getAttribute('height')) / 120;
    const t0 = performance.now();
    (function back(n) {
      const q = Math.min(1, (n - t0) / 400);
      if (app.dataset.state === 'idle') setProgress(from * (1 - q));
      if (q < 1) requestAnimationFrame(back);
    })(t0);
    abortTimer = setTimeout(() => {
      if (app.dataset.state !== 'idle') return;
      hint.classList.remove('error');
      showIdleHint();
      log.textContent = '';
    }, 1800);
  }

  let scanPred = null; // the prediction of the reading on screen: the story hears of it when you come home
  async function completeScan() {
    const my = ++run;
    setState('decrypting');
    buzz([30, 60, 120]);
    beep(880, 0.12, 'triangle', 0.05);
    setTimeout(() => beep(1320, 0.18, 'triangle', 0.05), 120);
    pushLog('> IDENTITY CONFIRMED');
    const a = analyze();
    // a story chapter may ask for this reading: it glitches into her memory, or it is her own future
    const pred = choose(a.seed, { forceLegendary: params.get('legendary') === '1', forcedId: mind.forcedPrediction() });
    mind.event({ type: 'readingStarted' });
    scanPred = pred;
    Audio.want(readout(pred)); // ~5 s of decrypt and trance before she reads it: enough to fetch its clip
    setIntensity(8);
    // she gasps as your print streams into her
    Nova.setMode('absorb');
    const face = Nova.faceCenter();
    printEl.classList.add('dissolved');
    const color = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#00f0ff';
    const dur = printParticles(face, color);
    scramble(hint, 'DECRYPTING YOUR TIMELINE', 900);
    await wait(dur);
    if (my !== run) return;
    Nova.glitch();
    Nova.setGlow(1);
    beep(1760, 0.3, 'triangle', 0.05);
    await wait(550);
    if (my !== run) return;
    await trance(my, face);
    if (my !== run) return;
    reveal(pred, my, a);
  }

  async function trance(my, origin) {
    const el = $('#tranceText');
    el.classList.add('out');
    tranceOrigin = origin;
    setScene('trance');
    setState('trance');
    placeNova('trance');
    Nova.setMode('trance');
    Audio.music.start('trance');
    await wait(700);
    for (const line of TRANCE_LINES) {
      if (my !== run) return;
      el.textContent = line;
      el.classList.remove('out');
      speakOrLips(line);
      await wait(LINE_MS);
      el.classList.add('out');
      await wait(LINE_FADE_MS);
    }
  }

  function reveal(pred, my, a) {
    Audio.boom();
    if (pred.legendary) setTimeout(() => Audio.fanfare(), 250);
    Audio.music.setMode('result');
    glitchDom();
    buzz(pred.legendary ? [80, 40, 80, 40, 300] : [80, 40, 200]);
    // her own future: the memories you didn't pick are told on the card as a bonus
    const woven = pred.ending ? mind.skipped() : [];
    if (pred.ending) {
      progress.setEnded();
      layers.set(progress.found, progress.shapes);
      Nova.setWarmth(1);
    }
    showResult(pred, my, a, woven);
    shockwave(W / 2, FY(), pred.accent);
  }

  // the ending's bonus memories: a framing line, then that memory's own lines
  const wovenLines = (ids) => ids.flatMap((id, i) => [{ text: story.BONUS_FRAMES[i % story.BONUS_FRAMES.length].text, frame: true },
    ...story.MEMORIES.find((m) => m.id === id).lines.map((l) => ({ text: l.text }))]);
  // the readout, then each woven line in order; stops when the reading is left (run token)
  function speakChain(texts, my, i = 0) {
    if (my !== run || i >= texts.length) return;
    if (Audio.line(texts[i], () => setTimeout(() => speakChain(texts, my, i + 1), 350))) return;
    // refused: another voice is still talking (wait for it); the clip isn't in yet (silent lips); muted / locked (move on)
    if (Audio.speaking) { setTimeout(() => speakChain(texts, my, i), 500); return; }
    const ms = !Audio.muted && !Audio.hasClip(texts[i]) ? silentLips(texts[i]) : 0;
    setTimeout(() => speakChain(texts, my, i + 1), ms);
  }

  function showResult(pred, my, a, woven = []) {
    root.setProperty('--accent', pred.accent);
    root.setProperty('--accent2', pred.accent2);
    setScene(pred.scene);
    setState('result');
    placeNova('result');
    Nova.setMode('result');
    Nova.setLook(pred.legendary ? 'legendary' : pred.look || pred.id);
    const idx = ALL.indexOf(pred) + 1;
    $('#pCode').textContent = `PRX-${String(idx).padStart(3, '0')}-${(a.seed >>> 12).toString(36).toUpperCase().slice(-4).padStart(4, '0')}`;
    $('#pYear').textContent = `FORECAST // ${YEAR}`;
    card.classList.remove('done');
    card.classList.toggle('legendary', !!pred.legendary);
    card.classList.toggle('bleed', !!pred.bleed);
    card.classList.toggle('ending', !!pred.ending);
    screenResult.classList.toggle('ending', !!pred.ending);
    screenResult.classList.toggle('ended', progress.ended); // START OVER stays on every reading after the ending
    card.scrollTop = 0;
    const wl = wovenLines(woven), wv = $('#pWoven');
    wv.textContent = '';
    for (const l of wl) { const el = document.createElement('p'); el.textContent = l.text; if (l.frame) el.className = 'frame'; wv.appendChild(el); }
    screenResult.classList.remove('reveal', 'done');
    $('#pTyped').textContent = '';
    $('#pRest').textContent = pred.text;
    const title = $('#pTitle');
    title.textContent = ''; title.dataset.text = '';
    // let the prediction's own animation play alone for a moment first
    setTimeout(() => {
      if (my !== run) return;
      screenResult.classList.add('reveal');
      beep(330, 0.3, 'sine', 0.04);
      scramble(title, pred.title, 1100).then(() => {
        if (my !== run) return;
        if (pred.ending) speakChain([readout(pred), ...wl.map((l) => l.text)], my);
        else speakOrLips(readout(pred));
        typewrite(pred.text, () => {
          card.classList.add('done');
          screenResult.classList.add('done');
        });
      });
    }, REVEAL_DELAY_MS);
  }

  function goHome() {
    run++;
    clearInterval(typeTimer);
    Audio.stopVoice();
    Audio.music.stop();
    screenResult.classList.remove('reveal', 'done');
    card.classList.remove('legendary', 'done', 'bleed', 'ending');
    screenResult.classList.remove('ending', 'ended');
    Nova.setLook(null);
    Nova.setMode('awake');
    placeNova('awake');
    printEl.classList.remove('dissolved');
    root.removeProperty('--accent');
    root.removeProperty('--accent2');
    setScene('home');
    setState('idle');
    setProgress(0);
    idleT = 0;
    log.textContent = '';
    hint.classList.remove('error');
    showIdleHint();
    // back home from a reading: her story hears which card it was (a chapter's reading, or the first one's ask)
    if (scanPred) { const id = scanPred.id; scanPred = null; mind.event({ type: 'readingDone', id }); }
  }

  /* ------------------------------------------------------------------ */
  /* Input                                                               */
  /* ------------------------------------------------------------------ */
  // under the loading screen nothing reaches the app (no greeting used up, no reading started); a tap still
  // unlocks audio for iOS. Registered first, so it runs before every other window listener.
  ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'click', 'keydown', 'keyup'].forEach((ev) => window.addEventListener(ev, (e) => {
    if (!booting || (e.target && e.target.closest && e.target.closest('#nova-debug'))) return; // the ?debug panel always works
    if (ev === 'touchend' || ev === 'click' || ev === 'keydown') Audio.unlock();
    e.stopImmediatePropagation();
  }, { capture: true }));
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (app.classList.contains('dreaming')) return;
    try { pad.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    startScan(e);
  });
  // The scan ends only when the finger really lifts. Browsers (iOS especially) can fire
  // pointercancel mid-hold, so cancel events are ignored and touchend is a backup for the lift.
  window.addEventListener('pointerup', (e) => { if (reading && e.pointerId === reading.id) abortScan(); });
  window.addEventListener('touchend', (e) => { if (e.touches.length === 0 && reading && reading.type !== 'mouse') abortScan(); });
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  // Touching Nova herself (her face, hair, body) is an interaction for her mind — it never wakes the scanner.
  const taps = createTaps(), onNova = new Set();
  window.addEventListener('pointerdown', (e) => {
    const st = app.dataset.state;
    const region = st === 'idle' && !e.target.closest('#pad, button') ? Nova.regionAt(e.clientX, e.clientY) : null;
    if (region) { onNova.add(e.pointerId); taps.down(e.pointerId, e.clientX, e.clientY, performance.now(), region); }
    else mind.event({ type: 'input' });
  }, { capture: true });
  // every coalesced sample: a fast rub happens within a frame or two
  window.addEventListener('pointermove', (e) => {
    if (!onNova.has(e.pointerId)) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ce of evs.length ? evs : [e]) taps.move(e.pointerId, ce.clientX, ce.clientY);
  }, { capture: true });
  const tapUp = (e) => {
    if (!onNova.delete(e.pointerId)) return;
    idleT = 0;
    for (const ev of taps.up(e.pointerId, performance.now())) mind.event(ev);
  };
  window.addEventListener('pointerup', tapUp, { capture: true });
  // iOS can cancel a held pointer: the touch on her lives on, and touchend is the real lift (as for the scan)
  window.addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t) for (const id of onNova) taps.move(id, t.clientX, t.clientY); }, { capture: true, passive: true });
  window.addEventListener('touchend', (e) => { if (e.touches.length === 0) for (const id of [...onNova]) tapUp({ pointerId: id }); }, { capture: true });

  // Feedback while you cover the camera or hold her eyes: the screen darkens with how sure she is (fast in, ~0.5 s out)
  const veil = $('#veil');
  let veilK = 0, veilT = performance.now();
  (function veilLoop() {
    requestAnimationFrame(veilLoop);
    const t = performance.now(), dt = Math.min(200, t - veilT); veilT = t;
    const want = app.dataset.state === 'idle' ? Math.max(senses.values.cover || 0, taps.cover(t)) : 0;
    veilK += (want - veilK) * (1 - Math.exp(-dt / (want > veilK ? 80 : 150))); // time-based: same feel at any frame rate
    if (Math.abs(want - veilK) < 0.004) veilK = want;
    const o = (veilK * 0.9).toFixed(3);
    if (veil.style.opacity !== o) veil.style.opacity = o;
  })();

  // Drawing (spec §7): a stroke after her greeting, anywhere but the scanner or a button (a phone has little bare
  // background, so a stroke may cross her too: the shape guards keep taps and rubs on her from ever counting). It
  // glows cyan as you draw; a recognised heart, star or circle flashes magenta and goes to her story.
  let drawing = null, lastStroke = null; // lastStroke: the stroke before, for a two-stroke cross
  window.addEventListener('pointerdown', (e) => {
    // dreaming after her greeting counts too: she drifts off 5 s after your last touch, long before her hints come,
    // so the stroke that wakes her is also the drawing she asked for
    if (drawing || app.dataset.state !== 'idle' || !greeted) return;
    if (e.target.closest && e.target.closest('#pad, button, #ask, #nova-debug')) return;
    drawing = { id: e.pointerId, pts: [{ x: e.clientX, y: e.clientY, t: performance.now() }], color: '#00f0ff', fadeFrom: null };
    strokeGlow(drawing);
  }, { capture: true });
  window.addEventListener('pointermove', (e) => {
    if (!drawing || e.pointerId !== drawing.id) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ce of evs.length ? evs : [e]) drawing.pts.push({ x: ce.clientX, y: ce.clientY, t: performance.now() });
  }, { capture: true });
  const endStroke = (e) => {
    if (!drawing || (e && e.pointerId !== drawing.id)) return;
    const d = drawing; drawing = null;
    d.fadeFrom = performance.now();
    if (d.pts.length < 8) return;
    const short = Math.min(innerWidth, innerHeight), r = recognize(d.pts, { short });
    if (tracing) { window.__lastShape = r; window.__lastStroke = d.pts; }
    const before = lastStroke; lastStroke = r.shape ? null : d.pts;
    if (!r.shape && before && isCross(before, d.pts, { short })) { lastStroke = null; toggleHints(); return; } // two crossing lines: the hints switch
    if (r.shape) {
      d.color = '#ff2bd6'; // recognised: the stroke flashes magenta
      buzz(20);
      if (app.classList.contains('dreaming')) wake(); // drawn on her while she dozed: no swipe woke her
      mind.event({ type: 'draw:' + r.shape, points: normalise(d.pts) });
    } else if (r.near) mind.event({ type: 'draw:near', near: r.near });
  };
  window.addEventListener('pointerup', endStroke, { capture: true });
  window.addEventListener('pointercancel', (e) => { if (drawing && e.pointerId === drawing.id) { drawing.fadeFrom = performance.now(); drawing = null; } }, { capture: true });
  function strokeGlow(d) {
    const FADE = 1500;
    addFx({
      step() {
        const k = d.fadeFrom === null ? 1 : 1 - (performance.now() - d.fadeFrom) / FADE;
        if (k <= 0) return false;
        octx.globalCompositeOperation = 'lighter'; octx.lineCap = 'round'; octx.lineJoin = 'round';
        for (const [w, a, c] of [[14, 0.3, d.color], [3, 1, '#ffffff']]) {
          octx.strokeStyle = c; octx.globalAlpha = a * k; octx.lineWidth = w;
          octx.beginPath(); d.pts.forEach((p, i) => (i ? octx.lineTo(p.x, p.y) : octx.moveTo(p.x, p.y))); octx.stroke();
        }
        return true;
      },
    });
  }

  // Dreaming: a swipe (or a tap) elsewhere wakes the oracle. Sound can only be unlocked when the finger
  // lifts, so the greeting is spoken at the end of the waking gesture.
  let lastMove = null, swipe = null, greeted = false;
  window.addEventListener('pointerdown', (e) => {
    idleT = 0;
    if (onNova.has(e.pointerId)) return;
    if (app.classList.contains('dreaming')) {
      swipe = { id: e.pointerId, x0: e.clientX, y0: e.clientY, woke: false, trail: [{ x: e.clientX, y: e.clientY, t: performance.now() }] };
      swipeTrail(swipe);
    }
  }, { capture: true });
  window.addEventListener('pointerup', (e) => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const s = swipe;
    swipe = null;
    if (!s.woke && Math.hypot(e.clientX - s.x0, e.clientY - s.y0) < 12) { wake(e.clientX, e.clientY); s.woke = true; } // tap fallback
    if (s.woke) greet();
  }, { capture: true });
  window.addEventListener('keydown', () => { mind.event({ type: 'input' }); if (app.classList.contains('dreaming')) { wake(); greet(); } else idleT = 0; }, { capture: true });
  function greet() {
    Audio.unlock();
    if (greeted) return;
    Audio.powerUp();
    const g = progress.ended ? story.GREETINGS.ended : progress.visits > 1 ? (progress.chapter > 0 ? story.GREETINGS.returningFound : story.GREETINGS.returning) : story.GREETINGS.first;
    speakOrLips(g.say || g.text);
    if (tracing) window.__greeting = g.say || g.text;
    requestTilt();
    markGreeted();
  }
  // her first wake this visit: sound is unlocked, so her memories can begin
  function markGreeted() {
    if (greeted) return;
    greeted = true;
    mind.event({ type: 'greeted' });
  }
  // the very first gesture of the visit: ask for motion (iOS), and the camera + mic if she was allowed before
  let firstGesture = true;
  const onFirstGesture = () => {
    if (!firstGesture) return;
    firstGesture = false;
    senses.enableMotion();
    if (progress.media === 'granted') senses.enableMedia();
  };
  ['pointerup', 'keydown'].forEach((ev) => window.addEventListener(ev, onFirstGesture, { capture: true }));
  // a desktop mouse wakes her just by moving: her greeting (and her memories) begin with the next click or key
  ['pointerup', 'keydown'].forEach((ev) => window.addEventListener(ev, () => {
    if (!greeted && app.dataset.state === 'idle' && !app.classList.contains('dreaming')) greet();
  }, { capture: true }));
  window.addEventListener('pointermove', (e) => {
    if (swipe && e.pointerId === swipe.id) {
      swipe.trail.push({ x: e.clientX, y: e.clientY, t: performance.now() });
      if (!swipe.woke && Math.hypot(e.clientX - swipe.x0, e.clientY - swipe.y0) > 45) { swipe.woke = true; wake(e.clientX, e.clientY); buzz(15); }
    }
    if (e.pointerType !== 'mouse' || e.buttons) idleT = 0;
    // mouse: a real nudge wakes it / keeps it awake
    if (e.pointerType === 'mouse') {
      if (lastMove && Math.hypot(e.clientX - lastMove.x, e.clientY - lastMove.y) > 6) { idleT = 0; wake(e.clientX, e.clientY); }
      lastMove = { x: e.clientX, y: e.clientY };
    }
    // tremor + pressure while scanning
    if (reading && app.dataset.state === 'scanning' && e.pointerId === reading.id) {
      reading.tremor = Math.max(reading.tremor, Math.hypot(e.clientX - reading.x0, e.clientY - reading.y0));
      if (e.pressure) reading.pressures.push(e.pressure);
      if (e.width > reading.w) reading.w = e.width;
      if (e.height > reading.h) reading.h = e.height;
    }
    if (app.dataset.state === 'idle' && !app.classList.contains('dreaming') && (e.pointerType !== 'mouse' || e.buttons)) { Nova.lookAtScreen(e.clientX, e.clientY); lastLookT = performance.now(); }
    if (e.pointerType === 'mouse') Nova.setTilt((e.clientX / W - 0.5) * 1.4, (e.clientY / H - 0.5) * 1.0);
  });

  // keyboard: hold Space / Enter on the scanner
  let keyHeld = false;
  window.addEventListener('keydown', (e) => {
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
      if (app.dataset.state === 'idle' && document.activeElement !== $('#again')) {
        e.preventDefault(); keyHeld = true; Audio.unlock(); startScan(null);
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    if ((e.code === 'Space' || e.code === 'Enter') && keyHeld) { keyHeld = false; abortScan(); }
  });
  window.addEventListener('blur', () => { keyHeld = false; abortScan(); });

  // device tilt: she turns with the phone but her eyes stay on you
  let tiltAsked = false, base = null;
  function requestTilt() {
    if (tiltAsked) return;
    tiltAsked = true;
    try {
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') DeviceOrientationEvent.requestPermission().catch(() => {});
    } catch (e) { /* optional */ }
  }
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null || e.beta == null) return;
    if (!base) base = { g: e.gamma, b: e.beta };
    base.g += (e.gamma - base.g) * 0.01; // slowly re-centre to however the phone is held
    base.b += (e.beta - base.b) * 0.01;
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    Nova.setTilt(clamp((e.gamma - base.g) / 15), clamp((e.beta - base.b) / 15));
  });

  // iOS only lets audio/speech start from touchend/click (not touchstart), so unlock on every early gesture
  ['touchend', 'pointerup', 'click', 'keydown'].forEach((ev) => window.addEventListener(ev, () => Audio.unlock(), { capture: true, passive: true }));

  // START OVER (after the ending): forget everything, reload clean
  $('#restart').addEventListener('click', () => {
    progress.reset();
    const u = new URL(location.href);
    ['reset', 'p'].forEach((k) => u.searchParams.delete(k));
    location.replace(u.href);
  });

  $('#again').addEventListener('click', () => {
    Audio.unlock();
    goHome();
    beep(660, 0.06, 'square', 0.02);
  });

  // sound toggle
  const sndBtn = $('#snd');
  const paintSnd = () => { sndBtn.setAttribute('aria-pressed', String(!Audio.muted)); sndBtn.setAttribute('aria-label', Audio.muted ? 'Sound off' : 'Sound on'); };
  sndBtn.addEventListener('click', () => {
    Audio.unlock();
    Audio.setMuted(!Audio.muted);
    paintSnd();
    if (!Audio.muted) { markGreeted(); Audio.speak(APP_LINES(YEAR).at(-1)); } // 'Voice online.'
  });
  paintSnd();

  // install as an app (manifest + sw.js): Chrome/Android/desktop offer a prompt we hold back and ask for ourselves;
  // iPhone Safari has none, so the button shows how (Share → Add to Home Screen). Hidden once it runs installed.
  const installBtn = $('#install'), toast = $('#toast');
  let installEv = null, toastT = 0, menuHowTo = false;
  const onIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const paintInstall = () => { installBtn.hidden = installed() || !(installEv || onIOS || menuHowTo); };
  const say = (text, ms = 7000) => { toast.textContent = text; toast.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toast.hidden = true; }, ms); };
  function toggleHints() {
    const on = !hintsOn();
    try { localStorage.setItem(HINTS_KEY, on ? 'on' : 'off'); } catch (e) { /* this visit only */ }
    actor.prompt(on ? director.state.prompt : null); // off: take the on-screen prompt down at once
    buzz([20, 40, 20]); say(on ? 'HINTS ON' : 'HINTS OFF', 3000);
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; menuHowTo = false; paintInstall(); });
  window.addEventListener('appinstalled', () => { installEv = null; menuHowTo = false; paintInstall(); });
  installBtn.addEventListener('click', async () => {
    if (!installEv) { say(onIOS ? 'TAP SHARE, THEN “ADD TO HOME SCREEN”' : 'OPEN THE BROWSER MENU ⋮, THEN “INSTALL APP”'); return; }
    const ev = installEv; installEv = null; paintInstall(); // a prompt can be used once
    let outcome = 'dismissed';
    try { await ev.prompt(); outcome = (await ev.userChoice).outcome; } catch (e) { /* closed without choosing */ }
    if (outcome === 'accepted') say('INSTALLING… IT WILL SHOW IN YOUR APP LIST IN A MOMENT', 9000);
    else { menuHowTo = true; paintInstall(); say('NOT INSTALLED. YOU CAN ALSO OPEN THE BROWSER MENU ⋮ AND CHOOSE “INSTALL APP”'); }
  });
  paintInstall();
  // offline + installable: the service worker (not while testing, so test runs never see stale files)
  if ('serviceWorker' in navigator && !tracing) navigator.serviceWorker.register('sw.js').catch(() => {});


  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */
  // percent = 70 % model + 10 % line lists + 20 % starter clips, never going back; shown 0.4–25 s
  const BOOT_MIN_MS = 400, BOOT_MAX_MS = 25000, BOOT_FADE_MS = 600;
  function boot({ clips = true } = {}) {
    const el = $('#boot');
    if (!el) { booting = false; app.inert = false; app.classList.remove('booting'); return Promise.resolve(); }
    const num = el.querySelector('b'), bar = el.querySelector('.boot-bar');
    const shownAt = performance.now(), B = { shownAt, readyAt: 0, doneAt: 0, pct: 0 };
    if (tracing) window.__boot = B;
    let model = false, lists = false, clipPart = clips ? 0 : 1;
    Nova.whenLoaded.then(() => { model = true; }); // a failed model counts as done (NO SIGNAL)
    Audio.manifestReady.then(() => { lists = true; });
    if (clips) Audio.preload(STARTER(story, YEAR), (n, total) => { clipPart = n / total; }).then(() => { clipPart = 1; });
    return new Promise((resolve) => {
      const step = () => {
        const t = performance.now();
        const p = Math.round(100 * (0.7 * (model ? 1 : Math.min(1, Nova.loadProgress)) + 0.1 * (lists ? 1 : 0) + 0.2 * clipPart));
        B.pct = Math.max(B.pct, Math.min(100, p));
        num.textContent = B.pct; bar.style.setProperty('--p', B.pct + '%');
        const ready = model && lists && clipPart >= 1;
        if (ready && !B.readyAt) B.readyAt = t;
        if ((ready && t - shownAt >= BOOT_MIN_MS) || t - shownAt >= BOOT_MAX_MS) {
          B.doneAt = t;
          // the app is live as soon as the screen starts to fade (it no longer takes taps)
          el.classList.add('gone');
          booting = false; app.inert = false; app.classList.remove('booting');
          setTimeout(() => { el.style.display = 'none'; }, BOOT_FADE_MS);
          resolve();
        } else setTimeout(step, 50); // not rAF: it pauses in a background tab and the screen would never leave
      };
      step();
    });
  }
  buildPrint();
  setProgress(0);
  setScene('home');
  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame((t) => { last = t; frame(t); });

  // Debug helper: ?p=<id> jumps straight to a prediction (e.g. ?p=travel, ?p=golden)
  const q = params.get('p');
  // the app opens in the dreaming state
  // ESTABLISHING LINK until her model and the starter clips are in (a debug ?p= link waits for the model only),
  // then she is dreaming as it fades, and every other clip streams in story order
  boot({ clips: !q }).then(() => {
    if (!q) startDreaming(); // same frame as the screen starts to fade: the scanner is never seen on the way in
    Audio.prefetch(voiceOrder({ story, readouts: ALL.map(readout), year: YEAR }));
  });
  if (q) { const p = ALL.find((x) => x.id === q); if (p) { run++; showResult(p, run, analyze(), p.ending ? mind.skipped() : []); } }
