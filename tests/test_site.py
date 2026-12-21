import base64
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
import struct
import sys
import unittest

from builder import security as builder_security
import prepare_tajweed
import pwa_assets
import quran_data
import reading_presentation

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _build_fixture import get_no_hadith_dist


ROOT = Path(__file__).resolve().parent.parent


class SecurityValidationTests(unittest.TestCase):
    def test_parse_xml_safely_rejects_doctype_and_entity(self):
        with self.assertRaises(ValueError):
            quran_data.parse_xml_safely('<!DOCTYPE foo [<!ENTITY x "y">]><quran/>')
        with self.assertRaises(ValueError):
            quran_data.parse_xml_safely('<!entity a "b"><quran/>')
        root = quran_data.parse_xml_safely("<quran><sura index='1'/></quran>")
        self.assertEqual(root.tag, "quran")

    def test_extract_notice_rejects_html5_comment_breakout(self):
        with self.assertRaises(ValueError):
            quran_data.extract_notice("<!-- valid --!><script>alert(1)</script> -->")
        with self.assertRaises(ValueError):
            quran_data.extract_notice("<quran/>")
        notice = quran_data.extract_notice("<!--\nLicense line  \n-->\n<quran/>")
        self.assertEqual(notice, "<!--\nLicense line\n-->")

    def test_safe_https_url(self):
        self.assertEqual(quran_data.safe_https_url("https://tanzil.net/"), "https://tanzil.net/")
        for bad in ("javascript:alert(1)", "http://tanzil.net/", "data:text/html,hi", "https:///no-host", ""):
            with self.assertRaises(ValueError):
                quran_data.safe_https_url(bad)

    def test_csp_header_hash_and_font_src(self):
        script = builder_security.prepaint_script(is_reader=True)
        digest = base64.b64encode(sha256(script.encode("utf-8")).digest()).decode("ascii")
        csp = builder_security.csp_header(script)
        self.assertIn(f"'sha256-{digest}'", csp)
        self.assertIn("font-src 'self';", csp)
        self.assertIn("worker-src 'self'", csp)
        self.assertNotIn("unsafe-inline", csp)
        self.assertNotIn("verses.quran.foundation", csp)


class ReadingPresentationTests(unittest.TestCase):
    def test_editorial_insertions_word_boundaries_and_standard_word(self):
        text = "بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ"
        edit = {
            "words": {"1": {"before": "(", "after": "،", "standardWord": 2}},
            "end": ".",
        }
        ins_uthmani = reading_presentation.editorial_insertions(text, edit, "uthmani", "1:1")
        ins_standard = reading_presentation.editorial_insertions(text, edit, "standard", "1:1")
        self.assertEqual(ins_uthmani[0], (0, "(", False))
        self.assertGreater(ins_standard[0][0], 0)
        self.assertEqual(ins_standard[-1], (len(text), ".", False))

    def test_editorial_insertions_rejects_invalid_glyph_and_index(self):
        with self.assertRaises(ValueError):
            reading_presentation.editorial_insertions("كلمة", {"end": "<"}, "standard", "1:1")
        with self.assertRaises(ValueError):
            reading_presentation.editorial_insertions("كلمة", {"end": "...."}, "standard", "1:1")
        with self.assertRaises(ValueError):
            reading_presentation.editorial_insertions("كلمة", {"words": {"2": {"after": "،"}}}, "standard", "1:1")

    def test_rich_editorial_punctuation_and_classes(self):
        text = "وَلَا يَسْتَثْنُونَ"
        ins = reading_presentation.editorial_insertions(text, {"start": "—", "end": "—"}, "standard", "68:18")
        self.assertEqual(ins, [(0, "—", False), (len(text), "—", False)])
        self.assertEqual(reading_presentation.editorial_mark_class("!"), "editorial-mark editorial-tone")
        self.assertEqual(reading_presentation.editorial_mark_class('؟"'), "editorial-mark editorial-tone")
        self.assertEqual(reading_presentation.editorial_mark_class('".'), "editorial-mark editorial-quote")
        self.assertEqual(reading_presentation.editorial_mark_class("—"), "editorial-mark editorial-dash")
        self.assertEqual(reading_presentation.editorial_mark_class("؛"), "editorial-mark")

    def test_all_6236_verses_valid_and_quotes_balanced_in_both_scripts(self):
        src = ROOT / "source"
        q = quran_data.parse_xml_safely((src / "quran_morattab.xml").read_text(encoding="utf-8"))
        for mode in ("standard", "uthmani"):
            ed = quran_data.parse_xml_safely(reading_presentation.edition_file(src, mode).read_text(encoding="utf-8"))
            pres = reading_presentation.load_presentation(src, mode, ed, q)
            for s_el in ed.findall("sura"):
                sname = s_el.attrib["name"]
                quotes = 0
                guillemet_depth = 0
                for a_el in s_el.findall("aya"):
                    vnum = int(a_el.attrib["index"])
                    ref, text = pres.verses[sname, vnum]
                    ins = reading_presentation.editorial_insertions(text, pres.edits.get(ref, {}), mode, ref)
                    for _, mark, _ in ins:
                        for ch in mark:
                            if ch == "«":
                                guillemet_depth += 1
                                self.assertLessEqual(guillemet_depth, 1, f"Nested « in {ref} ({mode})")
                            elif ch == "»":
                                guillemet_depth -= 1
                                self.assertGreaterEqual(guillemet_depth, 0, f"Unmatched » in {ref} ({mode})")
                            elif ch == '"':
                                quotes += 1
                self.assertEqual(guillemet_depth, 0, f"Unbalanced guillemets «/» in {sname} ({mode}): {guillemet_depth}")
                self.assertEqual(quotes % 2, 0, f"Unbalanced quotes in {sname} ({mode}): {quotes}")

    def test_normalize_arabic_search(self):
        self.assertEqual(builder_security.normalize_arabic_search("الإِخْلَاص"), "الاخلاص")
        self.assertEqual(builder_security.normalize_arabic_search("الفَاتِحَة"), "الفاتحه")
        self.assertEqual(builder_security.normalize_arabic_search("الأَعْلَىٰ"), "الاعلي")


