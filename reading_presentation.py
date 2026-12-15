"""Verse references and editorial punctuation for the optional reading view."""

from dataclasses import dataclass
from pathlib import Path
import json
import re

from quran_data import extract_notice, parse_xml_safely


SCRIPT_LABELS = {"uthmani": "بالرسم العثماني", "standard": "بالإملاء العربي القياسي"}
PUNCTUATION = set('،.؟!:؛—…"«»()')
STOP_MARKS = set("ۖۗۘۙۚۛ")


@dataclass(frozen=True)
class ReadingPresentation:
    script: str
    verses: dict
    edits: dict
    basmalas: dict
    canonical_numbers: dict
    notice: str


def edition_file(source: Path, script: str) -> Path:
    return source / f"tanzil-{script}.xml"


def editorial_mark_class(mark: str) -> str:
    """Classify editorial punctuation for subtle pedagogical styling."""
    if "!" in mark or "؟" in mark:
        return "editorial-mark editorial-tone"
    if '"' in mark or "«" in mark or "»" in mark:
        return "editorial-mark editorial-quote"
    if "—" in mark:
        return "editorial-mark editorial-dash"
    return "editorial-mark"


def _validate_mark(mark: str, ref: str):
    if not mark:
        return
    if len(mark) > 3 or any(ch not in PUNCTUATION for ch in mark):
        raise ValueError(f"Invalid punctuation glyph {mark!r} in {ref}")


def load_presentation(source: Path, script: str, edition, ordered) -> ReadingPresentation:
    verses = {}
    references = set()
    basmalas = {}
    canonical_numbers = {}
    for sura in edition.findall("sura"):
        canonical = int(sura.attrib["index"])
        if not 1 <= canonical <= 114:
            raise ValueError(f"Invalid canonical sura index: {sura.attrib['index']!r}")
        canonical_numbers[sura.attrib["name"]] = canonical
        for verse in sura.findall("aya"):
            index = int(verse.attrib["index"])
            key = (sura.attrib["name"], index)
            ref = f"{canonical}:{index}"
            text = verse.attrib["text"]
            if STOP_MARKS.intersection(text):
                raise ValueError(f"Unexpected pause mark in the reading edition at {ref}")
            if "bismillah" in verse.attrib:
                basmalas[key] = verse.attrib["bismillah"]
            verses[key] = (ref, text)
            references.add(ref)
    ordered_refs = {
        (sura.attrib["name"], int(verse.attrib["index"])): verse
        for sura in ordered.findall("sura")
        for verse in sura.findall("aya")
    }
    if len(references) != len(verses) or verses.keys() != ordered_refs.keys():
        raise ValueError("The reading edition does not match the ordered verse references")
    if basmalas.keys() != {key for key, verse in ordered_refs.items() if "bismillah" in verse.attrib}:
        raise ValueError("The opening basmala locations differ")

    editorial = json.loads((source / "reading-punctuation.json").read_bytes())
    edits = {f"{sura}:{number}": edit for sura, entries in editorial.items() for number, edit in entries.items()}
    if not edits.keys() <= references:
        raise ValueError(f"Unknown punctuation references: {sorted(edits.keys() - references)}")

    text = edition_file(source, script).read_text(encoding="utf-8")
    notice = extract_notice(text)
    return ReadingPresentation(script, verses, edits, basmalas, canonical_numbers, notice)


def editorial_insertions(text: str, edit: dict, script: str, ref: str):
    """Return insertion tuples (offset, mark, line_break) into untouched source at word boundaries."""
    if not edit:
        return ()
    words = [word for word in re.finditer(r"\S+", text) if word.group() != "۩"]
    insertions = []

    if "start" in edit:
        insertions.append((words[0].start(), 0, edit["start"], False))

    for raw_number, marks in edit.get("words", {}).items():
        base_number = int(raw_number)
        if "before" in marks or marks.get("lineBefore"):
            b_num = marks.get("beforeStandardWord", marks.get("standardWord", base_number)) if script == "standard" else base_number
            if not 1 <= b_num <= len(words):
                raise ValueError(f"Invalid punctuation word {b_num} in {ref} ({script})")
            word = words[b_num - 1]
            if marks.get("lineBefore"):
                insertions.append((word.start(), 0, "", True))
            if "before" in marks:
                insertions.append((word.start(), 1, marks["before"], False))
        if "after" in marks or marks.get("line"):
            a_num = marks.get("afterStandardWord", marks.get("standardWord", base_number)) if script == "standard" else base_number
            if not 1 <= a_num <= len(words):
                raise ValueError(f"Invalid punctuation word {a_num} in {ref} ({script})")
            word = words[a_num - 1]
            insertions.append((word.end(), 2, marks.get("after", ""), bool(marks.get("line", False))))

    if "end" in edit:
        insertions.append((words[-1].end(), 3, edit["end"], False))

    for _, _, mark, _ in insertions:
        _validate_mark(mark, ref)

    insertions.sort(key=lambda item: (item[0], item[1]))
    return [(offset, mark, line) for offset, _, mark, line in insertions]


_WARSH_SKIP = {"۞", "۩"}
_WARSH_STRIP_RE = re.compile(r"[\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u0870-\u089f\u08c0-\u08ff]")


