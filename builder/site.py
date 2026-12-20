"""Site build orchestration and atomic dist/ replacement."""

import json
from pathlib import Path
import shutil
import tempfile

from builder.assets import build_css_bytes, build_reader_js_bytes, build_sunnah_js_bytes
from builder.chunks import (
    build_mushaf_chunks,
    build_scroll_chunks,
    build_search_payload,
    build_timeline_payload,
    build_warsh_search_payload,
)
from builder.config import (
    BOOK_TITLE,
    CHUNK_SIZE,
    DIST,
    FAVICON_SVG,
    HAFS_FONT,
    ROOT,
    SOURCE,
    BuildContext,
    compact_json_bytes,
)
from builder.sources import index_quran_pages, load_core_sources
from builder.templates import (
    contents,
    cover_page,
    document,
    fatiha_page,
    khatm_page,
    mushaf_reader,
    reader_page,
    scroll_reader,
    sunnah_page,
    tajweed_guide,
)
from builder.verses import build_verse_cache, thematic_verses, warsh_display_rows
from export_sira_chronology import build_sira_chronology_payload
from hadiths_data import build_hadith_bundles, load_hadiths_source
from pwa_assets import (
    build_manifest,
    build_service_worker,
    render_andalus_ornaments,
    render_app_icon_png,
)
from quran_data import content_hash
from translations_data import TRANSLATION_SPECS, build_translation_chunks, load_translation
from warsh_data import load_warsh, load_warsh_tajweed


def replace_dist_atomically(staging: Path, destination: Path):
    backup = None
    try:
        if destination.exists():
            backup = destination.with_name(f".{destination.name}.old.{staging.name}")
            destination.rename(backup)
        staging.rename(destination)
        if backup and backup.exists():
            shutil.rmtree(backup)
    except Exception:
        if backup and backup.exists() and not destination.exists():
            backup.rename(destination)
        raise


