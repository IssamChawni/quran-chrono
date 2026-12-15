"""HTML components for reading leaves, status bars, controls, and overlays."""

from html import escape
from itertools import groupby

from builder.config import (
    DIVISION_TAGS,
    LAST_REVELATION_YEAR,
    MAKKI_END_YEAR,
    SAJDA_MARK,
    BuildContext,
    revelation_year,
)
from builder.templates_shell import division_node_html
from builder.verses import reading_variant


def reading_passage(paragraph, labels, basmala, tajweed: dict, edition_tajweed: dict = None) -> str:
    has_sajda = any(kind == "sajda" for kind, _ in labels)
    shared_rail = bool(labels and paragraph[0][0])
    parts = []
    for topic, verses in groupby(paragraph, key=lambda verse: verse[0]):
        text = " ".join(html for _, html in verses)
        if topic:
            theme, title = topic
            title_words = " ".join(f"<span>{escape(word)}</span>" for word in title.split())
            rail_markers = (
                "".join(division_node_html("span", kind, label) for kind, label in labels)
                if shared_rail and not parts
                else ""
            )
            text = (
                f'<span class="thematic-passage thematic-{theme}">'
                f'<span class="thematic-rail">{rail_markers}<span class="thematic-title">{title_words}</span></span>'
                f'<span class="thematic-text"><span class="easy-topic-heading" aria-hidden="true">{escape(title)}</span>{text}</span></span>'
            )
        parts.append(text)
    text = '<p class="verses">' + " ".join(parts) + "</p>"
    if basmala:
        original_text, shown = basmala
        original = reading_variant("reading-original", original_text, tajweed["basmalas"][original_text])
        ed_b_spans = edition_tajweed["basmalas"].get(shown, ()) if edition_tajweed else ()
        edition = reading_variant("reading-edition", shown, ed_b_spans)
        text = f'<p class="basmala">{original}{edition}</p>' + text
    if not labels:
        return text
    markers = "".join(division_node_html("p", kind, label) for kind, label in labels)
    extra = (" shared-thematic-rail" if shared_rail else "") + (" marked-sajda" if has_sajda else "")
    return f'<div class="marked-passage{extra}"><div class="division-rail">{markers}</div><div>{text}</div></div>'


def revelation_period_text(year: int) -> str:
    if year > MAKKI_END_YEAR:
        return f"مدنية · {year - MAKKI_END_YEAR} هـ"
    return "مكية"


def revelation_label(name: str, revelation: dict) -> str:
    year = revelation_year(name, revelation)
    if year > MAKKI_END_YEAR:
        hijri = year - MAKKI_END_YEAR
        label = (
            f'مدنية · نحو السنة <bdi dir="ltr">{year}</bdi> للبعثة '
            f'(<bdi>{hijri}</bdi> هـ)'
        )
    else:
        label = f'مكية · نحو السنة <bdi dir="ltr">{year}</bdi> للبعثة'
    return f'<p class="revelation-year">{label}</p>'


def revelation_progress(year: int, prefix: str = "") -> str:
    total = LAST_REVELATION_YEAR
    period = revelation_period_text(year)
    valuetext = (
        f"مدنية · نحو السنة {year} من {total} ({year - MAKKI_END_YEAR} هـ)"
        if year > MAKKI_END_YEAR
        else f"مكية · نحو السنة {year} من {total}"
    )
    return f'''<div class="revelation-progress" data-revelation-progress data-year="{year}" role="progressbar" aria-label="تقدير زمن نزول السورة"
    aria-valuemin="0" aria-valuemax="{total}" aria-valuenow="{year}" aria-valuetext="{valuetext}">
    <div class="revelation-progress-caption">
      <span><span data-rev-prefix>تقدير نزول السورة</span> (<span data-revelation-period>{period}</span>) <a class="revelation-info" data-rev-info href="{prefix}sommaire.html#revelation-years" aria-label="توضيح تقدير سنوات النزول">؟</a></span>
      <bdi dir="ltr">~{year} / {total}</bdi>
    </div>
    <div class="revelation-progress-track"></div>
  </div>'''