def _norm_align_word(word: str) -> str:
    return (
        _WARSH_STRIP_RE.sub("", word)
        .replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ٱ", "ا")
        .replace("ى", "ي").replace("ے", "ي").replace("ء", "")
    )


def _align_word_spans(src_words: list, tgt_words: list) -> dict:
    """Map 1-based src word index -> (first_tgt_1based, last_tgt_1based) via DP alignment."""
    n, m = len(src_words), len(tgt_words)
    if n == m:
        return {i + 1: (i + 1, i + 1) for i in range(n)}
    sn = [_norm_align_word(w) for w in src_words]
    tn = [_norm_align_word(w) for w in tgt_words]
    inf = 10**9
    dp = [[inf] * (m + 1) for _ in range(n + 1)]
    back = [[None] * (m + 1) for _ in range(n + 1)]
    dp[0][0] = 0

    def dist(a: str, b: str) -> int:
        if a == b:
            return 0
        prev = list(range(len(b) + 1))
        for i, ca in enumerate(a, 1):
            curr = [i] + [0] * len(b)
            for j, cb in enumerate(b, 1):
                curr[j] = min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + (ca != cb))
            prev = curr
        return prev[-1]

    for i in range(n + 1):
        for j in range(m + 1):
            if dp[i][j] >= inf:
                continue
            if i < n and j < m:
                c = dp[i][j] + dist(sn[i], tn[j])
                if c < dp[i + 1][j + 1]:
                    dp[i + 1][j + 1] = c
                    back[i + 1][j + 1] = (i, j)
            if i + 1 < n and j < m:
                c = dp[i][j] + dist(sn[i] + sn[i + 1], tn[j]) + 1
                if c < dp[i + 2][j + 1]:
                    dp[i + 2][j + 1] = c
                    back[i + 2][j + 1] = (i, j)
            if i < n and j + 1 < m:
                c = dp[i][j] + dist(sn[i], tn[j] + tn[j + 1]) + 1
                if c < dp[i + 1][j + 2]:
                    dp[i + 1][j + 2] = c
                    back[i + 1][j + 2] = (i, j)

    mapping = {}
    i, j = n, m
    while i > 0 and j > 0:
        pi, pj = back[i][j]
        if i - pi == 1 and j - pj >= 1:
            mapping[pi + 1] = (pj + 1, j)
        else:
            for si in range(pi, i):
                t_idx = pj + 1 if (j - pj == 1) else (pj + 1 + min(si - pi, j - pj - 1))
                mapping[si + 1] = (t_idx, t_idx)
        i, j = pi, pj
    return mapping


def warsh_editorial_insertions(std_text: str, edit: dict, warsh_fragments: list, ref: str) -> list:
    """Project editorial insertions from Standard Hafs onto Warsh fragments for the same anchor.

    Returns a list of per-fragment insertion lists [[offset, mark, 0|1], ...], or [] when empty.
    """
    if not edit or not warsh_fragments:
        return []
    std_words = [m.group() for m in re.finditer(r"\S+", std_text) if m.group() != "۩"]
    w_words = []
    for fi, frag in enumerate(warsh_fragments):
        ftext = frag[1]
        for m in re.finditer(r"\S+", ftext):
            tok = m.group()
            if tok in _WARSH_SKIP:
                continue
            w_words.append((fi, m.start(), m.end(), tok))
    if not std_words or not w_words:
        return []

    mapping = _align_word_spans(std_words, [w[3] for w in w_words])
    per_frag = [[] for _ in warsh_fragments]

    if "start" in edit:
        fi, st, _, _ = w_words[0]
        per_frag[fi].append((st, 0, edit["start"], False))

    for raw_number, marks in edit.get("words", {}).items():
        base_number = int(raw_number)
        if "before" in marks or marks.get("lineBefore"):
            b_std = marks.get("beforeStandardWord", marks.get("standardWord", base_number))
            if not 1 <= b_std <= len(std_words):
                raise ValueError(f"Invalid Warsh before word {b_std} in {ref}")
            w_idx = mapping[b_std][0]
            fi, st, _, _ = w_words[w_idx - 1]
            if marks.get("lineBefore"):
                per_frag[fi].append((st, 0, "", True))
            if "before" in marks:
                per_frag[fi].append((st, 1, marks["before"], False))
        if "after" in marks or marks.get("line"):
            a_std = marks.get("afterStandardWord", marks.get("standardWord", base_number))
            if not 1 <= a_std <= len(std_words):
                raise ValueError(f"Invalid Warsh after word {a_std} in {ref}")
            w_idx = mapping[a_std][1]
            fi, _, en, _ = w_words[w_idx - 1]
            per_frag[fi].append((en, 2, marks.get("after", ""), bool(marks.get("line", False))))

    if "end" in edit:
        fi, _, en, _ = w_words[-1]
        per_frag[fi].append((en, 3, edit["end"], False))

    result = []
    has_any = False
    for fi, items in enumerate(per_frag):
        ftext = warsh_fragments[fi][1]
        for off, _, mark, _ in items:
            _validate_mark(mark, ref)
            if not 0 <= off <= len(ftext):
                raise ValueError(f"Out-of-bounds Warsh offset {off} in {ref}")
        items.sort(key=lambda item: (item[0], item[1]))
        packed = [[off, mark, 1 if ln else 0] for off, _, mark, ln in items]
        if packed:
            has_any = True
        result.append(packed)
    return result if has_any else []
