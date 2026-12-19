import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recognize, normalise, isCross, SHAPES, ACCEPT } from '../../shapes.js';

const SHORT = 400; // short screen side, px
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const TAU = Math.PI * 2;
const curve = {
  circle: (u) => [Math.cos(u * TAU), Math.sin(u * TAU)],
  heart: (u) => { const t = u * TAU; return [16 * Math.sin(t) ** 3 / 16, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16]; },
  star: (u) => { // one stroke through the 5 outer points, 0,2,4,1,3,0
    const v = [0, 2, 4, 1, 3, 0].map((k) => [Math.cos(-Math.PI / 2 + k * TAU / 5), Math.sin(-Math.PI / 2 + k * TAU / 5)]);
    const f = u * 5, i = Math.min(4, Math.floor(f)), w = f - i;
    return [v[i][0] + (v[i + 1][0] - v[i][0]) * w, v[i][1] + (v[i + 1][1] - v[i][1]) * w];
  },
};
// a stroke of `shape`: size px across, start at `start` (0..1), reversed or not, rotated, jittered, over `ms`
function stroke(shape, { size = 220, start = 0, rev = false, rot = 0, jitter = 0.05, ms = 1500, n = 80 } = {}) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    let u = i / n; if (rev) u = 1 - u; u = (u + start) % 1;
    if (shape === 'circle' || shape === 'heart') { /* closed: any start */ } else u = rev ? 1 - i / n : i / n; // star: fixed start
    const [x0, y0] = curve[shape](u), c = Math.cos(rot), s = Math.sin(rot);
    const x = (x0 * c - y0 * s) * size / 2 + 200 + (rnd() - 0.5) * jitter * size, y = (x0 * s + y0 * c) * size / 2 + 300 + (rnd() - 0.5) * jitter * size;
    pts.push({ x, y, t: (i / n) * ms });
  }
  return pts;
}

test('recognises synthetic heart, star, circle in both directions, any start point, ±20° rotation, 5% jitter', () => {
  for (const shape of SHAPES) for (const rev of [false, true]) for (const start of [0, 0.25, 0.5, 0.75]) for (const deg of [-20, 0, 20]) {
    const r = recognize(stroke(shape, { rev, start, rot: (deg * Math.PI) / 180 }), { short: SHORT });
    assert.equal(r.shape, shape, `${shape} rev=${rev} start=${start} rot=${deg} → ${r.shape} ${r.score.toFixed(2)}`);
  }
});

test('rejects scribble, line, tiny shape, too fast, too slow', () => {
  const zig = Array.from({ length: 60 }, (_, i) => ({ x: 100 + i * 4, y: 300 + (i % 2 ? 60 : -60), t: i * 25 }));
  const line = Array.from({ length: 60 }, (_, i) => ({ x: 50 + i * 5, y: 300, t: i * 25 }));
  const cases = {
    zigzag: zig, line,
    tiny: stroke('circle', { size: SHORT * 0.2 }),
    fast: stroke('circle', { ms: 200 }),
    slow: stroke('circle', { ms: 7000 }),
    empty: [], dot: [{ x: 1, y: 1, t: 0 }],
  };
  for (const [k, pts] of Object.entries(cases)) assert.equal(recognize(pts, { short: SHORT }).shape, null, k);
  for (const k of ['tiny', 'fast', 'slow', 'empty', 'dot']) assert.equal(recognize(cases[k], { short: SHORT }).near, null, k + ' near');
});

test('an unclosed circle (80% round) gives near circle, not a shape', () => {
  const pts = Array.from({ length: 81 }, (_, i) => { const u = (i / 80) * 0.8; return { x: 200 + Math.cos(u * TAU) * 110, y: 300 + Math.sin(u * TAU) * 110, t: i * 20 }; });
  const r = recognize(pts, { short: SHORT });
  assert.ok(r.score < ACCEPT, 'below ACCEPT: ' + r.score);
  assert.equal(r.shape, null);
  assert.equal(r.near, 'circle');
});

