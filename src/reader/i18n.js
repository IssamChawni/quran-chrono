import { LEGACY_FR_TR_KEY, SUPPORTED_TR_LANGS, THEME_LABELS, TR_LANG_KEY, TR_MODE_KEY, UI_STRINGS } from "./config.js";
import {
  DIVISION_PREFIXES,
  LANG_KEY,
  MAKKI_END_YEAR,
  SUPPORTED_UI_LANGS,
  TAJWEED_LABELS_BY_LANG,
  THEME_LABELS_BY_LANG,
  UI_EN,
  UI_FR,
} from "./config.js";
import { getSetting, saveSetting } from "./state.js";
import { syncIndexCounts } from "./riwaya.js";
import { suraContext } from "./sura-context.js";
import { trData } from "./translations.js";

function currentUiLang() {
  const lg = document.documentElement.dataset.uiLang;
  return SUPPORTED_UI_LANGS.has(lg) ? lg : "ar";
}

function isLtrUi() {
  return currentUiLang() !== "ar";
}

function trStr(ar, fr, en) {
  const lg = currentUiLang();
  if (lg === "fr") return fr;
  if (lg === "en") return en;
  return ar;
}

function themeLabel(key) {
  const map = THEME_LABELS_BY_LANG[currentUiLang()] || THEME_LABELS;
  return map[key] || THEME_LABELS[key] || "";
}

function formatDivisionUi(division, lang = currentUiLang()) {
  if (!division || lang === "ar") return division || "";
  const numMatch = /(\d+)/.exec(division);
  const num = numMatch ? numMatch[1] : "";
  if (division.startsWith("ربع ")) return `Hizb ${num} · ¼`;
  if (division.startsWith("نصف ")) return `Hizb ${num} · ½`;
  if (division.startsWith("ثلاثة أرباع ")) return `Hizb ${num} · ¾`;
  return num ? `Hizb ${num}` : division;
}


const i18nOriginalAr = new WeakMap();
const i18nOriginalAria = new WeakMap();
const langChangeListeners = new Set();

function syncVerseButtonLabels(scope = document) {
  const ui = currentUiLang();
  for (const btn of scope.querySelectorAll("button.verse-number")) {
    const aya = btn.previousElementSibling;
    const sura = aya?.dataset?.sura || "";
    const ayah = aya?.dataset?.ayah || "";
    if (!sura || !ayah) continue;
    if (ui === "fr") {
      btn.setAttribute("aria-label", `Sélectionner le verset ${ayah} de ${trData.formatSuraUi(sura, "fr")}`);
    } else if (ui === "en") {
      btn.setAttribute("aria-label", `Select verse ${ayah} of ${trData.formatSuraUi(sura, "en")}`);
    } else {
      btn.setAttribute("aria-label", `تمييز الآية ${ayah} من سورة ${sura}`);
    }
  }
}

function updateDocumentTitle(pageOverride = null) {
  const ui = currentUiLang();
  const book = "القرآن المرتّب";
  const main = document.getElementById("main");
  const kind = main?.dataset.pageKind || main?.dataset.reader || "";
  if (kind === "sommaire") {
    document.title = `${trStr("الفهرس", "Sommaire", "Contents")} · ${book}`;
  } else if (kind === "tajweed") {
    document.title = `${trStr("دليل ألوان التجويد", "Guide du Tajwid", "Tajwid Guide")} · ${book}`;
  } else if (kind === "mushaf") {
    const pageNum = Number(pageOverride);
    const mLabel = trStr("المصحف", "Mushaf", "Mushaf");
    document.title = Number.isInteger(pageNum) && pageNum > 0
      ? `${trStr(`صفحة ${pageNum}`, `Page ${pageNum}`, `Page ${pageNum}`)} · ${mLabel} · ${book}`
      : `${trStr("ترتيب المصحف", "Ordre du Mushaf", "Mushaf Order")} · ${book}`;
  } else if (kind === "scroll") {
    const pageNum = Number(pageOverride);
    document.title = Number.isInteger(pageNum) && pageNum > 0
      ? `${trStr(`صفحة ${pageNum}`, `Page ${pageNum}`, `Page ${pageNum}`)} · ${book}`
      : `${trStr("القراءة المتواصلة", "Lecture continue", "Continuous reading")} · ${book}`;
  } else if (kind === "pages") {
    const leaf = main?.querySelector("[data-thomon]");
    const pageNum = Number(pageOverride || leaf?.dataset.thomon || 1);
    document.title = `${trStr(`صفحة ${pageNum}`, `Page ${pageNum}`, `Page ${pageNum}`)} · ${book}`;
  }
  const descMeta = document.querySelector('meta[name="description"]');
  if (descMeta && ui !== "ar") {
    descMeta.setAttribute(
      "content",
      ui === "fr"
        ? "Le Coran dans l'ordre chronologique de révélation — lecture arabe, française et anglaise, par pages ou défilement."
        : "The Qur'an in chronological order of revelation — Arabic, English, and French reading by pages or continuous scroll."
    );
  }
}

