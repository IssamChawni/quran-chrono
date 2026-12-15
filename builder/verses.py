"""Verse rendering cache, Tajwid encoding, easy-reading presentation, and Warsh rows."""

from html import escape

from builder.config import TAJWEED_PALETTE, THEMATIC_PALETTE, compact_json_bytes
from reading_presentation import (
    ReadingPresentation,
    editorial_insertions,
    editorial_mark_class,
    warsh_editorial_insertions,
)


def tajweed_compact(text_len: int, positions) -> str:
    if not positions:
        return ""
    previous = 0
    values = []
    for start, end, group in positions:
        if not previous <= start < end <= text_len:
            raise ValueError(f"Invalid Tajwid range {start}:{end}")
        values.append(f"{start}.{end}.{TAJWEED_PALETTE[group][0]}")
        previous = end
    return ",".join(values)


def tajweed_attr(text_len: int, positions) -> str:
    compact = tajweed_compact(text_len, positions)
    return f' data-tajweed="{compact}"' if compact else ""


def warsh_display_rows(rows, annotations):
    """Keep the complete verse for copy and notes, even at a page break."""
    full = {}
    for (rank, _h), parts in sorted(rows.items()):
        for number, fragment, _ in parts:
            full[rank, number] = full.get((rank, number), "") + fragment
    # Offsets belong to native verses. A Hafs anchor can contain a continuation,
    # a whole verse or the beginning of a second verse.
    result = {}
    offsets = {}
    for (rank, h), parts in sorted(rows.items()):
        display = []
        for number, fragment, ends in parts:
            key = rank, number
            base = offsets.get(key, 0)
            stop = base + len(fragment)
            ranges = annotations[key] if number else []
            local = [(a - base, b - base, group) for a, b, group in ranges if a < stop and b > base]
            display.append(
                [
                    number,
                    fragment,
                    ends,
                    full[key] if fragment != full[key] else None,
                    tajweed_compact(len(fragment), local),
                ]
            )
            offsets[key] = stop
        result[rank, h] = display
    return result


def slice_tajweed_positions(positions, start: int, end: int) -> list:
    if not positions:
        return []
    sliced = []
    for a, b, group in positions:
        if b <= start or a >= end:
            continue
        sa = max(a, start) - start
        sb = min(b, end) - start
        if sa < sb:
            sliced.append((sa, sb, group))
    return sliced


def reading_variant(class_name: str, text: str, positions) -> str:
    return f'<span class="{class_name}"{tajweed_attr(len(text), positions)}>{escape(text)}</span>'


def presentation_verse(
    presentation: ReadingPresentation, name: str, number: int, edition_tajweed: dict = None
):
    ref, text = presentation.verses[name, number]
    edit = presentation.edits.get(ref, {})
    insertions = editorial_insertions(text, edit, presentation.script, ref)
    ed_spans = edition_tajweed["verses"].get(ref, ()) if edition_tajweed else ()
    flags = {
        "line": bool(edit.get("line", False)),
        "paragraph": bool(edit.get("paragraph", False)),
        "list": bool(edit.get("list", False)),
        "parenthetical": bool(edit.get("parenthetical", False)),
    }
    if not insertions:
        return reading_variant("reading-edition", text, ed_spans), flags

    parts = []
    start = 0
    for offset, mark, line in insertions:
        if offset > start:
            parts.append(
                reading_variant(
                    "verse-fragment",
                    text[start:offset],
                    slice_tajweed_positions(ed_spans, start, offset),
                )
            )
        if mark:
            cls = editorial_mark_class(mark)
            parts.append(f'<span class="{cls}">{escape(mark)}</span>')
        if line:
            parts.append("<br>")
        start = offset
    if start < len(text):
        parts.append(
            reading_variant(
                "verse-fragment",
                text[start:],
                slice_tajweed_positions(ed_spans, start, len(text)),
            )
        )
    return '<span class="reading-edition">' + "".join(parts) + "</span>", flags


def build_verse_cache(
    quran, tajweed: dict, edition_tajweed: dict, presentation: ReadingPresentation, warsh: dict
) -> dict:
    """Render each verse once for static page generation."""
    cache = {}
    for sura in quran.findall("sura"):
        sura_number = int(sura.attrib["index"])
        sura_name = sura.attrib["name"]
        escaped_name = escape(sura_name)
        for verse in sura.findall("aya"):
            verse_number = int(verse.attrib["index"])
            anchor = f"s{sura_number}-v{verse_number}"
            verse_text = verse.attrib["text"]
            w_frags = warsh[sura_number, verse_number]
            alt = escape(compact_json_bytes(w_frags).decode("utf-8"))
            ref, ed_text = presentation.verses[sura_name, verse_number]
            edit = presentation.edits.get(ref, {})
            w_ins = warsh_editorial_insertions(ed_text, edit, w_frags, ref)
            w_ins_attr = (
                f' data-warsh-ins="{escape(compact_json_bytes(w_ins).decode("utf-8"))}"'
                if w_ins
                else ""
            )
            original = reading_variant("reading-original", verse_text, tajweed["verses"][anchor])
            edition, flags = presentation_verse(
                presentation, sura_name, verse_number, edition_tajweed
            )
            aya_class = "aya aya-parenthetical" if flags["parenthetical"] else "aya"
            html = (
                f'<span class="{aya_class}" id="{anchor}" data-sura="{escaped_name}" data-ayah="{verse_number}" data-warsh="{alt}"{w_ins_attr}>'
                f"{original}{edition}</span>"
                f'<button type="button" class="verse-number" aria-pressed="false" aria-controls="{anchor}" '
                f'aria-label="تمييز الآية {verse_number} من سورة {escaped_name}"><bdi>{verse_number}</bdi></button>'
            )
            if flags["list"]:
                html = f'<span class="editorial-item editorial-list-item">{html}</span>'
            if flags["paragraph"]:
                html += '<span class="editorial-paragraph" aria-hidden="true"></span>'
            elif flags["line"]:
                html += '<br class="editorial-break">'
            cache[sura_number, verse_number] = html
    return cache


def thematic_verses(quran, passages: dict) -> dict:
    suras = {sura.attrib["name"]: sura for sura in quran.findall("sura")}
    by_sura = {}
    for name, ranges in passages.items():
        last_verse = len(suras[name].findall("aya"))
        previous = 0
        verses = {}
        for passage in ranges:
            start, end = passage["start"], passage["end"]
            theme, title = passage["theme"], passage["title"]
            if (
                not previous < start <= end <= last_verse
                or theme not in THEMATIC_PALETTE
                or not title.strip()
            ):
                raise ValueError(f"Invalid thematic passage in {name}: {passage}")
            for number in range(start, end + 1):
                verses[number] = (theme, title)
            previous = end
        by_sura[name] = verses
    return by_sura
