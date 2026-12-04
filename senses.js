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

// pointer gestures on her: taps by region, a gentle pat on her hair, tap spam, a long press, covering her eyes,
// and strokes (see classifyStroke). Taps on the same spot in quick succession keep their first region: she moves
// when you touch her.
export function createTaps({ patN = 4, patMs = 3000, patTap = 250, spamN = 6, spamMs = 2000, longMs = 700, coverMs = 4000, slop = 12, sameSpot = 40, sameMs = 800 } = {}) {
  const downs = new Map();
  let taps = [], pats = [], prev = null;
  return {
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
      if (dur >= longMs) return [{ type: 'longPress', region: d.region }];
      taps = taps.filter((x) => t - x < spamMs); taps.push(t);
      if (taps.length >= spamN) { taps = []; pats = []; return [{ type: 'spam' }]; }
      if (d.region === 'hair' && dur < patTap) {
        pats = pats.filter((x) => t - x < patMs); pats.push(t);
        if (pats.length >= patN) { pats = []; return [{ type: 'pat', region: 'hair' }]; }
      }
      return [{ type: 'tap:' + d.region, region: d.region }];
    },
  };
}

// microphone loudness (RMS 0..1 per frame) → 'loud' | 'speaking'; her own voice is ignored
export function createVoiceMeter({ loud = 0.3, voice = 0.04, need = 3000, window = 5000, cooldown = 4000 } = {}) {
  let voiced = [], prevT = null;
  const last = { loud: -Infinity, speaking: -Infinity };
  const fire = (k, t) => { if (t - last[k] < cooldown) return null; last[k] = t; return k; };
  return {
    feed(rms, t, herVoiceOn) {
      const dt = prevT === null ? 100 : Math.min(200, t - prevT); prevT = t;
      if (herVoiceOn) { voiced = []; return null; }
      if (rms >= loud) return fire('loud', t);
      voiced = voiced.filter((f) => t - f.t < window);
      if (rms >= voice) voiced.push({ t, dt });
      if (voiced.reduce((s, f) => s + f.dt, 0) >= need) { voiced = []; return fire('speaking', t); }
      return null;
    },
  };
}

// camera frame stats → 'dark' (lens covered) | 'wave' (motion swinging left-right).
// A wave is the centre of motion turning back and forth (≥ swing of the frame each way) twice within waveMs,
// anywhere in the frame: a hand waved beside your face never crosses the middle.
export function createCamDetector({ dark = 0.06, darkMs = 4000, waveMs = 2000, swing = 0.12, energy: minE = 0.02, cooldown = 4000 } = {}) {
  let darkSince = null, darkSent = false, dir = 0, lo = null, hi = null, ext = null, turns = [];
  const last = { dark: -Infinity, wave: -Infinity };
  const fire = (k, t) => { if (t - last[k] < cooldown) return null; last[k] = t; return k; };
  return {
    feed(lum, cx, energy, t) {
      if (lum < dark) {
        if (darkSince === null) darkSince = t;
        if (!darkSent && t - darkSince >= darkMs) { darkSent = true; return fire('dark', t); }
        return null;
      }
      darkSince = null; darkSent = false;
      if (cx === null || energy <= minE) return null;
      if (!dir) { // no direction yet: wait for the first swing
        lo = lo === null ? cx : Math.min(lo, cx); hi = hi === null ? cx : Math.max(hi, cx);
        if (hi - lo >= swing) { dir = cx === hi ? 1 : -1; ext = cx; }
        return null;
      }
      if (dir * (cx - ext) > 0) ext = cx; // still moving the same way
      else if (Math.abs(cx - ext) >= swing) { dir = -dir; ext = cx; turns.push(t); } // turned back
      turns = turns.filter((x) => t - x <= waveMs);
      if (turns.length >= 2) { turns = []; dir = 0; lo = hi = null; return fire('wave', t); }
      return null;
    },
  };
}

// grayscale frames (0..255) → mean luminance, share of changed pixels, horizontal centre of the change
export function frameStats(prev, gray, w, h) {
  let sum = 0, n = 0, sx = 0;
  for (let i = 0; i < gray.length; i++) {
    sum += gray[i];
    if (prev && Math.abs(gray[i] - prev[i]) > 25) { n++; sx += i % w; }
  }
  return { lum: sum / gray.length / 255, energy: n / (w * h), cx: n ? (sx / n + 0.5) / w : null };
}

/* ---------------- browser wiring ---------------- */

const defaultGUM = () => (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia
  ? (c) => navigator.mediaDevices.getUserMedia(c) : null);

