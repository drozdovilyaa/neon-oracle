// Stage 2: memories. Memory 1 after stillness, the permission prompt, a pat, the rub alternative (no motion here),
// what a returning visitor sees, ?reset=1, and a memory found during the ritual told only back home.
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

  // 1. fresh visit: wake, then stay still → memory 1, then she asks to see and hear you
  c.ok((await found()).length === 0, 'reset: nothing found');
  await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 15000 });
  await wakeSwipe();
  c.ok((await page.evaluate(() => window.__greeting)) === (await page.evaluate(() => S.GREETINGS.first.say)), 'first-visit greeting');
  await page.waitForTimeout(44000);
  c.ok(JSON.stringify(await found()) === '["window"]', 'memory 1 after stillness: ' + JSON.stringify(await found()));
  await page.waitForTimeout(9000);
  const w = await mem('window'), s1 = await said();
  c.ok(w.every((t) => s1.includes(t)), 'memory 1 told: ' + s1.join(' | '));
  c.ok((await page.evaluate(() => __layers.ids)).includes('window'), 'window layer drawn');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#ask')).display !== 'none', null, { timeout: 8000 }).catch(() => {});
  c.ok(await page.evaluate(() => getComputedStyle(document.querySelector('#ask')).display !== 'none'), 'permission button shown');
  c.ok((await said()).includes(await page.evaluate(() => S.PERMISSION.ask.text)), 'she asks to see and hear you');
  await page.evaluate(() => document.querySelector('#ask .no').click()); await page.waitForTimeout(2500);
  c.ok(await page.evaluate(() => getComputedStyle(document.querySelector('#ask')).display === 'none'), 'button gone after ×');
  c.ok((await page.evaluate(() => __progress.media)) === 'declined', 'declined remembered');

  // 2. a pat on her hair → Kai
  const hair = await find('hair');
  for (let i = 0; i < 4; i++) { await Promise.all([touch('touchStart', hair.x, hair.y), touch('touchEnd')]); await page.waitForTimeout(180); }
  await page.waitForTimeout(300);
  c.ok((await found()).includes('kai'), 'pat → kai: ' + JSON.stringify(await found()) + ' last ' + await page.evaluate(() => __mind.state.lastEvent + ' ' + __mind.state.mode + ' ' + __mind.state.focus));

  // 3. no motion sensor here: rubbing her fast twice → the blackout memory
  const f = await page.evaluate(() => N.faceCenter());
  for (let r = 0; r < 2; r++) {
    await touch('touchStart', f.x, f.y + 60);
    // all moves sent at once (CDP keeps their order): a real fast rub, not slowed by round trips
    await Promise.all(Array.from({ length: 6 }, (_, i) => touch('touchMove', f.x + (i % 2 ? 0 : 80), f.y + 60)));
    await touch('touchEnd'); await page.waitForTimeout(1700);
  }
  c.ok((await found()).includes('blackout'), 'rub ×2 → blackout: ' + JSON.stringify(await found()) + ' last ' + await page.evaluate(() => __mind.state.lastEvent));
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

  // 5. a memory found during the ritual is saved at once and told back home
  await page.evaluate(() => ['window', 'kai', 'blackout', 'dark'].forEach((id) => __progress.add(id, true)));
  await wakeSwipe().catch(() => {});
  const pad = await page.locator('#pad').boundingBox(), px = pad.x + pad.width / 2, py = pad.y + pad.height / 2;
  await touch('touchStart', px, py); await page.waitForTimeout(3400); await touch('touchEnd');
  const nScan = (await h.lines()).length;
  await page.evaluate(() => { let hidden = true; Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); window.__unhide = () => { hidden = false; document.dispatchEvent(new Event('visibilitychange')); }; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(11000);
  await page.waitForFunction(() => document.querySelector('#app').dataset.state === 'result', null, { timeout: 15000 });
  await page.evaluate(() => __unhide()); await page.waitForTimeout(500);
  c.ok((await found()).includes('chair'), 'chair saved during the result');
  await page.waitForTimeout(3000);
  c.ok((await h.lines()).length === nScan, 'nothing said during the ritual');
  await page.evaluate(() => document.querySelector('#again').click());
  await page.waitForTimeout(9000);
  const chair = await mem('chair');
  c.ok((await said()).includes(chair[0]), 'chair told back home');

  // 6. ?reset=1 starts over
  await page.goto(h.base + '?test=1&reset=1'); await page.waitForFunction(() => document.querySelector('#nova.ready'), null, { timeout: 90000 });
  c.ok((await found()).length === 0 && (await page.evaluate(() => __layers.ids.length)) === 0, 'reset clears memories and layers');
  c.ok(!/reset=1/.test(await page.evaluate(() => location.search)), 'reset param removed from the URL');
  c.ok(h.errors.length === 0, 'no page errors: ' + h.errors.join(' | '));
  await h.close(); c.done();
})().catch((e) => { console.error(e); process.exit(1); });
