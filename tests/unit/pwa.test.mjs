// The installable app: manifest, icons, and the service worker (sw.js) run against a fake cache and a fake network.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (f) => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const ORIGIN = 'https://nova.test';

/* ---------------- manifest, icons, index.html ---------------- */

const png = (f) => { const b = fs.readFileSync(new URL('../../' + f, import.meta.url)); assert.equal(b.toString('latin1', 1, 4), 'PNG', f); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };

test('manifest: installable fields, every icon exists at its declared size', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.name, 'Neon Oracle: Nova');
  assert.equal(m.short_name, 'Nova');
  assert.equal(m.display, 'standalone', 'the fallback for browsers without display_override');
  assert.deepEqual(m.display_override, ['fullscreen', 'standalone'], 'Android: no status or navigation bar, standalone where fullscreen is refused');
  assert.equal(m.start_url, './'); assert.equal(m.scope, './');
  assert.equal(m.orientation, 'portrait');
  assert.match(m.theme_color, /^#[0-9a-f]{6}$/i); assert.match(m.background_color, /^#[0-9a-f]{6}$/i);
  const sizes = new Set();
  for (const i of m.icons) {
    const [w, h] = i.sizes.split('x').map(Number), p = png(i.src);
    assert.deepEqual(p, { w, h }, i.src); assert.equal(i.type, 'image/png');
    sizes.add(`${w}:${i.purpose || 'any'}`);
  }
  for (const need of ['192:any', '512:any', '512:maskable']) assert.ok(sizes.has(need), 'icon ' + need);
  assert.deepEqual(png('icons/apple-touch-icon.png'), { w: 180, h: 180 });
});

test('index.html: manifest, apple icon and app meta, theme colour matches the manifest', () => {
  const html = read('index.html'), m = JSON.parse(read('manifest.webmanifest'));
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon\.png">/);
  assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/);
  assert.match(html, /<meta name="mobile-web-app-capable" content="yes">/);
  assert.match(html, /<meta name="apple-mobile-web-app-title" content="Nova">/);
  assert.ok(html.includes(`<meta name="theme-color" content="${m.theme_color}">`), 'theme-color');
});

test('sw.js V equals the ?v= cache-bust of index.html and app.js (a deploy that bumps one bumps all)', () => {
  const v = read('sw.js').match(/const V = '(\d+)'/)[1];
  assert.ok(new Set(read('index.html').match(/\?v=(\d+)/g)).has('?v=' + v), 'index.html');
  assert.ok(read('app.js').includes(`./nova.js?v=${v}`), 'app.js');
});

/* ---------------- the service worker, with a fake cache and network ---------------- */

function fakeCaches() {
  const stores = new Map();
  const key = (r, ignoreSearch) => { const u = new URL(typeof r === 'string' ? r : r.url, ORIGIN + '/'); if (ignoreSearch) u.search = ''; return u.href; };
  const cache = (m) => ({
    put: async (r, res) => { m.set(key(r), res); },
    match: async (r, o = {}) => { for (const [k, v] of m) if (k === key(r) || (o.ignoreSearch && key(k, true) === key(r, true))) return v.clone(); return undefined; },
  });
  const open = async (name) => { if (!stores.has(name)) stores.set(name, new Map()); return cache(stores.get(name)); };
  return {
    stores, open,
    match: async (r, o) => { for (const n of [...stores.keys()]) { const x = await (await open(n)).match(r, o); if (x) return x; } return undefined; },
    keys: async () => [...stores.keys()],
    delete: async (n) => stores.delete(n),
    has: (name, url) => stores.has(name) && [...stores.get(name).keys()].includes(new URL(url, ORIGIN + '/').href),
  };
}