def sura_cartouche_heading(
    tag: str,
    name: str,
    year: int,
    verse_count: int,
    revelation: dict,
    title_id: str = "",
    header_class: str = "leaf-heading revelation-heading sura-cartouche",
) -> str:
    id_attr = f' id="{title_id}"' if title_id else ""
    title_cls = "leaf-title" if tag == "h1" else "sura-title"
    is_madani = year > MAKKI_END_YEAR
    period_word = "مدنية" if is_madani else "مكية"
    period_val = f"{year - MAKKI_END_YEAR} هـ" if is_madani else f"~{year}"
    return (
        f'<header class="{header_class}">'
        f'<div class="sura-cartouche-bar">'
        f'<span class="sura-medallion">'
        f'<span class="sura-medallion-label">آياتها</span>'
        f'<bdi class="sura-medallion-val">{verse_count}</bdi>'
        f"</span>"
        f'<{tag} class="{title_cls}"{id_attr}>سورة {escape(name)}</{tag}>'
        f'<span class="sura-medallion">'
        f'<span class="sura-medallion-label">{period_word}</span>'
        f'<bdi class="sura-medallion-val" dir="ltr">{period_val}</bdi>'
        f"</span>"
        f"</div>"
        f"{revelation_label(name, revelation)}"
        f'<details class="sura-context" data-sura-context="{escape(name, quote=True)}" hidden>'
        f'<summary data-i18n="sura_context_btn">سياق النزول والسيرة</summary>'
        f'<p class="sura-context-body" data-sura-context-body></p>'
        f"</details>"
        f"</header>"
    )


def reading_sections(ctx: BuildContext, entries, heading: str) -> str:
    blocks = []
    groups = groupby(entries, lambda item: item[0]["index"])
    for position, (sura_index, group) in enumerate(groups):
        sura_number = int(sura_index)
        items = list(group)
        sura, first_verse = items[0]
        _, last_verse = items[-1]
        sura_name = escape(sura["name"])
        topics = ctx.thematic_verses.get(sura["name"], {})
        year = revelation_year(sura["name"], ctx.revelation)
        verse_total = ctx.verse_counts[sura["name"]]
        opens_here = first_verse.get("index") == "1"
        closes_here = int(last_verse.attrib["index"]) == verse_total
        wall_cls = "sura sura-wall"
        if opens_here:
            wall_cls += " sura-opens"
        if closes_here:
            wall_cls += " sura-closes"
        if not opens_here and not closes_here:
            wall_cls += " sura-mid"
        if position and opens_here:
            title = sura_cartouche_heading(
                heading,
                sura["name"],
                year,
                verse_total,
                ctx.revelation,
                header_class="sura-heading revelation-heading sura-cartouche",
            )
        else:
            title = f'<{heading} class="sura-title">سورة {sura_name}</{heading}>'
        blocks.append(
            f'<section class="{wall_cls}" data-revelation-order="{sura_number}" data-revelation-year="{year}" aria-label="سورة {sura_name}">{title}'
        )
        paragraph = []
        passage_labels = []
        passage_basmala = None
        for _, verse in items:
            labels = [
                (tag, verse.find(tag).attrib["index"].strip())
                for tag in DIVISION_TAGS
                if verse.find(tag) is not None
            ]
            if SAJDA_MARK in verse.attrib["text"]:
                labels.append(("sajda", ""))
            basmala = verse.get("bismillah")
            verse_number = int(verse.attrib["index"])
            if paragraph and (labels or basmala):
                blocks.append(
                    reading_passage(
                        paragraph, passage_labels, passage_basmala, ctx.tajweed, ctx.edition_tajweed
                    )
                )
                paragraph.clear()
            if not paragraph:
                passage_labels = labels
                passage_basmala = (
                    (basmala, ctx.presentation.basmalas[sura["name"], verse_number])
                    if basmala
                    else None
                )
            paragraph.append((topics.get(verse_number), ctx.verse_html[sura_number, verse_number]))
        if paragraph:
            blocks.append(
                reading_passage(
                    paragraph, passage_labels, passage_basmala, ctx.tajweed, ctx.edition_tajweed
                )
            )
        if closes_here:
            blocks.append(
                f'<p class="sura-close-seal" data-sura-close="{sura_name}" aria-hidden="true">'
                f'<span class="sura-close-diamond">◆</span>'
                f'<span class="sura-close-label">تمّت سورة {sura_name}</span>'
                f'<span class="sura-close-diamond">◆</span>'
                f"</p>"
            )
        blocks.append("</section>")
    return "\n".join(blocks)


