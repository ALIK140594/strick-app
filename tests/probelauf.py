"""Probelauf der Strick-App im Browser in iPhone-Groesse (390 x 844 Punkte).

Aufruf im Ordner des Repositorys:
    python3 tests/probelauf.py [Ordner fuer Bildschirmfotos]

Liefert die App wie GitHub Pages unter dem Unterpfad /strick-app/ aus,
spielt jede Ansicht mit Beispieleingaben durch, prueft die erwarteten
Ergebnisse, macht von jeder Ansicht ein Bildschirmfoto und startet die App
zum Schluss ohne Netz. Braucht Playwright mit Chromium.
Endet mit Code 1, wenn etwas nicht stimmt.
"""
import functools
import http.server
import pathlib
import re
import sys
import tempfile
import threading

from playwright.sync_api import sync_playwright

WURZEL = pathlib.Path(__file__).resolve().parent.parent
AUSGABE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(prefix="probelauf-"))
AUSGABE.mkdir(parents=True, exist_ok=True)
FASSUNG = re.search(r"var FASSUNG = '([^']+)';", (WURZEL / "app.js").read_text(encoding="utf-8")).group(1)

fehler = []


def pruefen(bedingung, text):
    if not bedingung:
        fehler.append(text)
        print("FEHLER:", text)


# Server: Ordner mit Unterordner strick-app -> Repository
basis = pathlib.Path(tempfile.mkdtemp(prefix="pages-"))
(basis / "strick-app").symlink_to(WURZEL)


class Leise(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Leise, directory=str(basis)))
threading.Thread(target=server.serve_forever, daemon=True).start()
ADRESSE = f"http://127.0.0.1:{server.server_address[1]}/strick-app/"

