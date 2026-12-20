"""Build configuration, constants, and BuildContext for Quran Chrono."""

from dataclasses import dataclass
import json
from pathlib import Path
import re

from reading_presentation import ReadingPresentation


ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
SOURCE = ROOT / "source" / "quran_morattab.xml"
BOOK_TITLE = "القرآن المرتّب"
MAKKI_END_YEAR = 13
LAST_REVELATION_YEAR = 23
CHUNK_SIZE = 8  # 8 Thomons = 1 Hizb (60 chunks total)
MUSHAF_CHUNK_SIZE = 10  # 10 Madinah Mushaf pages per chunk (61 chunks for 604 pages)
HAFS_FONT = "ScheherazadeNew-Regular.woff2"
DIVISION_TAGS = ("juzu", "hizb", "nisf", "rubu")
SAJDA_MARK = "\u06e9"
SAJDA_ICON_SVG = (
    '<svg class="sajda-icon" width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">'
    '<path d="M2.5 13.5V7.5C2.5 4.2 5.2 2 8 1.5c2.8.5 5.5 2.7 5.5 6v6h-2.2V8c0-2-1.5-3.4-3.3-3.8C6.2 4.6 4.7 6 4.7 8v5.5H2.5zm3.4 0h4.2v-1.8H5.9v1.8z" fill="currentColor"/>'
    "</svg>"
)
SHARED_CONFIG = json.loads((ROOT / "source" / "shared-config.json").read_text(encoding="utf-8"))
STORAGE_KEYS = SHARED_CONFIG["storage_keys"]
TAJWEED_PALETTE = {
    key: (spec["code"], spec["label_ar"], spec["light"], spec["dark"])
    for key, spec in SHARED_CONFIG["tajweed_palette"].items()
}
THEMATIC_PALETTE = {
    key: (spec["label_ar"], spec["light"], spec["dark"])
    for key, spec in SHARED_CONFIG["thematic_palette"].items()
}
FAVICON_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
    '<rect width="64" height="64" rx="14" fill="#234a3a"/>'
    '<rect x="11" y="13" width="42" height="38" rx="5" fill="#fffdf5" opacity=".95"/>'
    '<path d="M32 13v38M17 23h10M17 31h10M17 39h10M37 23h10M37 31h10M37 39h10" '
    'stroke="#234a3a" stroke-width="2.6" stroke-linecap="round"/>'
    "</svg>\n"
)
ARABIC_DIACRITICS = re.compile(r"[\u064b-\u065f\u0670\u06d6-\u06ed]")


@dataclass(frozen=True)
class BuildContext:
    pages: dict
    page_divisions: dict
    suras: list
    verse_counts: dict
    hizbs: list
    tajweed: dict
    edition_tajweed: dict
    revelation: dict
    thematic_source: str
    thematic_verses: dict
    thematic_example: tuple
    presentation: ReadingPresentation
    notice: str
    reader_notice: str
    css_file: str
    js_file: str
    timeline_file: str
    scroll_manifest_file: str
    mushaf_manifest_file: str
    mushaf_sura_pages: dict
    mushaf_hizbs: list
    tr_manifests: dict
    tr_versions: dict
    search_file: str
    warsh_search_file: str
    warsh_counts: dict
    warsh_basmala: str
    sura_context_file: str
    include_hadiths: bool
    hadiths_manifest_file: str
    sunnah_js_file: str
    hadiths_total: int
    verse_html: dict
    showcase_links: dict
    khatm_dua: dict
    introduction: dict


def revelation_year(name: str, revelation: dict) -> int:
    return revelation["years"][name]


def compact_json_bytes(obj) -> bytes:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
