import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world } from './world.mjs';
import { createProgress } from '../../progress.js';
import { MEMORIES, CHAPTERS, REACTIONS, STORIES, SMALL_TALK, POTATO } from '../../story.js';

const prog = (chapter = 0) => {
  const m = new Map();
  const p = createProgress({ chapters: CHAPTERS, storage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) } });
  if (chapter) p.setChapter(chapter);
  return p;
};
const idx = (id) => CHAPTERS.findIndex((c) => c.id === id);
const mem = (id) => MEMORIES.find((m) => m.id === id);
const texts = (units) => units.map((u) => u.text);
const reactionTexts = (k) => REACTIONS[k].flat().map((u) => u.text).filter(Boolean);
// a greeted world at the open option of chapter `id` (its opener said)
function at(id, opts = {}) {
  const progress = prog(idx(id)), w = world({ progress, ...opts }); w.mind.setMode('idle');
  w.mind.event({ type: 'greeted' }); w.run(5000);
  assert.ok(w.says().some((x) => x.text === CHAPTERS[idx(id)].opener.text), 'opener said');
  return { w, progress };
}

test('stillness after the ask tells window, then chime, then breather, then chapter 1 opener', () => {
  const progress = prog(), w = world({ progress }); w.mind.setMode('idle');
  w.mind.event({ type: 'greeted' }); w.run(10100);
  assert.equal(w.says().at(-1).text, CHAPTERS[0].ask.afterGreet.text);
  w.run(8000 + 2000 + 6000); // still, the layer fades in, two lines
  const d = w.log.findIndex((x) => x.k === 'discover' && x.id === 'window');
  assert.ok(d >= 0, 'discover');
  const said = w.log.slice(d).filter((x) => x.k === 'say').map((x) => x.text);
  assert.deepEqual(said.slice(0, 2), texts(mem('window').lines));
  const chime = w.log.findIndex((x) => x.k === 'chime');
  assert.ok(chime > d);
  const chimeT = w.log[chime].t;
  w.run(15000);
  const opener = w.says().find((x) => x.text === CHAPTERS[1].opener.text);
  assert.ok(opener, 'chapter 1 opener');
  assert.ok(opener.t - chimeT >= 8000 && opener.t - chimeT <= 12200, 'after a breather: ' + (opener.t - chimeT));
});
test('pat in prologue is just a reaction', () => {
  const progress = prog(), w = world({ progress }); w.mind.setMode('idle');
  w.mind.event({ type: 'greeted' }); w.mind.event({ type: 'pat' }); w.run(3000);
  assert.deepEqual(progress.found, []);
  assert.ok(w.says().some((x) => reactionTexts('pat').includes(x.text)));
});
test('pat in chapter 1 tells kai and skips the pat reaction', () => {
  const { w, progress } = at('kai'), n = w.says().length;
  w.mind.event({ type: 'pat' }); w.run(12000);
  assert.deepEqual(progress.found, ['kai']);
  const said = w.says().slice(n).map((x) => x.text);
  assert.deepEqual(said.slice(0, 2), texts(mem('kai').lines));
  assert.ok(!said.some((t) => reactionTexts('pat').includes(t)));
});
test('draw:heart in chapter 1 tells heart and keeps the shape', () => {
  const { w, progress } = at('kai'), pts = [{ x: 0, y: 0 }, { x: 1, y: 1 }];
  w.mind.event({ type: 'draw:heart', points: pts }); w.run(12000);
  assert.deepEqual(progress.found, ['heart']); assert.deepEqual(progress.shapes.heart, pts);
  assert.ok(w.log.some((x) => x.k === 'discover' && x.id === 'heart'));
});
test('draw:near star in chapter 2 says a POTATO line; in chapter 1 says nothing', () => {
  let { w } = at('blackout'); let n = w.says().length;
  w.mind.event({ type: 'draw:near', near: 'star' }); w.run(2000);
  assert.ok(texts(POTATO).includes(w.says().at(-1).text), 'potato');
  assert.ok(w.says().length > n);
  ({ w } = at('kai')); n = w.says().length;
  w.mind.event({ type: 'draw:near', near: 'star' }); w.run(2000);
  assert.equal(w.says().length, n);
});
test('a recognised shape outside its chapter gets a small reaction and no memory', () => {
  const { w, progress } = at('kai');
  w.mind.event({ type: 'draw:star', points: [] }); w.run(1000);
  assert.deepEqual(progress.found, []);
  assert.ok(w.log.some((x) => x.k === 'sign' && x.kind === 'sparkle'));
});
test('reading option: silent memory (discover + chime, no lines)', () => {
  const { w, progress } = at('halcyon'), n = w.says().length;
  assert.equal(w.mind.forcedPrediction(), 'bleed1');
  w.mind.event({ type: 'readingStarted' }); w.mind.setMode('busy'); w.run(30000); w.mind.setMode('result'); w.run(10000);
  w.mind.setMode('idle'); w.mind.event({ type: 'readingDone', id: 'bleed1' }); w.run(3000);
  assert.deepEqual(progress.found, ['form']);
  assert.ok(w.log.some((x) => x.k === 'discover' && x.id === 'form'));
  assert.ok(w.log.some((x) => x.k === 'chime'));
  assert.ok(!w.says().slice(n).some((x) => texts(mem('form').lines).includes(x.text)), 'the card was the memory');
  w.run(13000);
  assert.ok(w.says().some((x) => x.text === CHAPTERS[idx('room7')].opener.text), 'next chapter opens');
});
test('memory found during busy is told after back to idle', () => {
  const { w, progress } = at('alone'), n = w.says().length;
  w.mind.setMode('busy'); w.mind.event({ type: 'returned', ms: 6000 });
  w.run(5000);
  assert.deepEqual(progress.found, ['chair'], 'saved at once');
  assert.equal(w.says().length, n, 'nothing said while busy');
  w.mind.setMode('idle'); w.run(8000);
  assert.deepEqual(w.says().slice(n).map((x) => x.text).slice(0, 2), texts(mem('chair').lines));
});
test('no small talk while a chapter is open', () => {
  const { w } = at('kai');
  w.run(300000);
  const chatty = new Set([...SMALL_TALK, ...STORIES.flatMap((s) => s.steps)].map((u) => u.text));
  assert.ok(!w.says().some((x) => chatty.has(x.text)));
});
test('small talk still happens before the greeting', () => {
  const progress = prog(), w = world({ progress }); w.mind.setMode('dream');
  w.run(200000);
  assert.ok(w.says().length >= 1);
});
test('prompt shown with H3 and cleared on progress', () => {
  const { w } = at('kai');
  w.run(56000);
  const p = w.log.filter((x) => x.k === 'prompt');
  assert.equal(p.at(-1).text, CHAPTERS[idx('kai')].prompt);
  w.mind.event({ type: 'pat' }); w.run(500);
  assert.equal(w.log.filter((x) => x.k === 'prompt').at(-1).text, null);
});
test('camera ask in chapter 2 when the camera is not on', () => {
  const { w } = at('blackout', { avail: () => ({ cam: false, motion: false }) });
  w.run(5000);
  assert.ok(w.log.some((x) => x.k === 'ask'));
  assert.ok(w.says().some((x) => x.text === 'CAN I BORROW YOUR CAMERA?'));
});
test('a scan mid-memory replays the cut line afterwards', () => {
  const progress = prog(1), w = world({ progress, lineMs: 3000 }); w.mind.setMode('idle');
  w.mind.event({ type: 'greeted' }); w.run(5000);
  w.mind.event({ type: 'pat' }); w.run(4500); // the opener ends, the layer fades in, the first line is being said
  assert.equal(w.says().at(-1).text, mem('kai').lines[0].text);
  w.cut(); w.mind.setMode('busy'); w.run(10000); w.mind.setMode('idle'); w.run(15000);
  const said = w.says().map((x) => x.text);
  assert.equal(said.filter((t) => t === mem('kai').lines[0].text).length, 2, 'cut line said again');
});
test('away (tab hidden): senses do not complete chapters, she stays silent, resumes on back', () => {
  const { w, progress } = at('kai'), n = w.says().length;
  w.mind.event({ type: 'left' });
  w.mind.event({ type: 'pat' }); w.run(120000);
  assert.equal(w.says().length, n); assert.deepEqual(progress.found, []);
  w.mind.event({ type: 'back' }); w.run(26000);
  assert.ok(w.says().length > n, 'hints again after back');
});
test('skipped and forcedPrediction pass through from the director', () => {
  const { w, progress } = at('finale');
  progress.pick(1, 'kai'); progress.setChapter(idx('finale'));
  assert.equal(w.mind.forcedPrediction(), 'mia');
  assert.deepEqual(w.mind.skipped(), ['heart']);
});
