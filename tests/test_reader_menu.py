from html.parser import HTMLParser
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _build_fixture import get_no_hadith_dist

CONTENTS = {
    "index.html": "sommaire.html",
    "fatiha.html": "sommaire.html",
    "khatm.html": "sommaire.html",
    "pages/2.html": "../sommaire.html",
    "scroll.html": "sommaire.html?mode=scroll",
    "mushaf.html": "sommaire.html?order=mushaf",
    "sommaire.html": "sommaire.html",
}


class ReaderMenu(HTMLParser):
    """Keep nested text options in their parent settings panel."""

    def __init__(self, path):
        super().__init__()
        self.sections = {"nav": []}
        self.stack = []
        self.in_menu = False
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "nav":
            self.in_menu = attrs.get("data-i18n-aria") == "menu_nav"
        if not self.in_menu:
            return
        if tag == "details":
            key = next((k for k in ("data-settings", "data-share", "data-more") if k in attrs), None)
            self.stack.append(key)
        section = self.stack[0] if self.stack else "nav"
        self.sections.setdefault(section, []).append(attrs)

    def handle_endtag(self, tag):
        if tag == "nav":
            self.in_menu = False
        if self.in_menu and tag == "details":
            self.stack.pop()

    def find(self, section, attribute):
        return [attrs for attrs in self.sections[section] if attribute in attrs]


class ReaderMenuTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dist = get_no_hadith_dist()

    def test_reader_and_contents_menus(self):
        for page, target in CONTENTS.items():
            with self.subTest(page=page):
                menu = ReaderMenu(self.dist / page)
                self.assertEqual(list(menu.sections), ["nav", "data-settings", "data-share", "data-more"])
                self.assertEqual([a["href"] for a in menu.find("nav", "href")], [target])
                for panel in ("data-settings", "data-share", "data-more"):
                    close, = menu.find(panel, "data-menu-close")
                    self.assertTrue(close.get("aria-label"))
                    region, = menu.find(panel, "aria-labelledby")
                    self.assertIn(region["aria-labelledby"], [a["id"] for a in menu.find(panel, "id")])
                self.assertFalse(menu.find("data-settings", "data-quran-font"))
                sizes = menu.find("data-settings", "data-size")
                self.assertEqual([btn["data-size"] for btn in sizes], ["small", "normal", "large"])
                language, = menu.find("data-settings", "data-tr-lang-wrap")
                self.assertIn("hidden", language)
                tajweed, = menu.find("data-settings", "data-tajweed-toggle")
                self.assertEqual(tajweed.get("role"), "switch")
                self.assertIn(tajweed.get("aria-checked"), ("true", "false"))
                for action in ("whatsapp", "telegram", "messenger", "copy", "system"):
                    self.assertEqual(len(menu.find("data-share", "data-share-" + action)), 1, action)
                for action in ("data-offline-download", "data-pwa-install"):
                    self.assertEqual(len(menu.find("data-more", action)), 1, action)
                if page not in ("sommaire.html", "index.html"):
                    self.assertEqual(len(menu.find("data-more", "data-print")), 1)

    def test_switch_to_scroll_preserves_current_page(self):
        link, = ReaderMenu(self.dist / "pages/2.html").find("data-settings", "data-mode-link")
        self.assertEqual(link["href"], "../scroll.html#thomon-2")
