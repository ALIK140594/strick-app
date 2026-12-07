"""Erzeugt die Symbole der App (PNG) aus werkzeug/symbol.svg.
Aufruf im Ordner des Repositorys: python3 werkzeug/symbole_erzeugen.py
Braucht Playwright mit Chromium."""
import pathlib
from playwright.sync_api import sync_playwright

WURZEL = pathlib.Path(__file__).resolve().parent.parent
svg = (WURZEL / "werkzeug" / "symbol.svg").read_text(encoding="utf-8")
with sync_playwright() as p:
    browser = p.chromium.launch()
    for groesse in (180, 192, 512):
        seite = browser.new_page(viewport={"width": groesse, "height": groesse})
        seite.set_content(
            "<html><body style='margin:0'>"
            + svg.replace('width="512" height="512"', f'width="{groesse}" height="{groesse}"')
            + "</body></html>"
        )
        ziel = WURZEL / "symbole" / f"symbol-{groesse}.png"
        seite.screenshot(path=str(ziel), clip={"x": 0, "y": 0, "width": groesse, "height": groesse})
        print("geschrieben:", ziel.relative_to(WURZEL))
    browser.close()
