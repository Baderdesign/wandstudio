/* Katalog-Abgleich: HTML der Seite aus dem Zustand (nur Darstellung, keine Aktionen). */
import { vollstaendig } from './abgleich.js';
import { mailText, mailLink } from './mail.js';
import { HERSTELLER } from './hersteller.js';

const esc = s =>
  String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const css = document.createElement('style');
css.textContent =
  '#katView{display:grid;gap:14px}' +
  '.kdot{display:inline-block;width:10px;height:10px;border-radius:50%;background:#f0a020;margin-right:6px}' +
  '.kthumb{width:54px;height:54px;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:6px}' +
  '.kmail{white-space:pre-wrap;font:13px/1.5 system-ui;background:var(--bg);border:1px solid var(--line);' +
  'border-radius:8px;padding:12px}.stat.kneu b{color:#2e8b57}.stat.kweg b{color:#d08a10}' +
  '#katView .cards{margin:0}.katdatei input{display:none}';
document.head.append(css);

const zahl = (n, t, k) => '<div class="card stat ' + (k || '') + '"><b>' + n + '</b><span>' + t + '</span></div>';

function liste(S, codes, knoepfe) {
  const zeile = c => {
    const e = S.eintrag(c);
    return (
      '<tr><td><input type="checkbox" data-katwahl="' + c + '"' + (S.wahl.has(c) ? ' checked' : '') + '></td>' +
      '<td><img class="kthumb" loading="lazy" src="' + esc(e.bild) + '" alt=""></td><td><b>' + esc(S.hd.anzeige(c)) +
      '</b><div class="sub">' + esc([e.name, e.mass].filter(Boolean).join(' · ')) + '</div></td><td>' + knoepfe(c) + '</td></tr>'
    );
  };
  return (
    '<div class="tblw"><table><thead><tr><th></th><th>Bild</th><th>Nummer</th><th></th></tr></thead><tbody>' +
    codes.map(zeile).join('') + '</tbody></table></div>'
  );
}

function bericht(S) {
  const r = S.r;
  if (!r) return '';
  const neu = r.neu.map(n => esc(S.hd.anzeige(n.code))).join(', ');
  const geaendert = r.geaendert.map(g => esc(S.hd.anzeige(g.code)) + ' (' + esc(g.mass) + ' → ' + esc(g.neuMass) + ')');
  return (
    '<div class="cards">' + zahl(r.neu.length, 'neu', 'kneu') + zahl(r.geaendert.length, 'Mass geändert') +
    zahl(r.weg.length, 'nicht mehr im Katalog', 'kweg') + zahl(r.gleich.length, 'gleich') + '</div>' +
    '<div class="card"><h2>Ergebnis speichern</h2>' +
    (vollstaendig(r, S.bestand)
      ? '<p class="sub">Markiert ' + r.weg.length + ' Schablonen mit dem Punkt «evtl. nicht lieferbar». Nichts wird gelöscht.</p>' +
        '<div class="quick"><button class="btn pri" data-kat="speichern">Status speichern</button></div>'
      : '<p class="note">Der Katalog enthält weniger als die Hälfte der bisherigen Schablonen (Nachtrag oder PDF ohne ' +
        'Text?). «Nicht mehr im Katalog» wird darum nicht gespeichert.</p>') +
    (neu ? '<p class="sub">Neu: ' + neu + '. Übernehmen in die App: kommt mit Schritt 2 (Bucket).</p>' : '') +
    (geaendert.length ? '<p class="sub">Mass geändert: ' + geaendert.join(', ') + '</p>' : '') +
    '</div>'
  );
}

function wegKarte(S, weg) {
  if (!weg.length) return '<div class="card"><h2><span class="kdot"></span>Nicht mehr im Katalog (0)</h2><p class="sub">Keine.</p></div>';
  const wahl = weg.filter(c => S.wahl.has(c));
  const mail = mailText(S.hd, wahl.length ? wahl : weg);
  const knoepfe = c =>
    '<button class="btn sm" data-kat="normal" data-code="' + c + '">Wieder normal</button>' +
    '<button class="btn sm" data-kat="raus" data-code="' + c + '">Aus Katalog entfernen</button>';
  return (
    '<div class="card"><h2><span class="kdot"></span>Nicht mehr im Katalog (' + weg.length + ')</h2>' +
    '<p class="sub">Bleiben für Kunden wählbar, mit orange-gelbem Punkt. Ohne Auswahl gilt alles.</p>' +
    '<div class="quick" style="margin:10px 0"><button class="btn pri" data-kat="kopieren">E-Mail-Text kopieren</button>' +
    '<a class="btn" href="' + esc(mailLink(mail)) + '" style="text-decoration:none">In Mail-Programm öffnen</a>' +
    '<button class="btn" data-kat="blatt">Blatt mit Bildern (PDF)</button>' +
    '<button class="btn" data-kat="normal">Ausgewählte wieder normal</button></div>' +
    liste(S, weg, knoepfe) +
    '<h2 style="margin-top:16px">E-Mail-Text</h2><div class="kmail" id="katMail">' + esc(mail) + '</div>' +
    '<p class="sub">Das Blatt bitte selbst anhängen – ein Mail-Link kann keine Bilder mitschicken.</p></div>'
  );
}

const wahlHersteller = S =>
  '<div class="quick">' +
  Object.entries(HERSTELLER)
    .map(([id, d]) => '<button class="btn' + (id === S.h ? ' pri' : '') + '" data-kat="hersteller" data-id="' + id + '">' + d.name + '</button>')
    .join('') +
  '</div>';

export function seiteHtml(S, h) {
  const raus = h.raus || [];
  return (
    wahlHersteller(S) +
    (S.fehler ? '<p class="note">Fehler: ' + esc(S.fehler) + '</p>' : '') +
    '<div class="card"><h2>Neuen Katalog prüfen</h2><p class="sub">Ganzen Katalog als PDF oder CSV wählen ' +
    '(Excel: als CSV speichern). Bestand heute: ' + S.bestand.length + ' Schablonen' +
    (h.stand ? ' · letzter Abgleich ' + esc(h.stand) : '') + '.</p>' +
    '<div class="quick"><label class="btn pri katdatei">Katalog wählen …<input type="file" id="katDatei" ' +
    'accept=".pdf,.csv,.txt,.xlsx,.xls,application/pdf,text/csv"></label></div></div>' +
    bericht(S) +
    wegKarte(S, h.weg || []) +
    (raus.length
      ? '<div class="card"><h2>Aus Katalog entfernt (' + raus.length + ')</h2><p class="sub">Bei «Schablone wählen» ' +
        'ausgeblendet. Alte Projekte zeigen sie weiter.</p>' +
        liste(S, raus, c => '<button class="btn sm" data-kat="zurueck" data-code="' + c + '">Zurückholen</button>') +
        '</div>'
      : '')
  );
}