with sync_playwright() as p:
    browser = p.chromium.launch()
    kontext = browser.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
        locale="de-DE",
    )
    seite = kontext.new_page()
    konsole = []
    seite.on("console", lambda m: konsole.append(m.text) if m.type == "error" else None)
    seite.on("pageerror", lambda e: konsole.append(str(e)))
    fremd = []
    seite.on("request", lambda r: fremd.append(r.url) if not r.url.startswith(ADRESSE) else None)

    def foto(name):
        seite.screenshot(path=str(AUSGABE / f"{name}.png"), full_page=True)

    def oeffnen(rechner):
        seite.goto(ADRESSE + "#" + rechner)
        seite.wait_for_selector("main")

    def feld(bez, wert, nr=0):
        seite.locator("label.feld", has=seite.locator(".bez", has_text=bez)).nth(nr).locator("input").fill(wert)

    def taste(text):
        seite.get_by_role("button", name=text, exact=True).first.click()

    def ergebnis_text():
        return seite.locator("main").inner_text()

    # Startseite
    seite.goto(ADRESSE)
    seite.wait_for_selector(".menue")
    pruefen(f"Fassung {FASSUNG}" in seite.inner_text("body"), "Fassungsnummer fehlt auf der Startseite")
    pruefen(seite.locator(".menue a").count() == 10, "Startseite zeigt nicht 10 Rechner")
    foto("00-start")

    # F1 Maschenprobe ausmessen, uebernehmen
    oeffnen("probe-messen")
    feld("Maschen gezählt", "24")
    feld("über Breite in cm", "11")
    feld("Reihen gezählt", "33")
    feld("über Höhe in cm", "10,5")
    t = ergebnis_text()
    pruefen("21,8 Maschen" in t and "31,4 Reihen" in t, "F1: Ergebnis falsch: " + t)
    taste("Als meine Maschenprobe übernehmen")
    pruefen("Das ist jetzt deine Maschenprobe" in ergebnis_text(), "F1: Uebernehmen ohne Bestaetigung")
    foto("01-maschenprobe-ausmessen")
    feld("Maschen gezählt", "21,5")
    feld("über Breite in cm", "10")
    pruefen("21,5 Maschen" in ergebnis_text(), "F1: halbe Maschen werden nicht angenommen")
    feld("Maschen gezählt", "24")
    feld("über Breite in cm", "11")

    # F6
    oeffnen("probe-zoll")
    feld("Maschen", "20")
    feld("Reihen", "28")
    t = ergebnis_text()
    pruefen("19,7 Maschen" in t and "27,6 Reihen" in t, "F6: Ergebnis falsch: " + t)
    foto("06-4-zoll")

    # F2 mit eigener Maschenprobe 22 / 30
    oeffnen("mass-in-maschen")
    feld("Maschen", "22")
    feld("Reihen", "30")
    feld("Breite in cm", "45")
    feld("Länge in cm", "40")
    feld("Maschenzahl teilbar durch", "4")
    feld("plus Randmaschen", "2")
    t = ergebnis_text()
    pruefen("98 Maschen" in t and "44,5 cm" in t and "102 Maschen" in t and "120 Reihen" in t, "F2: Ergebnis falsch: " + t)
    foto("02-mass-in-maschen")
    # sehr schmal mit Teilung: das Raster rundet auf 0, die naechste Moeglichkeit gilt
    feld("plus Randmaschen", "")
    feld("Breite in cm", "0,5")
    t = ergebnis_text()
    pruefen("4 Maschen" in t and "Weniger geht mit dieser Teilung nicht" in t, "F2 schmal mit Teilung: " + t)
    feld("Maschenzahl teilbar durch", "")
    feld("Breite in cm", "0,2")
    pruefen("schmaler als eine Masche" in ergebnis_text(), "F2 schmal ohne Teilung: Meldung fehlt")
    feld("Breite in cm", "45")
    feld("Maschenzahl teilbar durch", "4")
    feld("plus Randmaschen", "2")
    # F8 im cm-Modus: Hinweis spricht von Laenge
    oeffnen("ueber-laenge")
    feld("Maschen jetzt", "48")
    feld("Maschen am Ende", "72")
    taste("Zentimeter")
    feld("Länge dafür in cm", "26,7")
    pruefen("gib eine kürzere Länge ein" in ergebnis_text(), "F8 cm: Hinweis spricht nicht von Laenge")
    taste("Reihen oder Runden")

    # Die Maschenprobe gilt in allen Rechnern
    oeffnen("maschen-in-mass")
    pruefen(seite.locator("label.feld", has=seite.locator(".bez", has_text="Maschen")).first.locator("input").input_value() == "22",
            "Maschenprobe wird nicht in andere Rechner uebernommen")
    feld("Maschen", "100", 1)
    feld("Reihen", "75", 1)
    t = ergebnis_text()
    pruefen("45,5 cm" in t and "25 cm" in t, "F3: Ergebnis falsch: " + t)
    foto("03-maschen-in-mass")

    # F4: Anleitung 20 M auf 4 Zoll, eigene 22 auf 10 cm -> 100 M ergeben 112
    oeffnen("anleitung")
    taste("auf 4 Zoll")
    feld("Maschen", "20", 0)
    feld("Reihen", "28", 0)
    feld("Maschen in der Anleitung", "100")
    pruefen(seite.locator("label.feld", has=seite.locator(".bez", has_text="Maschen in der Anleitung")).count() == 2,
            "F4: Liste waechst nicht")
    feld("Maschen in der Anleitung", "40", 1)
    feld("Reihen in der Anleitung", "56")
    t = ergebnis_text()
    pruefen("112 Maschen" in t and "50,9 cm" in t and "50,8 cm" in t, "F4: Ergebnis falsch: " + t)
    foto("04-anleitung")

    # F5
    oeffnen("groesse")
    feld("Breite des Strickstücks in cm", "100")
    feld("Größe", "S")
    feld("Maschen", "200", 1)
    feld("Größe", "M", 1)
    feld("Maschen", "220", 2)
    t = ergebnis_text()
    pruefen("S: 90,9 cm" in t and "9,1 cm schmaler" in t and "genau dein Wunschmaß" in t, "F5: Ergebnis falsch: " + t)
    foto("05-groesse")

    # F7
    oeffnen("in-reihe")
    feld("Maschen auf der Nadel", "52")
    feld("Zunahmen", "6")
    t = ergebnis_text()
    pruefen("4 Maschen stricken, 1 Masche zunehmen" in t and "58 Maschen" in t, "F7 flach: Ergebnis falsch: " + t)
    foto("07-in-reihe-flach")
    taste("In Runden")
    t = ergebnis_text()
    pruefen("2-mal diese Folge" in t, "F7 rund: Ergebnis falsch: " + t)
    taste("Abnehmen")
    pruefen(seite.locator(".bez", has_text="Abnahmen").count() == 1, "F7: Bezeichnung wechselt nicht")
    feld("Abnahmen", "30")
    pruefen("höchstens halb so viele" in ergebnis_text(), "F7: Warnung fehlt")
    feld("Abnahmen", "5")
    foto("07-in-reihe-rund-ab")
    # flach, sehr viele Abnahmen: nichts am Rand
    taste("In Reihen")
    feld("Maschen auf der Nadel", "60")
    feld("Abnahmen", "20")
    t = ergebnis_text()
    pruefen("19-mal: 1 Masche stricken" in t and "Zum Schluss 1 Masche stricken" in t and "am Rand" not in t,
            "F7 flach dicht: Ergebnis falsch: " + t)
    feld("Abnahmen", "26")
    pruefen("am Rand" not in ergebnis_text(), "F7 flach: Randwarnung bei 60/26 zu Unrecht")
    feld("Abnahmen", "30")
    pruefen("liegt eine Abnahme am Rand" in ergebnis_text(), "F7 flach: Randwarnung fehlt")
    foto("07-in-reihe-flach-ab-dicht")
    taste("Zunehmen")
    feld("Maschen auf der Nadel", "6")
    feld("Zunahmen", "6")
    pruefen("höchstens 5 Maschen zunehmen" in ergebnis_text(), "F7 flach: Warnung Zunahmen fehlt")
    feld("Maschen auf der Nadel", "52")
    taste("In Runden")
    taste("Abnehmen")
    feld("Abnahmen", "5")

    # F8
    oeffnen("ueber-laenge")
    feld("Maschen jetzt", "48")
    feld("Maschen am Ende", "72")
    feld("Reihen dafür", "80")
    t = ergebnis_text()
    pruefen("12-mal je 2 Maschen zunehmen" in t and "8-mal in jeder 6. Reihe" in t and "4-mal in jeder 8. Reihe" in t
            and "liegt in Reihe 80 von 80" in t, "F8: Ergebnis falsch: " + t)
    foto("08-ueber-laenge")
    taste("Zentimeter")
    feld("Länge dafür in cm", "26,7")
    t = ergebnis_text()
    pruefen("80 Reihen" in t, "F8 cm: Ergebnis falsch: " + t)
    feld("Maschen am Ende", "71")
    pruefen("70 oder 72" in ergebnis_text(), "F8: Meldung nicht teilbar fehlt")
    feld("Maschen jetzt", "2")
    feld("Maschen am Ende", "1")
    pruefen("Von 2 Maschen aus kannst du nicht um 2 Maschen abnehmen" in ergebnis_text(), "F8: Meldung keine Abnahme fehlt")
    feld("Maschen jetzt", "48")
    feld("Maschen am Ende", "72")
    foto("08-ueber-laenge-cm")

    # F17
    oeffnen("laenge")
    feld("Zentimeter", "10")
    pruefen("3,94 Zoll" in ergebnis_text() and "3 7/8" in ergebnis_text(), "F17 cm: Ergebnis falsch")
    taste("Zoll in cm")
    feld("Zoll, ganze Zahl", "12")
    taste("7/8")
    pruefen("32,7 cm" in ergebnis_text(), "F17 Zoll: Ergebnis falsch: " + ergebnis_text())
    foto("17-laenge")

    # F18
    oeffnen("garn")
    feld("Länge", "100")
    feld("Gewicht", "1")
    t = ergebnis_text()
    pruefen("91,4 Meter" in t and "28,3 Gramm" in t, "F18: Ergebnis falsch: " + t)
    foto("18-garn")

    # Eingaben bleiben nach dem Neuladen erhalten
    oeffnen("in-reihe")
    seite.reload()
    seite.wait_for_selector("main")
    pruefen("2 Maschen zusammenstricken" in ergebnis_text(), "Eingaben nach Neuladen verloren")

    # Zurueck zur Startseite ueber die Leiste
    taste("‹ Alle Rechner")
    seite.wait_for_selector(".menue")

    # Ohne Netz starten
    seite.evaluate("navigator.serviceWorker.ready.then(() => true)")
    seite.reload()  # jetzt unter Kontrolle der Offline-Datei
    seite.wait_for_selector(".menue")
    pruefen(seite.evaluate("!!navigator.serviceWorker.controller"), "Offline-Datei steuert die Seite nicht")
    kontext.set_offline(True)
    seite.reload()
    seite.wait_for_selector(".menue")
    pruefen(f"Fassung {FASSUNG}" in seite.inner_text("body"), "Ohne Netz: Startseite fehlt")
    oeffnen("anleitung")
    pruefen("112 Maschen" in ergebnis_text(), "Ohne Netz: Rechner rechnet nicht")
    neue = kontext.new_page()
    neue.goto(ADRESSE)
    neue.wait_for_selector(".menue")
    pruefen(neue.evaluate("document.querySelector('link[rel=stylesheet]').sheet !== null"), "Ohne Netz: Aussehen fehlt")
    neue.screenshot(path=str(AUSGABE / "99-ohne-netz.png"))
    kontext.set_offline(False)

    pruefen(not konsole, "Fehler in der Konsole: " + "; ".join(konsole))
    pruefen(not fremd, "Anfragen an fremde Adressen: " + "; ".join(fremd))
    browser.close()

server.shutdown()
print("Bildschirmfotos:", AUSGABE)
print("Probelauf ohne Fehler." if not fehler else f"{len(fehler)} Fehler im Probelauf.")
sys.exit(1 if fehler else 0)
