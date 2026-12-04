// Nova's senses: turn the phone's sensors into simple events for mind.js
// ({ type: 'shake:hard' }, { type: 'pose:flat' }, { type: 'returned', ms }, …).
// The detectors are pure (tests/unit/senses.test.mjs); startSenses() wires them to the browser.
// Taps on her are classified by app.js (it knows where she is) through createTaps().

/* ---------------- pure detectors ---------------- */

// acceleration without gravity (m/s²) → 'light' | 'hard', once per gesture; a hard peak right after a light one upgrades
// thresholds from real phones: a firm shake peaks around 18-30 m/s² without gravity, a gentle one around 10
export function createShake({ light = 10, hard = 17, gap = 600 } = {}) {
  let until = -Infinity, sent = 0; // sent: 0 none, 1 light, 2 hard
  return {
    feed(ax, ay, az, t) {
      const m = Math.hypot(ax || 0, ay || 0, az || 0), lvl = m >= hard ? 2 : m >= light ? 1 : 0;
      if (!lvl) return null;
      if (t < until) { if (lvl > sent) { sent = lvl; return 'hard'; } return null; }
      until = t + gap; sent = lvl;
      return lvl === 2 ? 'hard' : 'light';
    },
  };
}

// deviceorientation beta (front-back, -180..180) and gamma (left-right, -90..90) → how the phone lies
export function poseOf(beta, gamma) {
  const b = Math.abs(beta), g = Math.abs(gamma);
  if (b < 20 && g < 20) return 'flat';
  if (b > 160 && g < 25) return 'faceDown';
  if (beta < -60 && beta > -120) return 'upsideDown';
  return 'upright';
}

// a pose counts once it has been held; leaving a held flat / face-down pose is "picked up"
export function createPose({ hold = { flat: 6000, faceDown: 5000, upsideDown: 1500 } } = {}) {
  let pose = null, since = 0, held = null;
  return {
    get pose() { return pose; },
    feed(beta, gamma, t) {
      const p = poseOf(beta, gamma), out = [];
      if (p !== pose) {
        if (held && held !== 'upsideDown' && p === 'upright') out.push('pickedUp');
        pose = p; since = t; held = null;
      }
      if (!held && hold[p] && t - since >= hold[p]) { held = p; out.push('pose:' + p); }
      return out;
    },
  };
}

// a moved pointer's horizontal path → 'rub' (fast back and forth), 'stroke' (slow side to side) or 'input'
export function classifyStroke(xs, ms, { rubLeg = 15, rubSpeed = 0.8, rubTurns = 3, strokeLeg = 30, strokeTurns = 2 } = {}) {
  const legs = []; let dir = 0, leg = 0, path = 0;
  for (let i = 1; i < xs.length; i++) {
    const dx = xs[i] - xs[i - 1]; if (!dx) continue;
    const d = Math.sign(dx);
    if (dir && d !== dir) { legs.push({ dir, len: leg }); leg = 0; }
    dir = d; leg += Math.abs(dx); path += Math.abs(dx);
  }
  if (dir) legs.push({ dir, len: leg });
  const turns = (min) => { const L = legs.filter((l) => l.len >= min); let n = 0; for (let i = 1; i < L.length; i++) if (L[i].dir !== L[i - 1].dir) n++; return n; };
  const speed = path / Math.max(1, ms);
  if (speed >= rubSpeed && turns(rubLeg) >= rubTurns) return 'rub';
  if (speed < rubSpeed && turns(strokeLeg) >= strokeTurns) return 'stroke';
  return 'input';
}

