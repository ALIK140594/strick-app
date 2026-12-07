/*
 * app.js - Oberflaeche der Strick-App.
 * Rechnet nichts selbst, sondern ruft rechnen.js auf. Merkt sich die
 * Eingaben ueber speicher.js. Ergebnisse erscheinen beim Tippen.
 */
(function () {
  'use strict';

  var FASSUNG = '1.0';

  var R = window.Rechnen;
  var S = window.Speicher;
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
  // opt: { ganz: nur ganze Zahlen, text: freier Text }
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
    if (opt.text) input.setAttribute('autocapitalize', 'characters');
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

  var GRUPPEN = [
    { titel: 'Maschenprobe', rechner: ['probe-messen', 'probe-zoll'] },
    { titel: 'Mit der Maschenprobe rechnen', rechner: ['mass-in-maschen', 'maschen-in-mass', 'anleitung', 'groesse'] },
    { titel: 'Zunehmen und Abnehmen', rechner: ['in-reihe', 'ueber-laenge'] },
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
