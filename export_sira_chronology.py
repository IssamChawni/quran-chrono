"""Export Quran Chrono's chronological Sira timeline & 114-surah dataset for Hadith chronology projects.

Reads directly from the app's single sources of truth:
  - source/quran_morattab.xml (114 surahs in Al-Azhar / Jabir ibn Zayd order + 480 Thomons)
  - source/tanzil-standard.xml (canonical Mushaf numbers 1..114)
  - source/quran-data.xml (604 Madinah Mushaf page boundaries)
  - source/revelation-years.json (23-year Bi'tha chronology & methodology)
  - source/sura-context.json (trilingual AR/FR/EN historical Sira context per surah)
  - translations_data.py (FR/EN surah transliterations & meanings)

Outputs:
  - exports/sira-chronology.json   (complete structured schema for programmatic use)
  - exports/sira-events.csv        (flat UTF-8-BOM table of chronological Sira events)
  - exports/suras-chronology.csv   (flat UTF-8-BOM table of all 114 surahs)
  - exports/sira-chronology.md     (human-readable chronological reference & integration guide)
"""

from __future__ import annotations

import csv
import json
from pathlib import Path

from quran_data import parse_xml_safely
from translations_data import ENGLISH_SURA_NAMES, FRENCH_SURA_NAMES


ROOT = Path(__file__).resolve().parent
SOURCE_DIR = ROOT / "source"
EXPORTS_DIR = ROOT / "exports"
# Resolve links relative to the exported data/sira-chronology.json on any host.
PWA_BASE_URL = "../"
MAKKI_END_YEAR = 13

# 8 macro-periods & chronological Sira events loaded from source/sira-events.json
_SIRA_EVENTS_DATA = json.loads((SOURCE_DIR / "sira-events.json").read_text(encoding="utf-8"))
PHASES = _SIRA_EVENTS_DATA["phases"]
SIRA_EVENTS_SPEC = _SIRA_EVENTS_DATA["events"]


def _extract_app_sura_metadata():
    """Extract exact sura order, canonical numbers, ayah counts, Thomon & Mushaf page ranges from source XMLs."""
    quran_rev = parse_xml_safely((SOURCE_DIR / "quran_morattab.xml").read_text(encoding="utf-8"))
    quran_std = parse_xml_safely((SOURCE_DIR / "tanzil-standard.xml").read_text(encoding="utf-8"))
    meta_xml = parse_xml_safely((SOURCE_DIR / "quran-data.xml").read_text(encoding="utf-8"))

    # Map Arabic sura name -> canonical number (1..114) using tanzil-standard.xml
    canon_by_name = {}
    for s_el in quran_std.findall("sura"):
        canon_by_name[s_el.attrib["name"]] = int(s_el.attrib["index"])

    # Compute exact Madinah Mushaf page range (1..604) per canonical sura
    page_starts = {
        (int(p.attrib["sura"]), int(p.attrib["aya"])): int(p.attrib["index"])
        for p in meta_xml.find("pages").findall("page")
    }
    mushaf_range = {}
    cur_mushaf_page = 0
    for s_el in quran_std.findall("sura"):
        c_num = int(s_el.attrib["index"])
        first_p = None
        last_p = None
        for v_el in s_el.findall("aya"):
            v_num = int(v_el.attrib["index"])
            if (c_num, v_num) in page_starts:
                cur_mushaf_page = page_starts[(c_num, v_num)]
            if first_p is None:
                first_p = cur_mushaf_page
            last_p = cur_mushaf_page
        mushaf_range[c_num] = (first_p, last_p)

    # Extract revelation order (1..114), ayah count, and Thomon range (1..480) from quran_morattab.xml
    suras_raw = []
    cur_thomon = 0
    for s_el in quran_rev.findall("sura"):
        rev_order = int(s_el.attrib["index"])
        name_ar = s_el.attrib["name"]
        ayas = s_el.findall("aya")
        first_thomon = None
        last_thomon = None
        for a in ayas:
            marker = a.find("tomon")
            if marker is not None:
                cur_thomon = int(marker.attrib["index"].rsplit(" ", 1)[-1])
            if first_thomon is None:
                first_thomon = cur_thomon
            last_thomon = cur_thomon
        c_num = canon_by_name[name_ar]
        m_start, m_end = mushaf_range[c_num]
        suras_raw.append({
            "revelation_order": rev_order,
            "canonical_number": c_num,
            "name_ar": name_ar,
            "ayah_count": len(ayas),
            "thomon_start": first_thomon,
            "thomon_end": last_thomon,
            "mushaf_page_start": m_start,
            "mushaf_page_end": m_end,
        })
    return suras_raw


