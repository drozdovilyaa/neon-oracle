import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLayers, LAYER_IDS } from '../../layers.js';

// a canvas 2D context that records every globalAlpha set and accepts any drawing call
function fakeCtx() {
  const rec = { alphas: [], calls: 0 };
  const state = { globalAlpha: 1, globalCompositeOperation: 'source-over', shadowBlur: 0, font: '', fillStyle: '', strokeStyle: '', lineWidth: 1 };
  const grad = { addColorStop() {} };
  const ctx = new Proxy(state, {
    get(o, k) {
      if (k in o) return o[k];
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      if (k === 'measureText') return () => ({ width: 10 });
      return () => { rec.calls++; };
    },
    set(o, k, v) { if (k === 'globalAlpha') rec.alphas.push(v); o[k] = v; return true; },
  });
  return { ctx, rec, state };
}
const maxAlpha = (layers, t) => { const f = fakeCtx(); layers.draw(f.ctx, 390, 844, t); return Math.max(0, ...f.rec.alphas.filter((a) => a !== 1)); };

test('ten layers, one per memory', () => {
  assert.deepEqual(LAYER_IDS, ['window', 'kai', 'blackout', 'dark', 'voice', 'wave', 'room7', 'name', 'chair', 'ceiling']);
});
test('each layer draws without throwing and never sets globalAlpha above 0.25', () => {
  for (const id of LAYER_IDS) {
    const l = createLayers(); l.set([id]);
    for (const t of [0, 5000, 7300, 60000]) {
      const f = fakeCtx(); l.draw(f.ctx, 390, 844, t);
      assert.ok(f.rec.calls > 0, id + ' draws');
      for (const a of f.rec.alphas) assert.ok(a === 1 || (a >= 0 && a <= 0.25), `${id} alpha ${a}`);
    }
  }
});
test('add fades in: alpha 0 at start, full at 2000 ms', () => {
  const full = createLayers(); full.set(['window']);
  const l = createLayers(); l.add('window', 10000);
  assert.ok(maxAlpha(l, 10000) <= 0.001);
  const mid = maxAlpha(l, 11000);
  assert.ok(mid > 0 && mid < maxAlpha(full, 11000));
  assert.equal(maxAlpha(l, 12000), maxAlpha(full, 12000));
  assert.deepEqual(l.ids, ['window']);
});
test('draw restores ctx state', () => {
  const l = createLayers(); l.set(LAYER_IDS);
  const f = fakeCtx(); l.draw(f.ctx, 390, 844, 3000);
  assert.equal(f.state.globalAlpha, 1); assert.equal(f.state.globalCompositeOperation, 'source-over'); assert.equal(f.state.shadowBlur, 0);
});
test('unknown id ignored; order kept; no duplicates', () => {
  const l = createLayers(); l.set(['kai', 'bogus', 'window']); l.add('kai', 0); l.add('chair', 0);
  assert.deepEqual(l.ids, ['kai', 'window', 'chair']);
});
