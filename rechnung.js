/* Bader Wallstudio · Rechnung mit Schweizer QR-Zahlteil (ab v257)
 *
 * Nur für den Admin (admin.html). Ohne fremde Bibliothek:
 *  - qrMatrix(text): QR-Code (Byte-Modus, UTF-8, Fehlerkorrektur M, Version 1–25) als Matrix aus 0/1
 *  - spcText(r): Inhalt des QR-Codes nach «Swiss Payment Standards» (QR-Rechnung 2.x, Referenz NON)
 *  - rechnungPdf(r): PDF (A4) mit Rechnung oben und Zahlteil unten (Empfangsschein + Zahlteil, 210 × 105 mm)
 *  - zipDateien(liste): einfaches ZIP (ohne Kompression) zum Herunterladen mehrerer PDF
 *  - ibanOk(iban): prüft Land CH/LI, Länge 21 und die Prüfziffer
 * Alles läuft im Browser; nichts wird hier verschickt.
 */
(function (root) {
  'use strict';

  /* ---------------- QR-Code ---------------- */
  // Fehlerkorrektur M: [EC-Bytes pro Block, Blöcke Gruppe 1, Datenbytes G1, Blöcke G2, Datenbytes G2]
  const M = [
    null,
    [10, 1, 16, 0, 0],
    [16, 1, 28, 0, 0],
    [26, 1, 44, 0, 0],
    [18, 2, 32, 0, 0],
    [24, 2, 43, 0, 0],
    [16, 4, 27, 0, 0],
    [18, 4, 31, 0, 0],
    [22, 2, 38, 2, 39],
    [22, 3, 36, 2, 37],
    [26, 4, 43, 1, 44],
    [30, 1, 50, 4, 51],
    [22, 6, 36, 2, 37],
    [22, 8, 37, 1, 38],
    [24, 4, 40, 5, 41],
    [24, 5, 41, 5, 42],
    [28, 7, 45, 3, 46],
    [28, 10, 46, 1, 47],
    [26, 9, 43, 4, 44],
    [26, 3, 44, 11, 45],
    [26, 3, 41, 13, 42],
    [26, 17, 42, 0, 0],
    [28, 17, 46, 0, 0],
    [28, 4, 47, 14, 48],
    [28, 6, 45, 14, 46],
    [28, 8, 47, 13, 48]
  ];
  const AUSR = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
    [6, 30, 54],
    [6, 32, 58],
    [6, 34, 62],
    [6, 26, 46, 66],
    [6, 26, 48, 70],
    [6, 26, 50, 74],
    [6, 30, 54, 78],
    [6, 30, 56, 82],
    [6, 30, 58, 86],
    [6, 34, 62, 90],
    [6, 28, 50, 72, 94],
    [6, 26, 50, 74, 98],
    [6, 30, 54, 78, 102],
    [6, 28, 54, 80, 106],
    [6, 32, 58, 84, 110]
  ];
  const EXP = new Uint8Array(512),
    LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  const gmul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  function rsGen(n) {
    let g = [1];
    for (let i = 0; i < n; i++) {
      const h = new Array(g.length + 1).fill(0);
      for (let j = 0; j < g.length; j++) {
        h[j] ^= g[j];
        h[j + 1] ^= gmul(g[j], EXP[i]);
      }
      g = h;
    }
    return g;
  }
  function rsRest(daten, n) {
    const g = rsGen(n),
      r = daten.concat(new Array(n).fill(0));
    for (let i = 0; i < daten.length; i++) {
      const f = r[i];
      if (f) for (let j = 0; j < g.length; j++) r[i + j] ^= gmul(g[j], f);
    }
    return r.slice(daten.length);
  }
  const utf8 = s => Array.from(new TextEncoder().encode(s));
  const kapazitaet = v => {
    const t = M[v];
    return t[1] * t[2] + t[3] * t[4];
  };

  function qrMatrix(text) {
    const bytes = utf8(text);
    let v = 1;
    for (; v <= 25; v++) {
      const bits = 4 + (v < 10 ? 8 : 16) + 8 * bytes.length;
      if (bits <= kapazitaet(v) * 8) break;
    }
    if (v > 25) throw new Error('QR: zu viel Text');
    const cap = kapazitaet(v);
    // Bitstrom
    const b = [];
    const put = (val, n) => {
      for (let i = n - 1; i >= 0; i--) b.push((val >>> i) & 1);
    };
    put(4, 4);
    put(bytes.length, v < 10 ? 8 : 16);
    bytes.forEach(x => put(x, 8));
    put(0, Math.min(4, cap * 8 - b.length));
    while (b.length % 8) b.push(0);
    const daten = [];
    for (let i = 0; i < b.length; i += 8) daten.push(parseInt(b.slice(i, i + 8).join(''), 2));
    for (let p = 0; daten.length < cap; p++) daten.push(p % 2 ? 0x11 : 0xec);
    // Blöcke, Fehlerkorrektur, verschränken
    const [ec, n1, d1, n2, d2] = M[v],
      bl = [],
      ecb = [];
    let k = 0;
    for (let i = 0; i < n1 + n2; i++) {
      const len = i < n1 ? d1 : d2,
        teil = daten.slice(k, k + len);
      k += len;
      bl.push(teil);
      ecb.push(rsRest(teil, ec));
    }
    const fin = [];
    for (let i = 0; i < Math.max(d1, d2); i++) bl.forEach(t => i < t.length && fin.push(t[i]));
    for (let i = 0; i < ec; i++) ecb.forEach(t => fin.push(t[i]));
    // Matrix
    const N = 17 + 4 * v,
      m = Array.from({ length: N }, () => new Array(N).fill(0)),
      fest = Array.from({ length: N }, () => new Array(N).fill(false));
    const set = (r, c, val) => {
      m[r][c] = val ? 1 : 0;
      fest[r][c] = true;
    };
    const finder = (r0, c0) => {
      for (let r = -1; r <= 7; r++)
        for (let c = -1; c <= 7; c++) {
          const rr = r0 + r,
            cc = c0 + c;
          if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue;
          const inn = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const dunkel = inn && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          set(rr, cc, dunkel);
        }
    };
    finder(0, 0);
    finder(0, N - 7);
    finder(N - 7, 0);
    for (let i = 8; i < N - 8; i++) {
      set(6, i, i % 2 === 0);
      set(i, 6, i % 2 === 0);
    }
    const a = AUSR[v];
    for (const r of a)
      for (const c of a) {
        const L = a[a.length - 1];
        if ((r === 6 && c === 6) || (r === 6 && c === L) || (r === L && c === 6)) continue; // dort liegen die Finder
        for (let y = -2; y <= 2; y++)
          for (let x = -2; x <= 2; x++) set(r + y, c + x, Math.max(Math.abs(x), Math.abs(y)) !== 1);
      }
    set(N - 8, 8, 1); // dunkles Modul
    // Platz für Format- und Versionsangaben reservieren
    for (let i = 0; i < 9; i++) {
      if (!fest[8][i]) set(8, i, 0);
      if (!fest[i][8]) set(i, 8, 0);
    }
    for (let i = 0; i < 8; i++) {
      if (!fest[8][N - 1 - i]) set(8, N - 1 - i, 0);
      if (!fest[N - 1 - i][8]) set(N - 1 - i, 8, 0);
    }
    if (v >= 7)
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 3; j++) {
          set(i, N - 11 + j, 0);
          set(N - 11 + j, i, 0);
        }
    // Daten setzen (Zickzack)
    const bits = [];
    fin.forEach(x => {
      for (let i = 7; i >= 0; i--) bits.push((x >> i) & 1);
    });
    let bi = 0;
    for (let c = N - 1; c > 0; c -= 2) {
      if (c === 6) c = 5;
      for (let i = 0; i < N; i++) {
        const hoch = ((N - 1 - c) >> 1) % 2 === 0;
        const r = hoch ? N - 1 - i : i;
        for (let d = 0; d < 2; d++) {
          const cc = c - d;
          if (fest[r][cc]) continue;
          m[r][cc] = bi < bits.length ? bits[bi] : 0;
          bi++;
        }
      }
    }
    // Maske wählen
    const MASKEN = [
      (r, c) => (r + c) % 2 === 0,
      r => r % 2 === 0,
      (r, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
    ];
    const bch = (val, poly, len) => {
      let x = val << (len - 1);
      const top = Math.floor(Math.log2(poly));
      for (let i = Math.floor(Math.log2(x)); i >= top; i--) if ((x >> i) & 1) x ^= poly << (i - top);
      return x;
    };
    function format(mm, mask) {
      const d = (0 << 3) | mask; // M = 00
      const f = ((d << 10) | bch(d, 0x537, 11)) ^ 0x5412;
      const bit = i => (f >> i) & 1;
      // erste Kopie um den Finder oben links (Spalte 8 / Zeile 8)
      for (let i = 0; i <= 5; i++) mm[i][8] = bit(i);
      mm[7][8] = bit(6);
      mm[8][8] = bit(7);
      mm[8][7] = bit(8);
      for (let i = 9; i < 15; i++) mm[8][14 - i] = bit(i);
      // zweite Kopie: Zeile 8 rechts, Spalte 8 unten
      for (let i = 0; i < 8; i++) mm[8][N - 1 - i] = bit(i);
      for (let i = 8; i < 15; i++) mm[N - 15 + i][8] = bit(i);
      mm[N - 8][8] = 1;
    }
    function version(mm) {
      if (v < 7) return;
      const f = (v << 12) | bch(v, 0x1f25, 13);
      for (let i = 0; i < 18; i++) {
        const bit = (f >> i) & 1,
          r = Math.floor(i / 3),
          c = (i % 3) + N - 11;
        mm[r][c] = bit;
        mm[c][r] = bit;
      }
    }
    function strafe(mm) {
      let s = 0;
      for (let r = 0; r < N; r++) {
        let lr = 1,
          lc = 1;
        for (let c = 1; c < N; c++) {
          if (mm[r][c] === mm[r][c - 1]) lr++;
          else {
            if (lr >= 5) s += lr - 2;
            lr = 1;
          }
          if (mm[c][r] === mm[c - 1][r]) lc++;
          else {
            if (lc >= 5) s += lc - 2;
            lc = 1;
          }
        }
        if (lr >= 5) s += lr - 2;
        if (lc >= 5) s += lc - 2;
      }
      for (let r = 0; r < N - 1; r++)
        for (let c = 0; c < N - 1; c++) {
          const x = mm[r][c];
          if (x === mm[r][c + 1] && x === mm[r + 1][c] && x === mm[r + 1][c + 1]) s += 3;
        }
      const p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0],
        p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
      for (let r = 0; r < N; r++)
        for (let c = 0; c <= N - 11; c++) {
          let a1 = true,
            a2 = true,
            b1 = true,
            b2 = true;
          for (let k2 = 0; k2 < 11; k2++) {
            if (mm[r][c + k2] !== p1[k2]) a1 = false;
            if (mm[r][c + k2] !== p2[k2]) a2 = false;
            if (mm[c + k2][r] !== p1[k2]) b1 = false;
            if (mm[c + k2][r] !== p2[k2]) b2 = false;
          }
          s += 40 * (a1 + a2 + b1 + b2);
        }
      let dunkel = 0;
      mm.forEach(z => z.forEach(x => (dunkel += x)));
      s += Math.floor(Math.abs((dunkel * 100) / (N * N) - 50) / 5) * 10;
      return s;
    }
    let beste = null,
      bs = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const mm = m.map(z => z.slice());
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!fest[r][c] && MASKEN[mask](r, c)) mm[r][c] ^= 1;
      format(mm, mask);
      version(mm);
      const s = strafe(mm);
      if (s < bs) {
        bs = s;
        beste = mm;
      }
    }
    return beste;
  }

  /* ---------------- QR-Rechnung (SPC) ---------------- */
  const ohneLeer = s => String(s || '').replace(/\s+/g, '');
  function ibanOk(iban) {
    const s = ohneLeer(iban).toUpperCase();
    if (!/^(CH|LI)\d{2}[0-9A-Z]{17}$/.test(s)) return false;
    const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, ch => String(ch.charCodeAt(0) - 55));
    let rest = 0;
    for (const z of r) rest = (rest * 10 + +z) % 97;
    return rest === 1;
  }
  // QR-IBAN (Institut 30000–31999) braucht eine QR-Referenz – hier nicht unterstützt
  const istQrIban = iban => {
    const iid = +ohneLeer(iban).slice(4, 9);
    return iid >= 30000 && iid <= 31999;
  };
  const sauber = (s, n) =>
    String(s || '')
      .replace(/[\r\n\t]+/g, ' ')
      .trim()
      .slice(0, n);
  // Adresse: {name, strasse, nr, plz, ort, land}
  const adr = a => [
    'S',
    sauber(a.name, 70),
    sauber(a.strasse, 70),
    sauber(a.nr, 16),
    sauber(a.plz, 16),
    sauber(a.ort, 35),
    sauber(a.land || 'CH', 2).toUpperCase()
  ];
  function spcText(r) {
    return [
      'SPC',
      '0200',
      '1',
      ohneLeer(r.iban).toUpperCase(),
      ...adr(r.von),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      Number(r.betrag).toFixed(2),
      'CHF',
      ...(r.an && r.an.name ? adr(r.an) : ['', '', '', '', '', '', '']),
      'NON',
      '',
      sauber(r.mitteilung, 140),
      'EPD'
    ].join('\n');
  }

  /* ---------------- PDF ---------------- */
  // Text in WinAnsi (Helvetica kennt ä, ö, ü, é …); unbekannte Zeichen werden zu «?»
  const WIN = { '€': 128, '‚': 130, '„': 132, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '–': 150, '—': 151 };
  function pdfStr(s) {
    let o = '';
    for (const ch of String(s)) {
      let c = ch.codePointAt(0);
      if (WIN[ch]) c = WIN[ch];
      else if (c > 255) c = 63;
      if (c === 40 || c === 41 || c === 92) o += '\\' + ch;
      else if (c < 32 || c > 126) o += '\\' + c.toString(8).padStart(3, '0');
      else o += ch;
    }
    return '(' + o + ')';
  }
  // Breiten von Helvetica und Helvetica-Bold (1/1000 em, Zeichen 32–126), für Rechtsbündiges
  const ZEI = " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~",
    BN = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
    BF = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
  const UML = { ä: 'a', ö: 'o', ü: 'u', Ä: 'A', Ö: 'O', Ü: 'U', é: 'e', è: 'e', à: 'a', '–': '-', '·': '.' };
  const breite = (s, gr, fett) => {
    let w = 0;
    for (const ch0 of String(s)) {
      const ch = UML[ch0] || ch0,
        k = ZEI.indexOf(ch);
      w += k < 0 ? 556 : (fett ? BF : BN)[k] + (ch0 === '–' ? 223 : 0);
    }
    return (w * gr) / 1000;
  };
  const MM = 72 / 25.4;
  function chf(n) {
    const [g, d] = Number(n).toFixed(2).split('.');
    return g.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + '.' + d;
  }
  const datumCH = iso => {
    const [y, m, d] = String(iso).slice(0, 10).split('-');
    return d + '.' + m + '.' + y;
  };
  const ibanSchoen = i =>
    ohneLeer(i)
      .toUpperCase()
      .replace(/(.{4})/g, '$1 ')
      .trim();
  const adrZeilen = a =>
    [a.name, a.zusatz, [a.strasse, a.nr].filter(Boolean).join(' '), [a.plz, a.ort].filter(Boolean).join(' ')].filter(
      x => x && String(x).trim()
    );

  /* r = {nummer, datum (ISO), iban, von:{name,strasse,nr,plz,ort,land, email}, an:{name,zusatz,strasse,nr,plz,ort,land},
         posten:[{text, zeitraum, betrag}], betrag, mitteilung, zahlbarTage} → Uint8Array (PDF) */
  function rechnungPdf(r) {
    const H = 297 * MM;
    const ops = [];
    const y = mm => H - mm * MM; // von oben gemessen
    const txt = (x, yy, s, gr, fett) => ops.push(`0 g BT /${fett ? 'F2' : 'F1'} ${gr} Tf ${(x * MM).toFixed(2)} ${y(yy).toFixed(2)} Td ${pdfStr(s)} Tj ET`);
    const txtR = (xr, yy, s, gr, fett) => txt(xr - breite(s, gr, fett) / MM, yy, s, gr, fett);
    const linie = (x1, y1, x2, y2, w, strich) =>
      ops.push(`${w || 0.5} w ${strich ? '[2 2] 0 d' : '[] 0 d'} ${(x1 * MM).toFixed(2)} ${y(y1).toFixed(2)} m ${(x2 * MM).toFixed(2)} ${y(y2).toFixed(2)} l S`);
    const rechteck = (x, yy, w, h, grau) =>
      ops.push(`${grau == null ? 0 : grau} g ${(x * MM).toFixed(3)} ${(y(yy) - h * MM).toFixed(3)} ${(w * MM).toFixed(3)} ${(h * MM).toFixed(3)} re f`);
    const v = r.von,
      a = r.an || {};
    // ---- Kopf ----
    txt(20, 25, v.name, 15, true);
    const kopf = [v.inhaber ? v.name + ' · ' + v.inhaber : v.name, [v.strasse, v.nr].join(' ') + ', ' + v.plz + ' ' + v.ort, v.email].filter(Boolean);
    kopf.forEach((z, i) => txtR(190, 20 + i * 4.2, z, 8.5));
    adrZeilen(a).forEach((z, i) => txt(118, 52 + i * 5, z, 10.5));
    txt(20, 92, 'Rechnung ' + r.nummer, 17, true);
    txt(20, 99, 'Datum: ' + datumCH(r.datum) + ' · Zahlbar innert ' + (r.zahlbarTage || 30) + ' Tagen', 9.5);
    // ---- Posten ----
    let yy = 113;
    txt(20, yy, 'Beschreibung', 9, true);
    txt(120, yy, 'Zeitraum', 9, true);
    txtR(190, yy, 'Betrag', 9, true);
    linie(20, yy + 2.5, 190, yy + 2.5, 0.5);
    yy += 8;
    (r.posten || []).forEach(p => {
      txt(20, yy, String(p.text).slice(0, 62), 9.5);
      txt(120, yy, p.zeitraum || '', 9.5);
      txtR(190, yy, 'CHF ' + chf(p.betrag), 9.5);
      linie(20, yy + 2.5, 190, yy + 2.5, 0.3);
      yy += 7.5;
    });
    txt(20, yy + 1, 'Total', 10.5, true);
    txtR(190, yy + 1, 'CHF ' + chf(r.betrag), 10.5, true);
    linie(20, yy + 3.5, 190, yy + 3.5, 1.2);
    txt(20, yy + 16, 'Vielen Dank für Ihr Vertrauen.', 9.5);
    txt(20, yy + 21, 'Bitte mit dem QR-Zahlteil unten bezahlen.', 9.5);
    // ---- Zahlteil (unten, 105 mm hoch) ----
    const Z = 192; // Oberkante des Zahlteils
    linie(0, Z, 210, Z, 0.5, true);
    linie(62, Z, 62, 297, 0.5, true);
    txt(3, Z - 1, 'Vor der Einzahlung abzutrennen', 6);
    // Empfangsschein
    const ES = (yy2, titel, zeilen) => {
      txt(5, yy2, titel, 6, true);
      zeilen.forEach((z, i) => txt(5, yy2 + 3.5 + i * 3.5, z, 8));
      return yy2 + 3.5 + zeilen.length * 3.5 + 2;
    };
    txt(5, Z + 9, 'Empfangsschein', 11, true);
    let e = ES(Z + 16, 'Konto / Zahlbar an', [ibanSchoen(r.iban), ...adrZeilen(v)]);
    if (a.name) ES(e + 2, 'Zahlbar durch', adrZeilen(a));
    txt(5, Z + 70, 'Währung', 6, true);
    txt(20, Z + 70, 'Betrag', 6, true);
    txt(5, Z + 74, 'CHF', 8);
    txt(20, Z + 74, chf(r.betrag), 8);
    txtR(57, Z + 85, 'Annahmestelle', 6, true);
    // Zahlteil
    txt(67, Z + 9, 'Zahlteil', 11, true);
    const q = qrMatrix(spcText(r)),
      n = q.length,
      qx = 67,
      qy = Z + 17,
      qs = 46,
      m1 = qs / n;
    for (let rr = 0; rr < n; rr++)
      for (let c = 0; c < n; c++) if (q[rr][c]) rechteck(qx + c * m1, qy + rr * m1, m1 + 0.02, m1 + 0.02, 0);
    // Schweizer Kreuz 7 mm (weisser Rand, schwarzes Quadrat, weisses Kreuz)
    const kx = qx + qs / 2 - 3.5,
      ky = qy + qs / 2 - 3.5;
    rechteck(kx - 0.5, ky - 0.5, 8, 8, 1);
    rechteck(kx, ky, 7, 7, 0);
    rechteck(kx + 2.9, ky + 1.4, 1.2, 4.2, 1);
    rechteck(kx + 1.4, ky + 2.9, 4.2, 1.2, 1);
    txt(67, Z + 70, 'Währung', 8, true);
    txt(85, Z + 70, 'Betrag', 8, true);
    txt(67, Z + 75, 'CHF', 10);
    txt(85, Z + 75, chf(r.betrag), 10);
    const ZT = (yy2, titel, zeilen) => {
      txt(118, yy2, titel, 8, true);
      zeilen.forEach((z, i) => txt(118, yy2 + 4.2 + i * 4.2, z, 10));
      return yy2 + 4.2 + zeilen.length * 4.2 + 2.5;
    };
    let z = ZT(Z + 10, 'Konto / Zahlbar an', [ibanSchoen(r.iban), ...adrZeilen(v)]);
    const umbruch = (t, gr, maxMm, maxZ) => {
      const zeilen = [];
      let z0 = '';
      String(t)
        .split(/\s+/)
        .forEach(w => {
          const neu = z0 ? z0 + ' ' + w : w;
          if (breite(neu, gr) / MM > maxMm && z0) {
            zeilen.push(z0);
            z0 = w;
          } else z0 = neu;
        });
      if (z0) zeilen.push(z0);
      return zeilen.slice(0, maxZ);
    };
    if (r.mitteilung) z = ZT(z, 'Zusätzliche Informationen', umbruch(r.mitteilung, 10, 87, 3));
    if (a.name) ZT(z, 'Zahlbar durch', adrZeilen(a));
    // ---- PDF zusammensetzen ----
    const inhalt = ops.join('\n');
    const obj = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${(210 * MM).toFixed(2)} ${H.toFixed(2)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      null,
      `<< /Title ${pdfStr('Rechnung ' + r.nummer)} /Producer (Bader Wallstudio) >>`
    ];
    // Inhalt als Latin-1-Bytes
    const enc = s => Uint8Array.from(Array.from(s, ch => ch.charCodeAt(0) & 255));
    const teile = [];
    let pos = 0;
    const off = [];
    const add = s => {
      const b = typeof s === 'string' ? enc(s) : s;
      teile.push(b);
      pos += b.length;
    };
    add('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
    const strom = enc(inhalt);
    obj.forEach((o, i) => {
      off.push(pos);
      if (o === null) {
        add(`${i + 1} 0 obj\n<< /Length ${strom.length} >>\nstream\n`);
        add(strom);
        add('\nendstream\nendobj\n');
      } else add(`${i + 1} 0 obj\n${o}\nendobj\n`);
    });
    const xref = pos;
    add(`xref\n0 ${obj.length + 1}\n0000000000 65535 f \n` + off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
    add(`trailer\n<< /Size ${obj.length + 1} /Root 1 0 R /Info ${obj.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(pos);
    let k = 0;
    teile.forEach(t => {
      out.set(t, k);
      k += t.length;
    });
    return out;
  }

  /* ---------------- ZIP (ohne Kompression) ---------------- */
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  const crc32 = b => {
    let c = 0xffffffff;
    for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  function zipDateien(liste) {
    const teile = [],
      zentral = [];
    let pos = 0;
    const le = (n, l) => {
      const b = new Uint8Array(l);
      for (let i = 0; i < l; i++) b[i] = (n >>> (8 * i)) & 255;
      return b;
    };
    const cat = arr => {
      const n = arr.reduce((s, x) => s + x.length, 0),
        o = new Uint8Array(n);
      let k = 0;
      arr.forEach(x => {
        o.set(x, k);
        k += x.length;
      });
      return o;
    };
    liste.forEach(({ name, daten }) => {
      const nb = new TextEncoder().encode(name),
        crc = crc32(daten);
      const kopf = cat([le(0x04034b50, 4), le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x21, 2), le(crc, 4), le(daten.length, 4), le(daten.length, 4), le(nb.length, 2), le(0, 2), nb]);
      zentral.push(
        cat([le(0x02014b50, 4), le(20, 2), le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x21, 2), le(crc, 4), le(daten.length, 4), le(daten.length, 4), le(nb.length, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(pos, 4), nb])
      );
      teile.push(kopf, daten);
      pos += kopf.length + daten.length;
    });
    const z = cat(zentral);
    return cat([...teile, z, le(0x06054b50, 4), le(0, 2), le(0, 2), le(liste.length, 2), le(liste.length, 2), le(z.length, 4), le(pos, 4), le(0, 2)]);
  }

  root.WSRechnung = { qrMatrix, spcText, rechnungPdf, zipDateien, ibanOk, istQrIban, chf };
})(typeof window !== 'undefined' ? window : globalThis);