// pointer gestures on her: taps by region, a gentle pat on her hair, three taps on her forehead chip (chip3), tap spam,
// a long press, a 2 s hold, covering her eyes, and strokes (see classifyStroke). Taps on the same spot in quick
// succession keep their first region: she moves when you touch her.
export function createTaps({ patN = 4, patMs = 3000, patTap = 250, spamN = 6, spamMs = 2000, longMs = 700, holdMs = 2000, coverMs = 4000,
  chipN = 3, chipMs = 4000, slop = 12, sameSpot = 40, sameMs = 800 } = {}) {
  const downs = new Map();
  let taps = [], pats = [], chips = [], prev = null;
  return {
    // a finger held still on her eyes: how far along the cover is, 0..1 (the screen darkens with it)
    cover(t) {
      let k = 0;
      for (const d of downs.values()) if (d.region === 'eyes' && !d.moved) k = Math.max(k, Math.min(1, (t - d.t) / coverMs));
      return k;
    },
    down(id, x, y, t, region) {
      if (prev && t - prev.t < sameMs && Math.hypot(x - prev.x, y - prev.y) < sameSpot) region = prev.region;
      downs.set(id, { x, y, t, region, moved: false, xs: [x] }); return [];
    },
    move(id, x, y) { const d = downs.get(id); if (!d) return; d.xs.push(x); if (Math.hypot(x - d.x, y - d.y) > slop) d.moved = true; },
    up(id, t) {
      const d = downs.get(id); downs.delete(id);
      if (!d) return [];
      const dur = t - d.t;
      if (d.moved) return [{ type: classifyStroke(d.xs, dur) }];
      prev = { x: d.x, y: d.y, t, region: d.region };
      if (dur >= coverMs && d.region === 'eyes') return [{ type: 'coverEyes', region: 'eyes' }];
      if (dur >= holdMs && d.region !== 'eyes') return [{ type: 'hold', region: d.region }];
      if (dur >= longMs) return [{ type: 'longPress', region: d.region }];
      taps = taps.filter((x) => t - x < spamMs); taps.push(t);
      if (taps.length >= spamN) { taps = []; pats = []; return [{ type: 'spam' }]; }
      if (d.region === 'hair' && dur < patTap) {
        pats = pats.filter((x) => t - x < patMs); pats.push(t);
        if (pats.length >= patN) { pats = []; return [{ type: 'pat', region: 'hair' }]; }
      }
      if (d.region === 'forehead') {
        chips = chips.filter((x) => t - x < chipMs); chips.push(t);
        if (chips.length >= chipN) { chips = []; return [{ type: 'tap:forehead', region: 'forehead' }, { type: 'chip3' }]; }
      }
      return [{ type: 'tap:' + d.region, region: d.region }];
    },
  };
}

// camera frames → 'dark' once the lens has been covered for holdMs. A phone never sees black through a finger: light
// glows red through it and auto-exposure brightens the picture again within a second or two. What a covered lens
// does give is a flat picture (out of focus, no edges: std of luminance under `flat`) much darker than the room was
// (`drop` of the running baseline); once that starts it lasts while the picture stays flat, however bright the
// exposure climbs. A really black frame counts on its own. Motion in the picture means nothing.
export function createCamDetector({ black = 0.04, flat = 0.05, drop = 0.6, holdMs = 1500 } = {}) {
  let base = null, since = null, sent = false, level = 0;
  return {
    // how sure she is that the lens is covered, 0..1 (the screen darkens with it)
    get level() { return level; },
    feed(lum, t, std = 1) {
      const covering = since !== null && std < flat && lum < (base ?? 1) * 0.9;
      const covered = lum < black || covering || (std < flat && base !== null && lum < base * drop);
      if (!covered) {
        since = null; sent = false; level = 0;
        base = base === null ? lum : base * 0.9 + lum * 0.1;
        return null;
      }
      if (since === null) since = t;
      level = Math.min(1, (t - since) / holdMs);
      if (sent || t - since < holdMs) return null;
      sent = true;
      return 'dark';
    },
  };
}

// grayscale frames (0..255) → mean luminance and its spread (std), share of changed pixels, horizontal centre of the change
export function frameStats(prev, gray, w, h) {
  let sum = 0, sq = 0, n = 0, sx = 0;
  for (let i = 0; i < gray.length; i++) {
    sum += gray[i]; sq += gray[i] * gray[i];
    if (prev && Math.abs(gray[i] - prev[i]) > 25) { n++; sx += i % w; }
  }
  const lum = sum / gray.length / 255, std = Math.sqrt(Math.max(0, sq / gray.length / 65025 - lum * lum));
  return { lum, std, energy: n / (w * h), cx: n ? (sx / n + 0.5) / w : null };
}

/* ---------------- browser wiring ---------------- */

const defaultGUM = () => (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia
  ? (c) => navigator.mediaDevices.getUserMedia(c) : null);

