"""Validation and build-time static JSON slicing for OrderedHadiths inside Quran Chrono."""

from __future__ import annotations

from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
from typing import Any


VALID_CERTAINTY = {"High", "Medium", "Low"}
VALID_TYPES = {"Marfu_Qawli", "Marfu_Fili", "Hukm_Raf", "Mawquf"}
CERT_RANK = {"High": 0, "Medium": 1, "Low": 2}

PHASE_META = {
    1: {
        "ar": "المرحلة ١ · العهد المكي (التأسيس الروحي والأخلاقي)",
        "fr": "Phase 1 · Période Mecquoise (Fondation spirituelle & éthique)",
        "en": "Phase 1 · Meccan Period (Spiritual & Ethical Foundation)",
        "range_ar": "قبل الهجرة (١–١٣ بعثة)",
        "range_fr": "Avant l'Hégire (Ans 1–13 Bi'tha)",
        "range_en": "Pre-Hijrah (Years 1–13 Bi'tha)",
        "summary_ar": "العقيدة والتوحيد واليوم الآخر والصبر والأخلاق التأسيسية قبل التفصيل التشريعي.",
        "summary_fr": "Foi (Aqîda), au-delà, patience et éthique fondatrice, avant la législation détaillée.",
        "summary_en": "Creed, Hereafter, perseverance, and foundational ethics prior to detailed law.",
    },
    2: {
        "ar": "المرحلة ٢ · المدينة — التأسيس (١–٤ هـ)",
        "fr": "Phase 2 · Médine — Fondation de la communauté (1–4 H)",
        "en": "Phase 2 · Madinah — Community Foundation (1–4 AH)",
        "range_ar": "١–٤ هـ",
        "range_fr": "1–4 H",
        "range_en": "1–4 AH",
        "summary_ar": "الهجرة وبناء المسجد والمؤاخاة، وتشريع الأذان والقبلة والصيام والزكاة، وغزوتا بدر وأحد.",
        "summary_fr": "Hégire, mosquée, fraternisation, piliers pratiques (prière, jeûne, zakat), Badr et Uhud.",
        "summary_en": "Hijrah, mosque, brotherhood, practical pillars (prayer, fasting, zakat), Badr & Uhud.",
    },
    3: {
        "ar": "المرحلة ٣ · المدينة — التوسع والمواجهات (٥–٨ هـ)",
        "fr": "Phase 3 · Médine — Expansion & confrontations majeures (5–8 H)",
        "en": "Phase 3 · Madinah — Expansion & Major Turning Points (5–8 AH)",
        "range_ar": "٥–٨ هـ",
        "range_fr": "5–8 H",
        "range_en": "5–8 AH",
        "summary_ar": "الخندق والحديبية وخيبر وفتح مكة، وكثافة التشريع في المعاملات والأسرة والحدود والتحريم التدريجي.",
        "summary_fr": "Tranchée, Hudaybiyya, Khaybar, Conquête de La Mecque ; haute densité législative.",
        "summary_en": "Trench, Hudaybiyah, Khaybar, Conquest of Makkah; high legislative density.",
    },
    4: {
        "ar": "المرحلة ٤ · المدينة — الاستقرار والوداع (٩–١١ هـ)",
        "fr": "Phase 4 · Médine — Stabilisation & appel universel (9–11 H)",
        "en": "Phase 4 · Madinah — Consolidation & Universal Call (9–11 AH)",
        "range_ar": "٩–١١ هـ",
        "range_fr": "9–11 H",
        "range_en": "9–11 AH",
        "summary_ar": "غزوة تبوك وعام الوفود وتشريع الحج وحجة الوداع والوصايا النبوية الختامية.",
        "summary_fr": "Tabûk, Année des délégations (Wufûd), Pèlerinage d'adieu et testaments finaux.",
        "summary_en": "Tabuk, Year of Delegations, Farewell Pilgrimage, and final prophetic counsels.",
    },
    0: {
        "ar": "عابر للمراحل · الشمائل والأدب والأذكار",
        "fr": "Transversal · Shamâ'il, invocations & éthique intemporelle",
        "en": "Cross-Phase · Shama'il, Supplications & Timeless Ethics",
        "range_ar": "شامل لجميع المراحل",
        "range_fr": "Transversal",
        "range_en": "Cross-Phase",
        "summary_ar": "الشمائل الشريفة والأخلاق والآداب والأذكار العامة غير المرتبطة بحادثة زمنية منفردة.",
        "summary_fr": "Traits physiques et moraux du Prophète ﷺ, invocations et enseignements intemporels.",
        "summary_en": "Prophetic traits (Shama'il), general remembrances, and timeless moral guidance.",
    },
}


