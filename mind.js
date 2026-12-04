// Nova's mind: decides *when* she does something; story.js says *what*, the actor (app.js → Nova, the line display,
// audio) does it. Silence is the default: she speaks on her own rarely, reacts to what you do, and her mood shapes
// her resting face. Pure logic — clock, randomness and output are injected (see tests/unit/mind.test.mjs).

const GAP = 12000; // min ms between unprompted lines
const TALK = [45000, 90000]; // small talk at most this often
const STORY_QUIET = 60000, STORY_EVERY = 180000, STORY_STEP_GAP = 1200;
const BODY = [15000, 40000]; // wordless body language
const SPEECH_TIMEOUT = 15000; // the line display normally reports back; never wait longer
const COOLDOWN = 1500, ESCALATE_WINDOW = 20000, SPAM_IGNORE = 8000;
const BASELINE = { affection: 0.3, annoyance: 0, energy: 0.5 }, MOOD_TAU = 60000;
const MOOD_DELTA = {
  pat: { affection: 0.15 }, wave: { affection: 0.15 }, speaking: { affection: 0.05 },
  spam: { annoyance: 0.4 }, 'shake:hard': { annoyance: 0.3 }, 'tap:forehead': { annoyance: 0.1 },
};
// stage 2: memories. What unlocks each one (story.MEMORIES holds the words). `sensor`: the route needs that sense;
// `alt`: a touch route, live only while that sense is unavailable. `window` (stillness) is checked in tick().
const UNLOCK = {
  kai: [{ on: 'pat' }],
  blackout: [{ on: 'shake:hard', n: 3, within: 10000, sensor: 'motion' }, { on: 'rub', n: 2, within: 10000, alt: 'motion' }],
  dark: [{ on: 'dark', sensor: 'cam' }, { on: 'coverEyes', alt: 'cam' }],
  voice: [{ on: 'speaking', sensor: 'mic' }],
  wave: [{ on: 'wave', sensor: 'cam' }, { on: 'stroke', alt: 'cam' }],
  room7: [{ on: 'pose:faceDown', sensor: 'motion' }],
  name: [{ on: 'rescan', minN: 3 }],
  chair: [{ on: 'returned' }],
  ceiling: [{ on: 'pose:flat', sensor: 'motion' }],
};
const STILL = 40000; // memory 1: this long without input after the first wake
const MEMORY_FADE = 2000, ASK_GAP = 1500;
const HINT_AFTER = 25000, HINT_DRY = 120000, HINT_EVERY = 120000;
const BUSY_UNLOCKS = new Set(['returned', 'rescan']); // counted even during the ritual
const LIVE = (m) => m === 'dream' || m === 'idle';
const TAPS = (k) => k.startsWith('tap:') || k === 'pat' || k === 'longPress';
const dayPart = (h) => (h >= 5 && h < 11 ? 'morning' : h < 17 && h >= 11 ? 'day' : h >= 17 && h < 22 ? 'evening' : 'night');

