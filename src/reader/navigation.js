import { getSetting, saveSetting } from "./state.js";
import { menuIsOpen } from "./menu.js";

function initWakeLock(settings) {
  if (!settings || !("wakeLock" in navigator)) return;
  const wrap = settings.querySelector("[data-wake-lock-wrap]");
  const checkbox = settings.querySelector("[data-wake-lock]");
  if (!wrap || !checkbox) return;

  const key = "quran-chrono-wake-lock";
  let sentinel = null;
  let wanted = getSetting(key) === "on";

  async function acquire() {
    if (!wanted || document.visibilityState !== "visible" || sentinel) return;
    try {
      sentinel = await navigator.wakeLock.request("screen");
      sentinel.addEventListener("release", () => { sentinel = null; });
    } catch {
      sentinel = null;
    }
  }

  function release() {
    if (!sentinel) return;
    sentinel.release().catch(() => {});
    sentinel = null;
  }

  wrap.hidden = false;
  checkbox.checked = wanted;
  if (wanted) acquire();

  checkbox.addEventListener("change", () => {
    wanted = checkbox.checked;
    saveSetting(key, wanted ? "on" : "off");
    if (wanted) acquire();
    else release();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") acquire();
    else release();
  });
  window.addEventListener("pagehide", release);
}


function initKeyboardPagination(main, onStep = null) {
  if (main.dataset.reader !== "pages" && !main.dataset.specialPage && !onStep) return;
  document.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (menuIsOpen()) return;
    if (event.target.closest("input, textarea, select, [contenteditable]")) return;
    const isLtr = document.documentElement.dir === "ltr";
    const rel = event.key === "ArrowLeft"
      ? (isLtr ? "prev" : "next")
      : event.key === "ArrowRight"
        ? (isLtr ? "next" : "prev")
        : null;
    if (!rel) return;
    if (onStep) {
      if (onStep(rel)) event.preventDefault();
      return;
    }
    const link = main.querySelector(`.page-step[rel="${rel}"]`);
    if (link) {
      event.preventDefault();
      window.location.href = link.href;
    }
  });
}