def main(script: str = "standard", include_hadiths: bool = True, dist_dir: Path = None):
    target_dist = Path(dist_dir) if dist_dir is not None else DIST
    quran, presentation, tajweed, edition_tajweed, revelation, notice, reader_notice = (
        load_core_sources(script)
    )
    pages, page_divisions, suras, hizbs, verse_pages = index_quran_pages(
        quran, presentation, revelation
    )

    warsh_rows, warsh_counts, warsh_basmala = load_warsh(SOURCE.parent)
    warsh = warsh_display_rows(warsh_rows, load_warsh_tajweed(SOURCE.parent, suras))
    warsh_search_bytes = compact_json_bytes(
        build_warsh_search_payload(quran, presentation.canonical_numbers, verse_pages, warsh_rows)
    )
    warsh_search_file = f"warsh-search.{content_hash(warsh_search_bytes)}.json"
    theme_data = json.loads((ROOT / "source" / "thematic-passages.json").read_bytes())
    example_name = next(iter(theme_data["suras"]))
    example_page = next(sura.page for sura in suras if sura.name == example_name)
    thematic_map = thematic_verses(quran, theme_data["suras"])

    timeline_bytes = compact_json_bytes(
        build_timeline_payload(quran, theme_data["suras"], verse_pages, warsh_rows)
    )
    search_bytes = compact_json_bytes(build_search_payload(quran, presentation, verse_pages))
    sura_context_raw = json.loads((ROOT / "source" / "sura-context.json").read_bytes())["suras"]
    expected_sura_names = {sura.name for sura in suras}
    if set(sura_context_raw.keys()) != expected_sura_names:
        raise ValueError("source/sura-context.json surah keys must match all 114 surahs")
    for s_name, s_entry in sura_context_raw.items():
        if not all(isinstance(s_entry.get(k), str) and s_entry[k].strip() for k in ("ar", "fr", "en")):
            raise ValueError(f"Missing ar/fr/en Sira context for surah {s_name}")
    sura_context_bytes = compact_json_bytes(sura_context_raw)

    scroll_manifest_file, scroll_manifest_bytes, chunk_files = build_scroll_chunks(
        pages,
        page_divisions,
        suras,
        tajweed,
        edition_tajweed,
        revelation,
        thematic_map,
        presentation,
        warsh,
    )
    (
        mushaf_manifest_file,
        mushaf_manifest_bytes,
        mushaf_chunk_files,
        mushaf_sura_pages,
        mushaf_hizbs,
    ) = build_mushaf_chunks(
        quran,
        verse_pages,
        suras,
        tajweed,
        edition_tajweed,
        revelation,
        thematic_map,
        presentation,
        warsh,
    )
    tr_manifests = {}
    tr_versions = {}
    tr_manifest_blobs = []
    tr_chunk_files = []
    for lang in TRANSLATION_SPECS:
        tr_data = load_translation(ROOT / "source", lang)
        mf_file, mf_bytes, lang_chunks = build_translation_chunks(
            lang, pages, presentation.canonical_numbers, tr_data, CHUNK_SIZE
        )
        tr_manifests[lang] = mf_file
        tr_versions[lang] = tr_data["meta"]["detected_version"]
        tr_manifest_blobs.append((mf_file, mf_bytes))
        tr_chunk_files.extend(lang_chunks)

    css_bytes = build_css_bytes()
    js_bytes = build_reader_js_bytes()
    css_file = f"reader.{content_hash(css_bytes)}.css"
    js_file = f"reader.{content_hash(js_bytes)}.js"
    timeline_file = f"timeline.{content_hash(timeline_bytes)}.json"
    search_file = f"search.{content_hash(search_bytes)}.json"
    sura_context_file = f"sura-context.{content_hash(sura_context_bytes)}.json"

    sira_chronology_payload = build_sira_chronology_payload()
    sira_chronology_bytes = (
        json.dumps(sira_chronology_payload, ensure_ascii=False, indent=2) + "\n"
    ).encode("utf-8")
    if include_hadiths:
        sunnah_js_bytes = build_sunnah_js_bytes()
        sunnah_js_file = f"sunnah.{content_hash(sunnah_js_bytes)}.js"
        hadiths_payload = load_hadiths_source(
            ROOT / "source",
            valid_surah_nums={sura.canonical_index for sura in suras},
            valid_event_ids={ev["event_id"] for ev in sira_chronology_payload["sira_events"]},
        )
        hadiths_manifest_file, hadiths_manifest_bytes, hadith_slice_files = build_hadith_bundles(
            hadiths_payload, sira_chronology_payload, suras
        )
        hadiths_total = hadiths_payload["total"]
    else:
        sunnah_js_bytes = b""
        sunnah_js_file = ""
        hadiths_manifest_file = ""
        hadiths_manifest_bytes = b""
        hadith_slice_files = []
        hadiths_total = 0

    khatm_dua = json.loads((ROOT / "source" / "khatm-dua.json").read_text(encoding="utf-8"))
    khatm_dua_bytes = compact_json_bytes(khatm_dua)
    introduction = json.loads((ROOT / "source" / "introduction.json").read_text(encoding="utf-8"))
    introduction_bytes = compact_json_bytes(introduction)
    plate_images = (
        ("cover-page.jpg", (ROOT / "source" / "images" / "cover-page.jpg").read_bytes()),
        ("fatiha-coufique.jpg", (ROOT / "source" / "images" / "fatiha-coufique.jpg").read_bytes()),
    )

    qalam_sura = next(sura for sura in suras if sura.canonical_index == 68)
    baqara_sura = next(sura for sura in suras if sura.canonical_index == 2)
    showcase_links = {
        "qalam": (qalam_sura.page, qalam_sura.anchor),
        "baqara30": (
            verse_pages[baqara_sura.revelation_order, 30],
            f"#s{baqara_sura.revelation_order}-v30",
        ),
    }

    ctx = BuildContext(
        pages=pages,
        page_divisions=page_divisions,
        suras=suras,
        verse_counts={sura.name: sura.verse_count for sura in suras},
        hizbs=hizbs,
        tajweed=tajweed,
        edition_tajweed=edition_tajweed,
        revelation=revelation,
        thematic_source=theme_data["source"],
        thematic_verses=thematic_map,
        thematic_example=(example_name, example_page),
        presentation=presentation,
        notice=notice,
        reader_notice=reader_notice,
        css_file=css_file,
        js_file=js_file,
        timeline_file=timeline_file,
        scroll_manifest_file=scroll_manifest_file,
        mushaf_manifest_file=mushaf_manifest_file,
        mushaf_sura_pages=mushaf_sura_pages,
        mushaf_hizbs=mushaf_hizbs,
        tr_manifests=tr_manifests,
        tr_versions=tr_versions,
        search_file=search_file,
        sura_context_file=sura_context_file,
        warsh_counts=warsh_counts,
        warsh_basmala=warsh_basmala,
        warsh_search_file=warsh_search_file,
        include_hadiths=include_hadiths,
        hadiths_manifest_file=hadiths_manifest_file,
        sunnah_js_file=sunnah_js_file,
        hadiths_total=hadiths_total,
        verse_html=build_verse_cache(quran, tajweed, edition_tajweed, presentation, warsh),
        showcase_links=showcase_links,
        khatm_dua=khatm_dua,
        introduction=introduction,
    )

    target_dist.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(prefix=".dist-build-", dir=target_dist.parent))
    staging.chmod(0o755)
    try:
        (staging / "pages").mkdir(parents=True, exist_ok=True)
        (staging / "assets" / "fonts").mkdir(parents=True, exist_ok=True)
        (staging / "data").mkdir(parents=True, exist_ok=True)
        if include_hadiths:
            (staging / "data" / "hadiths").mkdir(parents=True, exist_ok=True)

        (staging / "assets" / css_file).write_bytes(css_bytes)
        (staging / "assets" / js_file).write_bytes(js_bytes)
        if include_hadiths:
            (staging / "assets" / sunnah_js_file).write_bytes(sunnah_js_bytes)
        (staging / "assets" / timeline_file).write_bytes(timeline_bytes)
        (staging / "assets" / "favicon.svg").write_text(FAVICON_SVG, encoding="utf-8")
        ornament_assets = render_andalus_ornaments()
        for oname, obytes in ornament_assets.items():
            (staging / "assets" / oname).write_bytes(obytes)
        for img_name, img_bytes in plate_images:
            (staging / "assets" / img_name).write_bytes(img_bytes)
        (staging / "assets" / "icon-192.png").write_bytes(render_app_icon_png(192))
        (staging / "assets" / "icon-512.png").write_bytes(render_app_icon_png(512))
        (staging / "assets" / "icon-512-maskable.png").write_bytes(
            render_app_icon_png(512, maskable=True)
        )
        (staging / "assets" / "apple-touch-icon.png").write_bytes(render_app_icon_png(180))

        (staging / "data" / scroll_manifest_file).write_bytes(scroll_manifest_bytes)
        (staging / "data" / mushaf_manifest_file).write_bytes(mushaf_manifest_bytes)
        for mf_file, mf_bytes in tr_manifest_blobs:
            (staging / "data" / mf_file).write_bytes(mf_bytes)
        (staging / "data" / search_file).write_bytes(search_bytes)
        (staging / "data" / warsh_search_file).write_bytes(warsh_search_bytes)
        (staging / "data" / sura_context_file).write_bytes(sura_context_bytes)
        (staging / "data" / "sira-chronology.json").write_bytes(sira_chronology_bytes)
        if include_hadiths:
            (staging / "data" / hadiths_manifest_file).write_bytes(hadiths_manifest_bytes)
            for fname, cbytes in hadith_slice_files:
                (staging / "data" / fname).write_bytes(cbytes)
        for fname, cbytes in chunk_files:
            (staging / "data" / fname).write_bytes(cbytes)
        for fname, cbytes in mushaf_chunk_files:
            (staging / "data" / fname).write_bytes(cbytes)
        for fname, cbytes in tr_chunk_files:
            (staging / "data" / fname).write_bytes(cbytes)

        fonts_dir = staging / "assets" / "fonts"
        warsh_dir = SOURCE.parent / "warsh"
        hafs_assets = (
            HAFS_FONT,
            "ScheherazadeNew-Bold.woff2",
            "ScheherazadeNew-OFL.txt",
            "README.txt",
        )
        warsh_assets = ("KFGQPC-Warsh-V30.ttf", "FONT-LICENSE.txt", "Quranpedia-LICENSE.md")
        for name in hafs_assets:
            shutil.copyfile(SOURCE.parent / "fonts" / name, fonts_dir / name)
        for name in warsh_assets:
            shutil.copyfile(warsh_dir / name, fonts_dir / name)
        font_assets = hafs_assets + warsh_assets

        shutil.copyfile(warsh_dir / "QUD-LICENSE.txt", staging / "warsh-tajweed-LICENSE.txt")
        for name in ("tajweed-annotations-LICENSE.txt", "tajweed-rules-LICENSE.txt"):
            (staging / name).write_bytes((ROOT / "source" / name).read_bytes())

        for number in pages:
            (staging / "pages" / f"{number}.html").write_text(
                reader_page(ctx, number, "../"), encoding="utf-8"
            )
        (staging / "index.html").write_text(cover_page(ctx), encoding="utf-8")
        (staging / "fatiha.html").write_text(fatiha_page(ctx), encoding="utf-8")
        (staging / "khatm.html").write_text(khatm_page(ctx), encoding="utf-8")
        (staging / "scroll.html").write_text(scroll_reader(ctx), encoding="utf-8")
        (staging / "mushaf.html").write_text(mushaf_reader(ctx), encoding="utf-8")
        (staging / "sommaire.html").write_text(
            document(
                ctx,
                f"الفهرس · {BOOK_TITLE}",
                contents(ctx),
                notice,
                description=f"فهرس سور وأحزاب {BOOK_TITLE} حسب ترتيب النزول وترتيب المصحف.",
            ),
            encoding="utf-8",
        )
        if include_hadiths:
            (staging / "sunnah.html").write_text(
                document(
                    ctx,
                    f"السنة النبوية المرتّبة · {BOOK_TITLE}",
                    sunnah_page(ctx),
                    notice,
                    description=f"استكشاف {ctx.hadiths_total} حديثاً من معالم السنة النبوية مرتّبة على ٤ مراحل تاريخية ومربوطة بسور {BOOK_TITLE}.",
                    extra_js=sunnah_js_file,
                ),
                encoding="utf-8",
            )
        (staging / "tajweed.html").write_text(
            document(
                ctx,
                f"دليل ألوان التجويد · {BOOK_TITLE}",
                tajweed_guide(tajweed["source"], include_hadiths=ctx.include_hadiths),
                notice,
                description=f"دليل ألوان التجويد ومصادر النص في {BOOK_TITLE}.",
            ),
            encoding="utf-8",
        )

        (staging / "manifest.webmanifest").write_bytes(build_manifest(BOOK_TITLE))
        ornament_digest_bytes = b"".join(ornament_assets[k] for k in sorted(ornament_assets))
        tr_manifest_digest = b"".join(mf_bytes for _, mf_bytes in tr_manifest_blobs)
        plate_digest_bytes = b"".join(img_bytes for _, img_bytes in plate_images)
        cache_version = content_hash(
            css_bytes
            + js_bytes
            + sunnah_js_bytes
            + scroll_manifest_bytes
            + mushaf_manifest_bytes
            + tr_manifest_digest
            + search_bytes
            + warsh_search_bytes
            + sura_context_bytes
            + hadiths_manifest_bytes
            + timeline_bytes
            + khatm_dua_bytes
            + introduction_bytes
            + plate_digest_bytes
            + b"".join((fonts_dir / name).read_bytes() for name in font_assets)
            + ornament_digest_bytes
            + (b"hadith" if include_hadiths else b"no-hadith")
        )
        precache_urls = [
            "./index.html",
            "./fatiha.html",
            "./khatm.html",
            "./scroll.html",
            "./mushaf.html",
            "./sommaire.html",
            *(["./sunnah.html"] if include_hadiths else []),
            "./tajweed.html",
            "./manifest.webmanifest",
            f"./assets/{css_file}",
            f"./assets/{js_file}",
            *([f"./assets/{sunnah_js_file}"] if include_hadiths else []),
            "./assets/favicon.svg",
            *[f"./assets/{img_name}" for img_name, _ in plate_images],
            *[f"./assets/{k}" for k in sorted(ornament_assets)],
            *[f"./assets/fonts/{name}" for name in font_assets],
            f"./data/{scroll_manifest_file}",
            f"./data/{mushaf_manifest_file}",
            *([f"./data/{hadiths_manifest_file}"] if include_hadiths else []),
            *[f"./data/{mf_file}" for mf_file, _ in tr_manifest_blobs],
        ]
        offline_urls = (
            [f"./data/{fname}" for fname, _ in chunk_files]
            + [f"./data/{fname}" for fname, _ in mushaf_chunk_files]
            + [f"./data/{fname}" for fname, _ in tr_chunk_files]
            + ([f"./data/{fname}" for fname, _ in hadith_slice_files] if include_hadiths else [])
            + [
                f"./data/{search_file}",
                f"./data/{sura_context_file}",
                "./data/sira-chronology.json",
                f"./assets/{timeline_file}",
            ]
            + [f"./data/{warsh_search_file}"]
            + ["./warsh-tajweed-LICENSE.txt"]
        )
        (staging / "sw.js").write_bytes(
            build_service_worker(f"quran-chrono-{cache_version}", precache_urls, offline_urls)
        )
        replace_dist_atomically(staging, target_dist)
    except Exception:
        if staging.exists():
            shutil.rmtree(staging)
        raise
