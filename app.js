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
  const ov = $('#ov');          // overlay canvas: particles, shockwave, flash (above the UI)
  const octx = ov.getContext('2d');
  let tranceOrigin = { x: 0, y: 0 };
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
      text: `A forgotten side project starts paying out. When the strange offer comes, say yes.`,
    },
    {
      id: 'love', title: 'HEART.EXE', sector: 'EMOTION', scene: 'heartbeat',
      accent: '#ff2b6a', accent2: '#ff2bd6',
      text: `Someone in your contacts runs a compatible protocol. Send the first ping.`,
    },
    {
      id: 'travel', title: 'OUTRUN PROTOCOL', sector: 'NAVIGATION', scene: 'synthwave',
      accent: '#ff6a3d', accent2: '#ff2bd6',
      text: `The trip you keep postponing finally compiles. Pack light, skip the map.`,
    },
    {
      id: 'career', title: 'SYSTEM UPGRADE', sector: 'CAREER', scene: 'wireframe',
      accent: '#00f0ff', accent2: '#7a5cff',
      text: `A hidden branch of your skill tree unlocks. It installs when you stop asking permission.`,
    },
    {
      id: 'health', title: 'BIO-SYNC', sector: 'BIOMETRICS', scene: 'helix',
      accent: '#39ff88', accent2: '#00f0ff',
      text: `Water, sleep, night walks under neon. By autumn: full system restore.`,
    },
    {
      id: 'knowledge', title: 'NEURAL ROUTING', sector: 'COGNITION', scene: 'circuits',
      accent: '#00ffd5', accent2: '#f9f002',
      text: `One new idea rewires everything. Follow the question that keeps you awake.`,
    },
    {
      id: 'luck', title: 'VOLTAGE OF FORTUNE', sector: 'PROBABILITY', scene: 'lightning',
      accent: '#b388ff', accent2: '#00f0ff',
      text: `Lightning strikes twice this year. Buy the ticket. Take the call.`,
    },
    {
      id: 'network', title: 'SIGNAL MESH', sector: 'SOCIAL', scene: 'network',
      accent: '#3a9bff', accent2: '#ff2bd6',
      text: `A stranger on a late train becomes an ally. Every node you light lights you back.`,
    },
    {
      id: 'change', title: 'HYPERJUMP', sector: 'TIMELINE', scene: 'warp',
      accent: '#ffffff', accent2: '#00f0ff',
      text: `A big change arrives fast. Don't brake — your next version is waiting.`,
    },
    {
      id: 'creativity', title: 'FREQUENCY SHIFT', sector: 'CREATION', scene: 'spectrum',
      accent: '#ff2bd6', accent2: '#00f0ff',
      text: `Something you make this year travels far. Release it unfinished.`,
    },
  ];

  // Rare golden prophecies (~1 in 20 readings)
  const LEGENDARY_CHANCE = 0.05;
  const LEGENDARY = [
    {
      id: 'golden', title: 'THE GOLDEN TIMELINE', sector: 'DESTINY', scene: 'legendary', legendary: true,
      accent: '#ffd700', accent2: '#ff9d00',
      text: `Every timeline converges on you. This is the year the oracle was waiting for.`,
    },
    {
      id: 'zeroday', title: 'ZERO-DAY BLESSING', sector: 'DESTINY', scene: 'legendary', legendary: true,
      accent: '#ffd700', accent2: '#ff9d00',
      text: `A rare exploit in fate opens just for you. Use it before the patch.`,
    },
    {
      id: 'overclock', title: 'OVERCLOCKED SOUL', sector: 'DESTINY', scene: 'legendary', legendary: true,
      accent: '#ffd700', accent2: '#ff9d00',
      text: `Your core runs above spec all year. Whatever you start finishes brilliant.`,
    },
  ];
  const ALL = PREDICTIONS.concat(LEGENDARY);

  // Prediction is derived from the reading's seed (touch data + time), never the same twice in a row.
  let lastId = '';
  function choose(seed, forceLegendary = false) {
    let pred;
    if (forceLegendary || (seed % 1000) / 1000 < LEGENDARY_CHANCE) {
      pred = LEGENDARY[(seed >>> 10) % LEGENDARY.length];
    } else {
      let i = (seed >>> 4) % PREDICTIONS.length;
      if (PREDICTIONS[i].id === lastId) i = (i + 1) % PREDICTIONS.length;
      pred = PREDICTIONS[i];
    }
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
        draw(dt, t) {
          if (t0 === null) t0 = t;
          const e = t - t0;
          fade(0.2);
          const k = Math.min(1, e / 2600), ease = k * k * (3 - 2 * k);
          const grow = Math.min(1, e / 1600);
          const cx = tranceOrigin.x + (W / 2 - tranceOrigin.x) * ease;
          const cy = tranceOrigin.y + (H * 0.4 - tranceOrigin.y) * ease;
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
  function drawOverlay(dt, t) {
    if (!fxList.length && !ovDirty) return; // nothing to draw: skip the full-screen clear
    octx.setTransform(DPR, 0, 0, DPR, 0, 0);
    octx.clearRect(0, 0, W, H);
    ovDirty = fxList.length > 0;
    fxList = fxList.filter((f) => {
      octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over'; octx.shadowBlur = 0;
      return f.step(dt, t) !== false;
    });
    octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over';
  }

  // fingerprint dissolves into particles that stream into the oracle's eye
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
      step(dt, t) {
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
    drawOverlay(dt, t);
    eyeLife(dt);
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
  /* Oracle eye                                                          */
  /* ------------------------------------------------------------------ */
  const oracle = $('.oracle');
  const iris = $('#iris');
  const pupil = $('.pupil');
  function setPupil(rx, ry) { pupil.setAttribute('rx', rx.toFixed(2)); pupil.setAttribute('ry', ry.toFixed(2)); }
  function eyeCenter() {
    const b = iris.ownerSVGElement.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }
  function lookAt(x, y) {
    const c = eyeCenter();
    const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy) || 1, m = Math.min(14, d / 20);
    iris.style.transform = `translate(${(dx / d) * m}px, ${(dy / d) * m * 0.6}px)`;
  }

  /* ------------------------------------------------------------------ */
  /* Eye life: natural blinking, and a "dreaming" attract mode when idle  */
  /* ------------------------------------------------------------------ */
  const IDLE_MS = (parseFloat(new URLSearchParams(location.search).get('idle')) || 5) * 1000; // back to dreaming after this long without any action
  const lidTop = $('#lidTop'), lidBot = $('#lidBot');
  const whisperEl = $('#whisper');
  const eye = { lx: 0, ly: 0, tx: 0, ty: 0, speed: 2, pup: 1, pupT: 1, close: 0, closeT: 0, blinkT: -1, nextBlink: 2500, mode: null, modeT: 0, dur: 0, sub: 0, idle: 0, nextWhisper: 2500, snapped: false };

  function setLids(c) { // 0 = open, 1 = shut; upper lid drops further than the lower one rises
    lidTop.setAttribute('height', (62 + 38 * c).toFixed(1));
    const y = 138 - 38 * c;
    lidBot.setAttribute('y', y.toFixed(1));
    lidBot.setAttribute('height', (200 - y).toFixed(1));
  }

  const WHISPERS = ['I SEE YOU', 'WHO IS NEXT…', 'YOUR FUTURE IS WAITING', 'COME CLOSER', `${YEAR} IS ALREADY WRITTEN`, 'THE TIMELINES ARE RESTLESS', 'I KNOW WHAT YOU WANT TO ASK', 'TOUCH THE GLASS'];
  let whisperTimer = 0;
  function whisper(text) {
    clearTimeout(whisperTimer);
    whisperEl.textContent = text;
    whisperEl.style.top = `${hint.offsetTop - 6}px`; // speaks where the wake hint sits (hint hides meanwhile)
    whisperEl.classList.add('show');
    app.classList.add('whispering');
    whisperTimer = setTimeout(() => { whisperEl.classList.remove('show'); app.classList.remove('whispering'); }, 2600);
  }

  // each behaviour steers look target (tx,ty in -1..1), pupil size and lid closure
  const BEHAVIOURS = {
    wander: { w: 3, dur: [3000, 6000], update(e, dt) {
      e.sub -= dt;
      if (e.sub <= 0) { e.sub = rand(350, 1200); e.tx = rand(-1, 1); e.ty = rand(-1, 1); e.pupT = rand(0.8, 1.4); }
      e.speed = 3; e.closeT = 0;
    } },
    track: { w: 2, dur: [3500, 5500], update(e) { // follows something invisible drifting past
      const a = e.modeT * 0.0016;
      e.tx = Math.sin(a * 1.3) * 0.95; e.ty = Math.sin(a * 2.1) * 0.6; e.speed = 1.4; e.pupT = 1.25; e.closeT = 0.1;
    } },
    roll: { w: 1, dur: [1600, 2400], update(e) {
      const a = e.modeT * 0.006;
      e.tx = Math.cos(a); e.ty = Math.sin(a); e.speed = 4; e.pupT = 1; e.closeT = 0;
    } },
    drowsy: { w: 1, dur: [4200, 5200], start(e) { e.snapped = false; }, update(e) {
      const k = e.modeT / e.dur;
      if (k < 0.72) { e.closeT = 0.88 * Math.min(1, k / 0.55); e.pupT = 0.65; e.ty = 0.45; e.tx *= 0.98; e.speed = 0.8; e.blinkT = -1; e.nextBlink = 3000; }
      else if (!e.snapped) {
        e.snapped = true;
        e.close = 0; e.closeT = 0; e.pup = 2.6; e.pupT = 1.8; e.tx = rand(-0.3, 0.3); e.ty = -0.2; e.speed = 10;
        oracle.classList.add('startled'); setTimeout(() => oracle.classList.remove('startled'), 500);
        glitchDom();
        whisper('WHO IS THERE?');
      }
    } },
    stare: { w: 1.5, dur: [2600, 3600], start() { whisper(Math.random() < 0.5 ? 'I SEE YOU' : 'COME CLOSER'); }, update(e) {
      e.tx = 0; e.ty = 0; e.speed = 3; e.closeT = 0; e.pupT = 1.7 + Math.sin(e.modeT * 0.004) * 0.9;
    } },
    suspicious: { w: 1.5, dur: [3000, 4200], update(e) {
      e.closeT = 0.55; e.pupT = 0.55; e.tx = Math.sin(e.modeT * 0.0013) * 0.95; e.ty = 0.05; e.speed = 1.2;
    } },
    twitch: { w: 0.7, dur: [500, 900], start() { glitchDom(); }, update(e, dt) {
      e.sub -= dt;
      if (e.sub <= 0) { e.sub = rand(50, 130); e.tx = rand(-1, 1); e.ty = rand(-1, 1); e.pupT = rand(0.5, 2.2); }
      e.speed = 12; e.closeT = 0;
    } },
  };
  const BEHAVIOUR_KEYS = Object.keys(BEHAVIOURS);
  function nextBehaviour() {
    const total = BEHAVIOUR_KEYS.reduce((a, k) => a + (k === eye.mode ? 0 : BEHAVIOURS[k].w), 0);
    let r = Math.random() * total, key = BEHAVIOUR_KEYS[0];
    for (const k of BEHAVIOUR_KEYS) { if (k === eye.mode) continue; r -= BEHAVIOURS[k].w; if (r <= 0) { key = k; break; } }
    const b = BEHAVIOURS[key];
    eye.mode = key; eye.modeT = 0; eye.sub = 0; eye.dur = rand(b.dur[0], b.dur[1]);
    if (b.start) b.start(eye);
  }

  function startDreaming() {
    const c = eyeCenter(), st = $('.stage').getBoundingClientRect();
    document.documentElement.style.setProperty('--dreamY', `${(st.top + st.height * 0.44 - c.y).toFixed(1)}px`);
    app.classList.add('dreaming');
    hint.textContent = 'SWIPE TO WAKE THE ORACLE';
    setStatus('DREAMING');
    if (scene && 'intensity' in scene) scene.intensity = 0.45;
    eye.nextWhisper = 3500;
    nextBehaviour();
  }

  function wake(x, y) {
    eye.idle = 0;
    if (!app.classList.contains('dreaming')) return;
    app.classList.remove('dreaming');
    clearTimeout(whisperTimer);
    whisperEl.classList.remove('show');
    app.classList.remove('whispering');
    hint.classList.remove('error');
    hint.textContent = 'PLACE YOUR FINGER ON THE SCANNER';
    setStatus('STANDBY');
    if (scene && 'intensity' in scene) scene.intensity = 1;
    // startle: lids snap open, pupil pinches then relaxes, looks at whoever touched
    eye.mode = null; eye.close = 0; eye.closeT = 0; eye.pup = 0.35; eye.pupT = 1;
    setLids(0);
    oracle.classList.add('startled');
    setTimeout(() => oracle.classList.remove('startled'), 500);
    if (x != null) lookAt(x, y);
  }

  function eyeLife(dt) {
    if (app.dataset.state !== 'idle') { eye.idle = 0; return; }
    const dreaming = app.classList.contains('dreaming');
    if (!dreaming) {
      eye.idle += dt;
      if (eye.idle > IDLE_MS) startDreaming();
    } else {
      eye.modeT += dt;
      if (!eye.mode || eye.modeT > eye.dur) nextBehaviour();
      BEHAVIOURS[eye.mode].update(eye, dt);
      eye.nextWhisper -= dt;
      if (eye.nextWhisper <= 0) { eye.nextWhisper = rand(6000, 10000); if (eye.mode !== 'drowsy') whisper(pick(WHISPERS)); }
      const k = 1 - Math.exp(-dt * eye.speed / 100);
      eye.lx += (eye.tx - eye.lx) * k; eye.ly += (eye.ty - eye.ly) * k;
      iris.style.transform = `translate(${(eye.lx * 16).toFixed(2)}px, ${(eye.ly * 9).toFixed(2)}px)`;
    }
    // pupil + lids ease towards their targets (also after waking)
    eye.pup += (eye.pupT - eye.pup) * (1 - Math.exp(-dt / 160));
    eye.close += ((dreaming ? eye.closeT : 0) - eye.close) * (1 - Math.exp(-dt / 220));
    setPupil(5 * eye.pup, 19 * Math.min(1.3, 0.8 + 0.2 * eye.pup));
    // natural blinks: ~200 ms, every 2.5–7 s (and the odd double blink)
    let blink = 0;
    if (eye.blinkT >= 0) {
      eye.blinkT += dt;
      blink = Math.sin(Math.PI * Math.min(1, eye.blinkT / 200));
      if (eye.blinkT >= 200) { eye.blinkT = -1; eye.nextBlink = Math.random() < 0.15 ? 180 : rand(2500, 7000); }
    } else {
      eye.nextBlink -= dt;
      if (eye.nextBlink <= 0) eye.blinkT = 0;
    }
    setLids(Math.max(eye.close, blink));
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
    const print = !touch ? 'GHOST TOUCH' : !hasSize ? 'MASKED PRINT' : mm(r.w) * mm(r.h) > 90 ? 'WIDE PRINT' : 'FINE PRINT';
    const seed = fnv(`${r.w.toFixed(2)}|${r.h.toFixed(2)}|${pAvg.toFixed(4)}|${r.tremor.toFixed(2)}|${hour}|${r.x0 | 0}|${r.y0 | 0}|${d.toDateString()}`);
    return {
      seed, phase, steady, print, pAvg, pReal, tremor: r.tremor,
      contact: hasSize ? `${mm(r.w).toFixed(1)}×${mm(r.h).toFixed(1)} MM` : null,
      touch, time: `${pad2(hour)}:${pad2(d.getMinutes())}`,
      tags: [print, steady, phase],
      prob: (86 + ((seed >>> 8) % 134) / 10).toFixed(1),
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
  const TRANCE_LINES = ['LOOK INTO THE LIGHT', 'LET YOUR TIMELINE UNFOLD', `THE ORACLE SEES ${YEAR}`];
  const LINE_MS = 1500, LINE_FADE_MS = 700, REVEAL_DELAY_MS = 2200;

  const root = document.documentElement.style;
  const screenResult = $('.screen-result');
  const card = $('.card');
  let holdStart = 0, holdRaf = 0, logIdx = 0, lastTick = 0, abortTimer = 0;
  let current = null;

  const setState = (s) => {
    app.dataset.state = s;
    document.body.classList.toggle('result', s === 'result' || s === 'trance');
  };
  const setStatus = (s) => { statusEl.textContent = s; };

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
    setLids(0);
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
    const p = Math.max(0, Math.min(1, (n - holdStart) / HOLD_MS));
    setProgress(p);
    setPupil(5 + p * 10, 19 + p * 5); // pupil dilates as it reads you
    hint.textContent = `SCANNING ${String(Math.floor(p * 100)).padStart(2, '0')}%  HOLD STILL`;
    if (scene && 'intensity' in scene) scene.intensity = 1 + p * 5;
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
    setStatus('SIGNAL LOST');
    hint.classList.add('error');
    hint.textContent = 'SIGNAL LOST — HOLD LONGER';
    pushLog('> ERR: CONTACT INTERRUPTED');
    Audio.fail();
    buzz([40, 40, 40]);
    if (scene && 'intensity' in scene) scene.intensity = 1;
    const from = parseFloat(scanRect.getAttribute('height')) / 120;
    const t0 = performance.now();
    (function back(n) {
      const q = Math.min(1, (n - t0) / 400);
      if (app.dataset.state === 'idle') { setProgress(from * (1 - q)); setPupil(5 + from * (1 - q) * 10, 19 + from * (1 - q) * 5); }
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
    const a = analyze();
    const forced = params.get('legendary') === '1';
    current = { pred: choose(a.seed, forced), reading: a };
    if (scene && 'intensity' in scene) scene.intensity = 8;
    // the eye locks on (slit pupil), the print streams into it
    oracle.classList.add('locked');
    setPupil(3, 23);
    const eye = eyeCenter();
    printEl.classList.add('dissolved');
    const color = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#00f0ff';
    const dur = printParticles(eye, color);
    scramble(hint, 'DECRYPTING YOUR TIMELINE', 900);
    await wait(dur);
    if (my !== run) return;
    oracle.classList.add('charged');
    setPupil(16, 26);
    beep(1760, 0.3, 'triangle', 0.05);
    await wait(550);
    if (my !== run) return;
    await trance(my, eye);
    if (my !== run) return;
    reveal(current.pred, my);
  }

  async function trance(my, origin) {
    const el = $('#tranceText');
    el.classList.add('out');
    tranceOrigin = origin;
    setScene('trance');
    setState('trance');
    setStatus('TRANCE');
    Audio.music.start('trance');
    await wait(700);
    for (const line of TRANCE_LINES) {
      if (my !== run) return;
      el.textContent = line;
      el.classList.remove('out');
      await wait(LINE_MS);
      el.classList.add('out');
      await wait(LINE_FADE_MS);
    }
  }

  function reveal(pred, my) {
    Audio.boom();
    if (pred.legendary) setTimeout(() => Audio.fanfare(), 250);
    Audio.music.setMode('result');
    glitchDom();
    buzz(pred.legendary ? [80, 40, 80, 40, 300] : [80, 40, 200]);
    showResult(pred, my);
    shockwave(W / 2, FY(), pred.accent);
  }

  function showResult(pred, my = run) {
    const a = current && current.pred === pred ? current.reading : analyze();
    current = { pred, reading: a };
    root.setProperty('--accent', pred.accent);
    root.setProperty('--accent2', pred.accent2);
    setScene(pred.scene);
    setState('result');
    setStatus(`SECTOR ${pred.sector}`);
    const idx = ALL.indexOf(pred) + 1;
    current.code = `PRX-${String(idx).padStart(3, '0')}-${(a.seed >>> 12).toString(36).toUpperCase().slice(-4).padStart(4, '0')}`;
    $('#pCode').textContent = current.code;
    $('#pYear').textContent = `FORECAST // ${YEAR}`;
    card.classList.remove('done');
    card.classList.toggle('legendary', !!pred.legendary);
    screenResult.classList.remove('reveal', 'done');
    $('#pTags').textContent = '';
    $('#pStat').textContent = '';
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
        Audio.speak(`${pred.title}. ${pred.text}`);
        typewrite(pred.text, () => {
          card.classList.add('done');
          screenResult.classList.add('done');
          $('#pTags').textContent = a.tags.join(' · ');
          $('#pStat').textContent = `PROBABILITY ${a.prob}%  //  SECTOR ${pred.sector}`;
        });
      });
    }, REVEAL_DELAY_MS);
  }

  function goHome(message) {
    run++;
    clearInterval(typeTimer);
    Audio.stopVoice();
    Audio.music.stop();
    screenResult.classList.remove('reveal', 'done');
    card.classList.remove('legendary', 'done');
    oracle.classList.remove('locked', 'charged');
    printEl.classList.remove('dissolved');
    root.removeProperty('--accent');
    root.removeProperty('--accent2');
    setScene('home');
    setState('idle');
    setProgress(0);
    setPupil(5, 19);
    eye.pup = 1; eye.pupT = 1; eye.idle = 0;
    log.textContent = '';
    if (message) {
      setStatus('CONNECTION LOST');
      hint.classList.add('error');
      hint.textContent = message;
      clearTimeout(abortTimer);
      abortTimer = setTimeout(() => {
        if (app.dataset.state !== 'idle') return;
        hint.classList.remove('error');
        hint.textContent = 'PLACE YOUR FINGER ON THE SCANNER';
        setStatus('STANDBY');
      }, 2800);
    } else {
      setStatus('STANDBY');
      hint.classList.remove('error');
      hint.textContent = 'PLACE YOUR FINGER ON THE SCANNER';
    }
  }

  /* ------------------------------------------------------------------ */
  /* Input                                                               */
  /* ------------------------------------------------------------------ */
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

  // Dreaming: a swipe (or a tap) wakes the oracle. Sound can only be unlocked when the finger
  // lifts, so the greeting is spoken at the end of the waking gesture.
  let lastMove = null, swipe = null, greeted = false;
  window.addEventListener('pointerdown', (e) => {
    eye.idle = 0;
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
  window.addEventListener('keydown', () => { if (app.classList.contains('dreaming')) { wake(); greet(); } else eye.idle = 0; }, { capture: true });
  function greet() {
    Audio.unlock();
    if (greeted) return;
    greeted = true;
    Audio.powerUp();
    Audio.speak('Welcome, seeker. Place your finger on the glass.');
  }
  window.addEventListener('pointermove', (e) => {
    if (swipe && e.pointerId === swipe.id) {
      swipe.trail.push({ x: e.clientX, y: e.clientY, t: performance.now() });
      if (!swipe.woke && Math.hypot(e.clientX - swipe.x0, e.clientY - swipe.y0) > 45) { swipe.woke = true; wake(e.clientX, e.clientY); buzz(15); }
    }
    if (e.pointerType !== 'mouse' || e.buttons) eye.idle = 0;
    // mouse: a real nudge wakes it / keeps it awake
    if (e.pointerType === 'mouse') {
      if (lastMove && Math.hypot(e.clientX - lastMove.x, e.clientY - lastMove.y) > 6) { eye.idle = 0; wake(e.clientX, e.clientY); }
      lastMove = { x: e.clientX, y: e.clientY };
    }
    // tremor + pressure while scanning
    if (reading && app.dataset.state === 'scanning' && e.pointerId === reading.id) {
      reading.tremor = Math.max(reading.tremor, Math.hypot(e.clientX - reading.x0, e.clientY - reading.y0));
      if (e.pressure) reading.pressures.push(e.pressure);
      if (e.width > reading.w) reading.w = e.width;
      if (e.height > reading.h) reading.h = e.height;
    }
    if ((app.dataset.state === 'idle' && !app.classList.contains('dreaming')) || app.dataset.state === 'scanning') lookAt(e.clientX, e.clientY);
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

  // iOS only lets audio/speech start from touchend/click (not touchstart), so unlock on every early gesture
  ['touchend', 'pointerup', 'click', 'keydown'].forEach((ev) => window.addEventListener(ev, () => Audio.unlock(), { capture: true, passive: true }));

  $('#again').addEventListener('click', () => {
    Audio.unlock();
    goHome();
    beep(660, 0.06, 'square', 0.02);
  });

  // sound toggle
  const sndBtn = $('#snd');
  const paintSnd = () => { sndBtn.textContent = Audio.muted ? 'SOUND OFF' : 'SOUND ON'; sndBtn.setAttribute('aria-pressed', String(!Audio.muted)); };
  sndBtn.addEventListener('click', () => {
    Audio.unlock();
    Audio.setMuted(!Audio.muted);
    paintSnd();
    if (!Audio.muted) { greeted = true; Audio.speak('Voice online.', null, { rate: 0.95 }); }
  });
  paintSnd();

  // HUD clock
  const clock = $('#clock');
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

  // Debug helper: ?p=<id> jumps straight to a prediction (e.g. ?p=travel, ?p=golden)
  const q = params.get('p');
  // the app opens in the dreaming state
  if (!q) requestAnimationFrame(() => requestAnimationFrame(startDreaming));
  if (q) { const p = ALL.find((x) => x.id === q); if (p) { run++; showResult(p, run); } }
})();
