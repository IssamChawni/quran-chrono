"""Build the public edition once per test run, independent of the local dist/."""

import atexit
from functools import lru_cache
from pathlib import Path
import tempfile

import build


@lru_cache(maxsize=1)
def get_no_hadith_dist() -> Path:
    """Exercise the default public build in an isolated output directory."""
    temporary = tempfile.TemporaryDirectory(prefix="quran-chrono-test-no-hadith-")
    atexit.register(temporary.cleanup)
    out_dir = Path(temporary.name) / "dist"
    build.main(dist_dir=out_dir)
    return out_dir
