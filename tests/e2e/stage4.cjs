// Stage 4: clips load in story order; a line whose clip isn't in yet is spoken silently (text + lips), never late;
// the ESTABLISHING LINK preloader.
const fs = require('fs'), path = require('path');
const { open, checker, ROOT } = require('./harness.cjs');
const norm = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const c = checker('stage4');
  const story = await import(path.join(ROOT, 'story.js'));
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice/lines.json')));
  const greetId = manifest[norm(story.GREETINGS.first.text)];
  // every clip but the first greeting is held back until release(); slowClips(ms) delays them instead
  const held = [];
  const release = () => held.splice(0).forEach((r) => r.fallback().catch(() => {}));
  const holdClips = (except = greetId) => (ctx) => ctx.route(/\/voice\/[^/]+\.mp3/, (r) => {
    if (except && r.request().url().includes(`/${except}.mp3`)) return r.fallback();
    held.push(r);
  });
  const slowClips = (ms) => (ctx) => ctx.route(/\/voice\/[^/]+\.mp3/, async (r) => { await sleep(ms); r.fallback().catch(() => {}); });
  const wake = async (h) => {
    const { page, touch } = h;
    await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 30000 });
    await touch('touchStart', 30, 600); for (let i = 1; i <= 8; i++) { await touch('touchMove', 30 + i * 30, 600); await page.waitForTimeout(16); }
    await touch('touchEnd'); await page.waitForTimeout(900);
  };

  // 1. slow clips: the line shows at once with silent lips, and its voice never starts late
  {
    const h = await open('?test=1&reset=1', { before: holdClips() }); const { page, touch } = h;
    await page.evaluate(async () => {
      const src = [...document.scripts].find((s) => s.type === 'module').src, app = await (await fetch(src)).text();
      window.N = (await import(new URL(app.match(/from '(\.\/nova\.js[^']*)'/)[1], src).href)).Nova;
    });
    const greet = story.GREETINGS.first.text;
    await page.waitForFunction((t) => NeonAudio.hasClip(t), greet, { timeout: 5000 }).catch(() => {});
    c.ok(await page.evaluate((t) => NeonAudio.hasClip(t), greet), 'first greeting clip in before any gesture');
    await wake(h);
    await page.waitForFunction(() => !NeonAudio.speaking, null, { timeout: 15000 });
    await page.waitForTimeout(13000); // her line cooldown after the greeting
    const n0 = (await h.lines()).length, lips0 = await page.evaluate(() => window.__lipsSilent || 0);
    const hair = await page.evaluate(() => { const f = N.faceCenter(); for (let dy = 0; dy < 260; dy += 3) for (const dx of [0, -20, 20]) if (N.regionAt(f.x + dx, f.y - dy) === 'hair') return { x: f.x + dx, y: f.y - dy }; return null; });
    let said = [];
    for (let k = 0; k < 4 && !said.length; k++) { // a reaction can sit out a cooldown: tap again
      await Promise.all([touch('touchStart', hair.x, hair.y), touch('touchEnd')]);
      await page.waitForTimeout(1000);
      said = (await h.lines()).slice(n0);
      if (!said.length) await page.waitForTimeout(2500);
    }
    c.ok(said.length >= 1, 'a line shows within 1 s: ' + said.map((l) => l.text).join(' | '));
    c.ok((await page.evaluate(() => window.__lipsSilent || 0)) > lips0, 'silent lips for a clip not in yet');
    release(); // the clip arrives now, after its line: it must not start late
    let voiced = false;
    for (let i = 0; i < 60; i++) { if (await page.evaluate(() => NeonAudio.speaking)) voiced = true; await page.waitForTimeout(100); }
    c.ok(!voiced, 'no voice starts late (6 s after the clips arrive)');
    c.ok(h.errors.length === 0, 'slow clips: no page errors ' + h.errors.join(' | '));
    await h.close();
  }

  c.done();
})().catch((e) => { console.error(e); process.exit(1); });
