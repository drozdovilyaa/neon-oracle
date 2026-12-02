/* NEON ORACLE — demo prototype
 * Flow: idle (home) -> scanning (hold finger) -> decrypting -> result (prediction + unique animation)
 */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  const app = $('#app');
  const cv = $('#fx');
  const ctx = cv.getContext('2d');
  const pad = $('#pad');
  const hint = $('#hint');
  const log = $('#log');
  const statusEl = $('#status');
  const ringFg = $('#ringFg');

  const now = new Date();
  // Late in the year, the "upcoming year" is next year.
  const YEAR = now.getFullYear() + (now.getMonth() >= 8 ? 1 : 0);
  $('#yearA').textContent = YEAR;

  /* ------------------------------------------------------------------ */
  /* Predictions                                                         */
  /* ------------------------------------------------------------------ */
  const PREDICTIONS = [
    {
      id: 'wealth', title: 'CREDIT SURGE', sector: 'FINANCE', scene: 'credits',
      accent: '#f9f002', accent2: '#ff9d00',
      text: `In ${YEAR} a dormant account wakes up. Money finds a backdoor into your life through a side project you almost deleted. When the strange offer arrives in spring, say yes.`,
    },
    {
      id: 'love', title: 'HEART.EXE', sector: 'EMOTION', scene: 'heartbeat',
      accent: '#ff2b6a', accent2: '#ff2bd6',
      text: `Your heart firmware receives an unscheduled update. Someone already in your contacts is running a compatible protocol. Stop waiting for their ping — send yours first.`,
    },
    {
      id: 'travel', title: 'OUTRUN PROTOCOL', sector: 'NAVIGATION', scene: 'synthwave',
      accent: '#ff6a3d', accent2: '#ff2bd6',
      text: `The horizon has your coordinates. The trip you keep postponing finally compiles in ${YEAR}. Pack light: the best route is not on any map.`,
    },
    {
      id: 'career', title: 'SYSTEM UPGRADE', sector: 'CAREER', scene: 'wireframe',
      accent: '#00f0ff', accent2: '#7a5cff',
      text: `Your skill tree unlocks a hidden branch. Expect an upgrade of title, status or courage. It installs the moment you stop asking for permission.`,
    },
    {
      id: 'health', title: 'BIO-SYNC', sector: 'BIOMETRICS', scene: 'helix',
      accent: '#39ff88', accent2: '#00f0ff',
      text: `Your body is broadcasting a clean signal. Small rituals — water, sleep, long walks under neon — compound into a full system restore by autumn.`,
    },
    {
      id: 'knowledge', title: 'NEURAL ROUTING', sector: 'COGNITION', scene: 'circuits',
      accent: '#00ffd5', accent2: '#f9f002',
      text: `New pathways are being etched. This year you learn one thing that rewires how you see everything else. Follow the question that won't let you sleep.`,
    },
    {
      id: 'luck', title: 'VOLTAGE OF FORTUNE', sector: 'PROBABILITY', scene: 'lightning',
      accent: '#b388ff', accent2: '#00f0ff',
      text: `Probability glitches in your favour. Lightning strikes twice in ${YEAR} — be standing outside when it does. Buy the ticket. Send the message. Take the call.`,
    },
    {
      id: 'network', title: 'SIGNAL MESH', sector: 'SOCIAL', scene: 'network',
      accent: '#3a9bff', accent2: '#ff2bd6',
      text: `Your network becomes your net worth. A stranger from a queue, a chat or a late-night train becomes an ally. Every node you light up lights you back.`,
    },
    {
      id: 'change', title: 'HYPERJUMP', sector: 'TIMELINE', scene: 'warp',
      accent: '#ffffff', accent2: '#00f0ff',
      text: `Old timelines collapse, new ones open. A big change arrives faster than expected — don't hit the brakes. On the other side is the version of you you've been simulating.`,
    },
    {
      id: 'creativity', title: 'FREQUENCY SHIFT', sector: 'CREATION', scene: 'spectrum',
      accent: '#ff2bd6', accent2: '#00f0ff',
      text: `You're transmitting on a new frequency. Something you make in ${YEAR} travels further than you planned. Release it unfinished — the world will tune in.`,
    },
  ];

  // Shuffled deck so repeated scans don't repeat until all are seen.
  let deck = [];
  function nextPrediction() {
    if (!deck.length) {
      deck = PREDICTIONS.slice().sort(() => Math.random() - 0.5);
    }
    return deck.pop();
  }

  /* ------------------------------------------------------------------ */
  /* Canvas + scenes                                                     */
  /* ------------------------------------------------------------------ */
  let W = 0, H = 0, DPR = 1;
  const FY = () => H * 0.3; // focal Y for result scenes (card sits lower)

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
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
    /* hypnotic spiral shown between the scan and the prediction */
    trance: () => {
      let t0 = null;
      return {
        init() { clear(); t0 = null; },
        draw(dt, t) {
          if (t0 === null) t0 = t;
          const e = t - t0;
          fade(0.2);
          const cx = W / 2, cy = H * 0.4, maxR = Math.hypot(W, H) * 0.6;
          const spin = e * 0.0009 + e * e * 0.00000005; // slowly accelerating
          // rings sinking towards the centre
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 14; i++) {
            const r = maxR * (1 - ((i / 14 + e * 0.00018) % 1));
            const a = Math.min(1, r / maxR) * 0.6;
            ctx.strokeStyle = i % 2 ? `rgba(255,43,214,${a})` : `rgba(0,240,255,${a})`;
            ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
          }
          // logarithmic spiral arms
          const arms = 6;
          ctx.lineWidth = 3;
          for (let k = 0; k < arms; k++) {
            const col = k % 2 ? '#ff2bd6' : '#00f0ff';
            ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 12;
            ctx.beginPath();
            let first = true;
            for (let r = 3; r < maxR; r *= 1.05) {
              const a = (k * TAU) / arms + Math.log(r) * 1.7 - spin;
              const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
              if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
          ctx.shadowBlur = 0;
          // breathing core
          const pulse = 0.5 + 0.5 * Math.sin(e * 0.0035);
          const R = 26 + pulse * 26;
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.2);
          g.addColorStop(0, 'rgba(255,255,255,1)');
          g.addColorStop(0.3, 'rgba(0,240,255,.8)');
          g.addColorStop(1, 'rgba(255,43,214,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 2.2, 0, TAU); ctx.fill();
        },
      };
    },

    home: () => rainScene({
      chars: '01ABCDEF<>/\\=+*#░▒アイウエオカキクケコ'.split(''),
      colors: ['#00f0ff', '#ff2bd6', '#3a7bff', '#00f0ff'],
      alpha: 0.4, fadeA: 0.1,
    }),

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
        draw(dt, t) {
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
      draw(dt, t) {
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

  let scene = null;
  function setScene(key) {
    reset();
    scene = SCENES[key]();
    scene.init();
  }

  let last = performance.now();
  function frame(t) {
    const dt = Math.min(50, t - last);
    last = t;
    reset();
    scene.draw(dt, t);
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------ */
  /* Fingerprint                                                         */
  /* ------------------------------------------------------------------ */
  const NS = 'http://www.w3.org/2000/svg';
  let scanRect;
  function buildPrint() {
    const svg = $('#print');
    const ridges = [];
    // whorl-like concentric arcs with random breaks
    for (let k = 0; k < 12; k++) {
      const rx = 3 + k * 3.8, ry = 4 + k * 4.6;
      const cx = 50, cy = 58 + k * 0.6;
      const circ = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
      const dashes = [];
      let total = 0;
      while (total < circ) { const a = rand(8, 40), b = rand(2, 6); dashes.push(a.toFixed(1), b.toFixed(1)); total += a + b; }
      ridges.push(`<ellipse class="ridge" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" stroke-dasharray="${dashes.join(' ')}" stroke-dashoffset="${rand(0, circ).toFixed(1)}"/>`);
    }
    svg.innerHTML = `
      <defs>
        <clipPath id="fingerClip"><ellipse cx="50" cy="60" rx="42" ry="56"/></clipPath>
        <clipPath id="scanClip"><rect id="scanRect" x="0" y="120" width="100" height="0"/></clipPath>
      </defs>
      <g clip-path="url(#fingerClip)">
        <g class="base">${ridges.join('')}</g>
        <g class="lit" clip-path="url(#scanClip)">${ridges.join('')}</g>
      </g>`;
    scanRect = svg.querySelector('#scanRect');
  }

  /* ------------------------------------------------------------------ */
  /* Audio (tiny synth blips)                                            */
  /* ------------------------------------------------------------------ */
  let actx = null;
  function beep(freq = 880, dur = 0.06, type = 'square', vol = 0.03) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
      o.connect(g).connect(actx.destination);
      o.start(); o.stop(actx.currentTime + dur);
    } catch (e) { /* audio is optional */ }
  }
  function drone(sec) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime, g = actx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045, t + 1.5);
      g.gain.setValueAtTime(0.045, t + sec - 1.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
      g.connect(actx.destination);
      [110, 110.7, 165, 220.4].forEach((f) => {
        const o = actx.createOscillator();
        o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + sec);
      });
    } catch (e) { /* audio is optional */ }
  }
  const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* optional */ } };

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
      if (i % 3 === 0) beep(1400 + Math.random() * 400, 0.015, 'square', 0.008);
      if (i >= text.length) { clearInterval(typeTimer); onDone && onDone(); }
    }, 34);
  }

  /* ------------------------------------------------------------------ */
  /* Flow                                                                */
  /* ------------------------------------------------------------------ */
  const HOLD_MS = 3000;
  const RING_LEN = 2 * Math.PI * 74;
  ringFg.style.setProperty('--ring-len', RING_LEN.toFixed(1));
  document.documentElement.style.setProperty('--ring-len', RING_LEN.toFixed(1));

  const LOG_LINES = [
    '> HANDSHAKE ........ OK',
    '> SAMPLING DERMAL RIDGES',
    '> MINUTIAE: 47 POINTS',
    () => `> HASH 0x${Math.random().toString(16).slice(2, 10).toUpperCase()}`,
    '> SYNCING TIMELINE SHARDS',
    () => `> LOCKING ${YEAR} PROBABILITY FIELD`,
    '> QUERYING THE ORACLE CORE',
    '> ENTROPY STABLE',
  ];

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let run = 0; // bumps on every new reading / reset, cancels stale timers
  const TRANCE_LINES = ['LOOK INTO THE LIGHT', 'LET YOUR TIMELINE UNFOLD', `THE ORACLE SEES ${YEAR}`];
  const LINE_MS = 1500, LINE_FADE_MS = 700, REVEAL_DELAY_MS = 2200;

  let holdStart = 0, holdRaf = 0, logIdx = 0, lastTick = 0, abortTimer = 0;
  const setState = (s) => { app.dataset.state = s; document.body.classList.toggle('result', s === 'result' || s === 'trance'); };
  const setStatus = (s) => { statusEl.textContent = s; };

  function setProgress(p) {
    ringFg.style.strokeDashoffset = (RING_LEN * (1 - p)).toFixed(1);
    const h = 120 * p;
    scanRect.setAttribute('y', (120 - h).toFixed(1));
    scanRect.setAttribute('height', h.toFixed(1));
  }

  function pushLog(line) {
    const lines = log.textContent ? log.textContent.split('\n') : [];
    lines.push(typeof line === 'function' ? line() : line);
    log.textContent = lines.slice(-5).join('\n');
  }

  function startScan() {
    if (app.dataset.state !== 'idle') return;
    clearTimeout(abortTimer);
    hint.classList.remove('error');
    setState('scanning');
    setStatus('SCANNING');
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
    const p = Math.min(1, (n - holdStart) / HOLD_MS);
    setProgress(p);
    hint.textContent = `SCANNING ${String(Math.floor(p * 100)).padStart(2, '0')}%  HOLD STILL`;
    if (scene && 'intensity' in scene) scene.intensity = 1 + p * 5;
    const want = Math.floor(p * LOG_LINES.length);
    while (logIdx < want) pushLog(LOG_LINES[logIdx++]);
    const tick = Math.floor(p * 12);
    if (tick > lastTick) { lastTick = tick; beep(500 + tick * 60, 0.04, 'square', 0.02); }
    if (p >= 1) { completeScan(); return; }
    holdRaf = requestAnimationFrame(tickScan);
  }

  function abortScan() {
    if (app.dataset.state !== 'scanning') return;
    cancelAnimationFrame(holdRaf);
    setState('idle');
    setStatus('SIGNAL LOST');
    hint.classList.add('error');
    hint.textContent = 'SIGNAL LOST — HOLD LONGER';
    pushLog('> ERR: CONTACT INTERRUPTED');
    beep(160, 0.25, 'sawtooth', 0.04);
    buzz([40, 40, 40]);
    if (scene && 'intensity' in scene) scene.intensity = 1;
    // animate progress back down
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
      hint.textContent = 'PLACE YOUR FINGER ON THE SCANNER';
      setStatus('STANDBY');
      log.textContent = '';
    }, 1800);
  }

  async function completeScan() {
    const my = ++run;
    setState('decrypting');
    setStatus('DECRYPTING');
    buzz([30, 60, 120]);
    beep(880, 0.12, 'triangle', 0.05);
    setTimeout(() => beep(1320, 0.18, 'triangle', 0.05), 120);
    pushLog('> IDENTITY CONFIRMED');
    if (scene && 'intensity' in scene) scene.intensity = 8;
    const pred = nextPrediction();
    await scramble(hint, 'DECRYPTING YOUR TIMELINE', 900);
    pushLog(`> SECTOR: ${pred.sector}`);
    await wait(500);
    if (my !== run) return;
    await trance(my);
    if (my !== run) return;
    showResult(pred, my);
  }

  async function trance(my) {
    const el = $('#tranceText');
    el.classList.add('out');
    setScene('trance');
    setState('trance');
    setStatus('TRANCE');
    drone((TRANCE_LINES.length * (LINE_MS + LINE_FADE_MS) + 800) / 1000);
    await wait(600);
    for (const line of TRANCE_LINES) {
      if (my !== run) return;
      el.textContent = line;
      el.classList.remove('out');
      await wait(LINE_MS);
      el.classList.add('out');
      await wait(LINE_FADE_MS);
    }
  }

  function showResult(pred, my = run) {
    const root = document.documentElement.style;
    root.setProperty('--accent', pred.accent);
    root.setProperty('--accent2', pred.accent2);
    setScene(pred.scene);
    setState('result');
    setStatus(`SECTOR ${pred.sector}`);
    $('#pCode').textContent = `PRX-${String(PREDICTIONS.indexOf(pred) + 1).padStart(3, '0')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    $('#pYear').textContent = `FORECAST // ${YEAR}`;
    const card = document.querySelector('.card');
    const screen = document.querySelector('.screen-result');
    card.classList.remove('done');
    screen.classList.remove('reveal', 'done');
    $('#pStat').textContent = '';
    $('#pTyped').textContent = '';
    $('#pRest').textContent = pred.text;
    const title = $('#pTitle');
    title.textContent = ''; title.dataset.text = '';
    beep(220, 0.6, 'sine', 0.05);
    // let the prediction's own animation play alone for a moment first
    setTimeout(() => {
      if (my !== run) return;
      screen.classList.add('reveal');
      beep(330, 0.3, 'sine', 0.04);
      scramble(title, pred.title, 1100).then(() => {
        if (my !== run) return;
        typewrite(pred.text, () => {
          card.classList.add('done');
          screen.classList.add('done');
          $('#pStat').textContent = `PROBABILITY ${(rand(86, 99.4)).toFixed(1)}%  //  SECTOR ${pred.sector}`;
        });
      });
    }, REVEAL_DELAY_MS);
  }

  function goHome() {
    run++;
    clearInterval(typeTimer);
    document.querySelector('.screen-result').classList.remove('reveal', 'done');
    const root = document.documentElement.style;
    root.removeProperty('--accent');
    root.removeProperty('--accent2');
    setScene('home');
    setState('idle');
    setStatus('STANDBY');
    setProgress(0);
    hint.classList.remove('error');
    hint.textContent = 'PLACE YOUR FINGER ON THE SCANNER';
    log.textContent = '';
    beep(660, 0.06, 'square', 0.02);
  }

  /* ------------------------------------------------------------------ */
  /* Input                                                               */
  /* ------------------------------------------------------------------ */
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { pad.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    startScan();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => pad.addEventListener(ev, abortScan));
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  // keyboard: hold Space / Enter on the scanner
  let keyHeld = false;
  window.addEventListener('keydown', (e) => {
    if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && app.dataset.state === 'idle') {
      e.preventDefault(); keyHeld = true; startScan();
    }
  });
  window.addEventListener('keyup', (e) => {
    if ((e.code === 'Space' || e.code === 'Enter') && keyHeld) { keyHeld = false; abortScan(); }
  });
  window.addEventListener('blur', abortScan);

  $('#again').addEventListener('click', goHome);

  // oracle eye follows the pointer
  const iris = $('#iris');
  window.addEventListener('pointermove', (e) => {
    const box = iris.ownerSVGElement.getBoundingClientRect();
    const dx = e.clientX - (box.left + box.width / 2), dy = e.clientY - (box.top + box.height / 2);
    const d = Math.hypot(dx, dy) || 1, m = Math.min(14, d / 20);
    iris.style.transform = `translate(${(dx / d) * m}px, ${(dy / d) * m * 0.6}px)`;
  });

  // HUD clock
  const clock = $('#clock');
  const pad2 = (n) => String(n).padStart(2, '0');
  setInterval(() => {
    const d = new Date();
    const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    clock.textContent = window.innerWidth < 420 ? time : `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} ${time}`;
  }, 1000);

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */
  buildPrint();
  setProgress(0);
  setScene('home');
  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame((t) => { last = t; frame(t); });

  // Debug helper: ?p=<id> jumps straight to a prediction (handy for demos/screenshots)
  const q = new URLSearchParams(location.search).get('p');
  if (q) { const p = PREDICTIONS.find((x) => x.id === q); if (p) showResult(p); }
})();