function boot(files = {}) {
  const handlers = {}, net = { online: true, files: { ...files }, calls: [] }, caches = fakeCaches();
  const fetch = async (req) => {
    const url = typeof req === 'string' ? new URL(req, ORIGIN + '/').href : req.url;
    net.calls.push(url);
    if (!net.online) throw new TypeError('offline');
    const body = net.files[url] ?? net.files[url.replace(ORIGIN + '/', '')];
    return body === undefined ? new Response('nope', { status: 404 }) : new Response(body, { status: 200 });
  };
  const self = { addEventListener: (t, f) => { handlers[t] = f; }, skipWaiting: () => {}, clients: { claim: async () => {} }, location: new URL(ORIGIN + '/sw.js') };
  const ctx = vm.createContext({ self, caches, fetch, URL, Request, Response, Promise, console, location: self.location, setTimeout });
  vm.runInContext(read('sw.js'), ctx);
  const dispatch = async (type, extra = {}) => {
    const waits = []; let responded;
    const ev = { waitUntil: (p) => waits.push(p), respondWith: (p) => { responded = Promise.resolve(p); }, ...extra };
    handlers[type](ev);
    await Promise.all(waits);
    return { responded, waits };
  };
  const get = async (url, { mode = 'cors', method = 'GET', headers = {} } = {}) => {
    const request = new Request(new URL(url, ORIGIN + '/'), { method, headers });
    Object.defineProperty(request, 'mode', { value: mode });
    const { responded, waits } = await dispatch('fetch', { request });
    const res = responded ? await responded : undefined;
    await Promise.all(waits);
    return { handled: !!responded, res, text: res ? await res.clone().text() : undefined };
  };
  return { net, caches, dispatch, get, install: () => dispatch('install'), activate: () => dispatch('activate') };
}

const SITE = {
  'index.html': '<link href="style.css?v=7"><script src="app.js?v=7"></script><script type="importmap">{"imports":{"three":"./nova/vendor/three.module.min.js"}}</script>',
  'style.css?v=7': 'body{}',
  'app.js?v=7': "import { N } from './nova.js?v=7'; import('./debug.js?v=7'); const x = 'three/addons/loaders/GLTFLoader.js';",
  'nova.js?v=7': "import './nova/vendor/three.module.min.js'; fetch('nova/nova.vrm?v=2'); fetch('voice/lines.json?v=8');",
  'debug.js?v=7': '',
  'nova/vendor/three.module.min.js': "export * from './three.core.min.js';",
  'nova/vendor/three.core.min.js': 'export const T = 1;',
  'nova/nova.vrm?v=2': 'VRM-BYTES',
  'voice/lines.json?v=8': '{}',
  'manifest.webmanifest': '{}', 'icons/icon-192.png': 'p', 'icons/icon-512.png': 'p', 'icons/apple-touch-icon.png': 'p',
};
const SHELL = () => `nova-shell-${read('sw.js').match(/const V = '(\d+)'/)[1]}`;

test('install: crawls the page and its modules into the shell cache, the model into the media cache; bare specifiers are not fetched', async () => {
  const w = boot(SITE); await w.install();
  for (const f of ['index.html', 'style.css?v=7', 'app.js?v=7', 'nova.js?v=7', 'debug.js?v=7', 'nova/vendor/three.module.min.js', 'nova/vendor/three.core.min.js', 'voice/lines.json?v=8', 'manifest.webmanifest', 'icons/icon-192.png']) {
    assert.ok(w.caches.has(SHELL(), f), 'shell has ' + f);
  }
  assert.ok(w.caches.has('nova-media', 'nova/nova.vrm?v=2'), 'model in media');
  assert.ok(!w.net.calls.some((u) => /three\/addons/.test(u)), 'bare specifier skipped');
  assert.equal(new Set(w.net.calls).size, w.net.calls.length, 'no file fetched twice');
});

test('install: a file that 404s is skipped, a missing core file fails the install', async () => {
  const w = boot({ ...SITE, 'debug.js?v=7': undefined }); delete w.net.files['debug.js?v=7'];
  await w.install(); assert.ok(!w.caches.has(SHELL(), 'debug.js?v=7'), '404 not cached');
  const bad = boot({ ...SITE }); delete bad.net.files['icons/icon-192.png'];
  await assert.rejects(() => bad.install());
});