def abbrev_revelation_date(year: int) -> str:
    if year > MAKKI_END_YEAR:
        return f"مدنية {year - MAKKI_END_YEAR} هـ"
    return f"مكية ~{year}"


def reading_status_bar(
    sura_name: str,
    division: str,
    number: int,
    total: int,
    prefix: str = "",
    continuous: bool = False,
    year: int = 0,
    sura_order: int = 0,
    autoscroll: bool = False,
) -> str:
    index = prefix + ("sommaire.html?mode=scroll" if continuous else "sommaire.html")
    year_attr = f' data-year="{year}"' if 1 <= year <= LAST_REVELATION_YEAR else ""
    if 1 <= sura_order <= 114:
        date_html = (
            f'<span class="status-sura-date">{abbrev_revelation_date(year)}</span>'
            if 1 <= year <= LAST_REVELATION_YEAR
            else ""
        )
        sura_html = (
            f'<span class="status-sura-order"><bdi>{sura_order}</bdi></span>'
            f'<span class="status-sura-name">سورة {escape(sura_name)}</span>'
            f"{date_html}"
        )
    else:
        sura_html = f"سورة {escape(sura_name)}"
    play_btn = (
        '\n    <button type="button" class="status-autoscroll-btn" data-autoscroll-start '
        'aria-label="بدء التمرير التلقائي" data-i18n-aria="aria_autoscroll_start" '
        'title="تمرير تلقائي" hidden>'
        '<svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">'
        '<path d="M4.2 2.8a1 1 0 0 1 1.5-.86l8.1 5.2a1 1 0 0 1 0 1.72l-8.1 5.2a1 1 0 0 1-1.5-.86V2.8z" fill="currentColor"/>'
        "</svg></button>"
        if autoscroll
        else ""
    )
    return f'''<div class="reading-status-bar" data-reading-status{year_attr} role="region" aria-label="موضع القراءة الحالي" data-i18n-aria="aria_reading_status">
  <span class="status-start">
    <button type="button" class="status-menu-btn" data-header-toggle aria-expanded="true" aria-label="إظهار الفهرس وإعدادات القراءة" data-i18n-aria="aria_header_toggle" title="الفهرس وإعدادات القراءة" hidden>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3.5h12M2 8h12M2 12.5h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
    </button>
    <span class="status-sura" data-status-sura>{sura_html}</span>
  </span>
  <a class="status-page" href="{index}" data-status-page aria-label="الصفحة {number} من {total}، الفهرس"><bdi>{number} / {total}</bdi></a>
  <span class="status-end"><span class="status-hizb" data-status-hizb>{escape(division)}</span>{play_btn}</span>
  <progress class="status-progress" data-status-progress value="{number}" max="{total}" aria-hidden="true"></progress>
</div>'''


