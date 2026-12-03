import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SMALL_TALK, STORIES, REACTIONS, allTexts } from '../../story.js';

export const ACTS = ['glance', 'tilt', 'wave', 'turnAway', 'blink', 'lookUp', 'closeEyes', 'crackle', 'leanIn', 'coverEars'];
const KEYS = ['tap:hair', 'tap:forehead', 'tap:cheek', 'tap:nose', 'tap:eyes', 'tap:mouth', 'tap:ear', 'tap:body', 'pat', 'spam', 'longPress',
  'shake:light', 'shake:hard', 'pose:faceDown', 'pose:flat', 'pose:upsideDown', 'pickedUp', 'returned', 'loud', 'speaking', 'dark', 'wave', 'rescan', 'rub', 'stroke', 'coverEyes'];
const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
const every = () => [
  ...SMALL_TALK, ...STORIES.flatMap((s) => s.steps), ...Object.values(REACTIONS).flat(2),
  ...MEMORIES.flatMap((m) => [...m.lines, ...m.hints, ...(m.altHints || [])]), ...Object.values(GREETINGS), ...Object.values(PERMISSION),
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

/* ---- stage 2: Mia's memories ---- */
import { MEMORIES, GREETINGS, PERMISSION, STORIES as ALL_STORIES, REACTIONS as R2, allTexts as texts2 } from '../../story.js';

test('MEMORIES has the 10 ids in order with tiers', () => {
  assert.deepEqual(MEMORIES.map((m) => m.id), ['window', 'kai', 'blackout', 'dark', 'voice', 'wave', 'room7', 'name', 'chair', 'ceiling']);
  assert.deepEqual(MEMORIES.map((m) => m.tier), ['first', 'light', 'light', 'light', 'light', 'light', 'heavy', 'light', 'heavy', 'heavy']);
});
test('every memory has 1–3 lines with feels and exactly 2 hints', () => {
  for (const m of MEMORIES) {
    assert.ok(m.lines.length >= 1 && m.lines.length <= 3, m.id);
    for (const l of m.lines) assert.ok(l.text && l.feel, m.id);
    assert.equal(m.hints.length, 2, m.id);
  }
});
test('altHints exactly on blackout, dark, wave', () => {
  assert.deepEqual(MEMORIES.filter((m) => m.altHints).map((m) => m.id), ['blackout', 'dark', 'wave']);
  for (const m of MEMORIES.filter((m) => m.altHints)) assert.equal(m.altHints.length, 2);
});
test('hints never mention time of day', () => {
  for (const m of MEMORIES) for (const h of [...m.hints, ...(m.altHints || [])]) assert.doesNotMatch(h.text, /MORNING|EVENING|NIGHT|TONIGHT|TOMORROW|TODAY|HOUR|O'CLOCK/, h.text);
});
test('name memory ends with I WAS MIA.', () => {
  assert.equal(MEMORIES.find((m) => m.id === 'name').lines.at(-1).text, 'I WAS MIA.');
});
test('tinted stories carry need 2,4,6,8', () => {
  assert.deepEqual(ALL_STORIES.filter((s) => s.need).map((s) => s.need), [2, 4, 6, 8]);
});
test('first greeting is the existing line', () => {
  assert.equal(GREETINGS.first.text, "HI, I'M NOVA. PUT YOUR FINGER ON THE GLASS, AND I'LL TELL YOU YOUR FUTURE.");
  assert.equal(GREETINGS.first.say, "Hi, I'm Nova. Put your finger on the glass, and I'll tell you your future.");
  assert.ok(GREETINGS.returning.text && GREETINGS.returningFound.text);
});
test('allTexts covers memories, greetings, permission', () => {
  const all = new Set(texts2().map((x) => x.text));
  for (const m of MEMORIES) for (const u of [...m.lines, ...m.hints, ...(m.altHints || [])]) assert.ok(all.has(u.text), u.text);
  for (const u of [PERMISSION.ask, PERMISSION.no, GREETINGS.returning, GREETINGS.returningFound]) assert.ok(all.has(u.text), u.text);
});
test('REACTIONS has rub, stroke, coverEyes', () => {
  for (const k of ['rub', 'stroke', 'coverEyes']) assert.equal(R2[k].length, 2, k);
});
