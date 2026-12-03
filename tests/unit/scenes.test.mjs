import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeCtx } from './fakectx.mjs';
import { makeScenes } from '../../scenes.js';

const IDS = ['garden', 'market', 'tide', 'ascent', 'ghost', 'orbit', 'arcade', 'koi', 'rain', 'key', 'bleed', 'dawnfall', 'dawn'];
const env = (f, W, H) => ({
  ctx: f.ctx, W: () => W, H: () => H, FY: () => H * 0.42, TAU: Math.PI * 2,
  rand: (a, b) => a + Math.random() * (b - a),
  clear: (c = '#05010d') => { f.ctx.fillStyle = c; f.ctx.fillRect(0, 0, W, H); },
  fade: (a, rgb = '5,1,13') => { f.ctx.fillStyle = `rgba(${rgb},${a})`; f.ctx.fillRect(0, 0, W, H); },
  layers: () => ({ draw() { f.rec.calls++; }, ids: ['window', 'kai'] }),
  found: () => ['window', 'kai', 'blackout'],
});

test('makeScenes gives the 13 scenes', () => {
  const f = fakeCtx();
  assert.deepEqual(Object.keys(makeScenes(env(f, 390, 844))).sort(), [...IDS].sort());
});
for (const [W, H] of [[390, 844], [1280, 800]]) {
  test(`all scenes init and draw 300 frames at ${W}×${H}, drawing every frame`, () => {
    for (const id of IDS) {
      const f = fakeCtx(), sc = makeScenes(env(f, W, H))[id]();
      sc.init();
      for (let i = 1; i <= 300; i++) {
        const before = f.rec.calls;
        sc.draw(16, i * 16);
        assert.ok(f.rec.calls > before, `${id} drew nothing at frame ${i}`);
      }
    }
  });
}
test('dawn keeps the ritual intensity property', () => {
  const sc = makeScenes(env(fakeCtx(), 390, 844)).dawn();
  assert.ok('intensity' in sc);
});
test('each scene stays cheap: under 15 ms of JS per frame', () => {
  for (const id of IDS) {
    const f = fakeCtx(), sc = makeScenes(env(f, 390, 844))[id](); sc.init();
    const t0 = performance.now();
    for (let i = 1; i <= 300; i++) sc.draw(16, i * 16);
    const per = (performance.now() - t0) / 300;
    assert.ok(per < 15, `${id}: ${per.toFixed(2)} ms/frame`);
  }
});
