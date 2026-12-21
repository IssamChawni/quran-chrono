import { formatAbbrevRevelationDate } from "./i18n.js";
import { MUSHAF_POSITION_KEY, POSITION_KEY } from "./config.js";
import { currentUiLang, formatDivisionUi, trStr, updateDocumentTitle, updateRevelationProgress } from "./i18n.js";
import { hafsAnchor, recordPageRead, saveSetting } from "./state.js";
import { trData } from "./translations.js";

export function createReadingStatusUpdater({
  total,
  isMushaf,
  statusBar,
  statusSura,
  statusPage,
  statusPageBdi,
  statusHizb,
  statusProgress,
  getVScroll,
  getAutoScroll,
}) {
  function updateReadingStatus(leaf, verse) {
    if (!leaf) return;
    const page = Number(leaf.dataset.thomon);
    const article = leaf.classList.contains("leaf") ? leaf : leaf.querySelector(".leaf");
    const verseEl = verse ? document.getElementById(verse) : null;
    const fallbackMeta = getVScroll()?.getPageMeta(page);
    const suraName =
      verseEl?.dataset.sura ||
      article?.dataset.sura ||
      leaf.dataset.sura ||
      fallbackMeta?.sura ||
      "";
    const division =
      article?.dataset.division ||
      leaf.dataset.division ||
      fallbackMeta?.division ||
      "";

    const suraSec = verseEl?.closest(".sura") || article?.querySelector(".sura");
    const verseOrderMatch = !isMushaf && verseEl?.id ? /^s([0-9]+)-v/.exec(verseEl.id) : null;
    const suraOrder = Number(
      (verseOrderMatch && verseOrderMatch[1]) ||
      suraSec?.dataset.revelationOrder ||
      article?.dataset.suraOrder ||
      leaf.dataset.suraOrder ||
      fallbackMeta?.suraOrder ||
      0
    );
    const revYear = Number(
      suraSec?.dataset.revelationYear ||
      article?.dataset.revelationYear ||
      article?.querySelector("[data-revelation-progress]")?.dataset.year ||
      fallbackMeta?.year ||
      0
    );

    if (statusSura && suraName) {
      if (!isMushaf) {
        const frag = document.createDocumentFragment();
        if (suraOrder >= 1 && suraOrder <= 114) {
          const ordSpan = document.createElement("span");
          ordSpan.className = "status-sura-order";
          const bdi = document.createElement("bdi");
          bdi.textContent = String(suraOrder);
          ordSpan.append(bdi);
          frag.append(ordSpan);
        }
        const nameSpan = document.createElement("span");
        nameSpan.className = "status-sura-name";
        nameSpan.textContent = trData.formatSuraUi(suraName);
        frag.append(nameSpan);
        const abbrevDate = formatAbbrevRevelationDate(revYear);
        if (abbrevDate) {
          const dateSpan = document.createElement("span");
          dateSpan.className = "status-sura-date";
          dateSpan.dataset.period = revYear > 13 ? "madani" : "makki";
          dateSpan.textContent = abbrevDate;
          frag.append(dateSpan);
        }
        statusSura.replaceChildren(frag);
      } else {
        statusSura.textContent = trData.formatSuraUi(suraName);
      }
    }
    if (statusPage && statusPageBdi && Number.isInteger(page)) {
      statusPageBdi.textContent = `${page} / ${total}`;
      statusPage.setAttribute(
        "aria-label",
        trStr(
          `الصفحة ${page} من ${total}، الفهرس`,
          `Page ${page} sur ${total}, Sommaire`,
          `Page ${page} of ${total}, Contents`
        )
      );
    }
    if (statusProgress && Number.isInteger(page)) {
      statusProgress.value = page;
      statusProgress.max = total;
    }
    if (statusHizb && division) {
      statusHizb.textContent = formatDivisionUi(division);
    }
    if (statusBar && Number.isInteger(page)) {
      const pctFloat = Math.max(0, Math.min(100, (page / total) * 100));
      const pctRounded = Math.max(1, Math.min(100, Math.round(pctFloat)));
      statusBar.dataset.progressPct = String(pctRounded);
      statusBar.style.setProperty("--reading-progress", `${pctFloat.toFixed(2)}%`);
      if (revYear >= 1 && revYear <= 23) {
        statusBar.dataset.year = String(revYear);
      }
    }
    if (Number.isInteger(page)) {
      updateDocumentTitle(page);
    }
    getAutoScroll()?.refreshUi();
  }

  return updateReadingStatus;
}

export function createPositionHelpers({
  main,
  mode,
  isMushaf,
  resume,
  leaves,
  getState,
  getVScroll,
  refreshPosition,
  scheduleFrame,
}) {
  let saveTimer;

  function getActiveLeaves() {
    const vScroll = getVScroll();
    if (vScroll) {
      return Array.from(vScroll.hydratedSlots)
        .map(slot => slot.firstElementChild)
        .filter(Boolean);
    }
    return leaves;
  }

  function visibleVerseAnchor(verseId) {
    if (!verseId) return null;
    if (document.documentElement.getAttribute("data-translation") === "only") {
      const trEl = main.querySelector(`.tr-translation[data-tr-for="${hafsAnchor(verseId)}"]`);
      if (trEl) return trEl;
    }
    return document.getElementById(verseId) || document.getElementById(hafsAnchor(verseId));
  }

  function preservePosition(apply) {
    refreshPosition();
    const { activeVerse, activeLeaf } = getState();
    const anchor = visibleVerseAnchor(activeVerse) || activeLeaf;
    if (!anchor) {
      apply();
      scheduleFrame();
      return;
    }
    const top = anchor.getBoundingClientRect().top;
    apply();
    const after = getState();
    const newAnchor = visibleVerseAnchor(after.activeVerse) || after.activeLeaf;
    if (newAnchor) {
      const offset = newAnchor.getBoundingClientRect().top - top;
      if (offset) window.scrollBy(0, offset);
    }
    scheduleFrame();
  }

  function flushSavedPosition() {
    window.clearTimeout(saveTimer);
    saveTimer = undefined;
    const { activeLeaf, activeVerse, mushafView } = getState();
    if (!resume && activeLeaf) {
      const pageNum = Number(activeLeaf.dataset.thomon);
      if (isMushaf) {
        saveSetting(MUSHAF_POSITION_KEY, JSON.stringify({
          mode: mushafView === "scroll" ? "scroll" : "pages",
          page: pageNum,
          verse: activeVerse,
        }));
        recordPageRead(pageNum, "mushaf");
      } else {
        saveSetting(POSITION_KEY, JSON.stringify({
          mode,
          page: pageNum,
          verse: activeVerse,
        }));
        recordPageRead(pageNum, "revelation");
      }
    }
  }

  function rememberPosition(immediate = false) {
    if (resume) return;
    if (immediate) {
      flushSavedPosition();
      return;
    }
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(flushSavedPosition, 350);
  }

  window.addEventListener("pagehide", flushSavedPosition);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushSavedPosition();
  });

  return { getActiveLeaves, visibleVerseAnchor, preservePosition, rememberPosition };
}
