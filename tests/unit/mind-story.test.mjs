import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world } from './world.mjs';
import { createProgress } from '../../progress.js';
import { MEMORIES, PERMISSION, REACTIONS, STORIES } from '../../story.js';

const prog = (found = []) => {
  const m = new Map();
  const p = createProgress({ memories: MEMORIES, storage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) } });
  found.forEach((id) => p.add(id, true));
  return p;
};
const mem = (id) => MEMORIES.find((m) => m.id === id);
const texts = (units) => units.map((u) => u.text);
const reactionTexts = (k) => REACTIONS[k].flat().map((u) => u.text).filter(Boolean);
const all = { motion: true, cam: true, mic: true };

test('window unlocks after 40 s quiet, only after greeted', () => {
  const progress = prog(), w = world({ progress }); w.mind.setMode('idle');
  w.run(60000);
  assert.deepEqual(progress.found, [], 'not before greeted');
  w.mind.event({ type: 'greeted' }); w.run(41000);
  assert.deepEqual(progress.found, ['window']);
  w.run(20000);
  const d = w.log.findIndex((x) => x.k === 'discover' && x.id === 'window');
  assert.ok(d >= 0, 'discover called');
  const said = w.log.slice(d).filter((x) => x.k === 'say').map((x) => x.text);
  assert.deepEqual(said.slice(0, 2), texts(mem('window').lines));
  const lastLine = w.log.findIndex((x) => x.k === 'say' && x.text === mem('window').lines.at(-1).text);
  const chime = w.log.findIndex((x) => x.k === 'chime');
  assert.ok(chime > lastLine, 'chime after the last line');
  assert.ok(w.log[d - 1].k === 'feel' && w.log[d - 1].name === 'shock', 'shock before discover');
  assert.ok(w.log.find((x) => x.k === 'say' && x.text === mem('window').lines[0].text).t - w.log[d].t >= 2000, 'layer fades in first');
});

test('pat before window gives the reaction, no memory', () => {
  const progress = prog(), w = world({ progress }); w.mind.setMode('idle');
  w.mind.event({ type: 'greeted' }); w.mind.event({ type: 'pat' }); w.run(3000);
  assert.deepEqual(progress.found, []);
  assert.ok(w.says().some((x) => reactionTexts('pat').includes(x.text)));
});

test('pat after window unlocks kai and skips the pat reaction', () => {
  const progress = prog(['window']), w = world({ progress }); w.mind.setMode('idle');
  w.mind.event({ type: 'greeted' }); w.mind.event({ type: 'pat' }); w.run(12000);
  assert.deepEqual(progress.found, ['window', 'kai']);
  const said = w.says().map((x) => x.text);
  assert.deepEqual(said.slice(0, 2), texts(mem('kai').lines));
  assert.ok(!said.some((t) => reactionTexts('pat').includes(t)));
});

test('heavy locked below 4 found', () => {
  const progress = prog(['window', 'kai']), w = world({ progress }); w.mind.setMode('idle');
  w.mind.event({ type: 'returned', ms: 20000 }); w.run(5000);
  assert.deepEqual(progress.found, ['window', 'kai']);
});

test('memory found during result is saved now, spoken after back to idle', () => {
  const progress = prog(['window', 'kai', 'blackout', 'dark']), w = world({ progress });
  w.mind.setMode('busy'); w.mind.event({ type: 'returned', ms: 20000 });
  assert.ok(progress.has('chair'), 'saved at once');
  w.mind.setMode('result'); w.run(15000);
  assert.equal(w.says().length, 0, 'nothing said during the ritual');
  assert.ok(!w.log.some((x) => x.k === 'discover'));
  w.mind.setMode('idle'); w.run(12000);
  assert.deepEqual(w.says().map((x) => x.text).slice(0, 2), texts(mem('chair').lines));
});

test('taps during a memory do not cancel or speak', () => {
  const progress = prog(['window']), w = world({ progress }); w.mind.setMode('idle');
  w.mind.event({ type: 'pat' }); w.run(2500);
  for (const type of ['tap:cheek', 'tap:nose', 'shake:light', 'tap:forehead']) { w.mind.event({ type }); w.run(1600); }
  w.run(8000);
  const said = w.says().map((x) => x.text);
  assert.deepEqual(said, texts(mem('kai').lines));
  assert.ok(w.log.some((x) => x.k === 'feel' && x.name === 'dizzy'), 'reaction feels still happen');
  assert.ok(w.log.some((x) => x.k === 'chime'));
});

