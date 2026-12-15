import { MAKKI_END_YEAR } from "./config.js";
import { formatDivisionUi } from "./i18n.js";
import { isWarsh, warshCounts } from "./riwaya.js";
import { lastVerseMarker } from "./tajweed.js";
import {
  SUPPORTED_TR_LANGS,
  TR_LANG_KEY,
  TR_MODE_KEY,
} from "./config.js";
import { dom } from "./dom.js";
import { currentUiLang, i18nOriginalAr, trStr } from "./i18n.js";
import { getSetting } from "./state.js";

function createTranslationLoader() {
  const docRoot = document.documentElement;
  const rootPrefix = docRoot.dataset.root || "";
  const manifests = new Map();
  const manifestPromises = new Map();
  const chunkCaches = new Map();
  const chunkPromises = new Map();
  const readyListeners = new Set();

  function manifestUrlFor(lang) {
    if (!SUPPORTED_TR_LANGS.has(lang)) return "";
    const key = `tr${lang[0].toUpperCase()}${lang.slice(1)}`;
    return docRoot.dataset[key] || "";
  }

  function loadManifest(lang) {
    const url = manifestUrlFor(lang);
    if (!url) return Promise.resolve(null);
    if (manifests.has(lang)) return Promise.resolve(manifests.get(lang));
    if (!manifestPromises.has(lang)) {
      manifestPromises.set(
        lang,
        fetch(url)
          .then(res => {
            if (!res.ok) throw new Error(`TR(${lang}) Manifest HTTP ${res.status}`);
            return res.json();
          })
          .then(data => {
            manifests.set(lang, data);
            for (const fn of readyListeners) fn(lang, data);
            return data;
          })
          .catch(() => {
            manifestPromises.delete(lang);
            return null;
          })
      );
    }
    return manifestPromises.get(lang);
  }

  function getSuraName(arName, lang = currentUiLang()) {
    const mf = manifests.get(lang);
    const entry = mf?.suraNames?.[arName];
    return entry ? entry[0] : arName;
  }

  function getTopicTitle(arTitle, lang = currentUiLang()) {
    if (!arTitle) return "";
    return manifests.get(lang)?.topicTitles?.[arTitle] || "";
  }

  function getCitationSource(lang) {
    return manifests.get(lang)?.citationSource || (lang === "en" ? "Saheeh International / QuranEnc.com" : "Trad. Rachid Maach / QuranEnc.com");
  }

  function formatSuraUi(arName, lang = currentUiLang()) {
    if (!arName) return "";
    if (lang === "fr") return `Sourate ${getSuraName(arName, "fr")}`;
    if (lang === "en") return `Surah ${getSuraName(arName, "en")}`;
    return `سورة ${arName}`;
  }

  function activeTopicLang(preferredTrLang) {
    if (docRoot.hasAttribute("data-translation") && SUPPORTED_TR_LANGS.has(preferredTrLang)) {
      return preferredTrLang;
    }
    const ui = currentUiLang();
    return SUPPORTED_TR_LANGS.has(ui) ? ui : "";
  }

  function syncTopicTitles(scope = document, preferredTrLang = getSetting(TR_LANG_KEY) || "fr") {
    const lang = activeTopicLang(preferredTrLang);
    if (lang && !manifests.has(lang)) loadManifest(lang);
    for (const el of scope.querySelectorAll(".thematic-title, .easy-topic-heading")) {
      if (!i18nOriginalAr.has(el)) {
        i18nOriginalAr.set(el, el.innerHTML);
        el.dataset.arTopic = el.textContent.replace(/\s+/g, " ").trim();
      }
      if (lang) {
        const translated = getTopicTitle(el.dataset.arTopic, lang);
        if (translated) {
          el.textContent = translated;
          el.lang = lang;
          el.dir = "ltr";
        }
      } else {
        el.innerHTML = i18nOriginalAr.get(el);
        el.removeAttribute("lang");
        el.removeAttribute("dir");
      }
    }
    for (const marker of scope.querySelectorAll("[data-sajda-marker]")) {
      const lbl = marker.querySelector(".sajda-label");
      if (lang === "fr") {
        if (lbl) lbl.textContent = "Sajda";
        marker.title = "Prosternation de récitation (Sajda)";
        marker.lang = "fr";
        marker.dir = "ltr";
      } else if (lang === "en") {
        if (lbl) lbl.textContent = "Sajdah";
        marker.title = "Prostration of recitation (Sajdah)";
        marker.lang = "en";
        marker.dir = "ltr";
      } else {
        if (lbl) lbl.textContent = "سجدة";
        marker.title = "سجدة تلاوة";
        marker.lang = "ar";
        marker.dir = "rtl";
      }
    }
    for (const seal of scope.querySelectorAll("[data-sura-close]")) {
      const arSura = seal.dataset.suraClose || "";
      const lbl = seal.querySelector(".sura-close-label");
      if (!arSura || !lbl) continue;
      if (lang === "fr") {
        lbl.textContent = `Fin · ${formatSuraUi(arSura, "fr")}`;
        seal.lang = "fr";
        seal.dir = "ltr";
      } else if (lang === "en") {
        lbl.textContent = `End · ${formatSuraUi(arSura, "en")}`;
        seal.lang = "en";
        seal.dir = "ltr";
      } else {
        lbl.textContent = `تمّت سورة ${arSura}`;
        seal.lang = "ar";
        seal.dir = "rtl";
      }
    }
    for (const med of scope.querySelectorAll(".sura-medallion")) {
      const lbl = med.querySelector(".sura-medallion-label");
      const val = med.querySelector(".sura-medallion-val");
      if (lbl) {
        if (!i18nOriginalAr.has(lbl)) i18nOriginalAr.set(lbl, lbl.textContent.trim());
        const origLbl = i18nOriginalAr.get(lbl);
        if (lang === "fr") {
          lbl.textContent = origLbl === "آياتها" ? "Versets" : origLbl === "مدنية" ? "Médinoise" : origLbl === "مكية" ? "Mecquoise" : origLbl;
        } else if (lang === "en") {
          lbl.textContent = origLbl === "آياتها" ? "Verses" : origLbl === "مدنية" ? "Medinan" : origLbl === "مكية" ? "Meccan" : origLbl;
        } else {
          lbl.textContent = origLbl;
        }
      }
      if (val) {
        if (!i18nOriginalAr.has(val)) i18nOriginalAr.set(val, val.textContent.trim());
        const order = med.closest(".sura")?.dataset.revelationOrder || med.closest(".leaf")?.querySelector(".sura")?.dataset.revelationOrder;
        const origVal = (isWarsh() && i18nOriginalAr.get(lbl) === "آياتها" && order)
          ? String(warshCounts[Number(order) - 1]) : i18nOriginalAr.get(val);
        val.textContent = lang ? origVal.replace(/(\d+)\s*هـ/, lang === "en" ? "$1 AH" : "$1 H") : origVal;
      }
      med.dir = lang ? "ltr" : "rtl";
    }
    for (const divEl of scope.querySelectorAll(".division:not(.division-sajda)")) {
      if (!i18nOriginalAr.has(divEl)) {
        i18nOriginalAr.set(divEl, divEl.innerHTML);
        divEl.dataset.arDivision = divEl.textContent.replace(/\s+/g, " ").trim();
      }
      if (lang) {
        divEl.textContent = formatDivisionUi(divEl.dataset.arDivision || "", lang);
        divEl.lang = lang;
        divEl.dir = "ltr";
      } else {
        divEl.innerHTML = i18nOriginalAr.get(divEl);
        divEl.removeAttribute("lang");
        divEl.removeAttribute("dir");
      }
    }
  }

  async function loadChunkByIndex(lang, chunkIndex) {
    const mf = await loadManifest(lang);
    if (!mf) return null;
    if (chunkIndex < 0 || chunkIndex >= mf.chunks.length) return null;
    const cacheKey = `${lang}:${chunkIndex}`;
    if (chunkCaches.has(cacheKey)) return chunkCaches.get(cacheKey);
    if (!chunkPromises.has(cacheKey)) {
      const url = `${rootPrefix}${mf.chunks[chunkIndex]}`;
      chunkPromises.set(
        cacheKey,
        fetch(url)
          .then(res => {
            if (!res.ok) throw new Error(`TR(${lang}) Chunk HTTP ${res.status}`);
            return res.json();
          })
          .then(data => {
            chunkCaches.set(cacheKey, data);
            return data;
          })
          .catch(() => {
            chunkPromises.delete(cacheKey);
            return null;
          })
      );
    }
    return chunkPromises.get(cacheKey);
  }

  async function loadChunkForPage(lang, pageNum) {
    const mf = await loadManifest(lang);
    if (!mf) return null;
    return loadChunkByIndex(lang, Math.floor((pageNum - 1) / mf.chunkSize));
  }

  function clearLeafTranslations(article) {
    for (const node of article.querySelectorAll(".tr-translation, .tr-basmala, .tr-sura-heading, .tr-revelation-year")) {
      node.remove();
    }
    delete article.dataset.trLang;
  }

  function formatYearLine(year, lang) {
    if (lang === "en") {
      return year > MAKKI_END_YEAR
        ? `Medinan · ~Year ${year} of prophethood (${year - MAKKI_END_YEAR} AH)`
        : `Meccan · ~Year ${year} of prophethood`;
    }
    return year > MAKKI_END_YEAR
      ? `Médinoise · ~An ${year} de la mission (${year - MAKKI_END_YEAR} H)`
      : `Mecquoise · ~An ${year} de la mission`;
  }

  async function populateLeaf(leaf, lang) {
    if (!leaf || !SUPPORTED_TR_LANGS.has(lang)) return;
    const article = leaf.classList.contains("leaf") ? leaf : leaf.querySelector(".leaf");
    if (!article || article.dataset.trLang === lang) return;
    const pageNum = Number(article.dataset.thomon || leaf.dataset.thomon || 0);
    if (!pageNum) return;
    article.dataset.trWanted = lang;
    let mf;
    let versesMap = null;
    if (article.dataset.trChunks) {
      const idxList = article.dataset.trChunks.split(",").map(Number).filter(n => Number.isInteger(n) && n >= 0);
      const [loadedMf, ...chunks] = await Promise.all([
        loadManifest(lang),
        ...idxList.map(idx => loadChunkByIndex(lang, idx)),
      ]);
      mf = loadedMf;
      if (mf && chunks.some(c => c && c.v)) {
        versesMap = Object.assign({}, ...chunks.filter(c => c && c.v).map(c => c.v));
      }
    } else {
      const [loadedMf, chunk] = await Promise.all([loadManifest(lang), loadChunkForPage(lang, pageNum)]);
      mf = loadedMf;
      if (chunk && chunk.v) versesMap = chunk.v;
    }
    if (!mf || !versesMap) return;
    if (article.dataset.trWanted !== lang || article.dataset.trLang === lang) return;

    clearLeafTranslations(article);

    for (const titleEl of article.querySelectorAll(".leaf-title, .sura-title")) {
      const arName = titleEl.textContent.replace(/^سورة\s+/, "").trim();
      const entry = mf.suraNames?.[arName];
      const prefix = mf.suraPrefix || (lang === "en" ? "Surah" : "Sourate");
      const titleText = entry ? `${prefix} ${entry[0]} — ${entry[1]}` : `${prefix} ${arName}`;
      const h = document.createElement("span");
      h.className = "tr-sura-heading";
      h.lang = lang;
      h.dir = "ltr";
      h.textContent = titleText;
      titleEl.after(h);
    }

    for (const revEl of article.querySelectorAll(".revelation-year")) {
      const suraSec = revEl.closest(".sura") || article.querySelector(".sura");
      const year = Number(suraSec?.dataset.revelationYear || article.querySelector("[data-revelation-progress]")?.dataset.year || 0);
      if (!year) continue;
      const p = document.createElement("p");
      p.className = "tr-revelation-year";
      p.lang = lang;
      p.dir = "ltr";
      p.textContent = formatYearLine(year, lang);
      revEl.after(p);
    }

    for (const bp of article.querySelectorAll("p.basmala")) {
      const trB = document.createElement("p");
      trB.className = "tr-basmala";
      trB.lang = lang;
      trB.dir = "ltr";
      trB.textContent = mf.basmala || "";
      bp.after(trB);
    }

    for (const aya of article.querySelectorAll(".aya")) {
      const entry = versesMap[aya.id];
      if (!entry) continue;
      const anchorNode = lastVerseMarker(aya);
      const wrap = dom("span", {
        cls: "tr-translation", lang, dir: "ltr",
        data: { trFor: aya.id, trText: entry[0], trLang: lang },
      }, dom("span", { cls: "tr-translation-num", text: `${aya.id.split("-v")[1]}.` }));

      if (entry[1]) {
        const det = document.createElement("details");
        det.className = "tr-footnote";
        const sum = document.createElement("summary");
        sum.textContent = mf.noteLabel || "Note";
        sum.title = mf.noteTitle || "Note";
        const p = document.createElement("p");
        p.textContent = entry[1];
        det.append(sum, p);

        const parts = entry[0].split(/(\[\d+\])/g);
        for (const part of parts) {
          if (!part) continue;
          if (/^\[\d+\]$/.test(part)) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "tr-fn-ref";
            btn.textContent = part;
            btn.setAttribute("aria-expanded", "false");
            btn.setAttribute(
              "aria-label",
              lang === "en" ? `Footnote ${part.slice(1, -1)}` : `Note ${part.slice(1, -1)}`
            );
            btn.addEventListener("click", event => {
              event.stopPropagation();
              det.open = !det.open;
              btn.setAttribute("aria-expanded", String(det.open));
            });
            wrap.append(btn);
          } else {
            wrap.append(part);
          }
        }
        wrap.append(det);
      } else {
        wrap.append(entry[0]);
      }
      anchorNode.after(wrap);
    }
    article.dataset.trLang = lang;
    syncTopicTitles(article, lang);
  }

  return {
    loadManifest,
    getSuraName,
    getTopicTitle,
    getCitationSource,
    formatSuraUi,
    syncTopicTitles,
    populateLeaf,
    onManifestReady(fn) {
      readyListeners.add(fn);
      for (const [lg, data] of manifests.entries()) fn(lg, data);
    },
  };
}

const trData = createTranslationLoader();


export { createTranslationLoader, trData };
