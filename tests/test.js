/*
 * Testskript der Strick-App. Aufruf im Ordner des Repositorys:
 *   node tests/test.js
 * Prueft jede Rechenfunktion mit festen Beispielwerten, das Speicherformat
 * und die Auslieferung (Offline-Datei kennt alle Dateien, Fassungsnummern
 * stimmen ueberein, keine Adressen fremder Server, nur relative Pfade).
 *
 * Die erwarteten Werte sind unabhaengig vom App-Code nachgerechnet
 * (exakte Bruchrechnung, siehe Kommentare). Endet mit Code 1, wenn ein
 * Test fehlschlaegt.
 */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var R = require('../rechnen.js');
var S = require('../speicher.js');
var T = require('../tabellen.js');

var WURZEL = path.join(__dirname, '..');
var bestanden = 0, fehlgeschlagen = 0;

function test(name, fn) {
  try {
    fn();
    bestanden++;
  } catch (e) {
    fehlgeschlagen++;
    console.log('FEHLER: ' + name + '\n  ' + (e && e.message ? e.message : e));
  }
}
function nahe(ist, soll, name) {
  assert.ok(Math.abs(ist - soll) < 1e-9, (name || '') + ' ist ' + ist + ', soll ' + soll);
}

// ------------------------------------------------------------- Runden
// Pflicht-Testfaelle aus 01_Funktionsumfang.md, Abschnitt "Runden".

test('Runden: F13 5 Knaeuel zu je 56 Yards, gleiches Ersatzgarn ergibt 5', function () {
  var proKnaeuel = 56 * 0.9144;
  var roh = 5 * proKnaeuel / proKnaeuel;
  assert.ok(roh > 5, 'Gleitkomma-Fehler sollte auftreten, roh = ' + roh);
  assert.strictEqual(Math.ceil(roh), 6);
  assert.strictEqual(R.aufrunden(roh), 5);
});

test('Runden: F15 10,0 g vorher, 9,6 g nachher, 1 Reihe ergibt 24 Reihen', function () {
  var roh = 9.6 / (10.0 - 9.6);
  assert.ok(roh < 24, 'Gleitkomma-Fehler sollte auftreten, roh = ' + roh);
  assert.strictEqual(Math.floor(roh), 23);
  assert.strictEqual(R.abrunden(roh), 24);
});

test('Runden: F13 7 Knaeuel zu je 109 Yards auf 50 g, ueber Lauflaenge je 100 g, ergibt 7', function () {
  var meterProKnaeuel = 109 * R.YARD_M;
  var lauflaenge100 = meterProKnaeuel * 100 / 50;
  var ersatzProKnaeuel = lauflaenge100 * 50 / 100;
  var roh = (7 * meterProKnaeuel) / ersatzProKnaeuel;
  assert.ok(roh > 7, 'Gleitkomma-Fehler sollte auftreten, roh = ' + roh);
  assert.strictEqual(Math.ceil(roh), 8);
  assert.strictEqual(R.aufrunden(roh), 7);
});

test('Runden: halbe Werte werden aufgerundet', function () {
  assert.strictEqual(R.runden(40.5), 41);
  assert.strictEqual(R.runden(40.49), 40);
  assert.strictEqual(R.runden(4.35 * 10), 44); // 4.35*10 = 43.49999999999999
});

// -------------------------------------------------- Eingabe und Anzeige

test('Zahl lesen: Komma und Punkt', function () {
  assert.strictEqual(R.zahlLesen('12,5'), 12.5);
  assert.strictEqual(R.zahlLesen('12.5'), 12.5);
  assert.strictEqual(R.zahlLesen(' 7 '), 7);
  assert.strictEqual(R.zahlLesen(',5'), 0.5);
  assert.strictEqual(R.zahlLesen('5,'), 5);
  assert.strictEqual(R.zahlLesen(''), null);
  assert.strictEqual(R.zahlLesen('abc'), null);
  assert.strictEqual(R.zahlLesen('1,2,3'), null);
  assert.strictEqual(R.zahlLesen('-3'), null);
  assert.strictEqual(R.zahlLesen(null), null);
});

test('Ganze Zahl lesen', function () {
  assert.strictEqual(R.ganzLesen('12'), 12);
  assert.strictEqual(R.ganzLesen(' 3 '), 3);
  assert.strictEqual(R.ganzLesen('12,5'), null);
  assert.strictEqual(R.ganzLesen(''), null);
});

test('Zahl zeigen: Komma, ohne Nullen am Ende', function () {
  assert.strictEqual(R.zahlZeigen(111.76, 1), '111,8');
  assert.strictEqual(R.zahlZeigen(45.454545, 1), '45,5');
  assert.strictEqual(R.zahlZeigen(25, 1), '25');
  assert.strictEqual(R.zahlZeigen(4.35, 1), '4,4');
  assert.strictEqual(R.zahlZeigen(0.04, 1), '0');
  assert.strictEqual(R.zahlZeigen(19.68503937, 2), '19,69');
  assert.strictEqual(R.zahlZeigen(1234.5, 0), '1235');
});

// ------------------------------------------------------ A Maschenprobe

test('F1 Maschenprobe ausmessen', function () {
  // 24 Maschen auf 11 cm: 240/11 = 21,8181...; 33 Reihen auf 10,5 cm: 31,428...
  var e = R.maschenprobeAusmessen(24, 11, 33, 10.5);
  nahe(e.m10, 240 / 11, 'M10');
  nahe(e.r10, 330 / 10.5, 'R10');
  var leer = R.maschenprobeAusmessen(24, 0, null, 10);
  assert.strictEqual(leer.m10, null);
  assert.strictEqual(leer.r10, null);
});

test('F6 Maschenprobe 4 Zoll und 10 cm', function () {
  // 20 auf 4 Zoll = 20 * 10 / 10,16 = 19,68503937...
  nahe(R.vierZollInZehnCm(20), 19.685039370078740);
  // 22 auf 10 cm = 22 * 10,16 / 10 = 22,352 auf 4 Zoll
  nahe(R.zehnCmInVierZoll(22), 22.352);
  nahe(R.aufZehnCm(20, '4zoll'), 19.685039370078740);
  assert.strictEqual(R.aufZehnCm(22, '10cm'), 22);
});

test('Eigene Maschenprobe: Text, 4 Zoll und uebernommene genaue Werte', function () {
  var p = R.probeWerte({ maschen: '22', reihen: '30,5', bezug: '10cm' });
  nahe(p.m10, 22);
  nahe(p.r10, 30.5);
  p = R.probeWerte({ maschen: '20', reihen: '', bezug: '4zoll' });
  nahe(p.m10, 200 / 10.16);
  assert.strictEqual(p.r10, null);
  // aus F1 uebernommen: Feld zeigt 21,82, gerechnet wird mit 240/11
  var mp = { maschen: '21,82', reihen: '31,43', bezug: '10cm',
    genau: { maschen: { text: '21,82', wert: 240 / 11 }, reihen: { text: '31,43', wert: 330 / 10.5 } } };
  nahe(R.probeWerte(mp).m10, 240 / 11);
  nahe(R.probeWerte(mp).r10, 330 / 10.5);
  // umgeschaltet auf 4 Zoll: der Text gilt auf 4 Zoll, die genauen Werte nicht mehr
  mp.bezug = '4zoll';
  nahe(R.probeWerte(mp).m10, 21.82 * 10 / 10.16);
  mp.bezug = '10cm';
  // nach einer Aenderung im Feld gilt der getippte Wert
  mp.maschen = '22';
  nahe(R.probeWerte(mp).m10, 22);
  nahe(R.probeWerte(mp).r10, 330 / 10.5);
});

test('F2 Mass in Maschen: einfache Rundung', function () {
  // 50 cm bei 22 M/10 cm = 110 Maschen genau; 40 cm bei 30 R/10 cm = 120 Reihen
  var e = R.massInMaschen({ m10: 22, r10: 30, breite: 50, laenge: 40 });
  assert.strictEqual(e.maschen.zahl, 110);
  nahe(e.maschen.mass, 50);
  assert.strictEqual(e.maschen.andere, null);
  assert.strictEqual(e.reihen.zahl, 120);
  nahe(e.reihen.mass, 40);
});

test('F2 Mass in Maschen: teilbar durch 4 plus 2 Randmaschen', function () {
  // 45 cm bei 22 M/10 cm = 99 roh; (99-2)/4 = 24,25 -> 24 -> 98 Maschen,
  // Nachbar 102; 98 M ergeben 44,5454... cm, 102 M ergeben 46,3636... cm
  var e = R.massInMaschen({ m10: 22, r10: null, breite: 45, laenge: null, teilbar: 4, rand: 2 });
  nahe(e.maschen.roh, 99);
  assert.strictEqual(e.maschen.zahl, 98);
  assert.strictEqual(e.maschen.andere, 102);
  nahe(e.maschen.mass, 980 / 22);
  nahe(e.maschen.andereMass, 1020 / 22);
  assert.strictEqual(e.reihen, null);
});

test('F2 Mass in Maschen: Gleichstand wird aufgerundet', function () {
  // 20,25 cm bei 20 M/10 cm = 40,5 -> 41, Nachbar 40
  var e = R.massInMaschen({ m10: 20, breite: 20.25 });
  assert.strictEqual(e.maschen.zahl, 41);
  assert.strictEqual(e.maschen.andere, 40);
});

test('F3 Maschen und Reihen in Mass', function () {
  // 100 M bei 22 M/10 cm = 45,4545... cm; 75 R bei 30 R/10 cm = 25 cm
  var e = R.maschenInMass({ m10: 22, r10: 30, maschen: 100, reihen: 75 });
  nahe(e.breite, 1000 / 22);
  nahe(e.laenge, 25);
  assert.strictEqual(R.maschenInMass({ m10: 22, maschen: null }).breite, null);
});

