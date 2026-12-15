"""Project Quran.ws v0.4.3 annotations onto a selected Tanzil edition."""

from argparse import ArgumentParser
from bisect import bisect_right
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
import json
import re

from quran_data import parse_xml_safely, text_digest

ROOT = Path(__file__).resolve().parent
XML = ROOT / "source" / "quran_morattab.xml"
UPSTREAM = "https://github.com/quran-ws/quran-tajweed/releases/tag/v0.4.3"

# Pause marks and division symbols are outside the letters that carry Tajwid.
CLUSTERS = re.compile(r"([\u0621-\u063a\u0640-\u064a\u0671\u06e5\u06e6])([\u064b-\u065f\u0670\u06df-\u06e4\u06e7-\u06ed]*)")
GROUPS = {
    "tafkheem-tarqeeq": "weight",
    "letter-relations": "relations",
    "noon-tanween": "ghunna",
    "meem-sakinah": "ghunna",
    "mushaddadatan": "ghunna",
    "madd": "madd",
    "qalqalah": "qalqalah",
}
PRIORITY = ("long-madd", "qalqalah", "ghunna", "madd", "relations", "weight")
RANK = {group: index for index, group in enumerate(PRIORITY)}


@dataclass(frozen=True)
class Letter:
    key: str
    start: int
    end: int
    cluster: tuple
    marks: str = ""


def letters(text):
    """Give spelling equivalents the same key while retaining original offsets."""
    out = []
    for match in CLUSTERS.finditer(text):
        base, marks = match.groups()
        start, end = match.span()
        cluster = (start, end)
        if base == "ـ" and all(mark not in marks for mark in "ٰٕٔ"):
            continue
        if base == "آ":
            out.append(Letter("ء", start, end, cluster))
            out.append(Letter("ا", start, end, cluster, "ٓ"))
            continue
        dagger = marks.find("ٰ")
        if base in "أإؤئء" or "ٔ" in marks or "ٕ" in marks:
            key = "ء"
        else:
            key = {"ٱ": "ا", "ۦ": "ي", "ۥ": "و"}.get(base, base)
        if dagger >= 0 and base in "ـواى":
            out.append(Letter("ا", start, end, cluster, marks))
        elif dagger >= 0:
            split = start + 1 + dagger
            out.append(Letter(key, start, split, cluster, marks))
            out.append(Letter("ا", split, end, cluster, "ٰ"))
        else:
            out.append(Letter(key, start, end, cluster, marks))
    return out


def match_cost(source, target):
    if source.key != target.key:
        if "ى" in (source.key, target.key) and {source.key, target.key} <= {"ى", "ي", "ا"}:
            return 2
        return None
    # In a repeated letter, give preference to the letter carrying the shadda.
    return int(("ّ" in source.marks) != ("ّ" in target.marks))


def align(source, target):
    """Return the target letter shared by every minimum-cost alignment, if any."""
    if [letter.key for letter in source] == [letter.key for letter in target]:
        return [letter.cluster for letter in target]
    n, m = len(source), len(target)
    gap = 4
    costs = [[match_cost(a, b) for b in target] for a in source]
    forward = [[0] * (m + 1) for _ in range(n + 1)]
    backward = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n + 1):
        forward[i][0] = i * gap
        backward[i][m] = (n - i) * gap
    for j in range(m + 1):
        forward[0][j] = j * gap
        backward[n][j] = (m - j) * gap

    for i, row in enumerate(costs):
        previous, current = forward[i], forward[i + 1]
        for j, cost in enumerate(row):
            best = min(previous[j + 1], current[j]) + gap
            current[j + 1] = min(best, previous[j] + cost) if cost is not None else best
    for i in reversed(range(n)):
        current, tail = backward[i], backward[i + 1]
        for j in reversed(range(m)):
            cost = costs[i][j]
            best = min(tail[j], current[j + 1]) + gap
            current[j] = min(best, tail[j + 1] + cost) if cost is not None else best

    optimum = forward[n][m]
    result = []
    for i, row in enumerate(costs):
        before, after = forward[i], backward[i + 1]
        options = {
            target[j].cluster
            for j, cost in enumerate(row)
            if cost is not None and before[j] + cost + after[j + 1] == optimum
        }
        may_skip = any(a + b + gap == optimum for a, b in zip(before, after))
        result.append(options.pop() if len(options) == 1 and not may_skip else None)
    return result


def catalogue(rules, identifiers):
    topics = {category["id"]: category["topic"] for category in rules["categories"]}
    hukums = {hukum["id"]: hukum["category"] for hukum in rules["hukums"]}
    entries = {rule["id"]: rule for rule in rules["rules"]}
    groups = []
    for identifier in identifiers:
        category = hukums[entries[identifier]["hukum"]]
        group = GROUPS[topics[category]]
        if category in ("madd-far-hamz", "madd-lazim"):
            group = "long-madd"
        groups.append(group)
    return groups


