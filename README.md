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
| `speicher.js` | Speicherformat mit Versionsnummer |
| `app.js` | Oberfläche; enthält die Fassungsnummer `FASSUNG` |
| `sw.js` | Offline-Datei; enthält dieselbe `FASSUNG` und die Liste aller Dateien |
| `manifest.webmanifest`, `symbole/` | Name und Symbol auf dem Home-Bildschirm |
| `tests/test.js` | Testskript: `node tests/test.js` |
| `tests/probelauf.py` | Probelauf im Browser in iPhone-Größe unter `/strick-app/`: `python3 tests/probelauf.py [Ordner]` |
| `werkzeug/` | Vorlage des Symbols und Skript, das die PNG-Dateien daraus erzeugt |

## Neue Fassung ausliefern

1. `FASSUNG` in `app.js` und `sw.js` erhöhen (gleicher Wert).
2. Neue Dateien in `DATEIEN` in `sw.js` eintragen.
3. `node tests/test.js` und `python3 tests/probelauf.py` ohne Fehler.
4. Commit auf `main`; GitHub Pages liefert aus.

Was die App kann und können soll, steht im Claude-Projekt "Strick-Umrechner"
in `claude/01_Funktionsumfang.md`.
