"""Enrich source/reading-punctuation.json across all 114 suras (6,236 verses).

Applies conservative, linguistically verified Arabic Quranic editorial rules:
- Emotional tone (! and ؟)
- Parenthetical / iltifat clauses (— ... —)
- Dialogues & direct speech (: + "..." + speaker turn line breaks)
- Semicolons (؛) for causal / explanatory connections
- Visual bulleted lists ("list": true) for iconic enumerations
- Paragraph visual chunking ("paragraph": true) for idea & scene units

Preserves every word of the Quranic text strictly untouched and verifies exact
word-boundary alignment in BOTH tanzil-standard.xml and tanzil-uthmani.xml.
"""

from collections import Counter
import json
from pathlib import Path
import re

from quran_data import parse_xml_safely
import reading_presentation as rp


ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "source"

DIACRITICS = re.compile(r"[\u064b-\u065f\u0670\u06d6-\u06ed\u0640]")


def norm(word: str) -> str:
    return (
        DIACRITICS.sub("", word)
        .replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ٱ", "ا")
        .replace("ى", "ي")
    )


def norm_no_hamza(word: str) -> str:
    return norm(word).replace("ء", "")


def words_of(text: str) -> list:
    return [m.group() for m in re.finditer(r"\S+", text) if m.group() != "۩"]


def map_std_to_uth(std_words: list, uth_words: list) -> dict:
    """Return 1-based mapping std_idx -> uth_idx via DP alignment."""
    n, m = len(std_words), len(uth_words)
    if n == m:
        return {i + 1: i + 1 for i in range(n)}
    sn = [norm_no_hamza(w) for w in std_words]
    un = [norm_no_hamza(w) for w in uth_words]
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
                c = dp[i][j] + dist(sn[i], un[j])
                if c < dp[i + 1][j + 1]:
                    dp[i + 1][j + 1] = c
                    back[i + 1][j + 1] = (i, j)
            if i + 1 < n and j < m:
                c = dp[i][j] + dist(sn[i] + sn[i + 1], un[j]) + 1
                if c < dp[i + 2][j + 1]:
                    dp[i + 2][j + 1] = c
                    back[i + 2][j + 1] = (i, j)
            if i < n and j + 1 < m:
                c = dp[i][j] + dist(sn[i], un[j] + un[j + 1]) + 1
                if c < dp[i + 1][j + 2]:
                    dp[i + 1][j + 2] = c
                    back[i + 1][j + 2] = (i, j)

    mapping = {}
    i, j = n, m
    while i > 0 and j > 0:
        pi, pj = back[i][j]
        for si in range(pi, i):
            mapping[si + 1] = pj + 1 if (i - pi == 2 and j - pj == 1) else (pj + 1 + min(si - pi, j - pj - 1))
        i, j = pi, pj
    return mapping


def add_word_mark(edit: dict, std_idx: int, std_to_uth: dict, *,
                  before: str = None, after: str = None, line: bool = False, line_before: bool = False):
    """Attach word-level punctuation using Uthmani key + Standard index when differing."""
    uth_idx = std_to_uth[std_idx]
    words = edit.setdefault("words", {})
    key = str(uth_idx)
    entry = words.setdefault(key, {})
    if before is not None:
        entry["before"] = before
        if uth_idx != std_idx:
            entry["beforeStandardWord"] = std_idx
    if line_before:
        entry["lineBefore"] = True
        if uth_idx != std_idx:
            entry["beforeStandardWord"] = std_idx
    if after is not None:
        entry["after"] = after
        if uth_idx != std_idx:
            entry["afterStandardWord"] = std_idx
    if line:
        entry["line"] = True
        if uth_idx != std_idx:
            entry["afterStandardWord"] = std_idx


# --- Curated high-precision data ---

