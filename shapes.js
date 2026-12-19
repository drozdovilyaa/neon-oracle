// Shapes drawn with a finger on the background: one stroke → 'heart' | 'star' | 'circle' (or nothing).
// A "$1 unistroke" matcher: resample to 64 points, rotate to the indicative angle, scale to a square, centre, then
// compare against templates generated in code (both directions, several start points) with a golden-section search
// over ±45°. Guards against accidents: big enough, long enough path for the shape, drawn in 0.3–6 s.
// Pure: tests/unit/shapes.test.mjs.

export const SHAPES = ['heart', 'star', 'circle'];
// tuned on synthetic strokes (tests): clean shapes score ≥ 0.95 even with 5% jitter and ±20°; heart and circle sit only
// ~0.1 apart on each other, and a square or triangle reaches ~0.88 as a "heart", so acceptance is strict
export const ACCEPT = 0.9, MARGIN = 0.05, NEAR_MIN = 0.8;
const N = 64, SIZE = 250, HALF_DIAG = 0.5 * Math.sqrt(2 * SIZE * SIZE), PHI = 0.5 * (-1 + Math.sqrt(5));
const MIN_BOX = 0.25, MIN_MS = 300, MAX_MS = 6000, PATH_MIN = { star: 1.2, heart: 0.6, circle: 0.6 } // path / box perimeter: a star ≈ 1.28, a circle ≈ 0.79;
const TAU = Math.PI * 2;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pathLength = (pts) => { let d = 0; for (let i = 1; i < pts.length; i++) d += dist(pts[i - 1], pts[i]); return d; };
const centroid = (pts) => { let x = 0, y = 0; for (const p of pts) { x += p.x; y += p.y; } return { x: x / pts.length, y: y / pts.length }; };
const box = (pts) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};

function resample(points, n = N) {
  const pts = points.map((p) => ({ x: p.x, y: p.y })), I = pathLength(pts) / (n - 1), out = [pts[0]];
  let D = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1], pts[i]);
    if (D + d >= I && d > 0) {
      const q = { x: pts[i - 1].x + ((I - D) / d) * (pts[i].x - pts[i - 1].x), y: pts[i - 1].y + ((I - D) / d) * (pts[i].y - pts[i - 1].y) };
      out.push(q); pts.splice(i, 0, q); D = 0;
    } else D += d;
  }
  while (out.length < n) out.push({ ...pts[pts.length - 1] });
  return out.slice(0, n);
}
function rotateBy(pts, a) {
  const c = centroid(pts), cos = Math.cos(a), sin = Math.sin(a);
  return pts.map((p) => ({ x: (p.x - c.x) * cos - (p.y - c.y) * sin + c.x, y: (p.x - c.x) * sin + (p.y - c.y) * cos + c.y }));
}
function prepare(points) {
  let pts = resample(points);
  const c = centroid(pts);
  pts = rotateBy(pts, -Math.atan2(c.y - pts[0].y, c.x - pts[0].x));
  const b = box(pts);
  pts = pts.map((p) => ({ x: (p.x * SIZE) / (b.w || 1), y: (p.y * SIZE) / (b.h || 1) }));
  const c2 = centroid(pts);
  return pts.map((p) => ({ x: p.x - c2.x, y: p.y - c2.y }));
}
const pathDistance = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += dist(a[i], b[i]); return d / a.length; };
function distanceAtBestAngle(pts, tpl, a = -Math.PI / 4, b = Math.PI / 4, eps = Math.PI / 90) {
  let x1 = PHI * a + (1 - PHI) * b, f1 = pathDistance(rotateBy(pts, x1), tpl);
  let x2 = (1 - PHI) * a + PHI * b, f2 = pathDistance(rotateBy(pts, x2), tpl);
  while (Math.abs(b - a) > eps) {
    if (f1 < f2) { b = x2; x2 = x1; f2 = f1; x1 = PHI * a + (1 - PHI) * b; f1 = pathDistance(rotateBy(pts, x1), tpl); }
    else { a = x1; x1 = x2; f1 = f2; x2 = (1 - PHI) * a + PHI * b; f2 = pathDistance(rotateBy(pts, x2), tpl); }
  }
  return Math.min(f1, f2);
}

