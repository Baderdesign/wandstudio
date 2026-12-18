/* Nummern-Muster aus einer Beispiel-Nummer (David tippt sie beim Anlegen ein).
   «BS 5684» → Vorsilbe BS, Leerzeichen erlaubt, 3–5 Ziffern, Zusatzbuchstabe erlaubt («BS 5174 N»)
   «L-101»   → Vorsilbe L, Bindestrich/Leerzeichen erlaubt, 2–4 Ziffern
   «101»     → nur Ziffern (im PDF unsicher: Masse und Seitenzahlen sehen gleich aus)
   Schlüssel (key) ohne Leerzeichen/Bindestriche, gross: «bs 5684» und «BS5684» sind dasselbe. */
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function musterAus(beispiel) {
  const b = String(beispiel || '').trim().toUpperCase();
  const m = b.match(/^([A-Z]{1,6})?([\s-]?)(\d{1,8})(\s?[A-Z]{1,2})?$/);
  if (!m) return null;
  const vor = m[1] || '',
    n = m[3].length;
  const kern = (vor ? esc(vor) + '[\\s-]?' : '') + '\\d{' + Math.max(1, n - 1) + ',' + (n + 1) + '}';
  const zusatz = '(?:\\s?[A-Z]{1,2})?'; // «BS 5174 N», «NC6138L»; ein Wort danach zählt nicht (Lookahead)
  return {
    beispiel: b,
    nurZiffern: !vor,
    re: () => new RegExp('(?<![A-Z0-9])' + kern + zusatz + '(?![A-Z0-9])', 'gi'),
    text: vor ? 'Vorsilbe «' + vor + '», dann ' + n + ' Ziffern' : n + ' Ziffern, ohne Vorsilbe'
  };
}

export const key = s =>
  String(s || '')
    .replace(/[\s-]+/g, '')
    .toUpperCase();

/* Alle Nummern in einem Text, in der Schreibweise des Textes */
export const finden = (mu, text) => [...String(text || '').matchAll(mu.re())].map(m => m[0].trim());
