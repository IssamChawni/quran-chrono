"""Validate the pinned Warsh edition and slice it at the reader's Hafs anchors."""

from collections import defaultdict
from hashlib import sha256
import json
import unicodedata
from pathlib import Path

from quran_data import parse_xml_safely


# The pinned synchronization table also binds the two Hafs XML files and Warsh JSON.
TABLE_SHA256 = "6095ea7680a2613c2309ec8f155ac68059d8dd1e532c19c2359ad9b6b9770910"
TAJWEED_SHA256 = "dd47e805f92679e78d5746c391754ca410cbbab7de7da465b82f1b338f7490a7"
FONT_SHA256 = "3bbbc5322c3f6d7db55747500d81ee3717431c56f830cf141afde957c6410675"


def _checked(path, expected):
    data = path.read_bytes()
    if sha256(data).hexdigest() != expected:
        raise ValueError(f"{path.name} has changed. Revalidate the Warsh synchronization.")
    return data


def _reader_order(source, table):
    """Check both navigation orders and return the canonical-to-revelation index."""
    def xml(name):
        data = _checked(source / name, table["hafs"]["sha256"][name])
        return parse_xml_safely(data.decode("utf-8"))

    meta = xml("quran-data.xml")
    canonical = {s.get("name"): int(s.get("index")) for s in meta.findall("suras/sura")}
    pages = {(int(p.get("sura")), int(p.get("aya"))): int(p.get("index"))
             for p in meta.findall("pages/page")}
    order = {}
    thumns = {}
    thumn = 0
    for rank, sura in enumerate(xml("quran_morattab.xml").findall("sura"), 1):
        i = canonical[sura.get("name")]
        if rank != int(sura.get("index")) or i in order:
            raise ValueError("Invalid revelation order")
        order[i] = rank
        for h, aya in enumerate(sura.findall("aya"), 1):
            marker = aya.find("tomon")
            if marker is not None:
                thumn += 1
                if int(marker.get("index").split()[-1]) != thumn:
                    raise ValueError("Invalid thumn order")
            if h != int(aya.get("index")) or not thumn:
                raise ValueError(f"Invalid Hafs position at {i}:{h}")
            thumns[i, h] = thumn

    refs = table["byHafs"]
    if len(order) != 114 or len(thumns) != 6236 or len(refs) != 6236 or thumn != 480:
        raise ValueError("Incomplete Hafs navigation")
    page = 0
    for i, h in sorted(thumns):
        if (i, h) in pages:
            page += 1
            if pages[i, h] != page:
                raise ValueError("Invalid Mushaf page order")
        row = refs.get(f"{i}:{h}")
        if (not row or not page or row["page"] != page or row["thumn"] != thumns[i, h]
                or row["anchor"] != f"s{order[i]}-v{h}"):
            raise ValueError(f"Warsh navigation mismatch at {i}:{h}")
    if page != 604:
        raise ValueError("Incomplete Mushaf pagination")
    return order


