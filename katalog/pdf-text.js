/* PDF → Text mit einer Zeile pro Textzeile im PDF (gleiche Höhe = gleiche Zeile).
   Nutzt pdf.js, das neben der Seite liegt (pdf.min.mjs, auch für den Grundriss-Import). */
let lib = null;

async function laden() {
  if (lib) return lib;
  lib = await import(new URL('pdf.min.mjs', location.href).href);
  lib.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', location.href).href;
  return lib;
}

export async function pdfText(datei) {
  const pdf = await (await laden()).getDocument({ data: new Uint8Array(await datei.arrayBuffer()) }).promise;
  const zeilen = [];
  for (let s = 1; s <= pdf.numPages; s++) {
    const inhalt = await (await pdf.getPage(s)).getTextContent();
    const nachHoehe = new Map();
    for (const t of inhalt.items) {
      if (!t.str || !t.transform) continue;
      const y = Math.round(t.transform[5] / 3);
      if (!nachHoehe.has(y)) nachHoehe.set(y, []);
      nachHoehe.get(y).push([t.transform[4], t.str]);
    }
    for (const y of [...nachHoehe.keys()].sort((a, b) => b - a))
      zeilen.push(
        nachHoehe
          .get(y)
          .sort((a, b) => a[0] - b[0])
          .map(t => t[1])
          .join(' ')
      );
  }
  return zeilen.join('\n');
}
