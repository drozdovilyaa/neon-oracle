// a canvas 2D context that records every globalAlpha set and accepts any drawing call (counted per method: rec.lineTo…)
export function fakeCtx() {
  const rec = { alphas: [], calls: 0 };
  const state = { globalAlpha: 1, globalCompositeOperation: 'source-over', shadowBlur: 0, shadowColor: '', font: '', fillStyle: '', strokeStyle: '', lineWidth: 1, textAlign: 'start', textBaseline: 'alphabetic', lineCap: 'butt' };
  const grad = { addColorStop() {} };
  const ctx = new Proxy(state, {
    get(o, k) {
      if (k in o) return o[k];
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      if (k === 'measureText') return () => ({ width: 10 });
      return () => { rec.calls++; rec[k] = (rec[k] || 0) + 1; };
    },
    set(o, k, v) { if (k === 'globalAlpha') rec.alphas.push(v); o[k] = v; return true; },
  });
  return { ctx, rec, state };
}
