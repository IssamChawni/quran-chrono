import { MUSHAF_VIEW_KEY } from "./config.js";
import { setPressed } from "./dom.js";
import { saveSetting } from "./state.js";

export function createMushafHelpers({
  main,
  isMushaf,
  total,
  leaves,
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
    if (mushafPrevBtn) {
      mushafPrevBtn.disabled = mushafActivePage <= 1;
      mushafPrevBtn.setAttribute("aria-disabled", String(mushafActivePage <= 1));
    }
    if (mushafNextBtn) {
      mushafNextBtn.disabled = mushafActivePage >= total;
      mushafNextBtn.setAttribute("aria-disabled", String(mushafActivePage >= total));
    }
  }

  async function showMushafPage(pageNum, anchor = "", updateHistory = false) {
    const vScroll = getVScroll();
    if (!isMushaf || !vScroll) return;
    const clamped = Math.max(1, Math.min(total, Math.round(pageNum)));
    setState({ mushafActivePage: clamped });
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
      setPressed([btn], btn.dataset.mushafView === mushafView);
    }
    if (mushafView === "pages") {
      getAutoScroll()?.stop();
      const { activeLeaf, mushafActivePage } = getState();
      const currentPage = Number(activeLeaf?.dataset.thomon || mushafActivePage || 1);
      showMushafPage(currentPage);
    } else {
      for (const slot of leaves) {
        slot.removeAttribute("data-active-page");
      }
      const { mushafActivePage } = getState();
      if (scrollToActive && leaves[mushafActivePage - 1]) {
        leaves[mushafActivePage - 1].scrollIntoView({ block: "start", behavior: "instant" });
      }
      refreshPosition();
    }
    getAutoScroll()?.refreshUi();
  }

  async function jumpVirtualizedToHash(hash) {
    const vScroll = getVScroll();
    if (!vScroll) return;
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

  return {
    currentAnchorForSwitch,
    updateOrderSwitchLink,
    updateMushafButtons,
    showMushafPage,
    applyMushafView,
    jumpVirtualizedToHash,
  };
}
