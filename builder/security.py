"""Security helpers (CSP, prepaint inline script) and search normalization."""

import base64
from hashlib import sha256
import re
import unicodedata

from builder.config import ARABIC_DIACRITICS, STORAGE_KEYS
from pwa_assets import storage_migration_script


def normalize_arabic_search(text: str) -> str:
    clean = ARABIC_DIACRITICS.sub("", text)
    return (
        clean.replace("أ", "ا")
        .replace("إ", "ا")
        .replace("آ", "ا")
        .replace("ٱ", "ا")
        .replace("ى", "ي")
        .replace("ة", "ه")
    )


def normalize_latin_search(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text)
    ascii_only = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", " ", ascii_only.lower()).strip()


def prepaint_script(is_reader: bool = False) -> str:
    k = STORAGE_KEYS
    base = storage_migration_script() + (
        "(function(){try{var d=document.documentElement,g=function(k){return localStorage.getItem(k);};"
        f"var lg=g('{k['lang']}');"
        "if(lg==='fr'||lg==='en'){d.lang=lg;d.dir='ltr';d.dataset.uiLang=lg;}"
        f"if(g('{k['riwaya']}')==='warsh'||new URLSearchParams(location.search).get('riwaya')==='warsh')d.dataset.riwaya='warsh';"
        f"var th=g('{k['theme']}');"
        "if(th==='light'||th==='sepia'||th==='dark')d.dataset.theme=th;"
        "else if(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)d.dataset.theme='dark';"
        f"var dp=g('{k['dark_palette']}');"
        "if(d.dataset.theme==='dark'&&(dp==='sepia-nuit'||dp==='lecture-lit'))d.dataset.darkPalette=dp;"
    )
    if not is_reader:
        return base + "}catch(_){}})();"
    return (
        base
        + f"var s=g('{k['size']}');if(s==='small'||s==='large')d.dataset.fontSize=s;"
        f"var e=g('{k['easy_reading']}')==='on';"
        "if(e){d.setAttribute('data-easy-reading','');"
        f"if(g('{k['verse_numbers']}')==='off')d.setAttribute('data-verse-numbers-hidden','');}}"
        f"if(d.dataset.riwaya==='warsh'?g('{k['warsh_tajweed']}')==='on':g('{k['tajweed']}')!=='off')"
        "d.setAttribute('data-tajweed-colors','');"
        f"if(g('{k['thematic']}')==='on')d.setAttribute('data-thematic','');"
        f"var tm=g('{k['tr_mode']}')||g('{k['legacy_fr_tr']}');"
        "if(tm==='only')d.setAttribute('data-translation','only');"
        "else if(tm==='bilingual'||tm==='on'||((lg==='fr'||lg==='en')&&tm!=='off'))d.setAttribute('data-translation','bilingual');"
        "}catch(_){}})();"
    )


def csp_header(inline_script: str = "") -> str:
    if inline_script:
        digest = base64.b64encode(sha256(inline_script.encode("utf-8")).digest()).decode("ascii")
        script_src = f"'self' 'sha256-{digest}'"
    else:
        script_src = "'self'"
    return (
        f"default-src 'self'; script-src {script_src}; style-src 'self'; "
        "font-src 'self'; img-src 'self'; worker-src 'self'; object-src 'none'; "
        "base-uri 'none'; form-action 'self'"
    )