test('a square or a triangle is never accepted as a heart', () => {
  const poly = (P) => Array.from({ length: 81 }, (_, i) => { const s = (i / 80) * (P.length - 1), k = Math.min(Math.floor(s), P.length - 2), w = s - k; return { x: 200 + (P[k][0] + (P[k + 1][0] - P[k][0]) * w) * 110, y: 300 + (P[k][1] + (P[k + 1][1] - P[k][1]) * w) * 110, t: i * 20 }; });
  assert.equal(recognize(poly([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]), { short: SHORT }).shape, null);
  assert.equal(recognize(poly([[0, -1], [1, 1], [-1, 1], [0, -1]]), { short: SHORT }).shape, null);
});

test('normalise gives 64 points inside the unit box', () => {
  const n = normalise(stroke('heart'));
  assert.equal(n.length, 64);
  for (const p of n) assert.ok(p.x >= -1e-9 && p.x <= 1 + 1e-9 && p.y >= -1e-9 && p.y <= 1 + 1e-9);
});

/* ---------------- a cross: two straight strokes that cross each other ---------------- */

// a straight stroke from (x0,y0) to (x1,y1), n points over ms starting at t0, a little hand jitter
function line(x0, y0, x1, y1, { t0 = 0, ms = 500, n = 20, jitter = 3 } = {}) {
  return Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + (x1 - x0) * i / n + (rnd() - 0.5) * jitter, y: y0 + (y1 - y0) * i / n + (rnd() - 0.5) * jitter, t: t0 + ms * i / n }));
}
const cross = (a, b, o = {}) => isCross(a, b, { short: SHORT, ...o });

test('isCross: a plus (down, then across) and an X (two diagonals), either order or direction', () => {
  assert.ok(cross(line(200, 150, 200, 400), line(80, 275, 330, 275, { t0: 900 })), 'plus');
  assert.ok(cross(line(100, 150, 320, 400), line(320, 150, 100, 400, { t0: 1000 })), 'X');
  assert.ok(cross(line(330, 275, 80, 275), line(200, 400, 200, 150, { t0: 800 })), 'plus, drawn backwards');
  assert.ok(cross(line(120, 160, 300, 380), line(300, 160, 120, 380, { t0: 700 })), 'X, other way round');
});
test('isCross: lines that cross a little off-centre still count; a slightly tilted plus too', () => {
  assert.ok(cross(line(200, 150, 205, 400), line(80, 230, 330, 250, { t0: 900 })), 'tilted, crossing above the middle');
});
test('isCross: not for parallel lines, a T, an L, lines that miss each other, or a shallow angle', () => {
  assert.ok(!cross(line(100, 200, 300, 200), line(100, 300, 300, 300, { t0: 900 })), 'parallel');
  assert.ok(!cross(line(80, 200, 330, 200), line(200, 200, 200, 420, { t0: 900 })), 'a T: the second starts on the first');
  assert.ok(!cross(line(100, 150, 100, 400), line(100, 400, 330, 400, { t0: 900 })), 'an L');
  assert.ok(!cross(line(100, 150, 100, 300), line(200, 200, 330, 200, { t0: 900 })), 'miss');
  assert.ok(!cross(line(100, 200, 330, 200), line(100, 230, 330, 330, { t0: 900 })), 'about 25°: too shallow');
});
test('isCross: not for curves, tiny strokes, a slow or late second stroke, or a stroke with few points', () => {
  const arc = Array.from({ length: 21 }, (_, i) => ({ x: 100 + 220 * i / 20, y: 300 - Math.sin(Math.PI * i / 20) * 110, t: 500 * i / 20 }));
  assert.ok(!cross(arc, line(200, 150, 200, 420, { t0: 900 })), 'an arc');
  assert.ok(!cross(line(190, 270, 210, 290), line(190, 290, 210, 270, { t0: 900 })), 'tiny');
  assert.ok(!cross(line(200, 150, 200, 400), line(80, 275, 330, 275, { t0: 4500 })), 'second stroke 4 s later');
  assert.ok(!cross(line(200, 150, 200, 400, { ms: 5000 }), line(80, 275, 330, 275, { t0: 5600 })), 'a 5 s stroke');
  assert.ok(!cross(line(200, 150, 200, 400, { n: 4 }), line(80, 275, 330, 275, { t0: 900 })), 'five points');
  assert.ok(!cross(line(80, 275, 330, 275, { t0: 0 }), line(200, 150, 200, 400, { t0: -900 })), 'the second before the first');
});
