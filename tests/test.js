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
