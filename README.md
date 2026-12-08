# strick-app

Strickrechner: eine Web-App für das iPhone, die beim Stricken das Umrechnen abnimmt.
Sie läuft im Browser, lässt sich über Safari auf den Home-Bildschirm legen und
funktioniert danach ohne Internet. Sie lädt nichts von fremden Servern und sendet
nichts; Eingaben bleiben nur auf dem Gerät.

Adresse: https://alik140594.github.io/strick-app/

## Dateien

| Datei | Zweck |
|-------|-------|
| `index.html` | Seite der App |
| `stil.css` | Aussehen |
| `rechnen.js` | alle Rechenfunktionen, ohne Oberfläche |
| `tabellen.js` | Tabellen mit Quellenangabe und Suche: Nadelstärken, Rundnadel-Längen, Garnstärken, englische Strickbegriffe |
| `speicher.js` | Speicherformat mit Versionsnummer |
| `app.js` | Oberfläche; enthält die Fassungsnummer `FASSUNG` |
| `sw.js` | Offline-Datei; enthält dieselbe `FASSUNG` und die Liste aller Dateien |
| `manifest.webmanifest`, `symbole/` | Name und Symbol auf dem Home-Bildschirm |
| `tests/test.js` | Testskript: `node tests/test.js` |
| `tests/probelauf.py` | Probelauf im Browser in iPhone-Größe unter `/strick-app/`: `python3 tests/probelauf.py [Ordner]` |
| `werkzeug/` | Vorlage des Symbols, Skript für die PNG-Dateien daraus, Auslieferungsskript |

## Neue Fassung ausliefern

1. Neue Dateien in `DATEIEN` in `sw.js` eintragen (das Testskript meldet, wenn eine fehlt).
2. Bei neuen Formeln, Regeln oder Tabellen: Zweitprüfung durch den Unteragenten.
3. `python3 werkzeug/ausliefern.py --nachricht "Satz, was die Fassung bringt." --anhang "Zeilen zur Urheberschaft"`
   erhöht `FASSUNG` in `app.js` und `sw.js`, lässt Testskript und Probelauf laufen und lädt nur bei
   fehlerfreiem Ergebnis auf `main` hoch; danach wartet es auf GitHub Pages.
   `--nur-pruefen` prüft ohne Änderung, `--ohne-hochladen` setzt die Fassung und prüft, ohne hochzuladen,
   `--fassung 2.0` wählt die Nummer selbst.
4. Die Bildschirmfotos aus dem Probelauf ansehen.

Was die App kann und können soll, steht im Claude-Projekt "Strick-Umrechner"
in `claude/01_Funktionsumfang.md`.
