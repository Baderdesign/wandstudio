/* Farbtöne aus einem PDF-Katalog. Pro Textzeile mit einer Nummer:
   Name = übriger Text, Farbe = Farbwert im Text (HEX/RGB/NCS, genau) oder – wenn keiner da ist – gemessen am
   gedruckten Farbfeld links oder über der Nummer (ungefähr: Druckfarben, darum gemessen: true).
   pdf.js liegt neben admin.html (pdf.min.mjs). */
import { finden } from './muster.js';
import { farbeInZeile, hexAus } from './farbe.js';

let lib = null;
async function pdfjs() {
  if (lib) return lib;
  lib = await import(new URL('pdf.min.mjs', location.href).href);
  lib.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', location.href).href;
  return lib;
}

function zeilenVon(items) {
  const z = new Map();
  for (const t of items) {
    if (!t.str || !t.str.trim()) continue;
    const y = Math.round(t.transform[5] / 3);
    if (!z.has(y)) z.set(y, []);
    z.get(y).push(t);
  }
  return [...z.values()].map(l => l.sort((a, b) => a.transform[4] - b.transform[4]));
}

/* Nächstes ruhiges, nicht weisses Feld links oder über dem Punkt (Bildpunkte im gezeichneten Bild) */
function messen(ctx, x, y, h) {
  const st = Math.max(3, Math.round(h / 3));
  let best = null;
  for (let dy = -4 * h; dy <= h; dy += st)
    for (let dx = -5 * h; dx <= 2 * h; dx += st) {
      if (dx > -st && dy > -h) continue; // nicht auf der Nummer selbst
      const d = ctx.getImageData(Math.round(x + dx), Math.round(y + dy), st, st).data;
      const px = [0, 1, 2].map(k => d.filter((v, i) => i % 4 === k));
      const mit = px.map(a => a.reduce((s, v) => s + v, 0) / a.length);
      const streu = px.reduce((s, a, k) => s + a.reduce((q, v) => q + (v - mit[k]) ** 2, 0) / a.length, 0);
      if (mit.every(v => v > 242) || mit.every(v => v < 25)) continue; // Papier oder Schrift
      const weite = dx * dx + dy * dy; // das nächste ruhige Feld gehört zur Nummer
      if (streu < 60 && (!best || weite < best.weite)) best = { weite, mit };
    }
  return best ? hexAus(best.mit) : null;
}

export async function farbtoeneAusPdf(datei, mu) {
  const L = await pdfjs();
  const pdf = await L.getDocument({ data: new Uint8Array(await datei.arrayBuffer()) }).promise;
  const liste = [],
    uebersprungen = [],
    gesehen = new Set();
  for (let s = 1; s <= pdf.numPages; s++) {
    const seite = await pdf.getPage(s);
    const vp = seite.getViewport({ scale: 2 });
    let ctx = null;
    for (const zeile of zeilenVon((await seite.getTextContent()).items)) {
      const text = zeile.map(t => t.str).join(' ');
      const nrs = finden(mu, text);
      if (nrs.length !== 1 || gesehen.has(nrs[0])) continue;
      gesehen.add(nrs[0]);
      let f = farbeInZeile(text);
      if (!f) {
        if (!ctx) {
          const c = document.createElement('canvas');
          [c.width, c.height] = [vp.width, vp.height];
          ctx = c.getContext('2d', { willReadFrequently: true });
          await seite.render({ canvasContext: ctx, viewport: vp }).promise;
        }
        const t = zeile.find(i => finden(mu, i.str).length) || zeile[0];
        const [x, y] = vp.convertToViewportPoint(t.transform[4], t.transform[5]);
        const h = Math.max(8, t.height * vp.scale);
        const hex = messen(ctx, x, y - h, h);
        f = hex ? { hex, genau: false, gemessen: true } : null;
      }
      const name = text.replace(nrs[0], '').replace(/#[0-9a-f]{6}|S\s?\d{4}-?\S*|rgb\s*\([^)]*\)/gi, '').trim();
      if (f) liste.push({ nr: nrs[0], name, hex: f.hex, genau: f.genau, gemessen: !!f.gemessen });
      else uebersprungen.push({ nr: nrs[0], grund: 'kein Farbwert gefunden' });
    }
  }
  return { liste, uebersprungen, erkannt: { nummer: 'PDF-Text', name: 'PDF-Text', farbe: 'Text oder gemessen' } };
}
