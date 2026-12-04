// ?debug=1: a panel with Nova's mind state, live sensor values, and buttons that fire any event.
import { REACTIONS, MEMORIES } from './story.js?v=1796354416';

export function startDebug({ mind, senses, progress }) {
  const el = document.createElement('div');
  el.id = 'nova-debug';
  el.style.cssText = 'position:fixed;left:4px;top:4px;z-index:99;max-width:min(94vw,360px);max-height:70vh;overflow:auto;'
    + 'background:rgba(5,1,13,.82);color:#9ff;border:1px solid #0ff4;font:11px/1.3 ui-monospace,monospace;padding:4px;pointer-events:auto;touch-action:auto;';
  const keys = ['input', 'greeted', ...Object.keys(REACTIONS)];
  el.innerHTML = '<b style="cursor:pointer">NOVA DEBUG ▾</b><div class="body"><pre style="white-space:pre-wrap;margin:4px 0"></pre>'
    + '<button data-act="motion">enable motion</button> <button data-act="media">enable mic+cam</button><div class="evs"></div></div>';
  const evs = el.querySelector('.evs');
  for (const k of keys) {
    const b = document.createElement('button'); b.textContent = k; b.dataset.ev = k;
    b.style.cssText = 'font:10px monospace;margin:1px;padding:2px 4px;background:#102;color:#9ff;border:1px solid #0ff4';
    evs.appendChild(b);
  }
  // unlock any memory (skips the order), or start over
  const mems = document.createElement('div'); mems.textContent = 'memories: ';
  for (const m of MEMORIES) {
    const b = document.createElement('button'); b.textContent = m.id; b.dataset.mem = m.id;
    b.style.cssText = 'font:10px monospace;margin:1px;padding:2px 4px;background:#201;color:#fbf;border:1px solid #f0f4';
    mems.appendChild(b);
  }
  const rs = document.createElement('button'); rs.textContent = 'reset progress'; rs.dataset.act = 'reset'; mems.appendChild(rs);
  evs.after(mems);
  const body = el.querySelector('.body'), pre = el.querySelector('pre');
  el.querySelector('b').onclick = () => { body.style.display = body.style.display === 'none' ? '' : 'none'; };
  el.addEventListener('pointerdown', (e) => e.stopPropagation(), true); // the panel is not part of the app's input
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ev) mind.event({ type: b.dataset.ev, ms: 12000, n: 3 });
    if (b.dataset.mem) mind.unlock(b.dataset.mem);
    if (b.dataset.act === 'reset' && progress) { progress.reset(); location.reload(); }
    if (b.dataset.act === 'motion') senses.enableMotion().then((ok) => { b.textContent = 'motion: ' + ok; });
    if (b.dataset.act === 'media') senses.enableMedia().then((r) => { b.textContent = `mic ${r.mic} · cam ${r.cam}`; });
  });
  document.body.appendChild(el);
  const round = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? (Number.isFinite(v) ? Math.round(v * 100) / 100 : String(v)) : v)));
  setInterval(() => {
    const s = mind.state, t = performance.now();
    pre.textContent = JSON.stringify(round({
      mode: s.mode, focus: s.focus, found: s.found, speaking: s.speaking, last: s.lastEvent, story: s.story, mood: s.mood,
      avail: senses.available(),
      quiet: (t - s.lastSpoke) / 1000, talkIn: (s.nextTalk - t) / 1000, sinceInput: (t - s.lastInput) / 1000,
      senses: senses.values,
    }), null, 1);
  }, 250);
}
