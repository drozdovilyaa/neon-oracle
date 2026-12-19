// Nova's story director: where you are in Mia's story and what she needs from you next (spec 2026-12-04 §6).
// It reads the chapter script (story.CHAPTERS), decides which events complete the open chapter, and paces the hint
// ladder: the opener, then H2 at +25 s, H3 and the on-screen prompt at +55 s, then H2 and H3 once more 90 s apart;
// after four spoken hints she stops nagging and only the prompt stays on screen. `hints()` switches the ladder (and so the
// prompt) off: the openers, the prologue ask and the camera ask are story and stay. mind.js
// asks it for the next beat on every tick and forwards every event; the mind tells the memories.
// Pure: clock, randomness and the available senses are injected (tests/unit/director.test.mjs).

const ASK_AFTER_GREET = 10000; // prologue: the stillness ask, if no reading started by then
const STILL = 8000; // prologue: this long without a touch after the ask
const RESUME_OPENER = 3000; // a returning visitor hears the chapter opener this long after the greeting
const H2_AT = 25000, H3_AFTER = 30000, LADDER_EVERY = 90000, MAX_HINTS = 4; // spoken hints per chapter
const BREATHER = [8000, 12000]; // after a memory, before the next opener
const QUIET = new Set(['greeted', 'left', 'back', 'media', 'readingStarted', 'readingDone']); // not touches

