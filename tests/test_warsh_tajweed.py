"""Warsh alignment and integrity checks, without installing the optional phonemizer."""

from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import prepare_warsh_tajweed as generator
import warsh_data
from builder.verses import warsh_display_rows


SOURCE = Path(__file__).resolve().parents[1] / "source"
DATA = SOURCE / "warsh" / "tajweed.json"


class WarshTajweedTests(unittest.TestCase):
    def test_edition_and_all_groups(self):
        suras = [SimpleNamespace(canonical_index=i, revelation_order=i) for i in range(1, 115)]
        annotations = warsh_data.load_warsh_tajweed(SOURCE, suras)
        self.assertEqual(len(annotations), 6214)
        counts = Counter(group for runs in annotations.values() for _, _, group in runs)
        self.assertEqual(set(counts), set(generator.GROUPS))
        self.assertEqual(counts, json.loads(DATA.read_bytes())["stats"]["runs"])
        # Naql on the lam in the Warsh opening of Al-Falaq.
        self.assertIn([2, 4, "special"], annotations[113, 1])

    def test_source_mismatch_fails_even_after_repinning(self):
        original = Path.read_bytes
        data = json.loads(DATA.read_bytes())
        data["textSha256"] = "0" * 64
        raw = json.dumps(data).encode()
        with patch.object(Path, "read_bytes", lambda p: raw if p == DATA else original(p)), \
                patch.object(warsh_data, "TAJWEED_SHA256", sha256(raw).hexdigest()):
            with self.assertRaisesRegex(ValueError, "edition mismatch"):
                warsh_data.load_warsh_tajweed(SOURCE, [])

    def test_rejects_split_marks_overlaps_and_invalid_bounds(self):
        for runs in ([[0, 1, "madd"]], [[0, 2, "madd"], [0, 4, "weight"]],
                     [[0, 6, "madd"]], [[0, 5, "madd"]], [[-1, 2, "madd"]],
                     [[0, 0, "madd"]], [[0, 8, "madd"]]):
            with self.subTest(runs=runs), self.assertRaisesRegex(ValueError, "range"):
                warsh_data.validate_tajweed_runs("test", "قُلَ ا", runs)
        warsh_data.validate_tajweed_runs("test", "قُلَ\u08cc", [[2, 4, "special"]])

    def test_rejects_range_crossing_a_fragment_boundary(self):
        rows = {(1, 1): [[1, "قُلَ ", False]], (1, 2): [[1, "ا", True]]}
        with self.assertRaisesRegex(ValueError, "range"):
            warsh_display_rows(rows, {(1, 1): [[2, 6, "special"]]})

    def test_projects_whole_letters_and_rejects_changed_spelling(self):
        stats = {"runs": Counter(), "skipped": Counter()}
        self.assertEqual(generator.project("test", "قُلَ ا", "قُلَ  ا", [("naql", [(3, 4)])], stats),
                         [[2, 4, "special"]])
        with self.assertRaisesRegex(ValueError, "Unmatched"):
            generator.project("test", "قُلَ ا", "قُلَ ب", [], stats)
