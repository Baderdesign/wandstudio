/* E-Mail an den Hersteller (immer Sie-Form). Bilder kann ein Mail-Link nicht mitschicken: dafür das Blatt. */
export function mailText(h, codes) {
  return (
    'Betreff: Anfrage Lieferbarkeit Schablonen\n\n' +
    'Sehr geehrte Damen und Herren\n\n' +
    'In Ihrem neuen Katalog finden wir folgende Schablonen nicht mehr:\n' +
    codes.map(h.anzeige).join(', ') +
    '\n\nSind diese weiterhin lieferbar? Eine Übersicht mit Bildern finden Sie im Anhang.\n\n' +
    'Freundliche Grüsse\nBader Wallstudio'
  );
}

export function mailLink(text) {
  const [kopf, ...rest] = text.split('\n\n');
  return (
    'mailto:?subject=' +
    encodeURIComponent(kopf.replace(/^Betreff:\s*/, '')) +
    '&body=' +
    encodeURIComponent(rest.join('\n\n'))
  );
}
