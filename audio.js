/* NEON ORACLE — audio: sfx, synthwave sequencer, oracle voice, mute.
 * Sfx and music are generated with WebAudio. Nova's lines are pre-generated neural-voice clips
 * (voice/*.mp3, Kokoro af_heart) with offline lip-sync tracks; text without a clip stays silent.
 */
(() => {
  'use strict';

  const AC = window.AudioContext || window.webkitAudioContext;
  const STORE_KEY = 'neon-oracle-muted';
  let ctx = null, out = null, sfxBus = null, musicBus = null, comp = null;
  let muted = false;
  try { muted = localStorage.getItem(STORE_KEY) === '1'; } catch (e) { /* storage optional */ }

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function ensure() {
    if (!AC) return null;
    if (!ctx) {
      // iOS 16.4+: play through the ringer/silent switch like a media app
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* optional */ }
      ctx = new AC();
      out = ctx.createGain();
      out.gain.value = muted ? 0 : 1;
      out.connect(ctx.destination);
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 4;
      comp.connect(out);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(comp);
      musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(comp);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /* ---------------- sfx ---------------- */
  function tone(freq, dur, type = 'square', vol = 0.03) {
    if (!ensure()) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  let noiseBuf = null;
  function noise() {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; return s;
  }

  // deep cinematic hit for the reveal
  function boom() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(28, t + 1.4);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    o.connect(g).connect(sfxBus); o.start(t); o.stop(t + 1.9);
    const n = noise(), f = ctx.createBiquadFilter(), ng = ctx.createGain();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3000, t);
    f.frequency.exponentialRampToValueAtTime(80, t + 1.2);
    ng.gain.setValueAtTime(0.5, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    n.connect(f).connect(ng).connect(sfxBus); n.start(t); n.stop(t + 1.4);
    // reverse-ish shimmer
    [72, 76, 79, 84].forEach((m, i) => {
      const so = ctx.createOscillator(), sg = ctx.createGain();
      so.type = 'triangle'; so.frequency.value = mtof(m);
      sg.gain.setValueAtTime(0.0001, t);
      sg.gain.exponentialRampToValueAtTime(0.04, t + 0.05 + i * 0.03);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      so.connect(sg).connect(sfxBus); so.start(t); so.stop(t + 2.3);
    });
  }

  // rising power-up sweep for connecting to the oracle
  function powerUp() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(880, t + 0.9);
    f.type = 'lowpass'; f.Q.value = 8;
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(5000, t + 0.9);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    o.connect(f).connect(g).connect(sfxBus); o.start(t); o.stop(t + 1.2);
    [76, 83, 88].forEach((m, i) => tone(mtof(m), 0.5, 'triangle', 0.04 * (1 - i * 0.2)));
  }

  // glitchy failure sound
  function fail() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.7);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    o.connect(g).connect(sfxBus); o.start(t); o.stop(t + 0.85);
  }

  // rising golden fanfare for legendary prophecies
  function fanfare() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    [60, 64, 67, 72, 76, 79, 84, 88].forEach((m, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = mtof(m);
      const s = t + i * 0.09;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.06, s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 1.6);
      o.connect(g).connect(sfxBus); o.start(s); o.stop(s + 1.7);
    });
  }

  /* ---------------- synthwave sequencer ---------------- */
  const BPM = 92;
  const STEP = 60 / BPM / 4; // 16th note
  // Am – F – C – G
  const CHORDS = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]];
  const ROOTS = [33, 29, 36, 31];
  const ARP = [0, 1, 2, 3, 2, 1, 0, 3];
  let seqTimer = 0, step = 0, nextT = 0, mode = 'off', delay = null;

  function voice(type, freq, t, dur, vol, cutoff, q = 1) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t); f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g);
    o.start(t); o.stop(t + dur + 0.02);
    return g;
  }

  function kick(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g).connect(musicBus); o.start(t); o.stop(t + 0.35);
  }

  function hat(t) {
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(f).connect(g).connect(musicBus); n.start(t); n.stop(t + 0.06);
  }

  function padChord(chord, t, dur) {
    chord.forEach((m) => {
      [-7, 7].forEach((det) => {
        const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
        f.type = 'lowpass'; f.frequency.value = 900;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.018, t + 0.6);
        g.gain.setValueAtTime(0.018, t + dur - 0.4);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(f).connect(g).connect(musicBus);
        o.start(t); o.stop(t + dur + 0.05);
      });
    });
  }

  function schedule() {
    while (nextT < ctx.currentTime + 0.15) {
      const bar = Math.floor(step / 16) % 4, s = step % 16;
      const chord = CHORDS[bar];
      if (s === 0) padChord(chord, nextT, STEP * 16);
      // pulsing bass on 8ths
      if (s % 2 === 0) voice('sawtooth', mtof(ROOTS[bar] + (s % 4 === 2 ? 12 : 0)), nextT, STEP * 1.8, 0.09, 380, 4).connect(musicBus);
      // arpeggio on 16ths, through the echo
      const idx = ARP[s % 8], m = idx === 3 ? chord[0] + 12 : chord[idx];
      const g = voice('square', mtof(m + 12), nextT, STEP * 0.9, mode === 'trance' ? 0.022 : 0.03, 2400);
      g.connect(musicBus); g.connect(delay.input);
      if (mode === 'result') {
        if (s % 4 === 0) kick(nextT);
        if (s % 4 === 2) hat(nextT);
      }
      nextT += STEP; step++;
    }
  }

  function makeDelay() {
    const input = ctx.createGain(), d = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain(), f = ctx.createBiquadFilter();
    d.delayTime.value = STEP * 3; fb.gain.value = 0.38; wet.gain.value = 0.5;
    f.type = 'lowpass'; f.frequency.value = 2000;
    input.connect(d); d.connect(f).connect(fb).connect(d); f.connect(wet).connect(musicBus);
    return { input };
  }

  const music = {
    start(m = 'trance') {
      if (!ensure()) return;
      if (!delay) delay = makeDelay();
      mode = m;
      const t = ctx.currentTime;
      musicBus.gain.cancelScheduledValues(t);
      musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), t);
      musicBus.gain.exponentialRampToValueAtTime(0.9, t + 2.5);
      if (!seqTimer) {
        step = 0; nextT = t + 0.05;
        seqTimer = setInterval(schedule, 25);
      }
    },
    setMode(m) { mode = m; },
    duck(on) {
      if (!ctx || !seqTimer) return;
      const t = ctx.currentTime;
      musicBus.gain.cancelScheduledValues(t);
      musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), t);
      musicBus.gain.exponentialRampToValueAtTime(on ? 0.3 : 0.9, t + 0.4);
    },
    stop(fadeSec = 1.2) {
      if (!ctx || !seqTimer) return;
      const t = ctx.currentTime;
      musicBus.gain.cancelScheduledValues(t);
      musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), t);
      musicBus.gain.exponentialRampToValueAtTime(0.0001, t + fadeSec);
      const timer = seqTimer;
      seqTimer = 0;
      setTimeout(() => clearInterval(timer), fadeSec * 1000);
      mode = 'off';
    },
  };

  /* ---------------- oracle voice ---------------- */
  const hooks = { speech() {}, word() {}, level() {} };

  /* pre-generated clips: voice/lines.json maps normalised text → clip id */
  const norm = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
  let clipIds = null; const clipData = new Map(), clipBuf = new Map(), clipHave = new Set(); // clipHave: bytes in memory
  const manifest = fetch('voice/lines.json?v=7').then((r) => r.json()).then((m) => { clipIds = m; }).catch(() => { clipIds = {}; });
  // lip-sync tracks made offline from each clip (30 fps of aa/ih/ou/ee/oh mouth shapes, digits 0-9)
  let visemes = null;
  const visemesP = fetch('voice/visemes.json?v=5').then((r) => r.json()).then((v) => { visemes = v; }).catch(() => {});
  const manifestReady = Promise.all([manifest, visemesP]).then(() => {});
  function visemeAt(id, sec) {
    const tr = visemes && visemes.clips[id]; if (!tr) return null;
    const i = Math.floor(sec * visemes.fps) * 5; if (i < 0 || i + 5 > tr.length) return null;
    const o = {}; visemes.keys.forEach((k, j) => { o[k] = (tr.charCodeAt(i + j) - 48) / 9; }); return o;
  }
  const clipFor = (text) => clipIds && clipIds[norm(text)];
  const CLIP_TIMEOUT_MS = 12000;
  function fetchClip(id) {
    if (!clipData.has(id)) {
      // a request that hangs counts as failed after 12 s, so it never holds up the clips behind it
      const ac = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ac && setTimeout(() => ac.abort(), CLIP_TIMEOUT_MS);
      const p = fetch(`voice/${id}.mp3?v=2`, ac ? { signal: ac.signal } : undefined)
        .then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); })
        .finally(() => clearTimeout(timer));
      clipData.set(id, p);
      p.then(() => clipHave.add(id), () => clipData.delete(id)); // a failed fetch may be tried again later
    }
    return clipData.get(id);
  }
  function decodeClip(id) {
    if (!clipBuf.has(id)) {
      clipBuf.set(id, fetchClip(id).then((ab) => new Promise((res, rej) => ctx.decodeAudioData(ab.slice(0), res, rej))));
      clipBuf.get(id).catch(() => clipBuf.delete(id));
    }
    return clipBuf.get(id);
  }
  const hasClip = (text) => { const id = clipFor(text); return !!id && clipHave.has(id); };
  // fetch one clip now, ahead of the queue (the prophecy, as soon as the scan has chosen it)
  const want = (text) => { manifest.then(() => { const id = clipFor(text); if (id) fetchClip(id).catch(() => {}); }); };
  // the starter pack: up to 3 clips at once; resolves when every one has arrived or failed
  let preloaded = Promise.resolve();
  function preload(texts, onProgress) {
    preloaded = manifest.then(() => new Promise((done) => {
      const ids = [...new Set(texts.map(clipFor).filter(Boolean))], total = ids.length;
      let n = 0, i = 0;
      if (!total) { done(); return; }
      const one = () => { if (i >= total) return; fetchClip(ids[i++]).catch(() => {}).then(() => { n++; onProgress && onProgress(n, total); if (n === total) done(); else one(); }); };
      for (let k = 0; k < 3; k++) one();
    }));
    return preloaded;
  }
  // everything else, one at a time in the order given (story order), after the starter pack
  let queue = [], running = false;
  function prefetch(texts) {
    manifest.then(() => { // the app calls this once the loading screen is done, whatever the starter pack did
      queue = [...new Set(texts.map(clipFor).filter(Boolean))].filter((id) => !clipHave.has(id));
      if (running) return; running = true;
      const next = () => { const id = queue.shift(); if (!id) { running = false; return; } (clipHave.has(id) ? Promise.resolve() : fetchClip(id)).catch(() => {}).then(() => setTimeout(next, 30)); };
      next();
    });
  }

  let voiceSrc = null, voiceGain = null, analyser = null, levelBuf = null, levelRaf = 0, playToken = 0;
  function voiceLevel() {
    if (!analyser) return 0;
    analyser.getByteTimeDomainData(levelBuf);
    let sum = 0; for (let i = 0; i < levelBuf.length; i++) { const v = (levelBuf[i] - 128) / 128; sum += v * v; }
    return Math.min(1, Math.sqrt(sum / levelBuf.length) * 6);
  }
  function stopClip() { if (voiceSrc) { try { voiceSrc.stop(); } catch (e) { /* already stopped */ } } }

  // plays a clip; returns false if there is none (or no audio at all)
  function playClip(text, onEnd, { gain = 1, soft = false } = {}) {
    const id = clipFor(text);
    if (!id) return false;
    // not downloaded yet: fetch it now for next time; this time she says it silently (never late)
    if (!clipHave.has(id)) { fetchClip(id).catch(() => {}); return false; }
    if (!ensure() || ctx.state === 'closed') return false;
    if (ctx.state !== 'running') { try { ctx.resume(); } catch (e) { /* optional */ } }
    if (!analyser) {
      voiceGain = ctx.createGain(); analyser = ctx.createAnalyser(); analyser.fftSize = 512;
      levelBuf = new Uint8Array(analyser.fftSize);
      voiceGain.connect(analyser); analyser.connect(comp);
    }
    const token = ++playToken;
    stopClip();
    decodeClip(id).then((buf) => {
      if (token !== playToken || muted) { onEnd && onEnd(); return; }
      const src = ctx.createBufferSource(); src.buffer = buf; src.connect(voiceGain);
      voiceGain.gain.value = gain;
      voiceSrc = src;
      if (!soft) music.duck(true);
      hooks.speech(true);
      let last = 0, rising = true;
      const startAt = ctx.currentTime + (ctx.outputLatency || ctx.baseLatency || 0); // when it is actually heard
      const tick = () => {
        const l = voiceLevel(); hooks.level(l, visemeAt(id, ctx.currentTime - startAt));
        if (rising && l > 0.35 && l > last) { hooks.word(); rising = false; } else if (l < 0.15) rising = true; // syllable onsets
        last = l; levelRaf = requestAnimationFrame(tick);
      };
      levelRaf = requestAnimationFrame(tick);
      src.onended = () => {
        cancelAnimationFrame(levelRaf); hooks.level(0, null);
        if (voiceSrc === src) voiceSrc = null;
        hooks.speech(false); if (!soft) music.duck(false); onEnd && onEnd();
      };
      src.start();
    }).catch(() => { if (token === playToken && onEnd) onEnd(); });
    return true;
  }

  // Returns true if it will be voiced; false (muted, clip not in yet) → the caller moves her lips silently
  function speak(text) {
    if (muted || !clipIds) return false;
    return playClip(text);
  }
  // one of Nova's lines (mind.js): only if audio is already unlocked, never over other speech.
  // Returns true if it is voiced; onEnd fires when the clip has finished (or was cut). soft: quieter, music not ducked.
  function line(text, onEnd, { soft = false } = {}) {
    if (muted || voiceSrc || !ctx || ctx.state !== 'running') return false;
    return playClip(text, onEnd, soft ? { gain: 0.6, soft: true } : { gain: 0.9 });
  }

  // a memory comes back: a soft two-note bell
  function chime() {
    if (muted || !ensure()) return;
    tone(880, 0.6, 'sine', 0.025);
    setTimeout(() => tone(1320, 0.7, 'sine', 0.018), 120);
  }

  // radio static: tapping her earpiece
  function crackle() {
    if (!ensure()) return;
    const t = ctx.currentTime, n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.8;
    g.gain.setValueAtTime(0.0001, t);
    for (let i = 0; i < 6; i++) g.gain.setValueAtTime(i % 2 ? 0.0001 : 0.06, t + i * 0.04);
    g.gain.setValueAtTime(0.0001, t + 0.25);
    n.connect(f).connect(g).connect(sfxBus); n.start(t); n.stop(t + 0.26);
  }

  // Call from a real tap/click (iOS ignores touchstart and long presses); the app calls it on every early gesture.
  let mediaEl = null;
  function unlock() {
    if (!ensure()) return;
    if (ctx.state !== 'running') {
      try { ctx.resume(); } catch (e) { /* optional */ }
      // classic iOS unlock: start a silent buffer inside the gesture
      try {
        const b = ctx.createBuffer(1, 1, 22050), src = ctx.createBufferSource();
        src.buffer = b; src.connect(ctx.destination); src.start(0);
      } catch (e) { /* optional */ }
      // older iOS: a playing <audio> element switches the session to "playback" (ignores the silent switch)
      if (!navigator.audioSession) {
        try {
          if (!mediaEl) {
            mediaEl = document.createElement('audio');
            mediaEl.setAttribute('playsinline', '');
            mediaEl.loop = true;
            mediaEl.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAAA';
          }
          const pr = mediaEl.play(); if (pr && pr.catch) pr.catch(() => {});
        } catch (e) { /* optional */ }
      }
    }
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem(STORE_KEY, m ? '1' : '0'); } catch (e) { /* storage optional */ }
    if (out) out.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05);
    if (m) { playToken++; stopClip(); }
  }

  window.NeonAudio = {
    unlock, tone, boom, fail, fanfare, powerUp, crackle, chime, music, speak, line,
    hasClip, preload, prefetch, want, manifestReady,
    context: ensure, // the AudioContext (senses.js reads the microphone through it)
    get speaking() { return !!voiceSrc; },
    set onSpeech(fn) { hooks.speech = fn; },
    set onLevel(fn) { hooks.level = fn; },
    set onWord(fn) { hooks.word = fn; },
    stopVoice() { playToken++; stopClip(); },
    get muted() { return muted; },
    setMuted,
  };
})();