def reading_leaf(ctx: BuildContext, number: int, entries, prefix: str = "") -> str:
    sura, first_verse = entries[0]
    last_sura, last_verse = entries[-1]
    title = escape(sura["name"])
    sura_order = int(sura["index"])
    hizb_label, div_label = ctx.page_divisions[number]
    opens_sura = first_verse.get("index") == "1"
    closes_last = int(last_verse.attrib["index"]) == ctx.verse_counts[last_sura["name"]]
    has_themes = any(
        int(verse.attrib["index"]) in ctx.thematic_verses.get(sura["name"], {})
        for sura, verse in entries
    )
    has_sajda = any(SAJDA_MARK in verse.attrib["text"] for _, verse in entries)
    thematic_class = (
        (" leaf-with-themes" if has_themes else "")
        + (" leaf-with-sajda" if has_sajda else "")
        + (" leaf-wall-continues-top" if not opens_sura else "")
        + (" leaf-wall-continues-bottom" if not closes_last else "")
    )
    year = revelation_year(sura["name"], ctx.revelation)
    if opens_sura:
        heading_html = sura_cartouche_heading(
            "h1",
            sura["name"],
            year,
            ctx.verse_counts[sura["name"]],
            ctx.revelation,
            title_id="page-title",
            header_class="leaf-heading revelation-heading sura-cartouche",
        )
    else:
        heading_html = (
            f'<header class="leaf-heading"><h1 class="leaf-title" id="page-title">سورة {title}</h1></header>'
        )
    return f'''<article class="leaf{thematic_class}" dir="rtl" lang="ar" id="thomon-{number}" data-thomon="{number}" data-sura="{title}" data-sura-order="{sura_order}" data-revelation-year="{year}" data-hizb="{escape(hizb_label)}" data-division="{escape(div_label)}" aria-labelledby="page-title">
  {revelation_progress(year, prefix)}
  {heading_html}
  {reading_sections(ctx, entries, "h2")}
  <p class="folio"><span class="folio-flourish" aria-hidden="true"></span><bdi class="folio-number">{number}</bdi><span class="folio-flourish" aria-hidden="true"></span></p>
</article>'''


def reading_controls(
    number: int, total: int, prefix: str = "", continuous: bool = False, autoscroll: bool = False
) -> str:
    index = prefix + ("sommaire.html?mode=scroll" if continuous else "sommaire.html")
    autoscroll_btn = (
        '\n  <button class="reading-toggle autoscroll-toggle" type="button" data-autoscroll-start '
        'data-i18n="autoscroll_btn" hidden>تمرير تلقائي</button>'
        if autoscroll
        else ""
    )
    return f'''<div class="reader-controls">
  <a class="page-position" href="{index}" aria-label="الصفحة {number} من {total}، الفهرس" data-progress><bdi>{number} / {total}</bdi></a>
  <select class="reading-select" data-tr-select aria-label="الترجمة / Traduction / Translation" hidden>
    <option value="off">عربي</option>
    <option value="fr:bilingual">FR + عربي</option>
    <option value="fr:only">Français</option>
    <option value="en:bilingual">EN + عربي</option>
    <option value="en:only">English</option>
  </select>
  <button class="reading-toggle display-toggle" type="button" aria-pressed="false" data-thematic-toggle data-i18n="toggle_thematic" hidden>الموضوعات</button>
  <button class="reading-toggle display-toggle" type="button" aria-pressed="false" data-easy-reading-toggle data-ar-only data-i18n="toggle_easy" hidden>قراءة ميسّرة</button>
  <button class="reading-toggle display-toggle" type="button" aria-pressed="true" data-verse-numbers-toggle data-ar-only data-i18n="toggle_numbers" hidden>أرقام الآيات</button>{autoscroll_btn}
</div>'''


def autoscroll_overlay() -> str:
    """Floating Hizb countdown HUD and bottom glass control dock for continuous auto-scroll."""
    return '''<div class="autoscroll-hud" data-autoscroll-hud role="status" aria-live="off" hidden>
  <svg class="autoscroll-ring" width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" stroke-width="1.8"/>
    <path data-autoscroll-pie d="" fill="currentColor"/>
  </svg>
  <span class="autoscroll-countdown" data-autoscroll-countdown></span>
</div>
<div class="autoscroll-dock" data-autoscroll-dock dir="ltr" role="region" aria-label="التحكم في التمرير التلقائي" data-i18n-aria="aria_autoscroll_dock" hidden>
  <button type="button" class="autoscroll-btn autoscroll-playpause" data-autoscroll-playpause data-state="playing" aria-label="إيقاف مؤقت">
    <svg class="icon-pause" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <rect x="3.5" y="2.5" width="4" height="13" rx="1.2" fill="currentColor"/>
      <rect x="10.5" y="2.5" width="4" height="13" rx="1.2" fill="currentColor"/>
    </svg>
    <svg class="icon-play" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M5 3.1a1 1 0 0 1 1.52-.85l8.8 5.9a1 1 0 0 1 0 1.7l-8.8 5.9A1 1 0 0 1 5 14.9V3.1z" fill="currentColor"/>
    </svg>
  </button>
  <span class="autoscroll-stepper" role="group" aria-label="سرعة التمرير التلقائي">
    <button type="button" class="autoscroll-step" data-autoscroll-slower aria-label="تبطيء (+1 دقيقة/حزب)">−</button>
    <span class="autoscroll-step-sep" aria-hidden="true"></span>
    <button type="button" class="autoscroll-step" data-autoscroll-faster aria-label="تسريع (-1 دقيقة/حزب)">+</button>
  </span>
  <span class="autoscroll-pace" data-autoscroll-pace><bdi>8 د/حزب</bdi></span>
  <button type="button" class="autoscroll-btn autoscroll-stop" data-autoscroll-stop aria-label="إنهاء التمرير التلقائي">
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="2.5" y="2.5" width="11" height="11" rx="2.2" fill="currentColor"/>
    </svg>
  </button>
</div>'''