CURATED_VERSES = {
    # Surah Al-Alaq (96)
    "96:5": {"end": ".", "paragraph": True},
    "96:6": {"words": {"1": {"after": "!"}}, "end": "،"},
    "96:8": {"end": ".", "paragraph": True},
    "96:14": {"end": "؟", "paragraph": True},
    "96:15": {"words": {"1": {"after": "!"}}, "end": "،"},
    "96:16": {"end": "!", "line": True},
    "96:18": {"end": "!", "paragraph": True},
    "96:19": {"words": {"1": {"after": "!"}}, "end": "."},
    # Surah Al-Qalam (68:1-33)
    "68:1": {"end": "!", "line": True},
    "68:2": {"end": "."},
    "68:3": {"end": "،"},
    "68:4": {"end": ".", "paragraph": True},
    "68:5": {"end": "؛"},
    "68:6": {"end": "؟", "line": True},
    "68:7": {"words": {"8": {"after": "،"}}, "end": ".", "paragraph": True},
    "68:8": {"end": "؛"},
    "68:9": {"end": ".", "line": True},
    "68:10": {"end": ":", "line": True},
    "68:11": {"end": "،", "list": True},
    "68:12": {"end": "،", "list": True},
    "68:13": {"end": "…", "list": True},
    "68:14": {"end": "!"},
    "68:15": {"words": {"5": {"after": ":"}, "6": {"before": '"'}}, "end": '".', "paragraph": True},
    "68:16": {"end": "!", "paragraph": True},
    "68:17": {},
    "68:18": {"start": "—", "end": "—", "parenthetical": True},
    "68:19": {"end": "،"},
    "68:20": {"end": ".", "paragraph": True},
    "68:21": {"end": ":", "line": True},
    "68:22": {"start": '"', "end": '".', "line": True},
    "68:23": {"end": ":"},
    "68:24": {"start": '"', "end": '".', "paragraph": True},
    "68:25": {"end": "."},
    "68:26": {"words": {"3": {"after": ":"}, "4": {"before": '"'}}, "end": "!"},
    "68:27": {"end": '".', "line": True},
    "68:28": {"words": {"2": {"after": ":"}, "3": {"before": '"'}}, "end": '؟"', "line": True},
    "68:29": {"words": {"1": {"after": ":"}, "2": {"before": '"'}, "3": {"after": "،"}}, "end": '".', "line": True},
    "68:30": {"end": ".", "line": True},
    "68:31": {"words": {"1": {"after": ":"}, "2": {"before": '"', "beforeStandardWord": 2, "after": "!", "afterStandardWord": 3}}, "end": "."},
    "68:32": {"words": {"6": {"after": "،"}}, "end": '".', "paragraph": True},
    "68:33": {"words": {"2": {"after": "؛"}, "5": {"after": "،"}}, "end": "!", "paragraph": True},
    # Surah Al-Baqara (2:30-33)
    "2:30": {
        "words": {
            "4": {"after": ":"}, "5": {"before": '"'}, "9": {"after": '".', "line": True},
            "10": {"after": ":"}, "11": {"before": '"'}, "22": {"after": '؟"', "line": True},
            "23": {"after": ":"}, "24": {"before": '"'},
        },
        "end": '".', "paragraph": True,
    },
    "2:31": {"words": {"9": {"after": ":"}, "10": {"before": '"'}}, "end": '".', "line": True},
    "2:32": {"words": {"1": {"after": ":"}, "2": {"before": '"'}, "8": {"after": "،"}}, "end": '".', "line": True},
    "2:33": {
        "words": {
            "1": {"after": ":"}, "2": {"before": '"'},
            "4": {"after": '".', "line": True, "afterStandardWord": 5},
            "8": {"after": ":", "afterStandardWord": 9},
            "9": {"before": '"', "beforeStandardWord": 10},
        },
        "end": '؟"', "paragraph": True,
    },
    # Classic textbook Quranic parentheticals (الجمل الاعتراضية في البلاغة القرآنية)
    "2:24": {"words": {"4": {"before": "—"}, "5": {"after": "—"}}, "end": "."},
    "3:36": {
        "words": {
            "3": {"after": ":"}, "4": {"before": '"'}, "7": {"after": '".'},
            "8": {"before": "—"}, "14": {"after": "—"},
            "15": {"before": '"'},
        },
        "end": '".', "paragraph": True,
    },
    "12:68": {"words": {"17": {"before": "—"}, "25": {"after": "—"}}, "end": ".", "paragraph": True},
    "16:57": {"words": {"4": {"before": "—", "after": "—"}}, "end": "."},
    "27:34": {
        "words": {
            "1": {"after": ":"}, "2": {"before": '"'}, "10": {"after": '".'},
            "11": {"before": "—"}, "12": {"after": "—"},
        },
        "end": ".", "line": True,
    },
    "56:75": {},
    "56:76": {"start": "—", "end": "—", "parenthetical": True},
    "56:77": {"end": "!", "line": True},
    # Al-Baqara cow dialogue (2:67-71) — clean multi-turn showcase
    "2:67": {
        "words": {
            "4": {"after": ":"}, "5": {"before": '"'}, "10": {"after": '".', "line": True},
            "11": {"after": ":"}, "12": {"before": '"'}, "13": {"after": '؟"', "line": True},
            "14": {"after": ":"}, "15": {"before": '"'},
        },
        "end": '".', "line": True,
    },
    "2:68": {
        "words": {
            "1": {"after": ":"}, "2": {"before": '"'}, "8": {"after": '".', "line": True},
            "9": {"after": ":"}, "10": {"before": '"'},
        },
        "end": '".', "line": True,
    },
    "2:69": {
        "words": {
            "1": {"after": ":"}, "2": {"before": '"'}, "8": {"after": '".', "line": True},
            "9": {"after": ":"}, "10": {"before": '"'},
        },
        "end": '".', "line": True,
    },
    "2:70": {
        "words": {"1": {"after": ":"}, "2": {"before": '"'}},
        "end": '".', "line": True,
    },
    "2:71": {
        "words": {
            "1": {"after": ":"}, "2": {"before": '"'}, "16": {"after": '".', "line": True},
            "17": {"after": ":"}, "18": {"before": '"'}, "20": {"after": '".', "line": True},
        },
        "end": ".", "paragraph": True,
    },
    # Fix pre-existing spurious question mark on 23:3 and structure 23:2-9 & 81:8-9 cleanly
    "23:1": {"end": ":", "line": True},
    "23:2": {"end": "،", "list": True},
    "23:3": {"end": "،", "list": True},
    "23:4": {"end": "،", "list": True},
    "23:5": {"end": "،", "list": True},
    "23:6": {"end": "،"},
    "23:7": {"end": ".", "line": True},
    "23:8": {"end": "،", "list": True},
    "23:9": {"end": ".", "list": True, "paragraph": True},
    "81:8": {"end": ":", "list": True},
    "81:9": {"start": '"', "end": '؟"', "line": True},
    "81:14": {"end": "!", "paragraph": True},
    "82:5": {"end": "!", "paragraph": True},
    # Ash-Shu'ara Musa & Fir'awn dialogue (26:23-29)
    "26:23": {"words": {"2": {"after": ":"}, "3": {"before": '"'}}, "end": '؟"', "line": True},
    "26:24": {"words": {"1": {"after": ":"}, "2": {"before": '"'}}, "end": '".', "line": True},
    "26:25": {"words": {"3": {"after": ":"}, "4": {"before": '"'}}, "end": '؟"', "line": True},
    "26:26": {"words": {"1": {"after": ":"}, "2": {"before": '"'}}, "end": '".', "line": True},
    "26:27": {"words": {"1": {"after": ":"}, "2": {"before": '"'}}, "end": '".', "line": True},
    "26:28": {"words": {"1": {"after": ":"}, "2": {"before": '"'}}, "end": '".', "line": True},
    "26:29": {"words": {"1": {"after": ":"}, "2": {"before": '"'}}, "end": '!"', "line": True},
    # Classic Qul short suras (multi-verse balanced quotes)
    "109:1": {"words": {"1": {"after": ":"}, "2": {"before": '"', "beforeStandardWord": 2}}, "end": "،", "line": True},
    "109:6": {"end": '".'},
    "112:1": {"words": {"1": {"after": ":"}, "2": {"before": '"'}}, "end": "،"},
    "112:4": {"end": '".'},
    "113:1": {"words": {"1": {"after": ":"}, "2": {"before": '"'}}, "end": "،"},
    "113:5": {"end": '".'},
    "114:1": {"words": {"1": {"after": ":"}, "2": {"before": '"'}}, "end": "،"},
    "114:6": {"end": '".'},
}

