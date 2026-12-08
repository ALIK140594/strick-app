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

    def erg():
        """Nur der Ergebniskasten, ohne Tabellen darunter."""
        return seite.locator(".ergebnis").first.inner_text()

    def karte_text(titel):
        return seite.locator("section.karte", has=seite.locator("h2", has_text=titel)).first.inner_text()

    def taste_nr(text, nr):
        seite.get_by_role("button", name=text, exact=True).nth(nr).click()

    # Startseite
    seite.goto(ADRESSE)
    seite.wait_for_selector(".menue")
    pruefen(f"Fassung {FASSUNG}" in seite.inner_text("body"), "Fassungsnummer fehlt auf der Startseite")
    pruefen(seite.locator(".menue a").count() == 19, "Startseite zeigt nicht 19 Rechner")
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
    pruefen("Oder mit nur einem Abstand" in t and "12-mal in jeder 6. Reihe" in t and "danach 8 Reihen ohne Zunahme" in t,
            "F8: Vorschlag mit nur einem Abstand fehlt: " + t)
    foto("08-ueber-laenge")
    feld("Reihen dafür", "72")
    pruefen("Oder mit nur einem Abstand" not in ergebnis_text(), "F8: zweiter Vorschlag, obwohl es aufgeht")
    feld("Reihen dafür", "80")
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

    # F9 Nadelstaerken
    oeffnen("nadeln")
    feld("US-Größe", "6")
    t = erg()
    pruefen("4 mm" in t and "4,25 mm" in t and "UK alt 8" in t and "mehrere Stärken" in t, "F9 US 6: " + t)
    pruefen(seite.locator("tr.treffer").count() == 2, "F9: US 6 markiert nicht 2 Zeilen")
    foto("09-nadeln-us")
    feld("US-Größe", "10,5")
    t = erg()
    pruefen("6,5 mm" in t and "US 10½" in t and "UK alt 3" in t, "F9 US 10,5: " + t)
    feld("US-Größe", "12")
    pruefen("steht nicht in der Tabelle" in erg(), "F9: Meldung fuer unbekannte US-Groesse fehlt")
    feld("US-Größe", "1,5")
    t = erg()
    pruefen("2,5 mm" in t and "US 1½ bei manchen Anbietern" in t and "keine US-Größe" not in t, "F9 US 1,5: " + t)
    feld("US-Größe", "36")
    t = erg()
    pruefen("20 mm" in t and "US 36 bei manchen Anbietern" in t, "F9 US 36: " + t)
    pruefen("(36)" in seite.locator("tr.treffer").inner_text(), "F9: Tabelle zeigt (36) nicht")
    feld("US-Größe", "17")
    pruefen(seite.locator("tr.treffer").count() == 3 and "12,75 mm" in erg(), "F9 US 17: " + erg())
    taste("Millimeter")
    feld("Stärke in Millimetern", "4,5")
    t = erg()
    pruefen("US 7" in t and "UK alt 7" in t, "F9 4,5 mm: " + t)
    feld("Stärke in Millimetern", "3,3")
    t = erg()
    pruefen("steht nicht in der Tabelle" in t and "3,25 mm" in t and "3,5 mm" in t, "F9 3,3 mm: " + t)
    feld("Stärke in Millimetern", "7")
    t = erg()
    pruefen("US 10¾ bei manchen Anbietern" in t and "UK alt 2" in t, "F9 7 mm: " + t)
    feld("Stärke in Millimetern", "7,5")
    t = erg()
    pruefen("keine US-Größe" in t and "UK alt 1" in t, "F9 7,5 mm: " + t)
    taste("UK alt")
    feld("Alte britische Größe", "8")
    t = erg()
    pruefen("4 mm" in t and "US 6" in t, "F9 UK 8: " + t)
    pruefen(seite.locator("tr.treffer").count() == 1, "F9: UK 8 markiert nicht genau 1 Zeile")
    pruefen(seite.locator(".tabelle tbody tr").count() == 33, "F9: Tabelle hat nicht 33 Zeilen")
    foto("09-nadeln-uk")

    # F10 Rundnadeln (Maschenprobe 22 / 30 ist gespeichert)
    oeffnen("rundnadeln")
    feld("Länge in Zoll", "32")
    t = karte_text("Länge umrechnen")
    pruefen("80 cm" in t and "81,3 cm" in t, "F10 32 Zoll: " + t)
    feld("Länge in Zoll", "36")
    t = karte_text("Länge umrechnen")
    pruefen("91,4 cm" in t and "80 cm (32 Zoll)" in t and "100 cm (40 Zoll)" in t, "F10 36 Zoll: " + t)
    feld("Maschen auf der Nadel", "110")
    t = karte_text("Welche Länge passt")
    pruefen("50 cm Umfang" in t and "höchstens 50 cm" in t, "F10 110 Maschen: " + t)
    foto("10-rundnadeln")
    taste("cm in Zoll")
    feld("Länge in cm", "120")
    pruefen("47 Zoll" in karte_text("Länge umrechnen"), "F10 120 cm: " + karte_text("Länge umrechnen"))
    feld("Maschen auf der Nadel", "50")
    pruefen("Nadelspiel" in karte_text("Welche Länge passt") and "Magic Loop" in karte_text("Welche Länge passt"),
            "F10: Hinweis fuer kleine Runden fehlt")
    feld("Länge in cm", "22")
    t = karte_text("Länge umrechnen")
    pruefen("Die nächste dort: 25 cm (10 Zoll)" in t, "F10 22 cm: " + t)
    feld("Länge in cm", "120")
    feld("Maschen auf der Nadel", "200")
    pruefen("höchstens 80 cm" in karte_text("Welche Länge passt"), "F10 200 Maschen: " + karte_text("Welche Länge passt"))
    taste("Zoll in cm")
    feld("Länge in Zoll", "32")

    # F12 Garnstaerken
    oeffnen("garnstaerke")
    feld("Meter", "125")
    feld("auf Gramm", "50")
    t = erg()
    pruefen("Sport" in t and "Klasse 2 · Fine" in t and "Sport, Baby" in t and "5 ply" in t and "250 m auf 100 g" in t,
            "F12 125 m auf 50 g: " + t)
    pruefen(seite.locator(".klasse.treffer").count() == 1, "F12: markiert nicht genau 1 Klasse")
    foto("12-garnstaerke")
    feld("Meter", "500")
    feld("auf Gramm", "100")
    pruefen("zwischen Lace und Fingering" in erg(), "F12 500 m auf 100 g: " + erg())
    feld("Meter", "350")
    pruefen("Fingering oder Sport" in erg() and seite.locator(".klasse.treffer").count() == 2, "F12 Grenzwert: " + erg())
    feld("Meter", "200")
    pruefen("DK" in erg() and "Klasse 3 · Light" in erg(), "F12 200 m auf 100 g: " + erg())
    pruefen(seite.locator(".klasse").count() == 8, "F12: nicht 8 Klassen")

    # F11 Lauflaenge umrechnen
    oeffnen("lauflaenge")
    feld("Yards", "220")
    feld("auf Gramm", "100")
    t = erg()
    pruefen("201,2 m" in t and "100,6 m" in t and "62,4 Yards auf 1 Unze" in t and "(Richtwert): DK" in t, "F11: " + t)
    foto("11-lauflaenge")
    taste("Unzen")
    feld("Yards", "437")
    feld("auf Unzen", "4")
    t = erg()
    pruefen("352,4 m" in t and "176,2 m" in t, "F11 Unzen: " + t)
    taste("Gramm")
    feld("Yards", "220")
    feld("auf Gramm", "100")

    # F13 Garn ersetzen
    oeffnen("garn-ersetzen")
    feld("Zahl der Knäuel", "10")
    feld("Meter je Knäuel", "125", 0)
    feld("Gramm je Knäuel (wahlweise)", "50")
    feld("Meter je Knäuel", "210", 1)
    feld("Gramm je Knäuel", "100", 1)
    t = erg()
    pruefen("6 Knäuel" in t and "5,95" in t and "1250 m" in t and "1260 m" in t and "600 g" in t
            and "250 m" in t and "210 m" in t and "16 % weniger" in t and "dicker" in t, "F13: " + t)
    foto("13-garn-ersetzen")
    # knapp ueber einer ganzen Zahl: 6 x 100,1 m gegen 200 m = 3,003 -> 4 (Fund der Zweitpruefung)
    feld("Zahl der Knäuel", "6")
    feld("Meter je Knäuel", "100,1", 0)
    feld("Meter je Knäuel", "200", 1)
    t = erg()
    pruefen("4 Knäuel" in t and "Genau gerechnet 3,003" in t, "F13 knapp ueber 3: " + t)
    # fast gleiche Lauflaenge: 199 gegen 200 m auf 100 g
    feld("Zahl der Knäuel", "1")
    feld("Meter je Knäuel", "100", 0)
    feld("Meter je Knäuel", "199", 1)
    t = erg()
    pruefen("1 Knäuel hat 199 m und wiegt 100 g" in t and "fast gleich" in t, "F13 fast gleich: " + t)
    # Beispiel Lion Brand: 8 Knaeuel zu 100 Yards, Ersatz 85 Yards -> 10
    taste_nr("Yards", 0)
    taste_nr("Yards", 1)
    feld("Zahl der Knäuel", "8")
    feld("Yards je Knäuel", "100", 0)
    feld("Gramm je Knäuel (wahlweise)", "")
    feld("Yards je Knäuel", "85", 1)
    t = erg()
    pruefen("10 Knäuel" in t and "9,41" in t and "Lauflänge auf 100 g" not in t, "F13 Yards: " + t)
    # Beispiel Wool Warehouse: 1200 m insgesamt, 75 m je Knaeuel -> 16
    taste("Gesamtlänge")
    taste_nr("Meter", 0)
    taste_nr("Meter", 1)
    feld("Meter insgesamt", "1200")
    feld("Meter je Knäuel", "75", 1)
    t = erg()
    pruefen("16 Knäuel" in t and "Das geht genau auf" in t, "F13 Gesamtlänge: " + t)
    taste("Knäuel")
    feld("Zahl der Knäuel", "10")
    feld("Meter je Knäuel", "125", 0)
    feld("Gramm je Knäuel (wahlweise)", "50")
    feld("Meter je Knäuel", "210", 1)

    # F14 Faeden zusammen
    oeffnen("zwei-faeden")
    feld("Meter", "400", 0)
    feld("auf Gramm", "100", 0)
    feld("Meter", "200", 1)
    feld("auf Gramm", "100", 1)
    t = erg()
    pruefen("133,3 m" in t and "66,7 m" in t, "F14: " + t)
    foto("14-faeden-zusammen")

    # F15 Reicht der Rest
    oeffnen("rest")
    feld("Gewicht des Rests in Gramm", "37")
    feld("Meter", "210")
    feld("auf Gramm", "100")
    pruefen("77,7 m" in karte_text("Wie viele Meter"), "F15 Meter: " + karte_text("Wie viele Meter"))
    feld("Gramm vorher", "10,0")
    feld("Gramm nachher", "9,6")
    feld("Reihen oder Runden dazwischen", "1")
    t = karte_text("Für wie viele Reihen")
    pruefen("24 Reihen" in t and "oder Runden" in t and "0,4 g" in t and "0,8 m" in t and "Das geht genau auf" in t, "F15 Reihen: " + t)
    foto("15-rest")
    feld("Gramm nachher", "11")
    pruefen("leichter sein" in karte_text("Für wie viele Reihen"), "F15: Meldung fehlt")
    feld("Gramm nachher", "9,6")

    # F16 Garnbedarf
    oeffnen("garnbedarf")
    feld("Gewicht in Gramm", "8")
    feld("Breite in cm", "12", 0)
    feld("Höhe in cm", "12")
    feld("Breite in cm", "50", 1)
    feld("Länge in cm", "180")
    pruefen("500 g" in erg() and "Knäuel" not in erg(), "F16 ohne Garn: " + erg())
    feld("Meter", "210")
    feld("auf Gramm", "100")
    feld("Gramm je Knäuel", "50")
    t = erg()
    pruefen("500 g" in t and "1050 m" in t and "10 Knäuel" in t and "Das geht genau auf" in t, "F16: " + t)
    foto("16-garnbedarf")

    # F19 Strickbegriffe
    oeffnen("begriffe")
    pruefen(seite.locator(".begriffe li").count() > 100, "F19: Liste zu kurz")
    foto("19-begriffe")
    feld("Suchen", "k2tog")
    pruefen(seite.locator(".begriffe li").count() == 1 and "2 Maschen rechts zusammenstricken" in ergebnis_text(),
            "F19 k2tog: " + ergebnis_text())
    feld("Suchen", "Umschlag")
    pruefen("yarn over" in ergebnis_text(), "F19 Umschlag: " + ergebnis_text())
    feld("Suchen", "xyzxyz")
    pruefen("Dazu steht nichts in der Liste" in ergebnis_text(), "F19: Meldung fehlt")
    feld("Suchen", "cast off")
    pruefen("abketten" in seite.locator(".begriffe li").first.inner_text(), "F19 cast off: erster Treffer ist nicht abketten")
    feld("Suchen", "abketten")
    pruefen("bind off" in seite.locator(".begriffe li").first.inner_text(), "F19 abketten: erster Treffer ist nicht bind off")
    feld("Suchen", "ssk")
    pruefen("neigt sich nach links" in ergebnis_text(), "F19 ssk: " + ergebnis_text())
    foto("19-begriffe-suche")
    feld("Suchen", "")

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
    oeffnen("nadeln")
    pruefen("US 6" in erg(), "Ohne Netz: Tabellen fehlen")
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
