// Chapters (spec 2026-12-04): the prologue by stillness, chapter 1 by drawing a heart, a scan in chapter 1 is a normal
// prophecy, chapter 3 by a reading (SIGNAL BLEED), and the finale with the skipped memories told as a bonus.
const { open, checker } = require('./harness.cjs');
const KEY = 'neon-oracle-mind';
const seed = (chapter, picked = {}, extra = {}) => ({ [KEY]: JSON.stringify({ v: 2, chapter, picked, found: Object.values(picked), shapes: {}, visits: 1, media: 'declined', ...extra }) });

(async () => {
  const c = checker('chapters');
  const ready = (page) => page.waitForFunction(() => document.querySelector('#nova.ready'), null, { timeout: 90000 });
  const wake = async (h) => {
    const { page, touch } = h;
    await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 15000 });
    await touch('touchStart', 30, 600); for (let i = 1; i <= 8; i++) { await touch('touchMove', 30 + i * 30, 600); await page.waitForTimeout(16); }
    await touch('touchEnd'); await page.waitForTimeout(900);
  };
  const said = (page) => page.evaluate(() => (window.__lines || []).map((l) => l.text));
  const found = (page) => page.evaluate(() => __progress.found);
  const scan = async (h) => {
    const { page, touch } = h;
    const pad = await page.locator('#pad').boundingBox(), x = pad.x + pad.width / 2, y = pad.y + pad.height / 2;
    await touch('touchStart', x, y); await page.waitForTimeout(3400); await touch('touchEnd');
    await page.waitForFunction(() => document.querySelector('#app').dataset.state === 'result', null, { timeout: 60000 });
  };
  const home = async (page) => {
    await page.waitForFunction(() => document.querySelector('.card').classList.contains('done'), null, { timeout: 60000 });
    await page.click('#again'); await page.waitForTimeout(500);
  };
  // a heart drawn with a finger on the background, centred at (cx, cy), `size` px across
  const drawHeart = async (h, cx, cy, size) => {
    const { page, touch } = h, n = 28; // few points, no pauses: each simulated touch already takes ~100 ms here
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2;
      const x = cx + (Math.sin(t) ** 3) * size / 2, y = cy - ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16) * size / 2;
      await touch(i ? 'touchMove' : 'touchStart', x, y);
    }
    await touch('touchEnd'); await page.waitForTimeout(300);
  };

  // 1. prologue: the ask 10 s after the greeting, then 8 s of stillness bring back the window
  {
    const h = await open('?test=1'); const { page } = h; await ready(page);
    const S = await page.evaluate(async () => { const m = await import('/story.js'); return { ask: m.CHAPTERS[0].ask.afterGreet.text }; });
    await wake(h);
    await page.waitForTimeout(10500);
    c.ok((await said(page)).includes(S.ask), 'prologue ask after 10 s');
    await page.waitForTimeout(9000);
    c.ok(JSON.stringify(await found(page)) === '["window"]', 'window after 8 s still: ' + JSON.stringify(await found(page)));
    c.ok(h.errors.length === 0, 'prologue: no page errors ' + h.errors.join(' | '));
    await h.close();
  }

  // 2. chapter 1 by drawing a heart
  {
    const h = await open('?test=1', { storage: seed(1, { 0: 'window' }) }); const { page } = h; await ready(page);
    await wake(h); await page.waitForTimeout(3300);
    const vw = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    await drawHeart(h, vw.w / 2, vw.h * 0.36, vw.w * 0.6); // over her: a phone has little bare background
    const shape = await page.evaluate(() => window.__lastShape);
    c.ok(shape && shape.shape === 'heart', 'heart recognised: ' + JSON.stringify(shape));
    await page.waitForTimeout(300);
    c.ok((await found(page)).includes('heart'), 'heart memory found: ' + JSON.stringify(await found(page)));
    c.ok(await page.evaluate(() => !!__progress.shapes.heart && __progress.shapes.heart.length === 64), 'the drawing is kept');
    c.ok(h.errors.length === 0, 'drawing: no page errors ' + h.errors.join(' | '));
    await h.close();
  }

  // 2b. she drifted off before you drew: the stroke wakes her and still counts
  {
    const h = await open('?test=1', { storage: seed(1, { 0: 'window' }) }); const { page } = h; await ready(page);
    await wake(h);
    await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 20000 });
    const vw = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    await drawHeart(h, vw.w / 2, vw.h * 0.36, vw.w * 0.6);
    await page.waitForTimeout(300);
    c.ok((await found(page)).includes('heart'), 'a heart drawn while she dreams counts: ' + JSON.stringify(await page.evaluate(() => window.__lastShape)));
    c.ok(await page.evaluate(() => !document.querySelector('#app').classList.contains('dreaming')), 'and wakes her');
    await h.close();
  }

  // 2c. she dozes 5 s after your last touch, long before the on-screen prompt comes (+30 s): it shows while she dreams
  {
    const h = await open('?test=1', { storage: seed(1, { 0: 'window' }) }); const { page } = h; await ready(page);
    await wake(h);
    await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 20000 });
    await page.evaluate(() => __actor.prompt('PAT HER HAIR · OR DRAW ♥'));
    const hint = () => page.evaluate(() => { const e = document.querySelector('#hint'); return { t: e.textContent, story: e.classList.contains('story') }; });
    c.ok(JSON.stringify(await hint()) === JSON.stringify({ t: 'PAT HER HAIR · OR DRAW ♥', story: true }), 'prompt shown while dreaming: ' + JSON.stringify(await hint()));
    await page.evaluate(() => __actor.prompt(null));
    c.ok((await hint()).t === 'SWIPE TO WAKE NOVA' && !(await hint()).story, 'cleared back to the wake hint: ' + JSON.stringify(await hint()));
    await page.evaluate(() => __actor.prompt('PAT HER HAIR · OR DRAW ♥'));
    await wake(h).catch(() => {}); await page.evaluate(() => __actor.prompt(null)); // she wakes, then dozes again with a prompt up
    await page.evaluate(() => __actor.prompt('X'));
    await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 20000 });
    c.ok((await hint()).t === 'X', 'dozing off keeps the prompt: ' + JSON.stringify(await hint()));
    await h.close();
  }

  // 2d. feedback: a finger held on her eyes darkens the screen as she becomes sure; lifting it brings the light back
  {
    const h = await open('?test=1', { storage: seed(2, { 0: 'window', 1: 'kai' }, { media: 'declined' }) }); const { page, touch } = h; await ready(page);
    await page.evaluate(async () => {
      const src = [...document.scripts].find((s) => s.type === 'module').src, app = await (await fetch(src)).text();
      window.N = (await import(new URL(app.match(/from '(\.\/nova\.js[^']*)'/)[1], src).href)).Nova;
    });
    await wake(h); await page.waitForTimeout(1000);
    // the middle of her eyes, not their edge: she breathes and sways, and an edge touch can land on her forehead
    const eyes = await page.evaluate(() => {
      const f = N.faceCenter();
      for (const dx of [-20, 20, -30, 30, 0]) {
        const ys = []; for (let dy = 0; dy < 260; dy += 2) if (N.regionAt(f.x + dx, f.y - dy) === 'eyes') ys.push(f.y - dy);
        if (ys.length) return { x: f.x + dx, y: (ys[0] + ys[ys.length - 1]) / 2 };
      }
      return null;
    });
    const veil = () => page.evaluate(() => { const v = document.querySelector('#veil'); return v ? +getComputedStyle(v).opacity : -1; });
    c.ok(await veil() === 0, 'no veil before: ' + await veil());
    await touch('touchStart', eyes.x, eyes.y); await page.waitForTimeout(2500);
    const mid = await veil();
    c.ok(mid > 0.25, 'darker while her eyes are held: ' + mid);
    await page.waitForTimeout(2000);
    const full = await veil();
    c.ok(full > 0.7 && full > mid, 'darkest once she is sure: ' + full);
    await touch('touchEnd'); await page.waitForTimeout(1200);
    c.ok(await veil() < 0.05, 'light back after lifting: ' + await veil());
    await h.close();
  }

  // 3. a scan in chapter 1 is a normal prophecy, and the chapter stays open
  {
    const h = await open('?test=1', { storage: seed(1, { 0: 'window' }) }); const { page } = h; await ready(page);
    await wake(h); await page.waitForTimeout(3300);
    await scan(h);
    c.ok(!(await page.evaluate(() => document.querySelector('.card').classList.contains('bleed'))), 'no bleed in chapter 1');
    await home(page);
    c.ok(await page.evaluate(() => __progress.chapter === 1), 'still chapter 1');
    await h.close();
  }

  // 4. chapter 3 by a reading: it glitches into SIGNAL BLEED // 01, and coming home tells the story it was found
  {
    const h = await open('?test=1', { storage: seed(3, { 0: 'window', 1: 'kai', 2: 'blackout' }) }); const { page } = h; await ready(page);
    await wake(h); await page.waitForTimeout(3300);
    await scan(h);
    c.ok(await page.evaluate(() => document.querySelector('.card').classList.contains('bleed')), 'bleed card in chapter 3');
    await home(page); await page.waitForTimeout(500);
    c.ok((await found(page)).includes('form'), 'form found after the reading: ' + JSON.stringify(await found(page)));
    c.ok(await page.evaluate(() => __progress.chapter === 4), 'chapter 4 next');
    c.ok(h.errors.length === 0, 'reading chapter: no page errors ' + h.errors.join(' | '));
    await h.close();
  }

  // 5. the finale: her own future, and the memory you skipped told as a bonus
  {
    const picked = { 0: 'window', 1: 'kai', 2: 'blackout', 3: 'chip', 4: 'room7', 5: 'chair', 6: 'name' };
    const h = await open('?test=1', { storage: seed(7, picked) }); const { page } = h; await ready(page);
    await wake(h); await page.waitForTimeout(3300);
    await scan(h);
    c.ok(await page.evaluate(() => document.querySelector('.card').classList.contains('ending')), 'ending card');
    await page.waitForTimeout(2500);
    const woven = await page.evaluate(() => document.querySelector('#pWoven').textContent);
    c.ok(/KAI DREW HEARTS ON THE FOGGY WINDOW/.test(woven), 'bonus: the heart memory you skipped: ' + woven.slice(0, 120));
    c.ok(/A GIRL SIGNS A FORM/.test(woven), 'bonus: the reading you skipped');
    c.ok(await page.evaluate(() => __progress.ended), 'ended');
    c.ok(h.errors.length === 0, 'finale: no page errors ' + h.errors.join(' | '));
    await h.close();
  }

  c.done();
})();