# Iconic consecutive-verse visual bulleted lists (sura, start, end, intro_colon_verse)
VISUAL_LISTS = [
    (70, 23, 34, 22),  # Al-Ma'arij: traits of steadfast worshippers
    (26, 78, 82, None),  # Ash-Shu'ara: Ibrahim's praises of Allah
    (81, 1, 7, None),    # At-Takwir: cosmic signs (81:8-9 curated above)
    (81, 10, 13, None),  # At-Takwir: cosmic signs cont.
    (82, 1, 4, None),    # Al-Infitar: cosmic signs
    (84, 1, 5, None),    # Al-Inshiqaq: cosmic signs
    (88, 17, 20, None),  # Al-Ghashiyah: 4 creation signs
    (37, 1, 3, None),    # As-Saffat: rhythmic oaths
    (51, 1, 4, None),    # Adh-Dhariyat: rhythmic oaths
    (52, 1, 6, None),    # At-Tur: rhythmic oaths
    (77, 1, 6, None),    # Al-Mursalat: rhythmic oaths
    (79, 1, 5, None),    # An-Nazi'at: rhythmic oaths
    (89, 1, 4, None),    # Al-Fajr: rhythmic oaths
    (91, 1, 7, None),    # Ash-Shams: cosmic oaths
    (92, 1, 3, None),    # Al-Layl: cosmic oaths
    (93, 1, 2, None),    # Ad-Duha: oaths
    (93, 9, 11, None),   # Ad-Duha: ethical directives
    (95, 1, 3, None),    # At-Tin: oaths
    (100, 1, 5, None),   # Al-Adiyat: rhythmic oaths
    (107, 2, 7, None),   # Al-Ma'un: traits of denier
    (56, 28, 33, None),  # Al-Waqi'ah: blessings of Ashab al-Yamin
    (76, 15, 21, None),  # Al-Insan: blessings of Paradise
]

