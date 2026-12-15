import { SUPPORTED_TR_LANGS, TR_LANG_KEY } from "./config.js";
import { createHashiya } from "./hashiya.js";
import { currentUiLang, trStr } from "./i18n.js";
import { getSetting } from "./state.js";

function createSuraContextLoader() {
  let cache = null;
  let pending = null;
  let hadithManifestCache = null;
  let hadithManifestPending = null;
  const suraHadithCache = new Map();
  const wired = new WeakSet();

  function loadAll() {
    if (cache) return Promise.resolve(cache);
    const src = document.documentElement.dataset.suraContextSrc;
    if (!src) return Promise.resolve(null);
    if (!pending) {
      pending = fetch(src)
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (data && typeof data === "object") cache = data;
          return cache;
        })
        .catch(() => null);
    }
    return pending;
  }

  function loadHadithManifest() {
    if (hadithManifestCache) return Promise.resolve(hadithManifestCache);
    const src = document.documentElement.dataset.hadithsManifestSrc;
    if (!src) return Promise.resolve(null);
    if (!hadithManifestPending) {
      hadithManifestPending = fetch(src)
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (data && typeof data === "object") hadithManifestCache = data;
          return hadithManifestCache;
        })
        .catch(() => null);
    }
    return hadithManifestPending;
  }

  function loadSuraHadiths(fileRel) {
    if (suraHadithCache.has(fileRel)) return Promise.resolve(suraHadithCache.get(fileRel));
    const prefix = document.documentElement.dataset.root || "";
    return fetch(`${prefix}data/${fileRel}`)
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data) suraHadithCache.set(fileRel, data);
        return data;
      })
      .catch(() => null);
  }

  function preferredLang(trLangOverride = "") {
    const ui = currentUiLang();
    if (ui === "fr" || ui === "en") return ui;
    if (document.documentElement.getAttribute("data-translation") === "only") {
      if (SUPPORTED_TR_LANGS.has(trLangOverride)) return trLangOverride;
      const savedTr = getSetting(TR_LANG_KEY);
      if (SUPPORTED_TR_LANGS.has(savedTr)) return savedTr;
      return "fr";
    }
    return "ar";
  }

  const { openHashiya, attachPearls } = createHashiya({
    loadHadithManifest,
    loadSuraHadiths,
    preferredLang,
  });

  async function attachHadithDrawer(detailsEl, sura) {
    const manifest = await loadHadithManifest();
    const sMeta = manifest?.suras?.[sura];
    const existing = detailsEl.querySelector("[data-sura-hadiths-drawer]");
    if (!sMeta || !sMeta.total) {
      if (existing) existing.remove();
      return;
    }
    let drawer = existing;
    if (!drawer) {
      drawer = document.createElement("div");
      drawer.className = "sura-hadiths-drawer";
      drawer.setAttribute("data-sura-hadiths-drawer", "");
      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "sura-hadiths-more hashiya-inline-open";
      openBtn.addEventListener("click", () => openHashiya(sura, null));
      drawer.appendChild(openBtn);
      detailsEl.appendChild(drawer);
    }
    const openBtn = drawer.querySelector("button");
    if (openBtn) {
      openBtn.textContent = trStr(
        `◆ فتح الحاشية النبوية الجانبية (${sMeta.total} حديثاً مرتبطاً)`,
        `◆ Ouvrir la Hâshiya Sunna (${sMeta.total} hadiths liés)`,
        `◆ Open Living Sunnah Hashiya (${sMeta.total} linked hadiths)`
      );
    }
  }

  async function fill(detailsEl, trLangOverride = "") {
    const sura = detailsEl.dataset.suraContext;
    const body = detailsEl.querySelector("[data-sura-context-body]");
    if (!sura || !body) return;
    const data = await loadAll();
    const entry = data?.[sura];
    if (!entry) return;
    const lang = preferredLang(trLangOverride);
    body.lang = lang;
    body.dir = lang === "ar" ? "rtl" : "ltr";
    body.textContent = entry[lang] || entry.ar || "";
    attachHadithDrawer(detailsEl, sura);
  }

  function attach(scope = document, trLangOverride = "") {
    if (!document.documentElement.dataset.suraContextSrc) return;
    for (const det of scope.querySelectorAll("[data-sura-context]")) {
      det.hidden = false;
      const sum = det.querySelector("summary");
      if (sum) {
        sum.textContent = trStr(
          "سياق النزول والسيرة",
          "Contexte historique (Sîra)",
          "Historical context (Sirah)"
        );
      }
      if (!wired.has(det)) {
        wired.add(det);
        det.addEventListener("toggle", () => {
          if (det.open) fill(det);
        });
      }
      if (det.open) fill(det, trLangOverride);
    }
    attachPearls(scope);
  }

  return { attach };
}

const suraContext = createSuraContextLoader();

export { createSuraContextLoader, suraContext };
