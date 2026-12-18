/* Hersteller umbenennen und löschen (Liste im Adminbereich, seit 284).
   Umbenennen: nur der Name; die Kennung bleibt (Ordner im Bucket). Kunden sehen ihn beim nächsten Öffnen der App.
   Löschen: zuerst alle Dateien im Bucket (Function «alles_loeschen»), dann die Zeile (SQL 07, ws_hersteller_loeschen).
   Scheitert der erste Schritt, bleibt alles; scheitert der zweite, nochmals löschen (Dateien sind dann schon weg). */
import * as SP from './speicher.js';

export async function umbenennen(h, name) {
  const n = String(name || '').trim();
  if (!n || n.length > 80) throw new Error('Bitte einen Namen eingeben (höchstens 80 Zeichen).');
  await SP.speichern({ ...h, name: n });
}

export async function loeschen(h) {
  try {
    await SP.allesLoeschen(h.id);
  } catch (e) {
    throw new Error('Bilder nicht gelöscht (' + (e.message || e) + '). Function «inhalte» aktualisiert?');
  }
  try {
    await SP.herLoeschen(h.id);
  } catch (e) {
    throw new Error('Bilder gelöscht, Eintrag nicht (' + (e.message || e) + '). SQL 07 ausgeführt? Danach nochmals löschen.');
  }
}