# Speech verbs (normalized) that introduce direct speech
SPEECH_VERBS = {
    "قال", "قالوا", "قالت", "قالتا", "قلنا", "قل",
    "فقال", "فقالوا", "فقالت", "فقلنا", "فقل",
    "وقال", "وقالوا", "وقالت", "وقلنا",
    "قيل", "فقيل", "وقيل",
}

# Unambiguous speech-opening tokens (never grammatical subjects of قال)
SPEECH_OPENERS = {
    "اني", "انا", "ان", "انما", "انك", "انكم", "انه", "انها", "انهم",
    "يا", "يايها", "ياقوم", "يابني", "ياابت", "ياموسي", "ياادم", "يانوح", "ياابراهيم",
    "ياعيسي", "يامريم", "ياداوود", "يازكريا", "يايحيي", "ياسامري", "ياشعيب", "ياصالح",
    "ياهود", "يالوط", "يايوسف", "يااخت", "ياويلنا", "ياويلتي", "ياويلتنا", "ياحسرتنا",
    "لا", "لن", "لم", "لو", "لولا", "لقد", "لئن", "ليس", "لست", "لستم",
    "الم", "الا", "اليس", "افلا", "اولم", "اتجعل", "ااسجد", "اغير", "انؤمن", "اانتم",
    "اانت", "االه", "ارايتم", "افانت", "ااطلع", "ابشرا", "اتدعون", "اتاتون", "اجئتنا",
    "اتتخذنا", "اني", "ادع", "الان", "وما",
    "بلي", "نعم", "كلا", "بل", "سبحانك", "سبحان", "رب", "ربنا", "ربكم", "اللهم",
    "سلام", "سلاما", "امنا", "سمعنا", "اطيعوا", "اعبدوا", "اتقوا",
    "تالله", "والله", "بسم", "الحمد", "حسبنا", "حاش", "معاذ", "عسي",
    "هذا", "هذه", "هؤلاء", "ذلك", "تلك", "اولئك", "هو", "هي", "هم", "نحن", "انت", "انتم",
    "ما", "من", "هل", "كيف", "اين", "متي", "ايان", "انّي",
    "اهبطوا", "ادخلوا", "اخرج", "اخرجوا", "اذهب", "اذهبا", "اذهبوا", "انطلقوا",
    "فان", "فلا", "فما", "فكيف", "فات", "فاذهب", "فادخلوا", "فاصبر", "فسبح",
    "سناخذ", "سنشد", "ساوريكم", "ساوي", "ساستغفر", "ساصلي", "سنجزي", "سننظر",
    "ويلنا", "ويلتنا", "انبئوني", "انبئهم", "لكم", "الهكم", "عذت", "اعوذ",
}

