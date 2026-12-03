import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createShake, poseOf, createPose, createTaps, createVoiceMeter, createCamDetector, frameStats, startSenses } from '../../senses.js';

test('shake: 8 m/s² → null, 15 → light, 30 → hard, two peaks 200 ms apart → one event', () => {
  let s = createShake();
  assert.equal(s.feed(8, 0, 0, 0), null);
  assert.equal(s.feed(15, 0, 0, 100), 'light');
  s = createShake(); assert.equal(s.feed(0, 30, 0, 0), 'hard');
  s = createShake();
  const got = [s.feed(15, 0, 0, 0), s.feed(0, 0, 15, 200)].filter(Boolean);
  assert.deepEqual(got, ['light']);
  assert.equal(s.feed(15, 0, 0, 900), 'light', 'again after the debounce');
});

test('shake: a hard peak right after a light one upgrades once', () => {
  const s = createShake();
  assert.deepEqual([s.feed(15, 0, 0, 0), s.feed(30, 0, 0, 150), s.feed(30, 0, 0, 300)], ['light', 'hard', null]);
});

test('poseOf table', () => {
  assert.equal(poseOf(0, 0), 'flat');
  assert.equal(poseOf(175, 5), 'faceDown');
  assert.equal(poseOf(-178, -3), 'faceDown');
  assert.equal(poseOf(-90, 0), 'upsideDown');
  assert.equal(poseOf(60, 10), 'upright');
});

test('pose: flat held 5.9 s → nothing, 6 s → pose:flat once; then upright → pickedUp', () => {
  const p = createPose();
  let out = [];
  for (let t = 0; t <= 5900; t += 100) out.push(...p.feed(2, 1, t));
  assert.deepEqual(out, []);
  out = [...p.feed(2, 1, 6000), ...p.feed(2, 1, 7000)];
  assert.deepEqual(out, ['pose:flat']);
  assert.deepEqual(p.feed(70, 0, 7100), ['pickedUp']);
  assert.deepEqual(p.feed(70, 0, 9000), []);
});

test('pose: upright after a short flat moment is not pickedUp', () => {
  const p = createPose();
  p.feed(0, 0, 0); p.feed(0, 0, 2000);
  assert.deepEqual(p.feed(70, 0, 2100), []);
});

const tap = (taps, region, t, dur = 100, id = 1) => { taps.down(id, 100, 100, t, region); return taps.up(id, t + dur); };

test('taps: 4 quick hair taps → tap,tap,tap,pat', () => {
  const taps = createTaps();
  const out = [0, 300, 600, 900].flatMap((t) => tap(taps, 'hair', t)).map((e) => e.type);
  assert.deepEqual(out, ['tap:hair', 'tap:hair', 'tap:hair', 'pat']);
});

test('taps: 6 taps in 2 s → spam on the 6th', () => {
  const taps = createTaps();
  const out = [0, 300, 600, 900, 1200, 1500].flatMap((t, i) => tap(taps, i % 2 ? 'cheek' : 'nose', t)).map((e) => e.type);
  assert.equal(out.length, 6);
  assert.equal(out[5], 'spam');
  assert.ok(!out.slice(0, 5).includes('spam'));
});

test('taps: 800 ms hold → longPress; moved → nothing', () => {
  const taps = createTaps();
  assert.deepEqual(tap(taps, 'cheek', 0, 800), [{ type: 'longPress', region: 'cheek' }]);
  taps.down(2, 100, 100, 5000, 'cheek'); taps.move(2, 140, 100);
  assert.deepEqual(taps.up(2, 5100), []);
});

test('taps: a 300 ms hair tap does not count toward pat', () => {
  const taps = createTaps();
  const out = [[0, 100], [300, 300], [600, 100], [900, 100]].flatMap(([t, d]) => tap(taps, 'hair', t, d)).map((e) => e.type);
  assert.ok(!out.includes('pat'), out.join());
});

