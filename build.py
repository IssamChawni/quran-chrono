"""CLI entry point for the Quran Chrono static site & PWA generator."""

from argparse import ArgumentParser
from pathlib import Path

from builder.site import main as generate_site
from reading_presentation import SCRIPT_LABELS


def main(script: str = "standard", *, dist_dir: Path = None):
    """Build the public reader without requiring the optional Hadith dataset."""
    return generate_site(script, include_hadiths=False, dist_dir=dist_dir)


def _parse_args():
    parser = ArgumentParser()
    parser.add_argument(
        "--reading-script",
        choices=SCRIPT_LABELS,
        default="standard",
        help="Script for the optional reading presentation (default: standard)",
    )
    parser.add_argument(
        "--no-hadith",
        action="store_true",
        help="Compatibility flag. The public edition always excludes Hadiths and Sunnah.",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=None,
        help="Output directory (default: dist)",
    )
    return parser.parse_args()


if __name__ == "__main__":
    cli = _parse_args()
    main(cli.reading_script, dist_dir=cli.out)