function applyStaticI18n(lang) {
  const ui = SUPPORTED_UI_LANGS.has(lang) ? lang : "ar";
  const isLtr = ui !== "ar";
  const dict = UI_STRINGS[ui] || null;
  const docRoot = document.documentElement;
  docRoot.lang = ui;
  docRoot.dir = isLtr ? "ltr" : "rtl";
  if (isLtr) docRoot.dataset.uiLang = ui;
  else delete docRoot.dataset.uiLang;

  for (const el of document.querySelectorAll("[data-i18n]")) {
    const key = el.dataset.i18n;
    if (!i18nOriginalAr.has(el)) {
      i18nOriginalAr.set(el, el.innerHTML);
    }
    if (dict && Object.prototype.hasOwnProperty.call(dict, key)) {
      el.textContent = dict[key];
    } else if (!isLtr && i18nOriginalAr.has(el)) {
      el.innerHTML = i18nOriginalAr.get(el);
    }
  }

  for (const el of document.querySelectorAll("[data-i18n-aria]")) {
    const key = el.dataset.i18nAria;
    if (!i18nOriginalAria.has(el)) {
      i18nOriginalAria.set(el, el.getAttribute("aria-label") || "");
    }
    if (dict && Object.prototype.hasOwnProperty.call(dict, key)) {
      el.setAttribute("aria-label", dict[key]);
    } else if (!isLtr && i18nOriginalAria.has(el)) {
      el.setAttribute("aria-label", i18nOriginalAria.get(el));
    }
  }

  for (const link of document.querySelectorAll("[data-example-sura]")) {
    const sura = link.dataset.exampleSura || "";
    if (sura) link.textContent = trData.formatSuraUi(sura, ui);
  }

  for (const sel of document.querySelectorAll("[data-lang-select]")) {
    sel.hidden = false;
    sel.value = ui;
  }

  // Placeholders
  const noteInput = document.querySelector("[data-note-input]");
  if (noteInput) {
    noteInput.placeholder = trStr(
      "خاطرة قصيرة استوقفتك في هذه الآية (اختياري، حتى 180 حرفًا)…",
      "Courte réflexion personnelle (optionnel, 180 car. max)…",
      "Short personal reflection (optional, 180 chars max)…"
    );
  }
  const suraFilter = document.querySelector("[data-sura-filter]");
  if (suraFilter) {
    suraFilter.placeholder = trStr(
      "مثال: البقرة، مريم، 96…",
      "Ex. : Baqara, Vache, Marie, mecquoise, 96…",
      "e.g. Baqarah, Cow, Mary, Meccan, 96…"
    );
  }
  const verseSearch = document.querySelector("[data-verse-search-input]");
  if (verseSearch) {
    verseSearch.placeholder = trStr(
      "مثال: اقرأ باسم ربك، الله نور السماوات…",
      "Ex. : اقرأ باسم ربك، الله نور السماوات…",
      "e.g. اقرأ باسم ربك، الله نور السماوات…"
    );
  }

  // Sommaire thematic legend & Tajweed legend
  for (const li of document.querySelectorAll("[data-theme-legend]")) {
    const lbl = li.querySelector("[data-theme-label]");
    const key = li.dataset.themeLegend;
    if (lbl && key) lbl.textContent = themeLabel(key);
  }
  const tjMap = TAJWEED_LABELS_BY_LANG[ui] || null;
  for (const li of document.querySelectorAll("[data-tajweed-legend]")) {
    const lbl = li.querySelector("[data-tajweed-label]");
    const code = li.dataset.tajweedLegend;
    if (!lbl || !code) continue;
    if (!i18nOriginalAr.has(lbl)) i18nOriginalAr.set(lbl, lbl.textContent);
    lbl.textContent = tjMap ? (tjMap[code] || i18nOriginalAr.get(lbl)) : i18nOriginalAr.get(lbl);
  }

  // Sommaire Hizb list
  for (const link of document.querySelectorAll("[data-hizb-list] [data-hizb-num]")) {
    const span = link.querySelector("span");
    const n = link.dataset.hizbNum;
    if (span && n) span.textContent = isLtr ? `Hizb ${n}` : `الحزب ${n}`;
  }

  // Sommaire 114 suras list
  for (const li of document.querySelectorAll("[data-sura-list] > li")) {
    const nameEl = li.querySelector(".sura-item-name");
    if (!nameEl) continue;
    const { arName = "", frName, frMeaning = "", enName, enMeaning = "" } = li.dataset;
    nameEl.textContent = trStr(`سورة ${arName}`, `${frName || arName} — ${frMeaning}`, `${enName || arName} — ${enMeaning}`);
  }
  syncIndexCounts();

  syncRevelationProgressLang(document);
  syncVerseButtonLabels(document);
  trData.syncTopicTitles(document);
  suraContext.attach(document);
  updateDocumentTitle();

  if (SUPPORTED_TR_LANGS.has(ui)) {
    trData.loadManifest(ui).then(() => {
      for (const link of document.querySelectorAll("[data-example-sura]")) {
        const sura = link.dataset.exampleSura || "";
        if (sura) link.textContent = trData.formatSuraUi(sura, currentUiLang());
      }
      syncVerseButtonLabels(document);
    });
  }
  for (const fn of langChangeListeners) fn(ui);
}

