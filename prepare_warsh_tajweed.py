"""Generate optional Warsh colour hints. Only regeneration needs quranic-phonemizer==3.0.5."""

from collections import Counter
from hashlib import sha256
from importlib.metadata import version
import json
from pathlib import Path
import unicodedata


ROOT = Path(__file__).resolve().parent / "source" / "warsh"
ENGINE = "quranic-phonemizer"
VERSION = "3.0.5"
GROUPS = {
    "qalqalah": "qalqala_sughra qalqala_kubra qalqala_akbar",
    "ghunna": "ikhfaa ikhfaa_shafawi iqlab ghunnah_mushaddadah idgham_bi_ghunnah idgham_shafawi",
    "special": "naql taqlil tashil ibdal_hamza",
    "long-madd": ("madd_muttasil madd_munfasil madd_lazim madd_arid_lissukun madd_badal "
                  "madd_mim_al_jam madd_leen_mahmuz madd_yaa_zawaid"),
    "madd": "madd_tabii madd_silah madd_iwad madd_leen",
    "relations": ("idgham_mutamathilayn idgham_mutajanisayn_kamil idgham_mutajanisayn_naqis "
                  "idgham_mutaqaribayn idgham_bila_ghunnah lam_shamsiyyah"),
    "weight": "tafkheem tarqeeq",
}
RULE_GROUP = {rule: group for group, rules in GROUPS.items() for rule in rules.split()}
PRIORITY = {group: index for index, group in enumerate(GROUPS)}
# Equivalences only for indexing the V2 and V3 orthographies, never for display.
EQUIVALENTS = {
    **{ch: "ا" for ch in "\u0870\u0872\u0873\u0874\u0876\u0878\u0879آ"},
    "ئ": "ي", "ۧ": "ۑ", "ۨ": "ن", "\u08c9": "ۦ",
}
BREAKS = "۞۩ۖ\u08cc\u200f"


def units(text, ref):
    """Return a comparable letter key and original bounds, retaining attached marks."""
    result = []
    for pos, char in enumerate(text):
        if char.isspace() or char in BREAKS:
            continue
        if ref == "2:71" and text.startswith("ـْٔتُمْ", pos):
            # In فَادَّٰرـْٔتُمْ the hamza has a carrier instead of a separate ء.
            key = "ء"
        elif char in EQUIVALENTS or char in "ۥۦ":
            key = EQUIVALENTS.get(char, char)
        elif char not in "\u0887\u0888" and unicodedata.category(char) == "Lo":
            key = char
        else:
            if result and result[-1][2] == pos:
                result[-1][2] += 1
            continue
        result.append([key, pos, pos + 1])
    return result


def rule_ranges(result):
    """Project engine sound IDs to their published source spelling, not its pronunciation."""
    highlights = {}
    for highlight in result.highlights():
        for sound in highlight.sound_ids:
            highlights.setdefault(sound, []).extend(highlight.ranges)
    for rule in result.rule_occurrences:
        if rule.rule_id.value in RULE_GROUP:
            yield rule.rule_id.value, sorted({pair for sound in rule.sound_ids
                                              for pair in highlights.get(sound, ())})


def carriers(rule, touched, letters, text):
    """Restrict broad sound highlights to the relevant written carriers."""
    group = RULE_GROUP[rule]
    if not touched:
        return []
    def matches(chars):
        return [i for i in touched if letters[i][0] in chars]

    if group == "qalqalah":
        return matches("قطبجد")
    if group == "weight":
        return matches("ر" if rule == "tarqeeq" else "خصضغطقظرل")[-1:]
    if group == "ghunna":
        if rule == "idgham_bi_ghunnah":
            return touched
        if rule in ("ghunnah_mushaddadah", "idgham_shafawi", "ikhfaa_shafawi"):
            return matches("نم" if rule == "ghunnah_mushaddadah" else "م")
        return [i for i in touched if letters[i][0] == "ن" or
                any(ch in text[letters[i][1]:letters[i][2]] for ch in "ًٌٍٖٗٞۢ")]
    if rule == "lam_shamsiyyah":
        return matches("ل")[:1]
    if rule == "naql":
        return touched[:1]
    if group == "special":
        return touched[-1:]
    if group in ("madd", "long-madd"):
        # A following silent alif in the plural ending is not itself the long vowel.
        candidates = [i for i in touched if text[letters[i][1]:letters[i][2]] != "اْ"]
        return candidates[-1:]
    return touched


def project(ref, source, target, rules, stats):
    """Only align by exact equality of the complete sequence of letter keys."""
    src, dst = units(source, ref), units(target, ref)
    if not src or [u[0] for u in src] != [u[0] for u in dst]:
        raise ValueError(f"Unmatched Warsh spelling at {ref}")
    index = {p: i for i, (_, start, end) in enumerate(src) for p in range(start, end)}
    colours = {}
    for rule, ranges in rules:
        if rule not in RULE_GROUP:
            continue
        touched = sorted({index[p] for start, end in ranges for p in range(start, end) if p in index})
        selected = carriers(rule, touched, src, source)
        if not selected:
            stats["skipped"][rule] += 1
            continue
        group = RULE_GROUP[rule]
        for i in selected:
            # U+08C9 is a combining small yeh in the V3 rendering of 27:37.
            if target[dst[i][1]] == "\u08c9":
                i -= 1
            if i not in colours or PRIORITY[group] < PRIORITY[colours[i]]:
                colours[i] = group
    runs = []
    for i, group in sorted(colours.items()):
        _, start, end = dst[i]
        if target[end:end+1] == "\u08c9":
            end = dst[i+1][2]
        if runs and runs[-1][1] == start and runs[-1][2] == group:
            runs[-1][1] = end
        else:
            runs.append([start, end, group])
    stats["runs"].update(run[2] for run in runs)
    return runs


def generate(analyse, folder=ROOT):
    data = (folder / "warsh-nafi.json").read_bytes()
    edition = json.loads(data)
    stats = {"runs": Counter(), "skipped": Counter()}
    verses = {}
    for sura in edition["surahs"]:
        for verse in sura["ayahs"]:
            ref = f'{sura["id"]}:{verse["number"]}'
            source, rules = analyse(ref)
            verses[ref] = project(ref, source, verse["text"], rules, stats)
    if edition["edition"] != "warsh" or len(verses) != 6214:
        raise ValueError("Unexpected Warsh edition")
    return {
        "riwaya": "warsh", "status": "beta", "stop": "ayah",
        "engine": f"{ENGINE}=={VERSION}",
        "source": f"https://pypi.org/project/{ENGINE}/{VERSION}/",
        "textSha256": sha256(data).hexdigest(),
        "stats": stats, "verses": verses,
    }


def main():
    if version(ENGINE) != VERSION:
        raise ValueError(f"Use {ENGINE}=={VERSION} and recheck all source ranges before upgrading")
    from quranic_phonemizer import Phonemizer
    engine = Phonemizer(riwayah="warsh")

    def analyse(ref):
        result = engine.analyse(ref)
        return result.source().text, rule_ranges(result)

    payload = generate(analyse)
    (ROOT / "tajweed.json").write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
    )
    print(payload["stats"])


if __name__ == "__main__":
    main()
