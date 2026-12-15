"""Cross-check the static, scrolling, Mushaf and search versions of the same edition."""

from html.parser import HTMLParser
import json
from pathlib import Path
import sys
import unittest

from warsh_data import load_warsh

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _build_fixture import get_no_hadith_dist


ROOT = Path(__file__).resolve().parents[1]


class WarshPage(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.entries = []
        self.choices = []
        self.basmala = None
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "data-warsh" in attrs:
            self.entries.append((attrs["id"], json.loads(attrs["data-warsh"])))
        if "data-riwaya-choice" in attrs:
            self.choices.append((attrs["data-riwaya-choice"], attrs["aria-pressed"]))
        if tag == "html":
            self.basmala = attrs.get("data-warsh-basmala")


class WarshSiteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dist = get_no_hadith_dist()
        rows, _, cls.basmala = load_warsh(ROOT / "source")
        cls.expected = {f"s{rank}-v{h}": parts for (rank, h), parts in rows.items()}
        cls.sync = json.loads((ROOT / "source/warsh/synchronisation-hafs-warsh.json").read_bytes())["byHafs"]
        cls.texts = {(s["id"], v["number"]): v["text"]
                     for s in json.loads((ROOT / "source/warsh/warsh-nafi.json").read_bytes())["surahs"]
                     for v in s["ayahs"]}
        cls.tajweed = json.loads((ROOT / "source/warsh/tajweed.json").read_bytes())["verses"]
        cls.by_anchor = {row["anchor"]: (int(key.split(":")[0]), row)
                         for key, row in cls.sync.items()}

    def check_row(self, anchor, fragments):
        self.assertEqual([part[:3] for part in fragments], self.expected[anchor], anchor)
        canonical, row = self.by_anchor[anchor]
        codes = dict(madd="m", ghunna="g", qalqalah="q", weight="w", relations="r",
                     special="s", **{"long-madd": "d"})
        for (n, text, ends, full, ranges), part in zip(fragments, row["warsh"]):
            if not n:
                self.assertEqual((full, ranges), (None, ""), anchor)
                continue
            self.assertEqual(full or text, self.texts[canonical, n], anchor)
            first, last = part["start"], part["end"]
            actual = []
            for run in ranges.split(",") if ranges else []:
                a, b, code = run.split(".")
                self.assertTrue(0 <= int(a) < int(b) <= len(text), anchor)
                actual.append((first + int(a), first + int(b), code))
            expected = [(a, b, codes[group]) for a, b, group in self.tajweed[f"{canonical}:{n}"]
                        if first <= a < last]
            self.assertEqual(actual, expected, anchor)

    def test_static_pages(self):
        seen = []
        for page in range(1, 481):
            html = WarshPage(self.dist / "pages" / f"{page}.html")
            self.assertEqual(html.choices, [("hafs", "true"), ("warsh", "false")])
            self.assertEqual(html.basmala, self.basmala)
            for anchor, fragments in html.entries:
                self.assertEqual(self.by_anchor[anchor][1]["thumn"], page)
                self.check_row(anchor, fragments)
                seen.append(anchor)
        self.assertCountEqual(seen, list(self.expected))

    def test_virtual_readers(self):
        for pattern, axis in (("manifest.*.json", "thumn"), ("mushaf-manifest.*.json", "page")):
            manifest, = (self.dist / "data").glob(pattern)
            seen = []
            for chunk in json.loads(manifest.read_bytes())["chunks"]:
                for leaf in json.loads((self.dist / chunk).read_bytes())["leaves"]:
                    for section in leaf["sec"]:
                        for verse in section["v"]:
                            anchor = f's{section["i"]}-v{verse["v"]}'
                            self.assertEqual(self.by_anchor[anchor][1][axis], leaf["n"])
                            self.check_row(anchor, verse["w"])
                            seen.append(anchor)
            self.assertCountEqual(seen, list(self.expected))

    def test_warsh_guide_and_switch(self):
        reader = (self.dist / "pages/6.html").read_text(encoding="utf-8")
        self.assertIn('data-i18n="toggle_warsh_tajweed"', reader)
        self.assertIn('data-i18n="toggle_tajweed"', reader)
        guide = (self.dist / "tajweed.html").read_text(encoding="utf-8")
        self.assertIn('data-tajweed-legend="s"', guide)
        self.assertIn('data-i18n="warsh_guide_text"', guide)
        self.assertIn('href="warsh-tajweed-LICENSE.txt"', guide)
        self.assertEqual((self.dist / "warsh-tajweed-LICENSE.txt").read_bytes(),
                         (ROOT / "source/warsh/QUD-LICENSE.txt").read_bytes())

    def test_search_and_offline_assets(self):
        index, = (self.dist / "data").glob("warsh-search.*.json")
        found = {}
        for _, _, sura, entries in json.loads(index.read_bytes()):
            for n, thumn, text, anchor, page in entries:
                base, _, suffix = anchor.partition("-w")
                canonical, row = self.by_anchor[base]
                self.assertEqual((sura, thumn, page), (canonical, row["thumn"], row["page"]))
                part = row["warsh"][1 if suffix else 0]
                self.assertEqual((part["ayah"], part["start"]), (n, 0))
                if suffix:
                    self.assertEqual(int(suffix), n)
                self.assertNotIn((sura, n), found)
                found[sura, n] = text
        self.assertEqual(found, self.texts)
        worker = (self.dist / "sw.js").read_text(encoding="utf-8")
        self.assertIn(index.name, worker)
        self.assertIn("warsh-tajweed-LICENSE.txt", worker)
        for name in ("KFGQPC-Warsh-V30.ttf", "FONT-LICENSE.txt", "Quranpedia-LICENSE.md"):
            self.assertIn(f"assets/fonts/{name}", worker)
            self.assertEqual((self.dist / "assets/fonts" / name).read_bytes(),
                             (ROOT / "source/warsh" / name).read_bytes())
