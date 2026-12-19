// Service worker: makes Nova an installable app that also opens offline.
// - install: crawls index.html and every module/stylesheet/file it names into a versioned shell cache, and the model
//   into a media cache, so the first launch after installing works without a network;
// - pages are network-first (a deploy shows at once; offline falls back to the cached page);
// - files with ?v=… in the URL are immutable, so cache-first; media (voice clips, the model) is stale-while-revalidate;
// - Google Fonts are cached after first use. Everything else (other origins, non-GET, Range, this file) is untouched.
// V is the same cache-bust number as the ?v= in index.html and app.js (tests/unit/pwa.test.mjs keeps them equal).
'use strict';
const V = '1796406624';
const SHELL = 'nova-shell-' + V, MEDIA = 'nova-media';
const CORE = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const SCOPE = new URL('./', self.location).href;

const isMedia = (u) => /\.(mp3|vrm)$/.test(u.pathname);
const isText = (u) => /\.(html|js|mjs|css)$/.test(u.pathname) || u.pathname.endsWith('/');
const cacheable = (res) => res && (res.ok || res.type === 'opaque');

// every local file a page or module names: import specifiers (relative to the file) and paths in the top folders (relative to the page)
function referencedFiles(text, base) {
  const out = new Set(), re = /['"`]((?:\.{1,2}\/)?[\w./-]+\.(?:js|mjs|css|json|vrm|png|svg|mp3|webmanifest)(?:\?[\w=.&-]*)?)['"`]/g;
  for (let m; (m = re.exec(text));) {
    const s = m[1];
    if (/^\.{1,2}\//.test(s)) out.add(new URL(s, base).href);
    else if (/^(nova|voice|icons)\//.test(s)) out.add(new URL(s, SCOPE).href);
    else if (!s.includes('/')) out.add(new URL(s, SCOPE).href); // a bare file name next to the page (app.js, style.css)
  }
  return [...out].filter((h) => h.startsWith(SCOPE));
}

async function precache() {
  const shell = await caches.open(SHELL), media = await caches.open(MEDIA);
  await Promise.all(CORE.map(async (f) => {
    const href = new URL(f, SCOPE).href, res = await fetch(new Request(href, { cache: 'reload' }));
    if (!res.ok) throw new Error('precache ' + f + ' ' + res.status);
    await shell.put(href, res);
  }));
  const seen = new Set();
  let level = [new URL('index.html', SCOPE).href];
  while (level.length) {
    const next = [];
    await Promise.all(level.map(async (href) => {
      if (seen.has(href)) return; seen.add(href);
      const u = new URL(href);
      const res = await fetch(new Request(href, u.pathname.endsWith('index.html') ? { cache: 'reload' } : undefined)).catch(() => null);
      if (!res || !res.ok) { if (u.pathname.endsWith('index.html')) throw new Error('precache index.html'); return; }
      await (isMedia(u) ? media : shell).put(href, res.clone());
      if (isText(u)) next.push(...referencedFiles(await res.text(), href));
    }));
    level = next.filter((h) => !seen.has(h));
  }
}

self.addEventListener('install', (e) => { e.waitUntil(precache()); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('nova-shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function put(name, req, res) { if (cacheable(res)) await (await caches.open(name)).put(req, res.clone()); }

async function networkFirst(req, name, fallback) {
  try { const res = await fetch(req); await put(name, req, res); return res; }
  catch (err) {
    const hit = await caches.match(req, { ignoreSearch: !!fallback }) || (fallback && await caches.match(new URL(fallback, SCOPE).href));
    if (hit) return hit;
    throw err;
  }
}
async function cacheFirst(req, name) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req); await put(name, req, res); return res;
}
async function staleWhileRevalidate(req, name, wait) {
  const hit = await caches.match(req);
  const fresh = fetch(req).then(async (res) => { await put(name, req, res); return res; });
  if (hit) { fresh.catch(() => {}); wait(fresh.catch(() => {})); return hit; }
  return fresh;
}

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const font = FONT_HOSTS.includes(url.hostname);
  if (url.origin !== self.location.origin && !font) return;
  if (url.origin === self.location.origin && url.pathname.endsWith('/sw.js')) return;
  if (font || isMedia(url)) return e.respondWith(staleWhileRevalidate(req, MEDIA, (p) => e.waitUntil(p)));
  if (req.mode === 'navigate') return e.respondWith(networkFirst(req, SHELL, 'index.html'));
  if (url.searchParams.has('v')) return e.respondWith(cacheFirst(req, SHELL));
  e.respondWith(networkFirst(req, SHELL));
});
