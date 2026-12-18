/* Hersteller: HTML der Übersicht (Liste und «+ Neuer Hersteller»). Nur Darstellung. */
export const esc = s =>
  String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const css = document.createElement('style');
css.textContent =
  '#herView{display:grid;gap:14px}.hrow{display:flex;align-items:center;gap:14px;padding:12px 0;border-top:1px solid var(--line)}' +
  '.hrow:first-child{border-top:0}.hlogo{width:44px;height:44px;flex:none;border-radius:10px;background:var(--accs);display:grid;' +
  'place-items:center;font:700 16px system-ui;color:var(--acc)}.hrow .grow{flex:1;min-width:0}.hpill{font:600 12px system-ui;' +
  'border-radius:20px;padding:3px 10px;white-space:nowrap}.hon{background:#e3f3e8;color:#23703f}.hoff{background:#f6ead2;color:#9a6a12}' +
  '.hfest{background:var(--accs);color:var(--mut)}.hf2{display:grid;grid-template-columns:1fr 1fr;gap:12px}' +
  '.hf2 label{display:flex;flex-direction:column;gap:5px;font:600 13px system-ui}.hf2 input{background:var(--bg);border:1px solid var(--line);' +
  'border-radius:8px;padding:9px 10px;font:14px system-ui;color:var(--fg)}.hwarn{color:#b06d00;font-weight:600}' +
  '.hknoepfe,.hreihe{display:flex;gap:8px;flex-wrap:wrap}.btn.hrot{color:#b3261e;border-color:#e6b3ad}' +
  '.hrow{flex-wrap:wrap}.hbox{flex:1 1 calc(100% - 58px);margin-left:58px;box-sizing:border-box;border-radius:10px;' +
  'padding:12px}.hbox.ren{background:var(--accs)}' +
  '.hbox.del{background:#fbe9e7;border:1px solid #e6b3ad;color:#5c1712}.hbox p{margin:6px 0}.btn.hja{background:#b3261e;' +
  'color:#fff;border-color:#b3261e}.hbox input{width:100%;box-sizing:border-box;margin:6px 0;padding:9px 10px;' +
  'border:1px solid var(--line);border-radius:8px;font:14px system-ui;background:var(--bg);color:var(--fg)}' +
  '@media(max-width:620px){.hf2{grid-template-columns:1fr}.hrow{flex-wrap:wrap;row-gap:8px}' +
  '.hknoepfe{flex:1 1 calc(100% - 58px);margin-left:58px}' +
  '.hrow .grow{flex:1 1 calc(100% - 58px)}.hrow .hpill{margin-left:58px}}'; // Handy: Status und Knopf auf eigener Zeile
document.head.append(css);

const pill = (k, t) => '<span class="hpill ' + k + '">' + t + '</span>';
/* Einzahl/Mehrzahl: anz(1, 'Textur', 'Texturen') → «1 Textur» */
export const anz = (n, e, m) => n + ' ' + (n === 1 ? e : m);
const knopf = (a, id, text, k) => '<button class="btn sm' + (k || '') + '" data-her="' + a + '" data-id="' + esc(id) + '">' + text + '</button>';

/* Umbenennen oder Löschen direkt in der Zeile (seit 284; kurzer Text, Wunsch David) */
function kasten(h, A) {
  if (!A || A.id !== h.id) return '';
  if (A.art === 'umbenennen')
    return '<div class="hbox ren"><b>Neuer Name</b><input id="herNeuName" maxlength="80" value="' + esc(h.name) + '">' +
      '<div class="hreihe">' + knopf('umbenennen-ok', h.id, 'Speichern', ' pri') + knopf('abbrechen', h.id, 'Abbrechen') + '</div></div>';
  return '<div class="hbox del"><b>«' + esc(h.name) + '» endgültig löschen?</b><p>' + anz(h.texturen, 'Textur', 'Texturen') +
    ' und ' + anz(h.farbtoene, 'Farbton', 'Farbtöne') + ' werden gelöscht' + (h.sichtbar ? ' – Kunden sehen ihn danach nicht mehr' : '') +
    '.</p><div class="hreihe">' + (A.busy ? '<span class="sub">Wird gelöscht …</span>'
      : knopf('loeschen-ok', h.id, 'Ja, endgültig löschen', ' hja') + knopf('abbrechen', h.id, 'Abbrechen')) + '</div></div>';
}

function zeile(h, A) {
  const zahlen = h.fest ? h.fest : anz(h.texturen, 'Textur', 'Texturen') + ' · ' + anz(h.farbtoene, 'Farbton', 'Farbtöne');
  const status = h.fest
    ? pill('hfest', 'In der App eingebaut')
    : h.sichtbar
      ? pill('hon', 'Für Kunden sichtbar')
      : pill('hoff', 'Entwurf – nur Admin');
  const knoepfe = h.fest
    ? '<button class="btn sm" data-her="abgleich">Katalog-Abgleich</button>'
    : '<div class="hknoepfe">' + knopf('oeffnen', h.id, 'Öffnen') + knopf('umbenennen', h.id, 'Umbenennen') +
      knopf('loeschen', h.id, 'Löschen', ' hrot') + '</div>';
  return (
    '<div class="hrow"><div class="hlogo">' + esc(h.name[0] || '?') + '</div><div class="grow"><b>' + esc(h.name) +
    '</b><div class="sub">' + esc(zahlen) + '</div></div>' + status + knoepfe + kasten(h, A) + '</div>'
  );
}

export function listeHtml(S) {
  const neu = S.neu || {};
  return (
    (S.fehler ? '<p class="note">' + esc(S.fehler) + '</p>' : '') +
    '<div class="card">' + (S.liste.length ? S.liste.map(h => zeile(h, S.aktion)).join('') : '<p class="sub">Noch keine Hersteller.</p>') + '</div>' +
    '<div class="card"><h2>+ Neuer Hersteller</h2><p class="sub">Name und eine Beispiel-Nummer aus dem Katalog genügen. ' +
    'Alles andere kommt danach.</p><div class="hf2"><label>Name<input id="herName" value="' + esc(neu.name) + '" ' +
    'placeholder="z. B. Lesando"></label><label>Beispiel-Nummer aus dem Katalog<input id="herBsp" value="' + esc(neu.beispiel) +
    '" placeholder="z. B. 101, L-101, BS 5684"></label></div><p class="sub" id="herMuster" style="margin-top:8px">' +
    (S.musterText || 'Die Nummer so eintippen, wie sie im Katalog steht.') + '</p>' +
    '<div class="quick" style="margin-top:8px"><button class="btn pri" data-her="anlegen">Hersteller anlegen</button></div></div>'
  );
}
