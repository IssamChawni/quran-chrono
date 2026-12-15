import { langChangeListeners } from "./i18n.js";
import { initReaderMenu } from "./menu.js";
import { initWakeLock } from "./navigation.js";
import { createPreferences } from "./preferences.js";
import { ORDER_KEY, TOTAL_MUSHAF_PAGES, TOTAL_THOMONS } from "./config.js";
import { normalizeSearchInput, readerLink, setPressed } from "./dom.js";
import { initKhatmaPanel } from "./khatma.js";
import { syncIndexCounts } from "./riwaya.js";
import { initVerseSearch } from "./search.js";
import { getSetting, saveSetting, savedPosition } from "./state.js";
import { initInteractiveTimeline } from "./timeline.js";

function initSommaire() {
  const jump = document.querySelector("[data-jump]");
  if (!jump) return;
  const params = new URLSearchParams(window.location.search);
  const mode = params.get("mode") === "scroll" ? "scroll" : "pages";
  const paramOrder = params.get("order");
  let activeOrder = paramOrder === "mushaf"
    ? "mushaf"
    : (paramOrder === "revelation" ? "revelation" : (getSetting(ORDER_KEY) === "mushaf" ? "mushaf" : "revelation"));

  const getOrder = () => activeOrder;
  const settings = document.querySelector("[data-settings]");
  const summary = document.querySelector("[data-show-settings]");
  const prefs = createPreferences(jump.closest("main"), settings, {
    getActiveLeaves: () => [],
    getSelectedVerse: () => null,
    preservePosition: apply => apply(),
  });
  langChangeListeners.add(() => prefs.syncFromStorage());
  initWakeLock(settings);
  function contentsUrl(view) {
    const url = new URL("sommaire.html", location.href);
    url.searchParams.set("order", activeOrder);
    url.searchParams.set("mode", view);
    return url.href;
  }
  initReaderMenu(() => ({
    title: document.querySelector(".contents h1").textContent,
    url: contentsUrl(mode),
  }));
  document.querySelector(".menu-trigger[aria-current]").href = "#main";
  summary.hidden = false;
  summary.addEventListener("click", () => {
    settings.open = true;
    settings.querySelector("summary").focus({ preventScroll: true });
  });
  for (const button of settings.querySelectorAll("[data-index-mode]")) {
    const view = button.dataset.indexMode;
    button.setAttribute("aria-pressed", String(view === mode));
    button.addEventListener("click", () => {
      if (view !== mode) location.assign(contentsUrl(view));
    });
  }
  const orderSwitcher = document.querySelector("[data-sommaire-order]");
  const orderButtons = orderSwitcher.querySelectorAll("[data-order-choice]");

  jump.hidden = false;
  const pageInput = jump.querySelector("input");
  jump.addEventListener("submit", event => {
    event.preventDefault();
    const page = pageInput.valueAsNumber;
    if (Number.isInteger(page) && page >= Number(pageInput.min) && page <= Number(pageInput.max)) {
      window.location.href = readerLink("", mode, page, "", activeOrder);
    }
  });

  const khatmaPanel = initKhatmaPanel(mode, getOrder);
  const verseSearch = initVerseSearch(mode, getOrder);

  const controls = document.querySelector("[data-sura-controls]");
  const suraList = document.querySelector("[data-sura-list]");
  const suraItems = suraList ? Array.from(suraList.children) : [];
  const sortButtons = controls ? controls.querySelectorAll("[data-sura-sort]") : [];
  const hizbLinks = Array.from(document.querySelectorAll("[data-hizb-list] a[data-hizb-num]"));

  function sortSuras(sortOrder) {
    if (!suraList) return;
    const key = sortOrder === "canonical" ? "canonicalIndex" : "revelationOrder";
    const sorted = [...suraItems].sort((a, b) => Number(a.dataset[key]) - Number(b.dataset[key]));
    suraList.replaceChildren(...sorted);
    for (const item of sorted) {
      const rank = item.querySelector(".sura-rank bdi");
      if (rank) rank.textContent = item.dataset[key];
    }
    for (const btn of sortButtons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.suraSort === sortOrder));
    }
  }

  function applySommaireOrder(nextOrder) {
    activeOrder = nextOrder === "mushaf" ? "mushaf" : "revelation";
    saveSetting(ORDER_KEY, activeOrder);
    for (const label of summary.querySelectorAll("[data-index-order]")) {
      label.hidden = label.dataset.indexOrder !== activeOrder;
    }
    const isMushafOrder = activeOrder === "mushaf";
    const maxPages = isMushafOrder ? TOTAL_MUSHAF_PAGES : TOTAL_THOMONS;

    for (const btn of orderButtons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.orderChoice === activeOrder));
    }
    if (pageInput) {
      pageInput.max = String(maxPages);
      pageInput.placeholder = `1–${maxPages}`;
    }

    for (const item of suraItems) {
      const link = item.querySelector("a");
      const pageEl = item.querySelector(".sura-item-page");
      const pageNum = Number(isMushafOrder ? item.dataset.mushafPage : item.dataset.revPage);
      const anchor = (item.dataset.anchor || "").replace(/^#/, "");
      if (link && pageNum) {
        link.href = readerLink("", mode, pageNum, anchor, activeOrder);
      }
      if (pageEl && pageNum) pageEl.textContent = String(pageNum);
    }

    for (const link of hizbLinks) {
      const pageNum = Number(isMushafOrder ? link.dataset.mushafPage : link.dataset.revPage);
      const rawAnchor = (isMushafOrder ? link.dataset.mushafAnchor : link.dataset.revAnchor) || "";
      const anchor = rawAnchor.replace(/^#/, "");
      if (pageNum) {
        link.href = readerLink("", mode, pageNum, anchor, activeOrder);
        const bdi = link.querySelector("bdi");
        if (bdi) bdi.textContent = String(pageNum);
      }
    }

    sortSuras(isMushafOrder ? "canonical" : "revelation");
    khatmaPanel?.render();
    verseSearch?.refresh();
  }

  for (const btn of orderButtons) {
    btn.addEventListener("click", () => {
      if (btn.dataset.orderChoice !== activeOrder) {
        applySommaireOrder(btn.dataset.orderChoice);
      }
    });
  }

  if (controls && suraList) {
    controls.hidden = false;
    const filterInput = controls.querySelector("[data-sura-filter]");
    const emptyState = controls.querySelector("[data-sura-empty]");

    filterInput?.addEventListener("input", () => {
      const query = normalizeSearchInput(filterInput.value);
      let visible = 0;
      for (const item of suraItems) {
        const match = !query || (item.dataset.search || "").includes(query);
        item.hidden = !match;
        if (match) visible += 1;
      }
      if (emptyState) emptyState.hidden = visible > 0;
    });

    for (const button of sortButtons) {
      button.addEventListener("click", () => {
        sortSuras(button.dataset.suraSort);
      });
    }
  }

  applySommaireOrder(activeOrder);

  const timeline = document.querySelector("[data-timeline-src]");
  if (timeline) initInteractiveTimeline(timeline, mode);
}


export { initSommaire };