test('F4 Anleitung umrechnen: Beispiel aus 01 (20 M auf 4 Zoll, eigene 22 auf 10 cm)', function () {
  // Anleitung 20 auf 4 Zoll = 19,685... auf 10 cm; 100 * 22 / 19,685... = 111,76 -> 112
  var a10 = R.aufZehnCm(20, '4zoll');
  var e = R.anleitungUmrechnen(100, a10, 22);
  nahe(e.roh, 111.76);
  assert.strictEqual(e.zahl, 112);
  nahe(e.massAnleitung, 50.8);
  nahe(e.massEigen, 1120 / 22);
  assert.strictEqual(R.anleitungUmrechnen(100, 0, 22), null);
});

test('F5 Breite je Groesse', function () {
  // 200/220/240 M bei 22 M/10 cm = 90,909 / 100 / 109,09 cm; Wunsch 100 cm
  var l = R.groessenBreite(22, [
    { name: 'S', maschen: 200 }, { name: 'M', maschen: 220 },
    { name: 'leer', maschen: null }, { name: 'L', maschen: 240 }
  ], 100);
  assert.strictEqual(l.length, 3);
  nahe(l[0].breite, 2000 / 22);
  nahe(l[0].unterschied, 2000 / 22 - 100);
  nahe(l[1].unterschied, 0);
  assert.strictEqual(l[2].name, 'L');
  nahe(l[2].breite, 2400 / 22);
  assert.strictEqual(R.groessenBreite(22, [{ name: 'S', maschen: 200 }], null)[0].unterschied, null);
});

// ------------------------------------------ B Zunahmen und Abnahmen

function f7(maschen, anzahl, art, form) {
  return R.inReiheVerteilen({ maschen: maschen, anzahl: anzahl, art: art, form: form });
}
function texte(zeilen) {
  return zeilen.map(function (z) {
    return z.text + (z.unter ? ' [' + z.unter.map(function (u) { return u.text; }).join(' | ') + ']' : '');
  });
}

test('F7 Beispiele aus 01: 40 Maschen, 5 Zu- oder Abnahmen', function () {
  var e = f7(40, 5, 'zu', 'rund');
  assert.deepStrictEqual(e.abschnitte, [8, 8, 8, 8, 8]);
  assert.strictEqual(e.ende, 0);
  assert.strictEqual(e.ergebnis, 45);
  assert.deepStrictEqual(texte(R.anweisungText(e, 'zu')), ['5-mal: 8 Maschen stricken, 1 Masche zunehmen']);

  e = f7(40, 5, 'zu', 'flach');
  assert.deepStrictEqual(e.abschnitte, [4, 8, 8, 8, 8]);
  assert.strictEqual(e.ende, 4);
  assert.deepStrictEqual(texte(R.anweisungText(e, 'zu')), [
    '4 Maschen stricken, 1 Masche zunehmen',
    '4-mal: 8 Maschen stricken, 1 Masche zunehmen',
    'Zum Schluss 4 Maschen stricken'
  ]);

  e = f7(40, 5, 'ab', 'rund');
  assert.deepStrictEqual(e.abschnitte, [6, 6, 6, 6, 6]);
  assert.strictEqual(e.ergebnis, 35);
  assert.deepStrictEqual(texte(R.anweisungText(e, 'ab')), ['5-mal: 6 Maschen stricken, 2 Maschen zusammenstricken']);

  e = f7(40, 5, 'ab', 'flach');
  assert.deepStrictEqual(e.abschnitte, [3, 6, 6, 6, 6]);
  assert.strictEqual(e.ende, 3);
});

test('F7 Beispiele nach Atherley (48 Maschen, 6 Zu- oder Abnahmen)', function () {
  // Atherley, Modern Daily Knitting 2021: flach (K4, m1, K4) 6-mal,
  // (K3, k2tog, K3) 6-mal; rund (K8, m1) 6-mal, (K6, k2tog) 6-mal.
  assert.deepStrictEqual(f7(48, 6, 'zu', 'flach').abschnitte, [4, 8, 8, 8, 8, 8]);
  assert.strictEqual(f7(48, 6, 'zu', 'flach').ende, 4);
  assert.deepStrictEqual(f7(48, 6, 'ab', 'flach').abschnitte, [3, 6, 6, 6, 6, 6]);
  assert.strictEqual(f7(48, 6, 'ab', 'flach').ende, 3);
  assert.deepStrictEqual(f7(48, 6, 'zu', 'rund').abschnitte, [8, 8, 8, 8, 8, 8]);
  assert.deepStrictEqual(f7(48, 6, 'ab', 'rund').abschnitte, [6, 6, 6, 6, 6, 6]);
});

test('F7 mit Rest: 52 Maschen, 6 Zunahmen', function () {
  // rund: Abschnittsgrenzen abrunden((i+1)*52/6) = 8,17,26,34,43,52
  var e = f7(52, 6, 'zu', 'rund');
  assert.deepStrictEqual(e.abschnitte, [8, 9, 9, 8, 9, 9]);
  assert.deepStrictEqual(texte(R.anweisungText(e, 'zu')), [
    '2-mal diese Folge: [8 Maschen stricken, 1 Masche zunehmen | 2-mal: 9 Maschen stricken, 1 Masche zunehmen]'
  ]);
  // flach: Zunahmen nach Masche runden((i+0,5)*52/6) = 4,13,22,30,39,48
  e = f7(52, 6, 'zu', 'flach');
  assert.deepStrictEqual(e.abschnitte, [4, 9, 9, 8, 9, 9]);
  assert.strictEqual(e.ende, 4);
  assert.strictEqual(e.ergebnis, 58);
  // rund, Abnahmen: [6,7,7,6,7,7]; flach: [3,7,7,6,7,7], Rest 3
  assert.deepStrictEqual(f7(52, 6, 'ab', 'rund').abschnitte, [6, 7, 7, 6, 7, 7]);
  assert.deepStrictEqual(f7(52, 6, 'ab', 'flach').abschnitte, [3, 7, 7, 6, 7, 7]);
  assert.strictEqual(f7(52, 6, 'ab', 'flach').ende, 3);
});

test('F7 Grenzfaelle', function () {
  assert.deepStrictEqual(f7(5, 6, 'zu', 'rund'), { fehler: 'zuVieleZunahmen' });
  // in Runden geht 1 Zunahme je Masche, flach nicht (sonst Zunahme am Rand)
  assert.deepStrictEqual(f7(6, 6, 'zu', 'rund').abschnitte, [1, 1, 1, 1, 1, 1]);
  assert.deepStrictEqual(f7(6, 6, 'zu', 'flach'), { fehler: 'zuVieleZunahmenFlach' });
  assert.deepStrictEqual(f7(5, 6, 'zu', 'flach'), { fehler: 'zuVieleZunahmenFlach' });
  assert.deepStrictEqual(f7(6, 5, 'zu', 'flach').abschnitte, [1, 1, 1, 1, 1]);
  assert.strictEqual(f7(6, 5, 'zu', 'flach').ende, 1);
  assert.deepStrictEqual(f7(10, 6, 'ab', 'flach'), { fehler: 'zuVieleAbnahmen' });
  var e = f7(10, 5, 'ab', 'rund');
  assert.deepStrictEqual(e.abschnitte, [0, 0, 0, 0, 0]);
  assert.strictEqual(e.ergebnis, 5);
  assert.strictEqual(e.amRand, false);
  assert.deepStrictEqual(texte(R.anweisungText(e, 'ab')), ['5-mal: 2 Maschen zusammenstricken']);
  // flach, 10 M, 5 Abnahmen: keine Masche uebrig, Abnahme am Rand unvermeidlich
  e = f7(10, 5, 'ab', 'flach');
  assert.deepStrictEqual(e.abschnitte, [0, 0, 0, 0, 0]);
  assert.strictEqual(e.ende, 0);
  assert.strictEqual(e.amRand, true);
  // flach, 11 M, 5 Abnahmen: 1 Masche uebrig, ein Rand bleibt ohne Masche
  assert.strictEqual(f7(11, 5, 'ab', 'flach').amRand, true);
  assert.strictEqual(f7(0, 5, 'zu', 'rund'), null);
  assert.strictEqual(f7(40, 0, 'zu', 'rund'), null);
});

test('F7 flach, sehr viele Abnahmen: keine Abnahme am Rand', function () {
  // 60 M, 20 Abnahmen: 60 - 2 x 20 = 20 glatte Maschen.
  // Mitte jedes Abschnitts allein ergaebe 20-mal (1 M, 2 zus.) mit der letzten
  // Abnahme am Rand. Richtig: 1 M, (2 zus., 1 M) ... , 2 zus., 2 zus., 1 M.
  var e = f7(60, 20, 'ab', 'flach');
  var erwartet = [];
  for (var i = 0; i < 19; i++) erwartet.push(1);
  erwartet.push(0);
  assert.deepStrictEqual(e.abschnitte, erwartet);
  assert.strictEqual(e.ende, 1);
  assert.strictEqual(e.amRand, false);
  assert.strictEqual(e.ergebnis, 40);
  assert.deepStrictEqual(texte(R.anweisungText(e, 'ab')), [
    '19-mal: 1 Masche stricken, 2 Maschen zusammenstricken',
    '2 Maschen zusammenstricken',
    'Zum Schluss 1 Masche stricken'
  ]);
  // 14 M, 5 Abnahmen: 4 glatte Maschen; Mitten nach Masche 0,3,6,9,12
  // ergaeben [0,1,1,1,1] und Rest 0; je 1 Masche wandert an beide Raender.
  e = f7(14, 5, 'ab', 'flach');
  assert.deepStrictEqual(e.abschnitte, [1, 0, 1, 1, 0]);
  assert.strictEqual(e.ende, 1);
  assert.strictEqual(e.amRand, false);
  // Berroco-Beispiel: 74 M, 30 Abnahmen ergibt 44, ohne Rand
  e = f7(74, 30, 'ab', 'flach');
  assert.strictEqual(e.ergebnis, 44);
  assert.ok(e.abschnitte[0] >= 1 && e.ende >= 1);
});

