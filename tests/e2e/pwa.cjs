// The installable app: the INSTALL button (Android/desktop prompt, iPhone "add to home screen" hint), and the real
// service worker: after one visit the whole app opens again with the server gone.
const { open, checker } = require('./harness.cjs');
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.png': 'image/png', '.vrm': 'application/octet-stream' };

(async () => {
  const c = checker('pwa');
  const toastText = (page) => page.evaluate(() => { const t = document.querySelector('#toast'); return t && !t.hidden ? t.textContent : null; });
  const shown = (page) => page.evaluate(() => { const b = document.querySelector('#install'); return !!b && !b.hidden && getComputedStyle(b).display !== 'none'; });

  // 1. Android / desktop: the button appears when the browser offers the install prompt, and asks it
  {
    const h = await open('?test=1', { context: { userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36' } }); const { page } = h;
    c.ok(!(await shown(page)), 'no install button before the browser offers one');
    await page.evaluate(() => {
      const ev = new Event('beforeinstallprompt', { cancelable: true });
      window.__prompted = 0; ev.prompt = () => { window.__prompted++; return Promise.resolve(); }; ev.userChoice = Promise.resolve({ outcome: 'accepted' });
      window.dispatchEvent(ev); window.__installEvent = ev;
    });
    await page.waitForTimeout(200);
    c.ok(await shown(page), 'install button shown once offered');
    c.ok(await page.evaluate(() => window.__installEvent.defaultPrevented), 'the browser\'s own mini-bar is held back');
    await page.click('#install');
    await page.waitForTimeout(300);
    c.ok((await page.evaluate(() => window.__prompted)) === 1, 'the install prompt was asked once');
    c.ok(!(await shown(page)), 'button gone after the prompt');
    c.ok(/INSTALLING/.test(await toastText(page) || ''), 'accepted: she says it is installing: ' + await toastText(page));
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
    c.ok(!(await shown(page)), 'still gone once installed');
    c.ok(h.errors.length === 0, 'install button: no page errors ' + h.errors.join(' | '));
    await h.close();
  }

  // 1b. the prompt was closed without installing: the button stays, and shows the browser-menu way instead
  {
    const h = await open('?test=1', { context: { userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36' } }); const { page } = h;
    await page.evaluate(() => {
      const ev = new Event('beforeinstallprompt', { cancelable: true });
      ev.prompt = () => Promise.resolve(); ev.userChoice = Promise.resolve({ outcome: 'dismissed' });
      window.dispatchEvent(ev);
    });
    await page.click('#install'); await page.waitForTimeout(400);
    c.ok(await shown(page), 'dismissed: the button is still there');
    await page.click('#install'); await page.waitForTimeout(300);
    c.ok(/MENU/.test(await toastText(page) || '') && /INSTALL/.test(await toastText(page) || ''), 'dismissed: the browser-menu how-to: ' + await toastText(page));
    await h.close();
  }

  // 2. iPhone Safari has no install prompt: the button explains Share → Add to Home Screen; it hides in the installed app
  {
    const h = await open('?test=1'); const { page } = h; // the harness is an iPhone 13
    c.ok(await shown(page), 'iPhone: button shown (no prompt exists there)');
    await page.click('#install'); await page.waitForTimeout(300);
    const toast = await page.evaluate(() => { const t = document.querySelector('#toast'); return t && !t.hidden ? t.textContent : null; });
    c.ok(/SHARE/.test(toast || '') && /ADD TO HOME SCREEN/.test(toast || ''), 'iPhone: the how-to shows: ' + toast);
    await page.waitForFunction(() => document.querySelector('#toast').hidden, null, { timeout: 12000 });
    c.ok(true, 'the how-to goes away by itself');
    await h.close();
    const h2 = await open('?test=1', { before: async (ctx) => { await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true })); } });
    c.ok(!(await shown(h2.page)), 'iPhone, opened from the home screen: no install button');
    await h2.close();
    // Android opens the installed app in fullscreen mode (manifest display_override): that is "installed" too
    for (const mode of ['fullscreen', 'standalone', 'minimal-ui']) {
      const h3 = await open('?test=1', { before: async (ctx) => { await ctx.addInitScript((m) => { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => (q === `(display-mode: ${m})` ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q)); }, mode); } });
      c.ok(!(await shown(h3.page)), `display-mode ${mode}: no install button`);
      await h3.close();
    }
  }

  // 4. the installed app starts with the hints and the on-screen prompt off; drawing a cross turns them on, again off
  {
    const save = { 'neon-oracle-mind': JSON.stringify({ v: 2, chapter: 1, picked: { 0: 'window' }, found: ['window'], shapes: {}, visits: 1, media: 'declined' }) };
    const installedMode = async (ctx) => { await ctx.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => (q === '(display-mode: fullscreen)' ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q)); }); };
    const wake = async (h) => {
      await h.page.waitForFunction(() => document.querySelector('#app').classList.contains('dreaming'), null, { timeout: 15000 });
      await h.touch('touchStart', 30, 600); for (let i = 1; i <= 8; i++) { await h.touch('touchMove', 30 + i * 30, 600); await h.page.waitForTimeout(16); }
      await h.touch('touchEnd'); await h.page.waitForTimeout(900);
    };
    const drawLine = async (h, x0, y0, x1, y1, n = 10) => {
      for (let i = 0; i <= n; i++) await h.touch(i ? 'touchMove' : 'touchStart', x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n);
      await h.touch('touchEnd');
    };
    const drawCross = async (h) => { await drawLine(h, 195, 170, 195, 340); await drawLine(h, 110, 255, 280, 255); await h.page.waitForTimeout(300); };

    const plain = await open('?test=1', { storage: save });
    c.ok(await plain.page.evaluate(() => __hints()) === true, 'browser: hints on by default');
    await plain.close();

    const h = await open('?test=1', { storage: save, before: installedMode }); const { page } = h;
    c.ok(await page.evaluate(() => __hints()) === false, 'installed app: hints off by default');
    await wake(h);
    await page.waitForFunction(() => __director.state.waitingFor === 'option', null, { timeout: 20000 });
    await page.waitForTimeout(31000); // H2 would have come at +25 s
    c.ok(await page.evaluate(() => __director.state.rung) === 0, 'no hint in 31 s: rung ' + await page.evaluate(() => __director.state.rung));
    await wake(h).catch(() => {});
    await drawCross(h);
    c.ok(/HINTS ON/.test(await toastText(page) || ''), 'a cross: "HINTS ON": ' + await toastText(page));
    c.ok(await page.evaluate(() => __hints()) === true && await page.evaluate(() => localStorage.getItem('neon-oracle-hints')) === 'on', 'hints on and remembered');
    await page.waitForTimeout(3500);
    await drawCross(h);
    c.ok(/HINTS OFF/.test(await toastText(page) || ''), 'a second cross: "HINTS OFF": ' + await toastText(page));
    c.ok(await page.evaluate(() => __hints()) === false, 'hints off again');
    // a line on its own, or a swipe, never toggles
    await drawLine(h, 195, 170, 195, 340); await page.waitForTimeout(3000);
    c.ok(await page.evaluate(() => __hints()) === false, 'one line is not a cross');
    c.ok(h.errors.length === 0, 'hints switch: no page errors ' + h.errors.join(' | '));
    await h.close();
  }

  // 3. the real service worker, on localhost (a secure origin): visit once, stop the server, open it again
  {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nope'); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store', connection: 'close' });
      fs.createReadStream(f).pipe(res);
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}/`;
    const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
    const context = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base);
    await page.waitForFunction(() => document.querySelector('#nova.ready'), null, { timeout: 90000 });
    await page.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active && navigator.serviceWorker.controller); }, null, { timeout: 30000 });
    c.ok(true, 'service worker active and in control');
    const cached = await page.evaluate(async () => {
      const out = {}; for (const k of await caches.keys()) out[k] = (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname + new URL(r.url).search);
      return out;
    });
    const all = Object.values(cached).flat();
    for (const f of ['/index.html', '/manifest.webmanifest', '/icons/icon-192.png']) c.ok(all.includes(f), 'cached ' + f);
    c.ok(all.some((u) => /^\/app\.js\?v=\d+$/.test(u)) && all.some((u) => u.startsWith('/nova.js?v=')) && all.some((u) => u.startsWith('/story.js?v=')), 'cached the modules');
    c.ok(all.some((u) => u.startsWith('/nova/nova.vrm')), 'cached her model');
    c.ok(all.some((u) => u.startsWith('/nova/vendor/three.core.min.js')), 'cached three.js');
    // the server goes away: the app must still open
    await new Promise((r) => { server.close(r); server.closeAllConnections && server.closeAllConnections(); });
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#nova.ready'), null, { timeout: 90000 });
    c.ok(true, 'offline: reloaded and Nova is ready with no server');
    c.ok(await page.evaluate(() => !document.querySelector('#boot') || getComputedStyle(document.querySelector('#boot')).display === 'none' || document.body.classList.contains('ready') || !!document.querySelector('#nova.ready')), 'offline: boot screen done');
    c.ok(errors.length === 0, 'offline: no page errors ' + errors.join(' | '));
    await browser.close();
  }

  c.done();
})().catch((e) => { console.error(e); process.exit(1); });
