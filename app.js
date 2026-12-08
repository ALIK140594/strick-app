/*
 * app.js - Oberflaeche der Strick-App.
 * Rechnet nichts selbst, sondern ruft rechnen.js auf. Merkt sich die
 * Eingaben ueber speicher.js. Ergebnisse erscheinen beim Tippen.
 */
(function () {
  'use strict';

  var FASSUNG = '1.1';

  var R = window.Rechnen;
  var S = window.Speicher;
  var T = window.Tabellen;
  var z = R.zahlZeigen;

  var daten = S.laden();
  function speichern() { S.sichern(daten); }

  // ------------------------------------------------------------ Helfer

  function el(tag, eig, kinder) {
    var e = document.createElement(tag);
    if (eig) {
      for (var k in eig) {
        if (!eig.hasOwnProperty(k)) continue;
        if (k === 'text') e.textContent = eig[k];
        else if (k === 'klasse') e.className = eig[k];
        else e.setAttribute(k, eig[k]);
      }
    }
    (kinder || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function cm(x) { return z(x, 1) + ' cm'; }
  function maschen(n) { return n + (n === 1 ? ' Masche' : ' Maschen'); }
  function reihen(n, rund) {
    if (rund) return n + (n === 1 ? ' Runde' : ' Runden');
    return n + (n === 1 ? ' Reihe' : ' Reihen');
  }
  function warnung(text) { return '<div class="warnung">' + text + '</div>'; }
  function leer(text) { return '<div class="leer">' + text + '</div>'; }
  var FEHLT_PROBE = 'Trag oben deine Maschenprobe ein.';

  function karte(titel, unter, kinder) {
    var k = el('section', { klasse: 'karte' });
    if (titel) k.appendChild(el('h2', { text: titel }));
    if (unter) k.appendChild(el('p', { klasse: 'unter', text: unter }));
    (kinder || []).forEach(function (c) { if (c) k.appendChild(c); });
    return k;
  }

  // Eingabefeld, gebunden an ziel[schluessel] (gespeicherter Text).
  // opt: { ganz: nur ganze Zahlen, text: freier Text, klein: Text ohne Grossbuchstaben }
  function eingabe(ziel, schluessel, bez, opt, beiAenderung) {
    opt = opt || {};
    var input = el('input', {
      type: 'text',
      inputmode: opt.text ? 'text' : (opt.ganz ? 'numeric' : 'decimal'),
      autocomplete: 'off',
      autocorrect: 'off',
      spellcheck: 'false',
      enterkeyhint: 'done'
    });
    if (opt.ganz) input.setAttribute('pattern', '[0-9]*');
    if (opt.text) input.setAttribute('autocapitalize', opt.klein ? 'none' : 'characters');
    input.value = ziel[schluessel] || '';
    function pruefen() {
      var v = input.value.trim();
      var ok = opt.text || v === '' || (opt.ganz ? R.ganzLesen(v) !== null : R.zahlLesen(v) !== null);
      input.classList.toggle('falsch', !ok);
    }
    pruefen();
    input.addEventListener('input', function () {
      ziel[schluessel] = input.value;
      pruefen();
      beiAenderung();
    });
    var bezEl = el('span', { klasse: 'bez', text: bez });
    return el('label', { klasse: 'feld' }, [bezEl, input]);
  }

  // Umschalter, gebunden an ziel[schluessel].
  function umschalter(ziel, schluessel, optionen, standard, beiAenderung) {
    if (optionen.every(function (o) { return o[0] !== ziel[schluessel]; })) ziel[schluessel] = standard;
    var box = el('div', { klasse: 'wahl', role: 'group' });
    var knoepfe = optionen.map(function (o) {
      var b = el('button', { type: 'button', text: o[1] });
      b.addEventListener('click', function () {
        ziel[schluessel] = o[0];
        markieren();
        beiAenderung();
      });
      box.appendChild(b);
      return b;
    });
    function markieren() {
      knoepfe.forEach(function (b, i) {
        b.setAttribute('aria-pressed', optionen[i][0] === ziel[schluessel] ? 'true' : 'false');
      });
    }
    markieren();
    return box;
  }

  // --------------------------------------------------- Seite (Rechner)

  function Seite(id) {
    if (!daten.eingaben[id] || typeof daten.eingaben[id] !== 'object') daten.eingaben[id] = {};
    this.w = daten.eingaben[id];
    this.auffrischer = [];
  }
  Seite.prototype.aktualisieren = function () {
    this.auffrischer.forEach(function (f) { f(); });
  };
  Seite.prototype.geaendert = function () {
    speichern();
    this.aktualisieren();
  };
  Seite.prototype.zahl = function (k) { return R.zahlLesen(this.w[k]); };
  Seite.prototype.ganz = function (k) { return R.ganzLesen(this.w[k]); };
  Seite.prototype.feld = function (k, bez, opt) {
    var s = this;
    return eingabe(s.w, k, bez, opt, function () { s.geaendert(); });
  };
  Seite.prototype.paar = function (a, b) {
    return el('div', { klasse: 'paar' }, [a, b]);
  };
  Seite.prototype.wahl = function (k, optionen, standard) {
    var s = this;
    return umschalter(s.w, k, optionen, standard, function () { s.geaendert(); });
  };
  // Knoten nur zeigen, wenn bedingung(w) gilt.
  Seite.prototype.wenn = function (knoten, bedingung) {
    var s = this;
    s.auffrischer.push(function () { knoten.hidden = !bedingung(s.w); });
    return knoten;
  };
  // Bezeichnung eines Feldes, die sich mit den Eingaben aendert.
  Seite.prototype.bezeichnung = function (feld, fn) {
    var s = this, bez = feld.querySelector('.bez');
    s.auffrischer.push(function () { bez.textContent = fn(s.w); });
    return feld;
  };
  // Bereich, der beim Tippen neu berechnet wird (fn liefert HTML).
  Seite.prototype.anzeige = function (fn, klasse) {
    var s = this, box = el('div', { klasse: klasse || '', 'aria-live': 'polite' });
    s.auffrischer.push(function () { box.innerHTML = fn(s.w) || ''; });
    return box;
  };
  Seite.prototype.ergebnis = function (fn) {
    return this.anzeige(fn, 'karte ergebnis');
  };

  // Lauflaenge, wie sie auf der Banderole steht: so viele Meter auf so
  // viele Gramm. Felder k + 'M' und k + 'G'.
  Seite.prototype.lauf = function (k) {
    return this.paar(this.feld(k + 'M', 'Meter'), this.feld(k + 'G', 'auf Gramm'));
  };
  Seite.prototype.mJeG = function (k) {
    return R.meterJeGramm(this.zahl(k + 'M'), this.zahl(k + 'G'));
  };

  // Die eigene Maschenprobe: gilt in allen Rechnern (Entscheidung E7).
  Seite.prototype.probe = function (titel) {
    var s = this, mp = daten.maschenprobe;
    function geaendert() {
      if (mp.genau && mp.bezug !== '10cm') delete mp.genau;
      if (mp.genau) {
        ['maschen', 'reihen'].forEach(function (f) {
          if (mp.genau[f] && mp.genau[f].text !== mp[f]) delete mp.genau[f];
        });
      }
      s.geaendert();
    }
    var umrechnung = s.anzeige(function () {
      if (mp.bezug !== '4zoll') return '';
      var p = R.probeWerte(mp), teile = [];
      if (p.m10) teile.push(z(p.m10, 1) + ' Maschen');
      if (p.r10) teile.push(z(p.r10, 1) + ' Reihen');
      return teile.length ? '<div class="klein">= ' + teile.join(' und ') + ' auf 10 cm</div>' : '';
    });
    return karte(titel || 'Deine Maschenprobe', 'gilt in allen Rechnern', [
      umschalter(mp, 'bezug', [['10cm', 'auf 10 cm'], ['4zoll', 'auf 4 Zoll']], '10cm', geaendert),
      s.paar(
        eingabe(mp, 'maschen', 'Maschen', {}, geaendert),
        eingabe(mp, 'reihen', 'Reihen', {}, geaendert)
      ),
      umrechnung
    ]);
  };
  Seite.prototype.probeWerte = function () {
    return R.probeWerte(daten.maschenprobe);
  };

  // Liste, die beim Tippen in die letzte Zeile von selbst waechst.
  // spalten: [{ id, bez, ganz?, text? }]; zeilenErgebnis(zeile) liefert HTML.
  Seite.prototype.liste = function (k, spalten, zeilenErgebnis) {
    var s = this;
    if (!Array.isArray(s.w[k])) s.w[k] = [];
    var liste = s.w[k];
    function istLeer(zeile) {
      return spalten.every(function (sp) { return !zeile[sp.id]; });
    }
    while (liste.length && istLeer(liste[liste.length - 1])) liste.pop();
    liste.push({});
    var box = el('div');
    function zeileBauen(zeile) {
      var felder = spalten.map(function (sp) {
        return eingabe(zeile, sp.id, sp.bez, sp, function () {
          if (zeile === liste[liste.length - 1] && !istLeer(zeile)) {
            var neu = {};
            liste.push(neu);
            box.appendChild(zeileBauen(neu));
          }
          s.geaendert();
        });
      });
      var erg = el('div', { klasse: 'zeile-ergebnis', 'aria-live': 'polite' });
      s.auffrischer.push(function () { erg.innerHTML = zeilenErgebnis(zeile) || ''; });
      return el('div', null, [felder.length === 2 ? s.paar(felder[0], felder[1]) : felder[0], erg]);
    }
    liste.forEach(function (zeile) { box.appendChild(zeileBauen(zeile)); });
    return box;
  };

  // ------------------------------------------------------------ Rechner

  var RECHNER = {};

  // F1
  RECHNER['probe-messen'] = {
    titel: 'Maschenprobe ausmessen',
    text: 'Gezählte Maschen und Reihen auf 10 cm umrechnen',
    bauen: function (s, m) {
      m.appendChild(karte('Gezählt und gemessen', null, [
        s.paar(s.feld('maschen', 'Maschen gezählt'), s.feld('breite', 'über Breite in cm')),
        s.paar(s.feld('reihen', 'Reihen gezählt'), s.feld('hoehe', 'über Höhe in cm'))
      ]));
      m.appendChild(el('p', { klasse: 'hinweis', text: 'Halbe Maschen zählen mit, zum Beispiel 21,5.' }));
      function messen() {
        return R.maschenprobeAusmessen(s.zahl('maschen'), s.zahl('breite'), s.zahl('reihen'), s.zahl('hoehe'));
      }
      var erg = s.ergebnis(function () {
        var e = messen();
        if (e.m10 === null && e.r10 === null) return '';
        var h = '';
        if (e.m10 !== null) {
          h += '<div class="gross">' + z(e.m10, 1) + ' Maschen</div>' +
            '<div class="klein">auf 10 cm · auf 4 Zoll: ' + z(R.zehnCmInVierZoll(e.m10), 1) + '</div>';
        }
        if (e.r10 !== null) {
          h += '<div class="gross">' + z(e.r10, 1) + ' Reihen</div>' +
            '<div class="klein">auf 10 cm · auf 4 Zoll: ' + z(R.zehnCmInVierZoll(e.r10), 1) + '</div>';
        }
        var p = s.probeWerte();
        var gleich = (e.m10 === null || (p.m10 && Math.abs(p.m10 - e.m10) < 1e-9)) &&
          (e.r10 === null || (p.r10 && Math.abs(p.r10 - e.r10) < 1e-9));
        if (gleich) h += '<p class="klein ok">Das ist jetzt deine Maschenprobe. Sie gilt in allen Rechnern.</p>';
        else h += '<button type="button" class="knopf" data-aktion="uebernehmen">Als meine Maschenprobe übernehmen</button>';
        return h;
      });
      erg.addEventListener('click', function (ev) {
        if (!ev.target.getAttribute || ev.target.getAttribute('data-aktion') !== 'uebernehmen') return;
        var e = messen(), alt = s.probeWerte(), mp = daten.maschenprobe;
        var neu = { maschen: e.m10 !== null ? e.m10 : alt.m10, reihen: e.r10 !== null ? e.r10 : alt.r10 };
        mp.bezug = '10cm';
        mp.genau = {};
        ['maschen', 'reihen'].forEach(function (f) {
          mp[f] = neu[f] ? z(neu[f], 2) : '';
          if (neu[f]) mp.genau[f] = { text: mp[f], wert: neu[f] };
        });
        s.geaendert();
      });
      m.appendChild(erg);
    }
  };

  // F6
  RECHNER['probe-zoll'] = {
    titel: '4 Zoll und 10 cm',
    text: 'Maschenprobe aus englischen Anleitungen umrechnen',
    bauen: function (s, m) {
      m.appendChild(el('p', { klasse: 'hinweis', text: 'Englische Anleitungen geben die Maschenprobe oft auf 4 Zoll an. 4 Zoll sind 10,16 cm.' }));
      m.appendChild(karte('Maschenprobe', null, [
        s.wahl('bezug', [['4zoll', 'auf 4 Zoll'], ['10cm', 'auf 10 cm']], '4zoll'),
        s.paar(s.feld('maschen', 'Maschen'), s.feld('reihen', 'Reihen'))
      ]));
      m.appendChild(s.ergebnis(function (w) {
        var vonZoll = w.bezug === '4zoll', h = '';
        var ziel = vonZoll ? 'auf 10 cm' : 'auf 4 Zoll';
        [['maschen', 'Maschen'], ['reihen', 'Reihen']].forEach(function (f) {
          var v = s.zahl(f[0]);
          if (!(v > 0)) return;
          var x = vonZoll ? R.vierZollInZehnCm(v) : R.zehnCmInVierZoll(v);
          h += '<div class="gross">' + z(x, 1) + ' ' + f[1] + '</div><div class="klein">' + ziel + ' (genau ' + z(x, 3) + ')</div>';
        });
        return h;
      }));
    }
  };

  // F2
  RECHNER['mass-in-maschen'] = {
    titel: 'Maß in Maschen',
    text: 'Wie viele Maschen und Reihen für ein Maß?',
    bauen: function (s, m) {
      m.appendChild(s.probe());
      m.appendChild(karte('Gewünschtes Maß', null, [
        s.paar(s.feld('breite', 'Breite in cm'), s.feld('laenge', 'Länge in cm'))
      ]));
      var wahlweise = karte('Wahlweise', 'zum Beispiel für ein Muster mit 4 Maschen Rapport plus 2 Randmaschen', [
        s.paar(s.feld('teilbar', 'Maschenzahl teilbar durch', { ganz: true }), s.feld('rand', 'plus Randmaschen', { ganz: true }))
      ]);
      m.appendChild(s.ergebnis(function () {
        var p = s.probeWerte();
        var breite = s.zahl('breite'), laenge = s.zahl('laenge');
        if (!(breite > 0) && !(laenge > 0)) return '';
        var teilbar = s.ganz('teilbar'), rand = s.ganz('rand');
        var e = R.massInMaschen({ m10: p.m10, r10: p.r10, breite: breite, laenge: laenge, teilbar: teilbar, rand: rand });
        var bloecke = [];
        if (breite > 0) {
          var em = e.maschen;
          // Rundet das Raster auf 0, ist die naechste Moeglichkeit das Ergebnis.
          var kleinste = em && teilbar > 1 && em.zahl < 1 && em.andere >= 1;
          if (!em) bloecke.push(leer(FEHLT_PROBE));
          else if (em.zahl < 1 && !kleinste) bloecke.push(leer('Diese Breite ist schmaler als eine Masche.'));
          else {
            var zahl = kleinste ? em.andere : em.zahl;
            var mass = kleinste ? em.andereMass : em.mass;
            var h = '<div class="gross">' + maschen(zahl) + '</div>' +
              '<div class="mittel">ergibt ' + cm(mass) + ' Breite</div>' +
              '<div class="klein">genau gerechnet ' + z(em.roh, 1) + (z(em.roh, 1) === '1' ? ' Masche' : ' Maschen');
            if (teilbar > 1 || rand > 0) {
              h += ' · gerundet auf ' + (teilbar > 1 ? 'teilbar durch ' + teilbar : 'ganze Maschen') +
                (rand > 0 ? ' plus ' + rand + ' Randmaschen' : '');
            }
            h += '</div>';
            if (kleinste) h += '<div class="klein">Weniger geht mit dieser Teilung nicht.</div>';
            else if (em.andere !== null && em.andere >= 1 && teilbar > 1) {
              h += '<div class="klein">oder ' + maschen(em.andere) + ' = ' + cm(em.andereMass) + '</div>';
            }
            bloecke.push(h);
          }
        }
        if (laenge > 0) {
          if (!e.reihen) bloecke.push(leer(FEHLT_PROBE));
          else if (e.reihen.zahl < 1) bloecke.push(leer('Diese Länge ist kürzer als eine Reihe.'));
          else {
            bloecke.push('<div class="gross">' + reihen(e.reihen.zahl) + '</div>' +
              '<div class="mittel">ergibt ' + cm(e.reihen.mass) + ' Länge</div>' +
              '<div class="klein">genau gerechnet ' + z(e.reihen.roh, 1) + (z(e.reihen.roh, 1) === '1' ? ' Reihe' : ' Reihen') + '</div>');
          }
        }
        return bloecke.map(function (b) { return '<div class="block">' + b + '</div>'; }).join('');
      }));
      m.appendChild(wahlweise);
    }
  };

  // F3
  RECHNER['maschen-in-mass'] = {
    titel: 'Maschen in Maß',
    text: 'Wie breit und lang wird es?',
    bauen: function (s, m) {
      m.appendChild(s.probe());
      m.appendChild(karte('Maschen und Reihen', null, [
        s.paar(s.feld('maschen', 'Maschen', { ganz: true }), s.feld('reihen', 'Reihen', { ganz: true }))
      ]));
      m.appendChild(s.ergebnis(function () {
        var p = s.probeWerte(), ma = s.ganz('maschen'), re = s.ganz('reihen');
        if (!(ma > 0) && !(re > 0)) return '';
        var e = R.maschenInMass({ m10: p.m10, r10: p.r10, maschen: ma, reihen: re });
        var bloecke = [];
        if (ma > 0) {
          bloecke.push(e.breite === null ? leer(FEHLT_PROBE) :
            '<div class="gross">' + cm(e.breite) + '</div><div class="klein">Breite · ' + z(R.cmInZoll(e.breite), 1) + ' Zoll</div>');
        }
        if (re > 0) {
          bloecke.push(e.laenge === null ? leer(FEHLT_PROBE) :
            '<div class="gross">' + cm(e.laenge) + '</div><div class="klein">Länge · ' + z(R.cmInZoll(e.laenge), 1) + ' Zoll</div>');
        }
        return bloecke.map(function (b) { return '<div class="block">' + b + '</div>'; }).join('');
      }));
    }
  };

  // F4
  RECHNER['anleitung'] = {
    titel: 'Anleitung umrechnen',
    text: 'Zahlen aus der Anleitung auf deine Maschenprobe',
    bauen: function (s, m) {
      m.appendChild(karte('Maschenprobe der Anleitung', null, [
        s.wahl('bezug', [['10cm', 'auf 10 cm'], ['4zoll', 'auf 4 Zoll']], '10cm'),
        s.paar(s.feld('am', 'Maschen'), s.feld('ar', 'Reihen'))
      ]));
      m.appendChild(s.probe());
      function anleitung10(feld) {
        var v = s.zahl(feld);
        return v > 0 ? R.aufZehnCm(v, s.w.bezug) : null;
      }
      function zeile(art) {
        return function (zeile) {
          var zahl = R.ganzLesen(zeile.z);
          if (!(zahl > 0)) return '';
          var a10 = anleitung10(art === 'm' ? 'am' : 'ar');
          var p = s.probeWerte(), e10 = art === 'm' ? p.m10 : p.r10;
          if (!a10) return leer('Trag oben die Maschenprobe der Anleitung ein.');
          if (!e10) return leer(FEHLT_PROBE);
          var e = R.anleitungUmrechnen(zahl, a10, e10);
          var wort = art === 'm' ? maschen(e.zahl) : reihen(e.zahl);
          return '<b>→ ' + wort + '</b><div class="klein">genau ' + z(e.roh, 1) + ' · bei dir ' + cm(e.massEigen) +
            ', in der Anleitung ' + cm(e.massAnleitung) + '</div>';
        };
      }
      m.appendChild(karte('Maschenzahlen aus der Anleitung', 'Nach jeder Zahl erscheint ein neues Feld.', [
        s.liste('maschenListe', [{ id: 'z', bez: 'Maschen in der Anleitung', ganz: true }], zeile('m'))
      ]));
      m.appendChild(karte('Reihenzahlen aus der Anleitung', null, [
        s.liste('reihenListe', [{ id: 'z', bez: 'Reihen in der Anleitung', ganz: true }], zeile('r'))
      ]));
    }
  };

  // F5
  RECHNER['groesse'] = {
    titel: 'Welche Größe?',
    text: 'Wie breit wird jede Größe bei dir?',
    bauen: function (s, m) {
      m.appendChild(s.probe());
      m.appendChild(karte('Wunschbreite (wahlweise)', null, [
        s.feld('wunsch', 'Breite des Strickstücks in cm')
      ]));
      m.appendChild(karte('Maschenzahl je Größe', 'aus der Anleitung, zum Beispiel für das Vorderteil', [
        s.liste('groessen', [
          { id: 'name', bez: 'Größe', text: true },
          { id: 'maschen', bez: 'Maschen', ganz: true }
        ], function (zeile) {
          var ma = R.ganzLesen(zeile.maschen);
          if (!(ma > 0)) return '';
          var p = s.probeWerte();
          if (!p.m10) return leer(FEHLT_PROBE);
          var wunsch = s.zahl('wunsch');
          var e = R.groessenBreite(p.m10, [{ name: zeile.name, maschen: ma }], wunsch)[0];
          var h = '<b>' + (zeile.name ? esc(zeile.name) + ': ' : '') + cm(e.breite) + '</b> breit';
          if (e.unterschied !== null) {
            var u = R.glaetten(e.unterschied);
            var betrag = z(Math.abs(u), 1);
            if (betrag === '0') h += '<div class="klein">genau dein Wunschmaß</div>';
            else h += '<div class="klein">' + betrag + ' cm ' + (u > 0 ? 'breiter' : 'schmaler') + ' als dein Wunschmaß</div>';
          }
          return h;
        })
      ]));
      m.appendChild(el('p', { klasse: 'hinweis', text: 'Welche Größe passt, hängt davon ab, wie weit das Stück sitzen soll. Das entscheidest du; die App empfiehlt keine Größe.' }));
    }
  };

  // F7
  RECHNER['in-reihe'] = {
    titel: 'In einer Reihe verteilen',
    text: 'Gleichmäßig verteilt zu- oder abnehmen',
    bauen: function (s, m) {
      m.appendChild(karte(null, null, [
        s.wahl('art', [['zu', 'Zunehmen'], ['ab', 'Abnehmen']], 'zu'),
        s.wahl('form', [['flach', 'In Reihen'], ['rund', 'In Runden']], 'flach'),
        s.paar(
          s.feld('maschen', 'Maschen auf der Nadel', { ganz: true }),
          s.bezeichnung(s.feld('anzahl', 'Zunahmen', { ganz: true }), function (w) {
            return w.art === 'ab' ? 'Abnahmen' : 'Zunahmen';
          })
        )
      ]));
      m.appendChild(s.ergebnis(function (w) {
        var M = s.ganz('maschen'), n = s.ganz('anzahl');
        if (!(M > 0 && n > 0)) return '';
        var e = R.inReiheVerteilen({ maschen: M, anzahl: n, art: w.art, form: w.form });
        if (e.fehler === 'zuVieleZunahmen') return warnung('Du kannst höchstens so viele Maschen zunehmen, wie auf der Nadel sind.');
        if (e.fehler === 'zuVieleZunahmenFlach') {
          return warnung('In Reihen kannst du höchstens ' + maschen(M - 1) + ' zunehmen. Sonst liegt eine Zunahme am Rand.');
        }
        if (e.fehler === 'zuVieleAbnahmen') return warnung('Du kannst höchstens halb so viele Maschen abnehmen, wie auf der Nadel sind, weil jede Abnahme 2 Maschen zusammenstrickt.');
        var zeilen = R.anweisungText(e, w.art);
        var h = '<ol class="anweisung">' + zeilen.map(function (zl) {
          var t = esc(zl.text);
          if (zl.unter) t += '<ul>' + zl.unter.map(function (u) { return '<li>' + esc(u.text) + '</li>'; }).join('') + '</ul>';
          return '<li>' + t + '</li>';
        }).join('') + '</ol>';
        if (e.amRand) h = warnung('Bei so vielen Abnahmen liegt eine Abnahme am Rand. Anders geht es nicht auf.') + h;
        h += '<div class="mittel">Danach hast du <b>' + maschen(e.ergebnis) + '</b> auf der Nadel.</div>';
        h += '<div class="klein">' + (w.art === 'ab'
          ? 'Abnehmen heißt hier: 2 Maschen zusammenstricken.'
          : 'Zunehmen heißt hier: 1 neue Masche zwischen zwei Maschen, zum Beispiel aus dem Querfaden.') + '</div>';
        return h;
      }));
    }
  };

  // F8
  RECHNER['ueber-laenge'] = {
    titel: 'Über eine Länge verteilen',
    text: 'Zu- oder abnehmen über viele Reihen, zum Beispiel am Ärmel',
    bauen: function (s, m) {
      function rund(w) { return w.form === 'rund'; }
      if (s.w.je === undefined) s.w.je = '2';
      m.appendChild(karte(null, null, [
        s.wahl('form', [['flach', 'In Reihen'], ['rund', 'In Runden']], 'flach'),
        s.paar(s.feld('anfang', 'Maschen jetzt', { ganz: true }), s.feld('ziel', 'Maschen am Ende', { ganz: true })),
        s.bezeichnung(s.feld('je', 'Maschen je Zu- oder Abnahmereihe', { ganz: true }), function (w) {
          return rund(w) ? 'Maschen je Zu- oder Abnahmerunde (meist 2)' : 'Maschen je Zu- oder Abnahmereihe (meist 2)';
        })
      ]));
      var reihenFeld = s.bezeichnung(s.feld('reihen', 'Reihen dafür', { ganz: true }), function (w) {
        return rund(w) ? 'Runden dafür' : 'Reihen dafür';
      });
      var cmBox = el('div', null, [s.feld('cm', 'Länge dafür in cm')]);
      m.appendChild(karte('Länge', null, [
        s.wahl('einheit', [['reihen', 'Reihen oder Runden'], ['cm', 'Zentimeter']], 'reihen'),
        s.wenn(reihenFeld, function (w) { return w.einheit !== 'cm'; }),
        s.wenn(cmBox, function (w) { return w.einheit === 'cm'; })
      ]));
      m.appendChild(s.wenn(s.probe(), function (w) { return w.einheit === 'cm'; }));
      m.appendChild(s.ergebnis(function (w) {
        var anfang = s.ganz('anfang'), ziel = s.ganz('ziel'), je = s.ganz('je');
        if (!(anfang > 0 && ziel > 0 && je > 0)) return '';
        var r = rund(w), R0, h = '';
        if (w.einheit === 'cm') {
          var laenge = s.zahl('cm');
          if (!(laenge > 0)) return '';
          var p = s.probeWerte();
          if (!p.r10) return leer('Trag oben deine Maschenprobe ein, damit die App die Reihen kennt.');
          R0 = R.reihenAusCm(laenge, p.r10);
          h += '<div class="klein">' + cm(laenge) + ' sind bei deiner Maschenprobe ' + reihen(R0, r) +
            ' (genau ' + z(laenge * p.r10 / 10, 1) + ', abgerundet).</div>';
          if (!(R0 > 0)) return h;
        } else {
          R0 = s.ganz('reihen');
          if (!(R0 > 0)) return '';
        }
        var e = R.ueberLaengeVerteilen({ anfang: anfang, ziel: ziel, reihen: R0, jeReihe: je, form: w.form });
        if (e.fehler === 'keinUnterschied') return h + leer('Anfang und Ende haben gleich viele Maschen.');
        if (e.fehler === 'keineAbnahmeMoeglich') {
          return h + warnung('Von ' + maschen(anfang) + ' aus kannst du nicht um ' + maschen(je) + ' abnehmen.');
        }
        if (e.fehler === 'nichtTeilbar') {
          return h + warnung('Mit ' + maschen(je) + ' je ' + (r ? 'Runde' : 'Reihe') + ' kommst du nicht genau auf ' +
            ziel + '. Erreichbar sind ' + e.naechste.map(String).join(' oder ') + ' Maschen.');
        }
        if (e.fehler === 'reihenReichenNicht') {
          return h + warnung('Dafür reichen die ' + reihen(R0, r) + ' nicht. Du brauchst mindestens ' + reihen(e.mindestReihen, r) +
            (r ? '.' : ', weil flach nur jede 2. Reihe infrage kommt.'));
        }
        var tun = e.art === 'zu' ? 'zunehmen' : 'abnehmen';
        var einheit = r ? 'Runde' : 'Reihe';
        function abstand(a) { return a === 1 ? 'in jeder ' + einheit : 'in jeder ' + a + '. ' + einheit; }
        h += '<div class="titel-ergebnis">' + e.anzahl + '-mal je ' + maschen(e.jeReihe) + ' ' + tun + ':</div>';
        h += '<ul class="abstaende">';
        if (e.kurz.mal > 0) h += '<li>' + e.kurz.mal + '-mal ' + abstand(e.kurz.abstand) + '</li>';
        if (e.lang.mal > 0) h += '<li>' + e.lang.mal + '-mal ' + abstand(e.lang.abstand) + '</li>';
        if (e.rest > 0) h += '<li class="rest">dazu ' + reihen(e.rest, r) + ' ohne ' + (e.art === 'zu' ? 'Zunahme' : 'Abnahme') + '</li>';
        h += '</ul>';
        if (e.kurz.mal > 0 && e.lang.mal > 0) {
          h += '<div class="klein">Welcher Abstand zuerst kommt, gibt die Rechnung nicht vor.</div>';
        }
        var wort = r ? 'Runde' : 'Reihe';
        h += '<div class="klein">Die letzte ' + (e.art === 'zu' ? 'Zunahme' : 'Abnahme') + ' liegt in ' + wort + ' ' + e.genutzt +
          ' von ' + R0 + '. Soll danach noch ein Stück ohne ' + (e.art === 'zu' ? 'Zunahmen' : 'Abnahmen') +
          ' folgen, gib ' + (w.einheit === 'cm' ? 'eine kürzere Länge' : 'weniger ' + (r ? 'Runden' : 'Reihen')) + ' ein.</div>';
        if (e.kurz.mal > 0 && e.lang.mal > 0) {
          h += '<div class="oder"><div class="mittel">Oder mit nur einem Abstand:</div><ul class="abstaende">' +
            '<li>' + e.einheitlich.mal + '-mal ' + abstand(e.einheitlich.abstand) + '</li>' +
            '<li class="rest">danach ' + reihen(e.einheitlich.rest, r) + ' ohne ' + (e.art === 'zu' ? 'Zunahme' : 'Abnahme') + '</li></ul></div>';
        }
        if (!r) h += '<div class="klein">Die Abstände sind gerade Zahlen. So liegen alle ' + (e.art === 'zu' ? 'Zunahmen' : 'Abnahmen') + ' auf derselben Seite.</div>';
        h += '<div class="mittel">Am Ende: <b>' + maschen(e.ergebnis) + '</b> nach ' + reihen(R0, r) + '.</div>';
        return h;
      }));
    }
  };

  // F17
  RECHNER['laenge'] = {
    titel: 'Zentimeter und Zoll',
    text: 'Längen umrechnen, Zoll mit Bruch',
    bauen: function (s, m) {
      var bruchTasten = el('div', { klasse: 'brueche', role: 'group' });
      var bruchKnoepfe = [];
      for (var a = 0; a < 8; a++) {
        (function (achtel) {
          var b = el('button', { type: 'button', text: achtel === 0 ? '0' : R.achtelText(achtel) });
          b.addEventListener('click', function () {
            s.w.achtel = String(achtel);
            s.geaendert();
          });
          bruchKnoepfe.push(b);
          bruchTasten.appendChild(b);
        })(a);
      }
      s.auffrischer.push(function () {
        bruchKnoepfe.forEach(function (b, i) {
          b.setAttribute('aria-pressed', String(i) === (s.w.achtel || '0') ? 'true' : 'false');
        });
      });
      var zollBox = el('div', null, [
        s.feld('ganz', 'Zoll, ganze Zahl', { ganz: true }),
        el('span', { klasse: 'bez', text: 'dazu der Bruch' }),
        bruchTasten
      ]);
      m.appendChild(karte(null, null, [
        s.wahl('richtung', [['cm', 'cm in Zoll'], ['zoll', 'Zoll in cm']], 'cm'),
        s.wenn(s.feld('cm', 'Zentimeter'), function (w) { return w.richtung !== 'zoll'; }),
        s.wenn(zollBox, function (w) { return w.richtung === 'zoll'; })
      ]));
      m.appendChild(s.ergebnis(function (w) {
        if (w.richtung === 'zoll') {
          var achtel = Number(w.achtel || 0);
          var ganzText = (w.ganz || '').trim();
          var ganz = ganzText === '' ? 0 : R.ganzLesen(ganzText);
          if (ganz === null || (ganz === 0 && achtel === 0)) return '';
          var zoll = ganz + achtel / 8;
          var bruch = R.achtelText(achtel);
          var zollT = (ganz === 0 && bruch) ? bruch : ganz + (bruch ? ' ' + bruch : '');
          return '<div class="gross">' + z(R.zollInCm(zoll), 2) + ' cm</div><div class="klein">' + zollT + ' Zoll</div>';
        }
        var c = s.zahl('cm');
        if (!(c > 0)) return '';
        var zl = R.cmInZoll(c);
        return '<div class="gross">' + z(zl, 2) + ' Zoll</div><div class="klein">auf Achtel gerundet: ' + R.zollText(zl) + ' Zoll</div>';
      }));
      m.appendChild(el('p', { klasse: 'hinweis', text: '1 Zoll = 2,54 cm' }));
    }
  };

  // F18
  RECHNER['garn'] = {
    titel: 'Meter, Yards, Gramm, Unzen',
    text: 'Garnlänge und Gewicht umrechnen',
    bauen: function (s, m) {
      m.appendChild(karte('Länge', null, [
        s.wahl('lEinheit', [['yd', 'Yards in Meter'], ['m', 'Meter in Yards']], 'yd'),
        s.feld('laenge', 'Länge'),
        s.anzeige(function (w) {
          var v = s.zahl('laenge');
          if (!(v > 0)) return '';
          return w.lEinheit === 'm'
            ? '<div class="gross">' + z(R.meterInYards(v), 1) + ' Yards</div>'
            : '<div class="gross">' + z(R.yardsInMeter(v), 1) + ' Meter</div>';
        })
      ]));
      m.appendChild(karte('Gewicht', null, [
        s.wahl('gEinheit', [['oz', 'Unzen in Gramm'], ['g', 'Gramm in Unzen']], 'oz'),
        s.feld('gewicht', 'Gewicht'),
        s.anzeige(function (w) {
          var v = s.zahl('gewicht');
          if (!(v > 0)) return '';
          return w.gEinheit === 'g'
            ? '<div class="gross">' + z(R.grammInUnzen(v), 2) + ' Unzen</div>'
            : '<div class="gross">' + z(R.unzenInGramm(v), 1) + ' Gramm</div>';
        })
      ]));
      m.appendChild(el('p', { klasse: 'hinweis', text: '1 Yard = 0,9144 m · 1 Unze = 28,35 g' }));
    }
  };

  // --------------------------------------------- Nadeln, Garn, Begriffe

  function meterText(x) { return z(x, 1) + ' m'; }
  function grammText(x) { return z(x, 1) + ' g'; }
  // "aufgerundet" oder "abgerundet" nur nennen, wenn wirklich gerundet
  // wurde. Der genaue Wert bekommt so viele Nachkommastellen, dass er nicht
  // wie eine ganze Zahl aussieht (3,003 statt 3).
  function gerundetText(roh, zahl, wie) {
    var g = R.glaetten(roh);
    if (g === zahl) return 'Das geht genau auf.';
    var text = z(g, 2);
    for (var stellen = 3; stellen <= 6 && text.indexOf(',') < 0; stellen++) text = z(g, stellen);
    if (text.indexOf(',') < 0) text = (g > Number(text) ? 'knapp über ' : 'knapp unter ') + text;
    return 'Genau gerechnet ' + text + ', ' + wie + '.';
  }

  // Zeile "Garnstaerke nach der Lauflaenge" fuer eine Lauflaenge in m je g.
  function staerkeZeile(mJeG) {
    var e = T.garnstaerkeSuchen(mJeG);
    if (!e) return '';
    var text;
    if (e.treffer.length === 1) text = esc(e.treffer[0].kurz);
    else if (e.treffer.length > 1) text = 'an der Grenze zwischen ' + e.treffer.map(function (k) { return esc(k.kurz); }).join(' und ');
    else text = 'zwischen ' + e.zwischen.filter(Boolean).map(function (k) { return esc(k.kurz); }).join(' und ');
    return '<div class="klein">Garnstärke nach der Lauflänge (Richtwert): ' + text + '</div>';
  }

  // F9
  RECHNER['nadeln'] = {
    titel: 'Nadelstärken',
    text: 'Millimeter, US-Größen und alte britische Größen',
    bauen: function (s, m) {
      var BEZ = { mm: 'Stärke in Millimetern', us: 'US-Größe', uk: 'Alte britische Größe' };
      m.appendChild(karte(null, null, [
        s.wahl('system', [['us', 'US'], ['mm', 'Millimeter'], ['uk', 'UK alt']], 'us'),
        s.bezeichnung(s.feld('groesse', BEZ.us), function (w) { return BEZ[w.system] || BEZ.us; }),
        s.wenn(el('p', { klasse: 'klein', text: 'Für 10½ tippst du 10,5.' }), function (w) { return w.system === 'us'; })
      ]));
      function suchen(w) { return T.nadelSuchen(w.system, w.groesse); }
      // US-Groesse, die nur manche Hersteller oder Haendler (Anbieter) benutzen
      function usAuchText(zl) { return 'US ' + zl.usAuch + ' bei manchen Anbietern'; }
      function nadelText(zl) {
        var teile = [z(zl.mm, 3) + ' mm'];
        if (zl.us) teile.push('US ' + zl.us);
        else if (zl.usAuch) teile.push(usAuchText(zl));
        if (zl.uk) teile.push('UK alt ' + zl.uk);
        return teile.join(' · ');
      }
      m.appendChild(s.ergebnis(function (w) {
        var e = suchen(w);
        if (!e) return '';
        if (!e.treffer.length) {
          if (w.system !== 'mm') return leer('Diese Größe steht nicht in der Tabelle.');
          var nah = [e.darunter, e.darueber].filter(Boolean).map(function (zl) { return esc(nadelText(zl)); });
          return leer('Diese Stärke steht nicht in der Tabelle.') +
            (nah.length ? '<div class="klein">' + (nah.length > 1 ? 'Die nächsten: ' : 'Die nächste: ') + nah.join(' und ') + '</div>' : '');
        }
        var h = e.treffer.map(function (zl) {
          return '<div class="block"><div class="gross">' + z(zl.mm, 3) + ' mm</div>' +
            '<div class="mittel">' + (zl.us ? 'US ' + esc(zl.us) : (zl.usAuch ? esc(usAuchText(zl)) : 'keine US-Größe')) + ' · ' +
            (zl.uk ? 'UK alt ' + esc(zl.uk) : 'keine alte UK-Größe') + '</div>' +
            (zl.hinweis ? '<div class="klein">' + esc(zl.hinweis) + '</div>' : '') + '</div>';
        }).join('');
        if (e.treffer.length > 1) {
          h += '<div class="klein">Zu dieser Größe gibt es mehrere Stärken. Steht in der Anleitung auch die Millimeterangabe, gilt die.</div>';
        }
        return h;
      }));
      m.appendChild(s.anzeige(function (w) {
        var e = suchen(w), treffer = e ? e.treffer : [];
        return '<h2>Alle Nadelstärken</h2><table class="tabelle"><thead><tr><th>mm</th><th>US</th><th>UK alt</th></tr></thead><tbody>' +
          T.NADELN.map(function (zl) {
            return '<tr' + (treffer.indexOf(zl) >= 0 ? ' class="treffer"' : '') + '><td>' + z(zl.mm, 3) + '</td><td>' +
              (zl.us ? esc(zl.us) : (zl.usAuch ? '(' + esc(zl.usAuch) + ')' : '–')) + '</td><td>' + (zl.uk ? esc(zl.uk) : '–') + '</td></tr>';
          }).join('') + '</tbody></table>' +
          '<p class="klein">In Klammern: US-Größen, die nur manche Hersteller oder Händler so nennen.</p>' +
          '<p class="klein">Quelle: Craft Yarn Council, www.YarnStandards.com. Alte britische Größen und die Größen in Klammern nach britischen Händlertabellen.</p>';
      }, 'karte'));
    }
  };

  // F10
  RECHNER['rundnadeln'] = {
    titel: 'Rundnadeln',
    text: 'Längen in cm und Zoll, und welche Länge passt',
    bauen: function (s, m) {
      function laengeText(zl) { return zl.cm + ' cm (' + zl.zoll + ' Zoll)'; }
      m.appendChild(karte('Länge umrechnen', null, [
        s.wahl('richtung', [['zoll', 'Zoll in cm'], ['cm', 'cm in Zoll']], 'zoll'),
        s.bezeichnung(s.feld('laenge', 'Länge in Zoll'), function (w) { return w.richtung === 'cm' ? 'Länge in cm' : 'Länge in Zoll'; }),
        s.anzeige(function (w) {
          var v = s.zahl('laenge');
          if (!(v > 0)) return '';
          var vonZoll = w.richtung !== 'cm';
          var e = T.rundnadelSuchen(v, vonZoll ? 'zoll' : 'cm');
          var genau = vonZoll ? z(R.zollInCm(v), 1) + ' cm' : z(R.cmInZoll(v), 1) + ' Zoll';
          if (e.treffer) {
            return '<div class="gross">' + (vonZoll ? e.treffer.cm + ' cm' : e.treffer.zoll + ' Zoll') + '</div>' +
              '<div class="klein">Unter dieser Angabe wird die Länge verkauft. Genau gerechnet: ' + genau + '.</div>';
          }
          var nah = [e.darunter, e.darueber].filter(Boolean).map(laengeText);
          return '<div class="gross">' + genau + '</div>' +
            '<div class="klein">Diese Länge steht nicht in der Tabelle unten. ' +
            (nah.length > 1 ? 'Die nächsten dort: ' : 'Die nächste dort: ') + nah.join(' und ') + '.</div>';
        })
      ]));
      m.appendChild(s.probe());
      m.appendChild(karte('Welche Länge passt in Runden?', 'Die Nadel darf nicht länger sein als der Umfang deines Strickstücks.', [
        s.feld('maschen', 'Maschen auf der Nadel', { ganz: true }),
        s.anzeige(function () {
          var ma = s.ganz('maschen');
          if (!(ma > 0)) return '';
          var p = s.probeWerte();
          if (!p.m10) return leer(FEHLT_PROBE);
          var umfang = R.maschenInMass({ m10: p.m10, maschen: ma }).breite;
          var zl = T.rundnadelHoechstens(umfang);
          var h = '<div class="klein">' + maschen(ma) + ' sind bei deiner Maschenprobe ' + cm(umfang) + ' Umfang.</div>';
          if (zl) return h + '<div class="gross">höchstens ' + zl.cm + ' cm</div><div class="klein">' + zl.zoll + ' Zoll</div>';
          return h + warnung('Dafür ist auch die kürzeste Rundnadel der Tabelle (' + T.RUNDNADELN[0].cm + ' cm) zu lang. ' +
            'So kleine Runden strickst du mit einem Nadelspiel oder mit einer langen Rundnadel als Magic Loop.');
        })
      ]));
      m.appendChild(s.anzeige(function () {
        return '<h2>Übliche Längen</h2><table class="tabelle lang"><thead><tr><th>cm</th><th>Zoll</th><th>oft für</th></tr></thead><tbody>' +
          T.RUNDNADELN.map(function (zl) {
            return '<tr><td>' + zl.cm + '</td><td>' + zl.zoll + '</td><td>' + esc(zl.wofuer) + '</td></tr>';
          }).join('') + '</tbody></table>' +
          '<p class="klein">Gemessen wird von Spitze zu Spitze.</p>';
      }, 'karte'));
    }
  };

  // F12
  RECHNER['garnstaerke'] = {
    titel: 'Garnstärken',
    text: 'Lace, Fingering, DK, Worsted: welche Lauflänge ist das?',
    bauen: function (s, m) {
      m.appendChild(karte('Lauflänge laut Banderole', 'zum Beispiel 125 Meter auf 50 Gramm', [s.lauf('l')]));
      function suchen() { return T.garnstaerkeSuchen(s.mJeG('l')); }
      m.appendChild(s.ergebnis(function () {
        var e = suchen();
        if (!e) return '';
        var h;
        if (e.treffer.length === 1) {
          var k = e.treffer[0];
          h = '<div class="gross">' + esc(k.kurz) + '</div><div class="mittel">Klasse ' + k.nr + ' · ' + esc(k.name) + '</div>' +
            '<div class="klein">Namen: ' + esc(k.us) + (k.uk ? ' · britisch: ' + esc(k.uk) : '') + '</div>' +
            (k.hinweis ? '<div class="klein">' + esc(k.hinweis) + '</div>' : '');
        } else if (e.treffer.length > 1) {
          h = '<div class="gross">' + e.treffer.map(function (k) { return esc(k.kurz); }).join(' oder ') + '</div>' +
            '<div class="mittel">genau auf der Grenze</div>';
        } else {
          h = '<div class="gross">zwischen ' + e.zwischen.filter(Boolean).map(function (k) { return esc(k.kurz); }).join(' und ') + '</div>' +
            '<div class="mittel">Für diese Lauflänge nennt die Tabelle keine Klasse.</div>';
        }
        h += '<div class="klein">' + meterText(e.m50 * 2) + ' auf 100 g · ' + meterText(e.m50) + ' auf 50 g</div>';
        h += '<div class="klein">Richtwert nach der Lauflänge. Bei Baumwolle und Seide passt er schlechter, weil sie schwerer sind.</div>';
        return h;
      }));
      m.appendChild(s.anzeige(function () {
        var e = suchen(), treffer = e ? e.treffer : [];
        return '<h2>Alle Garnstärken</h2>' + T.GARNSTAERKEN.map(function (k) {
          return '<div class="klasse' + (treffer.indexOf(k) >= 0 ? ' treffer' : '') + '">' +
            '<div class="klasse-kopf"><b>' + esc(k.kurz) + '</b> · Klasse ' + k.nr + (k.kurz === k.name ? '' : ' ' + esc(k.name)) + '</div>' +
            '<div class="klein">Namen: ' + esc(k.us) + (k.uk ? ' · britisch: ' + esc(k.uk) : '') + '</div>' +
            '<div class="klein">Lauflänge: ' + T.lauflaengeText(k, 100) + ' auf 100 g (' + T.lauflaengeText(k, 50) + ' auf 50 g)</div>' +
            '<div class="klein">' + esc(k.maschen) + ' Maschen auf 4 Zoll · Nadel ' + esc(k.nadelMm) + ' mm (US ' + esc(k.nadelUs) + ')</div>' +
            (k.hinweis ? '<div class="klein">' + esc(k.hinweis) + '</div>' : '') +
            '</div>';
        }).join('') +
          '<p class="klein">Lauflänge, Maschenzahl und Nadel sind Richtwerte, keine Norm. Auf der Banderole steht, was der Hersteller empfiehlt.</p>' +
          '<p class="klein">Quelle: Craft Yarn Council, www.YarnStandards.com. Lauflängen und britische Namen nach WEBS (yarn.com).</p>';
      }, 'karte'));
    }
  };

  // F11
  RECHNER['lauflaenge'] = {
    titel: 'Lauflänge umrechnen',
    text: 'Yards und Unzen in Meter auf 50 g und 100 g',
    bauen: function (s, m) {
      m.appendChild(karte('So steht es in der Anleitung', 'zum Beispiel 220 Yards auf 100 Gramm', [
        s.wahl('lEinheit', [['yd', 'Yards'], ['m', 'Meter']], 'yd'),
        s.bezeichnung(s.feld('laenge', 'Yards'), function (w) { return w.lEinheit === 'm' ? 'Meter' : 'Yards'; }),
        s.wahl('gEinheit', [['g', 'Gramm'], ['oz', 'Unzen']], 'g'),
        s.bezeichnung(s.feld('gewicht', 'auf Gramm'), function (w) { return w.gEinheit === 'oz' ? 'auf Unzen' : 'auf Gramm'; })
      ]));
      m.appendChild(s.ergebnis(function (w) {
        var e = R.lauflaengeUmrechnen({ laenge: s.zahl('laenge'), lEinheit: w.lEinheit, gewicht: s.zahl('gewicht'), gEinheit: w.gEinheit });
        if (!e) return '';
        return '<div class="gross">' + meterText(e.m100) + '</div><div class="mittel">auf 100 g</div>' +
          '<div class="gross">' + meterText(e.m50) + '</div><div class="mittel">auf 50 g</div>' +
          '<div class="klein">' + z(e.yd100, 0) + ' Yards auf 100 g · ' + z(e.ydJeUnze, 1) + ' Yards auf 1 Unze</div>' +
          staerkeZeile(e.mJeG);
      }));
      m.appendChild(el('p', { klasse: 'hinweis', text: '1 Yard = 0,9144 m · 1 Unze = 28,35 g' }));
    }
  };

  // F13
  RECHNER['garn-ersetzen'] = {
    titel: 'Garn ersetzen',
    text: 'Wie viele Knäuel von deinem Garn brauchst du?',
    bauen: function (s, m) {
      function wort(k) { return s.w[k] === 'yd' ? 'Yards' : 'Meter'; }
      function inMeter(v, k) { return v > 0 ? (s.w[k] === 'yd' ? R.yardsInMeter(v) : v) : null; }
      m.appendChild(karte('Garn der Anleitung', null, [
        s.wahl('art', [['knaeuel', 'Knäuel'], ['gesamt', 'Gesamtlänge']], 'knaeuel'),
        s.wahl('aEinheit', [['m', 'Meter'], ['yd', 'Yards']], 'm'),
        s.wenn(el('div', null, [
          s.paar(
            s.feld('aKnaeuel', 'Zahl der Knäuel'),
            s.bezeichnung(s.feld('aLaenge', 'Meter je Knäuel'), function () { return wort('aEinheit') + ' je Knäuel'; })
          ),
          s.feld('aGewicht', 'Gramm je Knäuel (wahlweise)')
        ]), function (w) { return w.art !== 'gesamt'; }),
        s.wenn(s.bezeichnung(s.feld('aGesamt', 'Meter insgesamt'), function () { return wort('aEinheit') + ' insgesamt'; }),
          function (w) { return w.art === 'gesamt'; })
      ]));
      m.appendChild(karte('Dein Garn', null, [
        s.wahl('eEinheit', [['m', 'Meter'], ['yd', 'Yards']], 'm'),
        s.paar(
          s.bezeichnung(s.feld('eLaenge', 'Meter je Knäuel'), function () { return wort('eEinheit') + ' je Knäuel'; }),
          s.feld('eGewicht', 'Gramm je Knäuel')
        )
      ]));
      m.appendChild(s.ergebnis(function (w) {
        var gesamt = w.art === 'gesamt';
        var e = R.garnErsetzen({
          gesamtMeter: gesamt ? inMeter(s.zahl('aGesamt'), 'aEinheit') : null,
          knaeuel: gesamt ? null : s.zahl('aKnaeuel'),
          meterJeKnaeuel: gesamt ? null : inMeter(s.zahl('aLaenge'), 'aEinheit'),
          gewichtJeKnaeuel: gesamt ? null : s.zahl('aGewicht'),
          ersatzMeter: inMeter(s.zahl('eLaenge'), 'eEinheit'),
          ersatzGewicht: s.zahl('eGewicht')
        });
        if (!e) return '';
        var h = '<div class="gross">' + e.knaeuel + ' Knäuel</div><div class="mittel">von deinem Garn</div>' +
          '<div class="klein">' + gerundetText(e.roh, e.knaeuel, 'aufgerundet, damit es reicht') + '</div>' +
          '<div class="klein">Die Anleitung braucht ' + meterText(e.gesamtMeter) + '. ' + e.knaeuel + ' Knäuel ' +
          (e.knaeuel === 1 ? 'hat ' : 'haben ') + meterText(e.meter) +
          (e.gramm !== null ? ' und ' + (e.knaeuel === 1 ? 'wiegt ' : 'wiegen ') + grammText(e.gramm) : '') + '.</div>';
        if (e.unterschiedProzent !== null) {
          var u = R.glaetten(e.unterschiedProzent);
          h += '<div class="block"><div class="mittel">Lauflänge auf 100 g</div>' +
            '<div class="klein">Anleitung ' + meterText(e.l100Anleitung) + ' · dein Garn ' + meterText(e.l100Ersatz) + '</div>';
          if (u === 0) h += '<div class="klein">Die Lauflängen sind gleich.</div>';
          else if (Math.abs(u) < 1) h += '<div class="klein">Die Lauflängen sind fast gleich (Unterschied unter 1 %).</div>';
          else {
            h += '<div class="klein">Dein Garn hat ' + Math.round(Math.abs(u)) + ' % ' + (u < 0 ? 'weniger' : 'mehr') +
              ' Lauflänge und ist damit meist ' + (u < 0 ? 'dicker' : 'dünner') + '. Strick vorher eine Maschenprobe.</div>';
          }
          h += '</div>';
        }
        return h;
      }));
    }
  };

  // F14
  RECHNER['zwei-faeden'] = {
    titel: 'Fäden zusammen verstricken',
    text: 'Lauflänge von zwei oder drei Fäden zusammen',
    bauen: function (s, m) {
      m.appendChild(karte('Faden 1', 'Lauflänge laut Banderole', [s.lauf('a')]));
      m.appendChild(karte('Faden 2', null, [s.lauf('b')]));
      m.appendChild(s.ergebnis(function () {
        var l = R.faedenZusammen([s.mJeG('a'), s.mJeG('b'), s.mJeG('c')]);
        if (!l) return '';
        return '<div class="gross">' + meterText(l * 100) + '</div><div class="mittel">auf 100 g, wenn du die Fäden zusammen verstrickst</div>' +
          '<div class="klein">' + meterText(l * 50) + ' auf 50 g</div>';
      }));
      m.appendChild(karte('Faden 3 (wahlweise)', null, [s.lauf('c')]));
    }
  };

  // F15
  RECHNER['rest'] = {
    titel: 'Reicht der Rest?',
    text: 'Meter im Restknäuel und Reihen, die noch gehen',
    bauen: function (s, m) {
      m.appendChild(karte('Wie viele Meter sind noch da?', null, [
        s.feld('rest', 'Gewicht des Rests in Gramm'),
        el('span', { klasse: 'bez', text: 'Lauflänge laut Banderole' }),
        s.lauf('l'),
        s.anzeige(function () {
          var e = R.restMeter(s.zahl('rest'), s.mJeG('l'));
          if (e === null) return '';
          return '<div class="gross">' + meterText(e) + '</div><div class="klein">sind noch im Knäuel</div>';
        })
      ]));
      m.appendChild(karte('Für wie viele Reihen reicht es?', 'Wieg das Knäuel, strick ein paar Reihen oder Runden und wieg es noch einmal.', [
        s.paar(s.feld('vorher', 'Gramm vorher'), s.feld('nachher', 'Gramm nachher')),
        s.feld('reihen', 'Reihen oder Runden dazwischen', { ganz: true }),
        s.anzeige(function () {
          var e = R.reihenAusRest({ vorher: s.zahl('vorher'), nachher: s.zahl('nachher'), reihen: s.ganz('reihen') });
          if (!e) return '';
          if (e.fehler) return warnung('Nach dem Stricken muss das Knäuel leichter sein als vorher.');
          var mJeG = s.mJeG('l');
          return '<div class="gross">' + reihen(e.reihen) + '</div><div class="mittel">' +
            (e.reihen === 1 ? 'oder Runde geht' : 'oder Runden gehen') + ' mit diesem Knäuel noch</div>' +
            '<div class="klein">Eine Reihe braucht ' + z(e.jeReihe, 2) + ' g' +
            (mJeG ? ', das sind ' + meterText(e.jeReihe * mJeG) : '') + '. ' + gerundetText(e.roh, e.reihen, 'abgerundet') + '</div>';
        })
      ]));
      m.appendChild(el('p', { klasse: 'hinweis', text: 'Je mehr Reihen du zwischen dem Wiegen strickst, desto genauer wird es: Eine Küchenwaage zeigt nur ganze Gramm.' }));
    }
  };

  // F16
  RECHNER['garnbedarf'] = {
    titel: 'Garnbedarf für eine Fläche',
    text: 'Aus einem gewogenen Probestück hochrechnen',
    bauen: function (s, m) {
      m.appendChild(karte('Dein Probestück', 'im selben Muster und mit derselben Nadel gestrickt', [
        s.feld('pGewicht', 'Gewicht in Gramm'),
        s.paar(s.feld('pBreite', 'Breite in cm'), s.feld('pHoehe', 'Höhe in cm'))
      ]));
      m.appendChild(karte('Das geplante Stück', 'ein Rechteck, zum Beispiel ein Schal oder eine Decke', [
        s.paar(s.feld('breite', 'Breite in cm'), s.feld('laenge', 'Länge in cm'))
      ]));
      m.appendChild(s.ergebnis(function () {
        var e = R.garnbedarfFlaeche({
          probeGewicht: s.zahl('pGewicht'), probeBreite: s.zahl('pBreite'), probeHoehe: s.zahl('pHoehe'),
          breite: s.zahl('breite'), laenge: s.zahl('laenge'),
          mJeG: s.mJeG('l'), gewichtJeKnaeuel: s.zahl('knaeuel')
        });
        if (!e) return '';
        var h = '<div class="gross">' + grammText(e.gramm) + '</div><div class="mittel">Garn brauchst du dafür</div>';
        if (e.meter !== null) h += '<div class="mittel">Das sind ' + meterText(e.meter) + '.</div>';
        if (e.knaeuel !== null) {
          h += '<div class="gross">' + e.knaeuel + ' Knäuel</div>' +
            '<div class="klein">' + gerundetText(e.knaeuelRoh, e.knaeuel, 'aufgerundet') + '</div>';
        }
        return h;
      }));
      m.appendChild(karte('Dein Garn (wahlweise)', 'für die Meter und die Zahl der Knäuel', [
        el('span', { klasse: 'bez', text: 'Lauflänge laut Banderole' }),
        s.lauf('l'),
        s.feld('knaeuel', 'Gramm je Knäuel')
      ]));
      m.appendChild(el('p', { klasse: 'hinweis', text: 'Je größer das Probestück, desto genauer wird es: Eine Küchenwaage zeigt nur ganze Gramm.' }));
    }
  };

  // F19
  RECHNER['begriffe'] = {
    titel: 'Strickbegriffe Englisch',
    text: 'Abkürzungen wie k2tog, ssk und yo auf Deutsch',
    bauen: function (s, m) {
      m.appendChild(karte(null, null, [
        s.feld('suche', 'Suchen, zum Beispiel k2tog oder Umschlag', { text: true, klein: true })
      ]));
      function eintrag(b) {
        return '<li>' + (b.abk
          ? '<b>' + esc(b.abk) + '</b> <span class="englisch">' + esc(b.en) + '</span>'
          : '<b>' + esc(b.en) + '</b>') +
          '<div class="deutsch">' + esc(b.de) + '</div>' +
          (b.zusatz ? '<div class="klein">' + esc(b.zusatz) + '</div>' : '') + '</li>';
      }
      m.appendChild(s.anzeige(function (w) {
        var liste = T.begriffeSuchen(w.suche);
        if (!liste.length) return '<section class="karte">' + leer('Dazu steht nichts in der Liste.') + '</section>';
        if ((w.suche || '').trim() !== '') {
          return '<section class="karte"><ul class="begriffe">' + liste.map(eintrag).join('') + '</ul></section>';
        }
        return T.GRUPPEN.map(function (g, i) {
          return '<section class="karte"><h2>' + esc(g) + '</h2><ul class="begriffe">' +
            liste.filter(function (b) { return b.gruppe === i; }).map(eintrag).join('') + '</ul></section>';
        }).join('');
      }));
      m.appendChild(el('p', { klasse: 'hinweis', text: 'Manche Anleitungen benutzen ein anderes Wort für dasselbe. Wo die Liste eines kennt, steht es unter „Auch“.' }));
    }
  };

  var GRUPPEN = [
    { titel: 'Maschenprobe', rechner: ['probe-messen', 'probe-zoll'] },
    { titel: 'Mit der Maschenprobe rechnen', rechner: ['mass-in-maschen', 'maschen-in-mass', 'anleitung', 'groesse'] },
    { titel: 'Zunehmen und Abnehmen', rechner: ['in-reihe', 'ueber-laenge'] },
    { titel: 'Nadeln', rechner: ['nadeln', 'rundnadeln'] },
    { titel: 'Garn', rechner: ['garnstaerke', 'lauflaenge', 'garn-ersetzen', 'zwei-faeden', 'rest', 'garnbedarf'] },
    { titel: 'Englische Anleitungen', rechner: ['begriffe'] },
    { titel: 'Umrechnen', rechner: ['laenge', 'garn'] }
  ];

  // ------------------------------------------------------------ Seiten

  function startseite(app) {
    app.appendChild(el('header', { klasse: 'kopf' }, [el('h1', { text: 'Strickrechner' })]));
    GRUPPEN.forEach(function (g) {
      app.appendChild(el('h2', { klasse: 'gruppe-titel', text: g.titel }));
      var nav = el('nav', { klasse: 'menue' });
      g.rechner.forEach(function (id) {
        var r = RECHNER[id];
        nav.appendChild(el('a', { href: '#' + id }, [
          el('span', { klasse: 'titel', text: r.titel }),
          el('span', { klasse: 'text', text: r.text })
        ]));
      });
      app.appendChild(nav);
    });
    app.appendChild(el('p', { klasse: 'fassung', text: 'Fassung ' + FASSUNG }));
  }

  function zeigen() {
    var id = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    var app = document.getElementById('app');
    var leiste = document.getElementById('leiste');
    app.innerHTML = '';
    var r = RECHNER.hasOwnProperty(id) ? RECHNER[id] : null;
    if (!r) {
      startseite(app);
      leiste.hidden = true;
      document.title = 'Strickrechner';
    } else {
      app.appendChild(el('header', { klasse: 'kopf' }, [el('h1', { text: r.titel })]));
      var s = new Seite(id);
      var inhalt = el('main');
      r.bauen(s, inhalt);
      app.appendChild(inhalt);
      s.aktualisieren();
      speichern();
      leiste.hidden = false;
      document.title = r.titel + ' · Strickrechner';
    }
    window.scrollTo(0, 0);
  }

  function start() {
    document.getElementById('zurueck').addEventListener('click', function () {
      location.hash = '';
    });
    window.addEventListener('hashchange', zeigen);
    zeigen();

    // Offline-Datei anmelden; eine neue Fassung meldet sich mit einem Hinweis.
    if ('serviceWorker' in navigator) {
      var hatteFassung = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (hatteFassung) document.getElementById('neu').hidden = false;
      });
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
    document.getElementById('neu').addEventListener('click', function () {
      location.reload();
    });
  }

  start();
})();
