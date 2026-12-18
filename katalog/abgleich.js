/* Abgleich: Bestand der App mit neuem Katalog vergleichen. Nichts wird hier gespeichert.
   neu       = Nummer nur im neuen Katalog
   geaendert = Nummer in beiden, Mass verschieden (nur wenn der Katalog ein Mass nennt; Bilder vergleicht
               Schritt 1 nicht)
   weg       = Nummer nur im Bestand («nicht mehr im Katalog»)
   gleich    = Rest */
import { norm } from './lesen.js';

const zahlen = m => (String(m || '').match(/\d+(?:[.,]\d+)?/g) || []).map(z => Math.round(parseFloat(z.replace(',', '.'))));

export function abgleichen(bestand, katalog) {
  const B = new Map(bestand.map(x => [norm(x.code), x]));
  const K = new Map(katalog.map(x => [norm(x.code), x]));
  const r = { neu: [], geaendert: [], weg: [], gleich: [] };
  for (const [k, n] of K) {
    const b = B.get(k);
    if (!b) r.neu.push(n);
    else if (n.mass && b.mass && zahlen(n.mass).join('×') !== zahlen(b.mass).join('×'))
      r.geaendert.push({ ...b, neuMass: n.mass });
    else r.gleich.push(b);
  }
  for (const [k, b] of B) if (!K.has(k)) r.weg.push(b);
  return r;
}

/* Schutz: Enthält der Katalog weniger als die Hälfte des Bestands (PDF ohne Text, nur ein Nachtrag),
   wären fast alle «weg». Dann wird «nicht mehr im Katalog» nicht gespeichert. */
export const vollstaendig = (r, bestand) => r.gleich.length + r.geaendert.length >= bestand.length / 2;
