import { ORDER_KEY, TOTAL_MUSHAF_PAGES, TOTAL_THOMONS } from "./config.js";
import { readerLink } from "./dom.js";
import { langChangeListeners } from "./i18n.js";
import { initReaderMenu } from "./menu.js";
import { initKeyboardPagination, initSwipePagination, initWakeLock } from "./navigation.js";
import { createPreferences } from "./preferences.js";
import { initPrint } from "./print.js";
import { getSetting, savedPosition } from "./state.js";

export function initSpecialPage(main) {
  const settings = document.querySelector("[data-settings]");
  const prefs = createPreferences(main, settings, {
    getActiveLeaves: () => [],
    getSelectedVerse: () => null,
    preservePosition: apply => apply(),
  });
  langChangeListeners.add(() => prefs.syncFromStorage(true));
  initWakeLock(settings);
  initReaderMenu(() => ({
    title: document.title,
    url: location.href,
  }));

  if (main.dataset.pageKind === "cover") {
    const resume = main.querySelector("[data-cover-resume]");
    if (resume) {
      const order = getSetting(ORDER_KEY) === "mushaf" ? "mushaf" : "revelation";
      const total = order === "mushaf" ? TOTAL_MUSHAF_PAGES : TOTAL_THOMONS;
      const saved = savedPosition(total, order);
      const canResume = Boolean(saved && (saved.page > 1 || saved.verse || saved.mode === "scroll"));
      if (canResume) {
        resume.href = readerLink("", saved.mode, saved.page, saved.verse, order);
        resume.hidden = false;
      }
    }
    return;
  }

  if (main.dataset.specialPage) {
    initKeyboardPagination(main);
    initSwipePagination(main);
    initPrint(() => main.querySelector(".leaf"), () => {});
  }
}
