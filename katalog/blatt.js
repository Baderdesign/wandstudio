/* Blatt mit Nummern und Bildern für den Hersteller. Öffnet eine Druckansicht; dort «Als PDF sichern». */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function blattOeffnen(h, eintraege) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('Fenster wurde blockiert. Bitte Pop-ups für diese Seite erlauben.');
  const basis = new URL('./', location.href).href;
  w.document.write(
    '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Anfrage ' +
      esc(h.name) +
      '</title><base href="' +
      esc(basis) +
      '"><style>body{font:13px system-ui;margin:24px}h1{font-size:18px}' +
      '.g{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}.k{border:1px solid #ccc;border-radius:6px;' +
      'padding:8px;text-align:center;break-inside:avoid}.k img{width:100%;height:150px;object-fit:contain}' +
      '</style></head><body><h1>Bader Wallstudio – Anfrage Lieferbarkeit (' +
      esc(h.name) +
      ')</h1><p>Nicht mehr im neuen Katalog gefunden:</p><div class="g">' +
      eintraege
        .map(e => '<div class="k"><img src="' + esc(e.bild) + '"><b>' + esc(h.anzeige(e.code)) + (e.name ? ' ' + esc(e.name) : '') + '</b><br>' + esc(e.mass || '') + '</div>')
        .join('') +
      '</div><script>addEventListener("load",()=>setTimeout(()=>print(),300))</' +
      'script></body></html>'
  );
  w.document.close();
}
