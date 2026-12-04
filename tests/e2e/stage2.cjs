// Stage 2: memories through the first chapters. Memory 1 after stillness, a pat (chapter 1), the camera-only ask and
// her eyes in place of the lens (chapter 2), what a returning visitor sees, and ?reset=1.
const { open, checker } = require('./harness.cjs');
(async () => {
  const c = checker('stage2');
  const h = await open('?test=1&reset=1', { https: true, context: { ignoreHTTPSErrors: true } }); const { page, touch } = h; // https: she can ask for camera + mic
  await page.evaluate(async () => {
    const src = [...document.scripts].find((s) => s.type === 'module').src, app = await (await fetch(src)).text();
    window.N = (await import(new URL(app.match(/from '(\.\/nova\.js[^']*)'/)[1], src).href)).Nova;
    window.S = await import(new URL(app.match(/from '(\.\/story\.js[^']*)'/)[1], src).href);
  });
  const mem = (id) => page.evaluate((id) => S.MEMORIES.find((m) => m.id === id).lines.map((l) => l.text), id);
  const said = async () => (await h.lines()).map((l) => l.text);
  const found = () => page.evaluate(() => __progress.found);
  const wakeSwipe = async () => {
    await touch('touchStart', 30, 700); for (let i = 1; i <= 8; i++) { await touch('touchMove', 30 + i * 30, 700); await page.waitForTimeout(16); }
    await touch('touchEnd'); await page.waitForTimeout(900);
  };
  const find = (want) => page.evaluate((want) => { const f = N.faceCenter(); for (let dy = 0; dy < 260; dy += 3) for (const dx of [0, -20, 20, -40, 40]) { const k = N.regionAt(f.x + dx, f.y - dy); if (k === want) return { x: f.x + dx, y: f.y - dy }; } return null; }, want);

  // 1. fresh visit: wake, the stillness ask, then stay still → the window; the next chapter opens after a breather
  c.ok((await found()).length === 0, 'reset: nothing found');
  await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 15000 });
  await wakeSwipe();
  c.ok((await page.evaluate(() => window.__greeting)) === (await page.evaluate(() => S.GREETINGS.first.say)), 'first-visit greeting');
  await page.waitForTimeout(10500);
  c.ok((await said()).includes(await page.evaluate(() => S.CHAPTERS[0].ask.afterGreet.text)), 'she asks you to stay with her');
  await page.waitForFunction(() => __progress.found.length > 0, null, { timeout: 20000 }).catch(() => {});
  c.ok(JSON.stringify(await found()) === '["window"]', 'memory 1 after stillness: ' + JSON.stringify(await found()));
  const kaiOpener = await page.evaluate(() => S.CHAPTERS[1].opener.text);
  await page.waitForFunction((t) => (window.__lines || []).some((l) => l.text === t), kaiOpener, { timeout: 40000 }).catch(() => {});
  const w = await mem('window'), s1 = await said();
  c.ok(w.every((t) => s1.includes(t)), 'memory 1 told: ' + s1.join(' | '));
  c.ok((await page.evaluate(() => __layers.ids)).includes('window'), 'window layer drawn');
  c.ok(s1.includes(kaiOpener), 'chapter 1 opens');
  await page.waitForTimeout(1500);

  // 2. a pat on her hair → Kai
  const hair = await find('hair');
  for (let i = 0; i < 4; i++) { await Promise.all([touch('touchStart', hair.x, hair.y), touch('touchEnd')]); await page.waitForTimeout(180); }
  await page.waitForTimeout(300);
  c.ok((await found()).includes('kai'), 'pat → kai: ' + JSON.stringify(await found()) + ' last ' + await page.evaluate(() => __mind.state.lastEvent + ' ' + JSON.stringify(__mind.state.plot)));

  // 3. the blackout chapter asks for the camera only; declined, her eyes stand in for the lens
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#ask')).display !== 'none', null, { timeout: 45000 }).catch(() => {});
  c.ok(await page.evaluate(() => getComputedStyle(document.querySelector('#ask')).display !== 'none'), 'permission button shown');
  c.ok((await said()).includes(await page.evaluate(() => S.PERMISSION.ask.text)), 'she asks to borrow your camera');
  await page.evaluate(() => document.querySelector('#ask .no').click()); await page.waitForTimeout(2500);
  c.ok(await page.evaluate(() => getComputedStyle(document.querySelector('#ask')).display === 'none'), 'button gone after ×');
  c.ok((await page.evaluate(() => __progress.media)) === 'declined', 'declined remembered');
  const eyes = await find('eyes');
  await touch('touchStart', eyes.x, eyes.y); await page.waitForTimeout(4300); await touch('touchEnd');
  await page.waitForTimeout(300);
  c.ok((await found()).includes('blackout'), 'eyes covered → blackout: ' + JSON.stringify(await found()) + ' last ' + await page.evaluate(() => __mind.state.lastEvent));
  await page.waitForTimeout(12000);
  c.ok(Math.abs((await page.evaluate(() => N.warmth)) - 0.3) < 1e-6, 'hair warmer with 3 memories');

  // 4. a returning visitor: layers at once, the returning greeting, no memory re-told
  await page.goto(h.base + '?test=1'); await page.waitForFunction(() => document.querySelector('#nova.ready'), null, { timeout: 90000 });
  await page.evaluate(async () => {
    const src = [...document.scripts].find((s) => s.type === 'module').src, app = await (await fetch(src)).text();
    window.S = await import(new URL(app.match(/from '(\.\/story\.js[^']*)'/)[1], src).href);
  });
  c.ok(JSON.stringify(await page.evaluate(() => __layers.ids)) === JSON.stringify(await found()), 'layers at load = found');
  await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 15000 });
  await wakeSwipe();
  c.ok((await page.evaluate(() => window.__greeting)) === (await page.evaluate(() => S.GREETINGS.returningFound.say || S.GREETINGS.returningFound.text)), 'returning greeting: ' + await page.evaluate(() => window.__greeting));
  await page.waitForTimeout(5000);
  const memLines = (await Promise.all(['window', 'kai', 'blackout'].map(mem))).flat();
  c.ok(!(await said()).some((t) => memLines.includes(t)), 'no memory re-told');
  c.ok((await page.evaluate(() => __progress.visits)) === 2, 'second visit');

  // 5. ?reset=1 starts over
  await page.goto(h.base + '?test=1&reset=1'); await page.waitForFunction(() => document.querySelector('#nova.ready'), null, { timeout: 90000 });
  c.ok((await found()).length === 0 && (await page.evaluate(() => __layers.ids.length)) === 0, 'reset clears memories and layers');
  c.ok(!/reset=1/.test(await page.evaluate(() => location.search)), 'reset param removed from the URL');
  c.ok(h.errors.length === 0, 'no page errors: ' + h.errors.join(' | '));
  await h.close(); c.done();
})().catch((e) => { console.error(e); process.exit(1); });
