import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createShake, poseOf, createPose, createTaps, createCamDetector, frameStats, startSenses } from '../../senses.js';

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


// feed(lum, t, std): mean luminance and its spread over the frame (0..1), ten frames a second
const cover = (c, frames) => frames.map(([lum, std, t]) => c.feed(lum, t, std)).filter(Boolean);
const run = (from, to, lum, std) => { const out = []; for (let t = from; t < to; t += 100) out.push([typeof lum === 'function' ? lum(t) : lum, std, t]); return out; };
test('cam: a finger on a real phone lens: not black (red glow, auto-exposure brightens it), but flat and much darker → dark in 1.5 s', () => {
  const c = createCamDetector();
  const room = run(0, 3000, 0.45, 0.2); // a lit room
  const finger = run(3000, 6000, (t) => 0.12 + (t - 3000) / 3000 * 0.2, 0.02); // red glow, exposure climbing 0.12 → 0.32
  const got = [...room, ...finger].map(([l, s, t]) => [c.feed(l, t, s), t]).filter(([e]) => e);
  assert.equal(got.length, 1, JSON.stringify(got));
  assert.equal(got[0][0], 'dark');
  assert.ok(got[0][1] >= 4500 && got[0][1] <= 4700, 'about 1.5 s after covering: ' + got[0][1]);
});
test('cam: pitch black → dark, whatever the noise', () => {
  assert.deepEqual(cover(createCamDetector(), run(0, 1600, 0.02, 0.08)), ['dark']);
});
test('cam: once per cover; uncover and cover again → dark again', () => {
  const c = createCamDetector();
  const got = cover(c, [...run(0, 2000, 0.45, 0.2), ...run(2000, 6000, 0.1, 0.02), ...run(6000, 8000, 0.45, 0.2), ...run(8000, 10000, 0.1, 0.02)]);
  assert.deepEqual(got, ['dark', 'dark']);
});
test('cam: no dark for a short cover, a dim but busy room, a plain wall, or flickering people', () => {
  assert.deepEqual(cover(createCamDetector(), [...run(0, 2000, 0.45, 0.2), ...run(2000, 3300, 0.1, 0.02), ...run(3300, 5000, 0.45, 0.2)]), [], 'covered 1.3 s');
  assert.deepEqual(cover(createCamDetector(), run(0, 8000, 0.12, 0.15)), [], 'a dim room with things in it');
  assert.deepEqual(cover(createCamDetector(), run(0, 8000, 0.4, 0.02)), [], 'pointed at a plain wall: flat but not darker');
  assert.deepEqual(cover(createCamDetector(), run(0, 8000, (t) => ((t / 100) % 2 ? 0.2 : 0.6), 0.2)), [], 'people moving, lights flickering');
});
test('frameStats on synthetic frames', () => {
  const w = 8, h = 4, black = new Uint8Array(w * h);
  assert.equal(frameStats(null, black, w, h).lum, 0);
  assert.equal(frameStats(null, black, w, h).std, 0, 'a flat frame has no spread');
  const a = new Uint8Array(w * h), b = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { a[y * w + 1] = 255; b[y * w + 6] = 255; } // a bright column moved right
  const s = frameStats(a, b, w, h);
  assert.ok(s.energy > 0);
  assert.ok(Math.abs(s.std - Math.sqrt(0.125 * 0.875)) < 1e-9, 'one column in eight lit: std ' + s.std);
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

test('visibility: hidden ≥ 5 s → left then returned', () => {
  const listeners = {}, got = [];
  let t = 0;
  globalThis.window = { addEventListener: (k, f) => { listeners[k] = f; } };
  globalThis.document = { addEventListener: (k, f) => { listeners[k] = f; }, hidden: false };
  startSenses({ emit: (e) => got.push(e), getMode: () => 'idle', now: () => t });
  document.hidden = true; listeners.visibilitychange();
  t = 4000; document.hidden = false; listeners.visibilitychange();
  document.hidden = true; listeners.visibilitychange();
  t = 9000; document.hidden = false; listeners.visibilitychange();
  assert.deepEqual(got.map((e) => e.type), ['left', 'back', 'left', 'back', 'returned']);
  assert.equal(got[4].ms, 5000);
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
test('holding on her eyes 4 s is coverEyes; on her cheek it is hold', () => {
  const taps = createTaps();
  taps.down(1, 50, 50, 0, 'eyes'); assert.deepEqual(taps.up(1, 4000), [{ type: 'coverEyes', region: 'eyes' }]);
  taps.down(2, 300, 300, 10000, 'cheek'); assert.deepEqual(taps.up(2, 14000), [{ type: 'hold', region: 'cheek' }]);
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

test('enableMedia without mediaDevices returns cam false and can retry later', async () => {
  const b = fakeBrowser();
  let gum;
  const s = startSenses({ emit() {}, getMode: () => 'idle', getUserMedia: () => gum, audioContext: () => b.audio, setInterval: b.setInterval });
  assert.deepEqual(await s.enableMedia(), { cam: false });
  b.ok = false; gum = b.getUserMedia;
  assert.deepEqual(await s.enableMedia(), { cam: false });
  b.ok = true;
  assert.deepEqual(await s.enableMedia(), { cam: true });
  assert.deepEqual(s.available(), { motion: false, cam: true });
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
  assert.deepEqual(s.available(), { motion: false, cam: false });
  b.ticks[0](); await flush(); assert.equal(b.calls, callsBefore, 'not re-acquired while busy');
  mode = 'idle'; b.ticks[0](); await flush(); await flush();
  assert.equal(b.calls, callsBefore + 1, 're-acquired the camera once');
  b.ticks[0](); await flush(); assert.equal(b.calls, callsBefore + 1);
  assert.deepEqual(s.available(), { motion: false, cam: true });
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
  const tries = b.calls - before; // one camera request per try
  assert.ok(tries >= 1 && tries <= 6, 'tries in 30 s: ' + tries);
  b.ok = true; for (let i = 0; i < 700; i++) { t += 100; b.ticks[0](); await flush(); }
  assert.deepEqual(s.available(), { motion: false, cam: true }, 'recovers later');
  b.done();
});

/* ---- real-device bug fixes (2026-12-04) ---- */

test('shake: a vigorous phone shake (~19 m/s²) counts as hard', () => {
  const s = createShake();
  assert.equal(s.feed(0, 19, 0, 0), 'hard');
  assert.equal(createShake().feed(10.5, 0, 0, 0), 'light');
});


test('enableMedia asks for the camera only, never the microphone', async () => {
  const b = fakeBrowser();
  const s = startSenses({ emit() {}, getMode: () => 'idle', getUserMedia: () => b.getUserMedia, audioContext: () => b.audio, setInterval: b.setInterval });
  assert.deepEqual(await s.enableMedia(), { cam: true });
  assert.equal(b.calls, 1);
  assert.ok(b.asked[0].video && !b.asked[0].audio, JSON.stringify(b.asked[0]));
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
  assert.ok(tracks.every((tr) => tr.stopped), 'camera released while hidden');
  assert.equal(b.calls, calls, 'not re-acquired while hidden');
  b.listeners.devicemotion({ acceleration: { x: 40, y: 0, z: 0 } });
  t = 3000; document.hidden = false; b.listeners.visibilitychange();
  assert.deepEqual(got, ['left', 'back'], 'no sensor events while hidden; back on a short return');
  b.ticks[0](); await flush(); await flush();
  assert.ok(b.calls > calls, 're-acquired after return');
  b.done();
});

/* ---- chapters (2026-12-04): chip3, hold ---- */
test('three forehead taps within 4 s emit chip3', () => {
  const taps = createTaps(), out = [];
  for (const t of [0, 1500, 3000]) { taps.down(1, 100 + t / 10, 50, t, 'forehead'); out.push(...taps.up(1, t + 80)); }
  assert.deepEqual(out.map((e) => e.type), ['tap:forehead', 'tap:forehead', 'tap:forehead', 'chip3']);
});
test('three forehead taps over 5 s do not', () => {
  const taps = createTaps(), out = [];
  for (const t of [0, 2500, 5000]) { taps.down(1, 100 + t / 10, 50, t, 'forehead'); out.push(...taps.up(1, t + 80)); }
  assert.ok(!out.some((e) => e.type === 'chip3'), out.map((e) => e.type).join());
});
test('hold 2 s on cheek → hold, 1 s → longPress, 4 s on eyes → coverEyes', () => {
  const taps = createTaps();
  taps.down(1, 300, 300, 0, 'cheek'); assert.deepEqual(taps.up(1, 2000), [{ type: 'hold', region: 'cheek' }]);
  taps.down(2, 300, 300, 10000, 'cheek'); assert.deepEqual(taps.up(2, 11000), [{ type: 'longPress', region: 'cheek' }]);
  taps.down(3, 50, 50, 20000, 'eyes'); assert.deepEqual(taps.up(3, 24000), [{ type: 'coverEyes', region: 'eyes' }]);
  taps.down(4, 50, 50, 30000, 'eyes'); assert.deepEqual(taps.up(4, 32500), [{ type: 'longPress', region: 'eyes' }]);
});

// feedback while you cover: the screen darkens as she becomes sure (spec: covering → the picture gets darker too)
test('cam level: 0 open, climbs to 1 over the 1.5 s of covering, stays 1 while covered, 0 when uncovered', () => {
  const c = createCamDetector();
  for (const [l, s, t] of run(0, 2000, 0.45, 0.2)) c.feed(l, t, s);
  assert.equal(c.level, 0);
  c.feed(0.1, 2000, 0.02); c.feed(0.1, 2750, 0.02);
  assert.ok(Math.abs(c.level - 0.5) < 1e-9, 'half way: ' + c.level);
  c.feed(0.1, 3500, 0.02); assert.equal(c.level, 1);
  c.feed(0.2, 6000, 0.02); assert.equal(c.level, 1, 'still covered');
  c.feed(0.45, 6100, 0.2); assert.equal(c.level, 0);
});
test('taps.cover: a finger held still on her eyes darkens over the 4 s it takes; anywhere else, moved or lifted: 0', () => {
  const taps = createTaps();
  assert.equal(taps.cover(0), 0);
  taps.down(1, 100, 100, 0, 'eyes');
  assert.equal(taps.cover(2000), 0.5);
  assert.equal(taps.cover(5000), 1);
  taps.up(1, 5000); assert.equal(taps.cover(5000), 0, 'lifted');
  taps.down(2, 100, 100, 6000, 'hair'); assert.equal(taps.cover(8000), 0, 'not her eyes'); taps.up(2, 8000);
  taps.down(3, 100, 100, 9000, 'eyes'); taps.move(3, 160, 100); assert.equal(taps.cover(11000), 0, 'moved: a stroke, not a cover');
});