test('a scan mid-memory replays the cut line afterwards', () => {
  const progress = prog(['window']), w = world({ progress, lineMs: 3000 }); w.mind.setMode('idle');
  w.mind.event({ type: 'pat' }); w.run(2500); // first line is being said
  w.mind.setMode('busy'); w.run(10000); w.mind.setMode('idle'); w.run(15000);
  const said = w.says().map((x) => x.text);
  assert.deepEqual(said.filter((t) => t === mem('kai').lines[0].text).length, 2, 'cut line said again');
  assert.equal(said.at(-1), mem('kai').lines.at(-1).text);
});

test('blackout via 3 hard shakes; via rubs only when motion unavailable', () => {
  let p = prog(['window']), w = world({ progress: p, avail: () => all }); w.mind.setMode('idle');
  for (let i = 0; i < 3; i++) { w.mind.event({ type: 'rub' }); w.run(2000); }
  assert.ok(!p.has('blackout'), 'rubs ignored while motion works');
  for (let i = 0; i < 3; i++) { w.mind.event({ type: 'shake:hard' }); w.run(2000); }
  assert.ok(p.has('blackout'));
  p = prog(['window']); w = world({ progress: p, avail: () => ({ ...all, motion: false }) }); w.mind.setMode('idle');
  w.mind.event({ type: 'rub' }); w.run(2000); assert.ok(!p.has('blackout'));
  w.mind.event({ type: 'rub' }); w.run(100); assert.ok(p.has('blackout'));
});

test('dark and wave alternatives only without a camera', () => {
  let p = prog(['window']), w = world({ progress: p, avail: () => all }); w.mind.setMode('idle');
  w.mind.event({ type: 'coverEyes' }); w.mind.event({ type: 'stroke' }); w.run(100);
  assert.deepEqual(p.found, ['window']);
  p = prog(['window']); w = world({ progress: p, avail: () => ({ ...all, cam: false }) }); w.mind.setMode('idle');
  w.mind.event({ type: 'coverEyes' }); w.run(15000); w.mind.event({ type: 'stroke' }); w.run(100);
  assert.deepEqual(p.found, ['window', 'dark', 'wave']);
});

test('hint picks only reachable routes', () => {
  const p = prog(['window', 'kai']), w = world({ progress: p, avail: () => ({ motion: true, cam: false, mic: false }) });
  w.mind.setMode('idle'); w.mind.event({ type: 'greeted' }); w.run(20 * 60000, 500);
  const said = new Set(w.says().map((x) => x.text));
  for (const t of [...texts(mem('voice').hints), ...texts(mem('wave').hints), ...texts(mem('dark').hints)]) assert.ok(!said.has(t), 'unreachable hint: ' + t);
  assert.ok([...texts(mem('wave').altHints), ...texts(mem('dark').altHints)].some((t) => said.has(t)), 'an alt hint was given');
  assert.ok(![...texts(mem('chair').hints), ...texts(mem('room7').hints)].some((t) => said.has(t)), 'no heavy hints below 4');
});

test('hints wait at least 2 minutes between each other', () => {
  const p = prog(['window']), w = world({ progress: p });
  w.mind.setMode('idle'); w.mind.event({ type: 'greeted' }); w.run(30 * 60000, 500);
  const hintTexts = new Set(MEMORIES.flatMap((m) => [...m.hints, ...(m.altHints || [])]).map((u) => u.text));
  const at = w.says().filter((x) => hintTexts.has(x.text)).map((x) => x.t);
  assert.ok(at.length >= 3, 'some hints: ' + at.length);
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 120000);
});

test('permission ask after window when media unknown; answers', () => {
  const none = () => ({ motion: false, cam: false, mic: false });
  let p = prog(), w = world({ progress: p, avail: none }); w.mind.setMode('idle');
  w.mind.event({ type: 'greeted' }); w.run(65000);
  const said = w.says().map((x) => x.text);
  assert.ok(said.indexOf(PERMISSION.ask.text) > said.indexOf(mem('window').lines.at(-1).text));
  assert.ok(w.log.some((x) => x.k === 'ask'));
  w.mind.event({ type: 'media', ok: false }); w.run(3000);
  assert.ok(w.says().some((x) => x.text === PERMISSION.no.text)); assert.equal(p.media, 'declined');
  p = prog(); w = world({ progress: p, avail: none }); w.mind.setMode('idle');
  w.mind.event({ type: 'greeted' }); w.run(65000); w.mind.event({ type: 'media', ok: true }); w.run(3000);
  assert.ok(!w.says().some((x) => x.text === PERMISSION.no.text)); assert.equal(p.media, 'granted');
  p = prog(); p.setMedia('declined'); w = world({ progress: p, avail: none }); w.mind.setMode('idle');
  w.mind.event({ type: 'greeted' }); w.run(65000);
  assert.ok(!w.log.some((x) => x.k === 'ask'), 'not asked again');
});

