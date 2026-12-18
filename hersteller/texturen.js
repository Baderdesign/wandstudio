/* Texturen aus Bilddateien: Nummer aus dem Dateinamen («BH-201 Kalkputz fein.jpg»), Bild verkleinert.
   gross: längste Seite höchstens 2048 Bildpunkte, klein: 256 (Vorschau). WebP, sonst JPEG (ältere Safari). */
import { finden, key } from './muster.js';

async function verkleinert(bild, max) {
  const f = Math.min(1, max / Math.max(bild.width, bild.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bild.width * f);
  c.height = Math.round(bild.height * f);
  c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
  const w = c.toDataURL('image/webp', 0.86);
  return w.startsWith('data:image/webp') ? w : c.toDataURL('image/jpeg', 0.88);
}

export const endung = daten => (daten.startsWith('data:image/webp') ? 'webp' : 'jpg');

export function ausDateiname(name, mu) {
  const stamm = name.replace(/\.[a-z0-9]+$/i, '');
  const nr = finden(mu, stamm)[0] || '';
  const rest = stamm.replace(nr, '').replace(/[_]+/g, ' ').replace(/^[\s·–-]+|[\s·–-]+$/g, '').trim();
  return { nr, name: rest || stamm };
}

export async function texturAus(datei, mu) {
  const bild = await createImageBitmap(datei);
  const t = ausDateiname(datei.name, mu);
  return { ...t, key: t.nr ? key(t.nr) : '', datei: datei.name, gross: await verkleinert(bild, 2048), klein: await verkleinert(bild, 256) };
}
