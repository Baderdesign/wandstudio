/* Hersteller im Katalog-Abgleich. Neuer Hersteller = ein Eintrag hier + Bestand katalog/<id>.json (tools/bauen.mjs).
   muster: findet Nummern im Katalogtext; nummer(): Treffer → Code wie im Bestand; anzeige(): Code → lesbar. */
export const HERSTELLER = {
  decorama: {
    name: 'Decorama',
    muster: /\bBS[\s-]?(\d{4})(\s?N)?\b/gi,
    nummer: m => 'BS' + m[1] + (m[2] ? 'N' : ''),
    anzeige: c => c.replace(/^BS(\d{4})(N?)$/, (x, z, n) => 'BS ' + z + (n ? ' N' : ''))
  },
  novacolor: {
    name: 'Novacolor',
    muster: /\bNC[\s-]?(\d{4})([A-Z])?\b/gi,
    nummer: m => 'NC' + m[1] + (m[2] || '').toUpperCase(),
    anzeige: c => c
  }
};
