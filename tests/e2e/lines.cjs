// One line system: lines never overlap, every line reports done (also muted / without audio).
const { open, checker } = require('./harness.cjs');
(async () => {
  const c = checker('lines');
  const h = await open('?test=1'); const { page } = h;
  await page.waitForTimeout(800);
  c.ok(await page.evaluate(() => !!window.__actor && typeof window.__actor.say === 'function'), '__actor exposed with ?test=1');
  // two lines back to back: the second replaces the first, both report done, no overlap
  await page.evaluate(() => { window.__done = []; __actor.say('I SEE YOU', 'I see you', () => __done.push(1)); __actor.say('HI THERE', 'Hi there', () => __done.push(2)); });
  await page.waitForTimeout(6000);
  const lines = await h.lines();
  c.ok(lines.length === 2, 'two lines recorded: ' + JSON.stringify(lines));
  c.ok(lines.every((l, i) => i === 0 || l.on >= lines[i - 1].off), 'no overlap');
  c.ok((await page.evaluate(() => __done.sort().join())) === '1,2', 'both onDone fired');
  // muted: text still shows, lips move, done within 2.4 s
  const r = await page.evaluate(() => new Promise((res) => {
    NeonAudio.setMuted(true); const t0 = performance.now(); let shown = false;
    __actor.say('WHO ARE YOU?', 'Who are you?', () => res({ ms: performance.now() - t0, shown }));
    shown = document.querySelector('#line').classList.contains('show');
  }));
  c.ok(r.shown, 'muted line is shown');
  c.ok(r.ms < 2400, 'muted onDone in ' + Math.round(r.ms) + ' ms');
  // awake (not dreaming): lines show too
  await h.touch('touchStart', 60, 500); for (let i = 1; i <= 8; i++) await h.touch('touchMove', 60 + i * 30, 500);
  await h.touch('touchEnd'); await page.waitForTimeout(600);
  const awake = await page.evaluate(() => { __actor.say('HI THERE', 'Hi there', () => {}); return !document.querySelector('#app').classList.contains('dreaming') && document.querySelector('#line').classList.contains('show'); });
  c.ok(awake, 'line shows while awake');
  c.ok(!(await page.evaluate(() => getComputedStyle(document.querySelector('#hint')).opacity === '1')), 'hint hidden while she speaks');
  c.ok(h.errors.length === 0, 'no page errors: ' + h.errors.join(' | '));
  await h.close(); c.done();
})().catch((e) => { console.error(e); process.exit(1); });
