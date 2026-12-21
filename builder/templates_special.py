"""HTML templates for the Cover page, Kufic Al-Fatiha opening leaf, and Khatm closing invocation."""

from html import escape
import re

from builder.config import BOOK_TITLE, BuildContext
from builder.templates_reader import reader_footer
from builder.templates_shell import document, header


def fatiha_opening_leaf(prefix: str = "", heading_tag: str = "h1") -> str:
    """Kufic Al-Fatiha opening plate, identical in Hafs and Warsh."""
    title_id = "fatiha-opening-title" if heading_tag == "h1" else "fatiha-opening-heading"
    return f'''<article class="leaf leaf-special leaf-fatiha" dir="rtl" lang="ar" id="fatiha-opening" aria-labelledby="{title_id}">
  <{heading_tag} class="sr-only" id="{title_id}" data-i18n="fatiha_opening_title">سورة الفاتحة — الخط الكوفي</{heading_tag}>
  <figure class="fatiha-plate">
    <img class="fatiha-image" src="{prefix}assets/fatiha-coufique.jpg" alt="سورة الفاتحة بالخط الكوفي" decoding="async">
  </figure>
</article>'''


def khatm_dua_leaf(khatm_dua: dict, heading_tag: str = "h1") -> str:
    """Closing invocation (Du'a Khatm al-Qur'an) displayed at the end of reading in all modes."""
    title_id = "khatm-dua-title" if heading_tag == "h1" else "khatm-dua-heading"
    sections = khatm_dua["sections"]
    paragraphs = []
    for idx, section in enumerate(sections):
        rosette = (
            ' <span class="khatm-rosette" aria-hidden="true">✽</span>'
            if idx < len(sections) - 1
            else ""
        )
        paragraphs.append(f'    <p class="khatm-paragraph">{escape(section)}{rosette}</p>')
    paragraphs_html = "\n".join(paragraphs)
    closing_html = escape(khatm_dua["closing"])
    return f'''<article class="leaf leaf-special leaf-khatm" dir="rtl" lang="ar" id="khatm-dua" aria-labelledby="{title_id}">
  <header class="khatm-heading">
    <{heading_tag} class="khatm-title" id="{title_id}">{escape(khatm_dua["title"])}</{heading_tag}>
    <p class="khatm-subtitle" data-i18n="khatm_dua_subtitle">دعاء ختم القرآن الكريم</p>
  </header>
  <div class="khatm-body">
{paragraphs_html}
    <p class="khatm-closing">{closing_html}</p>
  </div>
</article>'''


def cover_page(ctx: BuildContext) -> str:
    """Application cover page (Page de garde)."""
    body = f'''{header("index.html", "sommaire.html", reading=True, print_in_header=False, page_number=1, prefix="", continuous=False, include_hadiths=ctx.include_hadiths)}
<main id="main" class="cover-page" data-page-kind="cover" data-root="" data-total="{len(ctx.pages)}">
  <h1 class="sr-only" data-i18n="cover_title">القرآن المرتّب — صفحة الغلاف</h1>
  <div class="cover-stage">
    <figure class="cover-frame">
      <a class="cover-image-link" href="fatiha.html" aria-label="ابدأ القراءة" data-i18n-aria="start_reading">
        <span class="cover-card-ar" lang="ar" dir="rtl">{BOOK_TITLE}</span>
        <img class="cover-image" src="assets/cover-page.jpg" alt="القرآن المرتّب — Quran Chrono" decoding="async">
        <span class="cover-card-latin" dir="ltr" lang="en">
          <span class="cover-card-quran">QURAN</span>
          <span class="cover-card-chrono">CHRONO</span>
        </span>
      </a>
    </figure>
    <div class="cover-panel">
      <div class="cover-desktop-intro">
        <p class="cover-desktop-kicker" lang="ar" dir="rtl">{BOOK_TITLE}</p>
        <p class="cover-desktop-subtitle" data-i18n="cover_subtitle">قراءة القرآن الكريم وفق ترتيب النزول وترتيب المصحف، بالصفحات أو بالتمرير المتواصل.</p>
        <ul class="cover-highlights">
          <li data-i18n="cover_badge_suras">114 سورة</li>
          <li data-i18n="cover_badge_orders">480 ثمنًا · 604 صفحة</li>
          <li data-i18n="cover_badge_riwayat">حفص وورش</li>
        </ul>
      </div>
      <div class="cover-actions">
        <a class="cover-cta cover-cta-primary" href="fatiha.html" data-i18n="start_reading">ابدأ القراءة</a>
        <a class="cover-cta cover-cta-resume" data-cover-resume href="pages/1.html" data-i18n="resume" hidden>متابعة القراءة</a>
      </div>
      <div class="cover-links">
        <a class="cover-link" href="sommaire.html" data-i18n="index">الفهرس</a>
        <a class="cover-link" href="mushaf.html" data-i18n="order_mushaf">ترتيب المصحف</a>
        <a class="cover-link" href="scroll.html" data-i18n="mode_scroll_title">القراءة المتواصلة</a>
        <a class="cover-link" href="khatm.html" data-i18n="khatm_dua_nav">دعاء الختم</a>
      </div>
    </div>
  </div>
</main>
{reader_footer("")}'''
    return document(
        ctx,
        BOOK_TITLE,
        body,
        ctx.reader_notice,
        "",
        description=f"{BOOK_TITLE} — قراءة القرآن الكريم وفق ترتيب النزول وترتيب المصحف بالصفحات أو بالتمرير المتواصل.",
        prefetch_href="fatiha.html",
        is_reader=True,
    )


