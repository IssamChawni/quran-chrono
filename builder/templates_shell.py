"""HTML document shell, site header, navigation menus, and division helpers."""

from html import escape

from builder.config import BOOK_TITLE, BuildContext, HAFS_FONT, SAJDA_ICON_SVG
from builder.security import csp_header, prepaint_script
from translations_data import TRANSLATION_SPECS


def link_to(number: int, prefix: str = "", anchor: str = "") -> str:
    return f"{prefix}pages/{number}.html{anchor}"


def division_label(kind: str, label: str) -> str:
    if kind not in ("nisf", "rubu"):
        return escape(label)
    first, separator, second = label.partition(" الحزب ")
    if separator and second:
        return f"<span>{escape(first)}</span> <span>الحزب {escape(second)}</span>"
    return escape(label)


def division_node_html(tag: str, kind: str, label: str) -> str:
    if kind == "sajda":
        return (
            f'<{tag} class="division division-sajda" data-sajda-marker title="سجدة تلاوة">'
            f'{SAJDA_ICON_SVG}<span class="sajda-label">سجدة</span></{tag}>'
        )
    return f'<{tag} class="division">{division_label(kind, label)}</{tag}>'


def document(
    ctx: BuildContext,
    title: str,
    body: str,
    notice: str,
    prefix: str = "",
    description: str = "قراءة القرآن في القرآن المرتّب بالصفحات أو بالتمرير المتواصل.",
    prefetch_href: str = "",
    canonical: str = "",
    is_reader: bool = False,
    extra_js: str = "",
) -> str:
    inline_script = prepaint_script(is_reader)
    csp = csp_header(inline_script).replace('"', "&quot;")
    font_preload = (
        f'  <link rel="preload" href="{prefix}assets/fonts/{HAFS_FONT}" as="font" type="font/woff2" crossorigin>\n'
        if is_reader
        else ""
    )
    prefetch_tag = (
        f'  <link rel="prefetch" href="{escape(prefetch_href, quote=True)}">\n'
        if prefetch_href
        else ""
    )
    canonical_tag = (
        f'  <link rel="canonical" href="{escape(canonical, quote=True)}">\n'
        if canonical
        else ""
    )
    extra_js_tag = (
        f'  <script defer src="{prefix}assets/{extra_js}"></script>\n' if extra_js else ""
    )
    tr_attrs = " ".join(
        f'data-tr-{lang}="{prefix}data/{fname}"' for lang, fname in ctx.tr_manifests.items()
    )
    hadith_attr = (
        f' data-hadiths-manifest-src="{prefix}data/{ctx.hadiths_manifest_file}"'
        if ctx.include_hadiths and ctx.hadiths_manifest_file
        else ""
    )
    return f'''<!doctype html>
<html lang="ar" dir="rtl" data-root="{prefix}" data-warsh-basmala="{escape(ctx.warsh_basmala)}" data-warsh-counts="{",".join(str(ctx.warsh_counts[i]) for i in range(1, 115))}" data-scroll-manifest-src="{prefix}data/{ctx.scroll_manifest_file}" data-mushaf-manifest-src="{prefix}data/{ctx.mushaf_manifest_file}" data-sura-context-src="{prefix}data/{ctx.sura_context_file}"{hadith_attr} data-sira-chronology-src="{prefix}data/sira-chronology.json" {tr_attrs}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="referrer" content="no-referrer">
  <meta name="theme-color" content="#234a3a">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <meta name="apple-mobile-web-app-title" content="{BOOK_TITLE}">
  <meta http-equiv="Content-Security-Policy" content="{csp}">
  <meta name="description" content="{escape(description, quote=True)}">
  <title>{escape(title)}</title>
  <link rel="manifest" href="{prefix}manifest.webmanifest">
  <link rel="icon" href="{prefix}assets/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="{prefix}assets/apple-touch-icon.png">
{canonical_tag}  <script>{inline_script}</script>
  <link rel="stylesheet" href="{prefix}assets/{ctx.css_file}">
{font_preload}{prefetch_tag}  <script defer src="{prefix}assets/{ctx.js_file}"></script>
{extra_js_tag}</head>
<body>
{notice}
{body}
</body>
</html>
'''


def menu_title(key: str, label: str) -> str:
    return f'''<div class="menu-title">
      <h2 id="{key}-heading" data-i18n="{key}">{label}</h2>
      <button type="button" data-menu-close aria-label="إغلاق" data-i18n-aria="close"><i data-icon="close"></i></button>
    </div>'''


