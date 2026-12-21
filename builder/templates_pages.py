"""Top-level HTML page templates (reader, scroll, mushaf, contents, sunnah, tajweed)."""

from html import escape

from builder.config import (
    BOOK_TITLE,
    MAKKI_END_YEAR,
    TAJWEED_PALETTE,
    THEMATIC_PALETTE,
    BuildContext,
    outline_icon_svg,
    revelation_year,
)
from builder.security import normalize_arabic_search, normalize_latin_search
from builder.templates_reader import (
    autoscroll_overlay,
    reader_footer,
    reading_controls,
    reading_leaf,
    reading_status_bar,
    verse_action_bar,
)
from builder.templates_shell import document, header, link_to
from builder.templates_special import fatiha_opening_leaf, introduction_panel, khatm_dua_leaf
from quran_data import safe_https_url
from reading_presentation import SCRIPT_LABELS
from translations_data import ENGLISH_SURA_NAMES, FRENCH_SURA_NAMES, TRANSLATION_SPECS


def reader_page(ctx: BuildContext, number: int, prefix: str, home: bool = False) -> str:
    entries = ctx.pages[number]
    total = len(ctx.pages)
    first_sura_name = entries[0][0]["name"]
    first_year = revelation_year(first_sura_name, ctx.revelation)
    _, division_text = ctx.page_divisions[number]
    prev_link = (
        f'<a class="page-step" rel="prev" href="{link_to(number - 1, prefix)}" data-i18n="prev">السابق</a>'
        if number > 1
        else f'<a class="page-step" rel="prev" href="{prefix}fatiha.html" data-i18n="prev">السابق</a>'
    )
    next_link = (
        f'<a class="page-step" rel="next" href="{link_to(number + 1, prefix)}" data-i18n="next">التالي</a>'
        if number < total
        else f'<a class="page-step" rel="next" href="{prefix}khatm.html" data-i18n="khatm_dua_nav">دعاء الختم</a>'
    )
    resume = '<a class="resume" data-resume data-i18n="resume" hidden>متابعة القراءة</a>' if home else ""
    body = f'''{header(prefix + "index.html", prefix + "sommaire.html", reading=True, print_in_header=True, page_number=number, prefix=prefix, continuous=False, include_hadiths=ctx.include_hadiths)}
<main id="main" class="reading" data-reader="pages" data-reading-script="{ctx.presentation.script}" data-total="{total}" data-root="{prefix}">
  {reading_status_bar(first_sura_name, division_text, number, total, prefix, year=first_year, sura_order=int(entries[0][0]["index"]))}
  {resume}
  {reading_leaf(ctx, number, entries, prefix)}
  {verse_action_bar(prefix)}
  <nav class="pagination" id="reading-mode" aria-label="التنقّل بين الصفحات" data-i18n-aria="aria_pagination">
    {prev_link}
    {reading_controls(number, total, prefix)}
    {next_link}
  </nav>
</main>
{reader_footer(prefix)}'''
    prefetch_href = link_to(number + 1, prefix) if number < total else f"{prefix}khatm.html"
    canonical = ""
    description = f"صفحة {number} من {BOOK_TITLE} (سورة {first_sura_name}) — قراءة بالصفحات أو بالتمرير المتواصل."
    return document(
        ctx,
        f"صفحة {number} · {BOOK_TITLE}",
        body,
        ctx.reader_notice,
        prefix,
        description=description,
        prefetch_href=prefetch_href,
        canonical=canonical,
        is_reader=True,
    )


