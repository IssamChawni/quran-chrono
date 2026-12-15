from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import unittest
from unittest.mock import patch

import warsh_data


SOURCE = Path(__file__).resolve().parents[1] / "source"
TABLE = SOURCE / "warsh" / "synchronisation-hafs-warsh.json"


class WarshDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows, cls.counts, cls.basmala = warsh_data.load_warsh(SOURCE)
        cls.edition = json.loads((SOURCE / "warsh" / "warsh-nafi.json").read_bytes())
        cls.table = json.loads(TABLE.read_bytes())

    def test_exact_reconstruction_in_both_reading_orders(self):
        self.assertEqual(len(self.rows), 6236)
        self.assertEqual(len(self.counts), 114)
        self.assertEqual(sum(self.counts.values()), 6214)
        canonical = {i: int(self.table["byHafs"][f"{i}:1"]["anchor"][1:].split("-")[0])
                     for i in range(1, 115)}
        texts = {(canonical[s["id"]], a["number"]): a["text"] for s in self.edition["surahs"]
                 for a in s["ayahs"]}
        keys_by_rank = defaultdict(list)
        for key in sorted(self.rows):
            keys_by_rank[key[0]].append(key)
        for ranks in (range(1, 115), canonical.values()):
            rebuilt = defaultdict(str)
            for rank in ranks:
                numbers = []
                for key in keys_by_rank[rank]:
                    for n, fragment, ends in self.rows[key]:
                        if n:
                            rebuilt[rank, n] += fragment
                            if ends:
                                numbers.append(n)
                self.assertEqual(numbers, list(range(1, self.counts[rank] + 1)))
            self.assertEqual(dict(rebuilt), texts)

    def test_fatiha_separate_opening_and_two_numbers_on_one_anchor(self):
        self.assertEqual(self.basmala, self.edition["bismillah"])
        self.assertEqual(self.rows[5, 1], [[0, self.basmala, False]])
        self.assertEqual(self.rows[5, 2], [[1, self.edition["surahs"][0]["ayahs"][0]["text"], True]])
        self.assertEqual([(n, end) for n, _, end in self.rows[5, 7]], [(6, True), (7, True)])

    def test_crossings_and_interleaved_references(self):
        for rank, h, number in [(92, 45, 44), (39, 30, 28), (45, 88, 86),
                                (102, 37, 36), (102, 44, 42)]:
            before, after = self.rows[rank, h - 1][-1], self.rows[rank, h][0]
            self.assertEqual((before[0], before[2]), (number, False))
            self.assertEqual((after[0], after[2]), (number, True))
            self.assertTrue(before[1][-1].isspace())
            self.assertFalse(after[1][0].isspace())
        self.assertEqual([(n, end) for n, _, end in self.rows[52, 82]], [(81, True), (82, False)])
        self.assertEqual([(n, end) for n, _, end in self.rows[46, 50]], [(52, True), (53, True)])

    def test_rejects_modified_inputs(self):
        original = Path.read_bytes
        for name in (TABLE.name, "warsh-nafi.json", "KFGQPC-Warsh-V30.ttf",
                     "quran-data.xml", "quran_morattab.xml"):
            def corrupted(path):
                return original(path) + (b" " if path.name == name else b"")

            with self.subTest(name=name), patch.object(Path, "read_bytes", corrupted):
                with self.assertRaisesRegex(ValueError, name):
                    warsh_data.load_warsh(SOURCE)

    def test_even_a_repinned_table_cannot_drop_a_character(self):
        table = json.loads(TABLE.read_bytes())
        table["byHafs"]["7:30"]["warsh"][0]["start"] += 1
        data = json.dumps(table).encode()
        original = Path.read_bytes
        with patch.object(Path, "read_bytes", lambda p: data if p == TABLE else original(p)), \
                patch.object(warsh_data, "TABLE_SHA256", sha256(data).hexdigest()):
            with self.assertRaisesRegex(ValueError, "interval at Hafs 7:30"):
                warsh_data.load_warsh(SOURCE)
