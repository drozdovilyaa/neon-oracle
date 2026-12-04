import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recognize, normalise, SHAPES, ACCEPT } from '../../shapes.js';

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
