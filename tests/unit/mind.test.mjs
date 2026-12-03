import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMind } from '../../mind.js';
import * as story from '../../story.js';

// fake world: clock, seeded rand, an actor that records and finishes lines after `lineMs` (or never)
function world({ lineMs = 1500, hour = 14 } = {}) {
  let t = 0, seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const log = [], pending = [];
  const actor = {
    say(text, say, onDone) { log.push({ k: 'say', text, t }); if (lineMs !== Infinity) pending.push({ at: t + lineMs, onDone }); },
    feel(name, ms) { log.push({ k: 'feel', name, t }); },
    sign(kind) { log.push({ k: 'sign', kind, t }); },
    base(face, amt) { log.push({ k: 'base', face, amt, t }); },
    act(name, data) { log.push({ k: 'act', name, t }); },
  };
  const mind = createMind({ actor, story, now: () => t, rand, hour: () => hour });
  const run = (ms, step = 100) => {
    for (let e = 0; e < ms; e += step) {
      t += step;
      for (let i = pending.length - 1; i >= 0; i--) if (pending[i].at <= t) { const p = pending.splice(i, 1)[0]; p.onDone && p.onDone(); }
      mind.tick(step);
    }
  };
  return { mind, log, run, at: () => t, says: () => log.filter((x) => x.k === 'say') };
}

test('silent for 40 s of idle ticks except body acts', () => {
  const w = world(); w.mind.setMode('idle'); w.run(40000);
  assert.equal(w.says().length, 0);
  assert.equal(w.log.filter((x) => x.k === 'feel').length, 0);
  assert.ok(w.log.filter((x) => x.k === 'act').every((x) => ['glance', 'tilt'].includes(x.name)));
  assert.ok(w.log.some((x) => x.k === 'act'), 'some body language in 40 s');
});

test('small talk never closer than 45 s and never two lines overlap', () => {
  const w = world(); w.mind.setMode('dream');
  for (let i = 0; i < 20; i++) { w.run(30000); w.mind.event({ type: 'input' }); } // keep input fresh so no stories
  const s = w.says();
  assert.ok(s.length >= 3, 'talks sometimes: ' + s.length);
  for (let i = 1; i < s.length; i++) assert.ok(s[i].t - s[i - 1].t >= 45000 + 1500 - 100, `gap ${s[i].t - s[i - 1].t}`);
});

test('story only after 60 s without input; input aborts it', () => {
  const w = world(); w.mind.setMode('idle');
  const storyTexts = new Set(story.STORIES.flatMap((s) => s.steps.map((x) => x.text)));
  w.run(59000);
  assert.ok(!w.says().some((x) => storyTexts.has(x.text)), 'no story before 60 s');
  w.run(70000);
  const told = w.says().filter((x) => storyTexts.has(x.text));
  assert.ok(told.length >= 1, 'a story started');
  // start another long quiet spell, then interrupt right after the first step
  const w2 = world(); w2.mind.setMode('idle'); w2.run(61000);
  let first = w2.says().findIndex((x) => storyTexts.has(x.text));
  while (first < 0) { w2.run(500); first = w2.says().findIndex((x) => storyTexts.has(x.text)); }
  w2.mind.event({ type: 'input' }); w2.run(10000);
  assert.equal(w2.says().filter((x) => storyTexts.has(x.text)).length, 1, 'aborted after one step');
});

test('speech lock released after 15 s if onDone never fires', () => {
  const w = world({ lineMs: Infinity }); w.mind.setMode('idle');
  w.mind.event({ type: 'tap:forehead' });
  assert.equal(w.says().length, 1);
  assert.equal(w.mind.state.speaking, true);
  w.run(14900); assert.equal(w.mind.state.speaking, true);
  w.run(200); assert.equal(w.mind.state.speaking, false);
  w.mind.event({ type: 'shake:hard' });
  assert.equal(w.says().length, 2);
});

