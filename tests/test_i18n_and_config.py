"""Parity and schema tests for i18n locales, shared-config, and extracted JSON datasets."""

import json
from pathlib import Path
import re
import unittest

from builder import config as builder_config
import export_sira_chronology
import translations_data

ROOT = Path(__file__).resolve().parent.parent
LOCALES_DIR = ROOT / "src" / "locales"
SOURCE_DIR = ROOT / "source"


class I18nAndConfigTests(unittest.TestCase):
    def _load_locale(self, lang: str) -> dict:
        return json.loads((LOCALES_DIR / f"{lang}.json").read_text(encoding="utf-8"))

    def test_reader_locales_full_parity(self):
        fr = self._load_locale("fr")["reader"]
        en = self._load_locale("en")["reader"]
        self.assertEqual(set(fr.keys()), set(en.keys()))
        for key, val in fr.items():
            self.assertIsInstance(val, str, f"fr.reader.{key} must be a string")
            self.assertTrue(val.strip(), f"fr.reader.{key} must not be empty")
        for key, val in en.items():
            self.assertIsInstance(val, str, f"en.reader.{key} must be a string")
            self.assertTrue(val.strip(), f"en.reader.{key} must not be empty")

    def test_build_data_i18n_keys_exist_in_fr_and_en(self):
        build_src = "\n".join(
            path.read_text(encoding="utf-8") for path in sorted((ROOT / "builder").glob("*.py"))
        )
        referenced = set(
            re.findall(r'data-i18n(?:-[a-z]+)?="([a-zA-Z0-9_]+)"', build_src)
        )
        self.assertTrue(referenced, "Expected data-i18n attributes in builder/")
        fr_keys = set(self._load_locale("fr")["reader"].keys())
        en_keys = set(self._load_locale("en")["reader"].keys())
        self.assertEqual(referenced - fr_keys, set(), "Missing data-i18n keys in fr.json")
        self.assertEqual(referenced - en_keys, set(), "Missing data-i18n keys in en.json")

    def test_sunnah_locales_full_parity(self):
        ar = self._load_locale("ar")["sunnah"]
        fr = self._load_locale("fr")["sunnah"]
        en = self._load_locale("en")["sunnah"]
        self.assertEqual(set(ar.keys()), set(fr.keys()))
        self.assertEqual(set(ar.keys()), set(en.keys()))
        for nested in ("cert", "types"):
            self.assertEqual(set(ar[nested].keys()), set(fr[nested].keys()))
            self.assertEqual(set(ar[nested].keys()), set(en[nested].keys()))

    def test_shared_config_and_extracted_data(self):
        cfg = json.loads((SOURCE_DIR / "shared-config.json").read_text(encoding="utf-8"))
        self.assertEqual(set(cfg["tajweed_palette"].keys()), set(builder_config.TAJWEED_PALETTE.keys()))
        self.assertEqual(set(cfg["thematic_palette"].keys()), set(builder_config.THEMATIC_PALETTE.keys()))
        self.assertEqual(cfg["storage_keys"], builder_config.STORAGE_KEYS)

        self.assertEqual(len(export_sira_chronology.PHASES), 8)
        self.assertEqual(len(export_sira_chronology.SIRA_EVENTS_SPEC), 38)
        self.assertEqual(len(translations_data.FRENCH_SURA_NAMES), 114)
        self.assertEqual(len(translations_data.ENGLISH_SURA_NAMES), 114)


if __name__ == "__main__":
    unittest.main()
