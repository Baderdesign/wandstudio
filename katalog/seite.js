/* Adminbereich «Katalog-Abgleich» (Decorama, Novacolor – hersteller.js): Zustand und Aktionen. Darstellung: ansicht.js.
   Ablauf: Katalog (PDF/CSV) wählen → Bericht → «Status speichern» → Kunden sehen den Punkt
   «evtl. nicht lieferbar». Neue Schablonen übernehmen: erst mit dem Bucket (Schritt 2).
   admin.html stellt window.WSADMIN bereit (V, go, head, toast, rpc, ses, cur).
   Plan und Protokoll: src/js/katalog/LIESMICH.md */
import { lesen, dateiText } from './lesen.js';
import { abgleichen } from './abgleich.js';
import * as ST from './status.js';
import { HERSTELLER } from './hersteller.js';
import { blattOeffnen } from './blatt.js';
import { seiteHtml } from './ansicht.js';

const A = window.WSADMIN;
const S = { h: 'decorama', hd: HERSTELLER.decorama, bestand: [], status: {}, r: null, wahl: new Set(), fehler: '' };
S.eintrag = c => S.bestand.find(b => b.code === c) || { code: c, bild: '', mass: '' };
const hs = () => S.status[S.h] || {};
const $k = s => document.querySelector(s);
const heute = () => new Date().toISOString().slice(0, 10);

function zeichnen() {
  const v = $k('#katView');
  if (v) v.innerHTML = seiteHtml(S, hs());
}

async function start() {
  try {
    S.bestand = await (await fetch('katalog/' + S.h + '.json', { cache: 'no-cache' })).json();
    S.status = await ST.laden();
    S.fehler = '';
  } catch (e) {
    S.fehler = String(e.message || e);
  }
  zeichnen();
}

async function sichern(neu, meldung) {
  try {
    const status = { ...S.status, [S.h]: neu };
    await ST.speichern(status);
    S.status = status;
    S.wahl.clear();
    A.toast(meldung);
    return true;
  } catch (e) {
    A.toast('Nicht gespeichert: ' + (e.message || e));
    return false;
  } finally {
    zeichnen();
  }
}

const gewaehlt = t => (t.dataset.code ? [t.dataset.code] : [...S.wahl].filter(c => (hs().weg || []).includes(c)));

async function datei(f) {
  try {
    S.r = abgleichen(S.bestand, lesen(await dateiText(f), S.hd));
  } catch (x) {
    S.r = null;
    A.toast(String(x.message || x));
  }
  zeichnen();
}

async function kopieren() {
  try {
    await navigator.clipboard.writeText($k('#katMail').textContent);
    A.toast('Text kopiert');
  } catch (x) {
    getSelection().selectAllChildren($k('#katMail'));
  }
}

function blatt() {
  const w = hs().weg || [];
  try {
    blattOeffnen(S.hd, (S.wahl.size ? w.filter(c => S.wahl.has(c)) : w).map(S.eintrag));
  } catch (x) {
    A.toast(x.message);
  }
}

document.addEventListener('change', e => {
  if (e.target.id === 'katDatei' && e.target.files[0]) datei(e.target.files[0]);
  else if (e.target.dataset.katwahl) {
    const c = e.target.dataset.katwahl;
    e.target.checked ? S.wahl.add(c) : S.wahl.delete(c);
    zeichnen();
  }
});

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-kat]');
  if (!t || A.cur() !== 'katalog') return;
  const a = t.dataset.kat, c = t.dataset.code;
  if (a === 'speichern') {
    const ok = await sichern(ST.nachAbgleich(hs(), S.r.weg.map(w => w.code), heute()), 'Gespeichert. Kunden sehen den Punkt beim nächsten Start.');
    if (ok) {
      S.r = null;
      zeichnen();
    }
  } else if (a === 'normal' && gewaehlt(t).length) await sichern(ST.wiederNormal(hs(), gewaehlt(t)), 'Wieder normal');
  else if (a === 'raus' && window.confirm(S.hd.anzeige(c) + ' aus dem Katalog entfernen? Alte Projekte zeigen sie weiter.'))
    await sichern(ST.entfernen(hs(), [c]), 'Aus Katalog entfernt');
  else if (a === 'zurueck') await sichern(ST.zurueckholen(hs(), [c]), 'Zurückgeholt');
  else if (a === 'kopieren') await kopieren();
  else if (a === 'blatt') blatt();
  else if (a === 'hersteller' && HERSTELLER[t.dataset.id]) {
    Object.assign(S, { h: t.dataset.id, hd: HERSTELLER[t.dataset.id], r: null, bestand: [] });
    S.wahl.clear();
    start();
  }
});

A.V.katalog = () => {
  setTimeout(start, 0);
  return (
    A.head('Katalog-Abgleich', 'Neuen Katalog eines Herstellers mit den Schablonen der App vergleichen') +
    '<div id="katView"><p class="sub">Lädt …</p></div>'
  );
};
// admin.html hat beim Start schon «Dashboard» gezeigt, falls die Adresse auf #katalog zeigte (Modul lädt später)
if (window.WS_START_HASH === '#katalog' && A.ses() && A.ses().token) A.go('katalog');
