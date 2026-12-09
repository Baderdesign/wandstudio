/* Wandstudio – Offline-Speicher */
const APP='ws-app-v10', ST = 'ws-stencils-v1', EXT = 'ws-ext-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
// Bilder der App (Vorlagen, Oberflächen, Möbelfotos): beim Installieren gleich mitspeichern, damit alles offline geht
const IMG = ["./img/8406e81ef334.jpg", "./img/b89b8432f019.jpg", "./img/bbd30b1549fa.jpg", "./img/4a3208f7fa52.jpg", "./img/e34db631df5b.jpg", "./img/79da589d7446.jpg", "./img/cf1a5870e1e4.jpg", "./img/924866d5aee1.jpg", "./img/20ea22ed993a.jpg", "./img/79d7dda004a5.webp", "./img/2a713bda5c57.webp", "./img/059525f2e766.webp", "./img/b6c62825da0a.webp", "./img/cbaed672ec68.webp", "./img/5b6636057f2d.webp", "./img/8a6de9baffe4.webp", "./img/8d4e310bf106.webp", "./img/59e45f6be440.webp", "./img/409ce05b77bc.webp", "./img/e148aaae8fa4.webp", "./img/aacb97ce0603.webp", "./img/48990c7cdf47.webp", "./img/5bf18e6cf53b.webp", "./img/9e201e03a8a5.webp", "./img/94103769f870.png", "./img/de7458816192.png", "./img/20dc10238dd3.png", "./img/f28df5868164.png", "./img/fb6888926cd2.png", "./img/4793df0a1e86.png", "./img/bcdd1f7fe0cd.png", "./img/c033560d652d.png", "./img/b2ace0e50bf5.png", "./img/6c18565c0a7f.png", "./img/694a694eadf1.png", "./img/33ae572b2f4a.png", "./img/5104d6b51fd2.png", "./img/0b8543e0e5b7.png", "./img/9fcdfa91b683.png", "./img/6976edb4bbeb.png", "./img/90e3aae0bfe5.png", "./img/cc4c9307c537.png", "./img/a02dba8eadbe.png", "./img/a6859ca5fdc8.png", "./img/042e7d28bb03.png", "./img/0fd7f4584726.png"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))
    .then(() => Promise.allSettled(IMG.map(u => c.match(u).then(hit => hit || fetch(u).then(r => { if (r.ok) return c.put(u, r); })))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![APP, ST, EXT].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.hostname.endsWith('supabase.co')) return; // Anmeldung immer live
  if (url.searchParams.has('nocache')) return; // Versionsprüfung der App: immer direkt vom Server

  // App selbst: gespeicherte Version sofort zeigen (schneller Start auch ohne Empfang).
  // Die neue Version lädt im Hintergrund und gilt ab dem nächsten Start (oder sofort über «Neue Version» in der App). Ohne gespeicherte Version: Netz.
  const isApp = url.origin === location.origin && /\/(index\.html)?$/.test(url.pathname);
  if (req.mode === 'navigate' || isApp) {
    const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
    const hitP = caches.match(isApp ? './index.html' : req, { ignoreSearch: true });
    e.respondWith(hitP.then(hit => hit ? hit.clone() : net.then(r => { if (r.ok && isApp) { const cp = r.clone(); caches.open(APP).then(c => c.put('./index.html', cp)); } return r; }).catch(() => caches.match('./index.html'))));
    e.waitUntil(hitP.then(async hit => {
      if (!hit || !isApp) return;
      const r = (await net).clone(); if (!r.ok) return;
      const t = await r.text(), old = await hit.clone().text();
      if (old === t) return;
      // nie eine ältere Version über eine neuere schreiben (GitHub liefert nach dem Hochladen noch einige Minuten die alte Seite)
      const ver = x => +((x.match(/const APP_VER=(\d+)/) || [])[1] || 0);
      if (ver(t) < ver(old)) return;
      const c = await caches.open(APP);
      const hd = { headers: { 'Content-Type': 'text/html; charset=utf-8' } };
      await c.put('./index.html', new Response(t, hd));
      await c.put('./', new Response(t, hd));
    }).catch(() => {}));
    return;
  }
  // Schablonen: zuerst Speicher
  if (url.origin === location.origin && /\.webp$/i.test(url.pathname)) {
    e.respondWith(caches.open(ST).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => Response.error()))));
    return;
  }
  // Übrige eigene Dateien und Bibliotheken/Schriften: Speicher, im Hintergrund auffrischen
  const ext = /(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com|unpkg\.com)$/.test(url.hostname);
  if (url.origin === location.origin || ext) {
    const cn = url.origin === location.origin ? APP : EXT;
    e.respondWith(caches.open(cn).then(c => c.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })));
  }
});

self.addEventListener('message', e => {
  if (e.data === 'count') caches.open(ST).then(c => c.keys()).then(k => e.source.postMessage({ count: k.length }));
});
