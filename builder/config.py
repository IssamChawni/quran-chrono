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
HEROICON_OUTLINE_PATHS = {
    "menu": "M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5",
    "play": "M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z",
    "pause": "M15.75 5.25v13.5m-7.5-13.5v13.5",
    "stop": "M5.25 7.5A2.25 2.25 0 0 1 7.5 5.25h9a2.25 2.25 0 0 1 2.25 2.25v9a2.25 2.25 0 0 1-2.25 2.25h-9a2.25 2.25 0 0 1-2.25-2.25v-9Z",
    "minus": "M5 12h14",
    "plus": "M12 4.5v15m7.5-7.5h-15",
    "chevron-down": "m19.5 8.25-7.5 7.5-7.5-7.5",
    "sajda": "M5 20.25V11a7 7 0 0 1 14 0v9.25M3.75 20.25h16.5M9.5 20.25v-4.5a2.5 2.5 0 0 1 5 0v4.5",
}


def outline_icon_svg(name: str, css_class: str = "icon-svg", size: int = 20) -> str:
    """Return a unified Heroicons v2 24x24 outline SVG (1.5px stroke)."""
    d = HEROICON_OUTLINE_PATHS[name]
    return (
        f'<svg class="{css_class}" width="{size}" height="{size}" viewBox="0 0 24 24" '
        'fill="none" stroke="currentColor" stroke-width="1.5" '
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
        f'<path d="{d}"/></svg>'
    )


SAJDA_ICON_SVG = outline_icon_svg("sajda", "sajda-icon icon-svg", size=16)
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