def scroll_reader(ctx: BuildContext) -> str:
    """Lightweight virtualized continuous reader shell backed by 60 Hizb JSON chunks."""
    total = len(ctx.pages)
    first_sura_name = ctx.pages[1][0][0]["name"]
    first_year = revelation_year(first_sura_name, ctx.revelation)
    _, first_division = ctx.page_divisions[1]
    slots = "\n".join(
        f'  <div class="leaf-slot" id="thomon-{number}" data-thomon="{number}" data-slot></div>'
        for number in range(1, total + 1)
    )
    body = f'''{header("index.html", "sommaire.html?mode=scroll", reading=True, print_in_header=True, page_number=1, prefix="", continuous=True, include_hadiths=ctx.include_hadiths)}
<main id="main" class="reading scroll-reading" data-reader="scroll" data-reading-script="{ctx.presentation.script}" data-scroll-manifest="data/{ctx.scroll_manifest_file}" data-total="{total}" data-root="">
  <h1 class="reading-title" data-i18n="mode_scroll_title">القراءة المتواصلة</h1>
  {reading_status_bar(first_sura_name, first_division, 1, total, continuous=True, year=first_year, sura_order=int(ctx.pages[1][0][0]["index"]), autoscroll=True)}
  {autoscroll_overlay()}
  <noscript><p class="noscript-note">يتطلب وضع التمرير المتواصل تفعيل JavaScript. يمكنك القراءة مباشرة عبر <a href="pages/1.html">وضع الصفحات</a> أو <a href="sommaire.html">الفهرس</a>.</p></noscript>
  {fatiha_opening_leaf("", heading_tag="h2")}
{slots}
  {khatm_dua_leaf(ctx.khatm_dua, heading_tag="h2")}
  {verse_action_bar(continuous=True)}
  <nav class="pagination scroll-toolbar" id="reading-mode" aria-label="التنقّل وطريقة القراءة" data-i18n-aria="aria_pagination">
    {reading_controls(1, total, continuous=True, autoscroll=True)}
  </nav>
</main>
{reader_footer()}'''
    return document(
        ctx,
        f"القراءة المتواصلة · {BOOK_TITLE}",
        body,
        ctx.reader_notice,
        description="القراءة المتواصلة في القرآن المرتّب — 480 ثمنًا و6236 آية وفق ترتيب النزول.",
        is_reader=True,
    )


def mushaf_reader(ctx: BuildContext) -> str:
    """Lightweight 604-page Madinah Mushaf reader (pages & continuous scroll) backed by 61 JSON chunks."""
    total = 604
    slots = "\n".join(
        f'  <div class="leaf-slot" id="page-{number}" data-thomon="{number}" data-slot></div>'
        for number in range(1, total + 1)
    )
    index_href = "sommaire.html?order=mushaf"
    body = f'''{header("index.html", index_href, reading=True, print_in_header=True, page_number=1, prefix="", continuous=False, order="mushaf", include_hadiths=ctx.include_hadiths)}
<main id="main" class="reading scroll-reading mushaf-reading mushaf-paged" data-reader="mushaf" data-mushaf-mode="pages" data-reading-script="{ctx.presentation.script}" data-scroll-manifest="data/{ctx.mushaf_manifest_file}" data-total="{total}" data-root="">
  <h1 class="reading-title" data-i18n="order_mushaf">ترتيب المصحف</h1>
  {reading_status_bar("الفاتحة", "الحزب 1", 1, total, continuous=False, year=revelation_year("الفاتحة", ctx.revelation), autoscroll=True).replace('href="sommaire.html"', f'href="{index_href}"')}
  {autoscroll_overlay()}
  <noscript><p class="noscript-note">يتطلب وضع ترتيب المصحف تفعيل JavaScript. يمكنك القراءة مباشرة عبر <a href="pages/1.html">ترتيب النزول</a> أو <a href="sommaire.html">الفهرس</a>.</p></noscript>
  <div class="leaf-slot leaf-special-slot" id="fatiha-opening-slot" data-special-slot="fatiha">{fatiha_opening_leaf("", heading_tag="h2")}</div>
{slots}
  <div class="leaf-slot leaf-special-slot" id="khatm-dua-slot" data-special-slot="khatm">{khatm_dua_leaf(ctx.khatm_dua, heading_tag="h2")}</div>
  {verse_action_bar().replace('href="sommaire.html#khatma-bilan"', 'href="sommaire.html?order=mushaf#khatma-bilan"')}
  <nav class="pagination" id="reading-mode" aria-label="التنقّل بين الصفحات" data-i18n-aria="aria_pagination">
    <button type="button" class="page-step" data-mushaf-prev disabled aria-disabled="true" data-i18n="prev">السابق</button>
    {reading_controls(1, total, autoscroll=True).replace('href="sommaire.html"', f'href="{index_href}"')}
    <button type="button" class="page-step" data-mushaf-next data-i18n="next">التالي</button>
  </nav>
</main>
{reader_footer()}'''
    return document(
        ctx,
        f"ترتيب المصحف · {BOOK_TITLE}",
        body,
        ctx.reader_notice,
        description="قراءة القرآن الكريم وفق ترتيب المصحف الشريف (604 صفحة و60 حزبًا) مع الترجمة والتجويد والموضوعات.",
        is_reader=True,
    )


