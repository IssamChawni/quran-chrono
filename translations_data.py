"""Multilingual Quran translations (QuranEnc.com) loader, metadata, and chunk exporter."""

import csv
import json
from pathlib import Path
import re

from quran_data import content_hash


# Canonical Mushaf number (1..114) -> (transliteration, localized title)
_SURA_NAMES_DATA = json.loads(
    (Path(__file__).resolve().parent / "source" / "sura-names.json").read_text(encoding="utf-8")
)
FRENCH_SURA_NAMES: dict[int, tuple[str, str]] = {
    int(k): (v[0], v[1]) for k, v in _SURA_NAMES_DATA["fr"].items()
}
ENGLISH_SURA_NAMES: dict[int, tuple[str, str]] = {
    int(k): (v[0], v[1]) for k, v in _SURA_NAMES_DATA["en"].items()
}

TRANSLATION_SPECS = {
    "fr": {
        "lang": "fr",
        "label": "Français",
        "short": "FR",
        "csv_file": "french_rashid_v1.0.3.csv",
        "topics_file": "thematic-titles-fr.json",
        "sura_names": FRENCH_SURA_NAMES,
        "basmala": "Au nom d’Allah, le Tout Miséricordieux, le Très Miséricordieux.",
        "sura_prefix": "Sourate",
        "note_label": "Note",
        "note_title": "Note explicative (Rachid Maach)",
        "citation_source": "Trad. Rachid Maach / QuranEnc.com",
        "meta": {
            "lang": "fr",
            "key": "french_rashid",
            "version": "1.0.3",
            "translator": "Rachid Maach",
            "authority": "Encyclopédie du Noble Coran (QuranEnc.com / Rowad Translation Center)",
            "source_url": "https://quranenc.com/fr/browse/french_rashid",
            "home_url": "https://quranenc.com",
        },
    },
    "en": {
        "lang": "en",
        "label": "English",
        "short": "EN",
        "csv_file": "english_saheeh_v1.1.2.csv",
        "topics_file": "thematic-titles-en.json",
        "sura_names": ENGLISH_SURA_NAMES,
        "basmala": "In the name of Allāh, the Entirely Merciful, the Especially Merciful.",
        "sura_prefix": "Surah",
        "note_label": "Note",
        "note_title": "Explanatory note (Saheeh International)",
        "citation_source": "Saheeh International / QuranEnc.com",
        "meta": {
            "lang": "en",
            "key": "english_saheeh",
            "version": "1.1.2",
            "translator": "Saheeh International",
            "authority": "Noble Qur'an Encyclopedia (QuranEnc.com / Noor International Center)",
            "source_url": "https://quranenc.com/en/browse/english_saheeh",
            "home_url": "https://quranenc.com",
        },
    },
}


def load_translation(source_dir: Path, lang: str) -> dict:
    """Load verbatim QuranEnc translation + footnotes + thematic titles for a language."""
    spec = TRANSLATION_SPECS[lang]
    csv_path = source_dir / spec["csv_file"]
    if not csv_path.is_file():
        raise FileNotFoundError(f"Missing translation source file for {lang}: {csv_path}")

    verses = {}
    detected_version = spec["meta"]["version"]
    with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.reader(handle)
        for row in reader:
            if row and "v1." in row[0]:
                match = re.search(r"\((v[0-9.]+[^)]*)\)", row[0])
                if match:
                    detected_version = match.group(1)
            if len(row) >= 4 and row[1].isdigit() and row[2].isdigit():
                sura_num = int(row[1])
                aya_num = int(row[2])
                text = row[3]
                footnote = row[4] if len(row) > 4 else ""
                verses[(sura_num, aya_num)] = (text, footnote)

    if len(verses) != 6236:
        raise ValueError(f"Expected 6236 {lang} verses, got {len(verses)}")

    topics_path = source_dir / spec["topics_file"]
    topic_titles = json.loads(topics_path.read_bytes()) if topics_path.is_file() else {}

    return {
        "spec": spec,
        "meta": {**spec["meta"], "detected_version": detected_version},
        "verses": verses,
        "topic_titles": topic_titles,
    }


def build_translation_chunks(lang: str, pages: dict, canonical_numbers: dict, tr_data: dict, chunk_size: int = 8):
    """Build 60 lazy-loaded Hizb JSON chunks + manifest for a translation language."""
    spec = tr_data["spec"]
    total = len(pages)
    verses_map = tr_data["verses"]
    chunk_files = []

    for chunk_idx, start_page in enumerate(range(1, total + 1, chunk_size), start=1):
        chunk_verses = {}
        for page_num in range(start_page, min(start_page + chunk_size, total + 1)):
            for sura_attr, verse in pages[page_num]:
                rev_order = int(sura_attr["index"])
                canonical_sura = canonical_numbers[sura_attr["name"]]
                aya_num = int(verse.attrib["index"])
                text, footnote = verses_map[(canonical_sura, aya_num)]
                anchor = f"s{rev_order}-v{aya_num}"
                chunk_verses[anchor] = [text, footnote] if footnote else [text]
        payload = {
            "lang": lang,
            "source": tr_data["meta"]["source_url"],
            "version": tr_data["meta"]["detected_version"],
            "v": chunk_verses,
        }
        cbytes = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        fname = f"tr-{lang}-{chunk_idx:02d}.{content_hash(cbytes)}.json"
        chunk_files.append((fname, cbytes))

    sura_names = {
        ar_name: list(spec["sura_names"][canon_num])
        for ar_name, canon_num in canonical_numbers.items()
    }
    manifest_obj = {
        "lang": lang,
        "total": total,
        "chunkSize": chunk_size,
        "basmala": spec["basmala"],
        "suraPrefix": spec["sura_prefix"],
        "noteLabel": spec["note_label"],
        "noteTitle": spec["note_title"],
        "citationSource": spec["citation_source"],
        "meta": tr_data["meta"],
        "suraNames": sura_names,
        "topicTitles": tr_data.get("topic_titles", {}),
        "chunks": [f"data/{fname}" for fname, _ in chunk_files],
    }
    manifest_bytes = json.dumps(manifest_obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    manifest_file = f"tr-{lang}-manifest.{content_hash(manifest_bytes)}.json"
    return manifest_file, manifest_bytes, chunk_files