def header(
    home: str,
    index: str,
    reading: bool = False,
    print_in_header: bool = False,
    page_number: int = 1,
    prefix: str = "",
    continuous: bool = False,
    order: str = "revelation",
    contents_page: bool = False,
    include_hadiths: bool = True,
) -> str:
    language = (
        '<select class="lang-select" data-lang-select aria-label="Language / Langue / اللغة" hidden>'
        '<option value="ar">العربية</option>'
        '<option value="fr">Français</option>'
        '<option value="en">English</option>'
        "</select>"
    )
    skip = '<a class="skip" href="#main" data-i18n="skip_main">انتقل إلى المحتوى</a>'
    star = ('<svg class="wordmark-star" viewBox="0 0 32 32" aria-hidden="true" focusable="false">'
            '<path d="M16 1l4.4 6.6L27 5l-2.6 6.6L31 16l-6.6 4.4L27 27l-6.6-2.6L16 31l-4.4-6.6L5 27l2.6-6.6L1 16l6.6-4.4L5 5l6.6 2.6z" '
            'fill="none" stroke="currentColor" stroke-width="1.5"/>'
            '<circle cx="16" cy="16" r="4" fill="currentColor"/></svg>')
    brand = (f'<a class="wordmark" lang="ar" dir="rtl" href="{home}">{star}'
             f'<span>{BOOK_TITLE}</span></a>')
    sunnah_tool = (
        f'<a href="{prefix}sunnah.html" data-i18n="sunnah_nav">السنة النبوية</a>'
        if include_hadiths
        else ""
    )
    if not reading and not contents_page:
        return f'''{skip}
<header class="site-header">
  {brand}
  <div class="tools"><a href="{index}" data-i18n="index">الفهرس</a>{sunnah_tool}{language}</div>
</header>'''

    if contents_page:
        order_rev = '<button type="button" data-order-choice="revelation" data-i18n="order_rev" aria-pressed="true">ترتيب النزول</button>'
        order_mushaf = '<button type="button" data-order-choice="mushaf" data-i18n="order_mushaf" aria-pressed="false">ترتيب المصحف</button>'
        mode_pages = '<button type="button" data-index-mode="pages" data-i18n="mode_pages" aria-pressed="true">صفحات</button>'
        mode_scroll = '<button type="button" data-index-mode="scroll" data-i18n="mode_scroll" aria-pressed="false">تمرير</button>'
    elif order == "mushaf":
        order_rev = f'<a href="{prefix}pages/1.html" data-order-link="revelation" data-i18n="order_rev">ترتيب النزول</a>'
        order_mushaf = '<span aria-current="true" data-i18n="order_mushaf">ترتيب المصحف</span>'
        mode_pages = '<button type="button" data-mushaf-view="pages" aria-pressed="true" data-i18n="mode_pages">صفحات</button>'
        mode_scroll = '<button type="button" data-mushaf-view="scroll" aria-pressed="false" data-i18n="mode_scroll">تمرير</button>'
    else:
        order_rev = '<span aria-current="true" data-i18n="order_rev">ترتيب النزول</span>'
        order_mushaf = f'<a href="{prefix}mushaf.html" data-order-link="mushaf" data-i18n="order_mushaf">ترتيب المصحف</a>'
        if continuous:
            mode_pages = f'<a href="{link_to(1, prefix)}" data-mode-link data-i18n="mode_pages">صفحات</a>'
            mode_scroll = '<span aria-current="true" data-i18n="mode_scroll">تمرير</span>'
        else:
            mode_pages = '<span aria-current="true" data-i18n="mode_pages">صفحات</span>'
            mode_scroll = f'<a href="{prefix}scroll.html#thomon-{page_number}" data-mode-link data-i18n="mode_scroll">تمرير</a>'

    if reading:
        skip += '<a class="skip" href="#reading-mode" data-i18n="skip_mode">انتقل إلى شريط القراءة</a>'
    tr_lang_options = "".join(
        f'<option value="{lang}">{escape(spec["label"])} — {escape(spec["meta"]["translator"])}</option>'
        for lang, spec in TRANSLATION_SPECS.items()
    )
    themes = "".join(
        f'<button type="button" data-theme-choice="{key}" aria-pressed="{str(key == "auto").lower()}">'
        f'<span class="theme-sample"><i data-icon="{key}"></i></span><span data-i18n="theme_{key}">{label}</span></button>'
        for key, label in (("auto", "تلقائي"), ("light", "فاتح"), ("sepia", "دافئ"), ("dark", "داكن"))
    )
    print_action = ""
    if print_in_header:
        print_action = '<button type="button" data-print hidden><i data-icon="print"></i><span data-i18n="print_page">طباعة الصفحة</span></button>'
    sunnah_menu_row = (
        f'\n          <a href="{prefix}sunnah.html"><i data-icon="book"></i><span data-i18n="sunnah_nav">السنة النبوية</span></a>'
        if include_hadiths
        else ""
    )
    current = ' aria-current="page"' if contents_page else ""
    contents_order = " data-sommaire-order" if contents_page else ""
    reading_class = " site-header-reading" if reading else ""
    markup = f'''{skip}
<header class="site-header{reading_class}" data-menu-host>
  <div class="menu-brand">{brand}<div class="tools">{language}</div></div>
  <nav class="reader-menu" aria-label="التنقل" data-i18n-aria="menu_nav">
    <a class="menu-trigger" href="{index}"{current}><i data-icon="index"></i><span data-i18n="index">الفهرس</span></a>
    <details class="settings" data-settings name="reader-menu" hidden>
      <summary class="menu-trigger"><i data-icon="settings"></i><span data-i18n="settings_short">الإعدادات</span></summary>
      <div class="menu-panel settings-panel" role="region" aria-labelledby="settings-heading">
        {menu_title("settings", "إعدادات القراءة")}
        <fieldset class="size-options" data-riwaya-options>
          <legend><i data-icon="riwaya"></i><span data-i18n="riwaya">الرواية</span></legend>
          <div class="reader-modes">
            <button type="button" data-riwaya-choice="hafs" data-i18n="hafs" aria-pressed="true">حفص عن عاصم</button>
            <button type="button" data-riwaya-choice="warsh" data-i18n="warsh" aria-pressed="false">ورش عن نافع</button>
          </div>
          <p class="warsh-note" data-warsh-info data-i18n="warsh_info" hidden>ألوان التجويد آلية ولم يراجعها متخصّص بعد. تتبع الصفحات والترجمات تقسيم حفص.</p>
        </fieldset>
        <fieldset class="size-options">
          <legend><i data-icon="order"></i><span data-i18n="reading_order_label">ترتيب القراءة</span></legend>
          <div class="reader-modes"{contents_order}>{order_rev}{order_mushaf}</div>
        </fieldset>
        <fieldset class="size-options">
          <legend><i data-icon="book"></i><span data-i18n="reading_mode_label">طريقة القراءة</span></legend>
          <div class="reader-modes">{mode_pages}{mode_scroll}</div>
        </fieldset>
        <div class="settings-group">
          <fieldset class="size-options">
            <legend><i data-icon="language"></i><span data-i18n="tr_display">النص والترجمة</span></legend>
            <div class="reader-modes translation-modes">
              <button type="button" data-tr-mode-choice="off" data-i18n="tr_mode_ar" aria-pressed="true">عربي</button>
              <button type="button" data-tr-mode-choice="bilingual" data-i18n="tr_mode_bi" aria-pressed="false">عربي وترجمة</button>
              <button type="button" data-tr-mode-choice="only" data-i18n="tr_mode_only" aria-pressed="false">ترجمة فقط</button>
            </div>
          </fieldset>
          <label class="translation-choice" data-tr-lang-wrap hidden><span data-i18n="tr_lang_label">لغة الترجمة</span>
            <select dir="ltr" data-tr-lang-select>{tr_lang_options}</select>
          </label>
          <button type="button" role="switch" aria-checked="false" data-tajweed-toggle data-ar-only hidden>
            <span data-i18n="toggle_tajweed">ألوان التجويد</span>
            <span data-i18n="toggle_warsh_tajweed">تجويد ورش · تجريبي</span>
            <span class="switch-track" aria-hidden="true"></span>
          </button>
        </div>
        <div class="settings-group">
          <fieldset class="size-options">
            <legend><i data-icon="size"></i><span data-i18n="font_size">حجم الخط</span></legend>
            <div class="reader-modes">
              <button type="button" data-size="small" data-i18n="size_small" aria-pressed="false">صغير</button>
              <button type="button" data-size="normal" data-i18n="size_normal" aria-pressed="true">متوسط</button>
              <button type="button" data-size="large" data-i18n="size_large" aria-pressed="false">كبير</button>
            </div>
          </fieldset>
          <fieldset class="size-options">
            <legend><i data-icon="theme"></i><span data-i18n="theme">المظهر</span></legend>
            <div class="theme-choices">{themes}</div>
            <div class="dark-palette-row" data-dark-palette-row role="group" aria-label="درجة الوضع الداكن" data-i18n-aria="dark_palette_aria" hidden>
              <button type="button" class="palette-chip" data-dark-palette-choice="nuit-bleue" aria-pressed="true"><span class="palette-dot palette-dot-blue" aria-hidden="true"></span><span data-i18n="dark_blue">ليل أزرق</span></button>
              <button type="button" class="palette-chip" data-dark-palette-choice="sepia-nuit" aria-pressed="false"><span class="palette-dot palette-dot-sepia" aria-hidden="true"></span><span data-i18n="dark_sepia">دافئ ليلي</span></button>
              <button type="button" class="palette-chip" data-dark-palette-choice="lecture-lit" aria-pressed="false"><span class="palette-dot palette-dot-bed" aria-hidden="true"></span><span data-i18n="dark_bed">قراءة ليلية</span></button>
            </div>
          </fieldset>
        </div>
        <label class="wake-lock-choice" data-wake-lock-wrap hidden>
          <input type="checkbox" data-wake-lock>
          <span data-i18n="wake_lock">إبقاء الشاشة مضاءة أثناء القراءة</span>
        </label>
      </div>
    </details>
    <details data-share name="reader-menu" hidden>
      <summary class="menu-trigger"><i data-icon="share"></i><span data-i18n="share">مشاركة</span></summary>
      <div class="menu-panel share-panel" role="region" aria-labelledby="share_page-heading">
        {menu_title("share_page", "مشاركة الصفحة")}
        <p data-share-title></p>
        <div class="share-choices" data-share-targets>
          <a data-share-whatsapp target="_blank" rel="noopener noreferrer"><i data-icon="message"></i><bdi>WhatsApp</bdi></a>
          <a data-share-telegram target="_blank" rel="noopener noreferrer"><i data-icon="send"></i><bdi>Telegram</bdi></a>
          <button type="button" data-share-messenger><i data-icon="chat"></i><bdi>Messenger</bdi></button>
        </div>
        <div class="menu-rows">
          <button type="button" data-share-system hidden><i data-icon="share"></i><span data-i18n="share_system">مشاركة عبر تطبيق آخر</span></button>
          <button type="button" data-share-copy><i data-icon="copy"></i><span data-i18n="copy_link">نسخ الرابط</span></button>
        </div>
        <p class="share-status" data-share-status role="status"></p>
        <input type="text" data-share-address dir="ltr" readonly aria-label="رابط الصفحة" data-i18n-aria="page_url" hidden>
        <a href="https://www.messenger.com/" data-open-messenger target="_blank" rel="noopener noreferrer" data-i18n="open_messenger" hidden>فتح Messenger</a>
      </div>
    </details>
    <details data-more name="reader-menu" hidden>
      <summary class="menu-trigger"><i data-icon="more"></i><span data-i18n="more">المزيد</span></summary>
      <div class="menu-panel" role="region" aria-labelledby="more-heading">
        {menu_title("more", "المزيد")}
        <div class="menu-rows">
          {print_action}{sunnah_menu_row}
          <div data-offline-box hidden>
            <button type="button" data-offline-download><i data-icon="download"></i><span data-i18n="offline_download">تنزيل المصحف للقراءة دون اتصال</span></button>
            <button type="button" data-pwa-install hidden><i data-icon="install"></i><span data-i18n="pwa_install">تثبيت التطبيق</span></button>
            <span class="offline-status" data-offline-status aria-live="polite"></span>
          </div>
          <a href="{prefix}tajweed.html"><i data-icon="theme"></i><span data-i18n="footer_tajweed">دليل ألوان التجويد</span></a>
        </div>
        <p class="pwa-ios-hint" data-pwa-ios-hint data-i18n="ios_hint" hidden>للتثبيت على iPhone / iPad كتطبيق مستقل: اضغط زر المشاركة في Safari ثم اختر «إضافة إلى الشاشة الرئيسية».</p>
      </div>
    </details>
    <div class="menu-shade" aria-hidden="true" hidden></div>
  </nav>
</header>'''

    # This navigation is repeated on all 480 static pages.
    return "".join(line.strip() for line in markup.splitlines())
