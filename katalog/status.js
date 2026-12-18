/* Katalog-Status auf dem Server (ws_content, id 'katalog-status', kind 'katalog'). Die App liest ihn mit
   ws_content_list (src/js/katalog/katalog-status.js). Pro Hersteller:
   { stand, weg: [Nummern nicht mehr im Katalog], raus: [vom Admin entfernt], ok: [vom Hersteller bestätigt] }
   ok-Nummern werden bei späteren Abgleichen nicht wieder als «weg» markiert. */
const rpc = (...a) => window.WSADMIN.rpc(...a);
const token = () => window.WSADMIN.ses().token;
const ID = 'katalog-status';

export async function laden() {
  const r = await rpc('ws_content_get', { p_token: token(), p_id: ID });
  if (r && r.ok) return r.data && typeof r.data === 'object' ? r.data : {};
  if (r && r.error === 'nicht gefunden') return {};
  throw new Error((r && r.error) || 'Server nicht erreichbar');
}

export async function speichern(daten) {
  const r = await rpc('ws_content_save', {
    p_token: token(),
    p_id: ID,
    p_kind: 'katalog',
    p_data: daten,
    p_img: null,
    p_active: true,
    p_ord: 0
  });
  if (!r || !r.ok) throw new Error((r && r.error) || 'Server nicht erreichbar');
}

const ohne = (liste, codes) => (liste || []).filter(c => !codes.includes(c));
const mit = (liste, codes) => [...new Set([...(liste || []), ...codes])];

/* Neue «weg»-Liste nach einem Abgleich: bestätigte (ok) und entfernte (raus) bleiben, wie sie sind. */
export function nachAbgleich(h, wegCodes, datum) {
  h = h || {};
  return { ...h, stand: datum, weg: wegCodes.filter(c => !(h.ok || []).includes(c) && !(h.raus || []).includes(c)) };
}
export const wiederNormal = (h, codes) => ({ ...h, weg: ohne(h.weg, codes), ok: mit(h.ok, codes) });
export const entfernen = (h, codes) => ({ ...h, weg: ohne(h.weg, codes), raus: mit(h.raus, codes) });
export const zurueckholen = (h, codes) => ({ ...h, raus: ohne(h.raus, codes) });
