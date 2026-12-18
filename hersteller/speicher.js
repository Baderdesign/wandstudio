/* Server: Tabelle ws_hersteller (SQL 06_hersteller.sql) und Bucket «inhalte» über die Edge Function «inhalte».
   admin.html stellt window.WSADMIN bereit (rpc, sb, ses). */
const A = () => window.WSADMIN;
const token = () => A().ses().token;

async function pruefe(r) {
  if (r && r.ok) return r;
  throw new Error((r && (r.error || r.fehler)) || 'Server nicht erreichbar');
}

export const liste = async () => (await pruefe(await A().rpc('ws_hersteller_liste', { p_token: token() }))).items;

const anzahl = x => (Array.isArray(x) ? x.length : +x || 0); // Liste (Detail) oder Zahl (Übersicht)

export const speichern = async h =>
  pruefe(
    await A().rpc('ws_hersteller_speichern', {
      p_token: token(),
      p_id: h.id,
      p_name: h.name,
      p_beispiel: h.beispiel,
      p_sichtbar: !!h.sichtbar,
      p_texturen: anzahl(h.texturen),
      p_farbtoene: anzahl(h.farbtoene)
    })
  );

async function inhalte(daten) {
  const { url, key } = A().sb;
  const r = await fetch(url.replace(/\/$/, '') + '/functions/v1/inhalte', {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: token(), ...daten })
  });
  if (r.status === 404 && !r.headers.get('content-type')?.includes('json'))
    throw new Error('Edge Function «inhalte» ist auf dem Server noch nicht eingerichtet.');
  return pruefe(await r.json().catch(() => null));
}

export const ablegen = (pfad, inhalt) => inhalte({ aktion: 'speichern', pfad, inhalt });
export const links = async pfade => (await inhalte({ aktion: 'links', pfade })).links;
export const loeschen = pfade => inhalte({ aktion: 'loeschen', pfade });
export const allesLoeschen = id => inhalte({ aktion: 'alles_loeschen', id });
export const herLoeschen = async id => pruefe(await A().rpc('ws_hersteller_loeschen', { p_token: token(), p_id: id }));

/* katalog.json eines Herstellers (fehlt er noch: leer) */
export async function katalogLaden(id) {
  const [l] = await links(['hersteller/' + id + '/katalog.json']);
  if (!l || !l.url) return { texturen: [], farbtoene: [] };
  const r = await fetch(l.url, { cache: 'no-store' });
  return r.ok ? r.json() : { texturen: [], farbtoene: [] };
}

export const katalogAblegen = k => ablegen('hersteller/' + k.id + '/katalog.json', JSON.stringify(k));