# 1-word subjects or recipients that may follow قال/قالوا before speech starts
SPEECH_PARTICIPANTS = {
    "الله", "ربك", "ربي", "ربكم", "ربهم", "ربنا", "الرحمن",
    "موسي", "فرعون", "ابراهيم", "نوح", "لوط", "صالح", "شعيب", "هود", "يوسف",
    "سليمان", "عيسي", "داوود", "زكريا", "يحيي", "ادم", "يعقوب", "هارون", "ايوب",
    "مريم", "قارون", "هامان", "السامري", "ابليس", "الشيطان", "الملك", "الملا",
    "العزيز", "امراته", "اخوه", "ابوهم", "كبيرهم", "اوسطهم", "قائل", "منهم",
    "له", "لها", "لهم", "لنا", "لك", "لكم", "لي", "لهما",
    "لقومه", "لابيه", "لاهله", "لصاحبه", "لفتاه", "للملائكة", "للملا", "لنسوة",
    "للذين", "للمؤمنين", "للمؤمنات", "لعبادي", "للكافرين", "لال", "لبنيه", "لمن", "حوله",
    "اصحاب", "خزنتها", "الملائكة", "الذين", "قوم", "قومه",
    "امراة", "النسوة", "السحرة", "الحواريون", "المجرمون", "الكافرون", "المنافقون",
}

EXCLAMATION_ENDINGS = (
    "وبئس المصير",
    "فبئس المصير",
    "بئس المصير",
    "فبئس مثوي المتكبرين",
    "لبئس مثوي المتكبرين",
    "وبئس القرار",
    "بئس الشراب",
    "ساء ما يحكمون",
    "ساء ما يزرون",
    "ساء ما كانوا يعملون",
    "ساء ما يصنعون",
    "وساءت مصيرا",
    "وساءت مرتفقا",
    "ذلك الفوز العظيم",
    "وذلك الفوز العظيم",
    "فذلك الفوز المبين",
    "ذلك الفوز الكبير",
    "نعم اجر العاملين",
    "فنعم الماهدون",
    "فنعم القادرون",
    "فنعم المجيبون",
    "نعم المولي ونعم النصير",
    "تبارك الله احسن الخالقين",
    "سبحان الله عما يصفون",
    "سبحان الله عما يشركون",
    "سبحان ربك رب العزة عما يصفون",
    "تبت يدا ابي لهب وتب",
    "هيهات هيهات لما توعدون",
)

OPENING_OATH_VERSES = {
    "36:1", "36:2", "38:1", "50:1", "53:1", "75:1", "90:1", "103:1",
}

PARAGRAPH_OPENING_PREFIXES = (
    "يا ايها الذين امنوا",
    "يا ايها الناس",
    "يا بني اسرائيل",
    "يا ايها النبي",
    "يا ايها الرسول",
    "واذ ",
    "واذكر ",
    "يسالونك ",
    "ويسالونك ",
    "تلك ايات ",
)

REFRAIN_PATTERNS = (
    "فباي الاء ربكما تكذبان",
    "ويل يومئذ للمكذبين",
    "ولقد يسرنا القران للذكر فهل من مدكر",
    "ان في ذلك لاية وما كان اكثرهم مومنين",
)

CAUSAL_START_PREFIXES = (
    "انه كان",
    "انهم كانوا",
    "ذلك بانهم",
    "ذلك بان الله",
    "فان الله",
    "ان الله لا يحب",
    "لانهم",
)

NARRATIVE_BOUNDARY_PREFIXES = (
    "قال", "قالوا", "قالت", "فقال", "فقالوا", "فقالت", "وقال", "وقالوا", "وقالت",
    "قلنا", "فقلنا", "وقلنا", "قيل", "فقيل", "وقيل", "قل", "فقل",
    "فلما", "ولما", "ثم", "واذ", "كذلك", "ذلك", "فتولي", "فانطلق", "فانطلقا",
    "فانطلقوا", "فاخذتهم", "فدعا", "فناداه", "فناداها", "فاوحينا", "فانجيناه",
    "فكذبوه", "فكذبوا", "فاعرضوا", "فاصبحوا", "فالقوا", "فالقي", "فجاء",
)


def is_speech_opener(std_words: list, idx: int) -> bool:
    if idx >= len(std_words):
        return False
    w = norm(std_words[idx])
    if w in SPEECH_OPENERS:
        return True
    if w.startswith(("يا", "ان", "ا")) and len(w) >= 3 and w not in SPEECH_PARTICIPANTS:
        if w.startswith("يا"):
            return True
    return False


