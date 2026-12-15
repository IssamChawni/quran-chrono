import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const migration = execFileSync(
  process.env.PYTHON || "python3",
  ["-B", "-c", "from pwa_assets import storage_migration_script; print(storage_migration_script())"],
  { encoding: "utf8" },
);

test("Quran Chrono imports existing settings and reading progress only once", () => {
  const localStorage = {
    "ordered-quran-theme": "dark",
    "ordered-quran-khatma": '{"items":[{"verse":"s1-v1"}]}',
    "ordered-quran-position": '{"page":6}',
    "quran-chrono-theme": "light",
    unrelated: "leave alone",
    getItem(key) { return this[key] ?? null; },
    setItem(key, value) { this[key] = value; },
  };
  runInNewContext(migration, { localStorage });
  assert.equal(localStorage["quran-chrono-theme"], "light");
  assert.equal(localStorage["quran-chrono-position"], '{"page":6}');
  assert.equal(localStorage["quran-chrono-khatma"], localStorage["ordered-quran-khatma"]);
  assert.equal(localStorage["quran-chrono-unrelated"], undefined);
  localStorage["quran-chrono-position"] = undefined;
  runInNewContext(migration, { localStorage });
  assert.equal(localStorage["quran-chrono-position"], undefined);
});

test("Quran Chrono still opens when storage is disabled", () => {
  assert.doesNotThrow(() => runInNewContext(migration, {}));
});
