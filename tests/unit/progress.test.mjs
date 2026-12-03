import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProgress } from '../../progress.js';
import { MEMORIES } from '../../story.js';

const store = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const mk = (storage, now = () => 1000) => createProgress({ memories: MEMORIES, storage, now });

test('fresh storage: nothing found, visits 0', () => {
  const p = mk(store());
  assert.deepEqual(p.found, []); assert.equal(p.visits, 0); assert.equal(p.ended, false); assert.equal(p.media, null);
});
test('window first: canUnlock(kai) false until window found', () => {
  const p = mk(store());
  assert.equal(p.canUnlock('kai'), false); assert.equal(p.canUnlock('window'), true);
  p.add('window');
  assert.equal(p.canUnlock('kai'), true); assert.equal(p.canUnlock('window'), false);
});
test('heavy needs 4: room7 locked with 3 found, open with 4', () => {
  const p = mk(store());
  ['window', 'kai', 'blackout'].forEach((id) => p.add(id));
  assert.equal(p.canUnlock('room7'), false);
  p.add('dark');
  assert.equal(p.canUnlock('room7'), true);
});
test('add saves and a new progress on the same storage sees it', () => {
  const s = store(); mk(s).add('window');
  assert.deepEqual(mk(s).found, ['window']);
});
test('add twice returns false the second time; found is a copy', () => {
  const p = mk(store());
  assert.equal(p.add('window'), true); assert.equal(p.add('window'), false);
  p.found.push('x'); assert.deepEqual(p.found, ['window']);
});
test('add refuses a locked memory', () => {
  const p = mk(store()); assert.equal(p.add('kai'), false); assert.deepEqual(p.found, []);
});
test('startVisit increments and stamps lastVisit', () => {
  const s = store(); let t = 5;
  const p = mk(s, () => t);
  assert.equal(p.startVisit(), 1); t = 9; assert.equal(mk(s, () => t).startVisit(), 2);
  assert.equal(JSON.parse(s.getItem('neon-oracle-mind')).lastVisit, 9);
});
test('setMedia persists', () => {
  const s = store(); mk(s).setMedia('declined'); assert.equal(mk(s).media, 'declined');
});
test('reset clears storage', () => {
  const s = store(); const p = mk(s); p.add('window'); p.startVisit(); p.reset();
  assert.deepEqual(p.found, []); assert.equal(p.visits, 0); assert.equal(s.getItem('neon-oracle-mind'), null);
});
test('throwing storage: works in memory, never throws', () => {
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  const p = mk(bad);
  assert.equal(p.add('window'), true); assert.equal(p.startVisit(), 1); p.reset();
  assert.deepEqual(mk(undefined).found, []);
});
test('corrupt JSON: treated as fresh', () => {
  const s = store(); s.setItem('neon-oracle-mind', '{nope'); assert.deepEqual(mk(s).found, []);
  s.setItem('neon-oracle-mind', '"str"'); assert.deepEqual(mk(s).found, []);
});
test('unknown ids in storage are dropped', () => {
  const s = store(); s.setItem('neon-oracle-mind', JSON.stringify({ found: ['window', 'bogus', 'window', 'kai'], visits: 3 }));
  const p = mk(s); assert.deepEqual(p.found, ['window', 'kai']); assert.equal(p.visits, 3);
});

test('a localStorage whose lookup throws (storage blocked): no throw, works in memory', () => {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError: Access is denied'); } });
  try {
    const p = createProgress({ memories: MEMORIES });
    assert.equal(p.add('window'), true); assert.equal(p.startVisit(), 1); p.setMedia('granted'); p.reset();
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc); else delete globalThis.localStorage;
  }
});

test('markBleed persists and is idempotent; seenBleed is a copy', () => {
  const s = store(); const p = mk(s);
  p.markBleed('bleed1'); p.markBleed('bleed1'); p.seenBleed.push('x');
  assert.deepEqual(mk(s).seenBleed, ['bleed1']);
});
test('setEnded persists', () => {
  const s = store(); mk(s).setEnded(); assert.equal(mk(s).ended, true);
});
test('reset clears ended and seenBleed', () => {
  const s = store(); const p = mk(s); p.markBleed('bleed1'); p.setEnded(); p.reset();
  assert.equal(p.ended, false); assert.deepEqual(p.seenBleed, []); assert.equal(mk(s).ended, false);
});