test('F7 Nachzaehlen und Gleichmaessigkeit fuer viele Faelle', function () {
  for (var M = 1; M <= 160; M++) {
    for (var n = 1; n <= M; n++) {
      ['zu', 'ab'].forEach(function (art) {
        if (art === 'ab' && 2 * n > M) return;
        ['rund', 'flach'].forEach(function (form) {
          var e = f7(M, n, art, form);
          var fall = M + ' M, ' + n + ' ' + art + ', ' + form;
          if (art === 'zu' && form === 'flach' && n >= M) {
            assert.deepStrictEqual(e, { fehler: 'zuVieleZunahmenFlach' }, fall);
            return;
          }
          assert.strictEqual(e.abschnitte.length, n, fall);
          var z = R.anweisungNachzaehlen(e, art);
          assert.strictEqual(z.verbraucht, M, fall + ': verbraucht ' + z.verbraucht);
          assert.strictEqual(z.ergibt, art === 'zu' ? M + n : M - n, fall);
          assert.ok(e.ende >= 0, fall);
          var innen = form === 'rund' ? e.abschnitte : e.abschnitte.slice(1);
          var min = Math.min.apply(null, innen), max = Math.max.apply(null, innen);
          assert.ok(min >= 0, fall);
          if (innen.length) assert.ok(max - min <= 1, fall + ': ungleich ' + innen);
          if (form === 'flach' && n > 1) {
            // Rand: hoechstens so lang wie ein Abschnitt in der Mitte (mindestens 1)
            var grenze = Math.max(max, 1);
            assert.ok(e.abschnitte[0] <= grenze && e.ende <= grenze, fall + ': Rand zu lang');
          }
          if (form === 'flach') {
            // keine Zu- oder Abnahme am Rand, ausser es bleiben weniger als
            // 2 glatte Maschen (nur bei Abnahmen moeglich)
            var glatt = art === 'ab' ? M - 2 * n : M;
            var randFrei = e.abschnitte[0] >= 1 && e.ende >= 1;
            assert.strictEqual(randFrei, glatt >= 2, fall + ': Rand ' + e.abschnitte[0] + '/' + e.ende);
            assert.strictEqual(e.amRand, !randFrei, fall + ': amRand');
          } else {
            assert.strictEqual(e.amRand, false, fall);
          }
          // Die Anweisung in Worten ergibt wieder die Abschnitte
          var schritte = R.anweisungZusammenfassen(e.abschnitte), aufgerollt = [];
          schritte.forEach(function (s) {
            for (var w = 0; w < s.mal; w++) {
              if (s.folge) s.folge.forEach(function (f) { for (var v = 0; v < f.mal; v++) aufgerollt.push(f.stricken); });
              else aufgerollt.push(s.stricken);
            }
          });
          assert.deepStrictEqual(aufgerollt, e.abschnitte, fall + ': Anweisung');
        });
      });
    }
  }
});

function f8(anfang, ziel, reihen, jeReihe, form) {
  return R.ueberLaengeVerteilen({ anfang: anfang, ziel: ziel, reihen: reihen, jeReihe: jeReihe, form: form });
}

test('F8 Beispiel aus 01: von 48 auf 72, je 2, 80 Reihen, flach', function () {
  // 12 Zunahmereihen; 8-mal in jeder 6. und 4-mal in jeder 8. Reihe = 80
  var e = f8(48, 72, 80, 2, 'flach');
  assert.strictEqual(e.art, 'zu');
  assert.strictEqual(e.anzahl, 12);
  assert.deepStrictEqual(e.kurz, { abstand: 6, mal: 8 });
  assert.deepStrictEqual(e.lang, { abstand: 8, mal: 4 });
  assert.strictEqual(e.rest, 0);
  var ab = f8(72, 48, 80, 2, 'flach');
  assert.strictEqual(ab.art, 'ab');
  assert.deepStrictEqual(ab.kurz, { abstand: 6, mal: 8 });
});

test('F8 Beispiel nach TenDyke: von 38 auf 60, je 2, 108 Reihen, flach', function () {
  // TenDyke 2014: 1-mal alle 8 Reihen, 10-mal alle 10 Reihen = 108
  var e = f8(38, 60, 108, 2, 'flach');
  assert.deepStrictEqual(e.kurz, { abstand: 8, mal: 1 });
  assert.deepStrictEqual(e.lang, { abstand: 10, mal: 10 });
  assert.strictEqual(e.rest, 0);
});

test('F8 in Runden und mit uebrigen Reihen', function () {
  // rund, 70 -> 100, je 2, 90 Runden: 15-mal in jeder 6. Runde
  var e = f8(70, 100, 90, 2, 'rund');
  assert.deepStrictEqual(e.kurz, { abstand: 6, mal: 15 });
  assert.strictEqual(e.lang.mal, 0);
  // rund, 48 -> 72, 20 Runden: 4-mal jede Runde, 8-mal jede 2. Runde
  e = f8(48, 72, 20, 2, 'rund');
  assert.deepStrictEqual(e.kurz, { abstand: 1, mal: 4 });
  assert.deepStrictEqual(e.lang, { abstand: 2, mal: 8 });
  // flach, 50 -> 60, 33 Reihen: 4-mal jede 6., 1-mal jede 8. = 32, 1 Reihe uebrig
  e = f8(50, 60, 33, 2, 'flach');
  assert.deepStrictEqual(e.kurz, { abstand: 6, mal: 4 });
  assert.deepStrictEqual(e.lang, { abstand: 8, mal: 1 });
  assert.strictEqual(e.genutzt, 32);
  assert.strictEqual(e.rest, 1);
});

test('F8 Meldungen', function () {
  assert.deepStrictEqual(f8(48, 71, 80, 2, 'flach'), { fehler: 'nichtTeilbar', naechste: [70, 72] });
  assert.deepStrictEqual(f8(48, 49, 80, 2, 'flach'), { fehler: 'nichtTeilbar', naechste: [50] });
  assert.deepStrictEqual(f8(5, 2, 80, 2, 'flach'), { fehler: 'nichtTeilbar', naechste: [3, 1] });
  // von 2 auf 1 mit 2 je Reihe: keine erreichbare Zahl (Zweitpruefung Chat 1)
  assert.deepStrictEqual(f8(2, 1, 80, 2, 'flach'), { fehler: 'keineAbnahmeMoeglich' });
  assert.deepStrictEqual(f8(48, 48, 80, 2, 'flach'), { fehler: 'keinUnterschied' });
  assert.deepStrictEqual(f8(48, 72, 20, 2, 'flach'), { fehler: 'reihenReichenNicht', mindestReihen: 24, anzahl: 12 });
  assert.strictEqual(f8(48, 72, 0, 2, 'flach'), null);
});

test('F8 Pruefung fuer viele Faelle', function () {
  ['flach', 'rund'].forEach(function (form) {
    var schritt = form === 'flach' ? 2 : 1;
    for (var n = 1; n <= 30; n++) {
      for (var R0 = 1; R0 <= 150; R0++) {
        var e = f8(40, 40 + 2 * n, R0, 2, form);
        var fall = n + ' Zunahmereihen, ' + R0 + ' Reihen, ' + form;
        if (n * schritt > R0) { assert.strictEqual(e.fehler, 'reihenReichenNicht', fall); continue; }
        assert.strictEqual(e.kurz.mal + e.lang.mal, n, fall);
        assert.strictEqual(e.kurz.abstand % schritt, 0, fall);
        assert.strictEqual(e.lang.abstand - e.kurz.abstand, schritt, fall);
        assert.strictEqual(e.genutzt, e.kurz.mal * e.kurz.abstand + e.lang.mal * e.lang.abstand, fall);
        assert.ok(e.genutzt <= R0 && e.rest >= 0 && e.rest < schritt, fall + ': Rest ' + e.rest);
      }
    }
  });
});

test('F8 Reihen aus cm (abgerundet, geglaettet)', function () {
  // 26,7 cm bei 30 R/10 cm = 80,1 -> 80
  assert.strictEqual(R.reihenAusCm(26.7, 30), 80);
  // 9,2 cm bei 25 R/10 cm = genau 23; Gleitkomma ergibt 22,999999999999996
  assert.ok(9.2 * 25 / 10 < 23);
  assert.strictEqual(R.reihenAusCm(9.2, 25), 23);
  assert.strictEqual(R.reihenAusCm(0, 25), null);
});

