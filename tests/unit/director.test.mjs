import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDirector } from '../../director.js';
import { createProgress } from '../../progress.js';
import { CHAPTERS } from '../../story.js';

const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const ch = (id) => CHAPTERS.find((c) => c.id === id);
const idx = (id) => CHAPTERS.findIndex((c) => c.id === id);

// a fake world: clock, seeded rand, a director; `run` ticks every 100 ms and collects beats
function world({ chapter = 0, cam = true, motion = false, media = null, hints = () => true } = {}) {
  let t = 0, seed = 3;
  const progress = createProgress({ chapters: CHAPTERS, storage: store(), now: () => t });
  if (chapter) progress.setChapter(chapter);
  if (media) progress.setMedia(media);
  const av = { cam, motion };
  const d = createDirector({ chapters: CHAPTERS, progress, now: () => t, rand: () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, avail: () => av, hints });
  const beats = [];
  const run = (ms, { live = true, speaking = false } = {}) => { for (let e = 0; e < ms; e += 100) { t += 100; const b = d.tick(live, speaking); if (b) beats.push({ ...b, t }); } };
  const says = () => beats.filter((b) => b.say).map((b) => b.say.text);
  return { d, progress, beats, run, says, av, at: () => t, set: (v) => { t = v; } };
}
// greet, get to the opener of an open chapter (returning visitor)
function atOption(id, opts) {
  const w = world({ chapter: idx(id), ...opts });
  w.d.event({ type: 'greeted' }); w.run(3100);
  return w;
}