export function createDirector({ chapters, progress, now, rand = Math.random, avail = () => ({ cam: false, motion: false }), hints = () => true }) {
  // phase: 'pre' (not greeted) | 'ask' (prologue, before the ask) | 'opener' (waiting to open a chapter) |
  //        'option' (a chapter is open; 'still' in the prologue) | 'memory' (being told) | 'breather' | 'done'
  let phase = 'pre', greetedAt = 0, readingSeen = false, readingAsk = false;
  let openAt = 0, nextHintAt = 0, rung = 0, prompt = null, camAsk = false, camAsked = false;
  let stillSince = 0, breatherEnd = 0, hidden = false, paused = false;
  const hits = {};

  const chapter = () => chapters[progress.chapter];
  const noCam = () => !avail().cam;
  const hintsOf = (c) => (noCam() && c.hintsNoCam ? c.hintsNoCam : c.hints);
  const promptOf = (c) => (noCam() && c.promptNoCam ? c.promptNoCam : c.prompt);
  const mainOptions = (c) => c.options.filter((o) => !o.extra);

  function startLadder(t) { nextHintAt = t + H2_AT; rung = 0; prompt = null; }
  function complete(memory, shape) {
    const i = progress.chapter;
    progress.pick(i, memory, shape);
    phase = 'memory'; prompt = null; camAsk = false;
    return shape ? { memory, shape } : { memory };
  }
  function afterProgress() { // where the story stands now that the chapter moved on
    phase = progress.chapter >= chapters.length || progress.ended ? 'done' : 'opener';
  }

  function event(ev) {
    const t = now(), type = ev.type;
    if (type === 'greeted') {
      if (phase !== 'pre') return null;
      greetedAt = t;
      if (progress.chapter >= chapters.length || progress.ended) phase = 'done';
      else if (progress.chapter === 0) phase = 'ask';
      else { phase = 'opener'; openAt = t + RESUME_OPENER; }
      return null;
    }
    if (type === 'left') { hidden = true; return null; }
    if (type === 'back') { hidden = false; return null; }
    if (type === 'readingStarted') { readingSeen = true; return null; }
    if (type === 'readingDone') {
      if (phase === 'ask' || (phase === 'option' && progress.chapter === 0)) { if (phase === 'ask') readingAsk = true; return null; }
      if (phase !== 'option') return null;
      const o = chapter().options.find((x) => x.prediction && x.prediction === ev.id);
      if (!o) return null;
      if (!o.memory) { progress.advance(); phase = 'done'; prompt = null; return { memory: null, ending: true }; }
      return complete(o.memory);
    }
    if (QUIET.has(type)) return null;
    // a touch, a drawing, a pose…: stillness starts over, and it may be what the open chapter asks for
    stillSince = t;
    (hits[type] = (hits[type] || []).filter((x) => t - x < 60000)).push(t);
    if (phase !== 'option' || progress.chapter === 0) return null;
    for (const o of chapter().options) {
      if (!o.on.includes(type) || !o.memory) continue;
      if (o.n && hits[type].filter((x) => t - x <= o.within).length < o.n) continue;
      return complete(o.memory, ev.points);
    }
    return null;
  }

  function say(unit, extra = {}) { return { say: unit, ...extra }; }

  function tick(live, speaking) {
    const t = now();
    if (!live || hidden) { paused = true; return null; }
    if (paused) { // back from a reading or another app: no burst of hints, stillness starts over
      paused = false; stillSince = t;
      if (phase === 'option') nextHintAt = Math.max(nextHintAt, t + H2_AT);
    }
    if (phase === 'pre' || phase === 'memory' || phase === 'done') return null;
    if (phase === 'breather') { if (t >= breatherEnd) { afterProgress(); openAt = t; } else return null; }
    const c = chapter();
    if (progress.chapter === 0 && phase === 'option' && t - stillSince >= STILL) return complete('window');
    if (speaking) return null;
    if (phase === 'ask') {
      const ask = readingAsk ? c.ask.afterReading : !readingSeen && t - greetedAt >= ASK_AFTER_GREET ? c.ask.afterGreet : null;
      if (!ask) return null;
      phase = 'option'; stillSince = t; startLadder(t);
      return say(ask);
    }
    if (phase === 'opener') {
      if (t < openAt) return null;
      phase = 'option'; startLadder(t);
      camAsk = !!c.askCamera && noCam() && progress.media !== 'declined' && !camAsked;
      return say(c.opener, { prompt: null });
    }
    // phase 'option': the camera ask right after the opener, then the ladder
    if (camAsk) { camAsk = false; camAsked = true; return { askCamera: true }; }
    if (!hints()) { nextHintAt = Math.max(nextHintAt, t + H2_AT); return null; } // switched off: the nudging stops, the story goes on
    if (rung >= MAX_HINTS || t < nextHintAt) return null;
    rung++;
    nextHintAt = t + (rung === 1 ? H3_AFTER : LADDER_EVERY);
    const h = hintsOf(c)[(rung - 1) % 2];
    if (rung >= 2) prompt = promptOf(c);
    return say(h, rung >= 2 ? { prompt } : {});
  }

  return {
    event, tick,
    memoryTold() {
      if (phase !== 'memory') return;
      phase = 'breather'; breatherEnd = now() + BREATHER[0] + rand() * (BREATHER[1] - BREATHER[0]);
    },
    forcedPrediction() {
      if (phase !== 'option' || progress.chapter === 0) return null;
      const o = chapter().options.find((x) => x.prediction);
      return o ? o.prediction : null;
    },
    wants(shape) {
      return phase === 'option' && progress.chapter > 0 && mainOptions(chapter()).some((o) => o.on.includes('draw:' + shape));
    },
    // the memory you didn't pick in each chapter you finished (told as a bonus in her own future)
    skipped() {
      const picked = progress.picked, out = [];
      chapters.forEach((c, i) => {
        if (!(i in picked) || i === 0) return;
        const other = mainOptions(c).find((o) => o.memory && o.memory !== picked[i]);
        if (other) out.push(other.memory);
      });
      return out;
    },
    get state() {
      const waitingFor = phase === 'pre' ? 'greeting' : phase === 'option' && progress.chapter === 0 ? 'still' : phase;
      return { chapter: progress.chapter, id: chapter() ? chapter().id : null, rung, waitingFor, prompt, hidden };
    },
  };
}