function initLanguageSwitcher() {
  const saved = getSetting(LANG_KEY);
  const rawTrMode = getSetting(TR_MODE_KEY) || getSetting(LEGACY_FR_TR_KEY);
  const savedTrLang = getSetting(TR_LANG_KEY);
  const trActive = rawTrMode === "only" || rawTrMode === "bilingual" || rawTrMode === "on" || rawTrMode === "1";
  let initial = SUPPORTED_UI_LANGS.has(saved) ? saved : "ar";
  if (trActive && SUPPORTED_TR_LANGS.has(savedTrLang) && document.getElementById("main")?.dataset.reader) {
    initial = savedTrLang;
  }
  applyStaticI18n(initial);
  for (const sel of document.querySelectorAll("[data-lang-select]")) {
    sel.addEventListener("change", () => {
      const next = SUPPORTED_UI_LANGS.has(sel.value) ? sel.value : "ar";
      saveSetting(LANG_KEY, next);
      if (SUPPORTED_TR_LANGS.has(next)) {
        saveSetting(TR_LANG_KEY, next);
      }
      applyStaticI18n(next);
    });
  }
}


function formatRevelationPeriod(year) {
  const num = Number(year);
  const ui = currentUiLang();
  if (ui === "fr") {
    return num > MAKKI_END_YEAR ? `Médinoise · ${num - MAKKI_END_YEAR} H` : "Mecquoise";
  }
  if (ui === "en") {
    return num > MAKKI_END_YEAR ? `Medinan · ${num - MAKKI_END_YEAR} AH` : "Meccan";
  }
  return num > MAKKI_END_YEAR ? `مدنية · ${num - MAKKI_END_YEAR} هـ` : "مكية";
}