test('prologue: ask 10 s after greeted, window after 8 s still', () => {
  const w = world();
  w.d.event({ type: 'greeted' }); w.run(9900);
  assert.deepEqual(w.says(), []);
  w.run(200);
  assert.deepEqual(w.says(), [ch('prologue').ask.afterGreet.text]);
  w.run(7700); assert.ok(!w.beats.some((b) => b.memory));
  w.run(400);
  assert.equal(w.beats.filter((b) => b.memory).map((b) => b.memory).join(), 'window');
  assert.equal(w.progress.chapter, 1); assert.deepEqual(w.progress.found, ['window']);
});
test('prologue: touching restarts the 8 s', () => {
  const w = world();
  w.d.event({ type: 'greeted' }); w.run(10100);
  w.run(6000); w.d.event({ type: 'tap:nose' }); w.run(6000);
  assert.ok(!w.beats.some((b) => b.memory), 'not yet');
  w.run(2100);
  assert.ok(w.beats.some((b) => b.memory === 'window'));
});
test('prologue: before greeted nothing happens', () => {
  const w = world(); w.run(60000); assert.deepEqual(w.beats, []);
});
test('prologue: first reading done → afterReading ask', () => {
  const w = world();
  w.d.event({ type: 'greeted' }); w.run(2000);
  w.d.event({ type: 'readingStarted' }); w.run(40000, { live: false });
  assert.deepEqual(w.says(), [], 'no afterGreet ask once a reading began');
  assert.equal(w.d.forcedPrediction(), null, 'the first reading is a normal prophecy');
  w.d.event({ type: 'readingDone', id: 'wealth' }); w.run(200);
  assert.deepEqual(w.says(), [ch('prologue').ask.afterReading.text]);
  w.run(8000);
  assert.ok(w.beats.some((b) => b.memory === 'window'));
});
test('chapter opener after the breather, not before', () => {
  const w = world();
  w.d.event({ type: 'greeted' }); w.run(18300); // ask at 10 s, window at 18 s
  assert.ok(w.beats.some((b) => b.memory === 'window'));
  w.run(30000); assert.ok(!w.says().includes(ch('kai').opener.text), 'not while the memory is being told');
  w.d.memoryTold(); w.run(7900);
  assert.ok(!w.says().includes(ch('kai').opener.text), 'not in the first 8 s');
  w.run(4200);
  assert.ok(w.says().includes(ch('kai').opener.text), 'within 12 s');
});
test('ladder: H2 at +25 s, H3 + prompt at +55 s, then one every 90 s, four spoken hints at most', () => {
  const w = atOption('kai'), k = ch('kai'), t0 = w.beats.find((b) => b.say)?.t;
  assert.equal(w.says()[0], k.opener.text);
  w.run(24800); assert.equal(w.says().length, 1, 'quiet for 25 s after the opener');
  w.run(300);
  assert.equal(w.says()[1], k.hints[0].text);
  assert.ok(!w.beats.at(-1).prompt, 'no prompt with H2');
  w.run(30000);
  assert.equal(w.says()[2], k.hints[1].text);
  assert.equal(w.beats.at(-1).prompt, k.prompt);
  w.run(90000); assert.equal(w.says()[3], k.hints[0].text);
  w.run(90000); assert.equal(w.says()[4], k.hints[1].text);
  w.run(600000); assert.equal(w.says().length, 5, 'then she stops hinting: the on-screen prompt stays');
  const ts = w.beats.filter((b) => b.say).map((b) => b.t - t0);
  assert.deepEqual(ts.map((x) => Math.round(x / 1000)), [0, 25, 55, 145, 235]);
  assert.equal(w.d.state.prompt, k.prompt, 'prompt still up');
});
test('ladder waits while speaking', () => {
  const w = atOption('kai');
  w.run(26000, { speaking: true });
  assert.equal(w.says().length, 1);
  w.run(100); assert.equal(w.says().length, 2, 'H2 right after she stops');
});
test('reactions don\'t reset the ladder', () => {
  const w = atOption('kai');
  for (let i = 0; i < 24; i++) { w.d.event({ type: 'tap:nose' }); w.run(1000); }
  w.run(1200);
  assert.equal(w.says()[1], ch('kai').hints[0].text);
});
test('pat in chapter 1 tells kai; draw:heart tells heart with its shape', () => {
  let w = atOption('kai');
  assert.deepEqual(w.d.event({ type: 'pat' }), { memory: 'kai' });
  assert.equal(w.progress.chapter, idx('blackout'));
  w = atOption('kai');
  const pts = [{ x: 0.1, y: 0.2 }];
  assert.deepEqual(w.d.event({ type: 'draw:heart', points: pts }), { memory: 'heart', shape: pts });
  assert.deepEqual(w.progress.shapes.heart, pts);
});
test('option from a later chapter does nothing', () => {
  const w = atOption('kai');
  for (const type of ['draw:star', 'chip3', 'hold', 'returned', 'dark', 'coverEyes', 'draw:circle']) assert.equal(w.d.event({ type }), null, type);
  assert.equal(w.progress.chapter, idx('kai'));
});
test('reading in a chapter without a reading option is a normal prophecy', () => {
  for (const id of ['kai', 'blackout', 'room7']) {
    const w = atOption(id);
    w.run(15100);
    assert.equal(w.d.forcedPrediction(), null, id);
    const rung = w.d.state.rung;
    w.d.event({ type: 'readingStarted' }); w.run(5000, { live: false });
    assert.equal(w.d.event({ type: 'readingDone', id: 'wealth' }), null);
    assert.equal(w.d.state.rung, rung, 'rung kept');
    assert.equal(w.progress.chapter, idx(id));
  }
});
test('forcedPrediction: bleed1 in halcyon, mia in finale; readingDone completes them', () => {
  let w = atOption('halcyon');
  assert.equal(w.d.forcedPrediction(), 'bleed1');
  assert.deepEqual(w.d.event({ type: 'readingDone', id: 'bleed1' }), { memory: 'form' });
  w = atOption('finale');
  assert.equal(w.d.forcedPrediction(), 'mia');
  assert.deepEqual(w.d.event({ type: 'readingDone', id: 'mia' }), { memory: null, ending: true });
  assert.equal(w.progress.chapter, CHAPTERS.length);
  w.run(120000); assert.equal(w.says().length, 1, 'nothing after the finale');
  assert.equal(w.d.state.waitingFor, 'done');
});
test('hidden tab pauses the ladder', () => {
  const w = atOption('kai');
  w.run(5000); w.d.event({ type: 'left' }); w.run(60000);
  assert.equal(w.says().length, 1, 'nothing while hidden');
  w.d.event({ type: 'back' }); w.run(24900);
  assert.equal(w.says().length, 1, 'no burst on return');
  w.run(200); assert.equal(w.says()[1], ch('kai').hints[0].text);
});
test('returned counts only in chapter 5', () => {
  let w = atOption('kai'); assert.equal(w.d.event({ type: 'returned', ms: 6000 }), null);
  w = atOption('alone'); assert.deepEqual(w.d.event({ type: 'returned', ms: 6000 }), { memory: 'chair' });
});
test('no camera: noCam hints, coverEyes completes chapter 2', () => {
  const w = atOption('blackout', { cam: false, media: 'declined' }), b = ch('blackout');
  w.run(55100);
  assert.deepEqual(w.says().slice(1), b.hintsNoCam.map((h) => h.text));
  assert.equal(w.beats.filter((x) => x.prompt).at(-1).prompt, b.promptNoCam);
  assert.deepEqual(w.d.event({ type: 'coverEyes' }), { memory: 'blackout' });
});
test('askCamera once on chapter 2 when cam unavailable and not declined', () => {
  const w = atOption('blackout', { cam: false });
  w.run(60000);
  assert.equal(w.beats.filter((b) => b.askCamera).length, 1);
  assert.ok(w.beats.findIndex((b) => b.askCamera) > w.beats.findIndex((b) => b.say), 'after the opener');
  const v = atOption('blackout', { cam: true }); v.run(60000);
  assert.equal(v.beats.filter((b) => b.askCamera).length, 0, 'not when the camera already works');
  const x = atOption('blackout', { cam: false, media: 'declined' }); x.run(60000);
  assert.equal(x.beats.filter((b) => b.askCamera).length, 0, 'not after a decline');
});
test('extras: three shake:hard within 10 s completes blackout, are never in hints', () => {
  const w = atOption('blackout');
  assert.equal(w.d.event({ type: 'shake:hard' }), null);
  w.run(3000); assert.equal(w.d.event({ type: 'shake:hard' }), null);
  w.run(3000); assert.deepEqual(w.d.event({ type: 'shake:hard' }), { memory: 'blackout' });
  for (const c of CHAPTERS) for (const h of [...c.hints, ...(c.hintsNoCam || [])]) assert.doesNotMatch(h.text, /SHAKE|FLAT|FACE DOWN|TURN ME OVER/, h.text);
});
test('wants(shape) only for the open chapter\'s drawing option', () => {
  const w = atOption('kai');
  assert.equal(w.d.wants('heart'), true); assert.equal(w.d.wants('star'), false);
});
test('resume at saved chapter after greeted', () => {
  const w = world({ chapter: idx('room7') });
  w.d.event({ type: 'greeted' }); w.run(2900);
  assert.deepEqual(w.says(), []);
  w.run(200);
  assert.deepEqual(w.says(), [ch('room7').opener.text]);
  w.run(60000);
  assert.ok(!w.says().some((t) => t === ch('prologue').ask.afterGreet.text));
});
test('skipped lists the other option of each picked chapter', () => {
  const w = world();
  w.progress.pick(0, 'window'); w.progress.pick(1, 'heart'); w.progress.pick(2, 'blackout'); w.progress.pick(3, 'form');
  assert.deepEqual(w.d.skipped(), ['kai', 'stars', 'chip']);
});

