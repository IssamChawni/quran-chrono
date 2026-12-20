import { updateRevelationProgress } from "./i18n.js";
import { applyRiwaya } from "./riwaya.js";
import { initAutoScroll } from "./autoscroll.js";
import { MUSHAF_VIEW_KEY, ORDER_KEY, RIWAYA_KEY } from "./config.js";
import { initToast, leafAtReadingLine, readerLink, setPressed } from "./dom.js";
import { currentUiLang, langChangeListeners, syncRevelationProgressLang, syncVerseButtonLabels, trStr } from "./i18n.js";
import { initReaderMenu } from "./menu.js";
import {
  initKeyboardPagination,
  initMobileChrome,
  initSwipePagination,
  initWakeLock,
} from "./navigation.js";
import { createPreferences } from "./preferences.js";
import { initPrint } from "./print.js";
import { createMushafHelpers } from "./reader-mushaf.js";
import { createPositionHelpers, createReadingStatusUpdater } from "./reader-status.js";
import { isWarsh } from "./riwaya.js";
import { initVirtualizedScroll } from "./scroll.js";
import { initVerseSelection } from "./selection.js";
import {
  getSetting,
  hafsAnchor,
  saveSetting,
  savedPosition,
} from "./state.js";
import { suraContext } from "./sura-context.js";
import { populateTajweed } from "./tajweed.js";
import { trData } from "./translations.js";

