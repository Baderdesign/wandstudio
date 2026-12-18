/* Hersteller: HTML eines Herstellers in drei Schritten (Texturen, Farbtöne, Prüfen und freigeben). */
import { anz, esc } from './liste-ansicht.js';

const css = document.createElement('style');
css.textContent =
  '.hstep h2{display:flex;gap:10px;align-items:center}.hnum{width:26px;height:26px;border-radius:50%;background:var(--acc);' +
  'color:#fff;display:grid;place-items:center;font:700 13px system-ui}.hdrop{display:block;border:2px dashed var(--line);' +
  'border-radius:12px;padding:18px;text-align:center;color:var(--mut);margin:10px 0;cursor:pointer}.hdrop.ueber{border-color:var(--acc)}' +
  '.hdrop input{display:none}.htg{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}' +
  '.htt{border:1px solid var(--line);border-radius:10px;overflow:hidden;font:12px system-ui;background:var(--card)}' +
  '.htt img{width:100%;height:90px;object-fit:cover;display:block;background:var(--bg)}.htt div{padding:6px 8px}' +
  '.htt b{display:block}.htt.warn{outline:2px solid #f0a020}.htt input{width:100%;box-sizing:border-box;margin:4px 0;padding:5px;' +
  'border:1px solid var(--line);border-radius:6px;font:12px system-ui}.hfg{display:grid;grid-template-columns:repeat(auto-fill,' +
  'minmax(34px,1fr));gap:5px;margin-top:8px}.hfg i{aspect-ratio:1;border-radius:6px;border:1px solid var(--line)}' +
  '.hfg i.gem{outline:2px dashed #f0a020;outline-offset:1px}.hcheck li{margin:4px 0}' +
  '#herView .btn[disabled]{opacity:.4;cursor:not-allowed}';
document.head.append(css);

const bilder = n => (n === 1 ? '1 Bild' : n + ' Bilder');
const nummer = (k, i) => '<div class="htt"><img src="' + esc(k.thumb) + '" alt=""><div><b>' + esc(k.nr) + '</b>' + esc(k.name) +
  '<br><button class="btn sm" data-her="weg" data-i="' + i + '">Entfernen</button></div></div>';
const offen = (t, i) => '<div class="htt warn"><img src="' + esc(t.klein) + '" alt=""><div><b>?</b>' + esc(t.datei) +
  '<input data-hernr="' + i + '" placeholder="Nummer eintippen"><button class="btn sm" data-her="offenweg" data-i="' + i +
  '">Bild entfernen</button></div></div>';

function texturen(D) {
  const t = D.k.texturen;
  return (
    '<div class="card hstep"><h2><span class="hnum">1</span>Texturen (' + (t.length + D.offen.length) + ')</h2>' +
    '<label class="hdrop" data-herdrop="bilder">Bilder hierher ziehen oder <b>wählen</b> – JPG, PNG, WebP. Die Nummer wird aus dem ' +
    'Dateinamen gelesen (z. B. «' + esc(D.mu.beispiel) + ' Kalkputz fein.jpg»). Die App verkleinert die Bilder selbst.' +
    '<input type="file" id="herBilder" multiple accept="image/jpeg,image/png,image/webp"></label>' +
    (D.busy ? '<p class="sub">' + esc(D.busy) + '</p>' : '') +
    '<div class="htg">' + t.map((k, i) => nummer({ ...k, thumb: D.thumbs[k.key] || '' }, i)).join('') + D.offen.map(offen).join('') + '</div>' +
    (D.offen.length ? '<p class="hwarn">⚠ ' + bilder(D.offen.length) + ' ohne Nummer – Nummer eintippen (Enter) oder Bild entfernen.</p>' : '') +
    '</div>'
  );
}

function farben(D) {
  const f = D.k.farbtoene, b = D.bericht, gem = f.filter(x => x.gemessen).length, ung = f.filter(x => !x.genau && !x.gemessen).length;
  return (
    '<div class="card hstep"><h2><span class="hnum">2</span>Farbtöne (' + f.length + ')</h2>' +
    '<label class="hdrop" data-herdrop="farben">Farbliste des Herstellers als <b>CSV oder PDF</b> hierher ziehen oder <b>wählen</b> ' +
    '(Excel: «Speichern unter → CSV»). Spalten werden automatisch erkannt. Eine neue Liste ersetzt die bisherige.' +
    '<input type="file" id="herFarben" accept=".csv,.txt,.pdf,text/csv,application/pdf"></label>' +
    (b ? '<p class="sub">Erkannt: Nummer «' + esc(b.erkannt.nummer) + '», Name «' + esc(b.erkannt.name) + '», Farbe «' +
      esc(b.erkannt.farbe) + '». <b>' + b.liste.length + ' übernommen</b>' + (b.uebersprungen.length ? ', <span class="hwarn">' +
      b.uebersprungen.length + ' übersprungen (' + esc(b.uebersprungen.slice(0, 5).map(u => (u.nr || u.text || '') + ': ' + u.grund).join('; ')) +
      (b.uebersprungen.length > 5 ? ' …' : '') + ')</span>' : '') + '.</p>' : '') +
    (gem ? '<p class="hwarn">⚠ ' + gem + ' Farbe(n) aus dem PDF gemessen (gestrichelt) – ungefähr, bitte prüfen.</p>' : '') +
    (ung ? '<p class="sub">' + ung + ' Farbe(n) aus NCS umgerechnet – ungefähr.</p>' : '') +
    '<div class="hfg">' + f.map(x => '<i class="' + (x.gemessen ? 'gem' : '') + '" title="' + esc(x.nr + ' ' + x.name + ' ' + x.hex) +
      '" style="background:' + esc(x.hex) + '"></i>').join('') + '</div></div>'
  );
}

export function detailHtml(D) {
  const t = D.k.texturen.length, f = D.k.farbtoene.length, w = D.offen.length;
  const ok = !w && t + f > 0;
  return (
    '<div><button class="btn sm" data-her="zurueck">← Alle Hersteller</button></div>' +
    '<div><h2 style="font-size:22px;margin:4px 0">' + esc(D.h.name) + '</h2><p class="sub">Nummern wie «' + esc(D.mu.beispiel) +
    '» (' + esc(D.mu.text) + ')</p></div>' +
    texturen(D) + farben(D) +
    '<div class="card hstep"><h2><span class="hnum">3</span>Prüfen und freigeben</h2><ul class="hcheck">' +
    '<li>' + (t ? '✓ ' + anz(t, 'Textur', 'Texturen') + ' mit Nummer' : '– noch keine Texturen') + '</li>' +
    (w ? '<li class="hwarn">⚠ ' + bilder(w) + ' ohne Nummer</li>' : '') +
    '<li>' + (f ? '✓ ' + anz(f, 'Farbton', 'Farbtöne') : '– noch keine Farbtöne') + '</li></ul>' +
    '<p>Status: <b>' + (D.h.sichtbar ? 'Für Kunden sichtbar' : 'Entwurf – nur Admin') + '</b></p><div class="quick">' +
    (D.h.sichtbar
      ? '<button class="btn" data-her="sichtbar" data-an="0">Wieder auf Entwurf</button>'
      : '<button class="btn pri" data-her="sichtbar" data-an="1"' + (ok ? '' : ' disabled') + '>Für Kunden sichtbar schalten</button>') +
    '</div><p class="sub">' + (ok || D.h.sichtbar ? 'Rückgängig jederzeit.' : 'Sichtbar schalten geht erst, wenn alle Warnungen erledigt sind ' +
      'und es Texturen oder Farbtöne gibt.') + '</p></div>'
  );
}
