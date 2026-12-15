"""JS and CSS asset bundling via esbuild with injected locales and palettes."""

import json
from pathlib import Path
import subprocess

from builder.config import (
    LAST_REVELATION_YEAR,
    ROOT,
    SHARED_CONFIG,
    TAJWEED_PALETTE,
    THEMATIC_PALETTE,
)


def _bundle_js(entry: Path) -> bytes:
    esbuild_bin = ROOT / "node_modules" / ".bin" / "esbuild"
    cmd = [
        str(esbuild_bin if esbuild_bin.exists() else "esbuild"),
        str(entry),
        "--bundle",
        "--format=iife",
        "--minify",
        "--keep-names",
        "--target=es2020",
    ]
    result = subprocess.run(cmd, check=True, capture_output=True)
    return result.stdout


def build_reader_js_bytes() -> bytes:
    locales = {
        lang: json.loads((ROOT / "src" / "locales" / f"{lang}.json").read_text(encoding="utf-8"))[
            "reader"
        ]
        for lang in ("fr", "en")
    }
    prelude = (
        f"globalThis.__QC_LOCALES__={json.dumps(locales, ensure_ascii=False, separators=(',', ':'))};\n"
        f"globalThis.__QC_CONFIG__={json.dumps(SHARED_CONFIG, ensure_ascii=False, separators=(',', ':'))};\n"
    ).encode("utf-8")
    return prelude + _bundle_js(ROOT / "src" / "reader" / "index.js")


def build_sunnah_js_bytes() -> bytes:
    sunnah_locales = {
        lang: json.loads((ROOT / "src" / "locales" / f"{lang}.json").read_text(encoding="utf-8"))[
            "sunnah"
        ]
        for lang in ("ar", "fr", "en")
    }
    prelude = (
        f"globalThis.__QC_SUNNAH_LOCALES__={json.dumps(sunnah_locales, ensure_ascii=False, separators=(',', ':'))};\n"
    ).encode("utf-8")
    return prelude + _bundle_js(ROOT / "src" / "sunnah.js")


def _bundle_css(entry: Path) -> str:
    esbuild_bin = ROOT / "node_modules" / ".bin" / "esbuild"
    cmd = [
        str(esbuild_bin if esbuild_bin.exists() else "esbuild"),
        str(entry),
        "--bundle",
        "--minify",
        "--external:fonts/*",
        "--external:*.svg",
    ]
    result = subprocess.run(cmd, check=True, capture_output=True)
    return result.stdout.decode("utf-8")


def build_css_bytes() -> bytes:
    css = _bundle_css(ROOT / "src" / "styles" / "index.css")
    colors = "\n".join(
        f":root[data-tajweed-colors] .tajweed-color-{key}{{color:{light}}}"
        f':root[data-theme="dark"][data-tajweed-colors] .tajweed-color-{key}{{color:{dark}}}'
        f":root[data-tajweed-colors] [data-tajweed]::highlight(tajweed-{key}){{color:{light}}}"
        f':root[data-theme="dark"][data-tajweed-colors] [data-tajweed]::highlight(tajweed-{key}){{color:{dark}}}'
        f".tajweed-swatch-{key}{{--swatch:{light}}}"
        f':root[data-theme="dark"] .tajweed-swatch-{key}{{--swatch:{dark}}}'
        for key, _, light, dark in TAJWEED_PALETTE.values()
    )
    themes = "\n".join(
        f".thematic-{key}{{--thematic-paper:{light}}}"
        f':root[data-theme="dark"] .thematic-{key}{{--thematic-paper:{dark}}}'
        for key, (_, light, dark) in THEMATIC_PALETTE.items()
    )
    years_css = "\n".join(
        f'.revelation-progress[data-year="{year}"],.reading-status-bar[data-year="{year}"]{{--revelation-position:{year}}}'
        for year in range(1, LAST_REVELATION_YEAR + 1)
    )
    return (css + colors + "\n" + themes + "\n" + years_css + "\n").encode("utf-8")
