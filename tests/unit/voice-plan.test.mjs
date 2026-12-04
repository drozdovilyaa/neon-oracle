import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as story from '../../story.js';
import { allReadouts } from '../../predictions.js';
import { APP_LINES, TRANCE_LINES, STARTER, voiceOrder, allVoiced } from '../../voice-plan.js';

const norm = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
const readouts = allReadouts().map((r) => r.text);
const order = voiceOrder({ story, readouts, year: 2027 });

test('STARTER has 8–16 texts, including the first greeting and the first window memory line', () => {
  const s = STARTER(story, 2027);
  assert.ok(s.length >= 8 && s.length <= 16, 'size ' + s.length);
  assert.ok(s.includes(story.GREETINGS.first.text));
  assert.ok(s.includes(story.MEMORIES.find((m) => m.id === 'window').lines[0].text));
  for (const t of s) assert.equal(typeof t, 'string');
});

test('STARTER carries the prologue asks and the chapter 1 opener, not the camera permission', () => {
  const s = STARTER(story, 2027), c = story.CHAPTERS;
  for (const t of [c[0].ask.afterReading.text, c[0].ask.afterGreet.text, c[1].opener.text]) assert.ok(s.includes(t), t);
  assert.ok(!s.includes(story.PERMISSION.ask.text));
});

test('voiceOrder starts with STARTER and has no duplicates', () => {
  const s = STARTER(story, 2027);
  assert.deepEqual(order.slice(0, s.length), s);
  assert.equal(new Set(order.map(norm)).size, order.length);
});

test('voiceOrder: reactions + chapter lines, then memories, then small talk + stories, then readouts', () => {
  const rest = order.slice(STARTER(story, 2027).length), at = (t) => rest.findIndex((x) => norm(x) === norm(t));
  const texts = (units) => units.map((u) => u.text).filter(Boolean);
  const groups = [
    [...Object.values(story.REACTIONS).flatMap((lv) => texts(lv.flat())), ...story.CHAPTERS.flatMap((c) => texts([c.opener, c.ask && c.ask.afterReading, c.ask && c.ask.afterGreet, ...c.hints, ...(c.hintsNoCam || [])].filter(Boolean)))],
    story.MEMORIES.flatMap((m) => texts(m.lines)),
    [...texts(story.SMALL_TALK), ...story.STORIES.flatMap((s) => texts(s.steps))],
    readouts,
  ].map((g) => g.map(at).filter((i) => i >= 0)); // texts in the starter are already first
  for (let k = 0; k + 1 < groups.length; k++) assert.ok(Math.max(...groups[k]) < Math.min(...groups[k + 1]), `group ${k} before group ${k + 1}`);
});

test('voiceOrder covers every story text, readout and app line', () => {
  const have = new Set(order.map(norm));
  for (const t of [...story.allTexts().map((u) => u.text), ...readouts, ...APP_LINES(2027)]) assert.ok(have.has(norm(t)), t);
});

test('TRANCE_LINES end with the year; APP_LINES add "Voice online."', () => {
  assert.equal(TRANCE_LINES(2031).at(-1), 'I SEE 2031');
  assert.equal(TRANCE_LINES(2031).length, 3);
  assert.ok(APP_LINES(2031).includes('Voice online.'));
});

test('allVoiced(year) covers that year and the next (YEAR rolls over in September)', () => {
  const t = allVoiced(2029, story, readouts).map((u) => u.text);
  assert.ok(t.includes('I SEE 2029') && t.includes('I SEE 2030'));
  assert.ok(allVoiced(2029, story, readouts).every((u) => typeof u.say === 'string'));
});

// final review I-2: the scan itself must not be silent on a first visit
test('STARTER carries the trance lines for the year and "Voice online."', () => {
  const s = STARTER(story, 2027);
  for (const t of [...TRANCE_LINES(2027), 'Voice online.']) assert.ok(s.includes(t), t);
});