test('reaction while speaking performs feel but not say', () => {
  const w = world({ lineMs: 5000 }); w.mind.setMode('idle');
  w.mind.event({ type: 'tap:forehead' }); w.run(2000);
  w.mind.event({ type: 'shake:hard' });
  assert.equal(w.says().length, 1);
  assert.ok(w.log.some((x) => x.k === 'feel' && x.name === 'angry'));
});

test('escalation: three tap:forehead within 20 s use levels 0,1,2', () => {
  const w = world({ lineMs: 500 }); w.mind.setMode('idle');
  for (let i = 0; i < 3; i++) { w.mind.event({ type: 'tap:forehead' }); w.run(2000); }
  const feels = w.log.filter((x) => x.k === 'feel').map((x) => x.name);
  assert.deepEqual(feels, ['surprised', 'pout', 'angry']);
  w.run(25000); w.mind.event({ type: 'tap:forehead' });
  assert.equal(w.log.filter((x) => x.k === 'feel').at(-1).name, 'surprised', 'back to level 0 after 20 s');
});

test('a repeat within 1.5 s is ignored entirely', () => {
  const w = world(); w.mind.setMode('idle');
  w.mind.event({ type: 'tap:nose' }); w.run(500); w.mind.event({ type: 'tap:nose' });
  assert.equal(w.log.filter((x) => x.k === 'feel').length, 1);
});

test('spam ignores taps for 8 s', () => {
  const w = world({ lineMs: 500 }); w.mind.setMode('idle');
  w.mind.event({ type: 'spam' }); w.run(2000);
  const n = w.log.length;
  w.mind.event({ type: 'tap:cheek' }); w.mind.event({ type: 'pat' });
  assert.equal(w.log.length, n, 'ignored');
  w.run(6500); w.mind.event({ type: 'tap:cheek' });
  assert.ok(w.log.length > n, 'listens again after 8 s');
});

test('busy mode ignores tap and speaking; result + shake → dizzy feel only', () => {
  const w = world(); w.mind.setMode('busy');
  w.mind.event({ type: 'tap:hair' }); w.mind.event({ type: 'speaking' }); w.mind.event({ type: 'shake:hard' });
  w.run(60000);
  assert.equal(w.log.filter((x) => x.k !== 'base').length, 0);
  w.mind.setMode('result'); w.mind.event({ type: 'shake:light' });
  assert.deepEqual(w.log.filter((x) => x.k !== 'base').map((x) => x.k + ':' + (x.name || '')), ['feel:dizzy']);
});

test('mood: three spams → base pout; decays back to smile after ~3 min', () => {
  const w = world({ lineMs: 500 }); w.mind.setMode('idle');
  for (let i = 0; i < 3; i++) { w.mind.event({ type: 'spam' }); w.run(2000); }
  assert.equal(w.log.filter((x) => x.k === 'base').at(-1).face, 'pout');
  w.run(180000);
  assert.equal(w.log.filter((x) => x.k === 'base').at(-1).face, 'smile');
});

test('small talk respects mode and time of day', () => {
  const w = world({ hour: 3 }); w.mind.setMode('idle');
  for (let i = 0; i < 40; i++) { w.run(30000); w.mind.event({ type: 'input' }); }
  const byText = Object.fromEntries(story.SMALL_TALK.map((u) => [u.text, u.when]));
  for (const s of w.says()) assert.ok([undefined, 'idle', 'night'].includes(byText[s.text]), s.text);
});

test('mood face is re-sent on every mode change (Nova resets her face when the app mode changes)', () => {
  const w = world(); w.mind.setMode('idle');
  w.mind.event({ type: 'spam' }); w.run(2000); w.mind.event({ type: 'spam' }); w.run(200);
  assert.equal(w.log.filter((x) => x.k === 'base').at(-1).face, 'pout');
  const n = w.log.length;
  w.mind.setMode('dream');
  const after = w.log.slice(n).filter((x) => x.k === 'base');
  assert.equal(after.length, 1, 'base sent again after setMode');
  assert.equal(after[0].face, 'pout');
});
