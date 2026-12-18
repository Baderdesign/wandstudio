/* Hersteller: ein Hersteller im Detail – Zustand und Aktionen (Texturen, Farbtöne, sichtbar).
   Jede Änderung wird sofort gespeichert: Bilder in den Bucket, danach katalog.json und die Zahlen in ws_hersteller. */
import { musterAus, finden, key } from './muster.js';
import { texturAus, endung } from './texturen.js';
import { farbtoeneAusCsv } from './csv.js';
import * as SP from './speicher.js';

export const D = { h: null, mu: null, k: { texturen: [], farbtoene: [] }, offen: [], thumbs: {}, bericht: null, busy: '' };
const pfad = r => 'hersteller/' + D.h.id + '/' + r;

export async function oeffnen(h) {
  Object.assign(D, { h, mu: musterAus(h.beispiel), offen: [], thumbs: {}, bericht: null, busy: '' });
  const k = await SP.katalogLaden(h.id);
  D.k = { texturen: k.texturen || [], farbtoene: k.farbtoene || [] };
  if (D.k.texturen.length)
    for (const l of await SP.links(D.k.texturen.map(t => pfad(t.klein))))
      D.thumbs[l.pfad.replace(/^.*\/klein\/|\.\w+$/g, '')] = l.url || '';
}

async function sichern() {
  const k = { id: D.h.id, name: D.h.name, beispiel: D.h.beispiel, stand: new Date().toISOString(), ...D.k };
  await SP.katalogAblegen(k);
  await SP.speichern({ ...D.h, ...D.k });
}

async function hochladen(t) {
  const e = endung(t.gross);
  await SP.ablegen(pfad('texturen/' + t.key + '.' + e), t.gross);
  await SP.ablegen(pfad('klein/' + t.key + '.' + endung(t.klein)), t.klein);
  const kb = Math.round((t.gross.length * 0.75) / 1024); // Grösse für «offline speichern (… MB)» in der App
  const neu = { nr: t.nr, key: t.key, name: t.name, kb, datei: 'texturen/' + t.key + '.' + e, klein: 'klein/' + t.key + '.' + endung(t.klein) };
  D.k.texturen = D.k.texturen.filter(x => x.key !== t.key).concat(neu);
  D.thumbs[t.key] = t.klein;
}

export async function bilder(dateien, zeichnen) {
  let n = 0;
  for (const f of dateien) {
    D.busy = 'Bild ' + ++n + ' von ' + dateien.length + ' wird verkleinert und gespeichert …';
    zeichnen();
    const t = await texturAus(f, D.mu);
    if (t.nr) await hochladen(t);
    else D.offen.push(t);
  }
  D.busy = '';
  await sichern();
}

export async function nummerSetzen(i, wert) {
  const nr = finden(D.mu, wert)[0];
  if (!nr) throw new Error('«' + wert + '» passt nicht zur Beispiel-Nummer ' + D.mu.beispiel + '.');
  const t = D.offen[i];
  await hochladen({ ...t, nr, key: key(nr) });
  D.offen.splice(i, 1);
  await sichern();
}

/* Zuerst die Bilder im Bucket löschen, dann aus der Liste (klappt das Löschen nicht, bleibt alles wie es war) */
export async function entfernen(i) {
  const t = D.k.texturen[i];
  try {
    await SP.loeschen([pfad(t.datei), pfad(t.klein)]);
  } catch (e) {
    throw new Error('Bild im Speicher nicht gelöscht (' + (e.message || e) + '). Function «inhalte» aktualisiert?');
  }
  D.k.texturen.splice(i, 1);
  await sichern();
}

export async function farben(datei) {
  const pdf = /\.pdf$/i.test(datei.name) || datei.type === 'application/pdf';
  const r = pdf ? await (await import('./pdf-farben.js')).farbtoeneAusPdf(datei, D.mu) : farbtoeneAusCsv(await datei.text(), D.mu);
  D.bericht = r;
  if (!r.liste.length) throw new Error('Keine Farbtöne erkannt. Passt die Beispiel-Nummer ' + D.mu.beispiel + ' zum Katalog?');
  D.k.farbtoene = r.liste;
  await sichern();
}

export async function sichtbar(an) {
  if (an && (D.offen.length || !(D.k.texturen.length + D.k.farbtoene.length)))
    throw new Error('Zuerst die Warnungen erledigen.');
  D.h.sichtbar = an;
  await SP.speichern({ ...D.h, ...D.k });
}
