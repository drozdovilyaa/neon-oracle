import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SMALL_TALK, STORIES, REACTIONS, allTexts } from '../../story.js';

export const ACTS = ['glance', 'tilt', 'wave', 'turnAway', 'blink', 'lookUp', 'closeEyes', 'crackle', 'leanIn', 'coverEars'];
const KEYS = ['tap:hair', 'tap:forehead', 'tap:cheek', 'tap:nose', 'tap:eyes', 'tap:mouth', 'tap:ear', 'tap:body', 'pat', 'spam', 'longPress',
  'shake:light', 'shake:hard', 'pose:faceDown', 'pose:flat', 'pose:upsideDown', 'pickedUp', 'returned', 'loud', 'speaking', 'dark', 'wave', 'rescan'];
const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
const every = () => [
  ...SMALL_TALK, ...STORIES.flatMap((s) => s.steps), ...Object.values(REACTIONS).flat(2),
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
