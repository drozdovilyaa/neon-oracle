// Playwright harness: serves the repo from disk at http://nova.test/, iPhone 13, software GL.
// open(query, opts) → { page, context, browser, lines, errors, close }
// `lines` reads window.__lines ({ text, on, off } per spoken line) — see app.js showLine.
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.vrm': 'application/octet-stream' };

async function open(query = '', opts = {}) {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', ...(opts.args || [])] });
  const context = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, ...(opts.context || {}) });
  await context.route('http://nova.test/**', (r) => {
    let p = decodeURIComponent(new URL(r.request().url()).pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: 'not found' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
  await page.goto('http://nova.test/' + query);
  if (opts.waitReady !== false) await page.waitForFunction(() => document.querySelector('#nova.ready'), null, { timeout: 90000 });
  const cdp = await context.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  return {
    page, context, browser, errors, touch,
    lines: () => page.evaluate(() => window.__lines || []),
    close: () => browser.close(),
  };
}

// assert helper that keeps going and reports
function checker(name) {
  const fails = [];
  return {
    ok(cond, msg) { if (!cond) fails.push(msg); console.log((cond ? '  ok   ' : '  FAIL ') + msg); },
    done() { if (fails.length) { console.log(`${name}: ${fails.length} failed`); process.exitCode = 1; } else console.log(`${name}: all passed`); },
  };
}

module.exports = { open, checker, ROOT };
