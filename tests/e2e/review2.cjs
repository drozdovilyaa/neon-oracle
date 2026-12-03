// Stage 2 review fixes: a desktop mouse visitor gets greeted (so her memories can begin);
// a line skipped because another voice is playing is reported as cut (a memory line is said again, not lost).
const { open, checker } = require('./harness.cjs');
(async () => {
  const c = checker('review2');
  // 1. desktop: the mouse wakes her by moving; the next click greets her
  let h = await open('?test=1&reset=1', { context: { viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false } });
  let page = h.page;
  await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 15000 });
  await page.mouse.move(100, 700); await page.mouse.move(400, 700, { steps: 10 }); await page.waitForTimeout(600);
  c.ok(!(await page.evaluate(() => document.querySelector('#app').classList.contains('dreaming'))), 'mouse move wakes her');
  await page.mouse.click(1200, 760); await page.waitForTimeout(500);
  c.ok(await page.evaluate(() => __mind.state.greeted), 'a click after waking greets her (memories can begin)');
  c.ok(!!(await page.evaluate(() => window.__greeting)), 'greeting spoken');
  c.ok(h.errors.length === 0, 'no page errors: ' + h.errors.join(' | '));
  await h.close();

  // 2. a line while the greeting plays is skipped and reported as cut
  h = await open('?test=1&reset=1'); page = h.page; const { touch } = h;
  await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 15000 });
  await touch('touchStart', 30, 700); for (let i = 1; i <= 8; i++) { await touch('touchMove', 30 + i * 30, 700); await page.waitForTimeout(16); }
  await touch('touchEnd');
  c.ok(await page.waitForFunction(() => NeonAudio.speaking, null, { timeout: 8000 }).then(() => true, () => false), 'greeting is playing');
  const info = await page.evaluate(() => new Promise((res) => __actor.say('MY HAIR?', 'My hair?', (i) => res(i || null))));
  c.ok(!!(info && info.cut), 'skipped line reported as cut: ' + JSON.stringify(info));
  c.ok(h.errors.length === 0, 'no page errors: ' + h.errors.join(' | '));
  await h.close(); c.done();
})().catch((e) => { console.error(e); process.exit(1); });