function initReader(main) {
  const total = Number(main.dataset.total);
  const mode = main.dataset.reader;
  const isMushaf = mode === "mushaf";
  const orderName = isMushaf ? "mushaf" : "revelation";
  const root = main.dataset.root;
  const isVirtualized = (mode === "scroll" || isMushaf) && Boolean(main.dataset.scrollManifest);
  const resume = document.querySelector("[data-resume]");
  const settings = document.querySelector("[data-settings]");
  const leaves = main.querySelectorAll("[data-thomon]");
  const fatihaSlot = main.querySelector('[data-special-slot="fatiha"]');
  const khatmSlot = main.querySelector('[data-special-slot="khatm"]');
  const modeLink = document.querySelector("[data-mode-link]");
  const orderSwitchLink = document.querySelector("[data-order-link]");
  const mushafPrevBtn = main.querySelector("[data-mushaf-prev]");
  const mushafNextBtn = main.querySelector("[data-mushaf-next]");
  const mushafViewButtons = document.querySelectorAll("[data-mushaf-view]");
  const progress = main.querySelector("[data-progress]");
  const counter = progress?.querySelector("bdi");
  const statusBar = main.querySelector("[data-reading-status]");
  const statusSura = statusBar?.querySelector("[data-status-sura]");
  const statusPage = statusBar?.querySelector("[data-status-page]");
  const statusPageBdi = statusPage?.querySelector("bdi");
  const statusHizb = statusBar?.querySelector("[data-status-hizb]");
  const statusProgress = statusBar?.querySelector("[data-status-progress]");

  let mushafView = isMushaf
    ? (new URLSearchParams(window.location.search).get("view") === "scroll"
        ? "scroll"
        : (getSetting(MUSHAF_VIEW_KEY) === "scroll" && new URLSearchParams(window.location.search).get("view") !== "pages"
            ? "scroll"
            : "pages"))
    : "";
  let mushafActivePage = 1;
  let activeLeaf = null;
  let activeVerse = "";
  let frame = null;

  saveSetting(ORDER_KEY, orderName);


  const updateReadingStatus = createReadingStatusUpdater({
    total,
    isMushaf,
    statusBar,
    statusSura,
    statusPage,
    statusPageBdi,
    statusHizb,
    statusProgress,
    getVScroll: () => vScroll,
    getAutoScroll: () => autoScroll,
  });

  function refreshResume() {
    if (!resume) return;
    const saved = savedPosition(total);
    const canResume = saved && (saved.page > 1 || saved.verse || saved.mode === "scroll");
    if (canResume) resume.href = readerLink(root, saved.mode, saved.page, saved.verse);
    resume.hidden = !canResume;
  }

  const showToast = initToast(main);
  const mobileChrome = initMobileChrome(main);
  const selection = initVerseSelection(main, showToast, mobileChrome.toggleOnTap);

  let prefs;
  let vScroll = null;
  let autoScroll = null;

  if (isVirtualized) {
    vScroll = initVirtualizedScroll(main, leaves, {
      getEasyMode: () => Boolean(prefs?.state.easyReading),
      getBookmarkedIds: selection.getBookmarkedIds,
      onLeafHydrated(article) {
        applyRiwaya(article, isWarsh(), selection.getBookmarkedIds(), Boolean(prefs?.state.easyReading));
        populateTajweed(article);
        prefs?.syncLeafVerseAccessibility(article);
        syncRevelationProgressLang(article);
        syncVerseButtonLabels(article);
        suraContext.attach(article);
        if (prefs?.state.trMode && prefs.state.trMode !== "off") trData.populateLeaf(article, prefs.state.trLang);
        trData.syncTopicTitles(article, prefs?.state.trLang);
        if (activeLeaf && article.closest("[data-thomon]") === activeLeaf) {
          updateReadingStatus(activeLeaf, activeVerse);
          updateOrderSwitchLink();
        }
      },
      onManifestLoaded() {
        if (activeLeaf) updateReadingStatus(activeLeaf, activeVerse);
      },
    });
  } else if (leaves.length === 1) {
    populateTajweed(leaves[0]);
  }

  if (vScroll) {
    autoScroll = initAutoScroll(main, leaves, {
      isScrollActive: () => (isMushaf ? mushafView === "scroll" : mode === "scroll"),
      getHizbBounds: pageNum => vScroll.getHizbBounds(pageNum),
      getActivePage: () => Number(activeLeaf?.dataset.thomon || mushafActivePage || 1),
      statusBar,
    });
  }

  const { getActiveLeaves, visibleVerseAnchor, preservePosition, rememberPosition } = createPositionHelpers({
    main,
    mode,
    isMushaf,
    resume,
    leaves,
    getState: () => ({ activeLeaf, activeVerse, mushafView }),
    getVScroll: () => vScroll,
    refreshPosition,
    scheduleFrame,
  });

  prefs = createPreferences(main, settings, {
    getActiveLeaves,
    getSelectedVerse: selection.getSelectedVerse,
    preservePosition,
    selection,
    onEasyReadingChange() {
      if (!vScroll) return;
      vScroll.rerenderHydrated();
      // Virtual pages have new nodes. Rebind the selection before copying or saving.
      selection.syncRiwaya();
    },
  });

  const stepMushaf = isMushaf
    ? rel => {
        if (mushafView !== "pages") return false;
        const delta = rel === "next" ? 1 : -1;
        const minPage = fatihaSlot ? 0 : 1;
        const maxPage = khatmSlot ? total + 1 : total;
        const next = mushafActivePage + delta;
        if (next < minPage || next > maxPage) return false;
        showMushafPage(next, "", true);
        return true;
      }
    : null;
  initKeyboardPagination(main, stepMushaf);
  initSwipePagination(main, stepMushaf);
  initWakeLock(settings);

  const {
    updateOrderSwitchLink,
    updateMushafButtons,
    showMushafPage,
    applyMushafView,
    jumpVirtualizedToHash,
  } = createMushafHelpers({
    main,
    isMushaf,
    total,
    leaves,
    fatihaSlot,
    khatmSlot,
    statusSura,
    statusPageBdi,
    statusHizb,
    statusProgress,
    orderSwitchLink,
    mushafPrevBtn,
    mushafNextBtn,
    mushafViewButtons,
    getState: () => ({ mushafView, mushafActivePage, activeLeaf, activeVerse }),
    setState: patch => {
      if ("mushafView" in patch) mushafView = patch.mushafView;
      if ("mushafActivePage" in patch) mushafActivePage = patch.mushafActivePage;
      if ("aligning" in patch) aligning = patch.aligning;
      if ("anchorScroll" in patch) anchorScroll = patch.anchorScroll;
    },
    getVScroll: () => vScroll,
    getAutoScroll: () => autoScroll,
    setPosition,
    refreshPosition,
    visibleVerseAnchor,
    scheduleFrame,
  });

  function setPosition(leaf, verse, immediateSave = false) {
    if (leaf === activeLeaf && verse === activeVerse) return;
    const page = Number(leaf.dataset.thomon);
    if (isMushaf) mushafActivePage = page;
    if (leaf !== activeLeaf && counter && progress) {
      counter.textContent = `${page} / ${total}`;
      progress.setAttribute(
        "aria-label",
        trStr(`الصفحة ${page} من ${total}، الفهرس`, `Page ${page} sur ${total}, Sommaire`, `Page ${page} of ${total}, Contents`)
      );
      vScroll?.dehydrateDistant(page);
    }
    activeLeaf = leaf;
    activeVerse = verse;
    updateRevelationProgress(leaf, verse);
    updateReadingStatus(leaf, verse);
    if (modeLink) {
      modeLink.href = readerLink(root, mode === "scroll" ? "pages" : "scroll", page, verse);
    }
    updateOrderSwitchLink();
    updateMushafButtons();
    rememberPosition(immediateSave);
  }

  function refreshReaderLangUi() {
    prefs.syncFromStorage(true);
    if (activeLeaf) {
      updateReadingStatus(activeLeaf, activeVerse);
      updateRevelationProgress(activeLeaf, activeVerse, true);
    }
    selection.updateActionBar();
  }

  langChangeListeners.add(refreshReaderLangUi);
  trData.onManifestReady(() => {
    trData.syncTopicTitles(main, prefs.state.trLang);
    if (activeLeaf) updateReadingStatus(activeLeaf, activeVerse);
    selection.updateActionBar();
  });

  const savedMushaf = isMushaf ? savedPosition(total, "mushaf") : null;
  const startMushafOnFatiha = isMushaf && !window.location.hash && !savedMushaf && Boolean(fatihaSlot);
  const targetId = window.location.hash.slice(1);
  const target = !isVirtualized ? document.getElementById(isWarsh() ? targetId : hafsAnchor(targetId)) : null;
  const targetLeaf = target?.closest("[data-thomon]");
  const targetVerse = target?.classList.contains("aya") ? target.id : "";
  if (!startMushafOnFatiha) {
    setPosition(targetLeaf || leaves[0], targetVerse, true);
  }
  refreshResume();

  const navigation = performance.getEntriesByType("navigation")[0];
  let aligning = (Boolean(targetLeaf) || (isVirtualized && Boolean(window.location.hash))) &&
    navigation?.type === "navigate";
  let anchorScroll;

  initReaderMenu(() => {
    refreshPosition();
    const page = Number(activeLeaf?.dataset.thomon || 1);
    const view = isMushaf ? mushafView : mode;
    const url = new URL(readerLink(root, view, page, activeVerse, orderName), location.href);
    if (isMushaf) url.searchParams.set("view", view);
    const title = document.querySelector(".wordmark").textContent + " · " + trStr("الصفحة ", "Page ", "Page ") + page;
    return { title, url: url.href };
  }, mobileChrome.showHeader);

  const print = initPrint(
    () => activeLeaf,
    refreshPosition,
    async () => {
      if (vScroll && activeLeaf && activeLeaf.dataset.hydrated !== "1") {
        await vScroll.hydratePage(Number(activeLeaf.dataset.thomon));
      }
    }
  );

  function refreshPosition() {
    if (aligning || print.isPrinting() || (anchorScroll !== undefined && Math.abs(window.scrollY - anchorScroll) < 1)) {
      return;
    }
    anchorScroll = undefined;
    const statusBottom = statusBar ? Math.max(0, statusBar.getBoundingClientRect().bottom) : 0;
    const line = Math.min(window.innerHeight / 3, Math.max(32, statusBottom + 16));
    const atEnd = window.scrollY > 0 &&
      window.scrollY + window.innerHeight >= document.scrollingElement.scrollHeight - 2;
    if (isMushaf && mushafView === "pages" && (mushafActivePage === 0 || mushafActivePage === total + 1)) {
      return;
    }
    const leaf = (isMushaf && mushafView === "pages")
      ? (leaves[mushafActivePage - 1] || leaves[0])
      : (atEnd ? leaves[leaves.length - 1] : leafAtReadingLine(leaves, line));
    let verse = "";
    const heading = leaf.querySelector(".leaf-heading");
    if (atEnd || (heading && heading.getBoundingClientRect().bottom < line)) {
      const isTrOnly = document.documentElement.getAttribute("data-translation") === "only";
      if (isTrOnly) {
        const trVerses = Array.from(leaf.querySelectorAll(".tr-translation"));
        if (trVerses.length) {
          const currentTr = atEnd
            ? trVerses.at(-1)
            : trVerses.find(el => el.getBoundingClientRect().bottom > line) || trVerses.at(-1);
          if (currentTr?.dataset.trFor) verse = currentTr.dataset.trFor;
        }
      }
      if (!verse) {
        const verses = Array.from(leaf.querySelectorAll(".aya"));
        const current = atEnd ? verses.at(-1) : verses.find(aya => aya.getBoundingClientRect().bottom > line) || verses.at(-1);
        if (current) verse = current.id;
      }
    }
    setPosition(leaf, verse);
  }

  function scheduleFrame() {
    if (frame !== null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      refreshPosition();
      mobileChrome.update();
      autoScroll?.refreshHud();
    });
  }

  window.addEventListener("scroll", scheduleFrame, { passive: true });
  window.addEventListener("resize", scheduleFrame);
  window.visualViewport?.addEventListener("resize", scheduleFrame);
  window.addEventListener("orientationchange", scheduleFrame);
  window.addEventListener("hashchange", () => {
    anchorScroll = undefined;
    if (vScroll && window.location.hash) {
      jumpVirtualizedToHash(window.location.hash);
    } else {
      scheduleFrame();
    }
  });

  window.addEventListener("pageshow", () => {
    refreshResume();
    prefs.syncFromStorage(true);
    selection.refreshBookmarksFromStorage();
    mobileChrome.update();
    rememberPosition(true);
    scheduleFrame();
  });

  if (isMushaf) {
    main.classList.toggle("mushaf-paged", mushafView === "pages");
    main.dataset.mushafMode = mushafView;
    updateMushafButtons();
    if (window.location.hash) {
      jumpVirtualizedToHash(window.location.hash);
    } else {
      const startPage = savedMushaf?.page ?? (fatihaSlot ? 0 : 1);
      const startAnchor = savedMushaf?.verse || "";
      if (mushafView === "pages") {
        showMushafPage(startPage, startAnchor, false);
      } else if (startPage === 0) {
        Promise.all([vScroll.hydratePage(1), vScroll.hydratePage(2)]).then(() => {
          mobileChrome.update();
          scheduleFrame();
        });
      } else {
        jumpVirtualizedToHash(startAnchor ? `#${startAnchor}` : `#p-${startPage}`);
      }
    }
  } else if (isVirtualized) {
    if (window.location.hash) {
      jumpVirtualizedToHash(window.location.hash);
    } else {
      Promise.all([vScroll.hydratePage(1), vScroll.hydratePage(2)]).then(() => {
        mobileChrome.update();
        scheduleFrame();
      });
    }
  } else if (aligning) {
    const initialHash = window.location.hash;
    const openingHeading = targetVerse.endsWith("-v1")
      ? (target.closest(".sura")?.querySelector(".sura-heading") || targetLeaf.querySelector(".revelation-heading"))
      : null;
    const input = new AbortController();
    for (const eventName of ["wheel", "pointerdown", "touchstart", "keydown"]) {
      window.addEventListener(eventName, () => {
        aligning = false;
        input.abort();
        scheduleFrame();
      }, { passive: true, signal: input.signal });
    }
    const loaded = document.readyState === "complete"
      ? Promise.resolve()
      : new Promise(resolve => window.addEventListener("load", resolve, { once: true }));
    Promise.all([loaded, document.fonts?.ready]).then(() => {
      requestAnimationFrame(() => {
        input.abort();
        if (aligning && window.location.hash === initialHash) {
          (openingHeading || target).scrollIntoView({ block: "start" });
          anchorScroll = window.scrollY;
        }
        aligning = false;
        scheduleFrame();
      });
    });
  } else {
    mobileChrome.update();
    scheduleFrame();
  }
}


export { initReader };