def contents(ctx: BuildContext) -> str:
    total = len(ctx.pages)
    sura_items = []
    for sura in ctx.suras:
        period_word = "مدنية" if sura.is_madani else "مكية"
        period_key = "madani" if sura.is_madani else "makki"
        fr_period = "medinoise" if sura.is_madani else "mecquoise"
        en_period = "medinan" if sura.is_madani else "meccan"
        fr_name, fr_meaning = FRENCH_SURA_NAMES[sura.canonical_index]
        en_name, en_meaning = ENGLISH_SURA_NAMES[sura.canonical_index]
        hijri_suffix = f" (<bdi>{sura.year - MAKKI_END_YEAR}</bdi> هـ)" if sura.is_madani else ""
        search_key = escape(
            f"{normalize_arabic_search(sura.name)} {normalize_arabic_search(period_word)} "
            f"{normalize_latin_search(fr_name)} {normalize_latin_search(fr_meaning)} {fr_period} "
            f"{normalize_latin_search(en_name)} {normalize_latin_search(en_meaning)} {en_period} "
            f"{sura.canonical_index} {sura.revelation_order}",
            quote=True,
        )
        mushaf_page, _ = ctx.mushaf_sura_pages[sura.canonical_index]
        sura_items.append(
            f'<li data-revelation-order="{sura.revelation_order}" data-canonical-index="{sura.canonical_index}" '
            f'data-mushaf-page="{mushaf_page}" data-rev-page="{sura.page}" data-anchor="{sura.anchor}" '
            f'data-ar-name="{escape(sura.name, quote=True)}" data-fr-name="{escape(fr_name, quote=True)}" '
            f'data-fr-meaning="{escape(fr_meaning, quote=True)}" data-en-name="{escape(en_name, quote=True)}" '
            f'data-en-meaning="{escape(en_meaning, quote=True)}" data-verses="{sura.verse_count}" '
            f'data-year="{sura.year}" data-madani="{"1" if sura.is_madani else "0"}" '
            f'data-search="{search_key}">'
            f'<a href="{link_to(sura.page, anchor=sura.anchor)}">'
            f'<span class="sura-item-main">'
            f'<span class="sura-rank"><bdi>{sura.revelation_order}</bdi></span>'
            f'<span class="sura-item-text">'
            f'<span class="sura-item-name">سورة {escape(sura.name)}</span>'
            f'<span class="sura-item-meta">'
            f'<b class="sura-rev-rank">النزول {sura.revelation_order} / 114</b>'
            f" · المصحف <bdi>{sura.canonical_index}</bdi>"
            f" · <bdi>{sura.verse_count}</bdi> آية"
            f' <b class="period-badge" data-period="{period_key}">{period_word}</b>'
            f' السنة <bdi dir="ltr">~{sura.year}</bdi>{hijri_suffix}</span>'
            f"</span></span>"
            f'<bdi class="sura-item-page">{sura.page}</bdi></a></li>'
        )

    hizb_items = "\n".join(
        f'<li><a href="{link_to(page, anchor=anchor)}" data-rev-page="{page}" '
        f'data-rev-anchor="{anchor}" data-mushaf-page="{ctx.mushaf_hizbs[idx - 1][1]}" '
        f'data-mushaf-anchor="{ctx.mushaf_hizbs[idx - 1][2]}" data-hizb-num="{idx}">'
        f"<span>{escape(name)}</span><bdi>{page}</bdi></a></li>"
        for idx, (name, page, anchor) in enumerate(ctx.hizbs, start=1)
    )
    themes = "\n".join(
        f'<li class="thematic-{key}" data-theme-legend="{key}"><span class="thematic-swatch" aria-hidden="true"></span><span data-theme-label>{escape(label)}</span></li>'
        for key, (label, _, _) in THEMATIC_PALETTE.items()
    )
    example_name, example_page = ctx.thematic_example
    sunnah_cta = (
        f'\n  <div class="contents-actions">\n'
        f'    <a class="sunnah-sommaire-link" href="sunnah.html" data-i18n="sunnah_card_link">استكشاف السنة النبوية المرتّبة ({ctx.hadiths_total} حديثاً)</a>\n'
        f"  </div>"
        if ctx.include_hadiths
        else ""
    )
    return f'''{header("index.html", "sommaire.html", contents_page=True, include_hadiths=ctx.include_hadiths)}
<main id="main" class="contents" data-page-kind="sommaire">
  <h1 data-i18n="index">الفهرس</h1>
  <button type="button" class="order-summary" data-show-settings hidden>
    <span data-i18n="order_rev_full" data-index-order="revelation">ترتيب النزول (480 ثمنًا)</span>
    <span data-i18n="order_mushaf_full" data-index-order="mushaf" hidden>ترتيب المصحف (604 صفحة)</span>
    {outline_icon_svg("chevron-down")}
  </button>{sunnah_cta}
  <form class="page-jump" data-jump hidden>
    <label for="page-number" data-i18n="jump_label">انتقل إلى صفحة</label>
    <div><input type="number" inputmode="numeric" id="page-number" min="1" max="{total}" placeholder="1–{total}" required>
    <button type="submit" data-i18n="jump_go">انتقال</button></div>
  </form>
{introduction_panel(ctx.introduction)}
  <details class="khatma-panel" id="khatma-bilan" data-bookmarks-section data-khatma-section hidden open><summary><span data-i18n="khatma_title">حصيلة الختمة</span> (<bdi data-bookmarks-count>0</bdi>)</summary>
    <div class="khatma-body">
      <div class="khatma-progress-card" data-khatma-progress hidden>
        <div class="khatma-progress-head">
          <span class="khatma-progress-title" data-i18n="khatma_progress_title">تقدّم الختمة</span>
          <span class="khatma-progress-pct" data-khatma-progress-pct><bdi>0%</bdi></span>
        </div>
        <progress class="khatma-progress-bar" data-khatma-progress-bar value="0" max="{total}" aria-label="نسبة إنجاز الختمة" data-i18n-aria="aria_khatma_progress"></progress>
        <p class="khatma-progress-headline" data-khatma-progress-headline></p>
        <div class="khatma-progress-meta" data-khatma-progress-meta></div>
        <div class="khatma-progress-footer">
          <div class="khatma-pace" role="group" aria-label="وتيرة الختمة" data-i18n-aria="aria_khatma_pace">
            <span class="khatma-pace-label" data-i18n="khatma_pace">الوتيرة:</span>
            <button type="button" data-khatma-pace="4" aria-pressed="false">½</button>
            <button type="button" data-khatma-pace="8" aria-pressed="true">1</button>
            <button type="button" data-khatma-pace="16" aria-pressed="false">2</button>
            <span class="khatma-pace-unit" data-i18n="khatma_pace_unit">حزب/يوم</span>
          </div>
          <a class="khatma-resume-btn" data-khatma-resume href="pages/1.html" data-i18n="resume">متابعة القراءة</a>
        </div>
      </div>
      <div class="khatma-quick-links">
        <a class="khatma-quick-link" href="index.html" data-i18n="cover_page_label">صفحة الغلاف</a>
        <a class="khatma-quick-link" href="fatiha.html" data-i18n="fatiha_opening_short">الفاتحة</a>
        <a class="khatma-quick-link" href="khatm.html" data-i18n="khatm_dua_nav">دعاء الختم</a>
      </div>
      <p class="khatma-empty" data-khatma-empty data-i18n="khatma_empty">لم تُضِف بعد أي آية إلى حصيلة ختمتك. اضغط على أي آية أثناء القراءة ثم اختر «+ حصيلة الختمة» لحفظ الآيات التي استوقفتك مع خاطرة قصيرة اختيارية.</p>
      <div class="khatma-summary" data-khatma-summary hidden>
        <div class="khatma-stats" data-khatma-stats></div>
        <ul class="khatma-themes" data-khatma-themes></ul>
      </div>
      <div class="khatma-toolbar" data-khatma-toolbar>
        <div class="sura-sort" data-khatma-sort-group role="group" aria-label="ترتيب آيات الحصيلة" data-i18n-aria="aria_khatma_sort" hidden>
          <button type="button" data-khatma-sort="revelation" data-i18n="sort_rev" aria-pressed="true">ترتيب النزول</button>
          <button type="button" data-khatma-sort="recent" data-i18n="sort_recent" aria-pressed="false">الأحدث إضافةً</button>
        </div>
        <div class="khatma-actions">
          <button type="button" data-khatma-copy data-i18n="khatma_copy" hidden>نسخ الحصيلة</button>
          <button type="button" data-khatma-print data-i18n="khatma_print" hidden>طباعة / PDF</button>
          <button type="button" data-khatma-export data-i18n="khatma_export" hidden>تصدير JSON</button>
          <button type="button" data-khatma-import data-i18n="khatma_import">استيراد JSON</button>
          <button type="button" class="khatma-reset-btn" data-khatma-reset data-i18n="khatma_reset" hidden>بدء ختمة جديدة</button>
        </div>
        <input type="file" accept="application/json,.json" data-khatma-file hidden>
      </div>
      <p class="khatma-status" data-khatma-status role="status" aria-live="polite"></p>
      <ul class="khatma-list" data-bookmarks-list></ul>
    </div>
  </details>
  <details class="verse-search-panel" data-verse-search-section hidden><summary data-i18n="verse_search_title">البحث في الآيات</summary>
    <div class="sura-controls">
      <label class="sura-search-label" for="verse-search-input" data-i18n="verse_search_label">ابحث بكلمة أو عبارة في النص القرآني (دون تشكيل)</label>
      <input type="search" id="verse-search-input" data-verse-search-input data-search-src="data/{ctx.search_file}" data-warsh-search="data/{ctx.warsh_search_file}" placeholder="مثال: اقرأ باسم ربك، الله نور السماوات…" autocomplete="off">
      <p class="sura-empty" data-verse-search-status aria-live="polite"></p>
    </div>
    <ul class="verse-search-results" data-verse-search-results></ul>
  </details>
  <details open><summary><span data-i18n="suras_title">السور</span> (<bdi>{len(ctx.suras)}</bdi>)</summary>
    <div class="sura-controls" data-sura-controls hidden>
      <label class="sura-search-label" for="sura-filter" data-i18n="sura_filter_label">ابحث باسم السورة أو رقمها في المصحف</label>
      <div class="sura-controls-row">
        <input type="search" id="sura-filter" data-sura-filter placeholder="مثال: البقرة، مريم، 96…" autocomplete="off">
        <div class="sura-sort" role="group" aria-label="ترتيب قائمة السور" data-i18n-aria="aria_sura_sort">
          <button type="button" data-sura-sort="revelation" data-i18n="sort_rev" aria-pressed="true">ترتيب النزول</button>
          <button type="button" data-sura-sort="canonical" data-i18n="sort_canon" aria-pressed="false">ترتيب المصحف</button>
        </div>
      </div>
      <p class="sura-empty" data-sura-empty data-i18n="sura_empty" hidden>لا توجد سورة مطابقة للبحث.</p>
    </div>
    <ul class="sura-list" data-sura-list>{"".join(sura_items)}</ul>
  </details>
  <details><summary><span data-i18n="hizbs_title">الأحزاب</span> (<bdi>{len(ctx.hizbs)}</bdi>)</summary><ul data-hizb-list>{hizb_items}</ul></details>
  <section class="revelation-source" id="translations" aria-labelledby="translations-title">
    <h2 id="translations-title" data-i18n="tr_sources_title">الترجمات المعتمدة لمعاني القرآن الكريم</h2>
    <p data-i18n="tr_sources_intro">تُعرض الترجمات المعتمدة الصادرة عن <strong>موسوعة القرآن الكريم (QuranEnc.com)</strong> بنصوصها الكاملة دون أي تعديل أو حذف، مع إتاحة الحواشي التفسيرية وإمكانية القراءة المزدوجة أو القراءة المتواصلة بلغة الترجمة:</p>
    <ul class="editorial-guide-list">
      <li id="french-translation"><strong>Français</strong> — Rachid Maach (<a href="{safe_https_url(TRANSLATION_SPECS["fr"]["meta"]["source_url"])}" lang="fr">QuranEnc.com / Rowad Translation Center · <bdi dir="ltr">{escape(ctx.tr_versions["fr"])}</bdi></a>)</li>
      <li id="english-translation"><strong>English</strong> — Saheeh International (<a href="{safe_https_url(TRANSLATION_SPECS["en"]["meta"]["source_url"])}" lang="en">QuranEnc.com / Noor International Center · <bdi dir="ltr">{escape(ctx.tr_versions["en"])}</bdi></a>)</li>
    </ul>
  </section>
  <section class="revelation-source" id="reading-presentation" aria-labelledby="reading-presentation-title">
    <h2 id="reading-presentation-title" data-i18n="easy_title">القراءة الميسّرة</h2>
    <p data-i18n="easy_desc">يعرض هذا الخيار النص {SCRIPT_LABELS[ctx.presentation.script]} في جميع الصفحات، من
    <a href="https://tanzil.net/download/">إصدار تنزيل دون علامات الوقف</a>،
    مع طبقة ترقيم وفواصل فقرات وعناوين موضوعية تشمل جميع الصفحات (<bdi>1–{total}</bdi>) دون أي تعديل في النص القرآني نفسه.</p>
    <ul class="editorial-guide-list">
      <li><span class="editorial-mark editorial-tone">!</span> <span class="editorial-mark editorial-tone">؟</span> <strong data-i18n="easy_b1_t">النبرة والسياق الشعوري</strong><span data-i18n="easy_b1_d">: إبراز القسم والوعيد والاستفهام والتنبيه.</span></li>
      <li><span class="editorial-mark editorial-dash">— … —</span> <strong data-i18n="easy_b2_t">الجمل الاعتراضية والالتفات</strong><span data-i18n="easy_b2_d">: عزل التعقيبات التوضيحية وسط الجمل الطويلة للحفاظ على خيط المعنى.</span></li>
      <li><span class="editorial-mark">:</span> <span class="editorial-mark editorial-quote">" … "</span> <strong data-i18n="easy_b3_t">الحوارات والمشاهد</strong><span data-i18n="easy_b3_d">: تمييز أقوال الرسل والملائكة والأقوام مع الرجوع إلى السطر لكل متكلم.</span></li>
      <li><span class="editorial-mark">؛</span> <span data-i18n="easy_b4_pre">و</span><strong data-i18n="easy_b4_t">القوائم والفقرات الموضوعية</strong><span data-i18n="easy_b4_d">: ربط السبب بالنتيجة، وتحويل الصفات المتتابعة إلى قوائم بصرية، وفصل المقاطع الموضوعية بعناوين هادئة.</span></li>
    </ul>
    <p><span data-i18n="easy_try_1">جرّبها في</span> <a href="{link_to(ctx.showcase_links['qalam'][0], anchor=ctx.showcase_links['qalam'][1])}" data-index-page="{ctx.showcase_links['qalam'][0]}" data-i18n="easy_try_qalam">سورة القلم</a>
    <span data-i18n="easy_try_2">أو في</span> <a href="{link_to(ctx.showcase_links['baqara30'][0], anchor=ctx.showcase_links['baqara30'][1])}" data-index-page="{ctx.showcase_links['baqara30'][0]}" data-i18n="easy_try_baqara">حوار الملائكة في سورة البقرة (الآية 30)</a>.</p>
  </section>
  <section class="revelation-source" id="thematic-guide" aria-labelledby="thematic-guide-title">
    <h2 id="thematic-guide-title" data-i18n="footer_themes">دليل ألوان الموضوعات</h2>
    <p><span data-i18n="thematic_try">جرّب زر «الموضوعات» في</span> <a href="{link_to(example_page)}" data-index-page="{example_page}" data-example-sura="{escape(example_name)}">سورة {escape(example_name)}</a>.</p>
    <ul class="color-legend">{themes}</ul>
    <figure class="thematic-timeline" aria-labelledby="thematic-timeline-title">
      <h3 id="thematic-timeline-title" data-i18n="timeline_title">ألوان الموضوعات عبر ترتيب النزول</h3>
      <p data-i18n="timeline_desc">يمثل كل مقطع مجموعة آيات، وعرضه متناسب مع عددها. يبدأ الخط بأول الوحي من اليمين، ثم يتبع ترتيب السور في هذا الإصدار. اضغط أو مرّر فوق الشريط لاستعراض السورة والانتقال إليها.</p>
      <div class="thematic-timeline-scroll" data-timeline-src="assets/{ctx.timeline_file}">
        <canvas class="thematic-timeline-canvas" width="6236" height="136" tabindex="0" role="img"
          aria-label="توزيع ألوان الموضوعات على 6236 آية مرتبة زمنياً — استخدم الأسهم أو النقر لاستعراض المقاطع" data-i18n-aria="aria_timeline"></canvas>
      </div>
      <div class="thematic-timeline-readout" data-timeline-readout aria-live="polite" data-i18n="timeline_prompt">اختر مقطعًا من الشريط لمعرفة السورة والموضوع.</div>
      <figcaption data-i18n="timeline_caption">الترتيب الزمني وفق ترتيب السور في هذا الإصدار · <bdi>6,236</bdi> آية · كل خط رفيع يحدد نهاية سورة</figcaption>
    </figure>
    <p><span data-i18n="thematic_src_1">استند تحديد المقاطع إلى</span> <a href="{safe_https_url(ctx.thematic_source)}" data-i18n="thematic_src_link">فهرس مصحف القيام والتهجد في قرّر</a>.
    <span data-i18n="thematic_src_2">عناوين المقاطع وتصنيفها اللوني من إعداد هذا الإصدار.</span></p>
  </section>
  <section class="revelation-source" id="revelation-years" aria-labelledby="revelation-source-title">
    <h2 id="revelation-source-title" data-i18n="rev_title">ترتيب النزول وسنواته</h2>
    <p data-i18n="rev_p1">يعتمد هذا الإصدار في ترتيب السور <strong>{escape(ctx.revelation["order"])}</strong>، مع وضع سورة النصر في الخاتمة لكونها آخر سورة نزلت كاملة في الصحيح.</p>
    <p data-i18n="rev_p2">{escape(ctx.revelation["methodology"])}</p>
    <p data-i18n="rev_p3">ولأن كثيرًا من السور نزل منجّمًا عبر أكثر من سنة، ولأن بعض السور وردت في الترتيب التقليدي في غير موضع حادثتها التاريخية بدقة (كالفتح والحشر والحجرات)، فهذه السنوات تقديرات تقريبية مساعدة على استحضار سياق السيرة النبوية.</p>
    <p><a class="sira-export-link" href="data/sira-chronology.json" download="quran-chrono-sira-chronology.json" data-i18n="sira_export_json">تصدير التسلسل الزمني لأحداث السيرة والسور (JSON)</a></p>
  </section>
</main>'''