function formatAbbrevRevelationDate(year) {
  const num = Number(year);
  if (!Number.isFinite(num) || num < 1 || num > 23) return "";
  const ui = currentUiLang();
  if (ui === "fr") {
    return num > MAKKI_END_YEAR ? `Méd. ${num - MAKKI_END_YEAR} H` : `Mecq. ~${num}`;
  }
  if (ui === "en") {
    return num > MAKKI_END_YEAR ? `Med. ${num - MAKKI_END_YEAR} AH` : `Mec. ~${num}`;
  }
  return num > MAKKI_END_YEAR ? `مدنية ${num - MAKKI_END_YEAR} هـ` : `مكية ~${num}`;
}

function syncRevelationProgressLang(scope = document) {
  const ui = currentUiLang();
  for (const progress of scope.querySelectorAll("[data-revelation-progress]")) {
    const year = progress.dataset.year || progress.getAttribute("aria-valuenow");
    const num = Number(year);
    const total = progress.getAttribute("aria-valuemax") || "23";
    progress.setAttribute(
      "aria-label",
      trStr("تقدير زمن نزول السورة", "Estimation de la période de révélation", "Estimated revelation period")
    );
    if (num) {
      let vt;
      if (ui === "fr") {
        vt = num > MAKKI_END_YEAR
          ? `Médinoise · ~An ${num} sur ${total} (${num - MAKKI_END_YEAR} H)`
          : `Mecquoise · ~An ${num} sur ${total}`;
      } else if (ui === "en") {
        vt = num > MAKKI_END_YEAR
          ? `Medinan · ~Year ${num} of ${total} (${num - MAKKI_END_YEAR} AH)`
          : `Meccan · ~Year ${num} of ${total}`;
      } else {
        vt = num > MAKKI_END_YEAR
          ? `مدنية · نحو السنة ${num} من ${total} (${num - MAKKI_END_YEAR} هـ)`
          : `مكية · نحو السنة ${num} من ${total}`;
      }
      progress.setAttribute("aria-valuetext", vt);
      const periodEl = progress.querySelector("[data-revelation-period]");
      if (periodEl) {
        const periodKey = num > MAKKI_END_YEAR ? "madani" : "makki";
        periodEl.className = `period-badge period-badge-${periodKey}`;
        periodEl.dataset.period = periodKey;
        periodEl.textContent = formatRevelationPeriod(num);
      }
    }
    const prefixEl = progress.querySelector("[data-rev-prefix]");
    if (prefixEl) prefixEl.textContent = trStr("تقدير نزول السورة", "Révélation estimée", "Estimated revelation");
    const infoEl = progress.querySelector("[data-rev-info]");
    if (infoEl) {
      infoEl.textContent = ui === "ar" ? "؟" : "?";
      infoEl.setAttribute(
        "aria-label",
        trStr("توضيح تقدير سنوات النزول", "Explication de la chronologie de révélation", "Explanation of revelation chronology")
      );
    }
  }
}

function updateRevelationProgress(leaf, verse, force = false) {
  const progress = leaf?.querySelector("[data-revelation-progress]");
  const sura = (verse ? document.getElementById(verse)?.closest(".sura") : null) ?? leaf?.querySelector(".sura");
  const year = sura?.dataset.revelationYear;
  if (!progress || !year || (!force && progress.getAttribute("aria-valuenow") === year)) return;

  const total = progress.getAttribute("aria-valuemax") || "23";
  progress.dataset.year = year;
  progress.setAttribute("aria-valuenow", year);
  syncRevelationProgressLang(progress.parentElement || document);
  const bdi = progress.querySelector("bdi");
  if (bdi) bdi.textContent = `~${year} / ${total}`;
}


function formatDivision(hizbNum, quarterIdx) {
  const prefix = DIVISION_PREFIXES[quarterIdx] || "";
  return `${prefix}الحزب ${hizbNum}`;
}


export {
  currentUiLang,
  isLtrUi,
  trStr,
  themeLabel,
  formatDivisionUi,
  formatDivision,
  i18nOriginalAr,
  langChangeListeners,
  syncVerseButtonLabels,
  updateDocumentTitle,
  applyStaticI18n,
  initLanguageSwitcher,
  formatRevelationPeriod,
  formatAbbrevRevelationDate,
  syncRevelationProgressLang,
  updateRevelationProgress,
};