def fatiha_page(ctx: BuildContext) -> str:
    """Standalone Kufic Al-Fatiha opening page preceding page 1 in paged mode."""
    total = len(ctx.pages)
    body = f'''{header("index.html", "sommaire.html", reading=True, print_in_header=True, page_number=1, prefix="", continuous=False, include_hadiths=ctx.include_hadiths)}
<main id="main" class="reading special-reading" data-special-page="fatiha" data-total="{total}" data-root="">
  {fatiha_opening_leaf("", heading_tag="h1")}
  <nav class="pagination special-pagination" id="reading-mode" aria-label="التنقّل بين الصفحات" data-i18n-aria="aria_pagination">
    <a class="page-step" rel="prev" href="index.html" data-i18n="cover_page_label">صفحة الغلاف</a>
    <a class="page-position" href="sommaire.html" data-i18n="fatiha_opening_short">الفاتحة</a>
    <a class="page-step" rel="next" href="pages/1.html" data-i18n="start_reading_pages">بدء القراءة</a>
  </nav>
</main>
{reader_footer("")}'''
    return document(
        ctx,
        f"سورة الفاتحة · {BOOK_TITLE}",
        body,
        ctx.reader_notice,
        "",
        description=f"سورة الفاتحة بالخط الكوفي في مطلع {BOOK_TITLE}.",
        prefetch_href="pages/1.html",
        is_reader=True,
    )


def khatm_page(ctx: BuildContext) -> str:
    """Standalone closing invocation page following page 480 in paged mode."""
    total = len(ctx.pages)
    body = f'''{header("index.html", "sommaire.html", reading=True, print_in_header=True, page_number=total, prefix="", continuous=False, include_hadiths=ctx.include_hadiths)}
<main id="main" class="reading special-reading" data-special-page="khatm" data-total="{total}" data-root="">
  {khatm_dua_leaf(ctx.khatm_dua, heading_tag="h1")}
  <nav class="pagination special-pagination" id="reading-mode" aria-label="التنقّل بين الصفحات" data-i18n-aria="aria_pagination">
    <a class="page-step" rel="prev" href="pages/{total}.html" data-i18n="prev">السابق</a>
    <a class="page-position" href="sommaire.html#khatma-bilan" data-i18n="khatma_title">حصيلة الختمة</a>
    <span class="page-step" aria-disabled="true" data-i18n="next">التالي</span>
  </nav>
</main>
{reader_footer("")}'''
    return document(
        ctx,
        f"دعاء ختم القرآن · {BOOK_TITLE}",
        body,
        ctx.reader_notice,
        "",
        description=f"دعاء ختم القرآن الكريم في ختام {BOOK_TITLE}.",
        is_reader=True,
    )


def _format_intro_inline(text: str) -> str:
    escaped = escape(text)
    escaped = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", escaped)
    return re.sub(r"\*(.+?)\*", r"<em>\1</em>", escaped)


def introduction_panel(introduction: dict) -> str:
    """Collapsible trilingual (AR/FR/EN) introduction section for sommaire.html."""
    lang_panels = []
    for lang in ("ar", "fr", "en"):
        entry = introduction[lang]
        direction = "rtl" if lang == "ar" else "ltr"
        rendered = []
        for block in entry["blocks"]:
            kind = block["type"]
            content = _format_intro_inline(block["text"])
            if kind == "h":
                rendered.append(f'        <h2 class="intro-heading">{content}</h2>')
            elif kind == "q":
                rendered.append(f'        <blockquote class="intro-quote">{content}</blockquote>')
            else:
                rendered.append(f"        <p>{content}</p>")
        blocks_html = "\n".join(rendered)
        lang_panels.append(
            f'      <div class="intro-lang" data-intro-lang="{lang}" lang="{lang}" dir="{direction}">\n'
            f"{blocks_html}\n"
            f"      </div>"
        )
    panels_html = "\n".join(lang_panels)
    return f'''  <details class="intro-panel" id="introduction">
    <summary><span data-i18n="intro_title">{escape(introduction["ar"]["title"])}</span></summary>
    <div class="intro-body">
{panels_html}
    </div>
  </details>'''