test('stories with need wait for enough memories', () => {
  const firsts = (need) => STORIES.filter((s) => (s.need || 0) === need).map((s) => s.steps[0].text);
  let w = world({ progress: prog() }); w.mind.setMode('idle'); w.run(40 * 60000, 500);
  let said = new Set(w.says().map((x) => x.text));
  for (const n of [2, 4, 6, 8]) for (const t of firsts(n)) assert.ok(!said.has(t), 'too early: ' + t);
  w = world({ progress: prog(['window', 'kai', 'blackout', 'dark']) }); w.mind.setMode('idle'); w.run(60 * 60000, 500);
  said = new Set(w.says().map((x) => x.text));
  assert.ok([...firsts(2), ...firsts(4)].some((t) => said.has(t)), 'tinted story told');
  for (const n of [6, 8]) for (const t of firsts(n)) assert.ok(!said.has(t));
});

test('rescan n=3 unlocks name', () => {
  const p = prog(['window']), w = world({ progress: p }); w.mind.setMode('idle');
  w.mind.event({ type: 'rescan', n: 2 }); w.run(2000); assert.ok(!p.has('name'));
  w.mind.event({ type: 'rescan', n: 3 }); w.run(100); assert.ok(p.has('name'));
});

test('unlock(id) forces a memory (debug) and state shows found and focus', () => {
  const p = prog(), w = world({ progress: p }); w.mind.setMode('idle');
  w.mind.unlock('chair'); w.run(2500);
  assert.deepEqual(w.mind.state.found, ['chair']); assert.equal(w.mind.state.focus, 'memory');
});

test('a memory line cut by the display (scan started) is said again', () => {
  const progress = prog(['window']), w = world({ progress, lineMs: 3000 }); w.mind.setMode('idle');
  w.mind.event({ type: 'pat' }); w.run(2500);
  w.cut(); w.mind.setMode('busy'); w.run(10000); w.mind.setMode('idle'); w.run(15000);
  const said = w.says().map((x) => x.text);
  assert.equal(said.filter((t) => t === mem('kai').lines[0].text).length, 2, 'cut line said again: ' + said.join(' | '));
});

test('no permission ask when the browser has no camera/mic API', () => {
  const p = prog(), w = world({ progress: p, avail: () => ({ motion: false, cam: false, mic: false }), canAsk: () => false });
  w.mind.setMode('idle'); w.mind.event({ type: 'greeted' }); w.run(65000);
  assert.ok(p.has('window')); assert.ok(!w.log.some((x) => x.k === 'ask'));
  assert.ok(!w.says().some((x) => x.text === PERMISSION.ask.text));
});

test('coming home from a long reading does not count as stillness', () => {
  const p = prog(), w = world({ progress: p }); w.mind.setMode('idle');
  w.mind.event({ type: 'greeted' }); w.run(5000);
  w.mind.setMode('busy'); w.run(30000); w.mind.setMode('result'); w.run(25000);
  w.mind.event({ type: 'input' }); // pressing AGAIN
  w.mind.setMode('idle'); w.run(1000);
  assert.ok(!p.has('window'), 'not on the way home');
  w.run(40000);
  assert.ok(p.has('window'), 'after 40 s of real stillness');
});

/* ---- stage 3: the ending ---- */
const REACH7 = ['window', 'kai', 'blackout', 'dark', 'wave', 'name', 'chair']; // without mic and motion
const none = () => ({ motion: false, cam: false, mic: false });