test('F8 mit nur einem Abstand', function () {
  // 48 -> 72, je 2, 80 Reihen, flach: 12-mal in jeder 6. Reihe = 72, danach 8 Reihen glatt
  assert.deepStrictEqual(f8(48, 72, 80, 2, 'flach').einheitlich, { abstand: 6, mal: 12, genutzt: 72, rest: 8 });
  // TenDyke: 11 Zunahmereihen, 108 Reihen: 11-mal in jeder 8. Reihe = 88, danach 20 Reihen glatt
  assert.deepStrictEqual(f8(38, 60, 108, 2, 'flach').einheitlich, { abstand: 8, mal: 11, genutzt: 88, rest: 20 });
  // geht es auf, ist nichts uebrig: 15-mal in jeder 6. Runde = 90
  assert.deepStrictEqual(f8(70, 100, 90, 2, 'rund').einheitlich, { abstand: 6, mal: 15, genutzt: 90, rest: 0 });
  ['flach', 'rund'].forEach(function (form) {
    var schritt = form === 'flach' ? 2 : 1;
    for (var n = 1; n <= 30; n++) {
      for (var R0 = schritt * n; R0 <= 150; R0++) {
        var e = f8(40, 40 + 2 * n, R0, 2, form), u = e.einheitlich;
        var fall = n + ' Zunahmereihen, ' + R0 + ' Reihen, ' + form;
        assert.strictEqual(u.abstand, e.kurz.abstand, fall);
        assert.strictEqual(u.mal, n, fall);
        assert.strictEqual(u.genutzt, n * u.abstand, fall);
        assert.strictEqual(u.genutzt + u.rest, R0, fall);
        assert.ok(u.rest >= e.rest, fall);
      }
    }
  });
});

// ------------------------------------------------------------ D Garn
// Erwartete Werte mit exakten Bruechen nachgerechnet (1 Yard = 0,9144 m,
// 1 Unze = 28,349523125 g).

test('F11 Lauflaenge umrechnen', function () {
  // 220 Yards auf 100 g = 201,168 m auf 100 g; 220 / 100 * 28,349523125 = 62,368950875 Yards je Unze
  var e = R.lauflaengeUmrechnen({ laenge: 220, lEinheit: 'yd', gewicht: 100, gEinheit: 'g' });
  nahe(e.m100, 201.168);
  nahe(e.m50, 100.584);
  nahe(e.yd100, 220);
  nahe(e.yd50, 110);
  nahe(e.ydJeUnze, 62.368950875);
  nahe(e.mJeG, 2.01168);
  // 437 Yards auf 4 Unzen: 399,5928 m auf 113,3980925 g
  e = R.lauflaengeUmrechnen({ laenge: 437, lEinheit: 'yd', gewicht: 4, gEinheit: 'oz' });
  nahe(e.m100, 352.3805305631574);
  nahe(e.m50, 176.1902652815787);
  nahe(e.ydJeUnze, 109.25);
  // 125 m auf 50 g = 250 m auf 100 g = 273,40332... Yards auf 100 g
  e = R.lauflaengeUmrechnen({ laenge: 125, lEinheit: 'm', gewicht: 50, gEinheit: 'g' });
  nahe(e.m100, 250);
  nahe(e.m50, 125);
  nahe(e.yd100, 273.40332458442697);
  nahe(e.ydJeUnze, 77.50853872758093);
  assert.strictEqual(R.lauflaengeUmrechnen({ laenge: 125, lEinheit: 'm', gewicht: null, gEinheit: 'g' }), null);
  assert.strictEqual(R.lauflaengeUmrechnen({ laenge: 0, lEinheit: 'm', gewicht: 50, gEinheit: 'g' }), null);
  nahe(R.meterJeGramm(125, 50), 2.5);
  assert.strictEqual(R.meterJeGramm(125, null), null);
});

test('F13 Garn ersetzen: Beispiele aus den Quellen', function () {
  // Lion Brand: 8 Knaeuel zu 100 Yards, Ersatz 85 Yards: 9,41 -> 10
  var e = R.garnErsetzen({ knaeuel: 8, meterJeKnaeuel: R.yardsInMeter(100), ersatzMeter: R.yardsInMeter(85) });
  nahe(e.roh, 800 / 85);
  assert.strictEqual(e.knaeuel, 10);
  nahe(e.gesamtMeter, 731.52);
  nahe(e.meter, 777.24);
  assert.strictEqual(e.gramm, null);
  assert.strictEqual(e.unterschiedProzent, null);
  // Wool Warehouse: 1200 m insgesamt, Ersatz 75 m je Knaeuel: genau 16
  e = R.garnErsetzen({ gesamtMeter: 1200, ersatzMeter: 75, ersatzGewicht: 50 });
  assert.strictEqual(e.knaeuel, 16);
  assert.strictEqual(e.gramm, 800);
  nahe(e.l100Ersatz, 150);
  assert.strictEqual(e.l100Anleitung, null);
  assert.strictEqual(e.unterschiedProzent, null);
});

test('F13 Garn ersetzen: Rundungsfaelle aus 01 in der echten Rechenreihenfolge', function () {
  // 5 Knaeuel zu je 56 Yards, gleiches Ersatzgarn: 5 (ohne Glaetten 6)
  var je = R.yardsInMeter(56);
  assert.ok(5 * je / je > 5, 'Gleitkomma-Fehler sollte auftreten');
  var e = R.garnErsetzen({ knaeuel: 5, meterJeKnaeuel: je, gewichtJeKnaeuel: 50, ersatzMeter: je, ersatzGewicht: 50 });
  assert.ok(e.roh > 5);
  assert.strictEqual(e.knaeuel, 5);
  nahe(e.unterschiedProzent, 0);
  // 7 Knaeuel zu je 109 Yards auf 50 g, gleiches Ersatzgarn: 7 (ohne Glaetten 8)
  je = R.yardsInMeter(109);
  assert.ok(7 * je / je > 7, 'Gleitkomma-Fehler sollte auftreten');
  e = R.garnErsetzen({ knaeuel: 7, meterJeKnaeuel: je, gewichtJeKnaeuel: 50, ersatzMeter: je, ersatzGewicht: 50 });
  assert.strictEqual(e.knaeuel, 7);
});

test('F13 Garn ersetzen: Vergleich der Lauflaengen', function () {
  // 10 Knaeuel zu 125 m auf 50 g; Ersatz 210 m auf 100 g:
  // 1250 / 210 = 5,952 -> 6 Knaeuel = 1260 m = 600 g; 250 gegen 210 m auf 100 g = -16 %
  var e = R.garnErsetzen({ knaeuel: 10, meterJeKnaeuel: 125, gewichtJeKnaeuel: 50, ersatzMeter: 210, ersatzGewicht: 100 });
  nahe(e.gesamtMeter, 1250);
  nahe(e.roh, 1250 / 210);
  assert.strictEqual(e.knaeuel, 6);
  nahe(e.meter, 1260);
  nahe(e.gramm, 600);
  nahe(e.l100Anleitung, 250);
  nahe(e.l100Ersatz, 210);
  nahe(e.unterschiedProzent, -16);
  // WEBS: 220 gegen 180 Yards auf 100 g = -18,18 %
  e = R.garnErsetzen({ knaeuel: 1, meterJeKnaeuel: R.yardsInMeter(220), gewichtJeKnaeuel: 100, ersatzMeter: R.yardsInMeter(180), ersatzGewicht: 100 });
  nahe(e.unterschiedProzent, -18.181818181818183);
  // 6 Knaeuel zu 150 Yards auf 50 g; Ersatz 400 m auf 100 g: 822,96 m / 400 = 2,06 -> 3; +45,8 %
  e = R.garnErsetzen({ knaeuel: 6, meterJeKnaeuel: R.yardsInMeter(150), gewichtJeKnaeuel: 50, ersatzMeter: 400, ersatzGewicht: 100 });
  nahe(e.gesamtMeter, 822.96);
  assert.strictEqual(e.knaeuel, 3);
  nahe(e.l100Anleitung, 274.32);
  nahe(e.unterschiedProzent, 45.8151064450277);
  assert.strictEqual(R.garnErsetzen({ knaeuel: 6, meterJeKnaeuel: null, ersatzMeter: 400 }), null);
  assert.strictEqual(R.garnErsetzen({ knaeuel: 6, meterJeKnaeuel: 100, ersatzMeter: null }), null);
});

test('F14 Faeden zusammen verstricken', function () {
  // Beispiel aus 01: 400 und 400 ergeben 200
  nahe(R.faedenZusammen([400, 400]), 200);
  nahe(R.faedenZusammen([400, 200]), 400 / 3);
  nahe(R.faedenZusammen([300, 300, 300]), 100);
  nahe(R.faedenZusammen([420, 840, null]), 280);
  // in Metern je Gramm gerechnet kommt dasselbe heraus
  nahe(R.faedenZusammen([4, 2]) * 100, 400 / 3);
  assert.strictEqual(R.faedenZusammen([400, null]), null);
  assert.strictEqual(R.faedenZusammen([null, null, null]), null);
});

