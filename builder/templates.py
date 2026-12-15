"""Public facade for HTML templates."""

from builder.templates_pages import (
    contents,
    mushaf_reader,
    reader_page,
    scroll_reader,
    sunnah_page,
    tajweed_guide,
)
from builder.templates_shell import document, header

__all__ = [
    "contents",
    "document",
    "header",
    "mushaf_reader",
    "reader_page",
    "scroll_reader",
    "sunnah_page",
    "tajweed_guide",
]