export function startSenses({ emit, getMode, now = () => performance.now(),
  getUserMedia = defaultGUM, setInterval: setIntervalFn = (f, ms) => setInterval(f, ms) }) {
  const values = { acc: 0, beta: null, gamma: null, pose: null, lum: null, std: null, cover: 0, motion: false, cam: false };
  const shake = createShake(), pose = createPose(), cam = createCamDetector();
  // hidden tab: nothing is sensed (and the camera is released) until it is visible again
  const live = () => { const m = getMode(); return !document.hidden && (m === 'dream' || m === 'idle'); };
  let motionSeen = false;

  // leaving the app
  let hiddenAt = null;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = now(); emit({ type: 'left' }); return; }
    if (hiddenAt === null) return;
    const ms = now() - hiddenAt; hiddenAt = null;
    emit({ type: 'back', ms });
    if (ms >= 5000) emit({ type: 'returned', ms });
  });

  // motion + how the phone lies
  const grav = { x: 0, y: 0, z: 0 };
  function onMotion(e) {
    if (document.hidden) return;
    let a = e.acceleration;
    if (!a || a.x == null) { // no gravity-free reading: subtract a low-passed gravity estimate
      const g = e.accelerationIncludingGravity; if (!g || g.x == null) return;
      grav.x = 0.8 * grav.x + 0.2 * g.x; grav.y = 0.8 * grav.y + 0.2 * g.y; grav.z = 0.8 * grav.z + 0.2 * g.z;
      a = { x: g.x - grav.x, y: g.y - grav.y, z: g.z - grav.z };
    }
    motionSeen = true;
    values.acc = Math.hypot(a.x, a.y, a.z);
    const s = shake.feed(a.x, a.y, a.z, now());
    if (s) emit({ type: 'shake:' + s });
  }
  function onOrientation(e) {
    if (document.hidden) return;
    if (e.beta == null || e.gamma == null) return;
    values.beta = e.beta; values.gamma = e.gamma;
    for (const type of pose.feed(e.beta, e.gamma, now())) emit({ type });
    values.pose = pose.pose;
  }
  let motionOn = false;
  async function enableMotion() {
    try {
      if (typeof DeviceMotionEvent === 'undefined') return false;
      if (typeof DeviceMotionEvent.requestPermission === 'function' && (await DeviceMotionEvent.requestPermission()) !== 'granted') return false;
      if (!motionOn) { motionOn = true; window.addEventListener('devicemotion', onMotion); window.addEventListener('deviceorientation', onOrientation); }
      values.motion = true;
      return true;
    } catch (e) { return false; }
  }
  // listen anyway: Android and desktop emulators deliver events without asking
  window.addEventListener('devicemotion', (e) => { if (!motionOn) onMotion(e); });
  window.addEventListener('deviceorientation', (e) => { if (!motionOn) onOrientation(e); });

  // camera: sampled ten times a second, only while she is idle on the home screen. Outside those states the track is
  // stopped (the camera light goes off) and, once granted, re-acquired on return. Only a covered lens counts.
  const CAM = { video: { facingMode: 'user', width: 160, height: 120 }, audio: false };
  let media = null, granted = false, sampler = null, acquiring = null;
  let retryAt = 0, backoff = 2000; // a failed re-acquire waits 2 s, then 4, 8… up to a minute
  async function acquire() {
    const gum = getUserMedia(); if (!gum || media) return;
    const st = await Promise.resolve().then(() => gum(CAM)).catch(() => null);
    if (st) {
      const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: st });
      video.setAttribute('playsinline', '');
      video.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;';
      document.body.appendChild(video); Promise.resolve(video.play()).catch(() => {});
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 48;
      media = { tracks: st.getTracks(), video, g: cv.getContext('2d', { willReadFrequently: true }) };
    }
    values.cam = !!media;
  }
  function release() {
    if (media) { media.tracks.forEach((tr) => tr.stop()); if (media.video.remove) media.video.remove(); }
    media = null; values.cam = false; values.cover = 0;
  }
  async function enableMedia() {
    if (!getUserMedia()) return { cam: false };
    if (acquiring) await acquiring;
    acquiring = acquire(); await acquiring; acquiring = null;
    granted = granted || values.cam;
    if (!sampler && granted) sampler = setIntervalFn(sampleMedia, 100);
    return { cam: values.cam };
  }
  function sampleMedia() {
    const on = live(), t = now();
    if (!on) { values.cover = 0; if (media) release(); return; }
    if (acquiring) return;
    if (granted && !media) {
      if (t < retryAt) return;
      acquiring = acquire().finally(() => {
        acquiring = null;
        if (media) backoff = 2000; else { retryAt = now() + backoff; backoff = Math.min(60000, backoff * 2); }
      });
      return;
    }
    if (media && media.video.readyState >= 2) {
      media.g.drawImage(media.video, 0, 0, 64, 48);
      const px = media.g.getImageData(0, 0, 64, 48).data, gray = new Uint8Array(64 * 48);
      for (let i = 0; i < gray.length; i++) gray[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) | 0;
      const st = frameStats(null, gray, 64, 48);
      values.lum = st.lum; values.std = st.std;
      const ev = cam.feed(st.lum, t, st.std); values.cover = cam.level; if (ev) emit({ type: ev });
    }
  }

  return {
    enableMotion, enableMedia, stopMedia: release, values,
    // which senses really work right now (the mind uses touch alternatives for the others)
    available: () => ({ motion: motionSeen, cam: values.cam }),
  };
}
