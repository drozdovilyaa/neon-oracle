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

test('taps: 800 ms hold → longPress; moved → input', () => {
  const taps = createTaps();
  assert.deepEqual(tap(taps, 'cheek', 0, 800), [{ type: 'longPress', region: 'cheek' }]);
  taps.down(2, 100, 100, 5000, 'cheek'); taps.move(2, 140, 100, 5050);
  assert.deepEqual(taps.up(2, 5100), [{ type: 'input' }]);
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
  assert.deepEqual(got.map((e) => e.type), ['left', 'back', 'left', 'back', 'returned']);
  assert.equal(got[4].ms, 11000);
  delete globalThis.window; delete globalThis.document;
});

test('taps: repeated taps on the same spot keep the first region (she moves while you pat her)', () => {
  const taps = createTaps(), out = [];
  [['hair', 0], ['eyes', 300], ['eyes', 600], ['forehead', 900]].forEach(([region, t]) => { taps.down(1, 100, 100, t, region); out.push(...taps.up(1, t + 80)); });
  assert.deepEqual(out.map((e) => e.type), ['tap:hair', 'tap:hair', 'tap:hair', 'pat']);
  taps.down(1, 300, 300, 1500, 'cheek');
  assert.deepEqual(taps.up(1, 1580).map((e) => e.type), ['tap:cheek'], 'a different spot gets its own region');
});

/* ---- stage 2 ---- */
const stroke = (taps, every, xs = [140, 100, 140, 100]) => {
  taps.down(9, 100, 300, 0, 'body');
  xs.forEach((x, i) => taps.move(9, x, 300, (i + 1) * every));
  return taps.up(9, xs.length * every + 10);
};
test('fast back-and-forth on her is a rub', () => {
  assert.deepEqual(stroke(createTaps(), 30), [{ type: 'rub' }]);
});
test('slow side-to-side is a stroke', () => {
  assert.deepEqual(stroke(createTaps(), 150), [{ type: 'stroke' }]);
});
test('a plain swipe across her is input; small fast jitter is not a rub', () => {
  assert.deepEqual(stroke(createTaps(), 30, [150, 200, 250, 300]), [{ type: 'input' }]);
  assert.deepEqual(stroke(createTaps(), 20, [114, 104, 114, 104, 114, 130]), [{ type: 'input' }]);
});
test('holding on her eyes 4 s is coverEyes; on her cheek it is longPress', () => {
  const taps = createTaps();
  taps.down(1, 50, 50, 0, 'eyes'); assert.deepEqual(taps.up(1, 4000), [{ type: 'coverEyes', region: 'eyes' }]);
  taps.down(2, 300, 300, 10000, 'cheek'); assert.deepEqual(taps.up(2, 14000), [{ type: 'longPress', region: 'cheek' }]);
  taps.down(3, 50, 50, 20000, 'eyes'); assert.deepEqual(taps.up(3, 21000), [{ type: 'longPress', region: 'eyes' }]);
});

// a fake browser for startSenses: listeners, DOM stubs, fake media streams
function fakeBrowser() {
  const listeners = {};
  globalThis.window = { addEventListener: (k, f) => { listeners[k] = f; } };
  globalThis.document = {
    addEventListener: (k, f) => { listeners[k] = f; }, hidden: false,
    body: { appendChild() {} },
    createElement: (tag) => tag === 'canvas'
      ? { getContext: () => ({ drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(64 * 48 * 4) }) }) }
      : { play: () => Promise.resolve(), setAttribute() {}, remove() {}, style: {}, readyState: 0 },
  };
  const made = [];
  const stream = (kinds) => {
    const trs = kinds.map((kind) => { const tr = { kind, enabled: true, stopped: false, stop() { this.stopped = true; } }; made.push(tr); return tr; });
    return { getTracks: () => trs, getVideoTracks: () => trs.filter((t) => t.kind === 'video'), getAudioTracks: () => trs.filter((t) => t.kind === 'audio') };
  };
  let calls = 0, ok = true; const asked = [];
  const getUserMedia = (c) => {
    calls++; asked.push(c);
    return ok ? Promise.resolve(stream([c.video && 'video', c.audio && 'audio'].filter(Boolean))) : Promise.reject(new Error('denied'));
  };
  const ticks = [];
  const audio = { createAnalyser: () => ({ fftSize: 0, getFloatTimeDomainData() {} }), createMediaStreamSource: () => ({ connect() {}, disconnect() {} }) };
  return { listeners, made, asked, getUserMedia, audio, ticks, setInterval: (f) => { ticks.push(f); return 1; },
    get calls() { return calls; }, set ok(v) { ok = v; },
    done() { delete globalThis.window; delete globalThis.document; } };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

