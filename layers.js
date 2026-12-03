// The home background remembers with her: one faint canvas layer per memory found (story.MEMORIES ids), drawn over
// the glyph rain in the order they were found. Every painter stays at or below 0.25 alpha so the oracle look stays.
// painter(ctx, W, H, t, a): a = fade-in (0..1), t = ms.

const TAU = Math.PI * 2;
const FADE = 2000;

// a small fixed random sequence, so the skyline is the same every frame
const seq = (n, seed) => Array.from({ length: n }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647));
const SKY = seq(64, 4242);
const STAR = seq(10, 77).map((r) => 0.85 + r * 0.3);

const PAINT = {
  window(c, W, H, t, a) { // a window frame, someone waited by it
    const w = Math.min(W, H) * 0.42, h = w * 1.25, x = W / 2 - w / 2, y = H * 0.12;
    c.globalAlpha = 0.05 * a; c.fillStyle = '#ffcf8a'; c.fillRect(x, y, w, h);
    c.globalAlpha = 0.14 * a; c.strokeStyle = '#ffd9a0'; c.lineWidth = 2;
    c.strokeRect(x, y, w, h);
    c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.moveTo(x, y + h * 0.45); c.lineTo(x + w, y + h * 0.45); c.stroke();
  },
  kai(c, W, H, t, a) { // a child's star doodle, drifting
    const p = (t / 45000) % 1, x = W * (0.12 + 0.76 * p), y = H * (0.2 + 0.04 * Math.sin(t / 2600)), r = 16;
    c.globalAlpha = 0.18 * a; c.strokeStyle = '#ffe066'; c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i <= 10; i++) {
      const ang = -Math.PI / 2 + (i * TAU) / 10 + Math.sin(t / 3000) * 0.08, rr = (i % 2 ? r * 0.45 : r) * STAR[i % 10];
      const px = x + Math.cos(ang) * rr, py = y + Math.sin(ang) * rr;
      if (i) c.lineTo(px, py); else c.moveTo(px, py);
    }
    c.stroke();
  },
  blackout(c, W, H, t, a) { // a skyline whose windows go out every few seconds
    const out = t % 8000 < 900;
    let x = 0, i = 0;
    while (x < W) {
      const bw = 30 + SKY[i % 64] * 40, bh = H * (0.08 + SKY[(i + 7) % 64] * 0.17), by = H - bh;
      c.globalAlpha = 0.2 * a; c.fillStyle = '#1a1030'; c.fillRect(x, by, bw - 3, bh);
      if (!out) {
        c.globalAlpha = 0.12 * a; c.fillStyle = '#ffd27a';
        for (let wy = by + 8; wy < H - 8; wy += 14) for (let wx = x + 5; wx < x + bw - 10; wx += 10) if (SKY[(wx + wy + i) % 64 | 0] > 0.55) c.fillRect(wx, wy, 4, 6);
      }
      x += bw; i++;
    }
  },
  dark(c, W, H, t, a) { // thin neural cables from above
    c.globalAlpha = 0.1 * a; c.strokeStyle = '#7a5cff'; c.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const x0 = W * (0.1 + i * 0.2), s = Math.sin(t / 4000 + i * 1.7) * 30;
      c.beginPath(); c.moveTo(x0, 0); c.bezierCurveTo(x0 + s, H * 0.2, x0 - s, H * 0.4, x0 + s * 0.5, H * 0.62); c.stroke();
    }
  },
  voice(c, W, H, t, a) { // a hospital monitor's line
    const y0 = H * 0.72, period = 220, shift = (t * 0.12) % period;
    c.globalAlpha = 0.16 * a; c.strokeStyle = '#3dff9a'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, y0);
    for (let x = 0; x <= W; x += 3) {
      const ph = (x + shift) % period;
      const y = ph > 100 && ph < 108 ? y0 - 22 : ph >= 108 && ph < 116 ? y0 + 12 : ph >= 116 && ph < 122 ? y0 - 6 : y0;
      c.lineTo(x, y);
    }
    c.stroke();
  },
  wave(c, W, H, t, a) { // a hand print on glass
    const x = W * 0.82, y = H * 0.44;
    c.fillStyle = '#bfe9ff'; c.strokeStyle = '#bfe9ff'; c.lineWidth = 1;
    const shape = (cx, cy, rx, ry, rot) => { c.beginPath(); c.ellipse(cx, cy, rx, ry, rot, 0, TAU); c.globalAlpha = 0.06 * a; c.fill(); c.globalAlpha = 0.12 * a; c.stroke(); };
    shape(x, y, 22, 26, 0);
    [[-20, -30, -0.5], [-8, -42, -0.15], [5, -45, 0.05], [17, -40, 0.25], [28, -8, 0.9]].forEach(([dx, dy, r]) => shape(x + dx, y + dy, 6, 14, r));
  },
  room7(c, W, H, t, a) { // soft green monitor glow
    const r = Math.min(W, H) * 0.6, g = c.createRadialGradient(W * 0.15, H * 0.85, 0, W * 0.15, H * 0.85, r);
    g.addColorStop(0, 'rgba(61,255,140,1)'); g.addColorStop(1, 'rgba(61,255,140,0)');
    c.globalAlpha = (0.1 + 0.05 * Math.sin(t / 1200)) * a; c.fillStyle = g; c.fillRect(0, 0, W, H);
  },
  name(c, W, H, t, a) { // the corporate tag glitches to her real name
    const glitch = t % 5000 < 400;
    c.font = '14px "Share Tech Mono", monospace';
    c.globalAlpha = 0.18 * a;
    c.fillStyle = glitch ? '#ff4f8b' : '#9ff';
    c.fillText(glitch ? 'MIA' : 'HALCYON // ORACLE-01', W * 0.08 + (glitch ? 3 : 0), H * 0.1);
  },
  chair(c, W, H, t, a) { // an empty chair
    const x = W * 0.7, y = H * 0.8, s = 34;
    c.globalAlpha = 0.14 * a; c.strokeStyle = '#c8c0e0'; c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, y); c.lineTo(x + s, y); // seat
    c.moveTo(x + s, y); c.lineTo(x + s, y - s * 1.1); // back
    c.moveTo(x + 2, y); c.lineTo(x + 2, y + s * 0.9); c.moveTo(x + s - 2, y); c.lineTo(x + s - 2, y + s * 0.9); // legs
    c.stroke();
  },
  ceiling(c, W, H, t, a) { // ceiling lights seen from a bed
    const vx = W / 2; // strips shrink and thin out towards the far end of the room
    for (let i = 0; i < 3; i++) {
      const y = H * (0.02 + i * 0.07), half = W * (0.12 - i * 0.03), depth = 10 - i * 2;
      c.globalAlpha = (0.07 + 0.01 * Math.sin(t / 700 + i)) * a; c.fillStyle = '#e8f4ff';
      c.beginPath();
      c.moveTo(vx - half, y); c.lineTo(vx + half, y);
      c.lineTo(vx + half * 0.85, y + depth); c.lineTo(vx - half * 0.85, y + depth);
      c.closePath(); c.fill();
    }
  },
};

export const LAYER_IDS = Object.keys(PAINT);

export function createLayers() {
  let list = []; // { id, start }
  const has = (id) => list.some((l) => l.id === id);
  return {
    get ids() { return list.map((l) => l.id); },
    set(ids) { list = []; for (const id of ids) if (PAINT[id] && !has(id)) list.push({ id, start: -Infinity }); },
    add(id, t) { if (PAINT[id] && !has(id)) list.push({ id, start: t }); },
    draw(ctx, W, H, t) {
      for (const l of list) {
        const a = Math.max(0, Math.min(1, (t - l.start) / FADE));
        if (a <= 0) continue;
        ctx.save && ctx.save();
        PAINT[l.id](ctx, W, H, t, a);
        ctx.restore && ctx.restore();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0;
    },
  };
}