test('voice meter: 3 s at 0.06 → speaking; her voice ignored; 0.5 → loud; cooldown 4 s', () => {
  let v = createVoiceMeter(), out = [];
  for (let t = 0; t <= 3100; t += 100) out.push(v.feed(0.06, t, false));
  assert.ok(out.includes('speaking'));
  v = createVoiceMeter(); out = [];
  for (let t = 0; t <= 6000; t += 100) out.push(v.feed(0.06, t, true));
  assert.ok(!out.some(Boolean), 'ignored while she talks');
  v = createVoiceMeter();
  assert.equal(v.feed(0.5, 0, false), 'loud');
  assert.equal(v.feed(0.5, 2000, false), null);
  assert.equal(v.feed(0.5, 4100, false), 'loud');
});

test('cam: lum 0.03 for 4 s → dark; centroid 0.3/0.7 alternating over 1.2 s → wave', () => {
  let c = createCamDetector(), out = [];
  for (let t = 0; t <= 4000; t += 100) out.push(c.feed(0.03, null, 0, t));
  assert.equal(out.filter(Boolean).join(), 'dark');
  const x = createCamDetector(); out = [];
  [0.3, 0.7, 0.3, 0.7].forEach((cx, i) => out.push(x.feed(0.4, cx, 0.1, i * 300)));
  assert.ok(out.includes('wave'), out.join());
  const y = createCamDetector(); out = [];
  [0.3, 0.7, 0.3, 0.7].forEach((cx, i) => out.push(y.feed(0.4, cx, 0.005, i * 300)));
  assert.ok(!out.includes('wave'), 'no motion energy → no wave');
});

test('frameStats on synthetic frames', () => {
  const w = 8, h = 4, black = new Uint8Array(w * h);
  assert.equal(frameStats(null, black, w, h).lum, 0);
  const a = new Uint8Array(w * h), b = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { a[y * w + 1] = 255; b[y * w + 6] = 255; } // a bright column moved right
  const s = frameStats(a, b, w, h);
  assert.ok(s.energy > 0);
  assert.ok(s.cx > 0.3 && s.cx < 0.7, 'centroid between the old and new spot');
  const still = frameStats(b, b, w, h);
  assert.equal(still.energy, 0); assert.equal(still.cx, null);
});

test('startSenses: no DeviceMotionEvent or a denied permission → no throw, enableMotion false', async () => {
  const listeners = {};
  globalThis.window = { addEventListener: (k, f) => { listeners[k] = f; } };
  globalThis.document = { addEventListener: (k, f) => { listeners[k] = f; }, hidden: false };
  const s = startSenses({ emit: () => {}, getMode: () => 'idle' });
  assert.equal(await s.enableMotion(), false);
  globalThis.DeviceMotionEvent = { requestPermission: () => Promise.reject(new Error('denied')) };
  assert.equal(await s.enableMotion(), false);
  delete globalThis.DeviceMotionEvent; delete globalThis.window; delete globalThis.document;
});

test('visibility: hidden ≥ 10 s → left then returned', () => {
  const listeners = {}, got = [];
  let t = 0;
  globalThis.window = { addEventListener: (k, f) => { listeners[k] = f; } };
  globalThis.document = { addEventListener: (k, f) => { listeners[k] = f; }, hidden: false };
  startSenses({ emit: (e) => got.push(e), getMode: () => 'idle', now: () => t });
  document.hidden = true; listeners.visibilitychange();
  t = 4000; document.hidden = false; listeners.visibilitychange();
  document.hidden = true; listeners.visibilitychange();
  t = 15000; document.hidden = false; listeners.visibilitychange();
  assert.deepEqual(got.map((e) => e.type), ['left', 'left', 'returned']);
  assert.equal(got[2].ms, 11000);
  delete globalThis.window; delete globalThis.document;
});

test('taps: repeated taps on the same spot keep the first region (she moves while you pat her)', () => {
  const taps = createTaps(), out = [];
  [['hair', 0], ['eyes', 300], ['eyes', 600], ['forehead', 900]].forEach(([region, t]) => { taps.down(1, 100, 100, t, region); out.push(...taps.up(1, t + 80)); });
  assert.deepEqual(out.map((e) => e.type), ['tap:hair', 'tap:hair', 'tap:hair', 'pat']);
  taps.down(1, 300, 300, 1500, 'cheek');
  assert.deepEqual(taps.up(1, 1580).map((e) => e.type), ['tap:cheek'], 'a different spot gets its own region');
});
