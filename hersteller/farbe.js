/* Farbwert aus Text: «#EDE6D8», «EDE6D8», «237,230,216», «rgb(237 230 216)», NCS «S 1005-Y20R».
   NCS wird nur ungefähr umgerechnet (gleiche Formel wie in der App, canvas/techniken.js) → genau: false. */
const ELEM = { Y: [255, 211, 0], R: [196, 2, 51], B: [0, 135, 189], G: [0, 159, 107] };
const hex2 = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
export const hexAus = rgb => '#' + rgb.map(hex2).join('');

function ncs(t) {
  const m = t.toUpperCase().replace(/\s+/g, '').match(/^S?(\d{2})(\d{2})-?(N|([YRBG])(?:(\d{2})([YRBG]))?)$/);
  if (!m || +m[1] + +m[2] > 100) return null;
  const s = +m[1],
    c = m[3] === 'N' ? 0 : +m[2];
  const a = ELEM[m[4]] || [0, 0, 0],
    b = ELEM[m[6]] || a,
    p = +(m[5] || 0) / 100;
  const f = a.map((v, i) => v + (b[i] - v) * p),
    w = 100 - s - c;
  return hexAus(f.map(v => (w * 255 + c * v) / 100));
}

export function farbeAus(text) {
  const t = String(text || '').trim();
  let m = t.match(/^#?([0-9a-f]{6})$/i);
  if (m) return { hex: '#' + m[1].toLowerCase(), genau: true };
  m = t.match(/^(?:rgb\s*\()?\s*(\d{1,3})[\s,;/]+(\d{1,3})[\s,;/]+(\d{1,3})\s*\)?$/i);
  if (m && [m[1], m[2], m[3]].every(v => +v <= 255)) return { hex: hexAus([+m[1], +m[2], +m[3]]), genau: true };
  const n = ncs(t);
  return n ? { hex: n, genau: false, ncs: t } : null;
}

/* Farbwert irgendwo in einer Zeile (für PDF-Text) */
export function farbeInZeile(zeile) {
  const z = String(zeile || '');
  const hex = z.match(/#[0-9a-f]{6}\b/i);
  if (hex) return farbeAus(hex[0]);
  const rgb = z.match(/\b(?:rgb|RGB)?\s*\(?\s*(\d{1,3})[,\s]+(\d{1,3})[,\s]+(\d{1,3})\s*\)?/);
  if (rgb && /rgb/i.test(z)) return farbeAus(rgb[1] + ',' + rgb[2] + ',' + rgb[3]);
  const n = z.match(/\bS\s?\d{4}-?(?:N|[YRBG](?:\d{2}[YRBG])?)\b/i);
  return n ? farbeAus(n[0]) : null;
}
