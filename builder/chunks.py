"""JSON chunk builders (scroll, mushaf), thematic timeline, and search indexes."""

from itertools import groupby
import json

from builder.config import (
    CHUNK_SIZE,
    DIVISION_TAGS,
    MUSHAF_CHUNK_SIZE,
    ROOT,
    SAJDA_MARK,
    revelation_year,
)
from builder.indexes import (
    build_search_payload,
    build_timeline_payload,
    build_warsh_search_payload,
)
from builder.verses import tajweed_compact
from quran_data import content_hash, parse_xml_safely
from reading_presentation import (
    ReadingPresentation,
    editorial_insertions,
    warsh_editorial_insertions,
)

__all__ = [
    "build_mushaf_chunks",
    "build_scroll_chunks",
    "build_search_payload",
    "build_timeline_payload",
    "build_warsh_search_payload",
    "division_quarter_index",
]


def division_quarter_index(division_text: str) -> int:
    if division_text.startswith("ربع "):
        return 1
    if division_text.startswith("نصف "):
        return 2
    if division_text.startswith("ثلاثة أرباع "):
        return 3
    return 0


def _build_verse_row(
    sura_num: int,
    s_name: str,
    verse,
    topics: dict,
    tajweed: dict,
    edition_tajweed: dict,
    presentation: ReadingPresentation,
    warsh: dict,
    labels: list,
    rev_page: int = None,
) -> dict:
    v_num = int(verse.attrib["index"])
    anchor = f"s{sura_num}-v{v_num}"
    orig_text = verse.attrib["text"]
    ref, ed_text = presentation.verses[s_name, v_num]
    edit = presentation.edits.get(ref, {})
    insertions = editorial_insertions(ed_text, edit, presentation.script, ref)
    w_frags = warsh[sura_num, v_num]
    row = {"v": v_num, "t": orig_text, "w": w_frags}
    if rev_page is not None:
        row["rp"] = rev_page
    tj = tajweed_compact(len(orig_text), tajweed["verses"][anchor])
    if tj:
        row["tj"] = tj
    etj = tajweed_compact(len(ed_text), edition_tajweed["verses"].get(ref, ()))
    if etj:
        row["etj"] = etj
    if ed_text != orig_text:
        row["e"] = ed_text
    if insertions:
        row["ins"] = [[o, m, 1 if ln else 0] for o, m, ln in insertions]
    w_ins = warsh_editorial_insertions(ed_text, edit, w_frags, ref)
    if w_ins:
        row["wi"] = w_ins
    if edit.get("paragraph", False):
        row["p"] = 1
    elif edit.get("line", False):
        row["br"] = 1
    if edit.get("list", False):
        row["li"] = 1
    if edit.get("parenthetical", False):
        row["par"] = 1
    basmala = verse.get("bismillah")
    if basmala:
        shown = presentation.basmalas[s_name, v_num]
        b_tj = tajweed_compact(len(basmala), tajweed["basmalas"][basmala])
        eb_tj = tajweed_compact(len(shown), edition_tajweed["basmalas"].get(shown, ()))
        row["b"] = [basmala, shown, b_tj, eb_tj]
    if SAJDA_MARK in orig_text:
        labels.append(["sajda", ""])
    if labels:
        row["d"] = labels
    topic = topics.get(v_num)
    if topic:
        row["th"] = [topic[0], topic[1]]
    return row


