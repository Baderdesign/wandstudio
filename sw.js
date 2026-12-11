/* Wallstudio – Offline-Speicher (Service Worker)

   Was wo liegt:
     ws-app-v10      die Seite (index.html) und kleine eigene Dateien
     ws-bilder-v1    die Bilder der Oberfläche (Ordner bilder/). Jeder Name trägt eine Prüfsumme: Eine Datei
                     mit einem bestimmten Namen ändert sich nie, darum gilt «einmal gespeichert, immer gültig».
     ws-stencils-v1  Schablonen (BS….webp): bei Gebrauch und über «Alles offline speichern»
     ws-ext-v1       fremde Bibliotheken und Schriften

   Die Regel für neue Versionen: Eine neue index.html kommt erst in den Speicher, wenn alle Bilder, die sie
   nennt (Liste <script id="ws-bilder"> in der Seite), im Speicher sind. So steht ohne Netz nie eine Seite
   ohne ihre Bilder da. Dieselbe Regel gilt in der App bei «App aktualisieren»
   (src/js/offline/aktualisierung.js) – wer hier etwas ändert, ändert es auch dort. */
const APP = 'ws-app-v10', BI = 'ws-bilder-v1', ST = 'ws-stencils-v1', EXT = 'ws-ext-v1';
const SHELL = ['./manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
const HTML = { headers: { 'Content-Type': 'text/html; charset=utf-8' } };

/* Versions-Marke der Seite: «const APP_VER=246» (bis 246) oder «…,APP_VER=247» (ab 247). 0 = keine Marke. */
const ver = t => +((t.match(/\bAPP_VER=(\d+)/) || [])[1] || 0);

/* Die Bilder, die eine Seite braucht. Eine Seite ohne Liste trägt ihre Bilder in sich (bis 246, Rückfall-Dateien).
   Eine Liste, die sich nicht lesen lässt, ist ein Fehler: Dann wird die Seite nicht gespeichert. */
function bilderIn(t) {
  const m = t.match(/<script type="application\/json" id="ws-bilder">([^<]*)<\/script>/);
  if (!m) return [];
  const l = JSON.parse(m[1]);
  if (!Array.isArray(l) || !l.every(u => typeof u === 'string' && /^bilder\/[\w-]+\.(png|jpe?g|webp)$/.test(u)))
    throw new Error('Bilder-Liste der Seite ist unlesbar');
  return l;
}

/* Holt die Bilder, die noch fehlen. Schlägt fehl, wenn auch nur eines nicht zu haben ist. */
async function bilderSichern(liste) {
  if (!liste.length) return;
  const c = await caches.open(BI);
  await Promise.all(liste.map(async u => {
    if (await c.match(u)) return;
    const r = await fetch(u, { cache: 'no-cache' });
    if (!r.ok) throw new Error('Bild fehlt: ' + u + ' (' + r.status + ')');
    await c.put(u, r);
  }));
}

/* Speichert eine Seite – erst die Bilder, dann die Seite. */
async function seiteSichern(t) {
  await bilderSichern(bilderIn(t));
  const c = await caches.open(APP);
  await c.put('./index.html', new Response(t, HTML));
  await c.put('./', new Response(t, HTML));
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(APP);
    await c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    // Die Seite vom Netz. Sie ersetzt die gespeicherte nur, wenn sie nicht älter ist (GitHub liefert nach dem
    // Hochladen noch einige Minuten die alte Seite). In jedem Fall sind danach die Bilder der Seite da, die gilt.
    const r = await fetch('./index.html', { cache: 'reload' });
    if (!r.ok) throw new Error('index.html ' + r.status);
    const neu = await r.text(), hit = await c.match('./index.html'), alt = hit ? await hit.text() : '';
    if (!ver(neu)) throw new Error('index.html ohne Versions-Marke');
    if (!alt || ver(neu) >= ver(alt)) await seiteSichern(neu);
    else await bilderSichern(bilderIn(alt));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => ![APP, BI, ST, EXT].includes(k)).map(k => caches.delete(k)));
    try {
      // Aufräumen. Bilder, die die gespeicherte Seite nicht mehr nennt, braucht niemand mehr …
      const hit = await caches.match('./index.html'), liste = hit ? bilderIn(await hit.text()) : [];
      const gilt = new Set(liste.map(u => new URL(u, self.registration.scope).href));
      const b = await caches.open(BI);
      for (const q of await b.keys()) if (!gilt.has(q.url)) await b.delete(q);
      // … und Bilder der Oberfläche gehören nicht zu den Schablonen (ein früherer Service Worker legte jede .webp dort ab)
      const s = await caches.open(ST);
      for (const q of await s.keys()) if (/\/bilder\/[^/]+$/.test(new URL(q.url).pathname)) await s.delete(q);
    } catch (err) {}
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.hostname.endsWith('supabase.co')) return; // Anmeldung immer live
  if (url.searchParams.has('nocache')) return; // Versionsprüfung der App: immer direkt vom Server
  const eigen = url.origin === location.origin;

  // App selbst: gespeicherte Version sofort zeigen (schneller Start auch ohne Empfang).
  // Die neue Version lädt im Hintergrund und gilt ab dem nächsten Start (oder sofort über «Neue Version» in der App). Ohne gespeicherte Version: Netz.
  const isApp = eigen && /\/(index\.html)?$/.test(url.pathname);
  if (req.mode === 'navigate' || isApp) {
    const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
    const hitP = caches.match(isApp ? './index.html' : req, { ignoreSearch: true });
    e.respondWith(hitP.then(hit => hit ? hit.clone() : net.then(r => r.clone()).catch(() => caches.match('./index.html'))));
    e.waitUntil(hitP.then(async hit => {
      if (!isApp) return;
      const r = (await net).clone(); if (!r.ok) return;
      const t = await r.text(), old = hit ? await hit.clone().text() : '';
      if (!ver(t)) return; // keine Versions-Marke: nicht unsere Seite (z. B. die Anmeldeseite eines WLAN)
      // nie eine ältere Version über eine neuere schreiben (GitHub liefert nach dem Hochladen noch einige Minuten die alte Seite)
      if (old && (old === t || ver(t) < ver(old))) {
        await bilderSichern(bilderIn(old)); // fehlt der gespeicherten Seite ein Bild (Speicher geleert), wird es nachgeholt
        return;
      }
      await seiteSichern(t);
    }).catch(() => {}));
    return;
  }
  // Bilder der Oberfläche: zuerst Speicher (ihr Inhalt ändert sich nie, siehe oben)
  if (eigen && /\/bilder\/[^/]+$/.test(url.pathname)) {
    e.respondWith(caches.open(BI).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => Response.error()))));
    return;
  }
  // Schablonen: zuerst Speicher
  if (eigen && /\.webp$/i.test(url.pathname)) {
    e.respondWith(caches.open(ST).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => Response.error()))));
    return;
  }
  // Übrige eigene Dateien und Bibliotheken/Schriften: Speicher, im Hintergrund auffrischen
  const ext = /(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com|unpkg\.com)$/.test(url.hostname);
  if (eigen || ext) {
    const cn = eigen ? APP : EXT;
    e.respondWith(caches.open(cn).then(c => c.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })));
  }
});

self.addEventListener('message', e => {
  if (e.data === 'count') caches.open(ST).then(c => c.keys()).then(k => e.source.postMessage({ count: k.length }));
});