def _digest(blob: bytes) -> str:
    return sha256(blob).hexdigest()[:10]


def _json_bytes(obj: Any) -> bytes:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def load_hadiths_source(
    source_dir: Path,
    valid_surah_nums: set[int],
    valid_event_ids: set[str],
) -> dict[str, Any]:
    path = source_dir / "ordered-hadiths.json"
    if not path.is_file():
        raise FileNotFoundError(f"Missing OrderedHadiths source file: {path}")
    data = json.loads(path.read_bytes())
    entries = data.get("entries")
    if not isinstance(entries, list) or not entries:
        raise ValueError("source/ordered-hadiths.json must contain a non-empty 'entries' list")

    seen_ids: set[int] = set()
    for e in entries:
        hid = e.get("id")
        if type(hid) is not int or not (1 <= hid <= 4000):
            raise ValueError(f"Invalid hadith id: {hid!r}")
        if hid in seen_ids:
            raise ValueError(f"Duplicate hadith id in source/ordered-hadiths.json: {hid}")
        seen_ids.add(hid)
        if e.get("cert") not in VALID_CERTAINTY:
            raise ValueError(f"Invalid certainty on hadith #{hid}: {e.get('cert')!r}")
        if e.get("type") not in VALID_TYPES:
            raise ValueError(f"Invalid type on hadith #{hid}: {e.get('type')!r}")
        if e.get("st") not in (0, 1, 2, 3, 4):
            raise ValueError(f"Invalid stage on hadith #{hid}: {e.get('st')!r}")
        if e.get("ev") is not None and e["ev"] not in valid_event_ids:
            raise ValueError(f"Broken sira_event_id FK on hadith #{hid}: {e['ev']!r}")
        for q in ([e["q"]] if e.get("q") else []) + list(e.get("qa", [])):
            if q["s"] not in valid_surah_nums:
                raise ValueError(f"Broken surah FK on hadith #{hid}: {q['s']!r}")
    return data


def _expand_verse_range(v_range: str | None) -> list[int]:
    if not v_range:
        return []
    nums = [int(x) for x in re.findall(r"\d+", v_range)]
    if not nums:
        return []
    if len(nums) == 1:
        return [nums[0]]
    lo, hi = min(nums[0], nums[-1]), max(nums[0], nums[-1])
    if hi - lo <= 12:
        return list(range(lo, hi + 1))
    return [lo]


def _hadith_sort_key(e: dict[str, Any]) -> tuple:
    return (
        CERT_RANK.get(e["cert"], 9),
        e["evi"] if e.get("evi") is not None else 999,
        e["id"],
    )