test('enableMedia without mediaDevices returns false/false and can retry later', async () => {
  const b = fakeBrowser();
  let gum;
  const s = startSenses({ emit() {}, getMode: () => 'idle', getUserMedia: () => gum, audioContext: () => b.audio, setInterval: b.setInterval });
  assert.deepEqual(await s.enableMedia(), { mic: false, cam: false });
  b.ok = false; gum = b.getUserMedia;
  assert.deepEqual(await s.enableMedia(), { mic: false, cam: false });
  b.ok = true;
  assert.deepEqual(await s.enableMedia(), { mic: true, cam: true });
  assert.deepEqual(s.available(), { motion: false, cam: true, mic: true });
  assert.equal(b.ticks.length, 1, 'one sampler');
  await s.enableMedia(); assert.equal(b.ticks.length, 1, 'still one sampler');
  b.done();
});
test('tracks stop outside live modes and come back', async () => {
  const b = fakeBrowser();
  let mode = 'idle';
  const s = startSenses({ emit() {}, getMode: () => mode, getUserMedia: () => b.getUserMedia, audioContext: () => b.audio, setInterval: b.setInterval });
  await s.enableMedia();
  const first = [...b.made], callsBefore = b.calls;
  mode = 'busy'; b.ticks[0](); await flush();
  assert.ok(first.every((t) => t.stopped), 'tracks stopped');
  assert.deepEqual(s.available(), { motion: false, cam: false, mic: false });
  b.ticks[0](); await flush(); assert.equal(b.calls, callsBefore, 'not re-acquired while busy');
  mode = 'idle'; b.ticks[0](); await flush(); await flush();
  assert.equal(b.calls, callsBefore + 1, 're-acquired cam and mic once, in one request');
  b.ticks[0](); await flush(); assert.equal(b.calls, callsBefore + 1);
  assert.deepEqual(s.available(), { motion: false, cam: true, mic: true });
  b.done();
});
test('only granted kinds come back', async () => {
  const b = fakeBrowser();
  let mode = 'idle';
  const gum = (c) => (c.audio ? Promise.reject(new Error('no mic')) : b.getUserMedia(c));
  const s = startSenses({ emit() {}, getMode: () => mode, getUserMedia: () => gum, audioContext: () => b.audio, setInterval: b.setInterval });
  assert.deepEqual(await s.enableMedia(), { mic: false, cam: true });
  mode = 'busy'; b.ticks[0](); await flush(); mode = 'idle'; b.ticks[0](); await flush(); await flush();
  assert.deepEqual(s.available(), { motion: false, cam: true, mic: false });
  b.done();
});
test('available().motion false until a motion event with data', () => {
  const b = fakeBrowser();
  const s = startSenses({ emit() {}, getMode: () => 'idle', setInterval: b.setInterval });
  assert.equal(s.available().motion, false);
  b.listeners.devicemotion({ acceleration: { x: null }, accelerationIncludingGravity: { x: null } });
  assert.equal(s.available().motion, false);
  b.listeners.devicemotion({ acceleration: { x: 0.1, y: 0, z: 0 } });
  assert.equal(s.available().motion, true);
  b.done();
});

