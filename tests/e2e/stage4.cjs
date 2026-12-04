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
    if ([].concat(except || []).some((id) => r.request().url().includes(`/${id}.mp3`))) return r.fallback();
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
    // some reactions are wordless (a smile) and then cool down: go round her face until one speaks
    const spots = await page.evaluate(() => { const f = N.faceCenter(), out = {}; for (let dy = -120; dy < 260; dy += 3) for (const dx of [0, -20, 20, -40, 40]) { const k = N.regionAt(f.x + dx, f.y - dy); if (k && !out[k]) out[k] = { x: f.x + dx, y: f.y - dy }; } return out; });
    const order = ['forehead', 'hair', 'cheek', 'nose', 'ear', 'mouth'].filter((k) => spots[k]);
    let said = [];
    for (let k = 0; k < 12 && !said.length; k++) {
      const p = spots[order[k % order.length]];
      await Promise.all([touch('touchStart', p.x, p.y), touch('touchEnd')]);
      await page.waitForTimeout(1000);
      said = (await h.lines()).slice(n0);
      if (!said.length) await page.waitForTimeout(1500);
    }
    c.ok(said.length >= 1, 'a line shows within 1 s: ' + said.map((l) => l.text).join(' | ') + (said.length ? '' : ' state ' + JSON.stringify(await page.evaluate(() => { const s = __mind.state; return { greeting: window.__greeting, greeted: s.greeted, ign: s.tapsIgnoredUntil, mood: s.mood, mode: s.mode, focus: s.focus, last: s.lastEvent, cls: document.querySelector('#app').className, lines: (window.__lines || []).map((l) => l.text) }; }))));
    c.ok((await page.evaluate(() => window.__lipsSilent || 0)) > lips0, 'silent lips for a clip not in yet');
    release(); // the clip arrives now, after its line: it must not start late
    let voiced = false;
    for (let i = 0; i < 60; i++) { if (await page.evaluate(() => NeonAudio.speaking)) voiced = true; await page.waitForTimeout(100); }
    c.ok(!voiced, 'no voice starts late (6 s after the clips arrive)');
    c.ok(h.errors.length === 0, 'slow clips: no page errors ' + h.errors.join(' | '));
    await h.close();
  }

  const { STARTER } = await import(path.join(ROOT, 'voice-plan.js'));
  const { ALL, readout } = await import(path.join(ROOT, 'predictions.js'));
  const now = new Date(), YEAR = now.getFullYear() + (now.getMonth() >= 8 ? 1 : 0);
  const starter = STARTER(story, YEAR), starterIds = starter.map((t) => manifest[norm(t)]);
  const bootText = (page) => page.evaluate(() => { const b = document.querySelector('#boot'); return b ? b.textContent.replace(/\s+/g, ' ').trim() : ''; });
  const bootGone = (page) => page.evaluate(() => { const b = document.querySelector('#boot'); return !b || b.classList.contains('gone') || getComputedStyle(b).display === 'none'; });
  const errorsBut = (h, ok) => h.errors.filter((e) => !ok.some((r) => r.test(e)));
  const MODEL_FAIL = [/Nova failed to load/, /Failed to load resource/, /404/];

  // 2. boot: ESTABLISHING LINK n%, rising only, gone before dreaming, the starter pack in by then
  {
    const h = await open('?test=1&reset=1', { waitReady: false }); const { page } = h;
    const seen = [];
    for (let i = 0; i < 900 && !(await bootGone(page)); i++) { seen.push(await bootText(page)); await page.waitForTimeout(100); }
    // while the screen fades out, the scanner must already be hidden (she is dreaming underneath)
    let padShown = 0;
    for (let i = 0; i < 40; i++) {
      const v = await page.evaluate(() => { const b = document.querySelector('#boot'); return { boot: getComputedStyle(b).display === 'none' ? 0 : +getComputedStyle(b).opacity, pad: +getComputedStyle(document.querySelector('#pad')).opacity }; });
      if (v.boot < 1 && v.pad > 0) padShown = Math.max(padShown, v.pad);
      await page.waitForTimeout(25);
    }
    c.ok(padShown === 0, 'scanner hidden while the loading screen fades: ' + padShown);
    c.ok(seen.length > 0 && seen.every((t) => /^ESTABLISHING LINK \d{1,3}%$/.test(t)), 'boot text: ' + [...new Set(seen)].slice(0, 4).join(' / '));
    const nums = seen.map((t) => +t.match(/\d+/)[0]);
    c.ok(nums.every((n, i) => !i || n >= nums[i - 1]), 'percent never goes back: ' + [...new Set(nums)].join(','));
    c.ok(await page.evaluate(() => document.querySelector('#app').classList.contains('dreaming')), 'already dreaming when the screen leaves');
    await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 30000 });
    c.ok(await page.evaluate((s) => s.every((t) => NeonAudio.hasClip(t)), starter), 'starter pack in by dreaming');
    c.ok(h.errors.length === 0, 'boot: no page errors ' + h.errors.join(' | '));

    // 3. a cached revisit: the screen holds ≥ 400 ms and hands over as soon as everything is in
    await page.reload(); await page.waitForFunction(() => window.__boot && window.__boot.doneAt, null, { timeout: 90000 });
    const b = await page.evaluate(() => window.__boot);
    c.ok(b.doneAt - b.shownAt >= 400, 'held at least 400 ms: ' + Math.round(b.doneAt - b.shownAt));
    c.ok(b.readyAt && b.doneAt - Math.max(b.readyAt, b.shownAt + 400) < 300, 'hands over at once when ready: ' + JSON.stringify(b));
    await h.close();
  }

  // 4. the model 404s: the screen still goes, NO SIGNAL, and a scan still reads your future
  {
    const h = await open('?test=1&reset=1', { waitReady: false, before: (ctx) => ctx.route(/nova\.vrm/, (r) => r.fulfill({ status: 404, body: 'gone' })) }); const { page, touch } = h;
    await page.waitForFunction(() => { const b = document.querySelector('#boot'); return !b || b.classList.contains('gone'); }, null, { timeout: 10000 }).catch(() => {});
    c.ok(await bootGone(page), 'model 404: boot screen gone');
    c.ok((await page.evaluate(() => document.querySelector('.call-tag').textContent)) === 'NO SIGNAL', 'NO SIGNAL shown');
    await wake(h).catch(() => {});
    const pad = await page.locator('#pad').boundingBox(), x = pad.x + pad.width / 2, y = pad.y + pad.height / 2;
    await touch('touchStart', x, y); await page.waitForTimeout(3400); await touch('touchEnd');
    await page.waitForFunction(() => document.querySelector('#app').dataset.state === 'result', null, { timeout: 30000 }).catch(() => {});
    c.ok((await page.evaluate(() => document.querySelector('#app').dataset.state)) === 'result', 'model 404: a scan still gives a result');
    c.ok(errorsBut(h, MODEL_FAIL).length === 0, 'model 404: no other errors ' + errorsBut(h, MODEL_FAIL).join(' | '));
    await h.close();
  }

  // 5. the model never answers: the screen gives up at 25 s and she starts dreaming
  {
    const h = await open('?test=1&reset=1', { waitReady: false, before: (ctx) => ctx.route(/nova\.vrm/, () => {}) }); const { page } = h;
    const t0 = Date.now();
    await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 40000 }).catch(() => {});
    c.ok(await bootGone(page), 'stalled model: boot screen gone');
    c.ok(Date.now() - t0 < 32000, 'stalled model: dreaming by ~26 s (' + Math.round((Date.now() - t0) / 1000) + ' s)');
    await h.close();
  }

  // 6. ?p= doesn't wait for the clips
  {
    const h = await open('?test=1&p=koi', { before: holdClips(null) }); const { page } = h;
    await page.waitForFunction(() => document.querySelector('#pTitle').textContent === 'KOI STREAM', null, { timeout: 15000 }).catch(() => {});
    c.ok((await page.evaluate(() => document.querySelector('#pTitle').textContent)) === 'KOI STREAM', '?p=koi with clips held');
    c.ok(await bootGone(page), '?p=koi: boot screen gone');
    release(); await h.close();
  }

  // 7. final review I-1: taps and keys on the loading screen do nothing behind it
  {
    const h = await open('?test=1&reset=1', { waitReady: false, before: (ctx) => ctx.route(/nova\.vrm/, async (r) => { await sleep(6000); r.fallback(); }) }); const { page, touch } = h;
    await page.waitForSelector('#boot');
    await page.waitForTimeout(800);
    await Promise.all([touch('touchStart', 195, 420), touch('touchEnd')]);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 40000 }).catch(() => {});
    c.ok((await page.evaluate(() => window.__greeting)) === undefined, 'no greeting used up under the loading screen');
    c.ok((await page.evaluate(() => __mind.state.greeted)) === false, 'mind not greeted under the loading screen');
    c.ok((await page.evaluate(() => document.querySelector('#app').dataset.state)) === 'idle', 'no reading started under it: ' + await page.evaluate(() => document.querySelector('#app').dataset.state));
    await wake(h);
    c.ok((await page.evaluate(() => window.__greeting)) === story.GREETINGS.first.say, 'she greets on the real wake');
    await h.close();
  }

  // 8. final review I-2: the chosen prophecy's clip is fetched as soon as the scan starts
  {
    const asked = [];
    const h = await open('?test=1&reset=1', { before: holdClips(starterIds) }); const { page, touch } = h;
    page.on('request', (q) => { const m = q.url().match(/\/voice\/([^/?]+)\.mp3/); if (m) asked.push(m[1]); });
    await wake(h);
    const pad = await page.locator('#pad').boundingBox(), x = pad.x + pad.width / 2, y = pad.y + pad.height / 2;
    await touch('touchStart', x, y); await page.waitForTimeout(3400); await touch('touchEnd');
    await page.waitForFunction(() => document.querySelector('#app').dataset.state === 'result', null, { timeout: 30000 });
    const askedByResult = [...asked]; // she reads the prophecy 3 s later: it must have been asked for before that
    await page.waitForFunction((titles) => titles.includes(document.querySelector('#pTitle').textContent), ALL.map((p) => p.title), { timeout: 10000 }).catch(() => {});
    const title = await page.evaluate(() => document.querySelector('#pTitle').textContent), pred = ALL.find((p) => p.title === title);
    const id = pred && manifest[norm(readout(pred))];
    c.ok(id && askedByResult.includes(id), 'readout clip requested during the scan: ' + title);
    release(); await h.close();
  }

  // 9. final review I-3: a starter clip that never answers doesn't stop the rest from loading
  {
    const h = await open('?test=1&reset=1', { waitReady: false, before: (ctx) => ctx.route(new RegExp(`/voice/${greetId}\\.mp3`), () => {}) }); const { page } = h;
    const t0 = Date.now();
    await page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 40000 }).catch(() => {});
    c.ok(Date.now() - t0 < 22000, 'hung starter clip: hands over before the 25 s cap (' + Math.round((Date.now() - t0) / 1000) + ' s)');
    const { voiceOrder } = await import(path.join(ROOT, 'voice-plan.js'));
    const order = voiceOrder({ story, readouts: ALL.map(readout), year: YEAR });
    const later = order[starter.length + 2]; // queued behind the starter pack
    await page.waitForFunction((t) => NeonAudio.hasClip(t), later, { timeout: 20000 }).catch(() => {});
    c.ok(await page.evaluate((t) => NeonAudio.hasClip(t), later), 'background loading carried on');
    await h.close();
  }

  c.done();
})().catch((e) => { console.error(e); process.exit(1); });