test('offline after install: the page, its modules and the model come from the cache', async () => {
  const w = boot(SITE); await w.install(); w.net.online = false;
  const nav = await w.get('./', { mode: 'navigate' });
  assert.ok(nav.handled); assert.match(nav.text, /app\.js\?v=7/);
  assert.equal((await w.get('nova.js?v=7')).text, SITE['nova.js?v=7']);
  assert.equal((await w.get('nova/nova.vrm?v=2')).text, 'VRM-BYTES');
  const withQuery = await w.get('?reset=1&debug=1', { mode: 'navigate' });
  assert.match(withQuery.text, /app\.js\?v=7/, 'a query on the page still finds it offline');
});

test('navigation is network-first: online shows the new page and refreshes the cache', async () => {
  const w = boot(SITE); await w.install();
  w.net.files['index.html'] = '<script src="app.js?v=8"></script>';
  w.net.files[''] = w.net.files['index.html'];
  const r = await w.get('./', { mode: 'navigate' });
  assert.match(r.text, /v=8/);
  w.net.online = false;
  assert.match((await w.get('./', { mode: 'navigate' })).text, /v=8/, 'cache updated');
});

test('versioned files are cache-first: no network once cached; unversioned ones are network-first', async () => {
  const w = boot(SITE); await w.install(); w.net.calls.length = 0;
  assert.equal((await w.get('app.js?v=7')).text, SITE['app.js?v=7']);
  assert.equal(w.net.calls.length, 0, 'served from cache');
  w.net.files['manifest.webmanifest'] = '{"new":1}';
  assert.equal((await w.get('manifest.webmanifest')).text, '{"new":1}', 'network first');
  w.net.online = false;
  assert.equal((await w.get('manifest.webmanifest')).text, '{"new":1}', 'falls back to the refreshed cache');
});

test('media (mp3, model) is stale-while-revalidate and cached when first fetched', async () => {
  const w = boot({ ...SITE, 'voice/hi.mp3?v=2': 'A' }); await w.install();
  assert.equal((await w.get('voice/hi.mp3?v=2')).text, 'A');
  assert.ok(w.caches.has('nova-media', 'voice/hi.mp3?v=2'), 'cached after the first fetch');
  w.net.files['voice/hi.mp3?v=2'] = 'B'; w.net.calls.length = 0;
  assert.equal((await w.get('voice/hi.mp3?v=2')).text, 'A', 'stale answer at once');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(w.net.calls.length, 1, 'refreshed in the background');
  assert.equal((await w.get('voice/hi.mp3?v=2')).text, 'B');
});

test('what it leaves alone: non-GET, Range, cross-origin, sw.js itself; fonts are cached', async () => {
  const w = boot({ ...SITE, [ORIGIN + '/sw.js']: 'x' }); await w.install();
  assert.equal((await w.get('app.js?v=7', { method: 'POST' })).handled, false, 'POST');
  assert.equal((await w.get('voice/a.mp3', { headers: { range: 'bytes=0-9' } })).handled, false, 'Range');
  assert.equal((await w.get('https://example.com/x.js')).handled, false, 'cross-origin');
  assert.equal((await w.get('sw.js')).handled, false, 'sw.js');
  w.net.files['https://fonts.gstatic.com/orbitron.woff2'] = 'FONT';
  const f = await w.get('https://fonts.gstatic.com/orbitron.woff2');
  assert.ok(f.handled && f.text === 'FONT');
  assert.ok(w.caches.has('nova-media', 'https://fonts.gstatic.com/orbitron.woff2'), 'font cached');
  w.net.online = false;
  assert.equal((await w.get('https://fonts.gstatic.com/orbitron.woff2')).text, 'FONT', 'font offline');
});

test('activate: old shell caches go, the media cache and the current shell stay', async () => {
  const w = boot(SITE); await w.install();
  await w.caches.open('nova-shell-1'); await w.caches.open('nova-media'); await w.caches.open('other-app');
  await w.activate();
  const keys = await w.caches.keys();
  assert.ok(keys.includes(SHELL()) && keys.includes('nova-media'));
  assert.ok(!keys.includes('nova-shell-1'), 'old shell removed');
  assert.ok(keys.includes('other-app'), 'someone else\'s cache untouched');
});