// spec §10: following the H2 hint (acting 5 s after it), every combination of options ends in ≤ 15 min
test('every path ≤ 15 min', () => {
  for (let mask = 0; mask < 64; mask++) {
    const w = world();
    let speakingUntil = 0, endAt = null;
    const tick = (live = true) => { const t = w.at() + 100; w.set(t); return w.d.tick(live, t < speakingUntil); };
    w.d.event({ type: 'greeted' });
    let actAt = null, memoryUntil = null;
    while (w.at() < 1_200_000 && endAt === null) {
      const b = tick();
      if (b && b.say) { speakingUntil = w.at() + 3000; if (w.d.state.rung === 1) actAt = w.at() + 5000; }
      if (b && b.memory) memoryUntil = w.at() + 15000;
      if (memoryUntil && w.at() >= memoryUntil) { memoryUntil = null; w.d.memoryTold(); }
      if (actAt && w.at() >= actAt) {
        actAt = null;
        const c = CHAPTERS[w.progress.chapter], opts = c.options.filter((o) => !o.extra), o = opts[(mask >> (w.progress.chapter - 1)) & 1] || opts[0];
        if (o.on.includes('reading')) {
          w.d.event({ type: 'readingStarted' });
          for (let i = 0; i < 400; i++) tick(false);
          const r = w.d.event({ type: 'readingDone', id: o.prediction });
          if (r && r.ending) endAt = w.at(); else if (r) memoryUntil = w.at() + 1000;
        } else {
          const r = w.d.event({ type: o.on[0], points: [] }); if (r) memoryUntil = w.at() + 15000;
        }
      }
    }
    assert.ok(endAt !== null && endAt <= 900_000, `mask ${mask}: ended at ${endAt}`);
  }
});

/* hints switch (the installed app starts with hints off): the story goes on, only the nudging stops */
test('hints off: the opener still comes, no hint or prompt ever follows, the chapter can still be completed', () => {
  const w = atOption('kai', { hints: () => false }), k = ch('kai');
  assert.equal(w.says()[0], k.opener.text);
  w.run(600000);
  assert.deepEqual(w.says(), [k.opener.text], 'only the opener in ten minutes');
  assert.ok(!w.beats.some((b) => b.prompt), 'no prompt');
  assert.deepEqual(w.d.event({ type: 'pat' }), { memory: 'kai' });
});
test('hints off: the prologue ask and the camera ask are story, not hints', () => {
  const p = world({ hints: () => false }); p.d.event({ type: 'greeted' }); p.run(10200);
  assert.deepEqual(p.says(), [ch('prologue').ask.afterGreet.text]);
  const b = atOption('blackout', { cam: false, hints: () => false });
  b.run(60000);
  assert.equal(b.beats.filter((x) => x.askCamera).length, 1);
});
test('hints switched on later start with H2 25 s from then, not an instant burst for the time that passed', () => {
  let on = false;
  const w = atOption('kai', { hints: () => on }), k = ch('kai');
  w.run(120000); assert.equal(w.says().length, 1);
  on = true; w.run(24800); assert.equal(w.says().length, 1, 'nothing yet');
  w.run(400); assert.equal(w.says()[1], k.hints[0].text, 'H2 25 s after switching on');
});
test('hints switched off mid-chapter stop the ladder; the prompt already up is the mind\'s to clear', () => {
  let on = true;
  const w = atOption('kai', { hints: () => on });
  w.run(26000); assert.equal(w.says().length, 2);
  on = false; w.run(300000); assert.equal(w.says().length, 2, 'no more hints');
});