def sunnah_page(ctx: BuildContext) -> str:
    return f'''{header("index.html", "sommaire.html")}
<main id="main" class="sunnah-page" data-page-kind="sunnah">
  <section class="sunnah-hero">
    <h1 data-i18n="sunnah_page_title">السنة النبوية المرتّبة تاريخياً</h1>
    <p data-i18n="sunnah_page_intro">موسوعة «معالم السنة النبوية» للشيخ صالح أحمد الشامي ({ctx.hadiths_total} حديثاً) موزّعة على ٤ مراحل تاريخية + قسم الشمائل والأدب، ومضبوطة بـ ٦ مصادر أصولية ومربوطة بسور القرآن المرتّب.</p>
  </section>
  <div id="sunnah-app">جارٍ تحميل مسار السنة النبوية…</div>
</main>'''


def tajweed_guide(source: str, include_hadiths: bool = True) -> str:
    legend = "\n".join(
        f'<li data-tajweed-legend="{code}"><span class="tajweed-swatch tajweed-swatch-{code}" aria-hidden="true"></span><span data-tajweed-label>{escape(label)}</span></li>'
        for code, label, _, _ in TAJWEED_PALETTE.values()
    )
    return f'''{header("index.html", "sommaire.html", include_hadiths=include_hadiths)}
<main id="main" class="contents tajweed-guide" data-page-kind="tajweed">
  <h1 data-i18n="footer_tajweed">دليل ألوان التجويد</h1>
  <ul class="color-legend">{legend}</ul>
  <p data-i18n="tajweed_tip">افتح «الإعدادات» وفعّل «ألوان التجويد» للتبديل بين النص الملوّن والنص أحادي اللون.</p>
  <h2 data-i18n="warsh_guide_title">تجويد ورش · تجريبي</h2>
  <p data-i18n="warsh_guide_text">اختر رواية ورش في الإعدادات ثم فعّل «تجويد ورش · تجريبي». العلامات آلية وجزئية وتراعي الوقف عند نهاية كل آية برواية ورش. لا تُلوَّن البسملة غير المرقّمة ولا تُحدِّد الألوان مقادير المدود. لا تزال العلامات بحاجة إلى مراجعة متخصّص.</p>
  <p><a href="https://pypi.org/project/quranic-phonemizer/3.0.5/" lang="en">Quranic Phonemizer 3.0.5</a> ·
  <a href="warsh-tajweed-LICENSE.txt" lang="en">MIT © 2025 QUD³</a></p>
  <h2 data-i18n="sources_title">المصادر</h2>
  <p><span data-i18n="tajweed_src_1">بيانات التجويد برواية حفص عن عاصم من</span> <bdi lang="en">Tajweed Rule Corpus (© 2026 Quranpedia)</bdi>،
  <a href="{safe_https_url(source)}" data-i18n="tajweed_src_ver">الإصدار v0.4.3 المنشور لدى Quran.ws</a>،
  <span data-i18n="tajweed_src_lic">بترخيص</span> <a href="https://creativecommons.org/licenses/by/4.0/"><bdi>CC BY 4.0</bdi></a>.
  <span data-i18n="tajweed_src_2">طابَق تطبيق القرآن المرتّب مواضع العلامات مع نص تنزيل المبسّط، وجمع قواعد التجويد في ست مجموعات لونية.</span></p>
  <p><a href="tajweed-annotations-LICENSE.txt" data-i18n="tajweed_lic_ann">إشعار ترخيص العلامات</a> ·
  <a href="tajweed-rules-LICENSE.txt" data-i18n="tajweed_lic_rules">إشعار ترخيص القواعد</a></p>
  <p><span data-i18n="tajweed_tanzil">النص العربي من</span> <a href="https://tanzil.net/" lang="en">Tanzil</a>.
  <a href="https://tanzil.net/docs/Text_License" data-i18n="tajweed_tanzil_lic">شروط استخدام النص</a></p>
</main>'''
