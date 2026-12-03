// Stage 3 scenes: ten new futures, SIGNAL BLEED, the ending (dawnfall) and the dawn home after it.
// Each scene is { init(), draw(dt, t) } like app.js's SCENES; app.js passes its canvas environment:
// { ctx, W(), H(), FY(), TAU, rand, clear, fade, layers(), found() }.

const MONO = '"Share Tech Mono", monospace';

export function makeScenes(env) {
  const { ctx, TAU, rand, clear, fade } = env;
  const W = () => env.W(), H = () => env.H(), FY = () => env.FY();
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const glow = (c, b) => { ctx.shadowColor = c; ctx.shadowBlur = b; };
  const since = () => { let t0 = null; return (t) => { if (t0 === null) t0 = t; return t - t0; }; };

  // glyph rain used by bleed and dawn
  function rain({ colors, fadeA, rgb, alpha = 0.5, size = 16 }) {
    let cols = 0, drops = [], rates = [];
    const chars = '01ABCDEF<>/\\=+*#░▒アイウエオカキクケコ'.split('');
    return {
      init() {
        cols = Math.ceil(W() / size);
        drops = Array.from({ length: cols }, () => rand(-H() / size, (H() / size) * 0.6));
        rates = Array.from({ length: cols }, () => rand(0.55, 1.25));
      },
      draw(dt, intensity = 1) {
        fade(fadeA, rgb);
        ctx.font = `${size}px ${MONO}`; ctx.globalAlpha = alpha;
        for (let i = 0; i < cols; i++) {
          const y = drops[i] * size;
          ctx.fillStyle = Math.random() < 0.06 ? '#ffffff' : colors[i % colors.length];
          ctx.fillText(pick(chars), i * size, y);
          drops[i] += intensity * rates[i] * dt * 0.02;
          if (y > H() && Math.random() > 0.97) drops[i] = rand(-8, 0);
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  return {
    /* CHROME BLOOM: neon flowers on circuit-trace stems */
    garden: () => {
      let stems, motes; const age = since();
      return {
        init() {
          clear('#05010d');
          stems = Array.from({ length: 9 }, (_, i) => {
            const x0 = W() * (0.08 + i * 0.105), top = FY() + rand(-60, 140), pts = [[x0, H()]];
            let x = x0, y = H();
            while (y > top) { y = Math.max(top, y - rand(30, 70)); pts.push([x, y]); x += rand(-26, 26); pts.push([x, y]); }
            return { pts, hue: pick([300, 320, 150, 185]), r: rand(10, 18), spin: rand(-1, 1) };
          });
          motes = [];
        },
        draw(dt, t) {
          fade(0.25, '5,1,13');
          const g = Math.min(1, age(t) / 3500);
          ctx.lineWidth = 2;
          for (const s of stems) {
            const n = Math.max(2, Math.ceil(s.pts.length * g));
            ctx.strokeStyle = '#2bffb0'; glow('#2bffb0', 6);
            ctx.beginPath(); ctx.moveTo(...s.pts[0]);
            for (let i = 1; i < n; i++) ctx.lineTo(...s.pts[i]);
            ctx.stroke();
            if (g < 1) continue;
            const [fx, fy] = s.pts[s.pts.length - 1], col = `hsl(${s.hue} 100% 65%)`;
            ctx.fillStyle = col; glow(col, 14);
            for (let k = 0; k < 6; k++) {
              const a = k * TAU / 6 + t * 0.0004 * s.spin;
              ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * s.r, fy + Math.sin(a) * s.r, s.r * 0.9, s.r * 0.4, a, 0, TAU); ctx.fill();
            }
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(fx, fy, 3, 0, TAU); ctx.fill();
            if (Math.random() < 0.05) motes.push({ x: fx, y: fy, vy: rand(0.02, 0.06), life: 1 });
          }
          ctx.shadowBlur = 0; ctx.fillStyle = '#ffd6f5';
          motes = motes.filter((m) => (m.life -= dt / 3000) > 0);
          for (const m of motes) { m.y -= m.vy * dt; ctx.globalAlpha = m.life; ctx.fillRect(m.x + Math.sin(m.y * 0.05) * 6, m.y, 2, 2); }
          ctx.globalAlpha = 1;
        },
      };
    },

    /* NIGHT MARKET: lanterns, stalls and drifting prices */
    market: () => {
      let prices;
      const tags = ['¥88', '₿.03', '$12', '¤7', '€4.20', '¥1K', '$0.99', '◈3'];
      return {
        init() { clear('#0a0410'); prices = []; },
        draw(dt, t) {
          fade(0.3, '10,4,16');
          const w = W(), y0 = FY() - 150;
          for (let row = 0; row < 2; row++) {
            const yy = y0 + row * 70;
            ctx.strokeStyle = 'rgba(255,180,120,.35)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(0, yy); ctx.quadraticCurveTo(w / 2, yy + 40, w, yy); ctx.stroke();
            for (let i = 0; i < 7; i++) {
              const u = (i + 0.5 + row * 0.5) / 7.5, x = u * w, sag = 4 * 40 * u * (1 - u) / 2;
              const sway = Math.sin(t * 0.0015 + i + row) * 4, ly = yy + sag + 18;
              const col = i % 2 ? '#ff4f6a' : '#ffb347';
              ctx.fillStyle = col; glow(col, 18);
              ctx.beginPath(); ctx.ellipse(x + sway, ly, 9, 12, 0, 0, TAU); ctx.fill();
            }
          }
          ctx.shadowBlur = 0;
          // stalls: striped awnings along the bottom
          const n = 4, sw = w / n, ay = H() - 150;
          for (let i = 0; i < n; i++) {
            for (let k = 0; k < 6; k++) {
              ctx.fillStyle = k % 2 ? '#ff2b6a' : '#2b0a1e';
              ctx.fillRect(i * sw + 6 + k * (sw - 12) / 6, ay, (sw - 12) / 6, 22);
            }
            ctx.fillStyle = 'rgba(255,179,71,.12)'; ctx.fillRect(i * sw + 10, ay + 22, sw - 20, 120);
          }
          if (Math.random() < 0.06) prices.push({ x: rand(20, w - 40), y: ay, s: pick(tags), life: 1 });
          ctx.font = `14px ${MONO}`;
          prices = prices.filter((p) => (p.life -= dt / 4000) > 0);
          for (const p of prices) { p.y -= dt * 0.04; ctx.globalAlpha = p.life; ctx.fillStyle = '#ffe9a0'; ctx.fillText(p.s, p.x, p.y); }
          ctx.globalAlpha = 1;
        },
      };
    },

    /* DATA TIDE: waves of bits under a moon */
    tide: () => ({
      init() { clear('#020614'); },
      draw(dt, t) {
        clear('#020614');
        const w = W(), mx = w * 0.72, my = FY() - 170;
        const g = ctx.createRadialGradient(mx, my, 10, mx, my, 120);
        g.addColorStop(0, 'rgba(200,240,255,.5)'); g.addColorStop(1, 'rgba(200,240,255,0)');
        ctx.fillStyle = g; ctx.fillRect(mx - 120, my - 120, 240, 240);
        ctx.fillStyle = '#e8f8ff'; glow('#bff', 20); ctx.beginPath(); ctx.arc(mx, my, 34, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
        ctx.font = `13px ${MONO}`;
        for (let row = 0; row < 9; row++) {
          const base = FY() + 20 + row * 34, amp = 10 + row * 3, sp = 0.001 + row * 0.0002;
          ctx.fillStyle = `hsl(${195 + row * 4} 100% ${70 - row * 4}%)`;
          for (let x = (row * 7) % 14; x < w; x += 14) {
            const y = base + Math.sin(x * 0.02 + t * sp * 2) * amp + Math.sin(x * 0.007 - t * sp) * amp * 0.6;
            ctx.fillText((x * 7 + row + Math.floor(t / 400)) % 3 ? '1' : '0', x, y);
          }
        }
      },
    }),

    /* SKYLINE ASCENT: an elevator rising past city floors */
    ascent: () => {
      let floor = 0;
      return {
        init() { clear('#03030c'); floor = 0; },
        draw(dt, t) {
          clear('#03030c');
          const w = W(), h = H(), cx = w / 2, fh = 90, off = (t * 0.12) % fh;
          floor = Math.floor(t * 0.12 / fh);
          for (let y = -fh + off; y < h + fh; y += fh) {
            ctx.strokeStyle = 'rgba(122,215,255,.25)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
            for (let x = 14; x < w; x += 34) {
              if (Math.abs(x - cx) < 60) continue;
              ctx.fillStyle = ((x * 13 + Math.round(y - off) * 7) % 5) ? 'rgba(255,216,74,.5)' : 'rgba(40,60,90,.6)';
              ctx.fillRect(x, y + 20, 16, 30);
            }
          }
          // the cabin
          const cy = FY();
          ctx.strokeStyle = '#7ad7ff'; glow('#7ad7ff', 16); ctx.lineWidth = 2;
          ctx.strokeRect(cx - 46, cy - 70, 92, 140);
          ctx.fillStyle = 'rgba(122,215,255,.08)'; ctx.fillRect(cx - 46, cy - 70, 92, 140);
          ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, cy - 70); ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.font = `18px ${MONO}`; ctx.fillStyle = '#ffd84a'; ctx.textAlign = 'center';
          ctx.fillText(String(floor).padStart(3, '0'), cx, cy - 80);
          ctx.textAlign = 'start';
        },
      };
    },

    /* GHOST PROTOCOL: a silhouette dissolving into fresh-start particles */
    ghost: () => {
      let pts;
      const shape = () => {
        const cx = W() / 2, cy = FY(), out = [];
        for (let i = 0; i < 260; i++) {
          if (i < 90) { const a = rand(0, TAU), r = Math.sqrt(Math.random()) * 34; out.push([cx + Math.cos(a) * r, cy - 70 + Math.sin(a) * r]); }
          else { const u = rand(-1, 1), y = rand(-20, 110); out.push([cx + u * (40 + y * 0.6), cy + y]); }
        }
        return out;
      };
      return {
        init() { clear('#06040e'); pts = shape().map(([x, y]) => ({ hx: x, hy: y, x, y, vx: 0, vy: 0, d: rand(0, 6000) })); },
        draw(dt, t) {
          fade(0.2, '6,4,14');
          for (const p of pts) {
            const ph = ((t + p.d) % 6000) / 6000;
            if (ph < 0.4) { p.x += (p.hx - p.x) * 0.08; p.y += (p.hy - p.y) * 0.08; p.vx = rand(-0.03, 0.03); p.vy = rand(-0.06, -0.02); }
            else { p.x += p.vx * dt; p.y += p.vy * dt; }
            ctx.globalAlpha = ph < 0.4 ? 0.9 : 1 - (ph - 0.4) / 0.6;
            ctx.fillStyle = ph < 0.4 ? '#d8e4ff' : '#9a7bff';
            ctx.fillRect(p.x, p.y, 2, 2);
          }
          ctx.globalAlpha = 1;
        },
      };
    },

    /* LOW ORBIT: a planet rim, a satellite, the dawn terminator */
    orbit: () => {
      let stars;
      return {
        init() { clear('#000'); stars = Array.from({ length: 120 }, () => [rand(0, W()), rand(0, H()), rand(0.3, 1)]); },
        draw(dt, t) {
          clear('#000');
          for (const [x, y, b] of stars) { ctx.globalAlpha = b * (0.6 + 0.4 * Math.sin(t * 0.002 + x)); ctx.fillStyle = '#fff'; ctx.fillRect(x, y, 1.5, 1.5); }
          ctx.globalAlpha = 1;
          const w = W(), h = H(), R = Math.max(w, h) * 0.9, px = w / 2, py = h + R * 0.62;
          const g = ctx.createLinearGradient(0, py - R, w, py - R + 200);
          g.addColorStop(0, '#0a1a3a'); g.addColorStop(0.7, '#123a6a'); g.addColorStop(1, '#ff9a4d');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, R, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#4ad8ff'; glow('#4ad8ff', 24); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(px, py, R, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
          ctx.strokeStyle = '#ffb36a'; glow('#ff9a4d', 30);
          ctx.beginPath(); ctx.arc(px, py, R + 2, Math.PI * 1.62, Math.PI * 1.9); ctx.stroke();
          ctx.shadowBlur = 0;
          // the satellite on an ellipse above the rim
          const a = t * 0.0004, sx = w / 2 + Math.cos(a) * w * 0.38, sy = FY() - 60 + Math.sin(a) * 40;
          ctx.fillStyle = '#d8e4ff'; ctx.fillRect(sx - 4, sy - 4, 8, 8);
          ctx.fillStyle = '#3a7bff'; ctx.fillRect(sx - 20, sy - 2, 14, 4); ctx.fillRect(sx + 6, sy - 2, 14, 4);
          if (Math.sin(t * 0.01) > 0.9) { ctx.fillStyle = '#ff4f6a'; ctx.fillRect(sx - 1, sy - 7, 2, 2); }
        },
      };
    },

    /* INSERT COIN: falling blocks and a paddle */
    arcade: () => {
      let well, piece, ball, px, drop;
      const C = 10, R = 16;
      const COLS = ['#ff2b6a', '#f9f002', '#00f0ff', '#39ff88', '#b388ff'];
      const shapes = [[[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [0, 1], [1, 1], [2, 1]]];
      const spawn = () => ({ s: pick(shapes), x: Math.floor(rand(0, C - 3)), y: -2, c: pick(COLS) });
      return {
        init() { clear('#05010d'); well = Array.from({ length: R }, () => Array(C).fill(null)); piece = spawn(); ball = { x: 0.5, y: 0.5, vx: 0.0004, vy: 0.0005 }; px = 0.5; drop = 0; },
        draw(dt, t) {
          clear('#05010d');
          const cell = Math.min(W() * 0.5 / C, (H() * 0.42) / R), ox = (W() - cell * C) / 2, oy = FY() - cell * R * 0.65;
          drop += dt;
          if (drop > 260) {
            drop = 0;
            const hit = piece.s.some(([dx, dy]) => { const y = piece.y + dy + 1; return y >= R || (y >= 0 && well[y][piece.x + dx]); });
            if (hit) {
              piece.s.forEach(([dx, dy]) => { const y = piece.y + dy; if (y >= 0) well[y][piece.x + dx] = piece.c; });
              for (let y = R - 1; y >= 0; y--) if (well[y].every(Boolean)) { well.splice(y, 1); well.unshift(Array(C).fill(null)); }
              if (well[2].some(Boolean)) well = Array.from({ length: R }, () => Array(C).fill(null));
              piece = spawn();
            } else piece.y++;
          }
          ctx.strokeStyle = 'rgba(0,240,255,.4)'; ctx.lineWidth = 1; ctx.strokeRect(ox - 2, oy - 2, cell * C + 4, cell * R + 4);
          const box = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2); };
          well.forEach((row, y) => row.forEach((c, x) => c && box(x, y, c)));
          glow(piece.c, 10); piece.s.forEach(([dx, dy]) => piece.y + dy >= 0 && box(piece.x + dx, piece.y + dy, piece.c)); ctx.shadowBlur = 0;
          // paddle and ball under the well
          const by = oy + cell * R + 20, bw = W() * 0.8, bx0 = (W() - bw) / 2, bh = 70;
          ball.x += ball.vx * dt; ball.y += ball.vy * dt;
          if (ball.x < 0 || ball.x > 1) ball.vx *= -1;
          if (ball.y < 0 || ball.y > 1) ball.vy *= -1;
          px += (ball.x - px) * 0.08;
          ctx.fillStyle = '#f9f002'; ctx.fillRect(bx0 + px * bw - 24, by + bh, 48, 5);
          ctx.fillStyle = '#fff'; ctx.fillRect(bx0 + ball.x * bw - 3, by + ball.y * bh - 3, 6, 6);
          if (Math.floor(t / 600) % 2) { ctx.font = `16px ${MONO}`; ctx.fillStyle = '#ff2b6a'; ctx.textAlign = 'center'; ctx.fillText('INSERT COIN', W() / 2, oy - 12); ctx.textAlign = 'start'; }
        },
      };
    },

    /* KOI STREAM: koi in a neon pond, ripples */
    koi: () => {
      let fish, ripples;
      return {
        init() {
          clear('#011018');
          fish = Array.from({ length: 6 }, (_, i) => ({ a: rand(0, TAU), b: rand(0, TAU), s: rand(0.00025, 0.0005), c: i % 3 ? '#ff7a3d' : '#ffffff', z: rand(0.8, 1.2) }));
          ripples = [];
        },
        draw(dt, t) {
          fade(0.18, '1,16,24');
          const w = W(), cx = w / 2, cy = FY() + 40, rx = w * 0.42, ry = H() * 0.22;
          for (const f of fish) {
            const u = t * f.s, x = cx + Math.sin(u + f.a) * rx, y = cy + Math.sin(u * 1.7 + f.b) * ry;
            const x2 = cx + Math.sin(u - 0.05 + f.a) * rx, y2 = cy + Math.sin((u - 0.05) * 1.7 + f.b) * ry, ang = Math.atan2(y - y2, x - x2);
            ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(f.z, f.z);
            ctx.fillStyle = f.c; glow(f.c, 10);
            ctx.beginPath(); ctx.ellipse(0, 0, 18, 7, 0, 0, TAU); ctx.fill();
            const wag = Math.sin(t * 0.012 + f.a) * 5;
            ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-28, -7 + wag); ctx.lineTo(-28, 7 + wag); ctx.closePath(); ctx.fill();
            ctx.restore();
          }
          ctx.shadowBlur = 0;
          if (Math.random() < 0.03) ripples.push({ x: rand(cx - rx, cx + rx), y: rand(cy - ry, cy + ry), r: 2 });
          ripples = ripples.filter((r) => (r.r += dt * 0.03) < 60);
          ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 1;
          for (const r of ripples) { ctx.globalAlpha = 1 - r.r / 60; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.45, 0, 0, TAU); ctx.stroke(); }
          ctx.globalAlpha = 1;
        },
      };
    },

    /* ACID RAIN, CLEAR SKY: rain on glass that clears to stars */
    rain: () => {
      let drops, stars;
      return {
        init() {
          clear('#041008');
          drops = Array.from({ length: 140 }, () => ({ x: rand(0, W()), y: rand(0, H()), v: rand(0.2, 0.6), l: rand(8, 22) }));
          stars = Array.from({ length: 90 }, () => [rand(0, W()), rand(0, H() * 0.7), rand(0.3, 1)]);
        },
        draw(dt, t) {
          const cyc = (t % 14000) / 14000, clearness = cyc < 0.35 ? 0 : Math.min(1, (cyc - 0.35) / 0.4);
          fade(0.3, '4,16,8');
          for (const [x, y, b] of stars) { ctx.globalAlpha = clearness * b; ctx.fillStyle = '#e8fff4'; ctx.fillRect(x, y, 1.6, 1.6); }
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#7affc1'; ctx.lineWidth = 1.2;
          const n = Math.round(drops.length * (1 - clearness));
          for (let i = 0; i < drops.length; i++) {
            const d = drops[i];
            d.y += d.v * dt; if (d.y > H()) { d.y = -d.l; d.x = rand(0, W()); }
            if (i >= n) continue;
            ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 1, d.y + d.l); ctx.stroke();
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = 'rgba(179,136,255,.08)'; ctx.fillRect(0, 0, W(), 4); // keeps every frame drawing something
        },
      };
    },

    /* MASTER KEY: a rotating wireframe key unlocking rings */
    key: () => {
      const pts = [];
      for (let i = 0; i < 16; i++) { const a = i * Math.PI * 2 / 16; pts.push([-60 + Math.cos(a) * 22, Math.sin(a) * 22, 0]); } // bow
      const shaft = [[-38, 0, 0], [70, 0, 0]], teeth = [[40, 0, 0], [40, 14, 0], [52, 14, 0], [52, 0, 0], [60, 0, 0], [60, 10, 0], [68, 10, 0], [68, 0, 0]];
      return {
        init() { clear('#05030a'); },
        draw(dt, t) {
          clear('#05030a');
          const cx = W() / 2, cy = FY(), a = t * 0.0009, s = Math.min(W(), 520) / 300;
          const P = ([x, y, z]) => { const X = x * Math.cos(a) - z * Math.sin(a), Z = x * Math.sin(a) + z * Math.cos(a); const k = 300 / (300 + Z); return [cx + X * k * s, cy + y * k * s]; };
          ctx.strokeStyle = '#ffd700'; glow('#ffd700', 14); ctx.lineWidth = 2;
          ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...P(p)) : ctx.moveTo(...P(p)))); ctx.closePath(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(...P(shaft[0])); ctx.lineTo(...P(shaft[1])); ctx.stroke();
          ctx.beginPath(); teeth.forEach((p, i) => (i ? ctx.lineTo(...P(p)) : ctx.moveTo(...P(p)))); ctx.stroke();
          // rings open one by one
          ctx.strokeStyle = '#00f0ff'; glow('#00f0ff', 10); ctx.lineWidth = 2;
          for (let i = 0; i < 3; i++) {
            const r = (110 + i * 40) * s * 0.6, open = Math.max(0, Math.sin(t * 0.0012 - i * 0.8)) * 0.9, rot = t * 0.0005 * (i % 2 ? -1 : 1);
            ctx.beginPath(); ctx.arc(cx, cy, r, rot + open, rot + TAU - open); ctx.stroke();
          }
          ctx.shadowBlur = 0;
        },
      };
    },

    /* SIGNAL BLEED: her rain turns red and tears open on what she remembers */
    bleed: () => {
      const r = rain({ colors: ['#ff2b4a', '#ff6a7a', '#7a0010'], fadeA: 0.14, rgb: '12,0,4', alpha: 0.55 });
      return {
        init() { clear('#0c0004'); r.init(); },
        draw(dt, t) {
          r.draw(dt);
          const L = env.layers();
          for (let k = 0; k < 3; k++) {
            if (Math.random() < 0.5) continue;
            const y = rand(0, H()), bh = rand(8, 60);
            ctx.save();
            ctx.beginPath(); ctx.rect(0, y, W(), bh); ctx.clip();
            ctx.fillStyle = 'rgba(255,43,74,.12)'; ctx.fillRect(0, y, W(), bh);
            ctx.translate(rand(-14, 14), 0);
            L.draw(ctx, W(), H(), t); L.draw(ctx, W(), H(), t); // what she remembers, bleeding through
            ctx.restore();
          }
          ctx.fillStyle = 'rgba(255,43,74,.05)'; ctx.fillRect(0, (t * 0.3) % H(), W(), 2); // scan line
        },
      };
    },

    /* MIA // HER OWN FUTURE: the room dissolves into a dawn sky */
    dawnfall: () => {
      const age = since(); let motes;
      return {
        init() { clear('#05010d'); motes = []; },
        draw(dt, t) {
          const w = W(), h = H(), p = Math.min(1, age(t) / 8000);
          clear('#05010d');
          const g = ctx.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, '#2a1a4a'); g.addColorStop(0.55, '#ff8a7a'); g.addColorStop(1, '#ffd9a0');
          ctx.globalAlpha = p; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
          if (p > 0.5) { // the sun comes up
            const sy = h - (p - 0.5) * 2 * h * 0.22, sg = ctx.createRadialGradient(w / 2, sy, 10, w / 2, sy, 200);
            sg.addColorStop(0, 'rgba(255,240,200,1)'); sg.addColorStop(1, 'rgba(255,240,200,0)');
            ctx.globalAlpha = (p - 0.5) * 2; ctx.fillStyle = sg; ctx.fillRect(w / 2 - 200, sy - 200, 400, 400);
          }
          // the room: window, ceiling strips, the chair, coming apart
          const a = (1 - p) * 0.7, spread = 1 + p * 0.5;
          ctx.globalAlpha = a; ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 2;
          ctx.setLineDash && ctx.setLineDash([20 * (1 - p) + 2, 4 + p * 30]);
          const ww = Math.min(w, h) * 0.4 * spread, wx = w / 2 - ww / 2, wy = h * 0.14;
          ctx.strokeRect(wx, wy, ww, ww * 1.2);
          for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(w * (0.38 - i * 0.05) / spread, h * 0.04 + i * 30); ctx.lineTo(w - w * (0.38 - i * 0.05) / spread, h * 0.04 + i * 30); ctx.stroke(); }
          const cx = w * 0.7, cy = h * 0.8; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 34, cy); ctx.lineTo(cx + 34, cy - 38); ctx.moveTo(cx + 2, cy); ctx.lineTo(cx + 2, cy + 30); ctx.moveTo(cx + 32, cy); ctx.lineTo(cx + 32, cy + 30); ctx.stroke();
          ctx.setLineDash && ctx.setLineDash([]);
          if (Math.random() < 0.3) motes.push({ x: rand(0, w), y: h, v: rand(0.02, 0.07), life: 1 });
          motes = motes.filter((m) => (m.life -= dt / 6000) > 0);
          ctx.fillStyle = '#fff3d6';
          for (const m of motes) { m.y -= m.v * dt; ctx.globalAlpha = m.life * 0.8; ctx.fillRect(m.x, m.y, 2, 2); }
          ctx.globalAlpha = 1;
        },
      };
    },

    /* the home after the ending: warm rain over a soft dawn */
    dawn: () => {
      const r = rain({ colors: ['#ffb38a', '#ff7ab8', '#ffd9a0', '#ff9ac8'], fadeA: 0.1, rgb: '30,12,28', alpha: 0.35 });
      return {
        intensity: 1,
        init() { clear('#1e0c1c'); r.init(); },
        draw(dt) {
          const h = H(), g = ctx.createLinearGradient(0, h * 0.5, 0, h);
          g.addColorStop(0, 'rgba(255,138,122,0)'); g.addColorStop(1, 'rgba(255,170,130,.06)');
          r.draw(dt, this.intensity);
          ctx.fillStyle = g; ctx.fillRect(0, h * 0.5, W(), h * 0.5);
        },
      };
    },
  };
}