test('a failing re-acquire backs off instead of retrying every sample', async () => {
  const b = fakeBrowser();
  let mode = 'idle', t = 0;
  const s = startSenses({ emit() {}, getMode: () => mode, now: () => t, getUserMedia: () => b.getUserMedia, audioContext: () => b.audio, setInterval: b.setInterval });
  await s.enableMedia();
  mode = 'busy'; b.ticks[0](); await flush();
  b.ok = false; mode = 'idle';
  const before = b.calls;
  for (let i = 0; i < 300; i++) { t += 100; b.ticks[0](); await flush(); } // 30 s of samples
  const tries = (b.calls - before) / 3; // one combined request, then cam and mic apart, per try
  assert.ok(tries >= 1 && tries <= 6, 'tries in 30 s: ' + tries);
  b.ok = true; for (let i = 0; i < 700; i++) { t += 100; b.ticks[0](); await flush(); }
  assert.deepEqual(s.available(), { motion: false, cam: true, mic: true }, 'recovers later');
  b.done();
});

/* ---- real-device bug fixes (2026-12-04) ---- */

test('shake: a vigorous phone shake (~19 m/s²) counts as hard', () => {
  const s = createShake();
  assert.equal(s.feed(0, 19, 0, 0), 'hard');
  assert.equal(createShake().feed(10.5, 0, 0, 0), 'light');
});

test('cam: a hand waving on one side of the frame (never crossing the middle) is a wave', () => {
  const c = createCamDetector(), out = [];
  [0.62, 0.86, 0.62, 0.86, 0.62].forEach((cx, i) => out.push(c.feed(0.4, cx, 0.1, i * 250)));
  assert.ok(out.includes('wave'), out.join());
});
test('cam: a slow drift across the frame or a small jitter is not a wave', () => {
  let c = createCamDetector(), out = [];
  for (let i = 0; i <= 10; i++) out.push(c.feed(0.4, 0.2 + i * 0.06, 0.1, i * 200));
  assert.ok(!out.includes('wave'), 'drift: ' + out.join());
  c = createCamDetector(); out = [];
  for (let i = 0; i < 20; i++) out.push(c.feed(0.4, i % 2 ? 0.46 : 0.54, 0.1, i * 150));
  assert.ok(!out.includes('wave'), 'jitter: ' + out.join());
});

test('enableMedia asks for the camera and the mic in one request (one permission prompt)', async () => {
  const b = fakeBrowser();
  const s = startSenses({ emit() {}, getMode: () => 'idle', getUserMedia: () => b.getUserMedia, audioContext: () => b.audio, setInterval: b.setInterval });
  assert.deepEqual(await s.enableMedia(), { mic: true, cam: true });
  assert.equal(b.calls, 1);
  assert.ok(b.asked[0].video && b.asked[0].audio, JSON.stringify(b.asked[0]));
  b.done();
});
test('the mic is asked for even when the camera is refused', async () => {
  const b = fakeBrowser();
  const gum = (c) => (c.video ? Promise.reject(new Error('no camera')) : b.getUserMedia(c));
  const s = startSenses({ emit() {}, getMode: () => 'idle', getUserMedia: () => gum, audioContext: () => b.audio, setInterval: b.setInterval });
  assert.deepEqual(await s.enableMedia(), { mic: true, cam: false });
  b.done();
});

test('hidden tab: media is released, nothing is sampled, and "back" is emitted on every return', async () => {
  const b = fakeBrowser(), got = [];
  let t = 0;
  const s = startSenses({ emit: (e) => got.push(e.type), getMode: () => 'idle', now: () => t, getUserMedia: () => b.getUserMedia, audioContext: () => b.audio, setInterval: b.setInterval });
  await s.enableMedia();
  const tracks = [...b.made], calls = b.calls;
  document.hidden = true; b.listeners.visibilitychange();
  for (let i = 0; i < 20; i++) { t += 100; b.ticks[0](); await flush(); }
  assert.ok(tracks.every((tr) => tr.stopped), 'camera + mic released while hidden');
  assert.equal(b.calls, calls, 'not re-acquired while hidden');
  b.listeners.devicemotion({ acceleration: { x: 40, y: 0, z: 0 } });
  t = 3000; document.hidden = false; b.listeners.visibilitychange();
  assert.deepEqual(got, ['left', 'back'], 'no sensor events while hidden; back on a short return');
  b.ticks[0](); await flush(); await flush();
  assert.ok(b.calls > calls, 're-acquired after return');
  b.done();
});
