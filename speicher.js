/*
 * speicher.js - Speicherformat der Strick-App.
 *
 * Gespeichert wird nur auf dem Geraet (localStorage), unter einem Schluessel.
 * Das Format traegt eine Versionsnummer (format). Aendert sich das Format,
 * wandelt umwandeln() alte Daten beim Start um; vorhandene Daten duerfen
 * dabei nie verloren gehen. Unbekannte Felder (etwa aus einer neueren
 * Fassung) bleiben erhalten.
 *
 * Format 1 (Version 1 der App, Entscheidung E7): nur Komfortdaten.
 * {
 *   format: 1,
 *   maschenprobe: { maschen: "22", reihen: "30", bezug: "10cm" | "4zoll",
 *                   genau: { maschen: { text, wert }, reihen: { text, wert } } (wahlweise) },
 *   eingaben: { <rechner>: { <feld>: "getippter Text" | [Liste] } }
 * }
 * Alle Werte werden so gespeichert, wie sie getippt wurden (Text).
 */
(function (root) {
  'use strict';

  var SCHLUESSEL = 'strick-app';
  var FORMAT = 1;

  function leer() {
    return {
      format: FORMAT,
      maschenprobe: { maschen: '', reihen: '', bezug: '10cm' },
      eingaben: {}
    };
  }

  function istObjekt(x) {
    return x !== null && typeof x === 'object' && !Array.isArray(x);
  }

  // Bringt beliebige gelesene Daten in das aktuelle Format.
  function umwandeln(daten) {
    if (!istObjekt(daten)) return leer();
    // Format 1 ist das erste Format. Spaetere Umwandlungen kommen hier
    // dazu, jeweils von Format n auf n + 1, zum Beispiel:
    // if (daten.format === 1) { ...; daten.format = 2; }
    if (typeof daten.format !== 'number') daten.format = FORMAT;
    if (!istObjekt(daten.maschenprobe)) daten.maschenprobe = leer().maschenprobe;
    var mp = daten.maschenprobe;
    if (typeof mp.maschen !== 'string') mp.maschen = '';
    if (typeof mp.reihen !== 'string') mp.reihen = '';
    if (mp.bezug !== '10cm' && mp.bezug !== '4zoll') mp.bezug = '10cm';
    // genau: ungerundete Werte aus "Maschenprobe ausmessen" (wahlweise)
    if (mp.genau !== undefined && !istObjekt(mp.genau)) delete mp.genau;
    if (!istObjekt(daten.eingaben)) daten.eingaben = {};
    return daten;
  }

  // Liest gespeicherten Text; kaputte oder fehlende Daten ergeben ein
  // leeres Speicherobjekt.
  function ausText(text) {
    if (typeof text !== 'string' || text === '') return leer();
    var daten;
    try {
      daten = JSON.parse(text);
    } catch (fehler) {
      return leer();
    }
    return umwandeln(daten);
  }

  function inText(daten) {
    return JSON.stringify(daten);
  }

  // Zugriff auf localStorage; Fehler (z. B. privater Modus) werden
  // geschluckt, die App rechnet dann ohne Gedaechtnis weiter.
  function laden() {
    try {
      return ausText(root.localStorage.getItem(SCHLUESSEL));
    } catch (fehler) {
      return leer();
    }
  }

  function sichern(daten) {
    try {
      root.localStorage.setItem(SCHLUESSEL, inText(daten));
      return true;
    } catch (fehler) {
      return false;
    }
  }

  var api = {
    SCHLUESSEL: SCHLUESSEL,
    FORMAT: FORMAT,
    leer: leer,
    umwandeln: umwandeln,
    ausText: ausText,
    inText: inText,
    laden: laden,
    sichern: sichern
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Speicher = api;
})(this);