def load_warsh(source: Path):
    """Return fragments by (revelation rank, Hafs ayah), counts by rank, and basmala.

    A fragment is [native Warsh number, exact text, ends verse]. Number zero is
    the unnumbered opening of Al-Fatiha at Hafs 1:1. Other openings are separate.
    """
    folder = source / "warsh"
    table = json.loads(_checked(folder / "synchronisation-hafs-warsh.json", TABLE_SHA256))
    _checked(folder / "KFGQPC-Warsh-V30.ttf", FONT_SHA256)
    edition = json.loads(_checked(folder / "warsh-nafi.json", table["warsh"]["sha256"]))
    order = _reader_order(source, table)
    refs = table["byHafs"]
    basmala = edition["bismillah"]
    if not basmala.strip() or refs["1:1"]["warsh"] != [{"kind": "bismillah"}]:
        raise ValueError("Invalid Warsh opening")

    rows = defaultdict(list)
    rows[order[1], 1].append([0, basmala, False])
    counts = {}
    crossings = []
    internal = 0
    for i, sura in enumerate(edition["surahs"], 1):
        rank = order[i]
        counts[rank] = len(sura["ayahs"])
        if sura["id"] != i or not counts[rank]:
            raise ValueError("Invalid Warsh sura order")
        previous = 1
        for n, aya in enumerate(sura["ayahs"], 1):
            text = aya["text"]
            # The table uses UTF-16 offsets. They coincide with Python indices
            # only because every character in this edition is in the BMP.
            if aya["number"] != n or not text or max(text) > "\uffff":
                raise ValueError(f"Invalid Warsh text or numbering at {i}:{n}")
            hafs = aya["number_in_hafs"]
            if (i, n) == (1, 1):
                if hafs != [1, 2]:
                    raise ValueError("Unexpected Al-Fatiha concordance")
                hafs = [2]
            cursor = 0
            rebuilt = []
            for h in hafs:
                key = f"{i}:{h}"
                pieces = rows[rank, h]
                row = refs.get(key)
                if h < previous or not row or len(pieces) >= len(row["warsh"]):
                    raise ValueError(f"Invalid Warsh correspondence at Hafs {key}")
                previous = h
                part = row["warsh"][len(pieces)]
                start, end = part["start"], part["end"]
                if (part["ayah"] != n or start != cursor or not 0 <= start < end <= len(text)
                        or not text[start:end].strip()):
                    raise ValueError(f"Invalid Warsh interval at Hafs {key}")
                if start:
                    if not text[start - 1].isspace() or text[start].isspace():
                        raise ValueError(f"Warsh word split at Hafs {key}")
                    internal += 1
                    prev = refs[f"{i}:{h-1}"]
                    if prev["thumn"] != row["thumn"] or prev["page"] != row["page"]:
                        crossings.append({
                            "warsh": f"{i}:{n}", "nextHafs": key, "start": start,
                            "thumn": [prev["thumn"], row["thumn"]],
                            "page": [prev["page"], row["page"]],
                        })
                fragment = text[start:end]
                pieces.append([n, fragment, end == len(text)])
                rebuilt.append(fragment)
                cursor = end
            if "".join(rebuilt) != text:
                raise ValueError(f"Incomplete Warsh verse {i}:{n}")

    if len(counts) != 114 or sum(counts.values()) != 6214 or len(rows) != 6236:
        raise ValueError("Incomplete Warsh edition")
    for key, row in refs.items():
        i, h = map(int, key.split(":"))
        if len(rows[order[i], h]) != len(row["warsh"]):
            raise ValueError(f"Unmatched Warsh fragment at Hafs {key}")
    if internal != 80 or len(crossings) != 5 or crossings != table["crossings"]:
        raise ValueError("Warsh navigation boundaries have changed")
    return dict(rows), counts, basmala


def load_warsh_tajweed(source: Path, suras):
    """Check that the beta belongs to the exact native Warsh text used by the reader."""
    folder = source / "warsh"
    data = json.loads(_checked(folder / "tajweed.json", TAJWEED_SHA256))
    text = (folder / "warsh-nafi.json").read_bytes()
    if (data["riwaya"] != "warsh" or data["status"] != "beta" or data["stop"] != "ayah"
            or data["engine"] != "quranic-phonemizer==3.0.5"
            or data["textSha256"] != sha256(text).hexdigest()):
        raise ValueError("Warsh tajwid edition mismatch")
    ranks = {s.canonical_index: s.revelation_order for s in suras}
    annotations = {}
    for sura in json.loads(text)["surahs"]:
        rank = ranks[sura["id"]]
        for verse in sura["ayahs"]:
            ref = f'{sura["id"]}:{verse["number"]}'
            runs = data["verses"].get(ref)
            if not runs:
                raise ValueError(f"Missing Warsh tajwid at {ref}")
            validate_tajweed_runs(ref, verse["text"], runs)
            annotations[rank, verse["number"]] = runs
    if len(annotations) != 6214 or len(data["verses"]) != len(annotations):
        raise ValueError("Unexpected Warsh tajwid verse count")
    return annotations


def validate_tajweed_runs(ref, text, runs):
    """A colour cannot cut through a letter's marks or span multiple words."""
    def cuts_mark(i):
        # The pause sign U+08CC stays uncoloured. Python 3.9 predates U+08C9.
        return (i < len(text) and text[i] != "\u08cc" and
                (text[i] == "\u08c9" or unicodedata.category(text[i]).startswith("M")))

    previous = 0
    for start, end, _ in runs:
        if (type(start) is not int or type(end) is not int
                or not previous <= start < end <= len(text)
                or any(c.isspace() or c in "۞۩ۖ\u08cc" for c in text[start:end])
                or cuts_mark(start) or cuts_mark(end)):
            raise ValueError(f"Invalid Warsh tajwid range at {ref} ({start}, {end})")
        previous = end
