import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProgress } from '../../progress.js';
import { CHAPTERS } from '../../story.js';

const store = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const mk = (storage, now = () => 1000) => createProgress({ chapters: CHAPTERS, storage, now });
const KEY = 'neon-oracle-mind';

test('fresh storage: chapter 0, nothing found, visits 0', () => {
  const p = mk(store());
  assert.equal(p.chapter, 0); assert.deepEqual(p.found, []); assert.deepEqual(p.picked, {}); assert.deepEqual(p.shapes, {});
  assert.equal(p.visits, 0); assert.equal(p.ended, false); assert.equal(p.media, null);
});
test('pick advances chapter and stores shape', () => {
  const s = store(), p = mk(s);
  p.pick(0, 'window');
  const pts = [{ x: 0, y: 0 }, { x: 1, y: 1 }];
  p.pick(1, 'heart', pts);
  const q = mk(s);
  assert.equal(q.chapter, 2); assert.deepEqual(q.found, ['window', 'heart']); assert.deepEqual(q.picked, { 0: 'window', 1: 'heart' });
  assert.deepEqual(q.shapes, { heart: pts }); assert.equal(q.has('heart'), true); assert.equal(q.has('kai'), false);
});
test('pick of an unknown memory or a twice-found memory does nothing', () => {
  const p = mk(store());
  p.pick(0, 'bogus'); assert.equal(p.chapter, 0); assert.deepEqual(p.found, []);
  p.pick(0, 'window'); p.pick(1, 'window'); assert.equal(p.chapter, 1); assert.deepEqual(p.found, ['window']);
});
test('advance and setChapter', () => {
  const s = store(), p = mk(s);
  p.setChapter(7); assert.equal(p.chapter, 7);
  p.advance(); assert.equal(mk(s).chapter, 8);
});
test('found, picked and shapes are copies', () => {
  const p = mk(store()); p.pick(0, 'window');
  p.found.push('x'); p.picked[5] = 'y'; p.shapes.z = 1;
  assert.deepEqual(p.found, ['window']); assert.deepEqual(p.picked, { 0: 'window' }); assert.deepEqual(p.shapes, {});
});
test('old save without v:2 resets but keeps visits', () => {
  const s = store(); s.setItem(KEY, JSON.stringify({ found: ['window', 'kai', 'dark'], visits: 4, lastVisit: 77, ended: true, media: 'granted' }));
  const p = mk(s);
  assert.equal(p.chapter, 0); assert.deepEqual(p.found, []); assert.equal(p.ended, false); assert.equal(p.media, null);
  assert.equal(p.visits, 4);
});
test('corrupt storage → fresh', () => {
  const s = store(); s.setItem(KEY, '{nope'); assert.equal(mk(s).chapter, 0);
  s.setItem(KEY, '"str"'); assert.deepEqual(mk(s).found, []);
  s.setItem(KEY, JSON.stringify({ v: 2, chapter: 'x', found: ['window', 'bogus'], picked: 3, shapes: null, visits: 2 }));
  const p = mk(s); assert.equal(p.chapter, 0); assert.deepEqual(p.found, ['window']); assert.deepEqual(p.picked, {}); assert.deepEqual(p.shapes, {});
});
test('startVisit increments and stamps lastVisit', () => {
  const s = store(); let t = 5;
  assert.equal(mk(s, () => t).startVisit(), 1); t = 9; assert.equal(mk(s, () => t).startVisit(), 2);
  assert.equal(JSON.parse(s.getItem(KEY)).lastVisit, 9);
});
test('setMedia, setEnded persist; reset clears storage', () => {
  const s = store(); mk(s).setMedia('declined'); mk(s).setEnded();
  assert.equal(mk(s).media, 'declined'); assert.equal(mk(s).ended, true);
  const p = mk(s); p.pick(0, 'window'); p.startVisit(); p.reset();
  assert.deepEqual(p.found, []); assert.equal(p.visits, 0); assert.equal(p.chapter, 0); assert.equal(s.getItem(KEY), null);
});
test('throwing storage: works in memory, never throws', () => {
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  const p = mk(bad);
  p.pick(0, 'window'); assert.equal(p.chapter, 1); assert.equal(p.startVisit(), 1); p.reset();
});
test('a localStorage whose lookup throws (storage blocked): no throw, works in memory', () => {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  try { const p = createProgress({ chapters: CHAPTERS }); p.pick(0, 'window'); assert.equal(p.startVisit(), 1); p.reset(); }
  finally { if (desc) Object.defineProperty(globalThis, 'localStorage', desc); else delete globalThis.localStorage; }
});