def build_sira_chronology_payload() -> dict:
    """Build the complete, validated chronological Sira + 114-surah export dictionary."""
    revelation = json.loads((SOURCE_DIR / "revelation-years.json").read_bytes())
    sura_contexts = json.loads((SOURCE_DIR / "sura-context.json").read_bytes())["suras"]
    suras_raw = _extract_app_sura_metadata()

    raw_by_name = {s["name_ar"]: s for s in suras_raw}
    years_map = revelation["years"]
    if set(raw_by_name.keys()) != set(years_map.keys()) or len(raw_by_name) != 114:
        raise ValueError("Mismatch between quran_morattab.xml and source/revelation-years.json")

    # Validate 1-to-1 coverage and exact bitha_year consistency between SIRA_EVENTS_SPEC and revelation-years.json
    sura_to_event = {}
    phase_by_id = {p["phase_id"]: p for p in PHASES}
    events_out = []
    for idx, spec in enumerate(SIRA_EVENTS_SPEC, start=1):
        bitha_year = spec["bitha_year"]
        if not 1 <= bitha_year <= 23:
            raise ValueError(f"Invalid bitha_year {bitha_year} in {spec['event_id']}")
        if spec["phase_id"] not in phase_by_id:
            raise ValueError(f"Unknown phase_id {spec['phase_id']}")
        is_madani = bitha_year > MAKKI_END_YEAR
        hijri_year = (bitha_year - MAKKI_END_YEAR) if is_madani else None
        hijri_relative = f"{hijri_year} H" if is_madani else f"-{MAKKI_END_YEAR + 1 - bitha_year} H"

        linked_suras = []
        for s_name in spec["suras"]:
            if s_name not in raw_by_name:
                raise ValueError(f"Unknown sura {s_name!r} in event {spec['event_id']}")
            if s_name in sura_to_event:
                raise ValueError(f"Duplicate sura assignment: {s_name!r}")
            if years_map[s_name] != bitha_year:
                raise ValueError(
                    f"Year mismatch for {s_name!r}: event {spec['event_id']} has {bitha_year}, "
                    f"revelation-years.json has {years_map[s_name]}"
                )
            sura_to_event[s_name] = (spec["event_id"], spec["phase_id"])
            meta = raw_by_name[s_name]
            c_num = meta["canonical_number"]
            fr_name, fr_meaning = FRENCH_SURA_NAMES[c_num]
            en_name, en_meaning = ENGLISH_SURA_NAMES[c_num]
            linked_suras.append({
                "canonical_number": c_num,
                "revelation_order": meta["revelation_order"],
                "name_ar": s_name,
                "name_fr": fr_name,
                "meaning_fr": fr_meaning,
                "name_en": en_name,
                "meaning_en": en_meaning,
                "ayah_count": meta["ayah_count"],
                "thomon_start": meta["thomon_start"],
                "mushaf_page_start": meta["mushaf_page_start"],
                "pwa_url_rev": f"{PWA_BASE_URL}pages/{meta['thomon_start']}.html#s{meta['revelation_order']}-v1",
                "pwa_url_mushaf": f"{PWA_BASE_URL}mushaf.html#s{meta['revelation_order']}-v1",
            })

        event_obj = {
            "chronological_index": idx,
            "event_id": spec["event_id"],
            "bitha_year": bitha_year,
            "hijri_year": hijri_year,
            "hijri_relative": hijri_relative,
            "approx_ce": spec["approx_ce"],
            "month_hijri": spec["month_hijri"],
            "period": "madani" if is_madani else "makki",
            "phase_id": spec["phase_id"],
            "dating_confidence": spec["dating_confidence"],
            "location": spec["location"],
            "title": spec["title"],
            "summary": spec["summary"],
            "key_figures": spec["key_figures"],
            "matching_keywords": spec["matching_keywords"],
            "linked_suras": linked_suras,
        }
        if spec.get("related_suras_canonical"):
            event_obj["related_suras_canonical"] = spec["related_suras_canonical"]
        events_out.append(event_obj)

    missing_suras = set(raw_by_name.keys()) - set(sura_to_event.keys())
    if missing_suras:
        raise ValueError(f"Unmapped suras in SIRA_EVENTS_SPEC: {sorted(missing_suras)}")

    # Build full 114-surah table (in Al-Azhar revelation_order 1..114)
    suras_out = []
    for meta in sorted(suras_raw, key=lambda s: s["revelation_order"]):
        s_name = meta["name_ar"]
        c_num = meta["canonical_number"]
        bitha_year = years_map[s_name]
        is_madani = bitha_year > MAKKI_END_YEAR
        hijri_year = (bitha_year - MAKKI_END_YEAR) if is_madani else None
        event_id, phase_id = sura_to_event[s_name]
        fr_name, fr_meaning = FRENCH_SURA_NAMES[c_num]
        en_name, en_meaning = ENGLISH_SURA_NAMES[c_num]
        suras_out.append({
            "revelation_order": meta["revelation_order"],
            "canonical_number": c_num,
            "name_ar": s_name,
            "name_fr": fr_name,
            "meaning_fr": fr_meaning,
            "name_en": en_name,
            "meaning_en": en_meaning,
            "period": "madani" if is_madani else "makki",
            "bitha_year": bitha_year,
            "hijri_year": hijri_year,
            "approx_ce": str(609 + bitha_year),
            "phase_id": phase_id,
            "primary_event_id": event_id,
            "ayah_count": meta["ayah_count"],
            "thomon_start": meta["thomon_start"],
            "thomon_end": meta["thomon_end"],
            "mushaf_page_start": meta["mushaf_page_start"],
            "mushaf_page_end": meta["mushaf_page_end"],
            "pwa_url_rev": f"{PWA_BASE_URL}pages/{meta['thomon_start']}.html#s{meta['revelation_order']}-v1",
            "pwa_url_mushaf": f"{PWA_BASE_URL}mushaf.html#s{meta['revelation_order']}-v1",
            "sira_context": sura_contexts[s_name],
        })

    # Build continuous 23-year index (Year 1..23)
    years_index = []
    for y in range(1, 24):
        is_madani = y > MAKKI_END_YEAR
        y_events = [e for e in events_out if e["bitha_year"] == y]
        y_suras = [s for s in suras_out if s["bitha_year"] == y]
        phase_id = y_events[0]["phase_id"] if y_events else next(
            p["phase_id"] for p in PHASES if p["bitha_years"][0] <= y <= p["bitha_years"][1]
        )
        years_index.append({
            "bitha_year": y,
            "hijri_year": (y - MAKKI_END_YEAR) if is_madani else None,
            "approx_ce": str(609 + y),
            "period": "madani" if is_madani else "makki",
            "phase_id": phase_id,
            "event_ids": [e["event_id"] for e in y_events],
            "sura_canonical_numbers": [s["canonical_number"] for s in y_suras],
        })

    return {
        "schema_version": "1.0.0",
        "source_app": "Quran Chrono",
        "pwa_base_url": PWA_BASE_URL,
        "chronology_basis": {
            "sura_order_ar": revelation["order"],
            "methodology_ar": revelation["methodology"],
            "scale": {
                "bitha_year_min": 1,
                "bitha_year_max": 23,
                "makki_years": [1, 13],
                "madani_years": [14, 23],
                "hijri_year_offset": MAKKI_END_YEAR,
                "approx_ce_start": 610,
                "approx_ce_end": 632,
            },
            "hadith_integration_notes": {
                "fr": (
                    "Utilisez `event_id` comme clé étrangère principale pour ancrer un hadith daté à un événement précis "
                    "de la Sîra (tri strict par `chronological_index` 1→38 / `bitha_year` 1→23). "
                    "Pour un hadith sans événement précis, rattachez-le à `bitha_year` ou à une macro-période `phase_id` "
                    "(`makki-1`..`madani-4`). Les champs `key_figures`, `matching_keywords` et `linked_suras` facilitent "
                    "l'alignement automatique avec les recueils (Bukhârî, Muslim, Sîra, Asbâb an-Nuzûl) et les liens directs vers Quran Chrono."
                ),
                "en": (
                    "Use `event_id` as the primary foreign key to anchor a dated hadith to a specific Sirah event "
                    "(strictly sorted by `chronological_index` 1→38 / `bitha_year` 1→23). "
                    "For hadiths without a pinpointed event, fall back to `bitha_year` or a macro `phase_id` "
                    "(`makki-1`..`madani-4`). `key_figures`, `matching_keywords`, and `linked_suras` support automated "
                    "matching against hadith collections and cross-linking back to Quran Chrono."
                ),
            },
        },
        "counts": {
            "phases": len(PHASES),
            "years": len(years_index),
            "sira_events": len(events_out),
            "suras": len(suras_out),
        },
        "phases": PHASES,
        "years_index": years_index,
        "sira_events": events_out,
        "suras": suras_out,
    }