test('F15 Reicht der Rest', function () {
  // 37 g bei 210 m auf 100 g = 77,7 m
  nahe(R.restMeter(37, 2.1), 77.7);
  assert.strictEqual(R.restMeter(37, null), null);
  // Rundungsfall aus 01: 10,0 g vorher, 9,6 g nachher, 1 Reihe: 24 Reihen (ohne Glaetten 23)
  var e = R.reihenAusRest({ vorher: 10.0, nachher: 9.6, reihen: 1 });
  assert.ok(e.roh < 24, 'Gleitkomma-Fehler sollte auftreten');
  assert.strictEqual(e.reihen, 24);
  nahe(e.jeReihe, 0.4);
  // 100 g vorher, 88 g nachher, 6 Reihen: 2 g je Reihe, 44 Reihen
  e = R.reihenAusRest({ vorher: 100, nachher: 88, reihen: 6 });
  nahe(e.jeReihe, 2);
  assert.strictEqual(e.reihen, 44);
  // 50 g vorher, 43 g nachher, 4 Reihen: 1,75 g je Reihe, 24,57 -> 24
  e = R.reihenAusRest({ vorher: 50, nachher: 43, reihen: 4 });
  nahe(e.jeReihe, 1.75);
  nahe(e.roh, 43 / 1.75);
  assert.strictEqual(e.reihen, 24);
  assert.strictEqual(R.reihenAusRest({ vorher: 50, nachher: 0, reihen: 4 }).reihen, 0);
  // kleiner Gewichtsunterschied, grosses Ergebnis (Fund der Zweitpruefung Chat 2):
  // 64,2 g vorher, 64,1 g nachher, 10 Reihen: 64,1 * 10 / 0,1 = genau 6410
  assert.ok(64.1 / ((64.2 - 64.1) / 10) < 6410, 'Gleitkomma-Fehler sollte auftreten');
  assert.strictEqual(R.reihenAusRest({ vorher: 64.2, nachher: 64.1, reihen: 10 }).reihen, 6410);
  // 128,24 g vorher, 128,17 g nachher, 1 Reihe: 128,17 / 0,07 = genau 1831
  assert.strictEqual(R.reihenAusRest({ vorher: 128.24, nachher: 128.17, reihen: 1 }).reihen, 1831);
  // 30,3 g vorher, 30,0 g nachher, 2 Reihen: 30 * 2 / 0,3 = genau 200
  assert.strictEqual(R.reihenAusRest({ vorher: 30.3, nachher: 30.0, reihen: 2 }).reihen, 200);
  nahe(R.reihenAusRest({ vorher: 30.3, nachher: 30.0, reihen: 2 }).jeReihe, 0.15);
  assert.deepStrictEqual(R.reihenAusRest({ vorher: 50, nachher: 50, reihen: 4 }), { fehler: 'nichtLeichter' });
  assert.deepStrictEqual(R.reihenAusRest({ vorher: 50, nachher: 55, reihen: 4 }), { fehler: 'nichtLeichter' });
  assert.strictEqual(R.reihenAusRest({ vorher: 50, nachher: null, reihen: 4 }), null);
  assert.strictEqual(R.reihenAusRest({ vorher: 50, nachher: 43, reihen: null }), null);
});

test('F16 Garnbedarf fuer eine Flaeche', function () {
  // Probe 8 g auf 12 x 12 cm; Stueck 50 x 180 cm = 9000 cm2: 500 g;
  // bei 210 m auf 100 g = 1050 m; Knaeuel zu 50 g: genau 10
  var e = R.garnbedarfFlaeche({ probeGewicht: 8, probeBreite: 12, probeHoehe: 12, breite: 50, laenge: 180, mJeG: 2.1, gewichtJeKnaeuel: 50 });
  nahe(e.gramm, 500);
  nahe(e.meter, 1050);
  assert.strictEqual(e.knaeuel, 10);
  // Probe 6 g auf 10 x 10 cm; Stueck 140 x 200 cm: 1680 g; 120 m auf 100 g = 2016 m; Knaeuel zu 100 g: 16,8 -> 17
  e = R.garnbedarfFlaeche({ probeGewicht: 6, probeBreite: 10, probeHoehe: 10, breite: 140, laenge: 200, mJeG: 1.2, gewichtJeKnaeuel: 100 });
  nahe(e.gramm, 1680);
  nahe(e.meter, 2016);
  nahe(e.knaeuelRoh, 16.8);
  assert.strictEqual(e.knaeuel, 17);
  // Probe 3 g auf 15 x 15 cm; Stueck 75 x 250 cm: 18750 / 225 * 3 = 250 g;
  // Knaeuel zu 50 g: genau 5 (ohne Glaetten 6)
  e = R.garnbedarfFlaeche({ probeGewicht: 3, probeBreite: 15, probeHoehe: 15, breite: 75, laenge: 250, gewichtJeKnaeuel: 50 });
  nahe(e.gramm, 250);
  assert.ok(e.knaeuelRoh > 5, 'Gleitkomma-Fehler sollte auftreten');
  assert.strictEqual(e.knaeuel, 5);
  // ohne Angaben zum Garn nur das Gewicht
  e = R.garnbedarfFlaeche({ probeGewicht: 6, probeBreite: 10, probeHoehe: 10, breite: 140, laenge: 200 });
  nahe(e.gramm, 1680);
  assert.strictEqual(e.meter, null);
  assert.strictEqual(e.knaeuel, null);
  assert.strictEqual(R.garnbedarfFlaeche({ probeGewicht: 6, probeBreite: 0, probeHoehe: 10, breite: 140, laenge: 200 }), null);
});

// ------------------------------------------------------------ Tabellen
// Die Werte selbst stehen in tabellen.js mit ihrer Quelle. Hier: feste
// Stichproben, die aus den Quellen abgelesen sind, und der Aufbau.

function nadel(mm) {
  return T.NADELN.filter(function (z) { return z.mm === mm; })[0];
}

test('F9 Nadelstaerken: Stichproben aus den Quellen', function () {
  assert.strictEqual(T.NADELN.length, 33);
  // Craft Yarn Council (mm und US), britische Haendlertabellen (UK alt)
  [[1.5, '000', '17'], [2, '0', '14'], [2.25, '1', '13'], [2.75, '2', '12'], [3.25, '3', '10'], [3.5, '4', null],
    [3.75, '5', '9'], [4, '6', '8'], [4.5, '7', '7'], [5, '8', '6'], [5.5, '9', '5'], [6, '10', '4'],
    [6.5, '10½', '3'], [8, '11', '0'], [9, '13', '00'], [10, '15', '000'], [12.75, '17', null],
    [15, '19', null], [19, '35', null], [25, '50', null], [35, '70', null],
    [1.75, '00', '15'], [3.125, '3', null], [4.25, '6', null], [5.25, '9', null], [5.75, '10', null], [12.5, '17', null],
    [3, null, '11'], [7, null, '2'], [7.5, null, '1'], [2.5, null, null], [12, null, null], [20, null, null]
  ].forEach(function (z) {
    var n = nadel(z[0]);
    assert.ok(n, z[0] + ' mm fehlt');
    assert.strictEqual(n.us, z[1], z[0] + ' mm US');
    assert.strictEqual(n.uk, z[2], z[0] + ' mm UK');
  });
  // US-Groessen mit zwei Staerken beim Craft Yarn Council
  [['3', [3.125, 3.25]], ['6', [4, 4.25]], ['9', [5.25, 5.5]], ['10', [5.75, 6]]].forEach(function (z) {
    assert.deepStrictEqual(T.nadelSuchen('us', z[0]).treffer.map(function (n) { return n.mm; }), z[1], 'US ' + z[0]);
  });
  // Groessen, die nur Hersteller oder Haendler benutzen, stehen im Hinweis der
  // Zeile, und die Suche findet die Zeile darunter (A Yarn Story, The Needle
  // Store, Black Sheep Wools, LoveCrafts)
  [[2.5, '1½'], [3, '2½'], [7, '10¾'], [12, '17'], [20, '36']].forEach(function (z) {
    var n = nadel(z[0]);
    assert.strictEqual(n.usAuch, z[1], z[0] + ' mm');
    assert.ok(n.hinweis && n.hinweis.indexOf('US ' + z[1]) >= 0, 'Hinweis bei ' + z[0] + ' mm nennt US ' + z[1] + ' nicht');
    assert.ok(T.nadelSuchen('us', z[1]).treffer.indexOf(n) >= 0, 'US ' + z[1] + ' findet ' + z[0] + ' mm nicht');
  });
  // US 17: 12,5 und 12,75 mm beim Craft Yarn Council, 12 mm bei britischen Haendlern
  assert.deepStrictEqual(T.nadelSuchen('us', '17').treffer.map(function (n) { return n.mm; }), [12, 12.5, 12.75]);
  T.NADELN.forEach(function (n) {
    if (n.usAuch === null) assert.ok(n.hinweis === null, n.mm + ' mm: Hinweis ohne Grund');
  });
});