def verses_and_basmala(canonical_names, quran, canonical_ids=False):
    entries = {}
    basmalas = set()
    for sura in quran.findall("sura"):
        number = canonical_names[sura.attrib["name"]]
        for verse in sura.findall("aya"):
            ref = f"{number}:{verse.attrib['index']}"
            key = ref if canonical_ids else f"s{sura.attrib['index']}-v{verse.attrib['index']}"
            entries[ref] = (key, verse.attrib["text"])
            if "bismillah" in verse.attrib:
                basmalas.add(verse.attrib["bismillah"])
    return entries, basmalas


def project(source_text, text, spans, groups, stats):
    source, target = letters(source_text), letters(text)
    mapping = align(source, target)
    # A combining sign can disappear in Simple. Use the matching base of that
    # same glyph when the sign's visible carrier has a unique correspondence.
    carriers = {}
    for letter, cluster in zip(source, mapping):
        if cluster is not None:
            carriers.setdefault(letter.cluster, set()).add(cluster)
    target_groups = {}
    ends = [letter.end for letter in source]
    for start, end, rule in spans:
        if not 0 <= start < end <= len(source_text):
            raise ValueError(f"Invalid upstream span: {start}, {end}")
        group = groups[rule]
        colors = set()
        i = bisect_right(ends, start)
        while i < len(source) and source[i].start < end:
            cluster = mapping[i]
            siblings = carriers.get(source[i].cluster, ())
            if cluster is None and len(siblings) == 1:
                cluster = next(iter(siblings))
            if cluster is not None:
                colors.add(cluster)
            i += 1
        if not colors:
            stats["unmapped_spans"] += 1
            continue
        stats["mapped_spans"] += 1
        for cluster in colors:
            previous = target_groups.get(cluster)
            if previous is None or RANK[group] < RANK[previous]:
                target_groups[cluster] = group

    rendered = []
    for (start, end), group in sorted(target_groups.items()):
        if rendered and rendered[-1][1] == start and rendered[-1][2] == group:
            rendered[-1][1] = end
        else:
            rendered.append([start, end, group])
    stats["runs"] += len(rendered)
    return rendered


def main(data, destination, edition=XML):
    def load(name):
        return json.loads((data / name).read_bytes())

    source = load("edition.json")["ayahs"]
    annotations = load("annotations.json")
    rules = load("rules.json")
    if annotations["riwayah"] != "hafs-an-asim" or rules["version"] != annotations["corpusVersion"]:
        raise ValueError("Mismatched Tajwid datasets")
    metadata = parse_xml_safely((data / "metadata.xml").read_text(encoding="utf-8"))
    names = {sura.attrib["name"]: sura.attrib["index"]
             for sura in metadata.findall("./suras/sura")}
    quran = parse_xml_safely(edition.read_text(encoding="utf-8"))
    entries, basmalas = verses_and_basmala(names, quran, canonical_ids=edition.resolve() != XML.resolve())
    if len(entries) != 6236 or entries.keys() != source.keys():
        raise ValueError("The source and target verse references differ")

    groups = catalogue(rules, annotations["ruleIds"])
    positions = {}
    missed_by_verse = {}
    stats = Counter()
    for ref, (key, text) in entries.items():
        start_missed = stats["unmapped_spans"]
        positions[key] = project(source[ref], text, annotations["spans"].get(ref, ()), groups, stats)
        if stats["unmapped_spans"] > start_missed:
            missed_by_verse[ref] = stats["unmapped_spans"] - start_missed
    basmala_positions = {
        text: project(source["1:1"], text, annotations["spans"]["1:1"], groups, Counter())
        for text in sorted(basmalas)
    }
    result = {
        "source": UPSTREAM,
        "copyright": "© 2026 Quranpedia",
        "license": "CC BY 4.0",
        "textSha256": text_digest(quran),
        "stats": dict(stats),
        "unmappedByVerse": missed_by_verse,
        "verses": positions,
        "basmalas": basmala_positions,
    }
    destination.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(json.dumps({"counts": stats, "affectedVerses": len(missed_by_verse)}))


if __name__ == "__main__":
    parser = ArgumentParser(description="Project Quran.ws v0.4.3 Tajwid annotations onto a Tanzil XML edition.")
    parser.add_argument("data", type=Path, help="Directory containing edition.json, annotations.json, rules.json, metadata.xml")
    parser.add_argument("destination", type=Path, help="Output JSON file path")
    parser.add_argument("edition", type=Path, nargs="?", default=XML, help="Target Tanzil XML file (default: source/quran_morattab.xml)")
    parsed = parser.parse_args()
    main(parsed.data, parsed.destination, parsed.edition)