export function createMind({ actor, story, now, rand = Math.random, hour = () => new Date().getHours(), progress = null,
  avail = () => ({ motion: true, cam: true, mic: true }), canAsk = () => true }) {
  const between = ([a, b]) => a + rand() * (b - a);
  const t0 = now();
  const S = {
    mode: 'dream', speaking: false, speakStart: 0, lastSpoke: t0, lastInput: t0, lastStory: -Infinity,
    nextTalk: t0 + between(TALK), nextBody: t0 + between(BODY), tapsIgnoredUntil: -Infinity,
    mood: { ...BASELINE }, lastEvent: null, base: '',
    greeted: false, dryFrom: t0, hintAt: 0, lastHint: -Infinity,
  };
  const lastAt = {}, history = {}, lastVariant = {}, heard = new Set(), hits = {};
  let token = 0, storyQ = null, lastTick = t0;
  // the senses release the mic + camera during a reading: what was live when she left home still counts there
  let liveAvail = null;
  const reachAvail = () => (LIVE(S.mode) || !liveAvail ? avail() : liveAvail);
  const memQ = []; // found memories waiting to be told
  let memSeq = null, askAt = 0; // the memory being told; when to ask for camera + mic

  /* speech: one line at a time; released by the actor's callback or by the timeout */
  function speak(unit, onDone) {
    if (S.speaking || !unit.text) return false;
    S.speaking = true; S.speakStart = now();
    const my = ++token;
    actor.say(unit.text, unit.say || unit.text, (info) => { if (my === token) release(); if (onDone) onDone(info); });
    return true;
  }
  function release() { token++; S.speaking = false; S.lastSpoke = now(); S.nextTalk = S.lastSpoke + between(TALK); }

  // body and face first; the words only if she isn't already talking
  function perform(unit, onDone) {
    if (unit.feel) actor.feel(unit.feel, unit.ms || 2400);
    if (unit.sign) actor.sign(unit.sign);
    if (unit.act) actor.act(unit.act, unit.actData);
    return speak(unit, onDone);
  }

  /* mood → resting face */
  function updateBase() {
    const m = S.mood;
    const [face, amt] = m.annoyance > 0.5 ? ['pout', 0.35] : m.affection > 0.6 ? ['smile', 0.9] : ['smile', S.mode === 'dream' ? 0.55 : 0.85];
    const key = face + amt;
    if (key !== S.base) { S.base = key; actor.base(face, amt); }
  }
  function nudge(key) {
    const d = MOOD_DELTA[key]; if (!d) return;
    for (const k in d) S.mood[k] = Math.max(0, Math.min(1, S.mood[k] + d[k]));
    updateBase();
  }

  /* reactions */
  function react(key) {
    const levels = story.REACTIONS[key]; if (!levels) return;
    const t = now();
    if (t - (lastAt[key] ?? -Infinity) < COOLDOWN) return; // a repeat this fast is the same gesture
    if (TAPS(key) && t < S.tapsIgnoredUntil) return; // sulking
    lastAt[key] = t;
    const recent = (history[key] = (history[key] || []).filter((x) => t - x < ESCALATE_WINDOW));
    const level = levels[Math.min(recent.length, levels.length - 1)];
    recent.push(t);
    let i = Math.floor(rand() * level.length);
    if (level.length > 1 && i === lastVariant[key]) i = (i + 1) % level.length;
    lastVariant[key] = i;
    S.lastEvent = key;
    if (key === 'spam') S.tapsIgnoredUntil = t + SPAM_IGNORE;
    nudge(key);
    perform(memSeq || askAt ? { ...level[i], text: undefined } : level[i]); // a memory has the floor: body only
  }

  /* memories */
  const findMem = (id) => story.MEMORIES.find((m) => m.id === id);
  function checkUnlock(key, ev) {
    if (!progress || !story.MEMORIES) return null;
    const t = now(), a = avail();
    for (const id in UNLOCK) {
      if (!progress.canUnlock(id)) continue;
      for (const r of UNLOCK[id]) {
        if (r.on !== key || (r.alt && a[r.alt]) || (r.minN && !(ev.n >= r.minN))) continue;
        if (r.n && (hits[key] || []).filter((x) => t - x <= r.within).length < r.n) continue;
        return id;
      }
    }
    return null;
  }
  function found(id, force = false) {
    if (!progress || !progress.add(id, force)) return false;
    memQ.push(id); S.dryFrom = now();
    return true;
  }
  function startMemory(id) {
    const m = findMem(id); if (!m) return;
    storyQ = null;
    actor.feel('shock', 1200);
    actor.discover(id);
    memSeq = { id, steps: m.lines, i: 0, saying: null, nextAt: now() + MEMORY_FADE };
  }
  function stepMemory(t) {
    const q = memSeq;
    if (S.speaking || t < q.nextAt) return;
    if (q.i < q.steps.length) {
      const i = q.i++;
      q.saying = i;
      perform(q.steps[i], (info) => {
        if (memSeq !== q) return;
        if (info && info.cut) q.i = i; // cut off (a scan began): say it again later
        q.saying = null; q.nextAt = now() + STORY_STEP_GAP;
      });
      return;
    }
    actor.chime();
    memSeq = null; S.dryFrom = t; S.hintAt = t + HINT_AFTER;
    const a = avail();
    if (q.id === 'window' && progress.media === null && !a.cam && !a.mic && canAsk()) askAt = t + ASK_GAP;
  }

  /* hints: point at something she can't tell yet, by a route this device has */
  function route(id, a = avail()) {
    const rs = UNLOCK[id]; if (!rs) return 'main'; // window: stillness
    const main = rs.find((r) => !r.alt);
    if (!main.sensor || a[main.sensor]) return 'main';
    return rs.some((r) => r.alt && !a[r.alt]) ? 'alt' : null;
  }
  function hint() {
    const pool = story.MEMORIES.filter((m) => progress.canUnlock(m.id) && route(m.id));
    if (!pool.length) return false;
    const m = pool[Math.floor(rand() * pool.length)], lines = route(m.id) === 'alt' ? m.altHints : m.hints;
    let fresh = lines.filter((u) => !heard.has(u.text));
    if (!fresh.length) { lines.forEach((u) => heard.delete(u.text)); fresh = lines; }
    const u = fresh[Math.floor(rand() * fresh.length)];
    heard.add(u.text);
    return perform(u);
  }

  function event(ev) {
    const key = ev.type, t = now();
    if (key === 'greeted') { S.greeted = true; S.lastInput = t; S.dryFrom = t; return; }
    if (key === 'media') {
      if (!progress) return;
      progress.setMedia(ev.ok ? 'granted' : 'declined');
      if (!ev.ok) perform(story.PERMISSION.no);
      return;
    }
    // the tab is hidden: nothing she senses counts and she says nothing until you are back (only the absence itself counts)
    if (key === 'left') { away = true; cutMemoryLine(); return; }
    if (key === 'back') { away = false; S.lastInput = t; return; }
    if (away && key !== 'returned') return;
    const live = LIVE(S.mode);
    (hits[key] = (hits[key] || []).filter((x) => t - x < 10000)).push(t);
    const mem = live || BUSY_UNLOCKS.has(key) ? checkUnlock(key, ev) : null;
    if (mem) { found(mem); S.lastEvent = key; }
    if (S.mode === 'busy') return;
    if (S.mode === 'result') { if (key.startsWith('shake:')) { S.lastEvent = key; actor.feel('dizzy', 1800); } return; }
    S.lastInput = t;
    if (storyQ) storyQ = null; // you interrupted her story
    if (mem) return; // the memory is her answer
    if (key !== 'input') react(key);
  }

  /* idle life */
  function smallTalk() {
    const part = dayPart(hour());
    const ok = story.SMALL_TALK.filter((u) => u.when === undefined || u.when === S.mode || u.when === part);
    let pool = ok.filter((u) => !heard.has(u.text));
    if (!pool.length) { ok.forEach((u) => heard.delete(u.text)); pool = ok; }
    const u = pool[Math.floor(rand() * pool.length)];
    if (u) { heard.add(u.text); perform(u); }
  }
  function startStory() {
    const n = progress ? progress.found.length : 0, ok = story.STORIES.filter((s) => (s.need || 0) <= n);
    let pool = ok.filter((s) => !heard.has('story:' + s.id));
    if (!pool.length) { ok.forEach((s) => heard.delete('story:' + s.id)); pool = ok; }
    const s = pool[Math.floor(rand() * pool.length)]; if (!s) return;
    heard.add('story:' + s.id);
    S.lastStory = now();
    storyQ = { steps: s.steps, i: 0, nextAt: now() };
  }

  function tick() {
    const t = now(), dt = t - lastTick; lastTick = t;
    // mood drifts back to her baseline
    const k = Math.exp(-dt / MOOD_TAU);
    for (const m in BASELINE) S.mood[m] = BASELINE[m] + (S.mood[m] - BASELINE[m]) * k;
    updateBase();
    if (S.speaking && t - S.speakStart > SPEECH_TIMEOUT) release();
    if (!LIVE(S.mode) || away) return;
    // memories first: nothing interrupts them
    if (memSeq) { stepMemory(t); return; }
    if (memQ.length && !S.speaking) { startMemory(memQ.shift()); return; }
    if (askAt) {
      if (!S.speaking && t >= askAt) { askAt = 0; perform(story.PERMISSION.ask); actor.ask(); }
      return;
    }
    if (progress && !progress.ended && S.greeted && t - S.lastInput >= STILL && progress.canUnlock('window')) { found('window'); return; }
    if (storyQ) { // a story plays step by step, each after the previous line has finished
      if (!S.speaking && t >= storyQ.nextAt) {
        const q = storyQ, step = q.steps[q.i++];
        if (q.i >= q.steps.length) storyQ = null;
        perform(step, () => { if (storyQ === q) q.nextAt = now() + STORY_STEP_GAP; });
      }
      return;
    }
    if (S.speaking) return;
    const quietFor = t - S.lastSpoke;
    if (progress && !progress.ended && S.greeted && quietFor >= GAP && t - S.lastHint >= HINT_EVERY
      && ((S.hintAt && t >= S.hintAt) || t - S.dryFrom >= HINT_DRY)) {
      S.hintAt = 0; S.lastHint = t;
      if (hint()) return;
    }
    if (t - S.lastInput >= STORY_QUIET && t - S.lastStory >= STORY_EVERY && quietFor >= GAP) { startStory(); return; }
    if (t >= S.nextTalk && quietFor >= GAP) { smallTalk(); return; }
    if (t >= S.nextBody) { S.nextBody = t + between(BODY); actor.act(rand() < 0.5 ? 'glance' : 'tilt'); }
  }

  // she was interrupted mid-memory: the line that was cut is said again when she's back
  function cutMemoryLine() {
    if (memSeq && memSeq.saying !== null) { memSeq.i = memSeq.saying; memSeq.saying = null; memSeq.nextAt = 0; }
  }
  let away = false;

  function setMode(m) {
    if (m === S.mode) return;
    // leaving mid-memory: the line that was cut is said again when she's back
    const prev = S.mode;
    if (LIVE(prev) && !LIVE(m)) liveAvail = avail();
    if (!LIVE(m)) cutMemoryLine();
    S.mode = m; storyQ = null;
    // Nova.setMode resets her face, so the mood face is always sent again
    if (m === 'dream' || m === 'idle') {
      S.nextBody = now() + between(BODY); S.base = ''; updateBase();
      if (!LIVE(prev)) S.lastInput = now(); // back from a reading: stillness starts now, not at the scan
    }
  }

  return {
    event, tick, setMode,
    unlock: (id) => found(id, true), // debug: skips the unlock order
    // memories this device can never reach (no mic, no motion…): the ending tells them instead
    unreachable() {
      if (!progress || !story.MEMORIES) return [];
      const a = reachAvail();
      return story.MEMORIES.filter((m) => !progress.has(m.id) && !route(m.id, a)).map((m) => m.id);
    },
    // every reachable memory found and told (one still waiting to be told holds the ending back)
    endingReady() {
      if (!progress || progress.ended || !story.MEMORIES || memSeq || memQ.length) return false;
      const a = reachAvail();
      return story.MEMORIES.every((m) => progress.has(m.id) || !route(m.id, a));
    },
    get state() {
      return { ...S, mood: { ...S.mood }, story: storyQ ? storyQ.i : null, found: progress ? progress.found : [],
        focus: memSeq || memQ.length ? 'memory' : askAt ? 'ask' : storyQ ? 'story' : 'quiet' };
    },
  };
}
