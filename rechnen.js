/*
 * rechnen.js - alle Rechenfunktionen der Strick-App, ohne Oberflaeche.
 * Wird im Browser als <script> geladen (window.Rechnen) und im Testskript
 * mit require() (module.exports).
 *
 * Grundsatz: gerechnet wird mit ungerundeten Werten. Gerundet wird erst
 * am Ende, und vor jedem Runden wird auf 9 Nachkommastellen geglaettet
 * (siehe claude/01_Funktionsumfang.md, Abschnitt "Runden").
 */
(function (root) {
  'use strict';

  // Feste Faktoren (01_Funktionsumfang.md, "Begriffe und feste Faktoren")
  var ZOLL_CM = 2.54;
  var VIER_ZOLL_CM = 10.16;
  var YARD_M = 0.9144;
  var UNZE_G = 28.349523125;

  // ---------------------------------------------------------------- Runden

  function glaetten(x) {
    return Number(x.toFixed(9));
  }
  function runden(x) {
    return Math.round(glaetten(x));
  }
  function aufrunden(x) {
    return Math.ceil(glaetten(x));
  }
  function abrunden(x) {
    return Math.floor(glaetten(x));
  }

  // ------------------------------------------------- Eingabe und Anzeige

  // Liest eine Zahl, wie sie getippt wurde. Komma und Punkt gelten beide
  // als Dezimaltrennzeichen. Leer oder ungueltig ergibt null.
  function zahlLesen(text) {
    if (text === null || text === undefined) return null;
    var t = String(text).trim().replace(',', '.');
    if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
    return Number(t);
  }

  // Ganze Zahl ohne Vorzeichen; sonst null.
  function ganzLesen(text) {
    if (text === null || text === undefined) return null;
    var t = String(text).trim();
    if (!/^\d+$/.test(t)) return null;
    return Number(t);
  }

  // Zahl fuer die Anzeige: deutsches Komma, hoechstens `stellen`
  // Nachkommastellen, ohne Nullen am Ende.
  function zahlZeigen(x, stellen) {
    if (stellen === undefined) stellen = 1;
    var f = Math.pow(10, stellen);
    var r = Math.round(glaetten(glaetten(x) * f)) / f;
    var s = r.toFixed(stellen);
    if (stellen > 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (s === '-0') s = '0';
    return s.replace('.', ',');
  }

  // ------------------------------------------------------ A Maschenprobe

  // F6: Wert auf 4 Zoll in Wert auf 10 cm und zurueck.
  function vierZollInZehnCm(wert) {
    return wert * 10 / VIER_ZOLL_CM;
  }
  function zehnCmInVierZoll(wert) {
    return wert * VIER_ZOLL_CM / 10;
  }
  // Wert einer Maschenprobe auf 10 cm, egal wie sie angegeben ist.
  function aufZehnCm(wert, bezug) {
    return bezug === '4zoll' ? vierZollInZehnCm(wert) : wert;
  }

  // Die eigene Maschenprobe auf 10 cm, wie sie gespeichert ist:
  // mp = { maschen: Text, reihen: Text, bezug, genau? }.
  // genau haelt die ungerundeten Werte aus F1 (auf 10 cm) fest, solange der
  // Text im Feld noch der uebernommene ist und die Probe auf 10 cm gilt
  // (gerechnet wird ungerundet).
  function probeWerte(mp) {
    function wert(feld) {
      var g = mp.genau && mp.genau[feld];
      if (g && g.text === mp[feld] && g.wert > 0 && mp.bezug !== '4zoll') return g.wert;
      var z = zahlLesen(mp[feld]);
      return z > 0 ? aufZehnCm(z, mp.bezug) : null;
    }
    return { m10: wert('maschen'), r10: wert('reihen') };
  }

  // F1: Maschenprobe ausmessen.
  // Gibt M10 und R10 zurueck; was nicht berechnet werden kann, ist null.
  function maschenprobeAusmessen(maschen, breiteCm, reihen, hoeheCm) {
    return {
      m10: (maschen > 0 && breiteCm > 0) ? maschen / breiteCm * 10 : null,
      r10: (reihen > 0 && hoeheCm > 0) ? reihen / hoeheCm * 10 : null
    };
  }

  // Rundet einen Rohwert auf die naechste Zahl der Form k * teilbar + rand.
  // Bei Gleichstand wird aufgerundet. Liefert auch die andere Nachbarzahl,
  // falls der Rohwert nicht genau getroffen wird.
  function aufRasterRunden(roh, teilbar, rand) {
    var n = teilbar > 0 ? teilbar : 1;
    var r = rand > 0 ? rand : 0;
    var q = (roh - r) / n;
    var k = Math.max(runden(q), 0);
    var unten = Math.max(abrunden(q), 0);
    var oben = Math.max(aufrunden(q), 0);
    var andere = null;
    if (unten !== oben) andere = (k === oben ? unten : oben) * n + r;
    return { zahl: k * n + r, andere: andere };
  }

  // F2: Mass in Maschen und Reihen.
  // e: { m10, r10, breite, laenge, teilbar, rand } (fehlende Werte: null)
  function massInMaschen(e) {
    var erg = { maschen: null, reihen: null };
    if (e.m10 > 0 && e.breite > 0) {
      var rohM = e.breite * e.m10 / 10;
      var m = aufRasterRunden(rohM, e.teilbar, e.rand);
      erg.maschen = {
        roh: rohM,
        zahl: m.zahl,
        mass: m.zahl / e.m10 * 10,
        andere: m.andere,
        andereMass: m.andere === null ? null : m.andere / e.m10 * 10
      };
    }
    if (e.r10 > 0 && e.laenge > 0) {
      var rohR = e.laenge * e.r10 / 10;
      var rz = runden(rohR);
      erg.reihen = { roh: rohR, zahl: rz, mass: rz / e.r10 * 10 };
    }
    return erg;
  }

  // F3: Maschen und Reihen in Mass (cm).
  function maschenInMass(e) {
    return {
      breite: (e.m10 > 0 && e.maschen > 0) ? e.maschen / e.m10 * 10 : null,
      laenge: (e.r10 > 0 && e.reihen > 0) ? e.reihen / e.r10 * 10 : null
    };
  }

  // F4: Zahl aus der Anleitung auf die eigene Maschenprobe umrechnen.
  // anleitung10 und eigen10: Maschen (oder Reihen) je 10 cm.
  function anleitungUmrechnen(zahl, anleitung10, eigen10) {
    if (!(zahl > 0 && anleitung10 > 0 && eigen10 > 0)) return null;
    var roh = zahl * eigen10 / anleitung10;
    var gerundet = runden(roh);
    return {
      roh: roh,
      zahl: gerundet,
      massAnleitung: zahl / anleitung10 * 10,
      massEigen: gerundet / eigen10 * 10
    };
  }

  // F5: Breite je Groesse mit der eigenen Maschenprobe.
  // groessen: [{ name, maschen }]; wunsch: Wunschbreite in cm oder null.
  // Bewusst ohne Empfehlung (Offene Fachfrage 1 in 01).
  function groessenBreite(m10, groessen, wunsch) {
    if (!(m10 > 0)) return [];
    var liste = [];
    for (var i = 0; i < groessen.length; i++) {
      var g = groessen[i];
      if (!(g.maschen > 0)) continue;
      var breite = g.maschen / m10 * 10;
      liste.push({
        name: g.name,
        maschen: g.maschen,
        breite: breite,
        unterschied: wunsch > 0 ? breite - wunsch : null
      });
    }
    return liste;
  }

  // ------------------------------------------ B Zunahmen und Abnahmen

  // F7: Zu- oder Abnahmen gleichmaessig in einer Reihe oder Runde verteilen.
  // e: { maschen, anzahl, art: 'zu'|'ab', form: 'flach'|'rund' }
  // Zunahme = 1 neue Masche zwischen zwei Maschen (verbraucht keine Masche).
  // Abnahme = 2 Maschen zusammenstricken (verbraucht 2 Maschen).
  // Ergebnis: { abschnitte: [ Maschen vor jeder Zu-/Abnahme ], ende, ergebnis,
  //   amRand: true, wenn flach eine Abnahme am Rand liegen muss }
  //   oder { fehler: 'zuVieleZunahmen' | 'zuVieleZunahmenFlach' | 'zuVieleAbnahmen' }.
  function inReiheVerteilen(e) {
    var M = e.maschen, n = e.anzahl;
    if (!(M >= 1 && n >= 1)) return null;
    var ab = e.art === 'ab';
    var flach = e.form !== 'rund';
    // flach liegen zwischen M Maschen nur M - 1 Luecken ohne Rand
    if (!ab && flach && n >= M) return { fehler: 'zuVieleZunahmenFlach' };
    if (!ab && n > M) return { fehler: 'zuVieleZunahmen' };
    if (ab && 2 * n > M) return { fehler: 'zuVieleAbnahmen' };
    var abschnitte = [];
    var ende, i, vorher;
    if (e.form === 'rund') {
      // Abschnitt i endet nach Masche abrunden((i+1) * M / n);
      // die Zu- oder Abnahme liegt am Ende jedes Abschnitts.
      vorher = 0;
      for (i = 0; i < n; i++) {
        var grenze = abrunden((i + 1) * M / n);
        var laenge = grenze - vorher;
        abschnitte.push(ab ? laenge - 2 : laenge);
        vorher = grenze;
      }
      ende = M - vorher; // ist 0
    } else if (!ab) {
      // flach: Zunahme i liegt in der Mitte von Abschnitt i, also nach
      // Masche runden((i + 0.5) * M / n). Am Rand liegt keine Zunahme.
      vorher = 0;
      for (i = 0; i < n; i++) {
        var nach = runden((i + 0.5) * M / n);
        abschnitte.push(nach - vorher);
        vorher = nach;
      }
      ende = M - vorher;
    } else {
      // flach, Abnahmen: die 2 zusammengestrickten Maschen liegen in der
      // Mitte von Abschnitt i; die erste davon ist Masche
      // runden((i + 0.5) * M / n - 1) + 1.
      vorher = 0;
      for (i = 0; i < n; i++) {
        var start = runden((i + 0.5) * M / n - 1);
        abschnitte.push(start - vorher);
        vorher = start + 2;
      }
      ende = M - vorher;
      // Bei sehr vielen Abnahmen (mehr als ein Drittel der Maschen) faellt
      // die Mitte eines Randabschnitts auf den Rand. Dann bekommt der Rand
      // 1 Masche aus dem naechstgelegenen Abschnitt in der Mitte; dort
      // liegen danach zwei Abnahmen direkt nebeneinander.
      if (abschnitte[0] === 0) {
        var l = randSpender(abschnitte, 1, n - 1, 1);
        if (l > 0) { abschnitte[l]--; abschnitte[0]++; }
        else if (ende >= 2) { ende--; abschnitte[0]++; }
      }
      if (ende === 0) {
        var r = randSpender(abschnitte, n - 1, 1, -1);
        if (r > 0) { abschnitte[r]--; ende++; }
        else if (abschnitte[0] >= 2) { abschnitte[0]--; ende++; }
      }
    }
    return {
      abschnitte: abschnitte,
      ende: ende,
      ergebnis: ab ? M - n : M + n,
      amRand: flach && (abschnitte[0] === 0 || ende === 0)
    };
  }

  // Index des Abschnitts in der Mitte (von `von` bis `bis`), der am naechsten
  // am Rand liegt und mindestens 1 Masche hat; sonst -1.
  function randSpender(abschnitte, von, bis, schritt) {
    for (var i = von; schritt > 0 ? i <= bis : i >= bis; i += schritt) {
      if (abschnitte[i] > 0) return i;
    }
    return -1;
  }

  // Gleiche Abschnitte hintereinander zu { mal, stricken } zusammenziehen.
  function gleicheZusammenziehen(liste) {
    var aus = [];
    for (var i = 0; i < liste.length; i++) {
      var s = liste[i];
      if (aus.length && aus[aus.length - 1].stricken === s) aus[aus.length - 1].mal++;
      else aus.push({ mal: 1, stricken: s });
    }
    return aus;
  }

  // Fasst die Abschnitte aus inReiheVerteilen zu einer Anweisung zusammen.
  // Gesucht wird eine Folge, die sich von vorn (oder ab dem zweiten
  // Abschnitt, wie flach gestrickt) mindestens 2-mal wiederholt; danach
  // darf ein Rest kuerzer als die Folge stehen. Sonst werden nur gleiche
  // Abschnitte hintereinander zusammengezogen.
  // Ergebnis: Liste von Schritten { mal, stricken } oder { mal, folge: [...] }.
  function anweisungZusammenfassen(abschnitte) {
    var gefunden = null;
    for (var kopf = 0; kopf <= 1 && !gefunden; kopf++) {
      var rest = abschnitte.slice(kopf);
      for (var p = 1; p <= Math.floor(rest.length / 2) && !gefunden; p++) {
        var k = 1;
        while ((k + 1) * p <= rest.length && gleicheFolge(rest, k * p, p)) k++;
        if (k >= 2 && rest.length - k * p < p) gefunden = { kopf: kopf, p: p, k: k };
      }
    }
    if (!gefunden) return gleicheZusammenziehen(abschnitte);
    var schritte = gleicheZusammenziehen(abschnitte.slice(0, gefunden.kopf));
    var folge = gleicheZusammenziehen(abschnitte.slice(gefunden.kopf, gefunden.kopf + gefunden.p));
    if (folge.length === 1) schritte.push({ mal: folge[0].mal * gefunden.k, stricken: folge[0].stricken });
    else schritte.push({ mal: gefunden.k, folge: folge });
    var schluss = gleicheZusammenziehen(abschnitte.slice(gefunden.kopf + gefunden.k * gefunden.p));
    // einfache Schritte mit gleicher Maschenzahl hintereinander zusammenziehen
    var alle = schritte.concat(schluss), aus = [];
    for (var i = 0; i < alle.length; i++) {
      var vor = aus[aus.length - 1];
      if (vor && !vor.folge && !alle[i].folge && vor.stricken === alle[i].stricken) vor.mal += alle[i].mal;
      else aus.push(alle[i]);
    }
    return aus;
  }

  // Ist liste[ab .. ab+p) gleich liste[0 .. p)?
  function gleicheFolge(liste, ab, p) {
    for (var i = 0; i < p; i++) if (liste[ab + i] !== liste[i]) return false;
    return true;
  }

  // Text eines Schritts, z. B. "8 Maschen stricken, 1 Masche zunehmen".
  function schrittText(stricken, art) {
    var aktion = art === 'ab' ? '2 Maschen zusammenstricken' : '1 Masche zunehmen';
    if (stricken === 0) return aktion;
    return maschenWort(stricken) + ' stricken, ' + aktion;
  }
  function maschenWort(z) {
    return z + (z === 1 ? ' Masche' : ' Maschen');
  }

  // Anweisung in Worten als Liste von Zeilen { text, unter: [...] }.
  function anweisungText(verteilung, art) {
    var schritte = anweisungZusammenfassen(verteilung.abschnitte);
    var zeilen = [];
    for (var i = 0; i < schritte.length; i++) {
      var s = schritte[i];
      if (s.folge) {
        var unter = [];
        for (var k = 0; k < s.folge.length; k++) {
          var f = s.folge[k];
          unter.push({ text: (f.mal > 1 ? f.mal + '-mal: ' : '') + schrittText(f.stricken, art) });
        }
        zeilen.push({ text: s.mal + '-mal diese Folge:', unter: unter });
      } else {
        zeilen.push({ text: (s.mal > 1 ? s.mal + '-mal: ' : '') + schrittText(s.stricken, art) });
      }
    }
    if (verteilung.ende > 0) {
      zeilen.push({ text: 'Zum Schluss ' + maschenWort(verteilung.ende) + ' stricken' });
    }
    return zeilen;
  }

  // Zaehlt nach, wie viele Maschen die Anweisung verbraucht und ergibt.
  function anweisungNachzaehlen(verteilung, art) {
    var verbraucht = 0, neu = 0;
    for (var i = 0; i < verteilung.abschnitte.length; i++) {
      verbraucht += verteilung.abschnitte[i] + (art === 'ab' ? 2 : 0);
      neu += verteilung.abschnitte[i] + 1;
    }
    verbraucht += verteilung.ende;
    neu += verteilung.ende;
    return { verbraucht: verbraucht, ergibt: neu };
  }

  // Verfuegbare Reihen aus einer Laenge in cm (abgerundet: es soll nicht
  // laenger werden als die Laenge).
  function reihenAusCm(cm, r10) {
    if (!(cm > 0 && r10 > 0)) return null;
    return abrunden(cm * r10 / 10);
  }

  // F8: Zu- oder Abnahmen ueber eine Laenge verteilen.
  // e: { anfang, ziel, reihen, jeReihe, form: 'flach'|'rund' }
  // Flach liegen alle Zu-/Abnahmen auf derselben Seite: Abstaende gerade.
  function ueberLaengeVerteilen(e) {
    var anfang = e.anfang, ziel = e.ziel, R = e.reihen, je = e.jeReihe;
    if (!(anfang >= 1 && ziel >= 1 && R >= 1 && je >= 1)) return null;
    var diff = Math.abs(ziel - anfang);
    var art = ziel > anfang ? 'zu' : 'ab';
    if (diff === 0) return { fehler: 'keinUnterschied' };
    if (diff % je !== 0) {
      var richtung = ziel > anfang ? 1 : -1;
      var naechste = [];
      var weniger = Math.floor(diff / je) * je;
      var mehr = Math.ceil(diff / je) * je;
      if (weniger > 0) naechste.push(anfang + richtung * weniger);
      if (art === 'zu' || anfang - mehr >= 1) naechste.push(anfang + richtung * mehr);
      if (!naechste.length) return { fehler: 'keineAbnahmeMoeglich' };
      return { fehler: 'nichtTeilbar', naechste: naechste };
    }
    var n = diff / je;
    var schritt = e.form === 'flach' ? 2 : 1;
    if (n * schritt > R) {
      return { fehler: 'reihenReichenNicht', mindestReihen: n * schritt, anzahl: n };
    }
    // kleinerer Abstand a: groesster erlaubter Abstand mit n * a <= R
    var a = abrunden(R / (n * schritt)) * schritt;
    var b = a + schritt;
    var malB = abrunden((R - n * a) / schritt);
    var malA = n - malB;
    var genutzt = malA * a + malB * b;
    return {
      art: art,
      anzahl: n,
      jeReihe: je,
      kurz: { abstand: a, mal: malA },
      lang: { abstand: b, mal: malB },
      genutzt: genutzt,
      rest: R - genutzt,
      // Dieselbe Strecke mit nur einem Abstand: alle n Zu- oder Abnahmen im
      // kleineren Abstand, die uebrigen Reihen bleiben am Ende glatt.
      einheitlich: { abstand: a, mal: n, genutzt: n * a, rest: R - n * a },
      ergebnis: ziel
    };
  }

  // ------------------------------------------------------------ D Garn

  // Lauflaenge in Metern je Gramm aus "so viele Meter auf so viele Gramm".
  function meterJeGramm(meter, gramm) {
    if (!(meter > 0 && gramm > 0)) return null;
    return meter / gramm;
  }

  // F11: Lauflaenge umrechnen.
  // e: { laenge, lEinheit: 'm'|'yd', gewicht, gEinheit: 'g'|'oz' }
  function lauflaengeUmrechnen(e) {
    if (!(e.laenge > 0 && e.gewicht > 0)) return null;
    var meter = e.lEinheit === 'yd' ? e.laenge * YARD_M : e.laenge;
    var gramm = e.gEinheit === 'oz' ? e.gewicht * UNZE_G : e.gewicht;
    var mJeG = meter / gramm;
    return {
      mJeG: mJeG,
      m50: mJeG * 50,
      m100: mJeG * 100,
      yd50: mJeG * 50 / YARD_M,
      yd100: mJeG * 100 / YARD_M,
      ydJeUnze: mJeG * UNZE_G / YARD_M
    };
  }

  // F13: Garn ersetzen. Alle Laengen in Metern, Gewichte in Gramm.
  // e: { knaeuel, meterJeKnaeuel, gewichtJeKnaeuel }  Garn der Anleitung
  //    oder { gesamtMeter } statt Knaeuel und Laenge je Knaeuel,
  //    { ersatzMeter, ersatzGewicht }  je Knaeuel des eigenen Garns.
  // Die Knaeuel werden aufgerundet (Lion Brand: "do not round down").
  function garnErsetzen(e) {
    var gesamt = null;
    if (e.gesamtMeter > 0) gesamt = e.gesamtMeter;
    else if (e.knaeuel > 0 && e.meterJeKnaeuel > 0) gesamt = e.knaeuel * e.meterJeKnaeuel;
    if (!(gesamt > 0 && e.ersatzMeter > 0)) return null;
    var roh = gesamt / e.ersatzMeter;
    var zahl = aufrunden(roh);
    var erg = {
      gesamtMeter: gesamt,
      roh: roh,
      knaeuel: zahl,
      meter: zahl * e.ersatzMeter,
      gramm: e.ersatzGewicht > 0 ? zahl * e.ersatzGewicht : null,
      l100Anleitung: null,
      l100Ersatz: e.ersatzGewicht > 0 ? e.ersatzMeter / e.ersatzGewicht * 100 : null,
      unterschiedProzent: null
    };
    if (!(e.gesamtMeter > 0) && e.meterJeKnaeuel > 0 && e.gewichtJeKnaeuel > 0) {
      erg.l100Anleitung = e.meterJeKnaeuel / e.gewichtJeKnaeuel * 100;
    }
    if (erg.l100Anleitung !== null && erg.l100Ersatz !== null) {
      erg.unterschiedProzent = (erg.l100Ersatz - erg.l100Anleitung) / erg.l100Anleitung * 100;
    }
    return erg;
  }

  // F14: mehrere Faeden zusammen verstricken.
  // lauflaengen: Liste in Metern je Gramm (oder alle in derselben Einheit).
  // Gemeinsame Lauflaenge = 1 / (1/L1 + 1/L2 + ...).
  function faedenZusammen(lauflaengen) {
    var summe = 0, anzahl = 0;
    for (var i = 0; i < lauflaengen.length; i++) {
      if (!(lauflaengen[i] > 0)) continue;
      summe += 1 / lauflaengen[i];
      anzahl++;
    }
    if (anzahl < 2) return null;
    return 1 / summe;
  }

  // F15: Wie viele Meter hat der Rest?
  function restMeter(gramm, mJeG) {
    if (!(gramm > 0 && mJeG > 0)) return null;
    return gramm * mJeG;
  }

  // F15: Fuer wie viele Reihen reicht der Rest?
  // e: { vorher, nachher, reihen }: Gewicht des Knaeuels vor und nach
  // `reihen` gestrickten Reihen. Der Rest ist das Gewicht nachher.
  // Ergebnis: { jeReihe, roh, reihen } oder { fehler: 'nichtLeichter' }.
  function reihenAusRest(e) {
    if (typeof e.nachher !== 'number') return null;
    if (!(e.vorher > 0 && e.nachher >= 0 && e.reihen >= 1)) return null;
    // Die Differenz der beiden getippten Gewichte wird geglaettet, bevor
    // durch sie geteilt wird: 64,2 - 64,1 ergibt als Gleitkommazahl
    // 0,10000000000000853, und bei grossen Ergebnissen kippt die Reihenzahl
    // sonst um 1 (Fund der Zweitpruefung in Chat 2).
    var verbraucht = glaetten(e.vorher - e.nachher);
    if (!(verbraucht > 0)) return { fehler: 'nichtLeichter' };
    var roh = e.nachher * e.reihen / verbraucht;
    return { jeReihe: verbraucht / e.reihen, roh: roh, reihen: abrunden(roh) };
  }

  // F16: Garnbedarf fuer eine Flaeche aus einem gewogenen Probestueck.
  // e: { probeGewicht, probeBreite, probeHoehe, breite, laenge,
  //      mJeG (wahlweise), gewichtJeKnaeuel (wahlweise) }
  function garnbedarfFlaeche(e) {
    if (!(e.probeGewicht > 0 && e.probeBreite > 0 && e.probeHoehe > 0 && e.breite > 0 && e.laenge > 0)) return null;
    var gJeCm2 = e.probeGewicht / (e.probeBreite * e.probeHoehe);
    var gramm = e.breite * e.laenge * gJeCm2;
    var erg = { gJeCm2: gJeCm2, gramm: gramm, meter: null, knaeuelRoh: null, knaeuel: null };
    if (e.mJeG > 0) erg.meter = gramm * e.mJeG;
    if (e.gewichtJeKnaeuel > 0) {
      erg.knaeuelRoh = gramm / e.gewichtJeKnaeuel;
      erg.knaeuel = aufrunden(erg.knaeuelRoh);
    }
    return erg;
  }

  // ------------------------------------------------------- E Einheiten

  // F17: Laenge
  function zollInCm(zoll) {
    return zoll * ZOLL_CM;
  }
  function cmInZoll(cm) {
    return cm / ZOLL_CM;
  }
  // Zoll auf Achtel gerundet: { ganz, achtel } mit achtel 0..7
  function zollInAchteln(zoll) {
    var gesamt = runden(zoll * 8);
    return { ganz: Math.floor(gesamt / 8), achtel: gesamt % 8 };
  }
  // Bruchtext fuer Achtel, gekuerzt: 2 -> "1/4"
  function achtelText(achtel) {
    if (!achtel) return '';
    var z = achtel, nenner = 8;
    while (z % 2 === 0) { z /= 2; nenner /= 2; }
    return z + '/' + nenner;
  }
  function zollText(zoll) {
    var a = zollInAchteln(zoll);
    var bruch = achtelText(a.achtel);
    if (a.ganz === 0 && bruch) return bruch;
    return a.ganz + (bruch ? ' ' + bruch : '');
  }

  // F18: Garnlaenge und Gewicht
  function yardsInMeter(y) { return y * YARD_M; }
  function meterInYards(m) { return m / YARD_M; }
  function unzenInGramm(u) { return u * UNZE_G; }
  function grammInUnzen(g) { return g / UNZE_G; }

  var api = {
    ZOLL_CM: ZOLL_CM,
    VIER_ZOLL_CM: VIER_ZOLL_CM,
    YARD_M: YARD_M,
    UNZE_G: UNZE_G,
    glaetten: glaetten,
    runden: runden,
    aufrunden: aufrunden,
    abrunden: abrunden,
    zahlLesen: zahlLesen,
    ganzLesen: ganzLesen,
    zahlZeigen: zahlZeigen,
    vierZollInZehnCm: vierZollInZehnCm,
    zehnCmInVierZoll: zehnCmInVierZoll,
    aufZehnCm: aufZehnCm,
    probeWerte: probeWerte,
    maschenprobeAusmessen: maschenprobeAusmessen,
    aufRasterRunden: aufRasterRunden,
    massInMaschen: massInMaschen,
    maschenInMass: maschenInMass,
    anleitungUmrechnen: anleitungUmrechnen,
    groessenBreite: groessenBreite,
    inReiheVerteilen: inReiheVerteilen,
    anweisungZusammenfassen: anweisungZusammenfassen,
    anweisungText: anweisungText,
    anweisungNachzaehlen: anweisungNachzaehlen,
    maschenWort: maschenWort,
    reihenAusCm: reihenAusCm,
    ueberLaengeVerteilen: ueberLaengeVerteilen,
    meterJeGramm: meterJeGramm,
    lauflaengeUmrechnen: lauflaengeUmrechnen,
    garnErsetzen: garnErsetzen,
    faedenZusammen: faedenZusammen,
    restMeter: restMeter,
    reihenAusRest: reihenAusRest,
    garnbedarfFlaeche: garnbedarfFlaeche,
    zollInCm: zollInCm,
    cmInZoll: cmInZoll,
    zollInAchteln: zollInAchteln,
    achtelText: achtelText,
    zollText: zollText,
    yardsInMeter: yardsInMeter,
    meterInYards: meterInYards,
    unzenInGramm: unzenInGramm,
    grammInUnzen: grammInUnzen
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rechnen = api;
})(this);
