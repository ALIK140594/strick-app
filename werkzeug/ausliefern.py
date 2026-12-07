"""Liefert eine neue Fassung der Strick-App aus.

Aufruf im Ordner des Repositorys:
    python3 werkzeug/ausliefern.py --nachricht "Satz, was die Fassung bringt." [--anhang "Zeilen"] [--fassung 1.1]
    python3 werkzeug/ausliefern.py --nur-pruefen
    python3 werkzeug/ausliefern.py --nachricht "..." --ohne-hochladen

Ablauf:
1. Fassungsnummer FASSUNG in app.js und sw.js erhoehen (Standard: hinten um 1,
   also 1.0 -> 1.1; mit --fassung frei waehlbar, zum Beispiel 2.0).
2. Testskript (node tests/test.js) und Probelauf (python3 tests/probelauf.py)
   laufen lassen. Schlaegt eines fehl, wird die Fassungsnummer zurueckgesetzt
   und nichts hochgeladen.
3. Commit auf main mit der Nachricht (und dem Anhang, z. B. den Zeilen zur
   Urheberschaft) und Push zu GitHub.
4. Wenn das Programm gh da ist: auf die Auslieferung durch GitHub Pages warten
   (bis 6 Minuten) und melden, ob sie erfolgreich war.

Nicht enthalten, weil es kein Skript erledigen kann: die Zweitpruefung neuer
Formeln durch den Unteragenten und das Ansehen der Bildschirmfotos.
"""
import argparse
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import time

WURZEL = pathlib.Path(__file__).resolve().parent.parent
DATEIEN_MIT_FASSUNG = ["app.js", "sw.js"]
MUSTER = re.compile(r"var FASSUNG = '([^']+)';")


def lies_fassung():
    werte = {}
    for datei in DATEIEN_MIT_FASSUNG:
        treffer = MUSTER.search((WURZEL / datei).read_text(encoding="utf-8"))
        if not treffer:
            sys.exit(f"FASSUNG in {datei} nicht gefunden.")
        werte[datei] = treffer.group(1)
    if len(set(werte.values())) != 1:
        sys.exit(f"FASSUNG ist nicht ueberall gleich: {werte}")
    return next(iter(werte.values()))


def naechste_fassung(alt):
    teile = alt.split(".")
    if len(teile) != 2 or not all(t.isdigit() for t in teile):
        sys.exit(f"Fassung {alt!r} hat nicht die Form Zahl.Zahl; bitte --fassung angeben.")
    return f"{teile[0]}.{int(teile[1]) + 1}"


def setze_fassung(neu):
    for datei in DATEIEN_MIT_FASSUNG:
        pfad = WURZEL / datei
        text = pfad.read_text(encoding="utf-8")
        pfad.write_text(MUSTER.sub(f"var FASSUNG = '{neu}';", text, count=1), encoding="utf-8")


def laufen(befehl, zeigen=True):
    ergebnis = subprocess.run(befehl, cwd=WURZEL, capture_output=True, text=True)
    if zeigen:
        ausgabe = (ergebnis.stdout + ergebnis.stderr).strip().splitlines()
        for zeile in ausgabe[-15:]:
            print("   ", zeile)
    return ergebnis


def pruefen():
    print("Testskript ...")
    if laufen(["node", "tests/test.js"]).returncode != 0:
        return False
    ordner = tempfile.mkdtemp(prefix="probelauf-")
    print("Probelauf in iPhone-Groesse unter /strick-app/ ...")
    if laufen([sys.executable, "tests/probelauf.py", ordner]).returncode != 0:
        return False
    print("Bildschirmfotos zum Ansehen:", ordner)
    return True


def auf_auslieferung_warten(commit):
    if laufen(["gh", "--version"], zeigen=False).returncode != 0:
        print("gh nicht vorhanden: Auslieferung auf github.com unter Actions pruefen.")
        return
    print("Warte auf GitHub Pages ...")
    ende = time.time() + 360
    while time.time() < ende:
        time.sleep(20)
        r = laufen(["gh", "api", "repos/ALIK140594/strick-app/actions/runs?per_page=5"], zeigen=False)
        if r.returncode != 0:
            continue
        for lauf in json.loads(r.stdout).get("workflow_runs", []):
            if lauf.get("head_sha", "").startswith(commit):
                if lauf.get("status") == "completed":
                    print("Auslieferung:", lauf.get("conclusion"))
                    return
                break
    print("Die Auslieferung ist nach 6 Minuten nicht fertig. Haengt sie in der Warteschlange,"
          " hilft ein leerer Commit (git commit --allow-empty) mit Push.")


def main():
    p = argparse.ArgumentParser(description="Neue Fassung der Strick-App ausliefern.")
    p.add_argument("--nachricht", help="Commit-Beschreibung in einem Satz")
    p.add_argument("--anhang", default="", help="Zeilen am Ende der Commit-Nachricht")
    p.add_argument("--fassung", help="neue Fassungsnummer, z. B. 2.0 (Standard: hinten um 1 erhoehen)")
    p.add_argument("--nur-pruefen", action="store_true", help="nur Testskript und Probelauf, nichts aendern")
    p.add_argument("--ohne-hochladen", action="store_true", help="Fassung erhoehen und pruefen, aber nicht committen")
    a = p.parse_args()

    alt = lies_fassung()
    if a.nur_pruefen:
        print(f"Fassung bleibt {alt}.")
        sys.exit(0 if pruefen() else 1)
    if not a.nachricht and not a.ohne_hochladen:
        sys.exit("Bitte --nachricht angeben.")

    neu = a.fassung or naechste_fassung(alt)
    print(f"Fassung {alt} -> {neu}")
    setze_fassung(neu)
    if not pruefen():
        setze_fassung(alt)
        sys.exit(f"Pruefung fehlgeschlagen. Fassung zurueck auf {alt}, nichts hochgeladen.")
    if a.ohne_hochladen:
        print(f"Geprueft, Fassung {neu} gesetzt, nicht hochgeladen.")
        return

    nachricht = a.nachricht.strip()
    if a.anhang.strip():
        nachricht += "\n\n" + a.anhang.strip()
    laufen(["git", "add", "-A"])
    if laufen(["git", "commit", "-q", "-m", nachricht]).returncode != 0:
        sys.exit("Commit fehlgeschlagen.")
    if laufen(["git", "push", "origin", "main"]).returncode != 0:
        sys.exit("Push fehlgeschlagen; der Commit liegt nur lokal.")
    commit = laufen(["git", "rev-parse", "--short", "HEAD"], zeigen=False).stdout.strip()
    print(f"Fassung {neu} hochgeladen (Commit {commit}).")
    auf_auslieferung_warten(commit)


if __name__ == "__main__":
    main()
