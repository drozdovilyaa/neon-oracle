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
const TAPS = (k) => k.startsWith('tap:') || k === 'pat' || k === 'longPress';
const dayPart = (h) => (h >= 5 && h < 11 ? 'morning' : h < 17 && h >= 11 ? 'day' : h >= 17 && h < 22 ? 'evening' : 'night');

export function createMind({ actor, story, now, rand = Math.random, hour = () => new Date().getHours() }) {
  const between = ([a, b]) => a + rand() * (b - a);
  const t0 = now();
  const S = {
    mode: 'dream', speaking: false, speakStart: 0, lastSpoke: t0, lastInput: t0, lastStory: -Infinity,
    nextTalk: t0 + between(TALK), nextBody: t0 + between(BODY), tapsIgnoredUntil: -Infinity,
    mood: { ...BASELINE }, lastEvent: null, base: '',
  };
  const lastAt = {}, history = {}, lastVariant = {}, heard = new Set();
  let token = 0, storyQ = null, lastTick = t0;

  /* speech: one line at a time; released by the actor's callback or by the timeout */
  function speak(unit, onDone) {
    if (S.speaking || !unit.text) return false;
    S.speaking = true; S.speakStart = now();
    const my = ++token;
    actor.say(unit.text, unit.say || unit.text, () => { if (my === token) release(); if (onDone) onDone(); });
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
    perform(level[i]);
  }

  function event(ev) {
    const key = ev.type, t = now();
    if (S.mode === 'busy') return;
    if (S.mode === 'result') { if (key.startsWith('shake:')) { S.lastEvent = key; actor.feel('dizzy', 1800); } return; }
    if (key === 'left') return;
    S.lastInput = t;
    if (storyQ) storyQ = null; // you interrupted her story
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
    let pool = story.STORIES.filter((s) => !heard.has('story:' + s.id));
    if (!pool.length) { story.STORIES.forEach((s) => heard.delete('story:' + s.id)); pool = story.STORIES; }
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
    if (S.mode !== 'dream' && S.mode !== 'idle') return;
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
    if (t - S.lastInput >= STORY_QUIET && t - S.lastStory >= STORY_EVERY && quietFor >= GAP) { startStory(); return; }
    if (t >= S.nextTalk && quietFor >= GAP) { smallTalk(); return; }
    if (t >= S.nextBody) { S.nextBody = t + between(BODY); actor.act(rand() < 0.5 ? 'glance' : 'tilt'); }
  }

  function setMode(m) {
    if (m === S.mode) return;
    S.mode = m; storyQ = null;
    // Nova.setMode resets her face, so the mood face is always sent again
    if (m === 'dream' || m === 'idle') { S.nextBody = now() + between(BODY); S.base = ''; updateBase(); }
  }

  return {
    event, tick, setMode,
    get state() { return { ...S, mood: { ...S.mood }, story: storyQ ? storyQ.i : null }; },
  };
}
