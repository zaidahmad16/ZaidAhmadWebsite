#!/usr/bin/env python3
"""Share cards, the pictures (1200 by 630, drawn at twice that) that show when a link to the site is posted somewhere.

Each one is a photo of scripts/card.html, which draws the page's own chart with the site's own scripts and data.
Needs Chrome or Chromium, and Pillow.

    python3 scripts/cards.py             all of them, into static/images/og/, and the French ones into static/images/og/fr/
    python3 scripts/cards.py loan ds     only those, by their key in static/js/projects.js
"""
import http.server
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import threading

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "static" / "images" / "og"


def pages():
    """The key of each card and the file it goes in."""
    listed = re.findall(r"key: '(\w+)', id: '([\w-]+)', name", (ROOT / "static/js/projects.js").read_text())
    found = {key: name for key, name in listed if (ROOT / "projects" / f"{name}.html").exists()}
    return {"home": "index", **found, "kernel": "linux-kernel-patch"}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, *args):
        pass


def main():
    chrome = next((c for c in ("google-chrome", "chromium", "chromium-browser") if shutil.which(c)), None)
    if not chrome:
        sys.exit("Chrome or Chromium is needed to draw the cards")
    cards = pages()
    wanted = sys.argv[1:] or list(cards)
    unknown = [w for w in wanted if w not in cards]
    if unknown:
        sys.exit(f"No card called {', '.join(unknown)}. There is {', '.join(cards)}")
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Quiet)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    (OUT / "fr").mkdir(parents=True, exist_ok=True)
    both = [(key, french) for key in wanted for french in (False, True) if key != "kernel" or not french]      # the kernel page is only in English
    for key, french in both:
        picture = OUT / ("fr" if french else "") / (cards[key] + ".png")
        with tempfile.TemporaryDirectory() as profile:
            subprocess.run(
                [chrome, "--headless=new", f"--user-data-dir={profile}", "--no-first-run", "--hide-scrollbars", "--mute-audio",
                 "--window-size=1200,630", "--force-device-scale-factor=2", "--force-prefers-reduced-motion",
                 "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--virtual-time-budget=9000",
                 f"--screenshot={picture}", f"http://127.0.0.1:{server.server_port}/scripts/card.html?{key}{'&fr' * french}"],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
        # few colours are in it, and some apps skip a picture that is too heavy
        Image.open(picture).convert("RGB").quantize(256, dither=Image.Dither.NONE).save(picture, optimize=True)
        print(f"{key:8} {picture.relative_to(ROOT)} {picture.stat().st_size // 1024} KB")
    server.shutdown()


if __name__ == "__main__":
    main()
