/*
 * tabellen.js - Tabellen der Strick-App mit ihren Nachschlagefunktionen:
 * Nadelstaerken (F9), Laengen von Rundnadeln (F10), Garnstaerken (F12) und
 * englische Strickbegriffe (F19).
 *
 * Kein Wert ist erfunden. Die Quellen stehen bei jeder Tabelle und im
 * Claude-Projekt in claude/01_Funktionsumfang.md. Wird im Browser als
 * <script> geladen (window.Tabellen) und im Testskript mit require().
 */
(function (root) {
  'use strict';

  function glaetten(x) {
    return Number(x.toFixed(9));
  }

  // ------------------------------------------------- F9 Nadelstaerken
  // Fuehrende Quelle fuer Millimeter und US-Groesse: Craft Yarn Council,
  // "Hooks & Needles" (www.YarnStandards.com). Dort haben US 3, 6, 9, 10
  // und 17 je zwei Millimeterangaben, und 3 mm und 7 mm stehen ohne
  // US-Groesse.
  // Fuehrende Quelle fuer die alten britischen Groessen: A Yarn Story
  // (Bath), "Knitting Needle Conversion Chart"; gleich bei Black Sheep
  // Wools und LoveCrafts
  // (2 bis 10 mm) und The Needle Store (wie A Yarn Story auch 1,5 und
  // 1,75 mm).
  // Zeilen 2,5 mm, 7,5 mm, 12 mm und 20 mm: aus den britischen Tabellen; sie
  // stehen nicht in der Tabelle des Craft Yarn Council.
  // "US auch": Groesse, unter der einzelne Hersteller oder Haendler die
  // Staerke fuehren; die Suche findet die Zeile auch darunter.
  // [mm, US, UK alt, Hinweis, US auch]
  var NADEL_ZEILEN = [
    [1.5, '000', '17'],
    [1.75, '00', '15'],
    [2, '0', '14'],
    [2.25, '1', '13'],
    [2.5, null, null, 'Keine feste US-Größe. Manche Hersteller schreiben US 1½.', '1½'],
    [2.75, '2', '12'],
    [3, null, '11', 'Keine feste US-Größe. Manche Hersteller schreiben US 2½.', '2½'],
    [3.125, '3', null],
    [3.25, '3', '10'],
    [3.5, '4', null],
    [3.75, '5', '9'],
    [4, '6', '8'],
    [4.25, '6', null],
    [4.5, '7', '7'],
    [5, '8', '6'],
    [5.25, '9', null],
    [5.5, '9', '5'],
    [5.75, '10', null],
    [6, '10', '4'],
    [6.5, '10½', '3'],
    [7, null, '2', 'Keine feste US-Größe. Manche Händler schreiben US 10¾.', '10¾'],
    [7.5, null, '1'],
    [8, '11', '0'],
    [9, '13', '00'],
    [10, '15', '000'],
    [12, null, null, 'Händler führen 12 mm oft als US 17. In der Tabelle des Craft Yarn Council hat US 17 aber 12,5 oder 12,75 mm.', '17'],
    [12.5, '17', null],
    [12.75, '17', null],
    [15, '19', null],
    [19, '35', null],
    [20, null, null, 'Steht nicht in der Tabelle des Craft Yarn Council. Britische Händler führen 20 mm als US 36.', '36'],
    [25, '50', null],
    [35, '70', null]
  ];
  var NADELN = NADEL_ZEILEN.map(function (z) {
    return { mm: z[0], us: z[1], uk: z[2], hinweis: z[3] || null, usAuch: z[4] || null };
  });

  // Bringt eine getippte US-Groesse in die Schreibweise der Tabelle:
  // "10,5", "10.5" und "10 1/2" werden zu "10½", "10,75" zu "10¾",
  // "8,0" zu "8".
  function usLesen(text) {
    var t = String(text === null || text === undefined ? '' : text).trim().replace(/\s+/g, ' ');
    if (t === '') return null;
    t = t.replace(/^(\d+)[.,]50?$/, '$1½').replace(/^(\d+) ?1\/2$/, '$1½');
    t = t.replace(/^(\d+)[.,]75$/, '$1¾').replace(/^(\d+) ?3\/4$/, '$1¾');
    t = t.replace(/^(\d+)[.,]0+$/, '$1');
    return t;
  }

  // Sucht eine Nadelstaerke. system: 'mm' | 'us' | 'uk'; text: wie getippt.
  // Ergebnis: null bei leerer oder ungueltiger Eingabe, sonst
  // { treffer: [Zeilen], darunter: Zeile|null, darueber: Zeile|null }.
  // darunter und darueber sind nur bei Millimetern gesetzt, wenn die
  // Staerke nicht in der Tabelle steht.
  function nadelSuchen(system, text) {
    var t = String(text === null || text === undefined ? '' : text).trim();
    if (t === '') return null;
    if (system === 'mm') {
      var n = t.replace(',', '.');
      if (!/^(\d+\.?\d*|\.\d+)$/.test(n)) return null;
      var mm = glaetten(Number(n));
      if (!(mm > 0)) return null;
      var treffer = NADELN.filter(function (z) { return z.mm === mm; });
      var darunter = null, darueber = null;
      if (!treffer.length) {
        NADELN.forEach(function (z) {
          if (z.mm < mm) darunter = z;
          if (z.mm > mm && !darueber) darueber = z;
        });
      }
      return { treffer: treffer, darunter: darunter, darueber: darueber };
    }
    var treffer2;
    if (system === 'uk') {
      treffer2 = NADELN.filter(function (z) { return z.uk !== null && z.uk === t; });
    } else {
      var gesucht = usLesen(t);
      treffer2 = NADELN.filter(function (z) { return z.us === gesucht || z.usAuch === gesucht; });
    }
    return { treffer: treffer2, darunter: null, darueber: null };
  }

  // -------------------------------------------- F10 Laengen von Rundnadeln
  // Uebliche Laengen mit der Zollangabe, unter der sie verkauft werden.
  // Fuehrende Quelle: The Needle Store, "Conversion Chart" (cm und Zoll, auf
  // handelsuebliche Laengen gerundet). Gleich bei addi (Katalog 2023: 60,
  // 80, 100, 120, 150 cm = 24, 32, 40, 47, 60 Zoll).
  // Wofuer: Donna Jones Designs, "Circular needles - what length should you
  // use?" (2015). Gemessen wird von Spitze zu Spitze.
  // [cm, Zoll, wofuer]
  var RUNDNADEL_ZEILEN = [
    [25, 10, ''],
    [30, 12, 'kleine Schläuche wie Socken, Fäustlinge, Bündchen'],
    [40, 16, 'Ärmel, Mützen, Kinderpullover'],
    [50, 20, ''],
    [60, 24, 'Pullover für Erwachsene'],
    [80, 32, 'Pullover für Erwachsene'],
    [100, 40, 'große Stücke in Reihen, zum Beispiel Decken'],
    [120, 47, 'große Stücke in Reihen, zum Beispiel Decken'],
    [150, 60, 'große Stücke in Reihen, zum Beispiel Decken']
  ];
  var RUNDNADELN = RUNDNADEL_ZEILEN.map(function (z) {
    return { cm: z[0], zoll: z[1], wofuer: z[2] };
  });

  // Uebliche Laenge zu einer Angabe. einheit: 'cm' | 'zoll'.
  // Ergebnis: { treffer: Zeile|null, darunter: Zeile|null, darueber: Zeile|null }.
  // treffer: die Angabe ist genau eine uebliche Laenge. Sonst die naechste
  // uebliche Laenge darunter und darueber (verglichen in cm).
  function rundnadelSuchen(wert, einheit) {
    if (!(wert > 0)) return null;
    var w = glaetten(wert);
    var feld = einheit === 'zoll' ? 'zoll' : 'cm';
    var treffer = null;
    RUNDNADELN.forEach(function (z) { if (z[feld] === w) treffer = z; });
    if (treffer) return { treffer: treffer, darunter: null, darueber: null };
    var cm = einheit === 'zoll' ? glaetten(w * 2.54) : w;
    var darunter = null, darueber = null;
    RUNDNADELN.forEach(function (z) {
      if (z.cm < cm) darunter = z;
      if (z.cm > cm && !darueber) darueber = z;
    });
    return { treffer: null, darunter: darunter, darueber: darueber };
  }

  // In Runden darf die Nadel nicht laenger sein als der Umfang des
  // Strickstuecks (Donna Jones Designs: "longer than the circumference";
  // Elizabeth Smith Knits, 2024). Liefert die laengste uebliche Rundnadel,
  // die hoechstens so lang ist wie der Umfang; null, wenn es keine gibt.
  // Beispiel der Quelle: 110 Maschen bei 22 Maschen auf 10 cm sind 50 cm
  // Umfang; sie nennt 40 cm, weil ihre Laengenliste keine 50 cm fuehrt.
  function rundnadelHoechstens(umfangCm) {
    if (!(umfangCm > 0)) return null;
    var u = glaetten(umfangCm), beste = null;
    RUNDNADELN.forEach(function (z) { if (z.cm <= u) beste = z; });
    return beste;
  }

  // ---------------------------------------------------- F12 Garnstaerken
  // Fuehrende Quelle fuer Klasse, Namen, Maschenprobe und Nadel: Craft Yarn
  // Council, "Standard Yarn Weight System" (www.YarnStandards.com). Die
  // Maschenzahl gilt glatt rechts auf 4 Zoll.
  // Britische Namen und Lauflaenge (Richtwerte, nicht genormt): WEBS
  // (yarn.com), "Yarn Weight Chart"; dort in Metern je 50 g. Zwischen
  // Fingering (bis 230 m) und Lace (ab 350 m) nennt die Quelle keine Klasse.
  // name: Klasse des Craft Yarn Council; us: "Type of Yarns in Category"
  // dort; kurz: Name der Klasse in der Lauflaengen-Tabelle von WEBS (bei
  // "Fingering/Sock" und "Worsted/Aran" der erste).
  // m50: [von, bis] Meter je 50 g; null heisst offen.
  var GARNSTAERKEN = [
    { nr: 0, name: 'Lace', kurz: 'Lace', us: 'Fingering, 10-count crochet thread', uk: '1–3 ply', m50: [350, null], maschen: '33–40', nadelMm: '1,5–2,25', nadelUs: '000–1',
      hinweis: 'Lace-Garn wird meist mit dickeren Nadeln zu lockeren Lochmustern verstrickt. Eine feste Maschenzahl lässt sich deshalb kaum nennen.' },
    { nr: 1, name: 'Super Fine', kurz: 'Fingering', us: 'Sock, Fingering, Baby', uk: '4 ply', m50: [175, 230], maschen: '27–32', nadelMm: '2,25–3,25', nadelUs: '1–3' },
    { nr: 2, name: 'Fine', kurz: 'Sport', us: 'Sport, Baby', uk: '5 ply', m50: [120, 175], maschen: '23–26', nadelMm: '3,25–3,75', nadelUs: '3–5' },
    { nr: 3, name: 'Light', kurz: 'DK', us: 'DK, Light Worsted', uk: 'DK', m50: [90, 120], maschen: '21–24', nadelMm: '3,75–4,5', nadelUs: '5–7' },
    { nr: 4, name: 'Medium', kurz: 'Worsted', us: 'Worsted, Afghan, Aran', uk: 'Aran', m50: [70, 90], maschen: '16–20', nadelMm: '4,5–5,5', nadelUs: '7–9' },
    { nr: 5, name: 'Bulky', kurz: 'Bulky', us: 'Chunky, Craft, Rug', uk: 'Chunky', m50: [45, 70], maschen: '12–15', nadelMm: '5,5–8', nadelUs: '9–11' },
    { nr: 6, name: 'Super Bulky', kurz: 'Super Bulky', us: 'Super Bulky, Roving', uk: 'Super Chunky', m50: [25, 45], maschen: '7–11', nadelMm: '8–12,75', nadelUs: '11–17' },
    { nr: 7, name: 'Jumbo', kurz: 'Jumbo', us: 'Jumbo, Roving', uk: null, m50: [null, 25], maschen: 'höchstens 6', nadelMm: 'ab 12,75', nadelUs: 'ab 17' }
  ];

  // Garnstaerke zu einer Lauflaenge in Metern je Gramm.
  // Ergebnis: { m50, treffer: [Klassen], zwischen: [duennere, dickere] | null }.
  // Grenzwerte gehoeren zu beiden Klassen, ausser bei Jumbo: "unter 25 m".
  function garnstaerkeSuchen(meterJeGramm) {
    if (!(meterJeGramm > 0)) return null;
    var m50 = glaetten(meterJeGramm * 50);
    var treffer = GARNSTAERKEN.filter(function (k) {
      var von = k.m50[0], bis = k.m50[1];
      if (von === null) return m50 < bis;
      if (bis === null) return m50 >= von;
      return m50 >= von && m50 <= bis;
    });
    var zwischen = null;
    if (!treffer.length) {
      var duenner = null, dicker = null;
      GARNSTAERKEN.forEach(function (k) {
        if (k.m50[0] !== null && k.m50[0] > m50) duenner = duenner || k;
        if (k.m50[1] !== null && k.m50[1] < m50 && !dicker) dicker = k;
      });
      zwischen = [duenner, dicker];
    }
    return { m50: m50, treffer: treffer, zwischen: zwischen };
  }

  // Lauflaenge einer Klasse je 100 g als Text, z. B. "180–240 m".
  function lauflaengeText(klasse, gramm) {
    var f = (gramm || 100) / 50;
    var von = klasse.m50[0], bis = klasse.m50[1];
    if (von === null) return 'unter ' + bis * f + ' m';
    if (bis === null) return 'ab ' + von * f + ' m';
    return von * f + '–' + bis * f + ' m';
  }

  // -------------------------------------- F19 Englische Strickbegriffe
  // Fuehrende Quelle fuer die englische Bedeutung: Craft Yarn Council,
  // "Knitting Abbreviations Master List" (www.YarnStandards.com).
  // Fuehrende Quelle fuer das deutsche Wort: "Stricken - Das Lexikon",
  // Edition Michael Fischer (EMF), Liste Englisch-Deutsch.
  // q nennt die Herkunft jedes Eintrags:
  //   E = EMF, Stricken - Das Lexikon
  //   S = EMF, Meine grosse Strickschule (Liste Englisch-Deutsch)
  //   C = Bedeutung nach Craft Yarn Council, deutsch mit den Woertern der
  //       EMF-Listen wiedergegeben (kein eigener Eintrag in den Listen)
  //   Q = EMF-Buch mit "nach links/rechts geneigt aus dem Querfaden (M1L/M1R)"
  //   B = Brooklyn Tweed, "Selecting a Sweater Size 101"
  //   U = anderes Wort fuer dasselbe ("Auch: ..."): Craft Yarn Council
  //       (U.S. bind off und gauge, Kanada cast off und tension),
  //       LoveCrafts (Stockinette/Stocking stitch; yon, yrn "same as yo";
  //       SKP "aka skpo"; CO fuer cast on und cast off; pu = pick up
  //       stitches), Yarnspirations (yfwd "makes 1 extra stitch"; K1tbl).
  //       Die Quellen ordnen die Woerter nicht einheitlich einem Land zu;
  //       die App nennt deshalb keines.
  //   M = Stitch & Story, "When is Moss Stitch Seed Stitch?"
  var GRUPPEN = [
    'Grundlagen',
    'Zunehmen',
    'Abnehmen',
    'Abheben und Faden',
    'Ablauf',
    'Techniken',
    'Werkzeug und Garn',
    'Teile und Passform'
  ];
  // [Gruppe, Abkuerzung, englisch, deutsch, Zusatz, Herkunft]
  var BEGRIFF_ZEILEN = [
    [0, 'k', 'knit', 'rechte Maschen stricken', 'Mit Zahl: k3 heißt 3 Maschen rechts stricken.', 'E'],
    [0, 'p', 'purl', 'linke Maschen stricken', 'Mit Zahl: p3 heißt 3 Maschen links stricken.', 'E'],
    [0, 'st, sts', 'stitch, stitches', 'Masche, Maschen', '', 'E'],
    [0, '', 'row, rows', 'Reihe, Reihen', '', 'E'],
    [0, 'rnd, rnds', 'round, rounds', 'Runde, Runden', '', 'E'],
    [0, 'RS', 'right side', 'rechte Seite (Außenseite, Vorderseite)', '', 'E'],
    [0, 'WS', 'wrong side', 'linke Seite (Innenseite, Rückseite)', '', 'E'],
    [0, 'CO', 'cast on', 'anschlagen', 'Vorsicht: Manche Anleitungen kürzen auch cast off (abketten) mit CO ab.', 'EU'],
    [0, 'BO', 'bind off', 'abketten', 'Auch: cast off.', 'EU'],
    [0, '', 'cast off', 'abketten', 'Dasselbe wie bind off (BO).', 'EU'],
    [0, 'St st', 'stockinette stitch', 'glatt rechts', 'Auch: stocking stitch.', 'EU'],
    [0, 'rev St st', 'reverse stockinette stitch', 'glatt links', '', 'S'],
    [0, '', 'garter stitch', 'kraus rechts', '', 'E'],
    [0, '', 'gauge', 'Maschenprobe', 'Auch: tension.', 'EU'],
    [0, '', 'swatch', 'Maschenprobe (das gestrickte Probestück)', '', 'E'],
    [0, 'pat, patt', 'pattern', 'Muster', '', 'E'],
    [0, '', 'ribbing', 'Rippenmuster', '', 'E'],
    [0, '', 'seed stitch', 'Perlmuster', '', 'E'],
    [0, '', 'moss stitch', 'Perlmuster', 'In amerikanischen Anleitungen kann moss stitch auch ein anderes Muster über 4 Reihen sein.', 'EM'],
    [0, '', 'selvedge stitch', 'Randmasche', '', 'E'],
    [0, 'cab', 'cable', 'Zopf', '', 'E'],
    [0, '', 'chart', 'Strickschrift, Zählmuster', '', 'S'],

    [1, 'inc', 'increase', 'zunehmen', '', 'E'],
    [1, 'yo', 'yarn over', 'Umschlag', 'Auch: yfwd, yon, yrn.', 'EU'],
    [1, 'M1', 'make one', 'Zunahme aus dem Querfaden', '', 'E'],
    [1, 'M1L', 'make one left', 'Zunahme aus dem Querfaden, nach links geneigt', '', 'QC'],
    [1, 'M1R', 'make one right', 'Zunahme aus dem Querfaden, nach rechts geneigt', '', 'QC'],
    [1, 'kfb', 'knit front and back', '2 Maschen aus 1 Masche stricken', '', 'E'],
    [1, 'pfb', 'purl front and back', '2 Maschen aus 1 Masche links stricken', '', 'S'],

    [2, 'dec', 'decrease', 'abnehmen', '', 'E'],
    [2, 'k2tog', 'knit 2 together', '2 Maschen rechts zusammenstricken', 'Die Abnahme neigt sich nach rechts.', 'EC'],
    [2, 'p2tog', 'purl 2 together', '2 Maschen links zusammenstricken', '', 'E'],
    [2, 'ssk', 'slip slip knit', '2 Maschen einzeln wie zum Rechtsstricken abheben, dann rechts verschränkt zusammenstricken', 'Die Abnahme neigt sich nach links.', 'EC'],
    [2, 'ssp', 'slip slip purl', '2 Maschen einzeln wie zum Rechtsstricken abheben, zurück auf die linke Nadel heben, dann links verschränkt zusammenstricken', 'Die Abnahme neigt sich nach links.', 'SC'],
    [2, 'SKP, skpo', 'slip knit pass', '1 Masche wie zum Rechtsstricken abheben, 1 Masche rechts stricken, die abgehobene Masche überziehen', 'Die Abnahme neigt sich nach links.', 'CU'],
    [2, 'SK2P', 'slip 1 knit 2 together pass', '1 Masche wie zum Rechtsstricken abheben, 2 Maschen rechts zusammenstricken, die abgehobene Masche überziehen', '2 Maschen weniger; neigt sich nach links.', 'C'],
    [2, 'S2KP2', 'slip 2 knit 1 pass 2', '2 Maschen zusammen wie zum Rechtsstricken abheben, 1 Masche rechts stricken, die 2 abgehobenen Maschen überziehen', '2 Maschen weniger; die Abnahme liegt mittig.', 'C'],
    [2, 'psso', 'pass slipped stitch over', 'abgehobene Masche überziehen', '', 'E'],
    [2, 'p2sso', 'pass 2 slipped stitches over', '2 abgehobene Maschen überziehen', '', 'C'],
    [2, 'tog', 'together', 'zusammen', '', 'E'],

    [3, 'sl', 'slip', 'Masche abheben', 'Mit Zahl: sl1 heißt 1 Masche abheben.', 'E'],
    [3, 'sl1k', 'slip 1 knitwise', '1 Masche wie zum Rechtsstricken abheben', '', 'C'],
    [3, 'sl1p', 'slip 1 purlwise', '1 Masche wie zum Linksstricken abheben', '', 'C'],
    [3, 'kwise', 'knitwise', 'wie zum Rechtsstricken', '', 'E'],
    [3, 'pwise', 'purlwise', 'wie zum Linksstricken', '', 'E'],
    [3, 'tbl', 'through back loop', 'durch das hintere Maschenglied (verschränkt)', '', 'E'],
    [3, 'ktbl, k1tbl', 'knit through back loop', '1 Masche rechts verschränkt stricken', '', 'SU'],
    [3, 'wyif', 'with yarn in front', 'mit dem Faden vor der Arbeit', '', 'C'],
    [3, 'wyib', 'with yarn in back', 'mit dem Faden hinter der Arbeit', '', 'C'],
    [3, 'yb', 'yarn back', 'Faden nach hinten legen', '', 'S'],
    [3, 'yf', 'yarn front', 'Faden nach vorn legen', '', 'S'],
    [3, 'yfwd', 'yarn forward', 'Faden nach vorn legen', 'In manchen Anleitungen ist damit ein Umschlag gemeint (1 Masche mehr).', 'CU'],

    [4, 'beg', 'beginning', 'Anfang, anfangen', '', 'E'],
    [4, 'cont', 'continue', 'fortsetzen', '', 'E'],
    [4, 'rep', 'repeat', 'wiederholen', '', 'E'],
    [4, 'rem', 'remaining', 'übrige (Maschen oder Reihen)', '', 'E'],
    [4, 'foll', 'following', 'folgende, nächste', '', 'E'],
    [4, 'prev', 'previous', 'vorherige', '', 'S'],
    [4, 'alt', 'alternate, alternately', 'abwechselnd', '', 'E'],
    [4, 'approx', 'approximately', 'ungefähr', '', 'E'],
    [4, 'bet', 'between', 'zwischen', '', 'S'],
    [4, '', 'turn', 'die Arbeit wenden', '', 'E'],
    [4, '', 'join', 'verbinden', '', 'E'],
    [4, '', 'circular knitting, round knitting', 'in Runden stricken', '', 'S'],
    [4, '', 'flat knitting', 'in Hin- und Rückreihen stricken', '', 'S'],
    [4, '', 'break yarn', 'Faden abschneiden', '', 'S'],

    [5, '', 'short rows', 'verkürzte Reihen', '', 'E'],
    [5, 'w&t', 'wrap and turn', 'wickeln und wenden (bei verkürzten Reihen)', '', 'C'],
    [5, 'pu', 'pick up stitches', 'Maschen aufnehmen', '', 'EU'],
    [5, 'k.up', 'knit up', 'rechts strickend aufnehmen', '', 'E'],
    [5, '', 'provisional cast on', 'provisorischer Anschlag', '', 'E'],
    [5, '', 'long tail cast on', 'Kreuzanschlag', '', 'E'],
    [5, '', 'kitchener stitch', 'Maschenstich', '', 'E'],
    [5, '', 'i-cord', 'Kordel (I-Cord)', '', 'E'],
    [5, '', 'weave in the ends', 'Fäden vernähen', '', 'E'],
    [5, '', 'block', 'spannen', '', 'S'],
    [5, '', 'seam', 'Naht, zusammennähen', '', 'E'],

    [6, 'm', 'marker', 'Maschenmarkierer', '', 'E'],
    [6, 'pm', 'place marker', 'Maschenmarkierer setzen', '', 'E'],
    [6, 'sm', 'slip marker', 'Maschenmarkierer abheben', '', 'C'],
    [6, 'dpn, dpns', 'double-pointed needles', 'Nadelspiel', '', 'E'],
    [6, 'cn', 'cable needle', 'Zopfnadel', '', 'C'],
    [6, 'LH', 'left hand', 'linke Hand', '', 'C'],
    [6, 'RH', 'right hand', 'rechte Hand', '', 'C'],
    [6, 'MC', 'main color', 'Hauptfarbe', '', 'E'],
    [6, 'CC', 'contrasting color', 'Kontrastfarbe', '', 'E'],
    [6, '', 'stitch holder', 'Maschenhalter, Hilfsnadel', '', 'E'],
    [6, '', 'yarn', 'Garn', '', 'E'],
    [6, '', 'working yarn', 'Arbeitsfaden', '', 'E'],
    [6, '', 'skein', 'Strang', '', 'E'],
    [6, '', 'ball', 'Knäuel', '', 'E'],
    [6, 'yd', 'yard', 'Yard (1 Yard = 0,9144 m)', '', 'S'],
    [6, 'in', 'inch', 'Zoll (1 Zoll = 2,54 cm)', '', 'E'],
    [6, 'lp', 'loop', 'Schlaufe', '', 'S'],

    [7, '', 'size', 'Größe', '', 'E'],
    [7, '', 'measurement', 'Maß', '', 'E'],
    [7, '', 'ease', 'Bequemlichkeitszugabe', 'Positive ease: Das fertige Stück ist weiter als dein Körpermaß. Negative ease: Es ist enger.', 'EB'],
    [7, '', 'length', 'Länge', '', 'E'],
    [7, '', 'width', 'Breite, Weite', '', 'E'],
    [7, '', 'circumference', 'Umfang', '', 'E'],
    [7, '', 'bust', 'Oberweite', '', 'S'],
    [7, '', 'front', 'Vorderteil', '', 'E'],
    [7, '', 'back', 'Rückenteil', '', 'E'],
    [7, '', 'body', 'Körper', '', 'S'],
    [7, '', 'sleeve', 'Ärmel', '', 'E'],
    [7, '', 'cuff', 'Bündchen', '', 'E'],
    [7, '', 'neckline', 'Halsausschnitt', '', 'E'],
    [7, '', 'armhole', 'Armausschnitt', '', 'E'],
    [7, '', 'shoulder', 'Schulter', '', 'E'],
    [7, '', 'yoke', 'Passe', '', 'S'],
    [7, '', 'hem', 'Saum', '', 'E'],
    [7, '', 'pocket', 'Tasche', '', 'E'],
    [7, '', 'edge, border', 'Rand', '', 'E']
  ];
  var BEGRIFFE = BEGRIFF_ZEILEN.map(function (z) {
    return { gruppe: z[0], abk: z[1], en: z[2], de: z[3], zusatz: z[4], q: z[5] };
  });

  // Sucht in Abkuerzung, englischem und deutschem Text. Gross- und
  // Kleinschreibung zaehlen nicht. Leere Suche liefert alle Begriffe.
  // Reihenfolge der Treffer:
  //   1. die Abkuerzung passt genau,
  //   2. der englische Begriff passt genau,
  //   3. das deutsche Wort passt genau,
  //   4. das Suchwort steckt in Abkuerzung, englischem oder deutschem Text
  //      (jedes Feld fuer sich; der kuerzeste deutsche Text zuerst),
  //   5. das Suchwort steht nur im Zusatz.
  // Beim genauen Vergleich zaehlen Leerzeichen nicht ("k1 tbl" findet
  // k1tbl). Passt weder Abkuerzung noch englischer Begriff genau und endet
  // die Suche auf eine Zahl (k1, p2, sl 1, knit 1), gilt fuer 1 und 2 das
  // Suchwort ohne die Zahl.
  function begriffeSuchen(text) {
    var t = String(text === null || text === undefined ? '' : text).trim().toLowerCase().replace(/\s+/g, ' ');
    if (t === '') return BEGRIFFE.slice();
    function dicht(s) { return s.replace(/ /g, ''); }
    function teile(s) {
      return s.toLowerCase().split(',').map(function (a) { return dicht(a.trim()); })
        .filter(function (a) { return a !== ''; });
    }
    var ganz = dicht(t);
    function ordnen(wort) {
      var stufen = [[], [], [], [], []];
      BEGRIFFE.forEach(function (b) {
        var s = -1;
        if (teile(b.abk).indexOf(wort) >= 0) s = 0;
        else if (teile(b.en).indexOf(wort) >= 0) s = 1;
        else if (teile(b.de).indexOf(ganz) >= 0) s = 2;
        else if (b.abk.toLowerCase().indexOf(t) >= 0 || b.en.toLowerCase().indexOf(t) >= 0 ||
          b.de.toLowerCase().indexOf(t) >= 0) s = 3;
        else if (b.zusatz.toLowerCase().indexOf(t) >= 0) s = 4;
        if (s >= 0) stufen[s].push(b);
      });
      // in Stufe 4 der kuerzeste deutsche Text zuerst: "abheben" zeigt dann
      // "Masche abheben" (sl) vor den langen Beschreibungen der Abnahmen
      var platz = stufen[3].map(function (b, i) { return { b: b, i: i }; });
      platz.sort(function (x, y) { return x.b.de.length - y.b.de.length || x.i - y.i; });
      stufen[3] = platz.map(function (x) { return x.b; });
      return stufen;
    }
    var s = ordnen(ganz);
    var ohneZahl = ganz.replace(/^([a-z]+)\d+$/, '$1');
    if (!s[0].length && !s[1].length && ohneZahl !== ganz) s = ordnen(ohneZahl);
    return [].concat(s[0], s[1], s[2], s[3], s[4]);
  }

  var api = {
    NADELN: NADELN,
    usLesen: usLesen,
    nadelSuchen: nadelSuchen,
    RUNDNADELN: RUNDNADELN,
    rundnadelSuchen: rundnadelSuchen,
    rundnadelHoechstens: rundnadelHoechstens,
    GARNSTAERKEN: GARNSTAERKEN,
    garnstaerkeSuchen: garnstaerkeSuchen,
    lauflaengeText: lauflaengeText,
    GRUPPEN: GRUPPEN,
    BEGRIFFE: BEGRIFFE,
    begriffeSuchen: begriffeSuchen
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Tabellen = api;
})(this);