class TajweedAlignmentTests(unittest.TestCase):
    def test_letters_and_align_exact_and_variant(self):
        src = prepare_tajweed.letters("ٱلْكِتَـٰبُ")
        tgt = prepare_tajweed.letters("الْكِتَابُ")
        mapping = prepare_tajweed.align(src, tgt)
        self.assertEqual(len(mapping), len(src))
        self.assertTrue(all(cluster is not None for cluster in mapping))

    def test_project_merges_adjacent_runs_and_respects_priority(self):
        stats = Counter()
        text = "قُلْ هُوَ"
        groups = ["weight", "qalqalah"]
        rendered = prepare_tajweed.project(text, text, [(0, 2, 0), (0, 2, 1)], groups, stats)
        self.assertEqual(rendered, [[0, 2, "qalqalah"]])
        self.assertEqual(stats["mapped_spans"], 2)
        self.assertEqual(stats["unmapped_spans"], 0)


class PwaAssetTests(unittest.TestCase):
    def test_render_app_icon_png_valid_header_and_dimensions(self):
        for maskable in (False, True):
            png = pwa_assets.render_app_icon_png(64, maskable=maskable)
            self.assertTrue(png.startswith(b"\x89PNG\r\n\x1a\n"))
            width, height = struct.unpack(">II", png[16:24])
            self.assertEqual((width, height), (64, 64))


class BuiltSiteVerificationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.no_hadith_dist = get_no_hadith_dist()

    def test_local_reading_fonts(self):
        dist = self.no_hadith_dist
        assets = dist / "assets"
        fonts = {path.name for path in (assets / "fonts").iterdir()
                 if path.suffix in {".ttf", ".woff", ".woff2", ".otf"}}
        self.assertEqual(fonts, {"ScheherazadeNew-Regular.woff2", "ScheherazadeNew-Bold.woff2",
                                 "KFGQPC-Warsh-V30.ttf"})
        css_path, = assets.glob("reader.*.css")
        css = css_path.read_text(encoding="utf-8")
        self.assertNotIn("data-quran-font", css)
        self.assertRegex(css, r':root\[data-riwaya="?warsh"?\] \.aya')
        self.assertEqual(set(re.findall(r'url\("?fonts/([^")]+)"?\)', css)), fonts)
        worker = (dist / "sw.js").read_text(encoding="utf-8")
        precache = json.loads(re.search(r"const PRECACHE_URLS = (\[.*?\]);", worker).group(1))
        for name in fonts:
            self.assertIn(f"./assets/fonts/{name}", precache)
        reader_js, = assets.glob("reader.*.js")
        script = reader_js.read_text(encoding="utf-8")
        for key in ("quran-chrono-font", "quran-chrono-simple-font"):
            self.assertNotIn(key, script)
        for page in ("index.html", "pages/6.html", "scroll.html", "mushaf.html"):
            html = (dist / page).read_text(encoding="utf-8")
            self.assertIn("assets/fonts/ScheherazadeNew-Regular.woff2", html)
            self.assertNotIn("data-quran-font", html)
            self.assertNotIn("verses.quran.foundation", html)

    def test_dist_pages_security_meta_hashed_assets_and_links(self):
        dist = self.no_hadith_dist
        pages = list((dist / "pages").glob("*.html"))
        self.assertEqual(len(pages), 480)
        for icon in (
            "assets/favicon.svg",
            "assets/icon-192.png",
            "assets/icon-512.png",
            "assets/icon-512-maskable.png",
            "assets/apple-touch-icon.png",
        ):
            self.assertTrue((dist / icon).is_file(), icon)

        ornament_files = (
            "assets/ornament-ayah.svg",
            "assets/ornament-ayah-dark.svg",
        )
        ornament_total_bytes = 0
        for rel_orn in ornament_files:
            opath = dist / rel_orn
            self.assertTrue(opath.is_file(), rel_orn)
            ornament_total_bytes += opath.stat().st_size
        self.assertLess(ornament_total_bytes, 1_500)
        for removed_orn in (
            "assets/ornament-border.svg",
            "assets/ornament-border-dark.svg",
            "assets/ornament-cartouche.svg",
            "assets/ornament-cartouche-dark.svg",
        ):
            self.assertFalse((dist / removed_orn).exists(), removed_orn)

        hashed_css = list((dist / "assets").glob("reader.*.css"))
        hashed_js = list((dist / "assets").glob("reader.*.js"))
        hashed_tl = list((dist / "assets").glob("timeline.*.json"))
        hashed_manifest = list((dist / "data").glob("manifest.*.json"))
        hashed_search = list((dist / "data").glob("search.*.json"))
        self.assertEqual(len(hashed_css), 1)
        self.assertEqual(len(hashed_js), 1)
        self.assertEqual(len(hashed_tl), 1)
        self.assertEqual(len(hashed_manifest), 1)
        self.assertEqual(len(hashed_search), 1)

        # Verify timeline JSON
        tl_data = json.loads(hashed_tl[0].read_bytes())
        self.assertEqual(tl_data["total"], 6236)
        self.assertEqual(len(tl_data["boundaries"]), 114)

        # Verify virtualized scroll chunks (60 Hizbs -> 480 leaves -> 6236 verses)
        scroll_mf = json.loads(hashed_manifest[0].read_bytes())
        self.assertEqual(scroll_mf["total"], 480)
        self.assertEqual(len(scroll_mf["chunks"]), 60)
        self.assertEqual(len(scroll_mf["firsts"]), 480)
        self.assertEqual(len(scroll_mf["suraNames"]), 114)
        self.assertEqual(len(scroll_mf["divisions"]), 480)
        # Page 295 is Al-Baqara in three-quarters of Hizb 37; page 466 opens Hizb 59.
        self.assertEqual(scroll_mf["divisions"][294], [37, 3])
        self.assertEqual(scroll_mf["divisions"][465], [59, 0])
        chunk_leaves = 0
        chunk_verses = 0
        for rel_chunk in scroll_mf["chunks"]:
            cpath = dist / rel_chunk
            self.assertTrue(cpath.is_file(), rel_chunk)
            cdata = json.loads(cpath.read_bytes())
            chunk_leaves += len(cdata["leaves"])
            for leaf in cdata["leaves"]:
                self.assertTrue(leaf["h"].startswith("الحزب "))
                self.assertIn("الحزب ", leaf["dv"])
                for sec in leaf["sec"]:
                    chunk_verses += len(sec["v"])
        self.assertEqual(chunk_leaves, 480)
        self.assertEqual(chunk_verses, 6236)

        # Verify full-text search index (114 suras, 6236 verses)
        search_data = json.loads(hashed_search[0].read_bytes())
        self.assertEqual(len(search_data), 114)
        self.assertEqual(sum(len(group[3]) for group in search_data), 6236)

        # Verify lightweight virtualized scroll.html (< 65 KB raw instead of 6.97 MB)
        scroll_html = (dist / "scroll.html").read_text(encoding="utf-8")
        self.assertLess(len(scroll_html.encode("utf-8")), 75_000)
        self.assertEqual(scroll_html.count('class="leaf-slot"'), 480)
        self.assertIn(hashed_manifest[0].name, scroll_html)
        self.assertIn('class="reading-status-bar"', scroll_html)
        self.assertIn("data-status-sura", scroll_html)
        self.assertIn('class="status-sura-order"', scroll_html)
        self.assertIn('class="status-sura-date"', scroll_html)
        page240_html = (dist / "pages/240.html").read_text(encoding="utf-8")
        self.assertIn("leaf-wall-continues-top", page240_html)
        self.assertIn("leaf-wall-continues-bottom", page240_html)
        self.assertIn('<span class="status-sura-order"><bdi>70</bdi></span>', page240_html)
        self.assertIn('<span class="status-sura-date" data-period="makki">مكية ~11</span>', page240_html)
        self.assertIn('<bdi>240 / 480</bdi>', page240_html)
        self.assertIn("data-status-hizb", scroll_html)
        self.assertIn("data-header-toggle", scroll_html)
        self.assertIn('class="site-header site-header-reading"', scroll_html)

        sw_text = (dist / "sw.js").read_text(encoding="utf-8")
        self.assertIn("scroll.html#thomon-", sw_text)
        self.assertIn("./mushaf.html", sw_text)
        for rel_url in re.findall(r'"(\./[^"]+)"', sw_text):
            self.assertTrue((dist / rel_url[2:]).is_file(), f"Missing SW cached asset: {rel_url}")

        # Verify 604-page Madinah Mushaf reader (mushaf.html + 61 JSON chunks -> 604 pages, 6236 verses, 15 Sajdas)
        mushaf_manifests = list((dist / "data").glob("mushaf-manifest.*.json"))
        self.assertEqual(len(mushaf_manifests), 1)
        mushaf_mf = json.loads(mushaf_manifests[0].read_bytes())
        self.assertEqual(mushaf_mf["total"], 604)
        self.assertEqual(len(mushaf_mf["chunks"]), 61)
        self.assertEqual(len(mushaf_mf["firsts"]), 604)
        self.assertEqual(len(mushaf_mf["canonByRev"]), 114)
        self.assertEqual(len(mushaf_mf["suraPages"]), 114)
        self.assertEqual(len(mushaf_mf["divisions"]), 604)
        mushaf_leaves = 0
        mushaf_verses = 0
        mushaf_sajdas = 0
        for rel_chunk in mushaf_mf["chunks"]:
            cpath = dist / rel_chunk
            self.assertTrue(cpath.is_file(), rel_chunk)
            self.assertIn(f"./{rel_chunk}", sw_text)
            cdata = json.loads(cpath.read_bytes())
            mushaf_leaves += len(cdata["leaves"])
            for leaf in cdata["leaves"]:
                self.assertTrue(leaf["h"].startswith("الحزب "))
                self.assertTrue(1 <= len(leaf["trc"]) <= 3)
                for tc in leaf["trc"]:
                    self.assertTrue(0 <= tc < 60)
                for sec in leaf["sec"]:
                    for v in sec["v"]:
                        mushaf_verses += 1
                        self.assertTrue(1 <= v["rp"] <= 480)
                        if any(d[0] == "sajda" for d in v.get("d", [])):
                            mushaf_sajdas += 1
        self.assertEqual(mushaf_leaves, 604)
        self.assertEqual(mushaf_verses, 6236)
        self.assertEqual(mushaf_sajdas, 15)

        mushaf_html = (dist / "mushaf.html").read_text(encoding="utf-8")
        self.assertLess(len(mushaf_html.encode("utf-8")), 80_000)
        self.assertEqual(mushaf_html.count('class="leaf-slot"'), 604)
        self.assertIn(mushaf_manifests[0].name, mushaf_html)
        self.assertIn('data-order-link="revelation"', mushaf_html)
        self.assertIn('data-mushaf-view="pages"', mushaf_html)
        self.assertIn('data-mushaf-view="scroll"', mushaf_html)
        self.assertIn("data-mushaf-prev", mushaf_html)
        self.assertIn("data-mushaf-next", mushaf_html)

        # Verify PWA manifest icons exist in dist/
        manifest_json = json.loads((dist / "manifest.webmanifest").read_bytes())
        self.assertEqual(manifest_json["name"], "القرآن المرتّب")
        self.assertEqual(manifest_json["short_name"], "القرآن المرتّب")
        self.assertIn('const CACHE_NAME = "quran-chrono-', (dist / "sw.js").read_text(encoding="utf-8"))
        self.assertEqual(manifest_json["dir"], "rtl")
        for icon_entry in manifest_json["icons"]:
            self.assertTrue((dist / icon_entry["src"]).is_file(), icon_entry["src"])

        for rel in ("index.html", "fatiha.html", "khatm.html", "pages/1.html", "pages/480.html", "scroll.html", "mushaf.html", "sommaire.html", "tajweed.html"):
            html = (dist / rel).read_text(encoding="utf-8")
            self.assertIn('name="referrer" content="no-referrer"', html, rel)
            self.assertIn('http-equiv="Content-Security-Policy"', html, rel)
            self.assertIn("viewport-fit=cover", html, rel)
            self.assertIn('name="apple-mobile-web-app-capable" content="yes"', html, rel)
            self.assertIn("manifest.webmanifest", html, rel)
            self.assertIn('name="apple-mobile-web-app-title" content="القرآن المرتّب"', html, rel)
            self.assertIn('class="wordmark" lang="ar" dir="rtl"', html, rel)
            self.assertIn('<span>القرآن المرتّب</span></a>', html, rel)
            self.assertIn("favicon.svg", html, rel)
            self.assertNotIn('style="', html, f"Unexpected inline style attribute in {rel}")
            self.assertNotIn("data-thematic-example", html, rel)
            self.assertNotIn("mushaf-mohammadi", html, rel)

        index_html = (dist / "index.html").read_text(encoding="utf-8")
        self.assertIn('data-page-kind="cover"', index_html)
        self.assertIn('src="assets/cover-page.jpg"', index_html)
        self.assertIn('href="fatiha.html"', index_html)
        self.assertIn('rel="prefetch" href="fatiha.html"', index_html)
        self.assertIn("data-cover-resume", index_html)
        self.assertTrue((dist / "assets/cover-page.jpg").is_file())
        self.assertTrue((dist / "assets/fatiha-coufique.jpg").is_file())

        fatiha_html = (dist / "fatiha.html").read_text(encoding="utf-8")
        self.assertIn('data-special-page="fatiha"', fatiha_html)
        self.assertIn('src="assets/fatiha-coufique.jpg"', fatiha_html)
        self.assertIn('rel="prev" href="index.html"', fatiha_html)
        self.assertIn('rel="next" href="pages/1.html"', fatiha_html)

        khatm_html = (dist / "khatm.html").read_text(encoding="utf-8")
        self.assertIn('data-special-page="khatm"', khatm_html)
        self.assertIn("دُعَاءُ خَتْمِ الْقُرْآنِ", khatm_html)
        self.assertIn("مَا أُنْسِيتُ", khatm_html)
        self.assertIn("وَسَلَّمَ تَسْلِيمًا كَثِيرًا", khatm_html)
        self.assertIn('rel="prev" href="pages/480.html"', khatm_html)

        page1_html = (dist / "pages/1.html").read_text(encoding="utf-8")
        self.assertIn('rel="prev" href="../fatiha.html"', page1_html)
        self.assertIn('rel="prefetch" href="../pages/2.html"', page1_html)
        self.assertIn('data-reading-script="standard"', page1_html)
        self.assertIn("data-bookmark-verse", page1_html)
        self.assertIn('data-note-input maxlength="180"', page1_html)
        self.assertIn("حصيلة الختمة", page1_html)
        self.assertIn('data-theme-choice="dark"', page1_html)
        self.assertIn('data-theme-choice="sepia"', page1_html)
        self.assertIn("data-dark-palette-row", page1_html)
        self.assertIn('data-dark-palette-choice="nuit-bleue"', page1_html)
        self.assertIn('data-dark-palette-choice="sepia-nuit"', page1_html)
        self.assertIn('data-dark-palette-choice="lecture-lit"', page1_html)
        self.assertIn("quran-chrono-dark-palette", page1_html)
        self.assertNotIn("data-ornaments-choice", page1_html)
        self.assertNotIn("quran-chrono-ornaments", page1_html)
        self.assertIn("easy-topic-heading", page1_html)
        self.assertIn("editorial-tone", page1_html)
        self.assertIn("editorial-quote", page1_html)
        self.assertIn("«", page1_html)
        self.assertIn("»", page1_html)
        self.assertIn("editorial-paragraph", page1_html)
        self.assertIn("aya-parenthetical", page1_html)
        self.assertIn("editorial-dash", page1_html)
        # Hafs Easy Reading keeps Tajweed spans and Warsh carries projected editorial insertions.
        self.assertIn('<span class="verse-fragment" data-tajweed="', page1_html)
        self.assertIn("data-warsh-ins=", page1_html)
        # Regression check: thematic titles in margin rail must keep spaces between words.
        self.assertNotIn("</span><span>", re.search(r'<span class="thematic-title">.*?</span></span>', page1_html).group())
        self.assertIn("</span> <span>", page1_html)
        self.assertIn('class="reading-status-bar" data-reading-status data-year="1"', page1_html)
        self.assertIn('data-hizb="الحزب 1"', page1_html)

        page480_html = (dist / "pages/480.html").read_text(encoding="utf-8")
        self.assertIn('rel="next" href="../khatm.html"', page480_html)

        for vpage in ("scroll.html", "mushaf.html"):
            vhtml = (dist / vpage).read_text(encoding="utf-8")
            self.assertIn('id="fatiha-opening"', vhtml, vpage)
            self.assertIn('src="assets/fatiha-coufique.jpg"', vhtml, vpage)
            self.assertIn('id="khatm-dua"', vhtml, vpage)
            self.assertIn("دُعَاءُ خَتْمِ الْقُرْآنِ", vhtml, vpage)

        sommaire_intro_html = (dist / "sommaire.html").read_text(encoding="utf-8")
        self.assertIn('id="introduction"', sommaire_intro_html)
        self.assertIn('data-intro-lang="ar"', sommaire_intro_html)
        self.assertIn('data-intro-lang="fr"', sommaire_intro_html)
        self.assertIn('data-intro-lang="en"', sommaire_intro_html)
        self.assertIn("ترتيب الكمال", sommaire_intro_html)
        self.assertIn("l&#x27;ordre de la plénitude", sommaire_intro_html)
        self.assertIn("Order of Completion", sommaire_intro_html)

        baqara_mid_html = (dist / "pages/296.html").read_text(encoding="utf-8")
        self.assertIn("سورة البقرة", baqara_mid_html)
        self.assertIn('data-status-hizb>ثلاثة أرباع الحزب 37</span>', baqara_mid_html)
        self.assertIn('data-division="ثلاثة أرباع الحزب 37"', baqara_mid_html)
        self.assertIn("مدنية · 1 هـ", baqara_mid_html)
        self.assertIn("sura-wall sura-mid", baqara_mid_html)
        self.assertNotIn("sura-cartouche-bar", baqara_mid_html)

        baqara_open_html = (dist / "pages/293.html").read_text(encoding="utf-8")
        self.assertIn('class="reading-status-bar" data-reading-status data-year="14"', baqara_open_html)
        self.assertIn('مدنية · نحو السنة <bdi dir="ltr">14</bdi> للبعثة (<bdi>1</bdi> هـ)', baqara_open_html)
        self.assertIn('class="sura-cartouche-bar"', baqara_open_html)
        self.assertIn('<bdi class="sura-medallion-val">286</bdi>', baqara_open_html)
        self.assertIn("sura-wall sura-opens", baqara_open_html)
        self.assertIn("sura-wall sura-opens sura-closes", page1_html)
        self.assertIn("sura-close-seal", page1_html)
        ayah_svg_text = (dist / "assets/ornament-ayah.svg").read_text(encoding="utf-8")
        self.assertIn('viewBox="0 0 14 36"', ayah_svg_text)

        css_text = hashed_css[0].read_text(encoding="utf-8")
        self.assertNotIn("ornament-border.svg", css_text)
        self.assertNotIn("ornament-cartouche.svg", css_text)
        self.assertIn("ornament-ayah.svg", css_text)
        self.assertIn(".sura-wall", css_text)
        self.assertRegex(css_text, r"\.reading-status-bar::?before")
        self.assertIn("--reading-progress", css_text)
        self.assertRegex(css_text, r"\.leaf\.leaf-wall-continues-bottom\s*>\s*\.folio")
        self.assertRegex(css_text, r'\.reading-status-bar\[data-year="?14"?\]')
        self.assertRegex(css_text, r'\[data-dark-palette="?sepia-nuit"?\]')
        self.assertRegex(css_text, r'\[data-dark-palette="?lecture-lit"?\]')
        self.assertNotIn(":root[data-easy-reading]:not([data-thematic]) .easy-topic-heading", css_text)
        self.assertRegex(css_text, r"calc\(var\(--verse-size\)\s*\*\s*0?\.98\)")
        self.assertIn(".tr-translation", css_text)
        self.assertIn(".tr-footnote", css_text)
        self.assertRegex(css_text, r':root\[data-translation="?only"?\]')
        self.assertIn(".lang-select", css_text)
        self.assertIn(".reading-select", css_text)

        # Verify French & English translation manifests & 60 lazy-loaded Hizb chunks each (exact 6,236 verses).
        thematic_src = json.loads((ROOT / "source/thematic-passages.json").read_bytes())["suras"]
        expected_topics = {p["title"] for rows in thematic_src.values() for p in rows}
        expected_langs = {
            "fr": ("v1.0.3-csv.1", "https://quranenc.com/fr/browse/french_rashid"),
            "en": ("v1.1.2-csv.1", "https://quranenc.com/en/browse/english_saheeh"),
        }
        for lang, (exp_ver, exp_url) in expected_langs.items():
            tr_manifests = list((dist / "data").glob(f"tr-{lang}-manifest.*.json"))
            self.assertEqual(len(tr_manifests), 1, lang)
            tr_manifest = json.loads(tr_manifests[0].read_bytes())
            self.assertEqual(tr_manifest["meta"]["detected_version"], exp_ver)
            self.assertEqual(tr_manifest["meta"]["source_url"], exp_url)
            self.assertEqual(len(tr_manifest["suraNames"]), 114)
            self.assertEqual(set(tr_manifest["topicTitles"].keys()), expected_topics)
            self.assertEqual(len(tr_manifest["chunks"]), 60)
            total_tr_verses = 0
            total_tr_notes = 0
            for rel_chunk in tr_manifest["chunks"]:
                chunk_path = dist / rel_chunk
                self.assertTrue(chunk_path.is_file(), f"Missing {lang} chunk: {rel_chunk}")
                self.assertIn(f"./{rel_chunk}", sw_text)
                chunk_json = json.loads(chunk_path.read_bytes())
                for anchor, entry in chunk_json["v"].items():
                    self.assertTrue(re.match(r"^s\d+-v\d+$", anchor), anchor)
                    self.assertTrue(isinstance(entry[0], str) and len(entry[0]) > 0, anchor)
                    total_tr_verses += 1
                    if len(entry) > 1 and entry[1]:
                        total_tr_notes += 1
            self.assertEqual(total_tr_verses, 6236, lang)
            self.assertGreater(total_tr_notes, 500, lang)

        for precache_item in ("./fatiha.html", "./khatm.html", "./assets/cover-page.jpg", "./assets/fatiha-coufique.jpg"):
            self.assertIn(precache_item, sw_text)

        self.assertIn("data-lang-select", index_html)
        self.assertIn("data-lang-select", page1_html)
        self.assertIn("data-tr-select", page1_html)
        self.assertIn("data-tr-lang-select", page1_html)
        self.assertIn('data-tr-mode-choice="off"', page1_html)
        self.assertIn('data-tr-mode-choice="bilingual"', page1_html)
        self.assertIn('data-tr-mode-choice="only"', page1_html)
        self.assertIn("data-tr-fr=", page1_html)
        self.assertIn("data-tr-en=", page1_html)
        self.assertIn("data-rev-prefix", page1_html)
        self.assertIn("data-rev-info", page1_html)
        self.assertIn("data-sajda-marker", page1_html)
        self.assertIn("marked-sajda", page1_html)
        self.assertIn("leaf-with-sajda", page1_html)
        self.assertIn('data-sura-context="العلق"', page1_html)
        self.assertIn("data-status-progress", page1_html)
        self.assertIn("data-ar-only", page1_html)
        self.assertIn('data-sura-context="البقرة"', baqara_open_html)
        self.assertIn('class="leaf', page1_html)
        self.assertIn('dir="rtl" lang="ar"', page1_html)

        # Verify bottom pagination bar (translation select, Themes, Easy Reading, Verse #) & Settings (Tajwid, Modes).
        pag_match = re.search(r'<nav class="pagination"[^>]*>.*?</nav>', page1_html, re.S)
        self.assertIsNotNone(pag_match)
        pag_html = pag_match.group()
        self.assertIn("data-tr-select", pag_html)
        self.assertIn(">عربي<", pag_html)
        self.assertIn(">FR + عربي<", pag_html)
        self.assertIn(">Français<", pag_html)
        self.assertIn(">EN + عربي<", pag_html)
        self.assertIn(">English<", pag_html)
        self.assertIn("data-thematic-toggle", pag_html)
        self.assertIn("data-easy-reading-toggle", pag_html)
        self.assertIn("data-verse-numbers-toggle", pag_html)
        self.assertNotIn("data-tajweed-toggle", pag_html)
        settings_match = re.search(r'<details class="settings"[^>]*>.*?</details>', page1_html, re.S)
        self.assertIsNotNone(settings_match)
        settings_html = settings_match.group()
        self.assertIn("data-tajweed-toggle", settings_html)
        self.assertNotIn("data-easy-reading-toggle", settings_html)
        self.assertNotIn("data-verse-numbers-toggle", settings_html)
        self.assertIn('data-order-link="mushaf"', settings_html)
        self.assertIn("data-mode-link", settings_html)

        # Verify 114-surah Sira context dataset (AR/FR/EN) & offline caching.
        sura_ctx_files = list((dist / "data").glob("sura-context.*.json"))
        self.assertEqual(len(sura_ctx_files), 1)
        self.assertIn(f"./data/{sura_ctx_files[0].name}", sw_text)
        sura_ctx = json.loads(sura_ctx_files[0].read_bytes())
        self.assertEqual(len(sura_ctx), 114)
        for s_name, s_entry in sura_ctx.items():
            for lg in ("ar", "fr", "en"):
                self.assertTrue(isinstance(s_entry.get(lg), str) and len(s_entry[lg]) >= 80, (s_name, lg))

        # Verify Sira chronology export embedded in PWA (23 years, 114 suras, ordered events).
        sira_export_path = dist / "data" / "sira-chronology.json"
        self.assertTrue(sira_export_path.is_file())
        self.assertIn("./data/sira-chronology.json", sw_text)
        sira_export = json.loads(sira_export_path.read_bytes())
        self.assertEqual(sira_export["counts"]["years"], 23)
        self.assertEqual(sira_export["counts"]["suras"], 114)
        self.assertEqual([y["bitha_year"] for y in sira_export["years_index"]], list(range(1, 24)))
        event_years = [ev["bitha_year"] for ev in sira_export["sira_events"]]
        self.assertEqual(event_years, sorted(event_years))
        self.assertEqual(set(event_years), set(range(1, 24)))
        linked_canon = [s["canonical_number"] for ev in sira_export["sira_events"] for s in ev["linked_suras"]]
        self.assertEqual(len(linked_canon), 114)
        self.assertEqual(set(linked_canon), set(range(1, 115)))

        # Verify exact 15 canonical Sajda at-Tilawa margin markers across 480 pages and 60 scroll chunks.
        static_sajda_count = sum(
            (dist / "pages" / f"{p}.html").read_text(encoding="utf-8").count("marked-sajda")
            for p in range(1, 481)
        )
        self.assertEqual(static_sajda_count, 15)
        scroll_sajda_count = 0
        for rel_chunk in scroll_mf["chunks"]:
            chunk_data = json.loads((dist / rel_chunk).read_bytes())
            for leaf in chunk_data["leaves"]:
                for sec in leaf["sec"]:
                    for v in sec["v"]:
                        if any(d[0] == "sajda" for d in v.get("d", [])):
                            scroll_sajda_count += 1
        self.assertEqual(scroll_sajda_count, 15)

        sommaire_html = (dist / "sommaire.html").read_text(encoding="utf-8")
        self.assertLess(len(sommaire_html.encode("utf-8")), 190_000)
        self.assertIn('href="data/sira-chronology.json"', sommaire_html)
        self.assertIn("data-sommaire-order", sommaire_html)
        self.assertIn('data-order-choice="mushaf"', sommaire_html)
        self.assertIn('data-mushaf-page="2"', sommaire_html)
        self.assertIn("data-lang-select", sommaire_html)
        self.assertIn('id="translations"', sommaire_html)
        self.assertIn('id="french-translation"', sommaire_html)
        self.assertIn('id="english-translation"', sommaire_html)
        self.assertIn("Rachid Maach", sommaire_html)
        self.assertIn("Saheeh International", sommaire_html)
        self.assertIn("QuranEnc.com", sommaire_html)
        self.assertIn("v1.0.3-csv.1", sommaire_html)
        self.assertIn("v1.1.2-csv.1", sommaire_html)
        self.assertIn('data-fr-name="Al-Baqara"', sommaire_html)
        self.assertIn('data-fr-meaning="La Vache"', sommaire_html)
        self.assertIn('data-en-name="Al-Baqarah"', sommaire_html)
        self.assertIn('data-en-meaning="The Cow"', sommaire_html)
        self.assertIn("data-sura-filter", sommaire_html)
        self.assertIn("data-verse-search-input", sommaire_html)
        self.assertIn("data-bookmarks-section", sommaire_html)
        self.assertIn("data-khatma-section", sommaire_html)
        self.assertIn("data-khatma-progress", sommaire_html)
        self.assertIn('data-khatma-pace="8"', sommaire_html)
        self.assertIn('data-i18n="easy_b1_t"', sommaire_html)
        self.assertIn('data-i18n="thematic_src_1"', sommaire_html)
        tajweed_html = (dist / "tajweed.html").read_text(encoding="utf-8")
        self.assertIn('data-i18n="tajweed_src_1"', tajweed_html)
        self.assertIn('data-i18n="tajweed_tanzil_lic"', tajweed_html)
        self.assertIn("data-khatma-export", sommaire_html)
        self.assertIn("data-khatma-import", sommaire_html)
        self.assertIn("data-khatma-print", sommaire_html)
        self.assertIn("data-khatma-copy", sommaire_html)
        self.assertIn("data-khatma-reset", sommaire_html)
        self.assertIn("حصيلة الختمة", sommaire_html)
        self.assertIn("data-offline-download", sommaire_html)
        self.assertIn('data-canonical-index="96"', sommaire_html)
        self.assertIn("ترتيب جابر بن زيد المعتمد في مصحف الأزهر الشريف", sommaire_html)
        self.assertIn("مكية", sommaire_html)
        self.assertIn("مدنية", sommaire_html)
        self.assertNotIn("bazargan", sommaire_html.lower())
        self.assertNotIn("بازرگان", sommaire_html)
        self.assertNotIn("بازركان", sommaire_html)

        rev_json = json.loads((ROOT / "source/revelation-years.json").read_bytes())
        self.assertEqual(len(rev_json["years"]), 114)
        self.assertEqual(rev_json["years"]["البقرة"], 14)
        self.assertEqual(rev_json["years"]["الأحزاب"], 18)
        self.assertEqual(rev_json["years"]["النصر"], 23)
        self.assertNotIn("edition_years", rev_json)
        self.assertNotIn("bazargan", json.dumps(rev_json, ensure_ascii=False).lower())

        # Verify zero broken internal links across all built HTML files.
        for html_file in sorted(dist.rglob("*.html")):
            no_comments = re.sub(r"<!--.*?-->", "", html_file.read_text(encoding="utf-8"), flags=re.S)
            for _, val in re.findall(r'\b(href|src)="([^"]+)"', no_comments):
                if val.startswith(("#", "https://", "http://")):
                    continue
                path_part = val.split("#", 1)[0].split("?", 1)[0]
                self.assertTrue(
                    (html_file.parent / path_part).resolve().is_file(),
                    f"Broken link {val} in {html_file}",
                )

    def test_source_xml_is_not_executable(self):
        mode = (ROOT / "source/quran_morattab.xml").stat().st_mode & 0o111
        self.assertEqual(mode, 0)

    def _assert_no_hadith_dist(self, dist: Path):
        self.assertFalse((dist / "sunnah.html").exists())
        self.assertFalse((dist / "data" / "hadiths").exists())
        self.assertEqual(list((dist / "assets").glob("sunnah.*.js")), [])
        self.assertEqual(list((dist / "data").glob("hadiths-manifest.*.json")), [])
        for rel in ("index.html", "pages/1.html", "scroll.html", "mushaf.html", "sommaire.html", "tajweed.html", "sw.js"):
            text = (dist / rel).read_text(encoding="utf-8")
            self.assertNotIn("sunnah.html", text, rel)
            self.assertNotIn("data-hadiths-manifest-src", text, rel)
            self.assertNotIn("hadiths-manifest", text, rel)
        page1_html = (dist / "pages/1.html").read_text(encoding="utf-8")
        for expected in (
            "thematic-passage",
            "easy-topic-heading",
            "editorial-quote",
            "data-easy-reading-toggle",
            "data-thematic-toggle",
            "data-warsh",
            "scroll.html",
            "mushaf.html",
        ):
            self.assertIn(expected, page1_html)

    def test_public_pages_and_offline_cache_exclude_sunnah_resources(self):
        dist = self.no_hadith_dist
        for path in dist.rglob("*"):
            rel = path.relative_to(dist).as_posix()
            self.assertNotRegex(rel, r"(?i)hadith|sunnah")
            if path.suffix == ".html" or path.name == "sw.js":
                text = path.read_text(encoding="utf-8")
                self.assertNotRegex(text, r"(?i)sunnah[./]|data-hadiths-|hadiths[-/]", rel)

    def test_no_hadith_build_omits_sunnah_and_keeps_full_quran_reader(self):
        out_dir = self.no_hadith_dist
        self._assert_no_hadith_dist(out_dir)
        sw_text = (out_dir / "sw.js").read_text(encoding="utf-8")
        for rel_url in re.findall(r'"(\./[^"]+)"', sw_text):
            self.assertTrue((out_dir / rel_url[2:]).is_file(), f"Missing SW asset: {rel_url}")

    def test_autoscroll_controls_and_overlay_present_only_in_scroll_readers(self):
        dist = self.no_hadith_dist
        scroll_html = (dist / "scroll.html").read_text(encoding="utf-8")
        mushaf_html = (dist / "mushaf.html").read_text(encoding="utf-8")
        page1_html = (dist / "pages/1.html").read_text(encoding="utf-8")

        for html in (scroll_html, mushaf_html):
            for marker in (
                "data-autoscroll-start",
                "data-autoscroll-hud",
                "data-autoscroll-pie",
                "data-autoscroll-countdown",
                "data-autoscroll-dock",
                "data-autoscroll-playpause",
                "data-autoscroll-slower",
                "data-autoscroll-faster",
                "data-autoscroll-pace",
                "data-autoscroll-stop",
            ):
                self.assertIn(marker, html)

        self.assertNotIn("data-autoscroll-hud", page1_html)
        self.assertNotIn("data-autoscroll-dock", page1_html)
        self.assertNotIn("data-autoscroll-start", page1_html)


if __name__ == "__main__":
    unittest.main()