export function startSenses({ emit, getMode, now = () => performance.now(), audioContext = () => null,
  getUserMedia = defaultGUM, setInterval: setIntervalFn = (f, ms) => setInterval(f, ms) }) {
  const values = { acc: 0, beta: null, gamma: null, pose: null, lum: null, energy: 0, cx: null, rms: 0, motion: false, mic: false, cam: false };
  const shake = createShake(), pose = createPose(), voice = createVoiceMeter(), cam = createCamDetector();
  // hidden tab: nothing is sensed (and the camera + mic are released) until it is visible again
  const live = () => { const m = getMode(); return !document.hidden && (m === 'dream' || m === 'idle'); };
  let herVoice = false, motionSeen = false;

  // leaving the app
  let hiddenAt = null;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = now(); emit({ type: 'left' }); return; }
    if (hiddenAt === null) return;
    const ms = now() - hiddenAt; hiddenAt = null;
    emit({ type: 'back', ms });
    if (ms >= 10000) emit({ type: 'returned', ms });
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

  // camera + microphone: sampled ten times a second, only while she is idle on the home screen. Outside those
  // states the tracks are stopped (the camera light goes off) and what was granted is re-acquired on return.
  const CAM = { video: { facingMode: 'user', width: 160, height: 120 }, audio: false };
  const MIC = { audio: { echoCancellation: true, noiseSuppression: false }, video: false };
  let media = {}, granted = { cam: false, mic: false }, sampler = null, acquiring = null;
  let retryAt = 0, backoff = 2000; // a failed re-acquire waits 2 s, then 4, 8… up to a minute
  // one combined request first: one permission prompt for both (separate requests lost the mic prompt on phones);
  // when that fails (no camera, or one of them refused) each is asked for on its own
  async function acquire(want) {
    const gum = getUserMedia(); if (!gum) return;
    const get = (c) => Promise.resolve().then(() => gum(c)).catch(() => null);
    const needCam = want.cam && !media.cam, needMic = want.mic && !media.mic;
    let cam = null, mic = null;
    if (needCam && needMic) {
      const both = await get({ video: CAM.video, audio: MIC.audio });
      if (both) { cam = { stream: both, tracks: both.getVideoTracks() }; mic = { stream: both, tracks: both.getAudioTracks() }; }
    }
    if (needCam && !cam) { const st = await get(CAM); if (st) cam = { stream: st, tracks: st.getTracks() }; }
    if (needMic && !mic) { const st = await get(MIC); if (st) mic = { stream: st, tracks: st.getTracks() }; }
    if (cam) {
      const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: cam.stream });
      video.setAttribute('playsinline', '');
      video.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;';
      document.body.appendChild(video); Promise.resolve(video.play()).catch(() => {});
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 48;
      media.cam = { ...cam, video, g: cv.getContext('2d', { willReadFrequently: true }), prev: null };
    }
    if (mic) {
      const ctx = audioContext();
      if (ctx) {
        const an = ctx.createAnalyser(); an.fftSize = 512;
        const src = ctx.createMediaStreamSource(mic.stream); src.connect(an); // never connected to the speakers
        media.mic = { ...mic, src, an, buf: new Float32Array(an.fftSize) };
      } else mic.tracks.forEach((tr) => tr.stop());
    }
    values.cam = !!media.cam; values.mic = !!media.mic;
  }
  function release() {
    for (const m of [media.cam, media.mic]) if (m) m.tracks.forEach((tr) => tr.stop());
    if (media.cam && media.cam.video.remove) media.cam.video.remove();
    if (media.mic && media.mic.src.disconnect) media.mic.src.disconnect();
    media = {}; values.cam = values.mic = false;
  }
  async function enableMedia() {
    if (!getUserMedia()) return { mic: false, cam: false };
    if (acquiring) await acquiring;
    acquiring = acquire({ cam: true, mic: true }); await acquiring; acquiring = null;
    granted = { cam: granted.cam || values.cam, mic: granted.mic || values.mic };
    if (!sampler && (granted.cam || granted.mic)) sampler = setIntervalFn(sampleMedia, 100);
    return { mic: values.mic, cam: values.cam };
  }
  function sampleMedia() {
    const on = live(), t = now();
    if (!on) { if (media.cam || media.mic) release(); return; }
    if (acquiring) return;
    if ((granted.cam && !media.cam) || (granted.mic && !media.mic)) {
      if (t < retryAt) return;
      acquiring = acquire(granted).finally(() => {
        acquiring = null;
        const ok = (!granted.cam || media.cam) && (!granted.mic || media.mic);
        if (ok) backoff = 2000; else { retryAt = now() + backoff; backoff = Math.min(60000, backoff * 2); }
      });
      return;
    }
    if (media.cam && media.cam.video.readyState >= 2) {
      const c = media.cam; c.g.drawImage(c.video, 0, 0, 64, 48);
      const px = c.g.getImageData(0, 0, 64, 48).data, gray = new Uint8Array(64 * 48);
      for (let i = 0; i < gray.length; i++) gray[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) | 0;
      const st = frameStats(c.prev, gray, 64, 48); c.prev = gray;
      Object.assign(values, { lum: st.lum, energy: st.energy, cx: st.cx });
      const ev = cam.feed(st.lum, st.cx, st.energy, t); if (ev) emit({ type: ev });
    }
    if (media.mic) {
      const m = media.mic; m.an.getFloatTimeDomainData(m.buf);
      let s = 0; for (const v of m.buf) s += v * v;
      values.rms = Math.sqrt(s / m.buf.length);
      const ev = voice.feed(values.rms, t, herVoice); if (ev) emit({ type: ev });
    }
  }

  return {
    enableMotion, enableMedia, stopMedia: release, setHerVoice(on) { herVoice = on; }, values,
    // which senses really work right now (the mind uses touch alternatives for the others)
    available: () => ({ motion: motionSeen, cam: values.cam, mic: values.mic }),
  };
}
