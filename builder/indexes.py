"""Thematic timeline and full-text search index builders (Hafs & Warsh)."""

import json

from builder.config import SOURCE, THEMATIC_PALETTE
from builder.security import normalize_arabic_search
from reading_presentation import ReadingPresentation


def build_timeline_payload(quran, passages: dict, verse_pages: dict, warsh_rows: dict) -> dict:
    """Validate full coverage and produce a compact JSON payload for the interactive timeline."""
    total_verses = sum(len(sura.findall("aya")) for sura in quran.findall("sura"))
    cursor = 0
    segments = []
    boundaries = []
    for sura in quran.findall("sura"):
        sura_number = int(sura.attrib["index"])
        name = sura.attrib["name"]
        verse_count = len(sura.findall("aya"))
        rows = passages.get(name)
        if not rows:
            raise ValueError(f"No thematic passages for timeline surah: {name}")
        next_verse = 1
        for passage in rows:
            start, end = passage["start"], passage["end"]
            theme, title = passage["theme"], passage["title"]
            if start != next_verse or end > verse_count:
                raise ValueError(
                    f"Thematic timeline has a gap or invalid range in {name}: {passage}"
                )
            page = verse_pages[sura_number, start]
            anchor = f"s{sura_number}-v{start}"
            # Geometry stays on the reader's Hafs grid. The readout follows the active edition.
            warsh_range = [
                warsh_rows[sura_number, start][0][0] or 1,
                warsh_rows[sura_number, end][-1][0] or 1,
            ]
            segments.append([name, page, anchor, start, end, theme, title, warsh_range])
            cursor += end - start + 1
            next_verse = end + 1
        if next_verse != verse_count + 1:
            raise ValueError(f"Thematic timeline does not cover all verses in {name}")
        boundaries.append(cursor)
    if cursor != total_verses:
        raise ValueError("The thematic timeline does not cover the full Quran")
    return {
        "total": total_verses,
        "themes": {
            key: [label, light, dark] for key, (label, light, dark) in THEMATIC_PALETTE.items()
        },
        "segments": segments,
        "boundaries": boundaries,
    }


def build_search_payload(quran, presentation: ReadingPresentation, verse_pages: dict) -> list:
    """Build compact normalized Arabic full-text search index grouped by sura."""
    groups = []
    for sura in quran.findall("sura"):
        sura_number = int(sura.attrib["index"])
        name = sura.attrib["name"]
        canonical = presentation.canonical_numbers[name]
        verses = []
        for verse in sura.findall("aya"):
            verse_number = int(verse.attrib["index"])
            page = verse_pages[sura_number, verse_number]
            norm = normalize_arabic_search(verse.attrib["text"]).replace("۩", "").strip()
            verses.append([verse_number, page, norm])
        groups.append([name, sura_number, canonical, verses])
    return groups


def build_warsh_search_payload(
    quran, canonical_numbers: dict, verse_pages: dict, warsh_rows: dict
) -> list:
    """Index complete Warsh verses, linking to their first fragment in either order."""
    sync = json.loads((SOURCE.parent / "warsh" / "synchronisation-hafs-warsh.json").read_bytes())[
        "byHafs"
    ]
    groups = []
    for sura in quran.findall("sura"):
        order = int(sura.attrib["index"])
        name = sura.attrib["name"]
        canonical = canonical_numbers[name]
        verses = []
        fragments = []
        for verse in sura.findall("aya"):
            hafs = int(verse.attrib["index"])
            for index, (number, text, is_end) in enumerate(warsh_rows[order, hafs]):
                if not number:  # Al-Fātiḥa's unnumbered basmala
                    continue
                if not fragments:
                    page = verse_pages[order, hafs]
                    target = sync[f"{canonical}:{hafs}"]
                    anchor = target["anchor"] + (f"-w{number}" if index else "")
                fragments.append(text)
                if is_end:
                    verses.append([number, page, "".join(fragments), anchor, target["page"]])
                    fragments.clear()
        if fragments:
            raise ValueError(f"Incomplete Warsh verse in surah {canonical}")
        groups.append([name, order, canonical, verses])
    return groups