def build_hadith_bundles(
    hadiths_payload: dict[str, Any],
    sira_payload: dict[str, Any],
    suras: list[Any],
) -> tuple[str, bytes, list[tuple[str, bytes]]]:
    """
    Build content-hashed static JSON slices under dist/data/hadiths/ plus a compact manifest.
    Returns (manifest_filename, manifest_bytes, [(relative_path_under_data, bytes), ...]).
    """
    entries: list[dict[str, Any]] = hadiths_payload["entries"]
    sira_suras_by_canon = {s["canonical_number"]: s for s in sira_payload["suras"]}
    sura_entry_by_canon = {s.canonical_index: s for s in suras}

    by_stage: dict[int, list[dict[str, Any]]] = defaultdict(list)
    by_surah_direct: dict[int, list[dict[str, Any]]] = defaultdict(list)
    by_event: dict[str, list[dict[str, Any]]] = defaultdict(list)

    cert_totals = {"High": 0, "Medium": 0, "Low": 0}
    graduality_count = 0

    for e in entries:
        by_stage[e["st"]].append(e)
        cert_totals[e["cert"]] += 1
        if e.get("inc") is not None or ("nasikh" in e.get("aud", {})):
            graduality_count += 1

        linked_surahs: set[int] = set()
        if e.get("q"):
            linked_surahs.add(e["q"]["s"])
        for qa in e.get("qa", []):
            linked_surahs.add(qa["s"])
        for s_num in linked_surahs:
            by_surah_direct[s_num].append(e)

        if e.get("ev"):
            by_event[e["ev"]].append(e)

    slice_files: list[tuple[str, bytes]] = []

    # 1. Phase slices (phase-1..4 + phase-0) for sunnah.html
    phases_manifest: dict[str, Any] = {}
    for st in (1, 2, 3, 4, 0):
        st_entries = sorted(by_stage[st], key=_hadith_sort_key)
        blob = _json_bytes({"stage": st, "entries": st_entries})
        rel_name = f"hadiths/phase-{st}.{_digest(blob)}.json"
        slice_files.append((rel_name, blob))
        phases_manifest[str(st)] = {
            "file": rel_name,
            "total": len(st_entries),
            "high": sum(1 for x in st_entries if x["cert"] == "High"),
            "medium": sum(1 for x in st_entries if x["cert"] == "Medium"),
            "low": sum(1 for x in st_entries if x["cert"] == "Low"),
            **PHASE_META[st],
        }

    # 2. Per-surah lightweight slices for the contextual drawer in Quran Chrono
    suras_manifest: dict[str, Any] = {}
    for canon, s_entry in sura_entry_by_canon.items():
        sira_s = sira_suras_by_canon[canon]
        primary_ev = sira_s["primary_event_id"]

        direct_list = sorted(by_surah_direct.get(canon, []), key=_hadith_sort_key)
        direct_ids = {x["id"] for x in direct_list}
        verse_set: set[int] = set()
        for h in direct_list:
            for q in ([h["q"]] if h.get("q") else []) + list(h.get("qa", [])):
                if q["s"] == canon and q.get("v"):
                    verse_set.update(_expand_verse_range(q["v"]))
        event_list = sorted(
            [x for x in by_event.get(primary_ev, []) if x["id"] not in direct_ids],
            key=_hadith_sort_key,
        )[:30]

        if not direct_list and not event_list:
            continue

        blob = _json_bytes({
            "surah": s_entry.name,
            "canonical": canon,
            "revelation_order": s_entry.revelation_order,
            "primary_event_id": primary_ev,
            "direct": direct_list,
            "event": event_list,
        })
        rel_name = f"hadiths/sura-{canon:03d}.{_digest(blob)}.json"
        slice_files.append((rel_name, blob))
        suras_manifest[s_entry.name] = {
            "canonical": canon,
            "rev": s_entry.revelation_order,
            "page": s_entry.page,
            "anchor": s_entry.anchor,
            "ev": primary_ev,
            "direct": len(direct_list),
            "event": len(event_list),
            "total": len(direct_list) + len(event_list),
            "high": sum(1 for x in direct_list + event_list if x["cert"] == "High"),
            "verses": sorted(verse_set),
            "file": rel_name,
        }

    # 3. Event counts index (for the unified Sira timeline in sunnah.html)
    events_manifest: dict[str, Any] = {}
    for ev in sira_payload["sira_events"]:
        ev_id = ev["event_id"]
        ev_list = by_event.get(ev_id, [])
        events_manifest[ev_id] = {
            "total": len(ev_list),
            "high": sum(1 for x in ev_list if x["cert"] == "High"),
            "medium": sum(1 for x in ev_list if x["cert"] == "Medium"),
            "low": sum(1 for x in ev_list if x["cert"] == "Low"),
        }

    manifest_obj = {
        "schema_version": hadiths_payload["schema_version"],
        "corpus": {
            "ar": hadiths_payload["corpus_ar"],
            "fr": hadiths_payload["corpus_fr"],
            "en": hadiths_payload["corpus_en"],
        },
        "control_sources": hadiths_payload["control_sources"],
        "total": len(entries),
        "cert_totals": cert_totals,
        "graduality_count": graduality_count,
        "phases": phases_manifest,
        "suras": suras_manifest,
        "events": events_manifest,
    }
    manifest_bytes = _json_bytes(manifest_obj)
    manifest_file = f"hadiths-manifest.{_digest(manifest_bytes)}.json"
    return manifest_file, manifest_bytes, slice_files