test('F9 Nadelstaerken: Aufbau', function () {
  var ukFolge = ['17', '15', '14', '13', '12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '0', '00', '000'];
  var usFolge = ['000', '00', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '10½', '11', '13', '15', '17', '19', '35', '50', '70'];
  var letzteMm = 0, letzteUk = -1, letzteUs = -1;
  T.NADELN.forEach(function (n) {
    assert.ok(n.mm > letzteMm, 'mm steigt nicht bei ' + n.mm);
    letzteMm = n.mm;
    if (n.uk !== null) {
      // alte britische Groessen laufen rueckwaerts und kommen je einmal vor
      var u = ukFolge.indexOf(n.uk);
      assert.ok(u > letzteUk, 'UK-Folge bei ' + n.mm);
      letzteUk = u;
    }
    if (n.us !== null) {
      var s = usFolge.indexOf(n.us);
      assert.ok(s >= letzteUs && s >= 0, 'US-Folge bei ' + n.mm);
      letzteUs = s;
    }
    // ohne US- und ohne UK-Groesse nur mit Hinweis
    if (n.us === null && n.uk === null) assert.ok(n.hinweis, n.mm + ' mm ohne Hinweis');
  });
});

test('F9 Nadelstaerken suchen', function () {
  assert.strictEqual(T.nadelSuchen('mm', '4').treffer[0].us, '6');
  assert.strictEqual(T.nadelSuchen('mm', '4,5').treffer[0].uk, '7');
  assert.strictEqual(T.nadelSuchen('mm', '4.50').treffer[0].us, '7');
  assert.strictEqual(T.nadelSuchen('us', '8').treffer[0].mm, 5);
  assert.strictEqual(T.nadelSuchen('uk', '8').treffer[0].mm, 4);
  assert.strictEqual(T.nadelSuchen('us', '10,5').treffer[0].mm, 6.5);
  assert.strictEqual(T.nadelSuchen('us', '10.5').treffer[0].mm, 6.5);
  assert.strictEqual(T.nadelSuchen('us', '10 1/2').treffer[0].mm, 6.5);
  assert.strictEqual(T.nadelSuchen('us', '10,50').treffer[0].mm, 6.5);
  assert.strictEqual(T.nadelSuchen('us', '10,75').treffer[0].mm, 7);
  assert.strictEqual(T.nadelSuchen('us', '1,5').treffer[0].mm, 2.5);
  assert.strictEqual(T.nadelSuchen('us', '2.5').treffer[0].mm, 3);
  assert.strictEqual(T.nadelSuchen('us', '8,0').treffer[0].mm, 5);
  assert.strictEqual(T.usLesen('10,5'), '10½');
  assert.strictEqual(T.usLesen(' 7 '), '7');
  assert.strictEqual(T.usLesen(''), null);
  assert.strictEqual(T.nadelSuchen('us', '000').treffer[0].mm, 1.5);
  assert.strictEqual(T.nadelSuchen('us', '0').treffer[0].mm, 2);
  assert.strictEqual(T.nadelSuchen('uk', '000').treffer[0].mm, 10);
  assert.strictEqual(T.nadelSuchen('uk', '0').treffer[0].mm, 8);
  assert.strictEqual(T.nadelSuchen('uk', '00').treffer[0].mm, 9);
  // nicht in der Tabelle
  assert.deepStrictEqual(T.nadelSuchen('us', '12').treffer, []);
  assert.deepStrictEqual(T.nadelSuchen('uk', '16').treffer, []);
  var e = T.nadelSuchen('mm', '3,3');
  assert.deepStrictEqual(e.treffer, []);
  assert.strictEqual(e.darunter.mm, 3.25);
  assert.strictEqual(e.darueber.mm, 3.5);
  e = T.nadelSuchen('mm', '1');
  assert.strictEqual(e.darunter, null);
  assert.strictEqual(e.darueber.mm, 1.5);
  e = T.nadelSuchen('mm', '40');
  assert.strictEqual(e.darunter.mm, 35);
  assert.strictEqual(e.darueber, null);
  assert.strictEqual(T.nadelSuchen('mm', ''), null);
  assert.strictEqual(T.nadelSuchen('mm', 'abc'), null);
  assert.strictEqual(T.nadelSuchen('mm', '0'), null);
  assert.strictEqual(T.nadelSuchen('us', ' '), null);
});

test('F10 Rundnadeln: Tabelle und Suche', function () {
  // The Needle Store und addi: cm und die Zollangabe, unter der die Laenge verkauft wird
  assert.deepStrictEqual(T.RUNDNADELN.map(function (z) { return [z.cm, z.zoll]; }),
    [[25, 10], [30, 12], [40, 16], [50, 20], [60, 24], [80, 32], [100, 40], [120, 47], [150, 60]]);
  // jede Zollangabe liegt hoechstens 2,5 cm neben der Laenge in cm
  T.RUNDNADELN.forEach(function (z) {
    assert.ok(Math.abs(z.zoll * 2.54 - z.cm) <= 2.5, z.cm + ' cm');
  });
  assert.strictEqual(T.rundnadelSuchen(32, 'zoll').treffer.cm, 80);
  assert.strictEqual(T.rundnadelSuchen(47, 'zoll').treffer.cm, 120);
  assert.strictEqual(T.rundnadelSuchen(80, 'cm').treffer.zoll, 32);
  // 9 Zoll = 22,86 cm: keine uebliche Laenge der Tabelle
  var e = T.rundnadelSuchen(9, 'zoll');
  assert.strictEqual(e.treffer, null);
  assert.strictEqual(e.darunter, null);
  assert.strictEqual(e.darueber.cm, 25);
  // 36 Zoll = 91,44 cm: zwischen 80 und 100
  e = T.rundnadelSuchen(36, 'zoll');
  assert.strictEqual(e.darunter.cm, 80);
  assert.strictEqual(e.darueber.cm, 100);
  e = T.rundnadelSuchen(81.3, 'cm');
  assert.strictEqual(e.treffer, null);
  assert.strictEqual(e.darunter.cm, 80);
  assert.strictEqual(e.darueber.cm, 100);
  assert.strictEqual(T.rundnadelSuchen(0, 'cm'), null);
});

test('F10 Rundnadeln: laengste Nadel in Runden', function () {
  // Regel Donna Jones Designs: die Nadel darf nicht laenger sein als der Umfang.
  // Ihr Beispiel: 110 Maschen bei 22 Maschen auf 10 cm = 50 cm Umfang. Sie nennt
  // 40 cm, weil ihre Liste keine 50 cm fuehrt; die Tabelle der App fuehrt 50 cm.
  var umfang = R.maschenInMass({ m10: 22, maschen: 110 }).breite;
  nahe(umfang, 50);
  assert.strictEqual(T.rundnadelHoechstens(umfang).cm, 50);
  assert.strictEqual(T.rundnadelHoechstens(49.9).cm, 40);
  // 200 Maschen bei 22 = 90,9 cm: 80 cm; 60 Maschen = 27,3 cm: 25 cm
  assert.strictEqual(T.rundnadelHoechstens(2000 / 22).cm, 80);
  assert.strictEqual(T.rundnadelHoechstens(600 / 22).cm, 25);
  assert.strictEqual(T.rundnadelHoechstens(400).cm, 150);
  // Umfang so lang wie die kuerzeste Nadel: sie passt gerade noch
  assert.strictEqual(T.rundnadelHoechstens(25).cm, 25);
  // Umfang kleiner als die kuerzeste Nadel: keine passt
  assert.strictEqual(T.rundnadelHoechstens(24.9), null);
  assert.strictEqual(T.rundnadelHoechstens(20), null);
  assert.strictEqual(T.rundnadelHoechstens(0), null);
});

test('F12 Garnstaerken: Tabelle', function () {
  // Craft Yarn Council: Klassen 0 bis 7 mit Maschenzahl auf 4 Zoll und Nadel
  assert.deepStrictEqual(T.GARNSTAERKEN.map(function (k) { return [k.nr, k.name, k.maschen, k.nadelMm]; }), [
    [0, 'Lace', '33–40', '1,5–2,25'],
    [1, 'Super Fine', '27–32', '2,25–3,25'],
    [2, 'Fine', '23–26', '3,25–3,75'],
    [3, 'Light', '21–24', '3,75–4,5'],
    [4, 'Medium', '16–20', '4,5–5,5'],
    [5, 'Bulky', '12–15', '5,5–8'],
    [6, 'Super Bulky', '7–11', '8–12,75'],
    [7, 'Jumbo', 'höchstens 6', 'ab 12,75']
  ]);
  // WEBS: Meter je 50 g
  assert.deepStrictEqual(T.GARNSTAERKEN.map(function (k) { return k.m50; }),
    [[350, null], [175, 230], [120, 175], [90, 120], [70, 90], [45, 70], [25, 45], [null, 25]]);
  assert.deepStrictEqual(T.GARNSTAERKEN.map(function (k) { return k.uk; }),
    ['1–3 ply', '4 ply', '5 ply', 'DK', 'Aran', 'Chunky', 'Super Chunky', null]);
  assert.deepStrictEqual(T.GARNSTAERKEN.map(function (k) { return k.kurz; }),
    ['Lace', 'Fingering', 'Sport', 'DK', 'Worsted', 'Bulky', 'Super Bulky', 'Jumbo']);
  // Craft Yarn Council, "Type of Yarns in Category"
  assert.deepStrictEqual(T.GARNSTAERKEN.map(function (k) { return k.us; }), [
    'Fingering, 10-count crochet thread', 'Sock, Fingering, Baby', 'Sport, Baby', 'DK, Light Worsted',
    'Worsted, Afghan, Aran', 'Chunky, Craft, Rug', 'Super Bulky, Roving', 'Jumbo, Roving']);
  assert.deepStrictEqual(T.GARNSTAERKEN.map(function (k) { return k.nadelUs; }),
    ['000–1', '1–3', '3–5', '5–7', '7–9', '9–11', '11–17', 'ab 17']);
  // von Fingering bis Jumbo schliessen die Bereiche aneinander an
  for (var i = 1; i < 7; i++) {
    assert.strictEqual(T.GARNSTAERKEN[i].m50[0], T.GARNSTAERKEN[i + 1].m50[1], 'Klasse ' + i);
  }
  assert.strictEqual(T.lauflaengeText(T.GARNSTAERKEN[3], 100), '180–240 m');
  assert.strictEqual(T.lauflaengeText(T.GARNSTAERKEN[3], 50), '90–120 m');
  assert.strictEqual(T.lauflaengeText(T.GARNSTAERKEN[0], 100), 'ab 700 m');
  assert.strictEqual(T.lauflaengeText(T.GARNSTAERKEN[7], 100), 'unter 50 m');
});

function klassen(meter, gramm) {
  return T.garnstaerkeSuchen(meter / gramm).treffer.map(function (k) { return k.name; });
}

test('F12 Garnstaerke nach der Lauflaenge', function () {
  // Beispiel WEBS: 200 m auf 100 g sind 100 m auf 50 g = DK (Klasse Light)
  assert.deepStrictEqual(klassen(200, 100), ['Light']);
  assert.deepStrictEqual(klassen(420, 100), ['Super Fine']);
  assert.deepStrictEqual(klassen(125, 50), ['Fine']);
  assert.deepStrictEqual(klassen(160, 100), ['Medium']);
  assert.deepStrictEqual(klassen(800, 100), ['Lace']);
  assert.deepStrictEqual(klassen(700, 100), ['Lace']);
  assert.deepStrictEqual(klassen(60, 100), ['Super Bulky']);
  assert.deepStrictEqual(klassen(40, 100), ['Jumbo']);
  // Grenzwerte gehoeren zu beiden Klassen; "unter 25 m" bei Jumbo schliesst 25 aus
  assert.deepStrictEqual(klassen(350, 100), ['Super Fine', 'Fine']);
  assert.deepStrictEqual(klassen(90, 50), ['Light', 'Medium']);
  assert.deepStrictEqual(klassen(50, 100), ['Super Bulky']);
  // 87,5 m auf 25 g sind 175 m auf 50 g, also auch ein Grenzwert
  assert.deepStrictEqual(klassen(87.5, 25), ['Super Fine', 'Fine']);
  // Raender der Luecke und der Klasse Jumbo
  assert.deepStrictEqual(klassen(230, 50), ['Super Fine']);
  assert.deepStrictEqual(klassen(230.1, 50), []);
  assert.deepStrictEqual(klassen(349.9, 50), []);
  assert.deepStrictEqual(klassen(350, 50), ['Lace']);
  assert.deepStrictEqual(klassen(24.9, 50), ['Jumbo']);
  assert.deepStrictEqual(klassen(25, 50), ['Super Bulky']);
  // nur Lace hat einen Hinweis (Fussnote des Craft Yarn Council)
  assert.deepStrictEqual(T.GARNSTAERKEN.map(function (k) { return !!k.hinweis; }), [true, false, false, false, false, false, false, false]);
  // zwischen Fingering (bis 230 m) und Lace (ab 350 m auf 50 g) nennt die Quelle keine Klasse
  var e = T.garnstaerkeSuchen(500 / 100);
  assert.deepStrictEqual(e.treffer, []);
  assert.deepStrictEqual(e.zwischen.map(function (k) { return k.name; }), ['Lace', 'Super Fine']);
  nahe(e.m50, 250);
  assert.strictEqual(T.garnstaerkeSuchen(null), null);
  assert.strictEqual(T.garnstaerkeSuchen(0), null);
});

test('F19 Strickbegriffe: Aufbau und Stichproben', function () {
  var gesehen = {};
  T.BEGRIFFE.forEach(function (b) {
    assert.ok(b.en && b.de && b.q, 'unvollstaendig: ' + JSON.stringify(b));
    assert.ok(b.gruppe >= 0 && b.gruppe < T.GRUPPEN.length, 'Gruppe: ' + b.en);
    assert.ok(/^[ESCQBUM]+$/.test(b.q), 'Herkunft: ' + b.en);
    (b.abk ? b.abk.split(',') : [b.en]).forEach(function (a) {
      var k = a.trim().toLowerCase();
      assert.ok(!gesehen[k], 'doppelt: ' + k);
      gesehen[k] = true;
    });
  });
  // jede Gruppe hat Eintraege
  T.GRUPPEN.forEach(function (g, i) {
    assert.ok(T.BEGRIFFE.some(function (b) { return b.gruppe === i; }), 'leere Gruppe ' + g);
  });
  function de(abk) {
    return T.begriffeSuchen(abk)[0].de;
  }
  // aus der Liste Englisch-Deutsch von "Stricken - Das Lexikon" (EMF)
  assert.strictEqual(de('k'), 'rechte Maschen stricken');
  assert.strictEqual(de('rnd'), 'Runde, Runden');
  assert.strictEqual(de('p'), 'linke Maschen stricken');
  assert.strictEqual(de('k2tog'), '2 Maschen rechts zusammenstricken');
  assert.strictEqual(de('p2tog'), '2 Maschen links zusammenstricken');
  assert.strictEqual(de('yo'), 'Umschlag');
  assert.strictEqual(de('M1'), 'Zunahme aus dem Querfaden');
  assert.strictEqual(de('CO'), 'anschlagen');
  assert.strictEqual(de('BO'), 'abketten');
  assert.strictEqual(de('St st'), 'glatt rechts');
  assert.strictEqual(de('dpn'), 'Nadelspiel');
  assert.strictEqual(de('psso'), 'abgehobene Masche überziehen');
  assert.strictEqual(de('pm'), 'Maschenmarkierer setzen');
  // Eintraege nach der Bedeutung beim Craft Yarn Council: Richtung des Abhebens,
  // verschraenkt, Zahl der Maschen
  assert.strictEqual(de('ssk'), '2 Maschen einzeln wie zum Rechtsstricken abheben, dann rechts verschränkt zusammenstricken');
  assert.strictEqual(de('SKP'), '1 Masche wie zum Rechtsstricken abheben, 1 Masche rechts stricken, die abgehobene Masche überziehen');
  assert.strictEqual(de('SK2P'), '1 Masche wie zum Rechtsstricken abheben, 2 Maschen rechts zusammenstricken, die abgehobene Masche überziehen');
  assert.strictEqual(de('S2KP2'), '2 Maschen zusammen wie zum Rechtsstricken abheben, 1 Masche rechts stricken, die 2 abgehobenen Maschen überziehen');
  assert.strictEqual(de('sm'), 'Maschenmarkierer abheben');
  assert.strictEqual(de('wyif'), 'mit dem Faden vor der Arbeit');
  assert.strictEqual(T.begriffeSuchen('k2tog')[0].zusatz, 'Die Abnahme neigt sich nach rechts.');
  assert.strictEqual(T.begriffeSuchen('ssk')[0].zusatz, 'Die Abnahme neigt sich nach links.');
  // kein Zusatz nennt ein Land als Herkunft eines Wortes ausser beim moss stitch (Stitch & Story)
  T.BEGRIFFE.forEach(function (b) {
    if (b.en !== 'moss stitch') assert.ok(!/britisch|amerikanisch/i.test(b.zusatz), 'Land im Zusatz: ' + b.en);
  });
});

test('F19 Strickbegriffe suchen', function () {
  assert.strictEqual(T.begriffeSuchen('').length, T.BEGRIFFE.length);
  assert.strictEqual(T.begriffeSuchen(null).length, T.BEGRIFFE.length);
  assert.strictEqual(T.begriffeSuchen('k2tog')[0].abk, 'k2tog');
  assert.strictEqual(T.begriffeSuchen('K2TOG')[0].abk, 'k2tog');
  // die genaue Abkuerzung steht vorn, auch wenn der Buchstabe in vielen Woertern steckt
  assert.strictEqual(T.begriffeSuchen('k')[0].abk, 'k');
  assert.strictEqual(T.begriffeSuchen('p')[0].abk, 'p');
  assert.strictEqual(T.begriffeSuchen('sts')[0].abk, 'st, sts');
  assert.strictEqual(T.begriffeSuchen('yfwd')[0].abk, 'yfwd');
  assert.strictEqual(T.begriffeSuchen('yf')[0].abk, 'yf');
  assert.strictEqual(T.begriffeSuchen('skpo')[0].abk, 'SKP, skpo');
  assert.strictEqual(T.begriffeSuchen('p2sso')[0].abk, 'p2sso');
  // Leerzeichen zaehlen beim genauen Treffer nicht
  assert.strictEqual(T.begriffeSuchen('k tbl')[0].abk, 'ktbl, k1tbl');
  assert.strictEqual(T.begriffeSuchen('K1  tbl')[0].abk, 'ktbl, k1tbl');
  assert.strictEqual(T.begriffeSuchen('k1tbl')[0].abk, 'ktbl, k1tbl');
  assert.strictEqual(T.begriffeSuchen('stst')[0].abk, 'St st');
  assert.strictEqual(T.begriffeSuchen('sl 1')[0].abk, 'sl');
  assert.strictEqual(T.begriffeSuchen('k 1')[0].abk, 'k');
  assert.strictEqual(T.begriffeSuchen('dpns')[0].abk, 'dpn, dpns');
  assert.strictEqual(T.begriffeSuchen('rnds')[0].abk, 'rnd, rnds');
  assert.strictEqual(T.begriffeSuchen('pu')[0].en, 'pick up stitches');
  // der englische Begriff selbst steht vorn: cast off heisst abketten, nicht anschlagen
  assert.strictEqual(T.begriffeSuchen('cast off')[0].en, 'cast off');
  assert.strictEqual(T.begriffeSuchen('cast off')[0].de, 'abketten');
  assert.strictEqual(T.begriffeSuchen('cast on')[0].de, 'anschlagen');
  assert.strictEqual(T.begriffeSuchen('gauge')[0].en, 'gauge');
  assert.strictEqual(T.begriffeSuchen('Purl')[0].abk, 'p');
  // Reihenfolge (Fund der Zweitpruefung, Runde 3): erst die genaue Abkuerzung,
  // dann der genaue englische Begriff, dann das genaue deutsche Wort; was nur
  // im Zusatz steht, kommt zuletzt
  assert.strictEqual(T.begriffeSuchen('slip')[0].abk, 'sl');
  assert.strictEqual(T.begriffeSuchen('knit')[0].abk, 'k');
  assert.strictEqual(T.begriffeSuchen('knit 1')[0].abk, 'k');
  assert.strictEqual(T.begriffeSuchen('slip 1')[0].abk, 'sl');
  assert.strictEqual(T.begriffeSuchen('rows')[0].en, 'row, rows');
  assert.strictEqual(T.begriffeSuchen('row 2')[0].en, 'row, rows');
  assert.strictEqual(T.begriffeSuchen('Masche')[0].abk, 'st, sts');
  assert.strictEqual(T.begriffeSuchen('Umschlag')[0].abk, 'yo');
  // Runde 4: steckt das Wort nur im Text, steht der kuerzeste deutsche Text vorn
  assert.strictEqual(T.begriffeSuchen('abheben')[0].abk, 'sl');
  assert.strictEqual(T.begriffeSuchen('überziehen')[0].abk, 'psso');
  assert.strictEqual(T.begriffeSuchen('Rechtsstricken')[0].abk, 'kwise');
  // die Felder werden einzeln durchsucht: "knit 2" trifft ssk nicht
  assert.deepStrictEqual(T.begriffeSuchen('knit 2').map(function (b) { return b.abk; }), ['k', 'k2tog', 'SK2P']);
  var ab = T.begriffeSuchen('abketten');
  assert.deepStrictEqual(ab.map(function (b) { return b.abk || b.en; }), ['BO', 'cast off', 'CO']);
  assert.strictEqual(ab[0].de, 'abketten');
  // jede Abkuerzung und jeder englische Begriff findet zuerst den eigenen Eintrag
  T.BEGRIFFE.forEach(function (b) {
    (b.abk + ',' + b.en).split(',').forEach(function (name) {
      name = name.trim();
      if (name === '') return;
      var erster = T.begriffeSuchen(name)[0];
      // seed stitch und moss stitch sind zwei Eintraege mit eigenem Namen; Abkuerzungen gehen vor
      assert.ok(erster === b || (erster.abk && erster.abk.toLowerCase().split(',').map(function (a) { return a.trim(); }).indexOf(name.toLowerCase()) >= 0),
        'Suche "' + name + '" zeigt zuerst ' + (erster.abk || erster.en));
    });
  });
  // mit Zahl: die Abkuerzung ohne Zahl steht vorn; M1 und k2tog sind eigene Abkuerzungen
  assert.strictEqual(T.begriffeSuchen('k1')[0].abk, 'k');
  assert.strictEqual(T.begriffeSuchen('p12')[0].abk, 'p');
  assert.strictEqual(T.begriffeSuchen('sl1')[0].abk, 'sl');
  assert.strictEqual(T.begriffeSuchen('m1')[0].abk, 'M1');
  assert.strictEqual(T.begriffeSuchen('pick up')[0].en, 'pick up stitches');
  assert.ok(T.begriffeSuchen('stocking').some(function (b) { return b.abk === 'St st'; }));
  // Suche im deutschen und im englischen Text
  assert.ok(T.begriffeSuchen('Umschlag').some(function (b) { return b.abk === 'yo'; }));
  assert.ok(T.begriffeSuchen('gauge').some(function (b) { return b.de === 'Maschenprobe'; }));
  assert.ok(T.begriffeSuchen('tension').some(function (b) { return b.en === 'gauge'; }));
  assert.ok(T.begriffeSuchen('cast off').some(function (b) { return b.abk === 'BO'; }));
  assert.deepStrictEqual(T.begriffeSuchen('xyzxyz'), []);
});

// ------------------------------------------------------- E Einheiten

test('F17 Zentimeter und Zoll', function () {
  // 10 cm = 3,937007... Zoll; auf Achtel: 31,496 -> 31 Achtel = 3 7/8
  nahe(R.cmInZoll(10), 3.937007874015748);
  assert.deepStrictEqual(R.zollInAchteln(R.cmInZoll(10)), { ganz: 3, achtel: 7 });
  assert.strictEqual(R.zollText(R.cmInZoll(10)), '3 7/8');
  assert.strictEqual(R.zollText(R.cmInZoll(2.54)), '1');
  assert.strictEqual(R.zollText(0.25), '1/4');
  assert.strictEqual(R.zollText(0.01), '0');
  // 1 3/8 Zoll = 3,4925 cm; 12 7/8 Zoll = 32,7025 cm
  nahe(R.zollInCm(1 + 3 / 8), 3.4925);
  nahe(R.zollInCm(12 + 7 / 8), 32.7025);
  assert.strictEqual(R.achtelText(0), '');
  assert.strictEqual(R.achtelText(2), '1/4');
  assert.strictEqual(R.achtelText(4), '1/2');
  assert.strictEqual(R.achtelText(6), '3/4');
  assert.strictEqual(R.achtelText(5), '5/8');
});

test('F18 Garnlaenge und Gewicht', function () {
  nahe(R.yardsInMeter(100), 91.44);
  nahe(R.meterInYards(100), 109.36132983377078);
  nahe(R.unzenInGramm(1), 28.349523125);
  nahe(R.grammInUnzen(50), 1.7636980974790206);
});

// ------------------------------------------------------- Speicherformat

test('Speicher: leere und kaputte Daten ergeben ein leeres Format 1', function () {
  [undefined, null, '', 'kaputt{', 'null', '[1,2]', '42'].forEach(function (t) {
    var d = S.ausText(t);
    assert.strictEqual(d.format, 1, String(t));
    assert.deepStrictEqual(d.maschenprobe, { maschen: '', reihen: '', bezug: '10cm' });
    assert.deepStrictEqual(d.eingaben, {});
  });
});

test('Speicher: Format 1 wird unveraendert gelesen und geschrieben', function () {
  var daten = {
    format: 1,
    maschenprobe: { maschen: '22,5', reihen: '30', bezug: '4zoll' },
    eingaben: { 'in-reihe': { maschen: '40', anzahl: '5', art: 'zu', form: 'flach' }, groesse: { liste: [{ name: 'S', maschen: '200' }] } }
  };
  var text = S.inText(daten);
  assert.deepStrictEqual(S.ausText(text), daten);
  assert.strictEqual(S.inText(S.ausText(text)), text);
});

test('Speicher: fehlende Teile werden ergaenzt, unbekannte Felder bleiben', function () {
  var d = S.ausText(JSON.stringify({ format: 1, maschenprobe: { maschen: 5, bezug: 'meter' }, projekte: [1] }));
  assert.deepStrictEqual(d.maschenprobe, { maschen: '', reihen: '', bezug: '10cm' });
  assert.deepStrictEqual(d.eingaben, {});
  assert.deepStrictEqual(d.projekte, [1]);
  // Daten ohne Formatnummer gelten als Format 1
  d = S.ausText(JSON.stringify({ maschenprobe: { maschen: '20', reihen: '28', bezug: '10cm' } }));
  assert.strictEqual(d.format, 1);
  assert.strictEqual(d.maschenprobe.maschen, '20');
});

test('Speicher: Daten einer neueren Fassung gehen nicht verloren', function () {
  var neu = { format: 2, maschenprobe: { maschen: '20', reihen: '28', bezug: '10cm' }, eingaben: {}, projekte: [{ name: 'Pulli' }] };
  var d = S.ausText(JSON.stringify(neu));
  assert.strictEqual(d.format, 2);
  assert.deepStrictEqual(d.projekte, [{ name: 'Pulli' }]);
});

// ----------------------------------------------------------- Auslieferung

function lies(datei) {
  return fs.readFileSync(path.join(WURZEL, datei), 'utf8');
}
// Alle Dateien, die zur App gehoeren (ohne Tests, Hilfsdateien, Offline-Datei).
function appDateien() {
  var aus = [];
  (function gehe(ordner) {
    fs.readdirSync(path.join(WURZEL, ordner)).forEach(function (name) {
      var rel = ordner ? ordner + '/' + name : name;
      if (name.charAt(0) === '.' || rel === 'tests' || rel === 'werkzeug' || rel === 'README.md' || rel === 'sw.js') return;
      if (fs.statSync(path.join(WURZEL, rel)).isDirectory()) gehe(rel);
      else aus.push(rel);
    });
  })('');
  return aus.sort();
}

test('Auslieferung: Offline-Datei kennt genau alle Dateien der App', function () {
  var sw = lies('sw.js');
  var m = sw.match(/var DATEIEN = \[([\s\S]*?)\];/);
  assert.ok(m, 'Liste DATEIEN in sw.js nicht gefunden');
  var liste = m[1].match(/'[^']*'/g).map(function (s) { return s.slice(1, -1); });
  assert.ok(liste.indexOf('./') >= 0, 'Startseite ./ fehlt');
  var ohneStart = liste.filter(function (d) { return d !== './'; }).sort();
  assert.deepStrictEqual(ohneStart, appDateien());
});

test('Auslieferung: Fassungsnummer in App und Offline-Datei gleich', function () {
  var app = lies('app.js').match(/var FASSUNG = '([^']+)';/);
  var sw = lies('sw.js').match(/var FASSUNG = '([^']+)';/);
  assert.ok(app && sw, 'FASSUNG nicht gefunden');
  assert.strictEqual(app[1], sw[1]);
});