test('unreachable: voice/room7/ceiling with no mic and no motion; empty with all senses', () => {
  let w = world({ progress: prog(['window']), avail: none });
  assert.deepEqual(w.mind.unreachable().sort(), ['ceiling', 'room7', 'voice']);
  w = world({ progress: prog(['window']), avail: () => all });
  assert.deepEqual(w.mind.unreachable(), []);
});
test('endingReady only when every reachable memory is found', () => {
  assert.equal(world({ progress: prog(REACH7), avail: none }).mind.endingReady(), true);
  assert.equal(world({ progress: prog(REACH7.slice(0, 6)), avail: none }).mind.endingReady(), false);
  assert.equal(world({ progress: prog(REACH7), avail: () => all }).mind.endingReady(), false);
  const ten = ['window', 'kai', 'blackout', 'dark', 'voice', 'wave', 'room7', 'name', 'chair', 'ceiling'];
  assert.equal(world({ progress: prog(ten), avail: () => all }).mind.endingReady(), true);
  assert.equal(world({ avail: none }).mind.endingReady(), false, 'no progress: never');
});
test('endingReady false once ended; no hints after the ending', () => {
  const p = prog(REACH7); p.setEnded();
  const w = world({ progress: p, avail: none });
  assert.equal(w.mind.endingReady(), false);
  w.mind.setMode('idle'); w.mind.event({ type: 'greeted' }); w.run(20 * 60000, 500);
  const hintTexts = new Set(MEMORIES.flatMap((m) => [...m.hints, ...(m.altHints || [])]).map((u) => u.text));
  assert.ok(!w.says().some((x) => hintTexts.has(x.text)));
});

// final review #1: senses release the mic/camera during a reading; what was live a moment ago still counts as reachable
test('endingReady: a granted mic stays reachable while its tracks are released for a reading', () => {
  let a = all;
  const w = world({ progress: prog(['window', 'kai', 'blackout', 'dark', 'wave', 'room7', 'name', 'chair', 'ceiling']), avail: () => a });
  w.mind.setMode('idle');
  w.mind.setMode('busy'); a = none(); // the scan starts, the tracks stop
  assert.equal(w.mind.endingReady(), false);
  assert.deepEqual(w.mind.unreachable(), []);
  w.mind.setMode('idle'); // back home and still no mic: now it really is gone
  assert.equal(w.mind.endingReady(), true);
});
// final review #2: a memory found but not yet told holds the ending back
test('endingReady waits until the last memory has been told', () => {
  const w = world({ progress: prog(REACH7.filter((id) => id !== 'chair')), avail: none });
  w.mind.setMode('idle');
  w.mind.unlock('chair');
  assert.equal(w.mind.endingReady(), false, 'queued, not told');
  w.run(60000);
  assert.notEqual(w.mind.state.focus, 'memory');
  assert.equal(w.mind.endingReady(), true, 'told');
});

/* ---- real-device bug fix: a hidden tab (2026-12-04) ---- */
test('away (tab hidden): senses do not unlock or react, she stays silent, and resumes on back', () => {
  const p = prog(['window', 'kai', 'blackout', 'dark']), w = world({ progress: p, avail: () => all });
  w.mind.setMode('idle'); w.mind.event({ type: 'greeted' }); w.run(1000);
  const before = w.says().length;
  w.mind.event({ type: 'left' });
  for (const type of ['wave', 'speaking', 'shake:hard', 'shake:hard', 'shake:hard', 'tap:hair']) { w.mind.event({ type }); w.run(500); }
  w.run(120000);
  assert.equal(w.says().length, before, 'silent while away: ' + w.says().slice(before).map((s) => s.text).join(' | '));
  assert.ok(!p.has('wave'), 'no wave unlock while away');
  w.mind.event({ type: 'back' }); w.mind.event({ type: 'returned', ms: 125000 }); w.run(100);
  assert.ok(p.has('chair'), 'the long absence itself still counts');
  w.run(20000);
  assert.ok(w.says().length > before, 'talks again after back');
});
test('away mid-memory: the cut line is said again when back', () => {
  const p = prog(['window']), w = world({ progress: p, avail: () => all, lineMs: 3000 });
  w.mind.setMode('idle'); w.mind.event({ type: 'greeted' }); w.run(1000);
  w.mind.event({ type: 'pat' }); w.run(2500); // the first line is being said
  assert.equal(w.says().at(-1).text, mem('kai').lines[0].text);
  w.mind.event({ type: 'left' }); w.cut(); w.run(30000);
  assert.equal(w.says().at(-1).text, mem('kai').lines[0].text, 'nothing said while away');
  w.mind.event({ type: 'back' }); w.run(15000);
  const said = w.says().map((x) => x.text);
  assert.equal(said.filter((t) => t === mem('kai').lines[0].text).length, 2, 'cut line said again');
  assert.equal(said.at(-1), mem('kai').lines.at(-1).text);
});