def build_scroll_chunks(
    pages: dict,
    page_divisions: dict,
    suras: list,
    tajweed: dict,
    edition_tajweed: dict,
    revelation: dict,
    thematic: dict,
    presentation: ReadingPresentation,
    warsh: dict,
):
    """Export 60 compact Hizb JSON chunks (8 Thomons each) + manifest for virtualized scroll."""
    chunk_files = []
    firsts = []
    divisions_meta = []
    verse_counts = {sura.name: sura.verse_count for sura in suras}
    total = len(pages)

    for page_num in range(1, total + 1):
        sura0, verse0 = pages[page_num][0]
        firsts.append([int(sura0["index"]), int(verse0.attrib["index"])])
        hizb_label, div_label = page_divisions[page_num]
        hizb_num = int(hizb_label.rsplit(" ", 1)[-1])
        divisions_meta.append([hizb_num, division_quarter_index(div_label)])

    for chunk_idx, start_page in enumerate(range(1, total + 1, CHUNK_SIZE), start=1):
        leaves_data = []
        for page_num in range(start_page, min(start_page + CHUNK_SIZE, total + 1)):
            entries = pages[page_num]
            first_sura, first_verse = entries[0]
            opens_sura = first_verse.get("index") == "1"
            sura_name0 = first_sura["name"]
            sections_data = []
            for pos, (sura_index, group) in enumerate(
                groupby(entries, lambda item: item[0]["index"])
            ):
                sura_num = int(sura_index)
                items = list(group)
                sura_attr, sec_first = items[0]
                s_name = sura_attr["name"]
                topics = thematic.get(s_name, {})
                sec_verses = []
                for _, verse in items:
                    labels = [
                        [tag, verse.find(tag).attrib["index"].strip()]
                        for tag in DIVISION_TAGS
                        if verse.find(tag) is not None
                    ]
                    sec_verses.append(
                        _build_verse_row(
                            sura_num,
                            s_name,
                            verse,
                            topics,
                            tajweed,
                            edition_tajweed,
                            presentation,
                            warsh,
                            labels,
                        )
                    )
                sections_data.append(
                    {
                        "i": sura_num,
                        "s": s_name,
                        "y": revelation_year(s_name, revelation),
                        "vc": verse_counts[s_name],
                        "om": 1 if (pos and sec_first.get("index") == "1") else 0,
                        "v": sec_verses,
                    }
                )
            hizb_label, div_label = page_divisions[page_num]
            leaves_data.append(
                {
                    "n": page_num,
                    "s": sura_name0,
                    "h": hizb_label,
                    "dv": div_label,
                    "o": 1 if opens_sura else 0,
                    "y": revelation_year(sura_name0, revelation),
                    "vc": verse_counts[sura_name0],
                    "sec": sections_data,
                }
            )
        chunk_bytes = json.dumps(
            {"leaves": leaves_data}, ensure_ascii=False, separators=(",", ":")
        ).encode("utf-8")
        fname = f"chunk-{chunk_idx:02d}.{content_hash(chunk_bytes)}.json"
        chunk_files.append((fname, chunk_bytes))

    manifest_obj = {
        "total": total,
        "chunkSize": CHUNK_SIZE,
        "chunks": [f"data/{fname}" for fname, _ in chunk_files],
        "firsts": firsts,
        "suraNames": [sura.name for sura in suras],
        "suraYears": [sura.year for sura in suras],
        "divisions": divisions_meta,
    }
    manifest_bytes = json.dumps(manifest_obj, ensure_ascii=False, separators=(",", ":")).encode(
        "utf-8"
    )
    manifest_file = f"manifest.{content_hash(manifest_bytes)}.json"
    return manifest_file, manifest_bytes, chunk_files