/* templates, generated */
const CURVE = {
  circle: (u) => ({ x: Math.cos(u * TAU), y: Math.sin(u * TAU) }),
  heart: (u) => {
    const t = u * TAU;
    return { x: Math.sin(t) ** 3, y: -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 };
  },
};
const STAR = [0, 2, 4, 1, 3].map((k) => ({ x: Math.cos(-Math.PI / 2 + (k * TAU) / 5), y: Math.sin(-Math.PI / 2 + (k * TAU) / 5) }));
function starFrom(v) { // one stroke from outer point v through every second point back to v
  const order = [0, 1, 2, 3, 4, 0].map((i) => STAR[(i + v) % 5]), out = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 16; j++) {
    const w = j / 16; out.push({ x: order[i].x + (order[i + 1].x - order[i].x) * w, y: order[i].y + (order[i + 1].y - order[i].y) * w });
  }
  out.push(order[5]);
  return out;
}
const TEMPLATES = [];
for (const rev of [false, true]) {
  for (let s = 0; s < 8; s++) for (const shape of ['circle', 'heart']) {
    const pts = Array.from({ length: 81 }, (_, i) => { const u = i / 80; return CURVE[shape](((rev ? 1 - u : u) + s / 8) % 1); });
    TEMPLATES.push({ shape, pts: prepare(pts) });
  }
  for (let v = 0; v < 5; v++) { const pts = starFrom(v); TEMPLATES.push({ shape: 'star', pts: prepare(rev ? pts.reverse() : pts) }); }
}

// 64 resampled points of the stroke in a unit box (aspect kept, centred), for painting it later
export function normalise(points) {
  const pts = resample(points), b = box(pts), s = Math.max(b.w, b.h) || 1;
  const ox = (s - b.w) / 2, oy = (s - b.h) / 2;
  return pts.map((p) => ({ x: (p.x - b.x + ox) / s, y: (p.y - b.y + oy) / s }));
}

export function recognize(points, { short }) {
  const none = { shape: null, near: null, score: 0 };
  if (!points || points.length < 8) return none;
  const ms = points[points.length - 1].t - points[0].t, b = box(points);
  if (ms < MIN_MS || ms > MAX_MS || Math.max(b.w, b.h) < MIN_BOX * short) return none;
  const ratio = pathLength(points) / (2 * (b.w + b.h) || 1);
  const pts = prepare(points), best = {};
  for (const t of TEMPLATES) {
    const sc = 1 - distanceAtBestAngle(pts, t.pts) / HALF_DIAG;
    if (!(t.shape in best) || sc > best[t.shape]) best[t.shape] = sc;
  }
  const ranked = SHAPES.map((s) => [s, best[s]]).sort((a, c) => c[1] - a[1]);
  const [[top, score], [, second]] = ranked;
  if (score >= ACCEPT && score - second >= MARGIN && ratio >= PATH_MIN[top]) return { shape: top, near: null, score };
  return { shape: null, near: score >= NEAR_MIN && ratio >= PATH_MIN[top] * 0.8 ? top : null, score };
}

// A cross: two straight strokes, the second starting within 2.5 s of the first ending, that cross each other away
// from their ends at a clear angle (a plus or an X). Used as a secret switch (app.js), so it is strict about accidents:
// each stroke is long enough, quick, nearly straight and has enough points; a T, an L, parallel or shallow lines fail.
const CROSS = { minPoints: 8, minMs: 150, maxMs: 3000, gapMs: 2500, minLen: 0.2, straight: 0.8, margin: 0.15, sin: 0.77 };
export function isCross(a, b, { short }) {
  const line = (pts) => {
    if (!pts || pts.length < CROSS.minPoints) return null;
    const p = pts[0], q = pts[pts.length - 1], ms = q.t - p.t, len = Math.hypot(q.x - p.x, q.y - p.y);
    if (ms < CROSS.minMs || ms > CROSS.maxMs || len < CROSS.minLen * short || len / pathLength(pts) < CROSS.straight) return null;
    return { p, d: { x: q.x - p.x, y: q.y - p.y }, len, t0: p.t, t1: q.t };
  };
  const A = line(a), B = line(b);
  if (!A || !B) return false;
  const gap = B.t0 - A.t1;
  if (gap < 0 || gap > CROSS.gapMs) return false;
  const den = A.d.x * B.d.y - A.d.y * B.d.x; // 0 when parallel
  if (Math.abs(den) / (A.len * B.len) < CROSS.sin) return false;
  const w = { x: B.p.x - A.p.x, y: B.p.y - A.p.y };
  const u = (w.x * B.d.y - w.y * B.d.x) / den, v = (w.x * A.d.y - w.y * A.d.x) / den; // where along each line they meet
  return u >= CROSS.margin && u <= 1 - CROSS.margin && v >= CROSS.margin && v <= 1 - CROSS.margin;
}