def verse_action_bar(prefix: str = "", continuous: bool = False) -> str:
    khatma_href = prefix + (
        "sommaire.html?mode=scroll#khatma-bilan" if continuous else "sommaire.html#khatma-bilan"
    )
    return f'''<div class="verse-actions" data-verse-actions hidden role="region" aria-label="إجراءات الآية المحددة" data-i18n-aria="aria_verse_actions">
  <div class="verse-actions-main">
    <span class="verse-actions-ref" data-verse-ref></span>
    <div class="verse-actions-buttons">
      <button type="button" data-bookmark-verse aria-pressed="false">+ حصيلة الختمة</button>
      <button type="button" data-note-toggle hidden>إضافة خاطرة</button>
      <a class="verse-actions-link" href="{khatma_href}" data-khatma-link data-i18n="view_khatma" hidden>عرض الحصيلة</a>
      <button type="button" data-copy-verse data-i18n="copy_verse">نسخ الآية</button>
      <button type="button" data-copy-link data-i18n="copy_link">نسخ الرابط</button>
      <button type="button" data-clear-verse data-i18n="close" aria-label="إلغاء تحديد الآية" data-i18n-aria="aria_clear_verse">إغلاق</button>
    </div>
  </div>
  <form class="verse-note-form" data-note-form hidden>
    <label class="reading-title" for="khatma-note-input" data-i18n="note_label">خاطرة قصيرة حول الآية</label>
    <input type="text" id="khatma-note-input" data-note-input maxlength="180" placeholder="خاطرة قصيرة استوقفتك في هذه الآية (اختياري، حتى 180 حرفًا)…">
    <span class="verse-note-counter" data-note-counter aria-live="polite"><bdi>0 / 180</bdi></span>
    <button type="submit" data-i18n="save">حفظ</button>
  </form>
</div>
<div class="reader-toast" data-toast role="status" aria-live="polite" hidden></div>'''


def reader_footer(prefix: str = "") -> str:
    return f'''<footer class="site-footer"><span data-i18n="text_source">مصدر النص</span> · <a href="https://tanzil.net/" lang="en">Tanzil</a>
<span aria-hidden="true"> · </span><a href="https://quranpedia.net/" lang="en">Warsh · Quranpedia.net 2026-12-12</a>
<span aria-hidden="true"> · </span><a href="{prefix}sommaire.html#translations" data-i18n="footer_tr">الترجمات (QuranEnc)</a>
<span aria-hidden="true"> · </span><a href="{prefix}tajweed.html" data-i18n="footer_tajweed">دليل ألوان التجويد</a>
<span aria-hidden="true"> · </span><a href="{prefix}sommaire.html#thematic-guide" data-i18n="footer_themes">دليل الموضوعات</a>
<span aria-hidden="true"> · </span><a href="{prefix}sommaire.html#reading-presentation" data-i18n="footer_easy">عن القراءة الميسّرة</a>
<span aria-hidden="true"> · </span><a href="{prefix}sommaire.html#revelation-years" data-i18n="footer_years">سنوات النزول</a>
<span aria-hidden="true"> · </span><a href="{prefix}assets/fonts/README.txt" data-i18n="footer_fonts">تراخيص الخطوط</a></footer>'''
