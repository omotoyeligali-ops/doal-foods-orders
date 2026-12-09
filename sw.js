/* DOAL FOODS — lets the app install on a phone and open without signal.
   Network first (so customers always get the latest menu), cached copy if offline.
   Only this site's own files are cached; orders sent to the Google Sheet are never cached. */
const CACHE = 'doal-v7';
const SHELL = ['./', 'index.html', 'install.html', 'css/style.css?v=7', 'js/credits.js?v=7', 'js/rules.js?v=7', 'js/art.js?v=7', 'js/app.js?v=7', 'assets/logo-mark.svg', 'assets/logo.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
});
