// Real-device bug: hiding the tab (switching apps) let her senses keep running in the background and her lines
// pile up, then play one after another on return. While hidden: no lines, nothing found, camera released,
// the line she was saying stops. Back: the camera comes back and she does not burst into a queue of lines.
const { open, checker } = require('./harness.cjs');

(async () => {
  const c = checker('hidden');
  const h = await open('?test=1', {
    https: true, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    context: { ignoreHTTPSErrors: true, permissions: ['camera'] },
    storage: { 'neon-oracle-mind': JSON.stringify({ v: 2, chapter: 1, picked: { 0: 'window' }, found: ['window'], shapes: {}, visits: 1, media: 'granted' }) },
  });
  const { page, touch } = h;
  await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 30000 });
  await touch('touchStart', 30, 600); for (let i = 1; i <= 8; i++) { await touch('touchMove', 30 + i * 30, 600); await page.waitForTimeout(16); } await touch('touchEnd');
  await page.waitForFunction(() => __senses.available().cam, null, { timeout: 15000 }).catch(() => {});
  c.ok(await page.evaluate(() => __senses.available().cam), 'camera on while she is home');
  // hide while she is saying something
  await page.waitForFunction(() => document.querySelector('#app').classList.contains('speaking-line'), null, { timeout: 30000 }).catch(() => {});
  const found0 = JSON.stringify(await page.evaluate(() => __progress.found)), n0 = (await h.lines()).length;
  await page.evaluate(() => {
    let hidden = true; Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    window.__unhide = () => { hidden = false; document.dispatchEvent(new Event('visibilitychange')); };
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(1000);
  c.ok(!(await page.evaluate(() => document.querySelector('#app').classList.contains('speaking-line'))), 'her line stops when the tab hides');
  c.ok((await page.evaluate(() => NeonAudio.speaking)) === false, 'her voice stops when the tab hides');
  await page.waitForTimeout(25000);
  const during = (await h.lines()).slice(n0).map((l) => l.text);
  c.ok(during.length === 0, 'no lines while hidden: ' + JSON.stringify(during));
  c.ok(JSON.stringify(await page.evaluate(() => __progress.found)) === found0, 'nothing found while hidden: ' + JSON.stringify(await page.evaluate(() => __progress.found)));
  c.ok((await page.evaluate(() => __senses.values.cam)) === false, 'camera released while hidden');
  await page.evaluate(() => __unhide());
  await page.waitForTimeout(8000);
  const after = (await h.lines()).slice(n0).map((l) => l.text);
  c.ok(after.length <= 3, 'no burst of lines on return: ' + JSON.stringify(after));
  c.ok(await page.evaluate(() => __senses.values.cam), 'camera back after return');
  c.ok(h.errors.length === 0, 'no page errors ' + h.errors.join(' | '));
  await h.close();
  c.done();
})().catch((e) => { console.error(e); process.exit(1); });
