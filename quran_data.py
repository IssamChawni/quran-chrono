"""Shared XML/URL validation, hashing, and data structures for Quran Chrono."""

from dataclasses import dataclass
from hashlib import sha256
from html import escape
import json
import re
from urllib.parse import urlparse
import xml.etree.ElementTree as ET


UNSAFE_XML_DECL = re.compile(r"<!\s*(DOCTYPE|ENTITY)\b", flags=re.I)


def parse_xml_safely(text: str):
    """Parse XML after rejecting DTD/entity declarations."""
    if UNSAFE_XML_DECL.search(text):
        raise ValueError("XML input must not contain DOCTYPE or ENTITY declarations")
    return ET.fromstring(text)


def extract_notice(text: str) -> str:
    """Extract the leading license comment and verify it cannot break out in HTML5."""
    match = re.search(r"<!--(.*?)-->", text, flags=re.S)
    if match is None:
        raise ValueError("Missing license notice comment in XML source")
    inner = match.group(1)
    if "--!>" in inner or "<!--" in inner or "-->" in inner:
        raise ValueError("Unsafe comment sequence in XML license notice")
    return "\n".join(line.rstrip() for line in match.group(0).splitlines())


def safe_https_url(url: str) -> str:
    """Validate an external https:// URL and return an HTML-escaped string."""
    if not isinstance(url, str):
        raise ValueError(f"Expected URL string, got {type(url).__name__}")
    parsed = urlparse(url)
    if parsed.scheme != "https" or not parsed.netloc:
        raise ValueError(f"External URL must use https:// with a valid host: {url!r}")
    return escape(url, quote=True)


def text_digest(quran) -> str:
    """Deterministic SHA-256 digest of all sura/aya texts and basmalas."""
    text = [
        (sura.attrib["index"], sura.attrib["name"], [
            (aya.attrib["index"], aya.attrib["text"], aya.get("bismillah"))
            for aya in sura.findall("aya")
        ])
        for sura in quran.findall("sura")
    ]
    return sha256(json.dumps(text, ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()


def content_hash(data: bytes, length: int = 8) -> str:
    return sha256(data).hexdigest()[:length]


@dataclass(frozen=True)
class SuraEntry:
    revelation_order: int
    canonical_index: int
    name: str
    verse_count: int
    year: int
    is_madani: bool
    page: int
    anchor: str
