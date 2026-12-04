// (DeviceMotionEvent only exists in secure contexts; the test origin is http, so plain events stand in.)
// Stage 1 wiring: taps on Nova, shakes, leaving the app, quiet idle, and the ritual still works.
const { open, checker } = require('./harness.cjs');
(async () => {
  const c = checker('stage1');
  // the story already ended: this test is about stage 1 behaviour (no story beats or hints after 40 s of quiet)
  const picked = { 0: 'window', 1: 'kai', 2: 'blackout', 3: 'chip', 4: 'room7', 5: 'chair', 6: 'name' };
  const save = { v: 2, chapter: 8, picked, found: Object.values(picked), shapes: {}, ended: true, visits: 1, media: 'declined' };
  const h = await open('?test=1', { storage: { 'neon-oracle-mind': JSON.stringify(save) } }); const { page, touch } = h;
  await page.evaluate(async () => {
    const src = [...document.scripts].find((s) => s.type === 'module').src, app = await (await fetch(src)).text();
    window.N = (await import(new URL(app.match(/from '(\.\/nova\.js[^']*)'/)[1], src).href)).Nova;
  });
  await page.waitForTimeout(1500);
  c.ok(await page.evaluate(() => !!window.__mind), '__mind exposed');
  const find = (want) => page.evaluate((want) => { const f = N.faceCenter(); for (let dy = 0; dy < 260; dy += 3) for (const dx of [0, -20, 20, -40, 40]) { const k = N.regionAt(f.x + dx, f.y - dy); if (k === want) return { x: f.x + dx, y: f.y - dy }; } return null; }, want);
  // start and end sent together (CDP keeps their order): a quick tap even when the machine is busy
  const tapAt = (p) => Promise.all([touch('touchStart', p.x, p.y), touch('touchEnd')]);

  // 1. dreaming: patting her hair is an interaction, not a wake-up
  const hair = await find('hair');
  c.ok(!!hair, 'found her hair on screen');
  for (let i = 0; i < 4; i++) { await tapAt(hair); await page.waitForTimeout(180); }
  await page.waitForTimeout(300);
  c.ok((await page.evaluate(() => __mind.state.lastEvent)) === 'pat', 'pat reached the mind: ' + await page.evaluate(() => __mind.state.lastEvent));
  c.ok(await page.evaluate(() => document.querySelector('#app').classList.contains('dreaming')), 'still dreaming after patting her');

  // 2. a swipe on empty space wakes her
  await touch('touchStart', 30, 700); for (let i = 1; i <= 8; i++) { await touch('touchMove', 30 + i * 30, 700); await page.waitForTimeout(16); }
  await touch('touchEnd'); await page.waitForTimeout(800);
  c.ok(!(await page.evaluate(() => document.querySelector('#app').classList.contains('dreaming'))), 'swipe elsewhere wakes her');

  // 3. a hard shake
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.dispatchEvent(Object.assign(new Event('devicemotion'), { acceleration: { x: 30, y: 0, z: 0 } })));
  await page.waitForTimeout(200);
  c.ok((await page.evaluate(() => __mind.state.lastEvent)) === 'shake:hard', 'shake:hard reached the mind');

  // 4. leaving the app for 10.5 s → a "back" line
  await page.evaluate(() => { let hidden = true; Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); window.__unhide = () => { hidden = false; document.dispatchEvent(new Event('visibilitychange')); }; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(10500);
  const before = (await h.lines()).length;
  await page.evaluate(() => __unhide()); await page.waitForTimeout(1600);
  const ls = await h.lines();
  c.ok(ls.length > before && /LEFT|BACK|LEAVING/.test(ls[ls.length - 1].text), 'back line: ' + (ls[ls.length - 1] || {}).text);

  // 5. quiet: 40 s untouched after the last line → no unprompted line
  await page.waitForTimeout(3000);
  const n0 = (await h.lines()).length;
  await page.evaluate(() => { __mind.event({ type: 'input' }); });
  await page.waitForTimeout(40000);
  c.ok((await h.lines()).length === n0, 'silent for 40 s');

  // 6. the ritual with taps and a shake in the middle still reaches the result, and she says nothing in the trance
  // (40 s idle sent her back to dreaming: wake her first)
  await touch('touchStart', 30, 700); for (let i = 1; i <= 8; i++) { await touch('touchMove', 30 + i * 30, 700); await page.waitForTimeout(16); }
  await touch('touchEnd'); await page.waitForTimeout(900);
  const pad = await page.locator('#pad').boundingBox(), px = pad.x + pad.width / 2, py = pad.y + pad.height / 2;
  await touch('touchStart', px, py); await page.waitForTimeout(3400); await touch('touchEnd');
  const nT = (await h.lines()).length;
  await page.waitForFunction(() => document.querySelector('#app').dataset.state === 'trance', null, { timeout: 8000 });
  await page.evaluate(() => window.dispatchEvent(Object.assign(new Event('devicemotion'), { acceleration: { x: 30, y: 0, z: 0 } })));
  const face = await page.evaluate(() => N.faceCenter()); await tapAt(face);
  await page.waitForFunction(() => document.querySelector('#app').dataset.state === 'result', null, { timeout: 15000 });
  c.ok((await h.lines()).length === nT, 'no line during the ritual');
  const ls2 = await h.lines();
  c.ok(ls2.every((l, i) => i === 0 || l.on >= ls2[i - 1].off - 1), 'lines never overlap');
  c.ok(h.errors.length === 0, 'no page errors: ' + h.errors.join(' | '));
  await h.close(); c.done();
})().catch((e) => { console.error(e); process.exit(1); });