test('Auslieferung: keine fremden Server, nur relative Pfade', function () {
  appDateien().concat(['sw.js']).forEach(function (datei) {
    if (/\.png$/.test(datei)) return;
    var text = lies(datei);
    // Die einzige erlaubte Adresse ist der Namensraum von SVG.
    var ohneSvg = text.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '');
    assert.ok(!/https?:\/\//.test(ohneSvg), datei + ' enthaelt eine Webadresse');
    assert.ok(!/(src|href)="\//.test(text), datei + ' enthaelt einen absoluten Pfad');
    assert.ok(!/url\(\s*['"]?\//.test(text), datei + ' enthaelt einen absoluten Pfad in url()');
  });
  var manifest = JSON.parse(lies('manifest.webmanifest'));
  assert.strictEqual(manifest.start_url, './');
  assert.strictEqual(manifest.scope, './');
  manifest.icons.forEach(function (i) {
    assert.ok(i.src.charAt(0) !== '/', 'Symbolpfad absolut: ' + i.src);
    assert.ok(fs.existsSync(path.join(WURZEL, i.src)), 'Symbol fehlt: ' + i.src);
  });
});

console.log(bestanden + ' Tests bestanden, ' + fehlgeschlagen + ' fehlgeschlagen.');
process.exit(fehlgeschlagen ? 1 : 0);