def detect_speech_start_after_verb(std_words: list, verb_idx: int):
    """Given 0-based index of a speech verb, return 0-based (colon_word_idx, quote_start_idx) or None."""
    n = len(std_words)
    if verb_idx + 1 >= n:
        return None
    w_verb = norm(std_words[verb_idx])
    nxt = norm(std_words[verb_idx + 1])

    # Special case: قل immediately starts speech unless followed by لـ (recipient)
    if w_verb in ("قل", "فقل"):
        if nxt.startswith("ل") and nxt in SPEECH_PARTICIPANTS:
            if verb_idx + 2 < n and is_speech_opener(std_words, verb_idx + 2):
                return (verb_idx + 1, verb_idx + 2)
            return None
        return (verb_idx, verb_idx + 1)

    # Immediate speech opener right after verb
    if is_speech_opener(std_words, verb_idx + 1):
        return (verb_idx, verb_idx + 1)

    # 1-word participant (subject or recipient) followed by speech opener
    if nxt in SPEECH_PARTICIPANTS and verb_idx + 2 < n:
        if is_speech_opener(std_words, verb_idx + 2):
            return (verb_idx + 1, verb_idx + 2)
        # 2-word participant e.g. قال له صاحبه / قال موسي لقومه
        nxt2 = norm(std_words[verb_idx + 2])
        if nxt2 in SPEECH_PARTICIPANTS and verb_idx + 3 < n and is_speech_opener(std_words, verb_idx + 3):
            return (verb_idx + 2, verb_idx + 3)

    return None


def is_interrogative_text(text_norm: str) -> bool:
    return bool(re.match(r"^(الم|اليس|افلا|اولم|هل|كيف|اين|ايان|متي|اتجعل|اانتم|اانت|افانت|اتامرون|ارايتم)\b", text_norm))


