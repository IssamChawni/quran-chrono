import {
  AUTOSCROLL_DEFAULT_MIN,
  AUTOSCROLL_HIDE_MS,
  AUTOSCROLL_MAX_MIN,
  AUTOSCROLL_MIN_MIN,
  AUTOSCROLL_PACE_KEY,
} from "./config.js";
import { setPressed } from "./dom.js";
import { trStr } from "./i18n.js";
import { getSetting, saveSetting } from "./state.js";

function buildPieWedgePath(fraction) {
  const f = Math.max(0, Math.min(1, fraction));
  if (f <= 0.002) return "";
  if (f >= 0.998) return "M 16 4 A 12 12 0 1 1 15.99 4 Z";
  const angle = f * Math.PI * 2;
  const x = 16 + 12 * Math.sin(angle);
  const y = 16 - 12 * Math.cos(angle);
  return `M 16 16 L 16 4 A 12 12 0 ${f > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
}

function initAutoScroll(main, leaves, { isScrollActive, getHizbBounds, getActivePage, statusBar }) {
  const hud = main.querySelector("[data-autoscroll-hud]");
  const piePath = hud?.querySelector("[data-autoscroll-pie]");
  const countdownEl = hud?.querySelector("[data-autoscroll-countdown]");
  const dock = main.querySelector("[data-autoscroll-dock]");
  const playPauseBtn = dock?.querySelector("[data-autoscroll-playpause]");
  const slowerBtn = dock?.querySelector("[data-autoscroll-slower]");
  const fasterBtn = dock?.querySelector("[data-autoscroll-faster]");
  const paceEl = dock?.querySelector("[data-autoscroll-pace] bdi");
  const stopBtn = dock?.querySelector("[data-autoscroll-stop]");
  const startButtons = main.querySelectorAll("[data-autoscroll-start]");
  if (!hud || !dock || !startButtons.length) return null;

  const savedPace = Number(getSetting(AUTOSCROLL_PACE_KEY));
  let minutesPerHizb = Number.isInteger(savedPace) && savedPace >= AUTOSCROLL_MIN_MIN && savedPace <= AUTOSCROLL_MAX_MIN
    ? savedPace
    : AUTOSCROLL_DEFAULT_MIN;
  let state = "idle"; // "idle" | "playing" | "paused"
  let rafId = null;
  let lastTs = 0;
  let carryPx = 0;
  let suppressClickUntil = 0;
  let wakeSentinel = null;
  let hideUiTimer = null;

  function setControlsVisible(visible) {
    hud.toggleAttribute("data-ui-hidden", !visible);
    dock.toggleAttribute("data-ui-hidden", !visible);
  }

  function clearHideTimer() {
    if (hideUiTimer !== null) {
      clearTimeout(hideUiTimer);
      hideUiTimer = null;
    }
  }

  function scheduleUiHide() {
    clearHideTimer();
    setControlsVisible(true);
    if (state !== "playing") return;
    hideUiTimer = setTimeout(() => {
      hideUiTimer = null;
      if (state === "playing") setControlsVisible(false);
    }, AUTOSCROLL_HIDE_MS);
  }

  async function acquireWake() {
    if (state !== "playing" || document.visibilityState !== "visible" || wakeSentinel || !("wakeLock" in navigator)) return;
    try {
      wakeSentinel = await navigator.wakeLock.request("screen");
      wakeSentinel.addEventListener("release", () => { wakeSentinel = null; });
    } catch {
      wakeSentinel = null;
    }
  }

  function releaseWake() {
    if (!wakeSentinel) return;
    wakeSentinel.release().catch(() => {});
    wakeSentinel = null;
  }

  function syncStartVisibility() {
    const canShow = isScrollActive() && state === "idle";
    for (const btn of startButtons) btn.hidden = !canShow;
  }

  function syncControlsUi() {
    if (paceEl) {
      paceEl.textContent = trStr(
        `${minutesPerHizb} د/حزب`,
        `${minutesPerHizb} min/hizb`,
        `${minutesPerHizb} min/hizb`
      );
    }
    if (slowerBtn) {
      slowerBtn.disabled = minutesPerHizb >= AUTOSCROLL_MAX_MIN;
      slowerBtn.setAttribute("aria-label", trStr("أبطأ (+1 دقيقة/حزب)", "Plus lent (+1 min/hizb)", "Slower (+1 min/hizb)"));
      slowerBtn.title = slowerBtn.getAttribute("aria-label");
    }
    if (fasterBtn) {
      fasterBtn.disabled = minutesPerHizb <= AUTOSCROLL_MIN_MIN;
      fasterBtn.setAttribute("aria-label", trStr("أسرع (-1 دقيقة/حزب)", "Plus rapide (-1 min/hizb)", "Faster (-1 min/hizb)"));
      fasterBtn.title = fasterBtn.getAttribute("aria-label");
    }
    if (playPauseBtn) {
      const playing = state === "playing";
      playPauseBtn.dataset.state = playing ? "playing" : "paused";
      playPauseBtn.setAttribute(
        "aria-label",
        playing
          ? trStr("إيقاف مؤقت", "Mettre en pause", "Pause")
          : trStr("متابعة التمرير", "Reprendre le défilement", "Resume scrolling")
      );
    }
    if (stopBtn) {
      stopBtn.setAttribute("aria-label", trStr("إنهاء التمرير التلقائي", "Arrêter le défilement", "Stop auto-scroll"));
    }
    hud.dataset.state = state;
  }

  function measureHizbState() {
    const page = Math.max(1, Math.min(leaves.length, getActivePage() || 1));
    const bounds = getHizbBounds(page);
    const slot = leaves[page - 1];
    const statusBottom = statusBar ? Math.max(0, statusBar.getBoundingClientRect().bottom) : 0;
    const readingY = Math.min(window.innerHeight / 3, Math.max(32, statusBottom + 16));
    const rect = slot ? slot.getBoundingClientRect() : null;
    const slotH = rect && rect.height > 1 ? rect.height : 900;
    const pageFrac = rect ? Math.max(0, Math.min(1, (readingY - rect.top) / slotH)) : 0;
    const pagesInHizb = Math.max(1, bounds.endPage - bounds.startPage + 1);
    const hizbFrac = Math.max(0, Math.min(1, ((page - bounds.startPage) + pageFrac) / pagesInHizb));

    let stepSum = 0;
    let stepCount = 0;
    for (let p = bounds.startPage; p <= bounds.endPage; p += 1) {
      const s = leaves[p - 1];
      if (!s || s.dataset.hydrated !== "1") continue;
      const next = leaves[p];
      const h = next ? (next.offsetTop - s.offsetTop) : s.offsetHeight;
      if (h > 40) {
        stepSum += h;
        stepCount += 1;
      }
    }
    const avgPageStep = stepCount ? (stepSum / stepCount) : slotH;
    const hizbTotalPx = avgPageStep * pagesInHizb;
    return { hizb: bounds.hizb, remFrac: 1 - hizbFrac, hizbTotalPx };
  }

  function refreshHud() {
    if (state === "idle") return;
    if (statusBar) {
      const bottom = Math.max(44, Math.round(statusBar.getBoundingClientRect().bottom + 8));
      hud.style.top = `${bottom}px`;
    }
    const { hizb, remFrac } = measureHizbState();
    const remSec = Math.max(0, Math.round(remFrac * minutesPerHizb * 60));
    const mins = Math.floor(remSec / 60);
    const secs = String(remSec % 60).padStart(2, "0");
    if (piePath) piePath.setAttribute("d", buildPieWedgePath(remFrac));
    if (countdownEl) {
      const prefix = state === "paused" ? "⏸ " : "";
      countdownEl.textContent = prefix + trStr(
        `الحزب ${hizb} : باقي ${mins} د ${secs} ث`,
        `Hizb ${hizb} : ${mins}m ${secs}s restant`,
        `Hizb ${hizb}: ${mins}m ${secs}s left`
      );
    }
  }

  function tick(now) {
    if (state !== "playing") {
      rafId = null;
      return;
    }
    const dt = lastTs ? Math.min(0.1, (now - lastTs) / 1000) : 0;
    lastTs = now;
    const { hizbTotalPx } = measureHizbState();
    const pxPerSec = hizbTotalPx / (minutesPerHizb * 60);
    carryPx += pxPerSec * dt;
    const step = Math.trunc(carryPx);
    if (step >= 1) {
      carryPx -= step;
      window.scrollBy(0, step);
    }
    refreshHud();

    const maxY = Math.max(0, document.scrollingElement.scrollHeight - window.innerHeight);
    if (window.scrollY >= maxY - 2) {
      pause();
      return;
    }
    rafId = requestAnimationFrame(tick);
  }

  function start() {
    if (!isScrollActive()) return;
    state = "playing";
    lastTs = 0;
    carryPx = 0;
    document.documentElement.setAttribute("data-autoscroll-active", "1");
    hud.hidden = false;
    dock.hidden = false;
    syncStartVisibility();
    syncControlsUi();
    refreshHud();
    scheduleUiHide();
    acquireWake();
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function pause() {
    if (state !== "playing") return;
    state = "paused";
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTs = 0;
    carryPx = 0;
    clearHideTimer();
    setControlsVisible(true);
    releaseWake();
    syncControlsUi();
    refreshHud();
  }

  function resume() {
    if (state !== "paused" || !isScrollActive()) return;
    state = "playing";
    lastTs = 0;
    carryPx = 0;
    syncControlsUi();
    refreshHud();
    scheduleUiHide();
    acquireWake();
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function stop() {
    if (state === "idle") return;
    state = "idle";
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTs = 0;
    carryPx = 0;
    clearHideTimer();
    setControlsVisible(true);
    releaseWake();
    document.documentElement.removeAttribute("data-autoscroll-active");
    hud.hidden = true;
    dock.hidden = true;
    syncStartVisibility();
  }

  function adjustPace(deltaMinutes) {
    const next = Math.max(AUTOSCROLL_MIN_MIN, Math.min(AUTOSCROLL_MAX_MIN, minutesPerHizb + deltaMinutes));
    if (next === minutesPerHizb) return;
    minutesPerHizb = next;
    saveSetting(AUTOSCROLL_PACE_KEY, String(minutesPerHizb));
    syncControlsUi();
    refreshHud();
    if (state === "playing") scheduleUiHide();
  }

  for (const btn of startButtons) {
    btn.addEventListener("click", () => start());
  }
  playPauseBtn?.addEventListener("click", () => {
    if (state === "playing") pause();
    else if (state === "paused") resume();
  });
  slowerBtn?.addEventListener("click", () => adjustPace(1));
  fasterBtn?.addEventListener("click", () => adjustPace(-1));
  stopBtn?.addEventListener("click", () => stop());

  // Touching the screen on phone immediately pauses scrolling without triggering verse selection
  document.addEventListener("touchstart", event => {
    if (state !== "playing") return;
    if (event.target.closest("[data-autoscroll-dock], [data-autoscroll-hud], .site-header, [data-settings]")) return;
    pause();
    suppressClickUntil = performance.now() + 500;
  }, { passive: true, capture: true });

  document.addEventListener("click", event => {
    if (performance.now() < suppressClickUntil && !event.target.closest("[data-autoscroll-dock], [data-autoscroll-hud]")) {
      event.stopPropagation();
      event.preventDefault();
      return;
    }
    if (state !== "playing") return;
    if (!main.contains(event.target)) return;
    if (event.target.closest("[data-autoscroll-dock], [data-autoscroll-hud], .reading-status-bar, a, button, summary, details, input, select")) return;
    pause();
    event.stopPropagation();
    event.preventDefault();
  }, { capture: true });

  window.addEventListener("wheel", () => {
    if (state === "playing") pause();
  }, { passive: true });

  document.addEventListener("keydown", event => {
    if (state === "idle") return;
    if (event.key === "Escape") {
      stop();
    } else if (event.key === " " && !event.target.closest("input, textarea, select, button, a")) {
      event.preventDefault();
      if (state === "playing") pause();
      else resume();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state === "playing") {
      lastTs = 0;
      acquireWake();
    }
  });

  syncStartVisibility();
  syncControlsUi();

  return {
    stop,
    syncStartVisibility,
    refreshHud,
    refreshUi() {
      syncControlsUi();
      refreshHud();
    },
    isActive: () => state !== "idle",
  };
}


export { buildPieWedgePath, initAutoScroll };
