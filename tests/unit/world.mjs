// fake world for mind tests: clock, seeded rand, an actor that records and finishes lines after `lineMs` (or never)
import { createMind } from '../../mind.js';
import * as story from '../../story.js';

export function world({ lineMs = 1500, hour = 14, progress, avail, canAsk } = {}) {
  let t = 0, seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const log = [], pending = [];
  const actor = {
    say(text, say, onDone) { log.push({ k: 'say', text, t }); if (lineMs !== Infinity) pending.push({ at: t + lineMs, onDone }); },
    feel(name, ms) { log.push({ k: 'feel', name, t }); },
    sign(kind) { log.push({ k: 'sign', kind, t }); },
    base(face, amt) { log.push({ k: 'base', face, amt, t }); },
    act(name, data) { log.push({ k: 'act', name, t }); },
    discover(id) { log.push({ k: 'discover', id, t }); },
    chime() { log.push({ k: 'chime', t }); },
    ask() { log.push({ k: 'ask', t }); },
  };
  const mind = createMind({ actor, story, now: () => t, rand, hour: () => hour, progress, avail, canAsk });
  const run = (ms, step = 100) => {
    for (let e = 0; e < ms; e += step) {
      t += step;
      for (let i = pending.length - 1; i >= 0; i--) if (pending[i].at <= t) { const p = pending.splice(i, 1)[0]; p.onDone && p.onDone(); }
      mind.tick(step);
    }
  };
  // the display cut every line in progress (a scan started): onDone({ cut: true })
  const cut = () => { for (const p of pending.splice(0)) p.onDone && p.onDone({ cut: true }); };
  return { mind, log, run, cut, at: () => t, says: () => log.filter((x) => x.k === 'say') };
}
