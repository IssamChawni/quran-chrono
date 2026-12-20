import { MUSHAF_VIEW_KEY } from "./config.js";
import { setPressed } from "./dom.js";
import { trStr } from "./i18n.js";
import { saveSetting } from "./state.js";

export function createMushafHelpers({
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
  getState,
  setState,
  getVScroll,
  getAutoScroll,
  setPosition,
  refreshPosition,
  visibleVerseAnchor,
  scheduleFrame,
}) {
  function currentAnchorForSwitch() {
    const { activeVerse, activeLeaf } = getState();
    if (activeVerse) return activeVerse;
    const firstAya = activeLeaf?.querySelector(".aya[id]");
    return firstAya?.id || "";
  }

  function updateOrderSwitchLink() {
    if (!orderSwitchLink) return;
    const base = orderSwitchLink.getAttribute("href")?.split("#")[0] || "";
    const anchor = currentAnchorForSwitch();
    orderSwitchLink.setAttribute("href", anchor ? `${base}#${anchor}` : base);
  }

  function updateMushafButtons() {
    if (!isMushaf) return;
    const { mushafActivePage } = getState();
    const minPage = fatihaSlot ? 0 : 1;
    const maxPage = khatmSlot ? total + 1 : total;
    if (mushafPrevBtn) {
      mushafPrevBtn.disabled = mushafActivePage <= minPage;
      mushafPrevBtn.setAttribute("aria-disabled", String(mushafActivePage <= minPage));
    }
    if (mushafNextBtn) {
      mushafNextBtn.disabled = mushafActivePage >= maxPage;
      mushafNextBtn.setAttribute("aria-disabled", String(mushafActivePage >= maxPage));
    }
  }

  function updateSpecialStatus(pageNum) {
    const isFatiha = pageNum === 0;
    if (statusSura) {
      statusSura.textContent = isFatiha
        ? trStr("سورة الفاتحة", "Sourate Al-Fâtiha", "Surah Al-Fatihah")
        : trStr("دعاء ختم القرآن", "Invocation de clôture", "Closing supplication");
    }
    if (statusPageBdi) {
      statusPageBdi.textContent = isFatiha
        ? trStr("الفاتحة", "Al-Fâtiha", "Al-Fatihah")
        : trStr("الختم", "Khatm", "Khatm");
    }
    if (statusHizb) statusHizb.textContent = "";
    if (statusProgress) {
      statusProgress.value = isFatiha ? 0 : total;
      statusProgress.max = total;
    }
  }

  async function showMushafPage(pageNum, anchor = "", updateHistory = false) {
    const vScroll = getVScroll();
    if (!isMushaf || !vScroll) return;
    const minPage = fatihaSlot ? 0 : 1;
    const maxPage = khatmSlot ? total + 1 : total;
    const clamped = Math.max(minPage, Math.min(maxPage, Math.round(pageNum)));
    setState({ mushafActivePage: clamped });
    if (clamped === 0 || clamped === total + 1) {
      for (const slot of leaves) slot.removeAttribute("data-active-page");
      fatihaSlot?.toggleAttribute("data-active-page", clamped === 0);
      khatmSlot?.toggleAttribute("data-active-page", clamped === total + 1);
      updateMushafButtons();
      updateSpecialStatus(clamped);
      window.scrollTo({ top: 0, behavior: "instant" });
      if (updateHistory) {
        const nextHash = clamped === 0 ? "#fatiha-opening" : "#khatm-dua";
        try { history.replaceState(null, "", nextHash); } catch { /* Local file */ }
      }
      return;
    }
    fatihaSlot?.removeAttribute("data-active-page");
    khatmSlot?.removeAttribute("data-active-page");
    for (const slot of leaves) {
      const isTarget = Number(slot.dataset.thomon) === clamped;
      if (isTarget) slot.setAttribute("data-active-page", "");
      else slot.removeAttribute("data-active-page");
    }
    await vScroll.hydratePage(clamped);
    if (clamped > 1) vScroll.hydratePage(clamped - 1);
    if (clamped < total) vScroll.hydratePage(clamped + 1);
    vScroll.dehydrateDistant(clamped);
    const activeSlot = leaves[clamped - 1];
    updateMushafButtons();
    setPosition(activeSlot, anchor, true);
    if (anchor) {
      const target = document.getElementById(anchor);
      if (target) {
        target.scrollIntoView({ block: "center", behavior: "instant" });
      } else {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    if (updateHistory) {
      const nextHash = anchor ? `#${anchor}` : `#page-${clamped}`;
      try { history.replaceState(null, "", nextHash); } catch { /* Local file */ }
    }
  }

  function applyMushafView(nextView, scrollToActive = true) {
    if (!isMushaf) return;
    const mushafView = nextView === "scroll" ? "scroll" : "pages";
    setState({ mushafView });
    main.classList.toggle("mushaf-paged", mushafView === "pages");
    main.dataset.mushafMode = mushafView;
    saveSetting(MUSHAF_VIEW_KEY, mushafView);
    for (const btn of mushafViewButtons) {
      setPressed([btn], () => btn.dataset.mushafView === mushafView);
    }
    if (mushafView === "pages") {
      getAutoScroll()?.stop();
      const { activeLeaf, mushafActivePage } = getState();
      const currentPage = mushafActivePage === 0 || mushafActivePage === total + 1
        ? mushafActivePage
        : Number(activeLeaf?.dataset.thomon || mushafActivePage || 1);
      showMushafPage(currentPage);
    } else {
      fatihaSlot?.removeAttribute("data-active-page");
      khatmSlot?.removeAttribute("data-active-page");
      for (const slot of leaves) {
        slot.removeAttribute("data-active-page");
      }
      const { mushafActivePage } = getState();
      if (scrollToActive) {
        const target = mushafActivePage === 0
          ? fatihaSlot
          : (mushafActivePage === total + 1 ? khatmSlot : leaves[mushafActivePage - 1]);
        target?.scrollIntoView({ block: "start", behavior: "instant" });
      }
      refreshPosition();
    }
    getAutoScroll()?.refreshUi();
  }

  async function jumpVirtualizedToHash(hash) {
    const vScroll = getVScroll();
    if (!vScroll) return;
    const clean = String(hash || "").replace(/^#/, "");
    if (clean === "fatiha" || clean === "fatiha-opening" || clean === "fatiha-opening-slot") {
      const { mushafView } = getState();
      if (isMushaf && mushafView === "pages") {
        await showMushafPage(0, "", false);
      } else {
        (fatihaSlot || document.getElementById("fatiha-opening"))?.scrollIntoView({ block: "start" });
      }
      return;
    }
    if (clean === "khatm" || clean === "khatm-dua" || clean === "khatm-dua-slot") {
      const { mushafView } = getState();
      if (isMushaf && mushafView === "pages") {
        await showMushafPage(total + 1, "", false);
      } else {
        (khatmSlot || document.getElementById("khatm-dua"))?.scrollIntoView({ block: "start" });
      }
      return;
    }
    try {
      const { page, anchor } = await vScroll.resolvePageForHash(hash);
      const { mushafView } = getState();
      if (isMushaf && mushafView === "pages") {
        await showMushafPage(page, anchor, false);
        return;
      }
      const slot = leaves[page - 1];
      if (!slot) return;
      setState({ aligning: true });
      await Promise.all([
        vScroll.hydratePage(page),
        page > 1 ? vScroll.hydratePage(page - 1) : Promise.resolve(),
        page < total ? vScroll.hydratePage(page + 1) : Promise.resolve(),
      ]);
      const targetEl = anchor ? (visibleVerseAnchor(anchor) || document.getElementById(anchor)) : slot;
      const openingHeading = anchor.endsWith("-v1")
        ? (targetEl?.closest(".sura")?.querySelector(".sura-heading") || slot.querySelector(".revelation-heading"))
        : null;
      (openingHeading || targetEl || slot).scrollIntoView({ block: "start" });
      setState({ anchorScroll: window.scrollY });
      setPosition(slot, anchor, true);
    } finally {
      setState({ aligning: false });
      scheduleFrame();
    }
  }

  if (isMushaf) {
    mushafPrevBtn?.addEventListener("click", () => {
      const { mushafActivePage } = getState();
      showMushafPage(mushafActivePage - 1, "", true);
    });
    mushafNextBtn?.addEventListener("click", () => {
      const { mushafActivePage } = getState();
      showMushafPage(mushafActivePage + 1, "", true);
    });
    for (const btn of mushafViewButtons) {
      btn.addEventListener("click", () => applyMushafView(btn.dataset.mushafView));
    }
  }

  return {
    currentAnchorForSwitch,
    updateOrderSwitchLink,
    updateMushafButtons,
    showMushafPage,
    applyMushafView,
    jumpVirtualizedToHash,
  };
}
