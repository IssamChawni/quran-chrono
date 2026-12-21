import { isLtrUi, themeLabel } from "./i18n.js";
import { isWarsh } from "./riwaya.js";
import { dom, readerLink } from "./dom.js";
import { currentUiLang, langChangeListeners, trStr } from "./i18n.js";
import { trData } from "./translations.js";

function initInteractiveTimeline(container, mode) {
  const src = container.dataset.timelineSrc;
  const canvas = container.querySelector("canvas");
  const readout = document.querySelector("[data-timeline-readout]");
  if (!src || !canvas) return;

  container.dir = "ltr";

  let loaded = false;
  let data = null;
  let ranges = [];
  let surasMeta = [];
  let selectedIndex = -1;
  let draggedRecently = false;

  // Build RTL horizontal scrubber bar directly below the scroll container
  const navBar = document.createElement("div");
  navBar.className = "braid-nav-bar";
  navBar.dir = "rtl";
  navBar.hidden = true;

  const btnEarlier = document.createElement("button");
  btnEarlier.type = "button";
  btnEarlier.className = "braid-step-btn";
  btnEarlier.textContent = "›";

  const scrubber = document.createElement("input");
  scrubber.type = "range";
  scrubber.dir = "rtl";
  scrubber.className = "braid-scrubber";
  scrubber.min = "0";
  scrubber.max = "1000";
  scrubber.step = "1";
  scrubber.value = "0";

  const btnLater = document.createElement("button");
  btnLater.type = "button";
  btnLater.className = "braid-step-btn";
  btnLater.textContent = "‹";

  const posPill = document.createElement("span");
  posPill.className = "braid-pos-pill";
  posPill.dir = "ltr";

  navBar.append(btnEarlier, scrubber, btnLater, posPill);
  container.insertAdjacentElement("afterend", navBar);

  function syncNavLabels() {
    btnEarlier.setAttribute("aria-label", trStr("الرجوع لبداية النزول", "Revenir vers le début", "Scroll toward start"));
    btnLater.setAttribute("aria-label", trStr("التقدّم نحو آخر السور", "Avancer vers la fin", "Scroll toward end"));
    scrubber.setAttribute("aria-label", trStr("التمرير الأفقي لشريط ألوان الموضوعات", "Curseur du ruban thématique", "Scroll thematic timeline"));
  }
  syncNavLabels();

  function syncNavFromScroll() {
    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
    if (maxScroll <= 2) {
      navBar.hidden = true;
      return;
    }
    navBar.hidden = false;
    const progress = Math.min(1, Math.max(0, (maxScroll - container.scrollLeft) / maxScroll));
    scrubber.value = String(Math.round(progress * 1000));
    btnEarlier.disabled = progress <= 0.002;
    btnLater.disabled = progress >= 0.998;

    if (surasMeta.length) {
      const viewStart = container.scrollLeft;
      const viewEnd = viewStart + container.clientWidth;
      let firstS = null;
      let lastS = null;
      for (const sm of surasMeta) {
        if (sm.x1 >= viewStart && sm.x0 <= viewEnd) {
          if (!firstS) firstS = sm;
          lastS = sm;
        }
      }
      if (firstS && lastS) {
        posPill.textContent = `${firstS.order}–${lastS.order} / ${surasMeta.length}`;
      }
    }
  }

  scrubber.addEventListener("input", () => {
    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
    const progress = Number(scrubber.value) / 1000;
    container.scrollLeft = maxScroll * (1 - progress);
    syncNavFromScroll();
  });

  btnEarlier.addEventListener("click", () => {
    container.scrollBy({ left: 480, behavior: "smooth" });
  });
  btnLater.addEventListener("click", () => {
    container.scrollBy({ left: -480, behavior: "smooth" });
  });

  container.addEventListener("scroll", syncNavFromScroll, { passive: true });

  // Click-and-drag panning directly on the thematic strip
  container.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    draggedRecently = false;
    const startClientX = e.clientX;
    const startScrollLeft = container.scrollLeft;
    container.classList.add("is-dragging");

    const onMove = (ev) => {
      const dx = ev.clientX - startClientX;
      if (Math.abs(dx) > 6) draggedRecently = true;
      if (draggedRecently) container.scrollLeft = startScrollLeft - dx;
    };
    const onEnd = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      container.classList.remove("is-dragging");
      if (draggedRecently) setTimeout(() => { draggedRecently = false; }, 60);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  });

  function draw() {
    if (!data) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const isDark = document.documentElement.dataset.theme === "dark";
    const width = canvas.width;
    const height = canvas.height;
    const scale = width / data.total;
    const barTop = 26;
    const barHeight = 58;
    const barBottom = barTop + barHeight;

    ctx.clearRect(0, 0, width, height);

    // Base strip background
    ctx.fillStyle = isDark ? "#1c2430" : "#f3f0e6";
    ctx.fillRect(0, barTop, width, barHeight);

    // Thematic color segments (1 px per verse -> crisp & intelligible)
    for (let i = 0; i < ranges.length; i++) {
      const r = ranges[i];
      ctx.fillStyle = data.themes[r.theme][isDark ? 2 : 1];
      ctx.fillRect(r.x, barTop, Math.max(1, r.w), barHeight);
    }

    // Crisp dual-stroke surah boundaries so adjacent surahs never blend together
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = isDark ? "rgba(18, 25, 34, 0.85)" : "rgba(252, 249, 242, 0.92)";
    ctx.beginPath();
    for (const boundary of data.boundaries) {
      const x = Math.round(width - boundary * scale) + 0.5;
      ctx.moveTo(x, barTop - 3);
      ctx.lineTo(x, barBottom + 4);
    }
    ctx.stroke();

    ctx.lineWidth = 1.1;
    ctx.strokeStyle = isDark ? "rgba(232, 237, 242, 0.72)" : "rgba(32, 55, 44, 0.78)";
    ctx.beginPath();
    for (const boundary of data.boundaries) {
      const x = Math.round(width - boundary * scale) + 0.5;
      ctx.moveTo(x, barTop - 4);
      ctx.lineTo(x, barBottom + 6);
    }
    ctx.stroke();

    // Highlight active segment with a clear halo & diamond pointer
    if (selectedIndex >= 0 && selectedIndex < ranges.length) {
      const r = ranges[selectedIndex];
      const sw = Math.max(4, r.w);
      ctx.strokeStyle = isDark ? "#111820" : "#ffffff";
      ctx.lineWidth = 4;
      ctx.strokeRect(r.x, barTop + 1, sw, barHeight - 2);
      ctx.strokeStyle = isDark ? "#f2c66d" : "#1c5b3e";
      ctx.lineWidth = 2.2;
      ctx.strokeRect(r.x, barTop + 1, sw, barHeight - 2);

      const cx = r.x + sw / 2;
      ctx.fillStyle = isDark ? "#f2c66d" : "#1c5b3e";
      ctx.beginPath();
      ctx.moveTo(cx, barTop - 2);
      ctx.lineTo(cx - 5, barTop - 9);
      ctx.lineTo(cx + 5, barTop - 9);
      ctx.closePath();
      ctx.fill();
    }

    // Top orientation labels (Start, Madani pivot #87 Al-Baqara, End) using strict Meccan/Medinan CSS tokens
    const rootStyle = getComputedStyle(document.documentElement);
    const makkiColor = rootStyle.getPropertyValue("--makki-accent").trim() || (isDark ? "#f0b27a" : "#9a521b");
    const madaniColor = rootStyle.getPropertyValue("--madani-accent").trim() || (isDark ? "#6dd4a6" : "#1d6447");
    ctx.font = isLtrUi()
      ? '600 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
      : '700 14px "Scheherazade New", serif';
    ctx.fillStyle = makkiColor;
    ctx.textAlign = "right";
    ctx.fillText(trStr("◆ بداية العهد المكي (العلق) ◄", "◄ Période mecquoise (Al-'Alaq)", "◄ Meccan era (Al-'Alaq)"), width - 10, 17);
    ctx.fillStyle = madaniColor;
    ctx.textAlign = "left";
    ctx.fillText(trStr("◄ آخر السور (النصر)", "Final (An-Nasr) ◄", "Final (An-Nasr) ◄"), 10, 17);

    // Mark Medinan pivot (#87 Al-Baqara) on top rail
    const baqaraMeta = surasMeta.find(s => s.sura === "البقرة");
    if (baqaraMeta) {
      ctx.fillStyle = madaniColor;
      ctx.textAlign = "right";
      ctx.fillText(trStr("◆ بداية العهد المدني (البقرة)", "◆ Période médinoise (Al-Baqara)", "◆ Medinan era (Al-Baqarah)"), baqaraMeta.x1 - 4, 17);
    }

    // Readable surah names underneath the ribbon (spaced cleanly without overlap)
    const ui = currentUiLang();
    const activeSura = selectedIndex >= 0 ? ranges[selectedIndex]?.sura : "";
    ctx.font = isLtrUi()
      ? '600 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
      : '700 14px "Scheherazade New", serif';
    ctx.textAlign = "center";

    let lastLeftEdge = Infinity;
    for (const sm of surasMeta) {
      const lbl = isLtrUi() ? trData.formatSuraUi(sm.sura, ui).replace(/^Sourate\s+|^Surah\s+/i, "") : sm.sura;
      const textW = ctx.measureText(lbl).width;
      const halfW = textW / 2 + 8;
      const rightEdge = sm.mid + halfW;
      const leftEdge = sm.mid - halfW;
      if (rightEdge > width - 4 || leftEdge < 4) continue;
      if (rightEdge > lastLeftEdge - 8) continue;

      const isCur = sm.sura === activeSura;
      ctx.strokeStyle = isCur
        ? (isDark ? "#f2c66d" : "#1c5b3e")
        : (isDark ? "rgba(164, 181, 199, 0.45)" : "rgba(69, 95, 80, 0.45)");
      ctx.lineWidth = isCur ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(sm.mid, barBottom + 2);
      ctx.lineTo(sm.mid, barBottom + 11);
      ctx.stroke();

      ctx.fillStyle = isCur
        ? (isDark ? "#f2c66d" : "#1c5b3e")
        : (isDark ? "#d1dce8" : "#243b30");
      ctx.fillText(lbl, sm.mid, barBottom + 28);

      ctx.fillStyle = isDark ? "#8799ad" : "#6c7e73";
      ctx.font = '600 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillText(`#${sm.order}`, sm.mid, barBottom + 44);
      ctx.font = isLtrUi()
        ? '600 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
        : '700 14px "Scheherazade New", serif';

      lastLeftEdge = leftEdge;
    }
  }

  function showSegment(index, scrollIntoView = false) {
    if (!data || index < 0 || index >= ranges.length) return;
    selectedIndex = index;
    draw();
    const seg = ranges[index];
    if (scrollIntoView) {
      const target = Math.max(0, Math.min(container.scrollWidth - container.clientWidth, seg.x + seg.w / 2 - container.clientWidth / 2));
      container.scrollTo({ left: target, behavior: "smooth" });
    }
    if (!readout) return;
    const ui = currentUiLang();
    const tLabel = isLtrUi() ? themeLabel(seg.theme) : data.themes[seg.theme][0];
    const href = readerLink("", mode, seg.page, seg.anchor);

    const fragment = document.createDocumentFragment();
    const swatch = document.createElement("span");
    swatch.className = `thematic-swatch thematic-${seg.theme}`;
    swatch.setAttribute("aria-hidden", "true");
    const suraMeta = surasMeta.find(s => s.sura === seg.sura);
    const revOrder = suraMeta?.order || 0;
    const suraNode = revOrder ? document.querySelector(`[data-sura-list] > li[data-revelation-order="${revOrder}"]`) : null;
    const canonNum = suraNode?.dataset.canonicalIndex || "";
    const isMadani = suraNode ? suraNode.dataset.madani === "1" : revOrder >= 87;
    const periodKey = isMadani ? "madani" : "makki";
    const periodBadge = document.createElement("span");
    periodBadge.className = `period-badge period-badge-${periodKey}`;
    periodBadge.dataset.period = periodKey;
    periodBadge.textContent = isMadani ? trStr("مدنية", "Médinoise", "Medinan") : trStr("مكية", "Mecquoise", "Meccan");
    const info = document.createElement("span");
    const trTitle = isLtrUi() ? trData.getTopicTitle(seg.title, ui) : "";
    const [start, end] = isWarsh() ? seg.warsh : [seg.start, seg.end];
    const rankPrefix = revOrder
      ? trStr(
          `النزول ${revOrder} / 114${canonNum ? ` · المصحف ${canonNum}` : ""} · `,
          `Révélation n°${revOrder} / 114${canonNum ? ` · Mushaf n°${canonNum}` : ""} · `,
          `Revelation #${revOrder} / 114${canonNum ? ` · Mushaf #${canonNum}` : ""} · `
        )
      : "";
    info.textContent = ui === "fr"
      ? `${rankPrefix}${trData.formatSuraUi(seg.sura)} · Versets ${start}–${end} · ${trTitle ? `${trTitle} (${tLabel})` : tLabel}`
      : ui === "en"
        ? `${rankPrefix}${trData.formatSuraUi(seg.sura)} · Verses ${start}–${end} · ${trTitle ? `${trTitle} (${tLabel})` : tLabel}`
        : `${rankPrefix}سورة ${seg.sura} · الآيات ${start}–${end} · ${seg.title} (${tLabel})`;
    const link = document.createElement("a");
    link.href = href;
    link.textContent = trStr(`افتح الصفحة ${seg.page}`, `Ouvrir la page ${seg.page}`, `Open page ${seg.page}`);
    fragment.append(swatch, periodBadge, info, link);
    readout.replaceChildren(fragment);
  }

  function segmentAtClientX(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !ranges.length) return -1;
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    return ranges.findIndex(r => x >= r.x && x <= r.x + r.w);
  }

  async function load() {
    if (loaded) return;
    loaded = true;
    try {
      const response = await fetch(src);
      if (!response.ok) return;
      data = await response.json();
      const width = canvas.width;
      const scale = width / data.total;
      let cursor = 0;
      ranges = data.segments.map(([sura, page, anchor, start, end, theme, title, warsh]) => {
        const length = end - start + 1;
        const w = length * scale;
        const x = width - (cursor + length) * scale;
        cursor += length;
        return { sura, page, anchor, start, end, theme, title, warsh, x, w };
      });

      // Group contiguous segments into the 114 surah spans in revelation order
      surasMeta = [];
      let order = 0;
      for (const r of ranges) {
        const prev = surasMeta[surasMeta.length - 1];
        if (prev && prev.sura === r.sura) {
          prev.x0 = Math.min(prev.x0, r.x);
          prev.x1 = Math.max(prev.x1, r.x + r.w);
          prev.mid = (prev.x0 + prev.x1) / 2;
        } else {
          order += 1;
          surasMeta.push({ sura: r.sura, order, x0: r.x, x1: r.x + r.w, mid: r.x + r.w / 2 });
        }
      }

      draw();
      requestAnimationFrame(() => {
        const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
        container.scrollLeft = maxScroll;
        syncNavFromScroll();
      });
    } catch {
      if (readout) readout.textContent = "تعذّر تحميل الشريط التفاعلي للموضوعات.";
    }
  }

  canvas.addEventListener("pointermove", event => {
    if (event.pointerType === "touch" || draggedRecently) return;
    const idx = segmentAtClientX(event.clientX);
    if (idx !== -1 && idx !== selectedIndex) showSegment(idx);
  });
  canvas.addEventListener("click", event => {
    if (draggedRecently) return;
    const idx = segmentAtClientX(event.clientX);
    if (idx !== -1) showSegment(idx);
  });
  canvas.addEventListener("keydown", event => {
    if (!ranges.length) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      showSegment(selectedIndex < 0 ? 0 : Math.min(ranges.length - 1, selectedIndex + 1), true);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      showSegment(selectedIndex <= 0 ? 0 : selectedIndex - 1, true);
    } else if (event.key === "Enter" && selectedIndex >= 0) {
      const seg = ranges[selectedIndex];
      window.location.href = readerLink("", mode, seg.page, seg.anchor);
    }
  });

  if ("MutationObserver" in window) {
    new MutationObserver(() => {
      if (data) draw();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-dark-palette"] });
  }

  document.addEventListener("riwaya-change", () => {
    if (data && selectedIndex >= 0) showSegment(selectedIndex);
  });
  langChangeListeners.add(() => {
    syncNavLabels();
    if (!data) return;
    draw();
    if (selectedIndex >= 0) showSegment(selectedIndex);
  });
  trData.onManifestReady(() => {
    if (data) draw();
    if (data && selectedIndex >= 0) showSegment(selectedIndex);
  });

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        load();
      }
    }, { rootMargin: "300px 0px" });
    observer.observe(container);
  } else {
    load();
  }
}


export { initInteractiveTimeline };