def build_mushaf_chunks(
    quran,
    verse_pages: dict,
    suras: list,
    tajweed: dict,
    edition_tajweed: dict,
    revelation: dict,
    thematic: dict,
    presentation: ReadingPresentation,
    warsh: dict,
):
    """Export 61 compact JSON chunks (604 Madinah Mushaf pages, 60 canonical Hizbs) + manifest."""
    meta = parse_xml_safely((ROOT / "source" / "quran-data.xml").read_text(encoding="utf-8"))
    page_starts = {
        (int(p.attrib["sura"]), int(p.attrib["aya"])): int(p.attrib["index"])
        for p in meta.find("pages").findall("page")
    }
    quarter_starts = {
        (int(q.attrib["sura"]), int(q.attrib["aya"])): int(q.attrib["index"])
        for q in meta.find("hizbs").findall("quarter")
    }

    sura_by_canon = {}
    for s_el in quran.findall("sura"):
        c_idx = presentation.canonical_numbers[s_el.attrib["name"]]
        sura_by_canon[c_idx] = s_el
    if len(sura_by_canon) != 114:
        raise ValueError("Expected 114 canonical suras for Mushaf build")

    mushaf_pages = {}
    mushaf_page_divisions = {}
    mushaf_sura_pages = {}
    mushaf_hizbs = []
    cur_page = 0
    cur_hizb_label = ""
    cur_div_label = ""

    for c_idx in range(1, 115):
        s_el = sura_by_canon[c_idx]
        r_idx = int(s_el.attrib["index"])
        for v_el in s_el.findall("aya"):
            v_num = int(v_el.attrib["index"])
            if (c_idx, v_num) in page_starts:
                cur_page = page_starts[c_idx, v_num]
            q_num = quarter_starts.get((c_idx, v_num))
            q_label = None
            if q_num is not None:
                h_num = (q_num - 1) // 4 + 1
                q_part = (q_num - 1) % 4
                cur_hizb_label = f"الحزب {h_num}"
                if q_part == 0:
                    cur_div_label = cur_hizb_label
                    q_label = ("hizb", cur_div_label)
                    mushaf_hizbs.append((cur_hizb_label, cur_page, f"#s{r_idx}-v{v_num}"))
                elif q_part == 1:
                    cur_div_label = f"ربع الحزب {h_num}"
                    q_label = ("rubu", cur_div_label)
                elif q_part == 2:
                    cur_div_label = f"نصف الحزب {h_num}"
                    q_label = ("nisf", cur_div_label)
                else:
                    cur_div_label = f"ثلاثة أرباع الحزب {h_num}"
                    q_label = ("rubu", cur_div_label)
            if c_idx not in mushaf_sura_pages:
                mushaf_sura_pages[c_idx] = (cur_page, f"#s{r_idx}-v{v_num}")
            if cur_page not in mushaf_page_divisions:
                mushaf_page_divisions[cur_page] = (cur_hizb_label, cur_div_label)
            mushaf_pages.setdefault(cur_page, []).append((s_el.attrib, c_idx, v_el, q_label))

    total = len(mushaf_pages)
    if total != 604 or sum(map(len, mushaf_pages.values())) != 6236 or len(mushaf_hizbs) != 60:
        raise ValueError(f"Unexpected Mushaf counts: pages={total}, hizbs={len(mushaf_hizbs)}")

    verse_counts = {sura.name: sura.verse_count for sura in suras}
    canon_by_rev = [sura.canonical_index for sura in suras]
    sura_pages_by_rev = [mushaf_sura_pages[sura.canonical_index][0] for sura in suras]

    firsts = []
    divisions_meta = []
    for page_num in range(1, total + 1):
        s_attr0, c_idx0, v_el0, _ = mushaf_pages[page_num][0]
        firsts.append([int(s_attr0["index"]), int(v_el0.attrib["index"]), c_idx0])
        hizb_label, div_label = mushaf_page_divisions[page_num]
        hizb_num = int(hizb_label.rsplit(" ", 1)[-1])
        divisions_meta.append([hizb_num, division_quarter_index(div_label)])

    chunk_files = []
    for chunk_idx, start_page in enumerate(range(1, total + 1, MUSHAF_CHUNK_SIZE), start=1):
        leaves_data = []
        for page_num in range(start_page, min(start_page + MUSHAF_CHUNK_SIZE, total + 1)):
            entries = mushaf_pages[page_num]
            first_sura, _, first_verse, _ = entries[0]
            opens_sura = first_verse.get("index") == "1"
            sura_name0 = first_sura["name"]
            tr_chunks_needed = set()
            sections_data = []
            for pos, (sura_index, group) in enumerate(
                groupby(entries, lambda item: item[0]["index"])
            ):
                sura_num = int(sura_index)
                items = list(group)
                sura_attr, _, sec_first, _ = items[0]
                s_name = sura_attr["name"]
                topics = thematic.get(s_name, {})
                sec_verses = []
                for _, _, verse, q_label in items:
                    v_num = int(verse.attrib["index"])
                    rev_page = verse_pages[sura_num, v_num]
                    tr_chunks_needed.add((rev_page - 1) // CHUNK_SIZE)
                    labels = [[q_label[0], q_label[1]]] if q_label else []
                    sec_verses.append(
                        _build_verse_row(
                            sura_num,
                            s_name,
                            verse,
                            topics,
                            tajweed,
                            edition_tajweed,
                            presentation,
                            warsh,
                            labels,
                            rev_page=rev_page,
                        )
                    )
                sections_data.append(
                    {
                        "i": sura_num,
                        "s": s_name,
                        "y": revelation_year(s_name, revelation),
                        "vc": verse_counts[s_name],
                        "om": 1 if (pos and sec_first.get("index") == "1") else 0,
                        "v": sec_verses,
                    }
                )
            hizb_label, div_label = mushaf_page_divisions[page_num]
            leaves_data.append(
                {
                    "n": page_num,
                    "s": sura_name0,
                    "h": hizb_label,
                    "dv": div_label,
                    "o": 1 if opens_sura else 0,
                    "y": revelation_year(sura_name0, revelation),
                    "vc": verse_counts[sura_name0],
                    "trc": sorted(tr_chunks_needed),
                    "sec": sections_data,
                }
            )
        chunk_bytes = json.dumps(
            {"leaves": leaves_data}, ensure_ascii=False, separators=(",", ":")
        ).encode("utf-8")
        fname = f"mushaf-c{chunk_idx:02d}.{content_hash(chunk_bytes)}.json"
        chunk_files.append((fname, chunk_bytes))

    manifest_obj = {
        "total": total,
        "chunkSize": MUSHAF_CHUNK_SIZE,
        "chunks": [f"data/{fname}" for fname, _ in chunk_files],
        "firsts": firsts,
        "canonByRev": canon_by_rev,
        "suraPages": sura_pages_by_rev,
        "suraNames": [sura.name for sura in suras],
        "divisions": divisions_meta,
    }
    manifest_bytes = json.dumps(manifest_obj, ensure_ascii=False, separators=(",", ":")).encode(
        "utf-8"
    )
    manifest_file = f"mushaf-manifest.{content_hash(manifest_bytes)}.json"
    return manifest_file, manifest_bytes, chunk_files, mushaf_sura_pages, mushaf_hizbs