function initSwipePagination(main, onStep = null) {
  if (main.dataset.reader !== "pages" && !main.dataset.specialPage && !onStep) return;
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let tracking = false;

  main.addEventListener("touchstart", event => {
    if (event.touches.length !== 1 || menuIsOpen()) {
      tracking = false;
      return;
    }
    if (event.target.closest("a, button, input, select, summary, .reading-status-bar, .pagination, .verse-actions")) {
      tracking = false;
      return;
    }
    const touch = event.touches[0];
    startX = touch.clientX;
    startY = touch.clientY;
    startTime = performance.now();
    tracking = true;
  }, { passive: true });

  main.addEventListener("touchend", event => {
    if (!tracking || event.changedTouches.length !== 1) return;
    tracking = false;
    if (window.getSelection()?.isCollapsed === false) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;
    const elapsed = performance.now() - startTime;
    if (elapsed > 600 || Math.abs(dx) < 72 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    // RTL book turn: swipe right -> next; LTR book turn: swipe left -> next.
    const isLtr = document.documentElement.dir === "ltr";
    const rel = isLtr ? (dx < 0 ? "next" : "prev") : (dx > 0 ? "next" : "prev");
    if (onStep) {
      onStep(rel);
      return;
    }
    const link = main.querySelector(`.page-step[rel="${rel}"]`);
    if (link) window.location.href = link.href;
  }, { passive: true });
}

function initMobileChrome(main) {
  const mobileMedia = window.matchMedia("(max-width: 700px)");
  const pagination = main.querySelector(".pagination");
  const headerToggle = main.querySelector("[data-header-toggle]");
  let scrollY = window.scrollY;
  let scrollTime = performance.now();
  let direction = 0;
  let distance = 0;
  let hideTimer;

  function metrics() {
    const scroller = document.scrollingElement || document.documentElement;
    const viewportHeight = document.documentElement.clientHeight || window.innerHeight;
    const maxScrollTop = Math.max(0, scroller.scrollHeight - viewportHeight);
    const scrollTop = Math.min(maxScrollTop, Math.max(0, scroller.scrollTop));
    const isShort = maxScrollTop <= 2;
    const atBottom = main.dataset.reader === "pages" && !isShort && maxScrollTop - scrollTop <= 2;
    return { atBottom, isShort };
  }

  function setHeaderHidden(hidden) {
    document.documentElement.toggleAttribute("data-reader-header-hidden", hidden);
    headerToggle?.setAttribute("aria-expanded", String(!hidden));
  }

  function setToolbarVisible(visible, keepVisible = false) {
    if (!pagination) return;
    window.clearTimeout(hideTimer);
    document.documentElement.toggleAttribute("data-reader-toolbar-visible", visible);
    if (visible && !keepVisible) scheduleHide();
  }

  function scheduleHide(delay = 6000) {
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => {
      const { atBottom, isShort } = metrics();
      if (atBottom || isShort) setToolbarVisible(true, true);
      else setToolbarVisible(false);
    }, delay);
  }

  function update() {
    const isMobile = mobileMedia.matches;
    const now = performance.now();
    const y = window.scrollY;
    const delta = y - scrollY;
    const elapsed = Math.max(1, now - scrollTime);
    scrollY = y;
    scrollTime = now;
    const { atBottom, isShort } = metrics();

    document.documentElement.toggleAttribute("data-reader-scrolled", y >= 24);

    if (!isMobile) {
      setToolbarVisible(false);
      window.clearTimeout(hideTimer);
    }

    if (isShort) {
      setHeaderHidden(false);
      if (isMobile) setToolbarVisible(true, true);
      return;
    }
    if (isMobile && atBottom) setToolbarVisible(true, true);
    if (menuIsOpen()) setHeaderHidden(false);
    if (Math.abs(delta) < 1) return;

    const nextDirection = Math.sign(delta);
    if (nextDirection !== direction) {
      direction = nextDirection;
      distance = 0;
    }
    distance += Math.abs(delta);

    if (y < 24) {
      setHeaderHidden(false);
      if (isMobile && !atBottom) setToolbarVisible(false);
      return;
    }

    if (direction < 0) {
      if (isMobile && !atBottom) setToolbarVisible(false);
      const revealDistance = isMobile ? 20 : 80;
      const revealVelocity = isMobile ? 1.6 : 2.0;
      if (distance >= revealDistance || -delta / elapsed >= revealVelocity) {
        setHeaderHidden(false);
      }
      return;
    }

    if (!menuIsOpen() && distance >= (isMobile ? 8 : 12)) {
      setHeaderHidden(true);
    }
    if (!isMobile) return;
    if (atBottom) {
      setToolbarVisible(true, true);
      return;
    }
    if (distance >= 150 || delta / elapsed >= 1.6) {
      setToolbarVisible(true);
    } else if (document.documentElement.hasAttribute("data-reader-toolbar-visible")) {
      scheduleHide();
    }
  }

  function toggleOnTap() {
    if (!mobileMedia.matches) {
      if (window.scrollY >= 24 && !menuIsOpen() &&
          !document.documentElement.hasAttribute("data-reader-header-hidden")) {
        setHeaderHidden(true);
      }
      return;
    }
    const { atBottom, isShort } = metrics();
    if (atBottom || isShort) return;
    const visible = document.documentElement.hasAttribute("data-reader-toolbar-visible");
    setToolbarVisible(!visible);
    if (!visible) {
      setHeaderHidden(false);
    } else if (window.scrollY >= 24 && !menuIsOpen()) {
      setHeaderHidden(true);
    }
  }

  if (headerToggle) {
    headerToggle.hidden = false;
    headerToggle.addEventListener("click", () => {
      setHeaderHidden(false);
    });
  }

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || menuIsOpen() || window.scrollY < 24) return;
    if (!document.documentElement.hasAttribute("data-reader-header-hidden")) {
      setHeaderHidden(true);
    }
  });

  pagination?.addEventListener("focusin", () => {
    if (!mobileMedia.matches) return;
    const { atBottom, isShort } = metrics();
    setToolbarVisible(true, atBottom || isShort);
  });
  pagination?.addEventListener("pointerdown", () => {
    if (!mobileMedia.matches) return;
    const { atBottom, isShort } = metrics();
    if (!atBottom && !isShort) scheduleHide();
  });
  mobileMedia.addEventListener?.("change", update);

  return { update, toggleOnTap, showHeader: () => setHeaderHidden(false) };
}


export {
  initWakeLock,
  initKeyboardPagination,
  initSwipePagination,
  initMobileChrome,
};
