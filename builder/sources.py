"""Source loading and validation helpers for the site build."""

import json

from builder.config import (
    LAST_REVELATION_YEAR,
    MAKKI_END_YEAR,
    ROOT,
    SOURCE,
    revelation_year,
)
from quran_data import SuraEntry, extract_notice, parse_xml_safely, text_digest
from reading_presentation import edition_file, load_presentation


def index_quran_pages(quran, presentation, revelation):
    pages = {}
    page_divisions = {}
    suras = []
    hizbs = []
    verse_pages = {}
    current_hizb = ""
    current_division = ""
    for sura in quran.findall("sura"):
        sura_number = int(sura.attrib["index"])
        if not 1 <= sura_number <= 114:
            raise ValueError(f"Invalid sura index: {sura.attrib['index']!r}")
        sura_name = sura.attrib["name"]
        verses = sura.findall("aya")
        for offset, verse in enumerate(verses):
            verse_number = int(verse.attrib["index"])
            if verse_number < 1:
                raise ValueError(f"Invalid verse index: {verse.attrib['index']!r}")
            if (marker := verse.find("tomon")) is not None:
                page = int(marker.attrib["index"].rsplit(" ", 1)[-1])
                if page != len(pages) + 1:
                    raise ValueError(f"Unexpected Thomon number: {page}")
                pages[page] = []
            pages[page].append((sura.attrib, verse))
            verse_pages[sura_number, verse_number] = page
            anchor = f"#s{sura_number}-v{verse_number}"
            if offset == 0:
                sura_year = revelation_year(sura_name, revelation)
                suras.append(
                    SuraEntry(
                        revelation_order=sura_number,
                        canonical_index=presentation.canonical_numbers[sura_name],
                        name=sura_name,
                        verse_count=len(verses),
                        year=sura_year,
                        is_madani=sura_year > MAKKI_END_YEAR,
                        page=page,
                        anchor=anchor,
                    )
                )
            if (hizb := verse.find("hizb")) is not None:
                current_hizb = hizb.attrib["index"].strip()
                current_division = current_hizb
                hizbs.append((current_hizb, page, anchor))
            if (nisf := verse.find("nisf")) is not None:
                current_division = nisf.attrib["index"].strip()
            if (rubu := verse.find("rubu")) is not None:
                current_division = rubu.attrib["index"].strip()
            if page not in page_divisions:
                page_divisions[page] = (current_hizb, current_division)

    if len(pages) != 480 or sum(map(len, pages.values())) != 6236:
        raise ValueError("Unexpected verse or Thomon count")
    if len(page_divisions) != 480 or any(not h or not d for h, d in page_divisions.values()):
        raise ValueError("Missing Hizb or division metadata for one or more Thomons")
    return pages, page_divisions, suras, hizbs, verse_pages


def load_core_sources(script: str):
    source = SOURCE.read_text(encoding="utf-8")
    if max(source) > "\uffff":
        raise ValueError("Tajwid annotation offsets require UTF-16 conversion for non-BMP characters")
    quran = parse_xml_safely(source)
    edition_text = edition_file(SOURCE.parent, script).read_text(encoding="utf-8")
    edition = parse_xml_safely(edition_text)
    presentation = load_presentation(SOURCE.parent, script, edition, quran)

    tajweed = json.loads((ROOT / "source" / "tajweed-simple.json").read_bytes())
    if text_digest(quran) != tajweed["textSha256"]:
        raise ValueError("Regenerate the Tajwid positions after an edit to the verse text or IDs")
    edition_tajweed = json.loads((ROOT / "source" / f"tajweed-{script}.json").read_bytes())
    if text_digest(edition) != edition_tajweed["textSha256"]:
        raise ValueError(f"Regenerate tajweed-{script}.json after an edit to the reading edition")

    revelation = json.loads((ROOT / "source" / "revelation-years.json").read_bytes())
    names = {sura.attrib["name"] for sura in quran.findall("sura")}
    if revelation["years"].keys() != names:
        raise ValueError("The revelation years must match the sourates in the reader")
    if any(
        type(year) is not int or not 1 <= year <= LAST_REVELATION_YEAR
        for year in revelation["years"].values()
    ):
        raise ValueError(f"The revelation years must be integers from 1 to {LAST_REVELATION_YEAR}")

    notice = extract_notice(source)
    reader_notice = notice + "\n" + presentation.notice
    return quran, presentation, tajweed, edition_tajweed, revelation, notice, reader_notice
