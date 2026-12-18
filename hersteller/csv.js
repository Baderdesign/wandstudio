/* Farbtöne aus CSV (Excel «Speichern unter → CSV»). Trennzeichen und Spalten werden erkannt:
   Nummer = Spalte, in der am meisten Zellen eine Nummer nach dem Muster sind
   Farbe  = Spalte mit HEX/RGB/NCS, oder drei Spalten R, G, B
   Name   = übrige Spalte mit dem meisten Text */
import { finden } from './muster.js';
import { farbeAus } from './farbe.js';

export function zeilenAus(text) {
  const erste = String(text || '').split(/\r?\n/)[0];
  const trenn = [';', '\t', ','].sort((a, b) => erste.split(b).length - erste.split(a).length)[0];
  const zeilen = [];
  for (const roh of String(text).split(/\r?\n/)) {
    if (!roh.trim()) continue;
    const z = [];
    let feld = '',
      q = false;
    for (const ch of roh) {
      if (ch === '"') q = !q;
      else if (ch === trenn && !q) z.push(feld.trim()), (feld = '');
      else feld += ch;
    }
    z.push(feld.trim());
    zeilen.push(z);
  }
  return zeilen;
}

const anteil = (daten, i, pruef) => daten.filter(z => pruef(z[i] || '')).length;
const bester = (spalten, wert) => spalten.reduce((a, i) => (wert(i) > wert(a) ? i : a), spalten[0]);

export function farbtoeneAusCsv(text, mu) {
  const alle = zeilenAus(text);
  const breite = Math.max(0, ...alle.map(z => z.length));
  const sp = [...Array(breite).keys()];
  const istNr = c => finden(mu, c).length === 1 && c.length <= finden(mu, c)[0].length + 2;
  const nrSp = bester(sp, i => anteil(alle, i, istNr));
  const kopf = istNr(alle[0]?.[nrSp] || '') ? null : alle[0];
  const daten = kopf ? alle.slice(1) : alle;
  const titel = i => (kopf ? kopf[i] : 'Spalte ' + (i + 1));
  const RGB = [/^(r|rot|red)$/i, /^(g|grün|gruen|green)$/i, /^(b|blau|blue)$/i];
  const rgbSp = RGB.map(re => sp.findIndex(i => !!kopf && re.test(kopf[i] || '')));
  const dreiRgb = rgbSp.every(i => i >= 0);
  const rest = sp.filter(i => i !== nrSp && !(dreiRgb && rgbSp.includes(i)));
  const farbSp = dreiRgb ? -1 : bester(rest, i => anteil(daten, i, c => !!farbeAus(c)));
  const nameSp = bester(rest.filter(i => i !== farbSp), i => anteil(daten, i, c => /[a-zäöü]{3}/i.test(c)));
  const liste = [],
    uebersprungen = [];
  for (const z of daten) {
    const nr = finden(mu, z[nrSp])[0];
    if (!nr) {
      if (z.some(Boolean)) uebersprungen.push({ text: z.join(' '), grund: 'keine Nummer' });
      continue;
    }
    const f = dreiRgb ? farbeAus(rgbSp.map(i => z[i]).join(',')) : farbeAus(z[farbSp]);
    if (!f) {
      uebersprungen.push({ nr, grund: 'kein Farbwert' });
      continue;
    }
    liste.push({ nr, name: z[nameSp] || '', hex: f.hex, genau: f.genau });
  }
  const erkannt = { nummer: titel(nrSp), name: titel(nameSp), farbe: dreiRgb ? rgbSp.map(titel).join(' / ') : titel(farbSp) };
  return { liste, uebersprungen, erkannt };
}

