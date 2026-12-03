// Stage 3: the ten new futures, SIGNAL BLEED, her own future (the ending) on a sensorless browser, the dawn after it,
// a small phone, leaving during the ending's voice, and START OVER.
const { open, checker } = require('./harness.cjs');
const KEY = 'neon-oracle-mind';
const seed = (found, extra = {}) => ({ [KEY]: JSON.stringify({ found, visits: 1, media: 'declined', ...extra }) });
const REACHABLE = ['window', 'kai', 'blackout', 'dark', 'wave', 'name', 'chair'];

(async () => {
  const c = checker('stage3');

  const load = async (page) => page.evaluate(async () => {
    const src = [...document.scripts].find((s) => s.type === 'module').src, app = await (await fetch(src)).text();
    const imp = (name) => import(new URL(app.match(new RegExp(`from '(\\./${name}\\.js[^']*)'`))[1], src).href);
    window.S = await imp('story'); window.P = await imp('predictions');
  });
  const ready = (page) => page.waitForFunction(() => document.querySelector('#nova.ready'), null, { timeout: 90000 });
  const wake = async (h) => {
    const { page, touch } = h;
    await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 15000 });
    await touch('touchStart', 30, 600); for (let i = 1; i <= 8; i++) { await touch('touchMove', 30 + i * 30, 600); await page.waitForTimeout(16); }
    await touch('touchEnd'); await page.waitForTimeout(900);
  };
  const scan = async (h) => {
    const { page, touch } = h;
    const pad = await page.locator('#pad').boundingBox(), x = pad.x + pad.width / 2, y = pad.y + pad.height / 2;
    await touch('touchStart', x, y); await page.waitForTimeout(3400); await touch('touchEnd');
    await page.waitForFunction(() => document.querySelector('#app').dataset.state === 'result', null, { timeout: 30000 });
    // the title scrambles in: wait until it reads as a real prediction title
    await page.waitForFunction(() => window.P && P.ALL.some((p) => p.title === document.querySelector('#pTitle').textContent), null, { timeout: 10000 }).catch(() => {});
  };
  const typedOut = (page) => page.waitForFunction(() => document.querySelector('.card').classList.contains('done'), null, { timeout: 30000 });
  const title = (page) => page.evaluate(() => document.querySelector('#pTitle').textContent);
  const visible = (page, sel) => page.evaluate((sel) => { const e = document.querySelector(sel), r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1; }, sel);

  // 1. the ten new futures each open by ?p=
  {
    const h = await open('?test=1'); const { page } = h; await ready(page); await load(page);
    const ids = ['garden', 'market', 'tide', 'ascent', 'ghost', 'orbit', 'arcade', 'koi', 'rain', 'key'];
    for (const id of ids) {
      await page.goto(h.base + `?test=1&p=${id}`); await ready(page); await load(page);
      const want = await page.evaluate((id) => P.ALL.find((p) => p.id === id).title, id);
      await page.waitForFunction((w) => document.querySelector('#pTitle').textContent === w, want, { timeout: 15000 }).catch(() => {});
      c.ok((await title(page)) === want, `?p=${id} → ${want}`);
    }
    c.ok(h.errors.length === 0, 'new scenes: no page errors ' + h.errors.join(' | '));
    await h.close();
  }

  // 2. SIGNAL BLEED: three memories found, the roll forced
  {
    const h = await open('?test=1', { storage: seed(['window', 'kai', 'blackout']) }); const { page } = h; await ready(page); await load(page);
    await page.evaluate(() => { window.__forceBleed = true; });
    await wake(h); await scan(h);
    c.ok(await page.evaluate(() => document.querySelector('.card').classList.contains('bleed')), 'bleed card class');
    c.ok((await title(page)) === 'SIGNAL BLEED // 01', 'bleed title: ' + await title(page));
    await page.goto(h.base + '?test=1'); await ready(page);
    c.ok(JSON.stringify(await page.evaluate(() => __progress.seenBleed)) === '["bleed1"]', 'bleed remembered');
    c.ok(h.errors.length === 0, 'bleed: no page errors ' + h.errors.join(' | '));
    await h.close();
  }

  // 3. the ending on a browser with no mic, camera or motion; then the dawn, the new greeting, START OVER
  {
    const h = await open('?test=1', { storage: seed(REACHABLE) }); const { page } = h; await ready(page); await load(page);
    c.ok(JSON.stringify((await page.evaluate(() => __mind.unreachable())).sort()) === '["ceiling","room7","voice"]', 'unreachable here: ' + await page.evaluate(() => __mind.unreachable()));
    await wake(h); await scan(h);
    c.ok((await title(page)) === 'MIA // HER OWN FUTURE', 'the ending: ' + await title(page));
    c.ok(await page.evaluate(() => document.querySelector('.card').classList.contains('ending')), 'ending card class');
    const txt = await page.evaluate(() => document.querySelector('.card').textContent);
    const want = await page.evaluate(() => ['voice', 'room7', 'ceiling'].flatMap((id) => [S.ENDING_WOVEN[id].text, S.MEMORIES.find((m) => m.id === id).lines[0].text]));
    c.ok(want.every((t) => txt.includes(t)), 'woven memories on the card');
    c.ok((await page.evaluate(() => __progress.ended)) === true, 'ended saved');
    c.ok((await page.evaluate(() => __progress.found.length)) === 10, 'all ten found');
    await typedOut(page); await page.waitForTimeout(1200);
    c.ok(await visible(page, '#restart'), '#restart shown');

    await page.click('#again'); await page.waitForTimeout(800);
    c.ok((await page.evaluate(() => window.__sceneKey)) === 'home' && (await page.evaluate(() => window.__homeScene)) === 'dawn', 'home is dawn now');
    await scan(h);
    c.ok((await title(page)) !== 'MIA // HER OWN FUTURE', 'not the ending again: ' + await title(page));
    await typedOut(page); await page.waitForTimeout(1200);
    c.ok(await visible(page, '#restart'), '#restart on every reading after the ending'); // final review #3
    await page.click('#again').catch(() => {});

    await page.goto(h.base + '?test=1'); await ready(page); await load(page);
    await wake(h);
    c.ok((await page.evaluate(() => window.__greeting)) === (await page.evaluate(() => S.GREETINGS.ended.text)), 'ended greeting: ' + await page.evaluate(() => window.__greeting));

    await page.evaluate(() => __progress.reset());
    await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('neon-oracle-mind') || 'null'); return p; });
    await page.goto(h.base + '?test=1'); await ready(page);
    // seed the ended state again, then press START OVER on the ending card
    await page.evaluate((r) => { localStorage.setItem('neon-oracle-mind', JSON.stringify({ found: r, visits: 1, media: 'declined' })); }, REACHABLE);
    await page.goto(h.base + '?test=1'); await ready(page); await load(page);
    await wake(h); await scan(h); await typedOut(page); await page.waitForTimeout(1200);
    await page.click('#restart');
    await page.waitForFunction(() => document.querySelector('#nova.ready'), null, { timeout: 90000 });
    await page.waitForTimeout(500);
    c.ok(JSON.stringify(await page.evaluate(() => __progress.found)) === '[]', 'start over: nothing found');
    c.ok((await page.evaluate(() => __progress.ended)) === false, 'start over: not ended');
    c.ok((await page.evaluate(() => window.__homeScene)) === 'home', 'start over: the old rain');
    c.ok(h.errors.length === 0, 'ending: no page errors ' + h.errors.join(' | '));
    await h.close();
  }

  // 4. a small phone: the ending card scrolls, its buttons stay on screen
  {
    const h = await open('?test=1', { storage: seed(REACHABLE), context: { viewport: { width: 375, height: 667 } } }); const { page } = h; await ready(page); await load(page);
    await wake(h); await scan(h); await typedOut(page); await page.waitForTimeout(1200);
    const fit = await page.evaluate(() => { const c = document.querySelector('.card'); c.scrollTop = c.scrollHeight; return { s: c.scrollHeight, h: c.clientHeight, b: c.getBoundingClientRect().bottom }; });
    c.ok(fit.s > fit.h || fit.b <= 667, 'card scrolls or fits: ' + JSON.stringify(fit));
    c.ok(await visible(page, '#again'), '#again on screen');
    c.ok(await visible(page, '#restart'), '#restart on screen');
    await h.close();
  }

  // 5. leaving during the ending's voice stops the woven lines
  {
    const h = await open('?test=1', { storage: seed(REACHABLE) }); const { page } = h; await ready(page); await load(page);
    await wake(h); await scan(h);
    await page.waitForTimeout(6000); // the readout is playing
    await page.evaluate(() => document.querySelector('#again').click());
    await page.waitForTimeout(1500);
    c.ok((await page.evaluate(() => NeonAudio.speaking)) === false, 'silent after leaving');
    await page.waitForTimeout(1500);
    c.ok((await page.evaluate(() => NeonAudio.speaking)) === false, 'still silent');
    c.ok((await page.evaluate(() => document.querySelector('#app').dataset.state)) === 'idle', 'idle after leaving');
    c.ok(h.errors.length === 0, 'leaving: no page errors ' + h.errors.join(' | '));
    await h.close();
  }

  c.done();
})().catch((e) => { console.error(e); process.exit(1); });
