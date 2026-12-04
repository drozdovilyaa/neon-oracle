import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SMALL_TALK, STORIES, REACTIONS, allTexts } from '../../story.js';

export const ACTS = ['glance', 'tilt', 'wave', 'turnAway', 'blink', 'lookUp', 'closeEyes', 'crackle', 'leanIn', 'coverEars'];
const KEYS = ['tap:hair', 'tap:forehead', 'tap:cheek', 'tap:nose', 'tap:eyes', 'tap:mouth', 'tap:ear', 'tap:body', 'pat', 'spam', 'longPress',
  'shake:light', 'shake:hard', 'pose:faceDown', 'pose:flat', 'pose:upsideDown', 'pickedUp', 'returned', 'dark', 'rub', 'stroke', 'coverEyes', 'hold', 'draw:heart', 'draw:star', 'draw:circle', 'draw:near'];
const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
const every = () => [
  ...SMALL_TALK, ...STORIES.flatMap((s) => s.steps), ...Object.values(REACTIONS).flat(2),
  ...MEMORIES.flatMap((m) => m.lines), ...Object.values(GREETINGS), ...Object.values(PERMISSION),
  ...CHAPTERS.flatMap((c) => [c.opener, c.ask && c.ask.afterReading, c.ask && c.ask.afterGreet, ...c.hints, ...(c.hintsNoCam || [])].filter(Boolean)),
  ...BONUS_FRAMES, ...POTATO,
];

test('every reaction key has ≥1 level and every level ≥1 variant', () => {
  for (const k of KEYS) {
    assert.ok(Array.isArray(REACTIONS[k]) && REACTIONS[k].length >= 1, k);
    for (const lvl of REACTIONS[k]) assert.ok(lvl.length >= 1, k);
  }
  for (const k of Object.keys(REACTIONS)) assert.ok(KEYS.includes(k), 'unknown key ' + k);
});

test('every text is ≤ 90 chars and only SMALL_TALK has time gating', () => {
  for (const u of every()) if (u.text) assert.ok(u.text.length <= 90, u.text);
  for (const u of [...STORIES.flatMap((s) => s.steps), ...Object.values(REACTIONS).flat(2)]) assert.equal(u.when, undefined);
  for (const u of SMALL_TALK) assert.ok(u.when === undefined || ['dream', 'idle', 'evening', 'night', 'morning', 'day'].includes(u.when));
});

test('allTexts() has no duplicates by normalised text and covers every text', () => {
  const all = allTexts(), keys = all.map((x) => norm(x.text));
  assert.equal(new Set(keys).size, keys.length);
  for (const u of every()) if (u.text) assert.ok(keys.includes(norm(u.text)), u.text);
});

test('every act is in ACTS', () => {
  for (const u of every()) if (u.act) assert.ok(ACTS.includes(u.act), u.act);
});

// FEEL names nova.js knows after stage 1 (Task 4 adds dizzy, angry, listen, calm, sad)
const FEELS = ['smile', 'joy', 'giggle', 'excited', 'surprised', 'shock', 'pout', 'smug', 'shy', 'love', 'thinking', 'realize', 'sleepy', 'yawn', 'hum', 'fang',
  'dizzy', 'angry', 'listen', 'calm', 'sad'];
test('every feel is one nova.js knows', () => {
  for (const u of every()) if (u.feel) assert.ok(FEELS.includes(u.feel), u.feel);
});

/* ---- chapters: Mia's story in order ---- */
import { MEMORIES, GREETINGS, PERMISSION, CHAPTERS, BONUS_FRAMES, POTATO, STORIES as ALL_STORIES, allTexts as texts2 } from '../../story.js';

