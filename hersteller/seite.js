/* Adminbereich «Hersteller»: beliebig viele Hersteller anlegen, Texturen und Farbtöne hinterlegen, sichtbar schalten.
   Übersicht hier, ein Hersteller in detail.js. Darstellung: liste-ansicht.js, detail-ansicht.js.
   admin.html stellt window.WSADMIN bereit. Plan und Protokoll: public/hersteller/LIESMICH.md */
import { musterAus } from './muster.js';
import { listeHtml } from './liste-ansicht.js';
import { detailHtml } from './detail-ansicht.js';
import * as SP from './speicher.js';
import * as DT from './detail.js';
import * as VW from './verwalten.js';

const A = window.WSADMIN;
const S = { liste: [], neu: {}, musterText: '', fehler: '', offen: null, aktion: null };
const $h = s => document.querySelector(s);

/* Name → Kennung für Pfade: «Müller & Co» → mueller-co */
export const kennung = n =>
  n.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

function zeichnen() {
  const v = $h('#herView');
  if (v) v.innerHTML = S.offen ? detailHtml(DT.D) : listeHtml(S);
}

async function eingebaut() {
  const f = async (id, name, art) => {
    try {
      const l = await (await fetch('katalog/' + id + '.json', { cache: 'no-cache' })).json();
      return { id, name, fest: l.length + ' ' + art };
    } catch (e) {
      return null;
    }
  };
  return (await Promise.all([f('decorama', 'Decorama', 'Schablonen'), f('novacolor', 'Novacolor', 'Schablonen')])).filter(Boolean);
}

async function start() {
  S.offen = null;
  S.aktion = null;
  try {
    S.liste = [...(await eingebaut()), ...(await SP.liste())];
    S.fehler = '';
  } catch (e) {
    S.fehler = 'Hersteller nicht geladen: ' + (e.message || e) + ' (SQL 06_hersteller.sql ausgeführt?)';
  }
  zeichnen();
}

async function tun(f, meldung) {
  try {
    await f();
    if (meldung) A.toast(meldung);
  } catch (e) {
    A.toast(String(e.message || e));
  }
  DT.D.busy = '';
  zeichnen();
}

async function anlegen() {
  const name = $h('#herName').value.trim(), beispiel = $h('#herBsp').value.trim(), id = kennung(name);
  S.neu = { name, beispiel };
  if (id.length < 2) throw new Error('Bitte einen Namen eingeben.');
  if (!musterAus(beispiel)) throw new Error('Beispiel-Nummer bitte so, wie sie im Katalog steht, z. B. 101, L-101, BS 5684.');
  if (S.liste.some(h => h.id === id)) throw new Error('Diesen Hersteller gibt es schon.');
  const h = { id, name, beispiel: musterAus(beispiel).beispiel, sichtbar: false };
  await SP.speichern(h);
  S.neu = {};
  await oeffnen(h);
}

async function oeffnen(h) {
  await DT.oeffnen({ ...h });
  S.offen = h.id;
}

document.addEventListener('input', e => {
  if (e.target.id !== 'herBsp') return;
  const m = musterAus(e.target.value);
  $h('#herMuster').textContent = m ? 'Erkannt: ' + m.text + (m.nurZiffern ? ' – im PDF unsicher, CSV ist besser.' : '.') : 'Noch nicht erkannt.';
});

document.addEventListener('change', e => {
  if (e.target.id === 'herBilder' && e.target.files.length) tun(() => DT.bilder([...e.target.files], zeichnen), 'Gespeichert');
  if (e.target.id === 'herFarben' && e.target.files[0]) tun(() => DT.farben(e.target.files[0]), 'Farbtöne gespeichert');
});

/* Umbenennen und Löschen in der Liste (verwalten.js) */
function verwalten(a, id) {
  const h = S.liste.find(x => x.id === id);
  if (!h) return;
  if (a === 'umbenennen' || a === 'loeschen') S.aktion = { id, art: a };
  else if (a === 'abbrechen') S.aktion = null;
  else if (a === 'umbenennen-ok') tun(async () => (await VW.umbenennen(h, $h('#herNeuName').value), await start()), 'Umbenannt');
  else if (a === 'loeschen-ok') {
    S.aktion.busy = true;
    tun(async () => (await VW.loeschen(h).finally(() => (S.aktion.busy = false)), await start()), 'Gelöscht');
  }
  zeichnen();
}

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'herNeuName') verwalten('umbenennen-ok', S.aktion && S.aktion.id);
  if (e.key === 'Enter' && e.target.dataset.hernr) tun(() => DT.nummerSetzen(+e.target.dataset.hernr, e.target.value), 'Gespeichert');
});

for (const ev of ['dragover', 'dragleave', 'drop'])
  document.addEventListener(ev, e => {
    const z = e.target.closest && e.target.closest('[data-herdrop]');
    if (!z) return;
    e.preventDefault();
    z.classList.toggle('ueber', ev === 'dragover');
    if (ev !== 'drop') return;
    const f = [...e.dataTransfer.files];
    if (z.dataset.herdrop === 'bilder') tun(() => DT.bilder(f, zeichnen), 'Gespeichert');
    else if (f[0]) tun(() => DT.farben(f[0]), 'Farbtöne gespeichert');
  });

document.addEventListener('click', e => {
  const t = e.target.closest('[data-her]');
  if (!t || A.cur() !== 'hersteller') return;
  const a = t.dataset.her, i = +t.dataset.i;
  if (a === 'anlegen') tun(anlegen, 'Hersteller angelegt');
  else if (a === 'oeffnen') tun(() => oeffnen(S.liste.find(h => h.id === t.dataset.id)));
  else if (a === 'zurueck') start();
  else if (a === 'abgleich') A.go('katalog');
  else if (/^(umbenennen|loeschen|abbrechen)/.test(a)) verwalten(a, t.dataset.id);
  else if (a === 'weg' && window.confirm('Textur aus der Liste entfernen? Kunden sehen sie danach nicht mehr.'))
    tun(() => DT.entfernen(i), 'Entfernt');
  else if (a === 'offenweg') (DT.D.offen.splice(i, 1), zeichnen());
  else if (a === 'sichtbar') tun(() => DT.sichtbar(t.dataset.an === '1'), t.dataset.an === '1' ? 'Für Kunden sichtbar' : 'Wieder Entwurf');
});

A.V.hersteller = () => {
  setTimeout(start, 0);
  return A.head('Hersteller', 'Texturen und Farbtöne der Hersteller – Kunden laden nur, was sie brauchen') + '<div id="herView"><p class="sub">Lädt …</p></div>';
};
if (window.WS_START_HASH === '#hersteller' && A.ses() && A.ses().token) A.go('hersteller');