def enrich():
    punct_path = SOURCE / "reading-punctuation.json"
    data = json.loads(punct_path.read_bytes())
    thematic_raw = json.loads((SOURCE / "thematic-passages.json").read_bytes())["suras"]

    std_xml = parse_xml_safely((SOURCE / "tanzil-standard.xml").read_text(encoding="utf-8"))
    uth_xml = parse_xml_safely((SOURCE / "tanzil-uthmani.xml").read_text(encoding="utf-8"))

    std_suras = {}
    uth_suras = {}
    sura_names = {}
    for s in std_xml.findall("sura"):
        si = int(s.attrib["index"])
        sura_names[si] = s.attrib["name"]
        std_suras[si] = {int(a.attrib["index"]): a.attrib["text"] for a in s.findall("aya")}
    for s in uth_xml.findall("sura"):
        si = int(s.attrib["index"])
        uth_suras[si] = {int(a.attrib["index"]): a.attrib["text"] for a in s.findall("aya")}

    # Map thematic passage end verses by canonical sura number
    thematic_ends = set()
    for si, sname in sura_names.items():
        for passage in thematic_raw[sname]:
            thematic_ends.add((si, passage["end"]))

    # Map visual lists
    list_verses = set()
    list_intros = set()
    for si, start, end, intro in VISUAL_LISTS:
        for v in range(start, end + 1):
            list_verses.add((si, v))
        if intro is not None:
            list_intros.add((si, intro))

    stats = Counter()

    # Step 1: Apply curated overrides cleanly first
    for ref, curated in CURATED_VERSES.items():
        s_str, v_str = ref.split(":")
        data[s_str][v_str] = json.loads(json.dumps(curated))
        stats["curated"] += 1

    # Upgrade legacy ( ... ) in 73:20 to em-dashes — ... —
    if "16" in data["73"]["20"].get("words", {}) and data["73"]["20"]["words"]["16"].get("before") == "(":
        data["73"]["20"]["words"]["16"]["before"] = "—"
        data["73"]["20"]["words"]["19"]["after"] = "—"
        stats["parenthetical_upgraded"] += 1

    # Step 2: Walk all 114 suras & 6,236 verses
    for si in range(1, 115):
        s_str = str(si)
        v_count = len(std_suras[si])
        for vi in range(1, v_count + 1):
            v_str = str(vi)
            ref = f"{si}:{vi}"
            edit = data[s_str].setdefault(v_str, {})
            std_text = std_suras[si][vi]
            uth_text = uth_suras[si][vi]
            sw = words_of(std_text)
            uw = words_of(uth_text)
            std_norm = " ".join(norm(w) for w in sw)
            is_curated = ref in CURATED_VERSES

            # 2a. Visual thematic chunking (paragraph break at thematic passage end)
            if (si, vi) in thematic_ends and vi < v_count:
                edit.pop("line", None)
                edit["paragraph"] = True
                stats["thematic_paragraphs"] += 1

            # 2b. Paragraph break BEFORE major discourse openings (attached to previous verse)
            if vi > 1 and any(std_norm.startswith(pref) for pref in PARAGRAPH_OPENING_PREFIXES):
                prev_ref = f"{si}:{vi - 1}"
                if prev_ref not in CURATED_VERSES:
                    prev_edit = data[s_str][str(vi - 1)]
                    if not prev_edit.get("paragraph"):
                        prev_edit.pop("line", None)
                        prev_edit["paragraph"] = True
                        stats["discourse_paragraphs"] += 1

            # 2c. Visual bulleted lists
            if (si, vi) in list_intros and not is_curated:
                edit["end"] = ":"
                edit["line"] = True
                stats["list_intros"] += 1
            if (si, vi) in list_verses and not is_curated:
                edit["list"] = True
                if (si, vi + 1) not in list_verses:
                    edit["paragraph"] = True
                    edit.pop("line", None)
                stats["list_items"] += 1

            if is_curated:
                continue

            # 2d. Refrains (Ar-Rahman, Al-Mursalat, Al-Qamar, Ash-Shu'ara)
            if any(pat in std_norm for pat in REFRAIN_PATTERNS):
                if "فباي الاء ربكما تكذبان" in std_norm or "فهل من مدكر" in std_norm:
                    edit["end"] = "؟"
                elif "ويل يومئذ للمكذبين" in std_norm:
                    edit["end"] = "!"
                edit.pop("line", None)
                edit["paragraph"] = True
                stats["refrains"] += 1
                continue

            # Idempotent cleanup of previously auto-generated dialogue quotes on non-curated verses
            if not is_curated and edit.get("words"):
                has_quote = any('"' in wm.get("before", "") or '"' in wm.get("after", "") for wm in edit["words"].values())
                has_colon_only = (
                    all(set(wm.keys()) <= {"after", "afterStandardWord"} and wm.get("after") == ":" for wm in edit["words"].values())
                )
                if has_quote or has_colon_only:
                    edit.pop("words", None)
                    if edit.get("end") == '".':
                        edit["end"] = "."
                    elif edit.get("end") in ('؟"', '!"'):
                        edit["end"] = edit["end"][0]

            # Skip verses that already have complex hand-crafted word edits
            has_existing_words = bool(edit.get("words"))

            # 2e. Emotional tone: كَلَّا! / وَيْلٌ! / oaths / exclamative endings
            if not has_existing_words and norm(sw[0]) == "كلا" and len(sw) >= 2:
                std_to_uth = map_std_to_uth(sw, uw)
                add_word_mark(edit, 1, std_to_uth, after="!")
                stats["kalla_exclamations"] += 1

            if re.match(r"^(ف)?ويل\b", std_norm):
                edit["end"] = "!"
                edit.setdefault("line", True)
                stats["wayl_exclamations"] += 1
            elif ref in OPENING_OATH_VERSES or any(std_norm.endswith(ending) for ending in EXCLAMATION_ENDINGS):
                if edit.get("end") != "؟":
                    edit["end"] = "!"
                    stats["tone_exclamations"] += 1

            # 2f. Causal semicolons between consecutive verses in same thematic passage
            if (
                vi < v_count
                and (si, vi) not in thematic_ends
                and edit.get("end") in (".", "،")
                and not edit.get("list")
            ):
                next_norm = " ".join(norm(w) for w in words_of(std_suras[si][vi + 1]))
                if any(next_norm.startswith(pref) for pref in CAUSAL_START_PREFIXES):
                    edit["end"] = "؛"
                    stats["semicolons"] += 1

            # 2g. Mid-verse unambiguous divine parenthetical: سبحانه (when mid-sentence, not last word)
            if not edit.get("words"):
                for idx_w, w in enumerate(sw):
                    if norm(w) == "سبحانه" and 1 <= idx_w <= len(sw) - 2:
                        std_to_uth = map_std_to_uth(sw, uw)
                        add_word_mark(edit, idx_w + 1, std_to_uth, before="—", after="—")
                        stats["inline_parentheticals"] += 1
                        break

            # 2h. Dialogues & direct speech (: + "..." + multi-turn line breaks)
            if not edit.get("words") and not edit.get("list"):
                turns = []
                i = 0
                while i < len(sw):
                    if norm(sw[i]) in SPEECH_VERBS:
                        detected = detect_speech_start_after_verb(sw, i)
                        if detected:
                            colon_idx, quote_idx = detected
                            turns.append((i, colon_idx, quote_idx))
                            i = quote_idx + 1
                            continue
                    i += 1

                if len(turns) >= 2:
                    # Guard: never swallow an undetected later speech verb inside the final quote
                    last_q = turns[-1][2]
                    swallows_other = any(norm(sw[k]) in SPEECH_VERBS for k in range(last_q, len(sw)))
                    std_to_uth = map_std_to_uth(sw, uw)
                    if swallows_other:
                        for _, colon_idx, _ in turns:
                            add_word_mark(edit, colon_idx + 1, std_to_uth, after=":")
                        stats["speech_colons_open"] += 1
                    else:
                        for t_pos, (verb_idx, colon_idx, quote_idx) in enumerate(turns):
                            if t_pos > 0:
                                prev_end_idx = verb_idx - 1
                                if prev_end_idx >= turns[t_pos - 1][2]:
                                    prev_slice = " ".join(norm(w) for w in sw[turns[t_pos - 1][2]:verb_idx])
                                    close_mark = '؟"' if is_interrogative_text(prev_slice) else '".'
                                    add_word_mark(edit, prev_end_idx + 1, std_to_uth, after=close_mark, line=True)
                            add_word_mark(edit, colon_idx + 1, std_to_uth, after=":")
                            add_word_mark(edit, quote_idx + 1, std_to_uth, before='"')
                        base_end = edit.get("end", ".")
                        if base_end in ("؟", "!"):
                            edit["end"] = f'{base_end}"'
                        else:
                            edit["end"] = '".'
                        edit.setdefault("line", True)
                        stats["multi_turn_dialogues"] += 1

                elif len(turns) == 1:
                    verb_idx, colon_idx, quote_idx = turns[0]
                    # Guard: never swallow a second speech verb later in the same verse
                    swallows_other = any(norm(sw[k]) in SPEECH_VERBS for k in range(quote_idx, len(sw)))
                    is_last_in_passage = (si, vi) in thematic_ends or vi == v_count
                    next_starts_boundary = False
                    if vi < v_count:
                        next_first = norm(words_of(std_suras[si][vi + 1])[0])
                        next_starts_boundary = next_first in NARRATIVE_BOUNDARY_PREFIXES
                    self_contained = (not swallows_other) and (
                        is_last_in_passage or next_starts_boundary or edit.get("end") in ("؟", "!")
                    )
                    std_to_uth = map_std_to_uth(sw, uw)
                    add_word_mark(edit, colon_idx + 1, std_to_uth, after=":")
                    if self_contained:
                        add_word_mark(edit, quote_idx + 1, std_to_uth, before='"')
                        base_end = edit.get("end", ".")
                        if base_end in ("؟", "!"):
                            edit["end"] = f'{base_end}"'
                        else:
                            edit["end"] = '".'
                        if next_starts_boundary and not edit.get("paragraph"):
                            edit["line"] = True
                        stats["single_verse_quotes"] += 1
                    else:
                        stats["speech_colons_open"] += 1

    # Write updated JSON
    punct_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Strict validation: verify all 6,236 verses in BOTH standard & uthmani AND balanced quotes per sura!
    q = parse_xml_safely((SOURCE / "quran_morattab.xml").read_text(encoding="utf-8"))
    for mode in ("standard", "uthmani"):
        ed = parse_xml_safely(rp.edition_file(SOURCE, mode).read_text(encoding="utf-8"))
        pres = rp.load_presentation(SOURCE, mode, ed, q)
        for s_el in ed.findall("sura"):
            sname = s_el.attrib["name"]
            quote_count = 0
            for a_el in s_el.findall("aya"):
                vnum = int(a_el.attrib["index"])
                ref, text = pres.verses[sname, vnum]
                ins = rp.editorial_insertions(text, pres.edits.get(ref, {}), mode, ref)
                for _, mark, _ in ins:
                    quote_count += mark.count('"')
            if quote_count % 2 != 0:
                raise ValueError(f"Unbalanced quotes in sura {sname} ({mode}): {quote_count}")
        print(f"Validated 6,236 verses & balanced quotes across 114 suras in {mode}: OK")

    print("Enrichment summary:", json.dumps(dict(stats), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    enrich()
