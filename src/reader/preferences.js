import { resolveTheme } from "./dom.js";
import { trStr } from "./i18n.js";
import { syncIndexCounts } from "./riwaya.js";
import {
  DARK_PALETTE_KEY,
  LANG_KEY,
  LEGACY_FR_TR_KEY,
  RIWAYA_KEY,
  SUPPORTED_TR_LANGS,
  THEME_KEY,
  TR_LANG_KEY,
  TR_MODE_KEY,
  VALID_DARK_PALETTES,
  VALID_SIZES,
  VALID_THEMES,
} from "./config.js";
import { applyThemeToDocument, setPressed } from "./dom.js";
import { applyStaticI18n, currentUiLang, syncVerseButtonLabels } from "./i18n.js";
import { applyRiwaya, isWarsh } from "./riwaya.js";
import { getSetting, saveSetting } from "./state.js";
import { suraContext } from "./sura-context.js";
import { populateTajweed } from "./tajweed.js";
import { trData } from "./translations.js";

function createPreferences(main, settings, { getActiveLeaves, getSelectedVerse, preservePosition, onEasyReadingChange, selection }) {
  const riwayaButtons = settings.querySelectorAll("[data-riwaya-choice]");
  const warshInfo = settings.querySelector("[data-warsh-info]");
  let lastTrMode;
  const docRoot = document.documentElement;
  const trLangSelect = settings?.querySelector("[data-tr-lang-select]");
  const trLangWrap = settings?.querySelector("[data-tr-lang-wrap]");
  const trModeButtons = settings ? settings.querySelectorAll("[data-tr-mode-choice]") : [];
  const trSelect = main.querySelector("[data-tr-select]");
  const themeButtons = settings ? settings.querySelectorAll("[data-theme-choice]") : [];
  const darkPaletteRow = settings?.querySelector("[data-dark-palette-row]");
  const darkPaletteButtons = settings ? settings.querySelectorAll("[data-dark-palette-choice]") : [];
  const sizeButtons = settings ? settings.querySelectorAll("[data-size]") : [];
  const tajweedToggle = document.querySelector("[data-tajweed-toggle]");
  const thematicToggle = main.querySelector("[data-thematic-toggle]");
  const easyReadingToggle = document.querySelector("[data-easy-reading-toggle]");
  const verseNumbersToggle = document.querySelector("[data-verse-numbers-toggle]");
  const darkMedia = window.matchMedia?.("(prefers-color-scheme: dark)");

  const keys = {
    theme: THEME_KEY,
    darkPalette: DARK_PALETTE_KEY,
    size: "quran-chrono-size",
    tajweed: "quran-chrono-tajweed",
    warshTajweed: "quran-chrono-warsh-tajweed",
    trLang: TR_LANG_KEY,
    trMode: TR_MODE_KEY,
    thematic: "quran-chrono-thematic",
    easyReading: "quran-chrono-easy-reading",
    verseNumbers: "quran-chrono-verse-numbers",
  };

  const state = {
    riwaya: "",
    theme: "auto",
    darkPalette: "nuit-bleue",
    size: "normal",
    tajweed: true,
    warshTajweed: false,
    trLang: "fr",
    trMode: "off",
    thematic: false,
    easyReading: false,
    verseNumbers: true,
  };

  function syncLeafVerseAccessibility(leaf) {
    const numbersHidden = state.easyReading && !state.verseNumbers;
    const selected = getSelectedVerse();
    for (const verse of leaf.querySelectorAll(".aya")) {
      if (verse.hasAttribute("data-warsh-fragment")) continue;
      if (numbersHidden) {
        verse.tabIndex = 0;
        verse.setAttribute("role", "button");
        verse.setAttribute("aria-pressed", String(verse === selected));
      } else if (verse.hasAttribute("role")) {
        verse.removeAttribute("tabindex");
        verse.removeAttribute("role");
        verse.removeAttribute("aria-pressed");
      }
    }
  }

  function render() {
    applyThemeToDocument(state.theme, state.darkPalette);
    for (const button of themeButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.themeChoice === state.theme));
    }
    const isDarkEffective = resolveTheme(state.theme) === "dark";
    if (darkPaletteRow) darkPaletteRow.hidden = !isDarkEffective;
    for (const button of darkPaletteButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.darkPaletteChoice === state.darkPalette));
    }

    if (state.size === "normal") delete docRoot.dataset.fontSize;
    else docRoot.dataset.fontSize = state.size;
    for (const button of sizeButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.size === state.size));
    }

    // Translations use the Hafs index; retain the Arabic reading preference for later.
    const trOnly = state.trMode === "only";
    const edition = trOnly ? "hafs" : state.riwaya;
    const warsh = edition === "warsh";
    const changed = docRoot.dataset.riwaya !== edition;
    docRoot.dataset.riwaya = edition;
    setPressed(riwayaButtons, b => b.dataset.riwayaChoice === edition);
    warshInfo.hidden = !warsh;

    const trActive = state.trMode !== "off";
    if (trActive) {
      docRoot.setAttribute("data-translation", state.trMode);
    } else {
      docRoot.removeAttribute("data-translation");
    }
    if (trLangSelect) trLangSelect.value = state.trLang;
    if (trLangWrap) trLangWrap.hidden = !trActive;
    const colors = warsh ? state.warshTajweed : state.tajweed;
    docRoot.toggleAttribute("data-tajweed-colors", colors);
    setPressed(trModeButtons, b => b.dataset.trModeChoice === state.trMode);
    if (trSelect) {
      trSelect.hidden = false;
      trSelect.value = trActive ? `${state.trLang}:${state.trMode}` : "off";
    }
    for (const leaf of getActiveLeaves()) {
      applyRiwaya(leaf, warsh, selection?.getBookmarkedIds(), state.easyReading);
      populateTajweed(leaf);
      if (trActive) trData.populateLeaf(leaf, state.trLang);
      trData.syncTopicTitles(leaf, state.trLang);
    }
    suraContext.attach(document, state.trLang);

    if (changed || lastTrMode !== state.trMode) selection?.syncRiwaya();
    lastTrMode = state.trMode;
    if (changed) {
      syncIndexCounts();
      document.dispatchEvent(new Event("riwaya-change"));
    }
    if (tajweedToggle) {
      tajweedToggle.hidden = trOnly;
      const tajweedDisabled = trOnly;
      tajweedToggle.setAttribute("aria-checked", String(colors));
      tajweedToggle.disabled = tajweedDisabled;
      tajweedToggle.setAttribute("aria-disabled", String(tajweedDisabled));
      if (trOnly) {
        tajweedToggle.title = trStr(
          "متاح عند إظهار النص العربي",
          "Disponible lorsque le texte arabe est affiché",
          "Available when Arabic text is displayed"
        );
      } else {
        tajweedToggle.removeAttribute("title");
      }
    }

    docRoot.toggleAttribute("data-thematic", state.thematic);
    thematicToggle?.setAttribute("aria-pressed", String(state.thematic));

    docRoot.toggleAttribute("data-easy-reading", state.easyReading);
    if (easyReadingToggle) easyReadingToggle.hidden = false;
    if (easyReadingToggle) {
      easyReadingToggle.setAttribute("aria-pressed", String(state.easyReading));
      easyReadingToggle.disabled = trOnly;
      easyReadingToggle.setAttribute("aria-disabled", String(trOnly));
      if (trOnly) {
        easyReadingToggle.title = trStr(
          "متاح عند إظهار النص العربي",
          "Disponible lorsque le texte arabe est affiché",
          "Available when Arabic text is displayed"
        );
      } else {
        easyReadingToggle.removeAttribute("title");
      }
    }

    const numbersHidden = state.easyReading && !state.verseNumbers;
    const numbersChanged = docRoot.hasAttribute("data-verse-numbers-hidden") !== numbersHidden;
    if (verseNumbersToggle) {
      verseNumbersToggle.hidden = !state.easyReading || trOnly;
      verseNumbersToggle.setAttribute("aria-pressed", String(state.verseNumbers));
    }
    docRoot.toggleAttribute("data-verse-numbers-hidden", numbersHidden);
    if (numbersChanged || numbersHidden) {
      for (const leaf of getActiveLeaves()) syncLeafVerseAccessibility(leaf);
    }
  }

  function readStorageState(riwaya = getSetting(RIWAYA_KEY) === "warsh" ? "warsh" : "hafs") {
    const rawTheme = getSetting(keys.theme);
    const rawDarkPalette = getSetting(keys.darkPalette);
    const rawSize = getSetting(keys.size);
    const easy = getSetting(keys.easyReading) === "on";
    const ui = currentUiLang();
    const rawTrLang = getSetting(keys.trLang);
    const trLang = SUPPORTED_TR_LANGS.has(rawTrLang) ? rawTrLang : (SUPPORTED_TR_LANGS.has(ui) ? ui : "fr");
    const rawMode = getSetting(keys.trMode) || getSetting(LEGACY_FR_TR_KEY);
    let trMode = "off";
    if (rawMode === "only") trMode = "only";
    else if (rawMode === "bilingual" || rawMode === "on" || (SUPPORTED_TR_LANGS.has(ui) && rawMode !== "off")) {
      trMode = "bilingual";
    }
    return {
      riwaya,
      theme: VALID_THEMES.has(rawTheme) ? rawTheme : "auto",
      darkPalette: VALID_DARK_PALETTES.has(rawDarkPalette) ? rawDarkPalette : "nuit-bleue",
      size: VALID_SIZES.has(rawSize) ? rawSize : "normal",
      tajweed: getSetting(keys.tajweed) !== "off",
      warshTajweed: getSetting(keys.warshTajweed) === "on",
      trLang,
      trMode,
      thematic: getSetting(keys.thematic) === "on",
      easyReading: easy,
      verseNumbers: getSetting(keys.verseNumbers) !== "off",
    };
  }

  function syncFromStorage(preserve = false, riwaya) {
    const next = readStorageState(riwaya);
    const easyChanged = next.easyReading !== state.easyReading;
    const layoutChanged = (
      next.riwaya !== state.riwaya ||
      next.size !== state.size ||
      next.trLang !== state.trLang ||
      next.trMode !== state.trMode ||
      next.thematic !== state.thematic ||
      easyChanged ||
      next.verseNumbers !== state.verseNumbers
    );
    const apply = () => {
      Object.assign(state, next);
      render();
      if (easyChanged) onEasyReadingChange?.();
    };
    if (preserve && layoutChanged) preservePosition(apply);
    else apply();
  }

  function setTranslation(nextLang, nextMode, restoreArabicUiOnOff = false) {
    const langOk = SUPPORTED_TR_LANGS.has(nextLang) ? nextLang : state.trLang;
    const modeOk = (nextMode === "off" || nextMode === "bilingual" || nextMode === "only") ? nextMode : state.trMode;
    if (langOk === state.trLang && modeOk === state.trMode) return;
    saveSetting(keys.trLang, langOk);
    saveSetting(keys.trMode, modeOk);
    preservePosition(() => {
      state.trLang = langOk;
      state.trMode = modeOk;
      render();
      if (modeOk !== "off" && currentUiLang() !== langOk) {
        saveSetting(LANG_KEY, langOk);
        applyStaticI18n(langOk);
      } else if (modeOk === "off" && restoreArabicUiOnOff && currentUiLang() !== "ar") {
        saveSetting(LANG_KEY, "ar");
        applyStaticI18n("ar");
      }
    });
  }

  trLangSelect?.addEventListener("change", () => {
    const chosen = trLangSelect.value;
    if (!SUPPORTED_TR_LANGS.has(chosen)) return;
    setTranslation(chosen, state.trMode === "off" ? "bilingual" : state.trMode);
  });

  for (const button of trModeButtons) {
    button.addEventListener("click", () => {
      setTranslation(state.trLang, button.dataset.trModeChoice);
    });
  }

  trSelect?.addEventListener("change", () => {
    const val = trSelect.value;
    if (val === "off") {
      setTranslation(state.trLang, "off", true);
    } else {
      const [lg, md] = val.split(":");
      setTranslation(lg, md);
    }
  });

  for (const button of riwayaButtons) {
    button.addEventListener("click", () => {
      const value = button.dataset.riwayaChoice;
      if (value === state.riwaya || !["hafs", "warsh"].includes(value)) return;
      saveSetting(RIWAYA_KEY, value);
      syncFromStorage(true, value);
    });
  }

  for (const button of themeButtons) {
    button.addEventListener("click", () => {
      const nextTheme = button.dataset.themeChoice;
      if (!VALID_THEMES.has(nextTheme)) return;
      state.theme = nextTheme;
      saveSetting(keys.theme, nextTheme);
      render();
    });
  }
  for (const button of darkPaletteButtons) {
    button.addEventListener("click", () => {
      const nextPalette = button.dataset.darkPaletteChoice;
      if (!VALID_DARK_PALETTES.has(nextPalette)) return;
      state.darkPalette = nextPalette;
      saveSetting(keys.darkPalette, nextPalette);
      render();
    });
  }
  darkMedia?.addEventListener?.("change", () => {
    if (state.theme === "auto") render();
  });

  for (const button of sizeButtons) {
    button.addEventListener("click", () => {
      const nextSize = button.dataset.size;
      if (!VALID_SIZES.has(nextSize)) return;
      preservePosition(() => {
        state.size = nextSize;
        render();
      });
      saveSetting(keys.size, nextSize);
    });
  }

  if (tajweedToggle) {
    tajweedToggle.addEventListener("click", () => {
      if (tajweedToggle.disabled) return;
      const key = state.riwaya === "warsh" ? "warshTajweed" : "tajweed";
      state[key] = !state[key];
      saveSetting(keys[key], state[key] ? "on" : "off");
      render();
    });
  }

  if (thematicToggle) {
    thematicToggle.hidden = false;
    thematicToggle.addEventListener("click", () => {
      preservePosition(() => {
        state.thematic = !state.thematic;
        render();
      });
      saveSetting(keys.thematic, state.thematic ? "on" : "off");
    });
  }

  if (easyReadingToggle) {
    easyReadingToggle.addEventListener("click", () => {
      if (easyReadingToggle.disabled) return;
      preservePosition(() => {
        state.easyReading = !state.easyReading;
        render();
        onEasyReadingChange?.();
      });
      saveSetting(keys.easyReading, state.easyReading ? "on" : "off");
    });
  }

  verseNumbersToggle?.addEventListener("click", () => {
    preservePosition(() => {
      state.verseNumbers = !state.verseNumbers;
      render();
    });
    saveSetting(keys.verseNumbers, state.verseNumbers ? "on" : "off");
  });

  syncFromStorage(false);
  return { state, syncFromStorage, syncLeafVerseAccessibility };
}


export { createPreferences };