const mainOpts = (c) => c.options.filter((o) => !o.extra);
test('chapters: order and ids', () => {
  assert.deepEqual(CHAPTERS.map((c) => c.id), ['prologue', 'kai', 'blackout', 'halcyon', 'room7', 'alone', 'face', 'finale']);
});
test('every non-extra option of chapters 1–6: exactly two, memory ids exist in MEMORIES', () => {
  const ids = new Set(MEMORIES.map((m) => m.id));
  for (const c of CHAPTERS.slice(1, 7)) {
    assert.equal(mainOpts(c).length, 2, c.id);
    for (const o of c.options) { assert.ok(ids.has(o.memory), c.id + ' ' + o.memory); assert.ok(Array.isArray(o.on) && o.on.length, c.id); }
  }
  assert.deepEqual(CHAPTERS[0].options, [{ on: ['still'], memory: 'window' }]);
  assert.deepEqual(CHAPTERS[7].options, [{ on: ['reading'], prediction: 'mia' }]);
});
test('every MEMORIES id is reachable from exactly one chapter\'s options, window from the prologue only', () => {
  for (const m of MEMORIES) {
    const where = CHAPTERS.filter((c) => mainOpts(c).some((o) => o.memory === m.id)).map((c) => c.id);
    assert.equal(where.length, 1, m.id + ' ' + where);
    if (m.id === 'window') assert.deepEqual(where, ['prologue']);
  }
  for (const c of CHAPTERS) for (const o of c.options.filter((x) => x.extra)) assert.ok(mainOpts(c).some((x) => x.memory === o.memory), 'extra ' + o.memory + ' belongs to its chapter');
});
test('no memory before chapter 6 says MIA', () => {
  for (const c of CHAPTERS.slice(0, 6)) for (const o of c.options) {
    const m = MEMORIES.find((x) => x.id === o.memory);
    if (m) for (const l of m.lines) assert.doesNotMatch(l.text, /\bMIA\b/, l.text);
  }
});
test('reading options force bleed1..3 in halcyon, alone, face', () => {
  const r = (id) => CHAPTERS.find((c) => c.id === id).options.find((o) => o.on.includes('reading'));
  assert.deepEqual([r('halcyon'), r('alone'), r('face')].map((o) => [o.memory, o.prediction]), [['form', 'bleed1'], ['visits', 'bleed2'], ['nametag', 'bleed3']]);
});
test('hints: every chapter has 2 hints and a prompt; chapters with a dark option also have hintsNoCam and promptNoCam', () => {
  for (const c of CHAPTERS) {
    assert.equal(c.hints.length, 2, c.id); assert.ok(c.prompt, c.id);
    if (c.options.some((o) => o.on.includes('dark'))) { assert.equal(c.hintsNoCam.length, 2, c.id); assert.ok(c.promptNoCam, c.id); }
  }
  assert.ok(CHAPTERS[0].ask.afterReading.text && CHAPTERS[0].ask.afterGreet.text);
  for (const c of CHAPTERS.slice(1)) assert.ok(c.opener && c.opener.text, c.id);
  assert.equal(CHAPTERS.find((c) => c.id === 'blackout').askCamera, true);
});
test('hints never mention time of day', () => {
  for (const c of CHAPTERS) for (const h of [...c.hints, ...(c.hintsNoCam || [])]) assert.doesNotMatch(h.text, /MORNING|EVENING|NIGHT|TONIGHT|TOMORROW|TODAY|HOUR|O'CLOCK/, h.text);
});
test('every memory has 1–4 lines with feels', () => {
  for (const m of MEMORIES) { assert.ok(m.lines.length >= 1 && m.lines.length <= 4, m.id); for (const l of m.lines) assert.ok(l.text && l.feel, m.id); }
});
test('name memory no longer says MIA; ends with the name that won\'t load', () => {
  assert.equal(MEMORIES.find((m) => m.id === 'name').lines.at(-1).text, 'THERE WAS ANOTHER NAME… IT WON’T LOAD.');
});
test('BONUS_FRAMES and POTATO have 3 variants each', () => {
  assert.equal(BONUS_FRAMES.length, 3); assert.equal(POTATO.length, 3);
});
test('first greeting is the existing line', () => {
  assert.equal(GREETINGS.first.text, "HI, I'M NOVA. PUT YOUR FINGER ON THE GLASS, AND I'LL TELL YOU YOUR FUTURE.");
  assert.ok(GREETINGS.returning.text && GREETINGS.returningFound.text);
});
test('allTexts includes every opener, ask, hint, BONUS_FRAMES and POTATO text', () => {
  const all = new Set(texts2().map((x) => x.text));
  for (const c of CHAPTERS) for (const u of [c.opener, c.ask && c.ask.afterReading, c.ask && c.ask.afterGreet, ...c.hints, ...(c.hintsNoCam || [])].filter(Boolean)) assert.ok(all.has(u.text), u.text);
  for (const u of [...BONUS_FRAMES, ...POTATO, PERMISSION.ask, PERMISSION.no]) assert.ok(all.has(u.text), u.text);
  for (const m of MEMORIES) for (const u of m.lines) assert.ok(all.has(u.text), u.text);
});
test('tinted stories carry need as chapter index', () => {
  for (const s of ALL_STORIES) assert.ok(s.need === undefined || (s.need >= 1 && s.need <= 7), s.id);
});
