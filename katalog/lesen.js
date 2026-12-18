/* Katalog lesen: Text (aus CSV oder PDF) → Liste { code, mass } für einen Hersteller (hersteller.js).
   Eine Zeile mit genau einer Nummer darf ein Mass tragen («62 x 85 cm»); bei mehreren Nummern in einer Zeile
   bleibt das Mass leer (nicht zuordenbar). */
const MASS = /(\d{2,3}(?:[.,]\d)?)\s*[x×]\s*(\d{2,3}(?:[.,]\d)?)/i;

export const norm = c =>
  String(c || '')
    .replace(/[\s-]+/g, '')
    .toUpperCase();

export function lesen(text, h) {
  const liste = new Map();
  for (const zeile of String(text || '').split(/\r?\n/)) {
    const codes = [...zeile.matchAll(h.muster)];
    if (!codes.length) continue;
    const m = codes.length === 1 ? zeile.match(MASS) : null;
    for (const c of codes) {
      const code = h.nummer(c);
      if (!liste.has(code)) liste.set(code, { code, mass: m ? m[1] + '×' + m[2] + ' cm' : '' });
    }
  }
  return [...liste.values()];
}

/* Datei → Text. CSV/Text direkt, PDF über pdf-text.js. Excel (.xlsx) nicht: bitte als CSV speichern. */
export async function dateiText(datei) {
  if (/\.pdf$/i.test(datei.name) || datei.type === 'application/pdf') {
    const { pdfText } = await import('./pdf-text.js');
    return pdfText(datei);
  }
  if (/\.xlsx?$/i.test(datei.name)) throw new Error('Excel bitte als CSV speichern (Datei → Speichern unter → CSV).');
  return datei.text();
}