def write_exports(output_dir: Path = EXPORTS_DIR) -> dict:
    """Write JSON, CSV (events + surahs), and Markdown exports to output_dir."""
    payload = build_sira_chronology_payload()
    output_dir.mkdir(parents=True, exist_ok=True)

    # 1. Complete structured JSON
    json_path = output_dir / "sira-chronology.json"
    json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # 2. Flat CSV of chronological Sira events (UTF-8 with BOM for Excel/Sheets)
    events_csv = output_dir / "sira-events.csv"
    with events_csv.open("w", encoding="utf-8-sig", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow([
            "chronological_index",
            "event_id",
            "bitha_year",
            "hijri_year",
            "hijri_relative",
            "approx_ce",
            "month_hijri",
            "period",
            "phase_id",
            "dating_confidence",
            "location_fr",
            "location_ar",
            "title_fr",
            "title_ar",
            "title_en",
            "linked_suras_canonical",
            "linked_suras_revelation_order",
            "linked_suras_ar",
            "linked_suras_fr",
            "key_figures",
            "keywords_fr",
            "keywords_ar",
            "summary_fr",
            "summary_ar",
        ])
        for ev in payload["sira_events"]:
            writer.writerow([
                ev["chronological_index"],
                ev["event_id"],
                ev["bitha_year"],
                "" if ev["hijri_year"] is None else ev["hijri_year"],
                ev["hijri_relative"],
                ev["approx_ce"],
                ev["month_hijri"] or "",
                ev["period"],
                ev["phase_id"],
                ev["dating_confidence"],
                ev["location"]["fr"],
                ev["location"]["ar"],
                ev["title"]["fr"],
                ev["title"]["ar"],
                ev["title"]["en"],
                ";".join(str(s["canonical_number"]) for s in ev["linked_suras"]),
                ";".join(str(s["revelation_order"]) for s in ev["linked_suras"]),
                " · ".join(s["name_ar"] for s in ev["linked_suras"]),
                " · ".join(s["name_fr"] for s in ev["linked_suras"]),
                "; ".join(ev["key_figures"]),
                "; ".join(ev["matching_keywords"]["fr"]),
                "؛ ".join(ev["matching_keywords"]["ar"]),
                ev["summary"]["fr"],
                ev["summary"]["ar"],
            ])

    # 3. Flat CSV of all 114 surahs with chronological & Sira event mappings
    suras_csv = output_dir / "suras-chronology.csv"
    with suras_csv.open("w", encoding="utf-8-sig", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow([
            "revelation_order",
            "canonical_number",
            "bitha_year",
            "hijri_year",
            "approx_ce",
            "period",
            "phase_id",
            "primary_event_id",
            "name_ar",
            "name_fr",
            "meaning_fr",
            "name_en",
            "ayah_count",
            "thomon_start",
            "thomon_end",
            "mushaf_page_start",
            "mushaf_page_end",
            "pwa_url_rev",
            "pwa_url_mushaf",
            "context_fr",
            "context_ar",
        ])
        for s in payload["suras"]:
            writer.writerow([
                s["revelation_order"],
                s["canonical_number"],
                s["bitha_year"],
                "" if s["hijri_year"] is None else s["hijri_year"],
                s["approx_ce"],
                s["period"],
                s["phase_id"],
                s["primary_event_id"],
                s["name_ar"],
                s["name_fr"],
                s["meaning_fr"],
                s["name_en"],
                s["ayah_count"],
                s["thomon_start"],
                s["thomon_end"],
                s["mushaf_page_start"],
                s["mushaf_page_end"],
                s["pwa_url_rev"],
                s["pwa_url_mushaf"],
                s["sira_context"]["fr"],
                s["sira_context"]["ar"],
            ])

    # 4. Human-readable Markdown reference
    md_lines = [
        "# Export Chronologique de la Sîra — Quran Chrono (Ans 1 à 23 de la Bi'tha)",
        "",
        "> Export généré directement depuis les sources de Quran Chrono (`source/quran_morattab.xml`, `source/revelation-years.json`, `source/sura-context.json`) pour servir de colonne vertébrale chronologique au classement des recueils de hadiths prophétiques.",
        "",
        "## Fichiers disponibles",
        "- **`sira-chronology.json`** : schéma complet structuré (AR / FR / EN) — `phases`, `years_index` (23 ans), `sira_events` (38 jalons ordonnés), `suras` (114 sourates avec liens directs vers la PWA).",
        "- **`sira-events.csv`** : table plate des 38 événements de la Sîra (UTF-8 BOM, prêt pour Excel / Pandas / SQLite).",
        "- **`suras-chronology.csv`** : table plate des 114 sourates avec `revelation_order`, `canonical_number`, `bitha_year`, `primary_event_id` et contextes Sîra.",
        "",
        "## Schéma recommandé pour le projet Hadiths chronologiques",
        "- **Clé principale** : `event_id` (ex. `y01-cave-hira`, `y15-battle-badr`, `y19-treaty-hudaybiyah`, `y23-farewell-pilgrimage`).",
        "- **Clé de repli (hadiths non datés à l'événement près)** : `bitha_year` (`1..23`) ou `phase_id` (`makki-1` à `madani-4`).",
        "- **Aide à l'indexation** : chaque événement embarque `key_figures`, `matching_keywords` (AR/FR/EN) et `linked_suras` (pour croiser *Asbâb an-Nuzûl* et liens vers Quran Chrono).",
        "",
        "## Chronologie complète des événements retenus (Bi'tha 1 → 23 · ~610 → 632 EC)",
        "",
        "| # | `event_id` | An Bi'tha | Hégire | ~EC | Mois | Événement Sîra | Sourates liées (Mushaf / Rang) |",
        "| :---: | :--- | :---: | :---: | :---: | :--- | :--- | :--- |",
    ]
    for ev in payload["sira_events"]:
        hijri_str = f"{ev['hijri_year']} H" if ev["hijri_year"] else ev["hijri_relative"]
        month_str = ev["month_hijri"] or "—"
        suras_str = (
            ", ".join(f"{s['name_fr']} ({s['canonical_number']}/#{s['revelation_order']})" for s in ev["linked_suras"])
            if ev["linked_suras"]
            else f"*Jalon pont* (réf. {ev.get('related_suras_canonical', [])})"
        )
        md_lines.append(
            f"| {ev['chronological_index']} | `{ev['event_id']}` | {ev['bitha_year']} | {hijri_str} | "
            f"{ev['approx_ce']} | {month_str} | **{ev['title']['fr']}** | {suras_str} |"
        )
    (output_dir / "sira-chronology.md").write_text("\n".join(md_lines) + "\n", encoding="utf-8")
    return payload


if __name__ == "__main__":
    result = write_exports()
    c = result["counts"]
    print(
        f"Exported Sira chronology to {EXPORTS_DIR}: "
        f"{c['phases']} phases, {c['years']} years, {c['sira_events']} events, {c['suras']} suras."
    )
