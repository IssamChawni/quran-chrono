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
from builder.templates_special import cover_page, fatiha_page, khatm_page

__all__ = [
    "contents",
    "cover_page",
    "document",
    "fatiha_page",
    "header",
    "khatm_page",
    "mushaf_reader",
    "reader_page",
    "scroll_reader",
    "sunnah_page",
    "tajweed_guide",
]
