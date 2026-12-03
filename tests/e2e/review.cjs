// Final-review fixes: no text-only line while another voice plays (the greeting);
// an iOS-style pointercancel mid-hold on her is not a tap, and the real lift still counts (long press).
const { open, checker } = require('./harness.cjs');
(async () => {
  const c = checker('review');
  const h = await open('?test=1&idle=1'); const { page, touch } = h;
  await page.evaluate(async () => {
    const src = [...document.scripts].find((s) => s.type === 'module').src, app = await (await fetch(src)).text();
    window.N = (await import(new URL(app.match(/from '(\.\/nova\.js[^']*)'/)[1], src).href)).Nova;
  });
  // 1. wake her from dreaming: the greeting plays; a line during it is skipped (and still reports done)
  await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 15000 });
  await touch('touchStart', 30, 700); for (let i = 1; i <= 8; i++) { await touch('touchMove', 30 + i * 30, 700); await page.waitForTimeout(16); }
  await touch('touchEnd');
  const greeting = await page.waitForFunction(() => NeonAudio.speaking, null, { timeout: 8000 }).then(() => true, () => false);
  c.ok(greeting, 'greeting is playing');
  const r = await page.evaluate(() => { let done = false; __actor.say('MY HAIR?', 'My hair?', () => { done = true; }); return { shown: document.querySelector('#line').classList.contains('show'), done }; });
  c.ok(!r.shown, 'no text-only line over the greeting');
  c.ok(r.done, 'skipped line still reports done');
  await page.waitForFunction(() => !NeonAudio.speaking, null, { timeout: 15000 });
  // 2. hold on her face; the browser cancels the pointer mid-hold (iOS); the lift after 900 ms is a long press
  await page.evaluate(() => { window.__pid = null; addEventListener('pointerdown', (e) => { window.__pid = e.pointerId; }, { capture: true, once: true }); __mind.state; });
  const f = await page.evaluate(() => N.faceCenter());
  await touch('touchStart', f.x, f.y + 30);
  await page.waitForTimeout(150);
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointercancel', { pointerId: __pid, pointerType: 'touch' })));
  await page.waitForTimeout(150);
  const midHold = await page.evaluate(() => __mind.state.lastEvent);
  c.ok(!String(midHold).startsWith('tap:'), 'cancel mid-hold is not a tap: ' + midHold);
  await page.waitForTimeout(700);
  await touch('touchEnd'); await page.waitForTimeout(200);
  const ev = await page.evaluate(() => __mind.state.lastEvent);
  c.ok(ev === 'longPress', 'lift after the cancel is a long press: ' + ev);
  c.ok(h.errors.length === 0, 'no page errors: ' + h.errors.join(' | '));
  await h.close(); c.done();
})().catch((e) => { console.error(e); process.exit(1); });
