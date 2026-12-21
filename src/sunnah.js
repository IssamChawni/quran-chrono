(() => {
  const root = document.getElementById("sunnah-app");
  if (!root) return;

  const manifestSrc = document.documentElement.dataset.hadithsManifestSrc;
  const siraSrc = document.documentElement.dataset.siraChronologySrc;
  const siteRoot = document.documentElement.dataset.root || "";
  if (!manifestSrc || !siraSrc) return;

  const SVG_NS = "http://www.w3.org/2000/svg";

  function fmt(tpl, vars) {
    return String(tpl).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
  }

  const UI = Object.fromEntries(
    Object.entries(globalThis.__QC_SUNNAH_LOCALES__ || {}).map(([code, dict]) => [
      code,
      {
        ...dict,
        braidMilestones: (n) => fmt(dict.braidMilestones, { n }),
        showing: (a, b, t) => fmt(dict.showing, { a, b, t }),
        pageOf: (p, n) => fmt(dict.pageOf, { p, n }),
        suraFilterBanner: (name) => fmt(dict.suraFilterBanner, { name }),
      },
    ])
  );

  function lang() {
    const l = (document.documentElement.lang || "ar").slice(0, 2);
    return UI[l] ? l : "ar";
  }

  function normAr(s) {
    return (s || "")
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .toLowerCase();
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
  }

  const phaseCache = new Map();
  const suraCache = new Map();
  let manifest = null;
  let sira = null;
  let eventsById = {};
  let surasByCanon = {};
  let eventsByStage = { 1: [], 2: [], 3: [], 4: [], 0: [] };
  let sourceMetaByKey = {};

  const state = {
    stage: 1,
    depth: 1,
    eventId: "",
    suraCanon: null,
    type: "all",
    gradualityOnly: false,
    voices: { sira: true, quran: true, sunnah: true },
    query: "",
    page: 1,
    pageSize: 30,
    braidScroll: {}
  };

  function bithaToStage(bitha) {
    if (bitha <= 13) return 1;
    if (bitha <= 17) return 2;
    if (bitha <= 21) return 3;
    return 4;
  }

  function shortYearLabel(ev, L) {
    if (ev.hijri_year) return L === "ar" ? `${ev.hijri_year} هـ` : `${ev.hijri_year} ${L === "fr" ? "H" : "AH"}`;
    return L === "ar" ? `ب ${ev.bitha_year}` : `B${ev.bitha_year}`;
  }

  async function loadPhase(st) {
    const key = String(st);
    if (phaseCache.has(key)) return phaseCache.get(key);
    const meta = manifest.phases[key];
    if (!meta) return [];
    const res = await fetch(`${siteRoot}data/${meta.file}`);
    if (!res.ok) return [];
    const data = await res.json();
    const list = data.entries || [];
    for (const item of list) {
      item._search = normAr(
        `#${item.id} ${item.id} ${item.txt} ${item.narr || ""} ${item.ch || ""} ${item.sub || ""} ${item.tk || ""} ${item.ev || ""} ${item.q?.ar || ""}`
      );
    }
    phaseCache.set(key, list);
    return list;
  }

  async function loadSuraSlice(canon) {
    const sObj = surasByCanon[canon];
    if (!sObj) return null;
    const meta = manifest.suras[sObj.name_ar];
    if (!meta) return null;
    if (suraCache.has(canon)) return suraCache.get(canon);
    const res = await fetch(`${siteRoot}data/${meta.file}`);
    if (!res.ok) return null;
    const data = await res.json();
    const merged = [...(data.direct || []), ...(data.event || [])];
    for (const item of merged) {
      item._search = normAr(
        `#${item.id} ${item.id} ${item.txt} ${item.narr || ""} ${item.ch || ""} ${item.sub || ""} ${item.tk || ""} ${item.ev || ""} ${item.q?.ar || ""}`
      );
    }
    const bundle = { meta, data, merged };
    suraCache.set(canon, bundle);
    return bundle;
  }

  function applyHash() {
    const h = (window.location.hash || "").replace(/^#/, "");
    if (!h) return;
    if (h.startsWith("phase-")) {
      const n = Number(h.slice(6));
      if ([0, 1, 2, 3, 4].includes(n)) {
        state.stage = n;
        state.eventId = "";
        state.suraCanon = null;
        if (n === 0 && state.depth < 2) state.depth = 2;
      }
    } else if (h.startsWith("event-")) {
      const evId = h.slice(6);
      const ev = eventsById[evId];
      if (ev) {
        state.stage = bithaToStage(ev.bitha_year);
        state.eventId = evId;
        state.suraCanon = null;
        if (state.depth < 2) state.depth = 2;
      }
    } else if (h.startsWith("sura-")) {
      const canon = Number(h.slice(5));
      if (surasByCanon[canon]) {
        state.suraCanon = canon;
        state.stage = bithaToStage(surasByCanon[canon].bitha_year);
        state.eventId = "";
        if (state.depth < 2) state.depth = 2;
      }
    } else if (h.startsWith("h-")) {
      state.query = "#" + h.slice(2);
      state.depth = 3;
    }
  }

  function certAllowed(cert) {
    if (state.depth === 1) return cert === "High";
    if (state.depth === 2) return cert === "High" || cert === "Medium";
    return true;
  }

  function surahUrl(canon) {
    const sObj = surasByCanon[canon];
    if (!sObj) return `${siteRoot}index.html`;
    return `${siteRoot}pages/${sObj.thomon_start}.html#s${sObj.revelation_order}-v1`;
  }

  function mushafUrl(canon) {
    const sObj = surasByCanon[canon];
    if (!sObj) return `${siteRoot}mushaf.html`;
    return `${siteRoot}mushaf.html#s${sObj.revelation_order}-v1`;
  }

  function wrapBraidLabel(raw, maxPerLine = 22) {
    const clean = (raw || "").split(/[—:(]/)[0].trim();
    if (clean.length <= maxPerLine) return [clean];
    const words = clean.split(/\s+/);
    const lines = ["", ""];
    let idx = 0;
    for (const w of words) {
      if (idx === 0) {
        if (!lines[0] || (lines[0].length + 1 + w.length) <= maxPerLine) {
          lines[0] = lines[0] ? `${lines[0]} ${w}` : w;
        } else {
          idx = 1;
          lines[1] = w;
        }
      } else {
        if ((lines[1].length + 1 + w.length) <= maxPerLine) {
          lines[1] = `${lines[1]} ${w}`;
        } else {
          lines[1] = `${lines[1].slice(0, Math.max(4, maxPerLine - 1))}…`;
          break;
        }
      }
    }
    return lines.filter(Boolean);
  }

  /**
   * Concept 2: Interactive SVG "La Tresse du Temps" (Al-Jadila)
   * True 1:1 readable scale with horizontal scrubber cursor, drag-to-pan, and prev/next glide.
   */
  function buildTimeBraidSvg(stageEvents, L, ui) {
    const wrap = el("section", "braid-panel");
    const top = el("div", "braid-header");
    const titles = el("div");
    titles.appendChild(el("h2", "braid-title", ui.braidTitle));
    titles.appendChild(el("p", "braid-hint", ui.braidHint));
    top.appendChild(titles);

    const legend = el("div", "braid-legend");
    const lQ = el("span", "braid-leg-item");
    lQ.appendChild(el("span", "braid-swatch braid-swatch-quran"));
    lQ.appendChild(document.createTextNode(ui.legendQuran));
    const lS = el("span", "braid-leg-item");
    lS.appendChild(el("span", "braid-swatch braid-swatch-sunnah"));
    lS.appendChild(document.createTextNode(ui.legendSunnah));
    legend.appendChild(lQ);
    legend.appendChild(lS);
    top.appendChild(legend);
    wrap.appendChild(top);

    const n = stageEvents.length;
    const step = 216;
    const pad = 114;
    const width = Math.max(640, pad * 2 + (n - 1) * step);
    const height = 176;
    const midY = 68;
    const amp = 30;

    const scrollBox = el("div", "braid-scroll");
    scrollBox.dir = "ltr";
    const svg = svgEl("svg", {
      width,
      height,
      viewBox: `0 0 ${width} ${height}`,
      class: "braid-svg",
      role: "img",
      "aria-label": ui.braidTitle
    });

    // Build two sinusoidal ribbons that cross at every node X!
    // Right-to-left chronological flow (Arabic reading direction): idx 0 on the right -> idx n-1 on the left.
    let qPath = "";
    let sPath = "";
    const xs = stageEvents.map((_, idx) => width - pad - idx * step);
    const xsAsc = [...xs].reverse();
    const startX = Math.max(18, xsAsc[0] - step * 0.45);
    const endX = Math.min(width - 18, xsAsc[n - 1] + step * 0.45);

    const pts = [startX, ...xsAsc, endX];
    for (let i = 0; i < pts.length - 1; i++) {
      const x0 = pts[i];
      const x1 = pts[i + 1];
      const cx = (x0 + x1) / 2;
      const sign = i % 2 === 0 ? -1 : 1;
      const yQ0 = i === 0 ? midY - sign * amp * 0.6 : midY;
      const yS0 = i === 0 ? midY + sign * amp * 0.6 : midY;
      const yQ1 = i === pts.length - 2 ? midY + sign * amp * 0.6 : midY;
      const yS1 = i === pts.length - 2 ? midY - sign * amp * 0.6 : midY;
      if (i === 0) {
        qPath += `M ${x0} ${yQ0} `;
        sPath += `M ${x0} ${yS0} `;
      }
      qPath += `Q ${cx} ${midY + sign * amp}, ${x1} ${yQ1} `;
      sPath += `Q ${cx} ${midY - sign * amp}, ${x1} ${yS1} `;
    }

    svg.appendChild(svgEl("path", { d: qPath.trim(), class: "braid-ribbon braid-ribbon-quran" }));
    svg.appendChild(svgEl("path", { d: sPath.trim(), class: "braid-ribbon braid-ribbon-sunnah" }));

    let activeCx = null;
    let draggedRecently = false;

    // Crossing nodes
    stageEvents.forEach((ev, idx) => {
      const cx = xs[idx];
      const isActive = state.eventId === ev.event_id;
      if (isActive) activeCx = cx;
      const ec = manifest.events[ev.event_id] || { total: 0, high: 0, medium: 0 };
      const cnt = state.depth === 1 ? ec.high : (state.depth === 2 ? ec.high + ec.medium : ec.total);
      const fullTitle = ev.title[L] || ev.title.ar;

      const g = svgEl("g", {
        class: isActive ? "braid-node is-active" : "braid-node",
        tabindex: "0",
        role: "button",
        "aria-pressed": isActive ? "true" : "false",
        "aria-label": `${fullTitle} (${cnt})`
      });

      const titleTip = svgEl("title");
      titleTip.textContent = `${shortYearLabel(ev, L)} — ${fullTitle} (${cnt})`;
      g.appendChild(titleTip);

      if (isActive) {
        g.appendChild(svgEl("circle", { cx, cy: midY, r: 29, class: "braid-node-halo" }));
      }
      g.appendChild(svgEl("circle", { cx, cy: midY, r: isActive ? 20 : 17, class: "braid-node-dot" }));

      const yrTxt = svgEl("text", { x: cx, y: 22, "text-anchor": "middle", class: "braid-node-year" });
      yrTxt.textContent = shortYearLabel(ev, L);
      g.appendChild(yrTxt);

      const cntTxt = svgEl("text", { x: cx, y: midY + 5, "text-anchor": "middle", class: "braid-node-cnt" });
      cntTxt.textContent = String(cnt);
      g.appendChild(cntTxt);

      const lines = wrapBraidLabel(fullTitle, L === "ar" ? 23 : 21);
      const lblTxt = svgEl("text", {
        x: cx,
        y: 120,
        "text-anchor": "middle",
        class: "braid-node-label"
      });
      lines.forEach((line, li) => {
        const ts = svgEl("tspan", { x: cx, dy: li === 0 ? "0" : "21" });
        ts.textContent = line;
        lblTxt.appendChild(ts);
      });
      g.appendChild(lblTxt);

      const activate = () => {
        if (draggedRecently) return;
        const maxS = Math.max(0, scrollBox.scrollWidth - scrollBox.clientWidth);
        if (maxS > 2) state.braidScroll[state.stage] = (maxS - scrollBox.scrollLeft) / maxS;
        state.eventId = state.eventId === ev.event_id ? "" : ev.event_id;
        state.page = 1;
        history.replaceState(null, "", state.eventId ? `#event-${state.eventId}` : `#phase-${state.stage}`);
        render();
      };
      g.addEventListener("click", activate);
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); }
      });

      svg.appendChild(g);
    });

    scrollBox.appendChild(svg);
    wrap.appendChild(scrollBox);

    // Interactive Horizontal Scrubber Cursor + Step Buttons (RTL: right = start, left = end)
    const navBar = el("div", "braid-nav-bar");
    navBar.dir = "rtl";

    const btnEarlier = el("button", "braid-step-btn", "›");
    btnEarlier.type = "button";
    btnEarlier.setAttribute("aria-label", ui.braidNext);

    const scrubber = document.createElement("input");
    scrubber.type = "range";
    scrubber.dir = "rtl";
    scrubber.className = "braid-scrubber";
    scrubber.min = "0";
    scrubber.max = "1000";
    scrubber.step = "1";
    scrubber.value = "0";
    scrubber.setAttribute("aria-label", ui.braidScrubLabel);

    const btnLater = el("button", "braid-step-btn", "‹");
    btnLater.type = "button";
    btnLater.setAttribute("aria-label", ui.braidPrev);

    const posPill = el("span", "braid-pos-pill", ui.braidMilestones(n));
    posPill.dir = "ltr";

    navBar.appendChild(btnEarlier);
    navBar.appendChild(scrubber);
    navBar.appendChild(btnLater);
    navBar.appendChild(posPill);
    wrap.appendChild(navBar);

    const syncNavFromScroll = () => {
      const maxScroll = Math.max(0, scrollBox.scrollWidth - scrollBox.clientWidth);
      if (maxScroll <= 2) {
        navBar.hidden = true;
        return;
      }
      navBar.hidden = false;
      // Progress: 0 at right edge (start of phase), 1 at left edge (end of phase)
      const progress = Math.min(1, Math.max(0, (maxScroll - scrollBox.scrollLeft) / maxScroll));
      scrubber.value = String(Math.round(progress * 1000));
      btnEarlier.disabled = progress <= 0.002;
      btnLater.disabled = progress >= 0.998;
      state.braidScroll[state.stage] = progress;

      // Live visible milestone range indicator (e.g. "1–4 / 22")
      const viewStart = scrollBox.scrollLeft;
      const viewEnd = viewStart + scrollBox.clientWidth;
      let firstVis = null;
      let lastVis = null;
      for (let i = 0; i < xs.length; i++) {
        if (xs[i] + 60 >= viewStart && xs[i] - 60 <= viewEnd) {
          if (firstVis === null) firstVis = i + 1;
          lastVis = i + 1;
        }
      }
      posPill.textContent = firstVis !== null ? `${firstVis}–${lastVis} / ${n}` : ui.braidMilestones(n);
    };

    scrubber.addEventListener("input", () => {
      const maxScroll = Math.max(0, scrollBox.scrollWidth - scrollBox.clientWidth);
      const progress = Number(scrubber.value) / 1000;
      scrollBox.scrollLeft = maxScroll * (1 - progress);
      syncNavFromScroll();
    });

    btnEarlier.addEventListener("click", () => {
      scrollBox.scrollBy({ left: step * 2, behavior: "smooth" });
    });
    btnLater.addEventListener("click", () => {
      scrollBox.scrollBy({ left: -step * 2, behavior: "smooth" });
    });

    scrollBox.addEventListener("scroll", syncNavFromScroll, { passive: true });

    // Click-and-drag panning directly on the braid track (zero leaked listeners)
    scrollBox.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      draggedRecently = false;
      const startClientX = e.clientX;
      const startScrollLeft = scrollBox.scrollLeft;
      scrollBox.classList.add("is-dragging");

      const onMove = (ev) => {
        const dx = ev.clientX - startClientX;
        if (Math.abs(dx) > 6) draggedRecently = true;
        if (draggedRecently) scrollBox.scrollLeft = startScrollLeft - dx;
      };
      const onEnd = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onEnd);
        window.removeEventListener("pointercancel", onEnd);
        scrollBox.classList.remove("is-dragging");
        if (draggedRecently) setTimeout(() => { draggedRecently = false; }, 60);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onEnd);
      window.addEventListener("pointercancel", onEnd);
    });

    // Start at right edge (Event #1), restore saved progress, or center active node
    requestAnimationFrame(() => {
      const maxScroll = Math.max(0, scrollBox.scrollWidth - scrollBox.clientWidth);
      if (activeCx !== null && maxScroll > 2) {
        const target = Math.max(0, Math.min(maxScroll, activeCx - scrollBox.clientWidth / 2));
        scrollBox.scrollLeft = target;
      } else if (typeof state.braidScroll[state.stage] === "number") {
        const savedProgress = Math.min(1, Math.max(0, state.braidScroll[state.stage]));
        scrollBox.scrollLeft = maxScroll * (1 - savedProgress);
      } else {
        scrollBox.scrollLeft = maxScroll;
      }
      syncNavFromScroll();
    });

    // Quick "all milestones" reset pill if a node is active
    if (state.eventId) {
      const resetRow = el("div", "braid-reset-row");
      const allBtn = el("button", "sunnah-clear-btn", ui.allEvents);
      allBtn.type = "button";
      allBtn.addEventListener("click", () => {
        state.eventId = "";
        state.page = 1;
        history.replaceState(null, "", `#phase-${state.stage}`);
        render();
      });
      resetRow.appendChild(allBtn);
      wrap.appendChild(resetRow);
    }

    return wrap;
  }

  /**
   * Concept 4: Braided Narrative Block for an active Sirah milestone or Surah
   * Weaves Voice 1 (Sirah) -> Voice 2 (Revealed Surahs with context) -> Voice 3 (Hadiths)
   */
  function buildBraidedContextVoices(L, ui) {
    const box = el("div", "braid-voices-stack");
    let targetEvents = [];
    let targetSuras = [];

    if (state.suraCanon && surasByCanon[state.suraCanon]) {
      const sObj = surasByCanon[state.suraCanon];
      targetSuras = [sObj];
      if (sObj.primary_event_id && eventsById[sObj.primary_event_id]) {
        targetEvents = [eventsById[sObj.primary_event_id]];
      }
    } else if (state.eventId && eventsById[state.eventId]) {
      const ev = eventsById[state.eventId];
      targetEvents = [ev];
      targetSuras = (ev.linked_suras || [])
        .map(ls => surasByCanon[ls.canonical_number])
        .filter(Boolean);
    }

    if (!targetEvents.length && !targetSuras.length) return null;

    if (state.voices.sira && targetEvents.length) {
      const ev = targetEvents[0];
      const siraCard = el("section", "braid-voice braid-voice-sira");
      const head = el("div", "braid-voice-head");
      head.appendChild(el("span", "braid-voice-tag", ui.siraVoiceTag));
      const loc = ev.location?.[L] || ev.location?.ar || "";
      head.appendChild(el("span", "braid-voice-meta", `${shortYearLabel(ev, L)}${loc ? ` · ${loc}` : ""}`));
      siraCard.appendChild(head);
      siraCard.appendChild(el("h3", "braid-voice-title", ev.title[L] || ev.title.ar));
      siraCard.appendChild(el("p", "braid-voice-body", ev.summary[L] || ev.summary.ar));
      box.appendChild(siraCard);
    }

    if (state.voices.quran && targetSuras.length) {
      const qCard = el("section", "braid-voice braid-voice-quran");
      qCard.appendChild(el("div", "braid-voice-tag", ui.quranVoiceTag));
      const grid = el("div", "braid-suras-grid");
      for (const sObj of targetSuras) {
        const sTile = el("div", "braid-sura-tile");
        const sHead = el("div", "braid-sura-head");
        const sName = el("strong", "braid-sura-name", L === "ar" ? `سورة ${sObj.name_ar}` : `${L === "fr" ? sObj.name_fr : sObj.name_en} (${sObj.name_ar})`);
        const isMadani = Number(sObj.revelation_order) >= 87;
        const periodKey = isMadani ? "madani" : "makki";
        const periodBadge = el(
          "span",
          `period-badge period-badge-${periodKey}`,
          isMadani
            ? (L === "fr" ? "Médinoise" : L === "en" ? "Medinan" : "مدنية")
            : (L === "fr" ? "Mecquoise" : L === "en" ? "Meccan" : "مكية")
        );
        periodBadge.dataset.period = periodKey;
        const rankText = L === "fr"
          ? `Révélation n°${sObj.revelation_order} / 114 · Mushaf n°${sObj.canonical_number}`
          : L === "en"
            ? `Revelation #${sObj.revelation_order} / 114 · Mushaf #${sObj.canonical_number}`
            : `النزول ${sObj.revelation_order} / 114 · المصحف ${sObj.canonical_number}`;
        const sRank = el("span", "braid-sura-rank", rankText);
        sHead.appendChild(sName);
        sHead.appendChild(periodBadge);
        sHead.appendChild(sRank);
        sTile.appendChild(sHead);

        if (sObj.sira_context?.[L] || sObj.sira_context?.ar) {
          sTile.appendChild(el("p", "braid-sura-ctx", sObj.sira_context[L] || sObj.sira_context.ar));
        }

        const actions = el("div", "braid-sura-links");
        const aRev = el("a", "sunnah-quran-link", ui.readSurah);
        aRev.href = surahUrl(sObj.canonical_number);
        const aMushaf = el("a", "braid-mushaf-link", ui.readMushaf);
        aMushaf.href = mushafUrl(sObj.canonical_number);
        actions.appendChild(aRev);
        actions.appendChild(aMushaf);
        sTile.appendChild(actions);
        grid.appendChild(sTile);
      }
      qCard.appendChild(grid);
      box.appendChild(qCard);
    }

    return box.childNodes.length ? box : null;
  }

  function buildCard(item, L, ui) {
    const card = el("article", "sunnah-card braid-voice-sunnah");
    card.dataset.hadithId = String(item.id);

    const head = el("div", "sunnah-card-head");
    const idGroup = el("div", "sunnah-id-group");
    idGroup.appendChild(el("span", "sunnah-id-badge", `#${item.id}`));
    const crumb = el("span", "sunnah-crumb", item.sub ? `${item.ch} ‹ ${item.sub}` : item.ch);
    crumb.lang = "ar";
    crumb.dir = "rtl";
    idGroup.appendChild(crumb);
    head.appendChild(idGroup);

    const badges = el("div", "sunnah-badges");
    badges.appendChild(el("span", `sunnah-badge sunnah-cert-${item.cert.toLowerCase()}`, ui.cert[item.cert] || item.cert));
    badges.appendChild(el("span", "sunnah-badge sunnah-type-badge", ui.types[item.type] || item.type));
    if (item.inc || item.aud?.nasikh) {
      badges.appendChild(el("span", "sunnah-badge sunnah-grad-badge", ui.gradBadge));
    }
    head.appendChild(badges);
    card.appendChild(head);

    const matn = el("p", "sunnah-matn", item.txt);
    matn.lang = "ar";
    matn.dir = "rtl";
    card.appendChild(matn);

    const metaRow = el("div", "sunnah-meta-row");
    if (item.narr) {
      metaRow.appendChild(el("span", "sunnah-meta-chip", `${ui.narrLabel}: ${item.narr}`));
    }
    if (item.bb && item.bb.length === 2) {
      metaRow.appendChild(el("span", "sunnah-meta-chip", `${ui.bboxLabel}: ${item.bb[0]} → ${item.bb[1]}`));
    }
    if (item.gr) {
      const grSpan = el("span", "sunnah-meta-chip sunnah-grade-chip", item.gr);
      grSpan.lang = "ar";
      metaRow.appendChild(grSpan);
    }
    if (item.tk) {
      const tkSpan = el("span", "sunnah-meta-chip", item.tk);
      tkSpan.lang = "ar";
      metaRow.appendChild(tkSpan);
    }
    card.appendChild(metaRow);

    const linksRow = el("div", "sunnah-links-row");
    if (item.q) {
      const sObj = surasByCanon[item.q.s];
      const a = el("a", "sunnah-quran-link");
      a.href = surahUrl(item.q.s);
      const sTitle = L === "ar"
        ? `سورة ${item.q.ar}${item.q.v ? ` (${item.q.v})` : ""}`
        : `${sObj ? (L === "fr" ? sObj.name_fr : sObj.name_en) : item.q.ar}${item.q.v ? ` v.${item.q.v}` : ""} (#${item.q.r})`;
      a.textContent = `${ui.readSurah}: ${sTitle}`;
      linksRow.appendChild(a);
    }
    if (item.ev && eventsById[item.ev]) {
      const ev = eventsById[item.ev];
      const evBtn = el("button", "sunnah-event-chip", `◆ ${ev.title[L] || ev.title.ar}`);
      evBtn.type = "button";
      evBtn.addEventListener("click", () => {
        state.suraCanon = null;
        state.stage = bithaToStage(ev.bitha_year);
        state.eventId = ev.event_id;
        state.page = 1;
        history.replaceState(null, "", `#event-${ev.event_id}`);
        render();
      });
      linksRow.appendChild(evBtn);
    }
    if (item.inc) {
      linksRow.appendChild(el("span", "sunnah-inc-note", `${ui.incOf}${item.inc}${item.incf?.length ? ` · ${item.incf[0]}` : ""}`));
    }
    if (linksRow.childNodes.length) card.appendChild(linksRow);

    const audKeys = Object.keys(item.aud || {});
    if (item.rsn || audKeys.length) {
      const det = el("details", "sunnah-audit");
      det.appendChild(el("summary", "", ui.whyPeriod));
      const body = el("div", "sunnah-audit-body");
      if (item.rsn) {
        const p = el("p", "sunnah-reasoning", item.rsn);
        p.lang = "fr";
        p.dir = "ltr";
        body.appendChild(p);
      }
      if (audKeys.length) {
        const ul = el("ul", "sunnah-audit-list");
        for (const k of audKeys) {
          const li = el("li");
          const sMeta = sourceMetaByKey[k];
          const lbl = sMeta ? (sMeta[L] || sMeta.ar) : k;
          li.appendChild(el("strong", "", `${lbl}: `));
          const val = el("span", "sunnah-audit-val", item.aud[k]);
          val.lang = "ar";
          val.dir = "auto";
          li.appendChild(val);
          ul.appendChild(li);
        }
        body.appendChild(ul);
      }
      det.appendChild(body);
      card.appendChild(det);
    }

    return card;
  }

  async function render() {
    const L = lang();
    const ui = UI[L];

    let entries = [];
    if (state.suraCanon) {
      const bundle = await loadSuraSlice(state.suraCanon);
      entries = bundle ? bundle.merged : [];
    } else {
      entries = await loadPhase(state.stage);
    }

    root.replaceChildren();

    // 1. Pedagogical Depth Switcher (3 levels)
    const depthBar = el("section", "sunnah-depth-bar");
    depthBar.appendChild(el("div", "sunnah-bar-label", ui.depthLabel));
    const depthBtns = el("div", "sunnah-depth-group");
    depthBtns.setAttribute("role", "group");
    for (const [lvl, label, hint] of [
      [1, `${ui.d1} (${manifest.cert_totals.High})`, ui.d1Hint],
      [2, `${ui.d2} (${manifest.cert_totals.High + manifest.cert_totals.Medium})`, ui.d2Hint],
      [3, `${ui.d3} (${manifest.total})`, ui.d3Hint]
    ]) {
      const b = el("button", "sunnah-depth-btn", label);
      b.type = "button";
      b.title = hint;
      b.setAttribute("aria-pressed", state.depth === lvl ? "true" : "false");
      b.addEventListener("click", () => {
        state.depth = lvl;
        state.page = 1;
        render();
      });
      depthBtns.appendChild(b);
    }
    depthBar.appendChild(depthBtns);
    depthBar.appendChild(el("p", "sunnah-depth-hint", state.depth === 1 ? ui.d1Hint : (state.depth === 2 ? ui.d2Hint : ui.d3Hint)));
    root.appendChild(depthBar);

    // 2. 4 Chronological Phase Tabs + Transversal
    const phaseTabs = el("nav", "sunnah-phase-tabs");
    phaseTabs.setAttribute("aria-label", "Chronological Phases");
    for (const st of [1, 2, 3, 4, 0]) {
      const pm = manifest.phases[String(st)];
      const visibleCount = state.depth === 1 ? pm.high : (state.depth === 2 ? pm.high + pm.medium : pm.total);
      const tab = el("button", `sunnah-phase-tab sunnah-stage-${st}`);
      tab.type = "button";
      tab.setAttribute("aria-pressed", (!state.suraCanon && state.stage === st) ? "true" : "false");
      tab.appendChild(el("span", "sunnah-phase-title", pm[L] || pm.ar));
      tab.appendChild(el("span", "sunnah-phase-count", `${visibleCount} · ${pm[`range_${L}`] || pm.range_ar}`));
      tab.addEventListener("click", () => {
        state.suraCanon = null;
        state.stage = st;
        state.eventId = "";
        state.page = 1;
        history.replaceState(null, "", `#phase-${st}`);
        render();
      });
      phaseTabs.appendChild(tab);
    }
    root.appendChild(phaseTabs);

    // 3. Interactive SVG "La Tresse du Temps" (for phases 1-4)
    const stageEvents = !state.suraCanon ? (eventsByStage[state.stage] || []) : [];
    if (stageEvents.length) {
      root.appendChild(buildTimeBraidSvg(stageEvents, L, ui));
    }

    // Active surah filter banner OR phase summary
    if (state.suraCanon && surasByCanon[state.suraCanon]) {
      const sObj = surasByCanon[state.suraCanon];
      const banner = el("div", "sunnah-phase-summary sunnah-sura-banner");
      const nameStr = L === "ar" ? sObj.name_ar : (L === "fr" ? sObj.name_fr : sObj.name_en);
      banner.appendChild(el("strong", "", ui.suraFilterBanner(nameStr)));
      const actions = el("div", "sunnah-banner-actions");
      const readLink = el("a", "sunnah-quran-link", ui.readSurah);
      readLink.href = surahUrl(state.suraCanon);
      const clr = el("button", "sunnah-clear-btn", ui.clearFilter);
      clr.type = "button";
      clr.addEventListener("click", () => {
        state.suraCanon = null;
        state.page = 1;
        history.replaceState(null, "", `#phase-${state.stage}`);
        render();
      });
      actions.appendChild(readLink);
      actions.appendChild(clr);
      banner.appendChild(actions);
      root.appendChild(banner);
    } else {
      const pm = manifest.phases[String(state.stage)];
      const sumBox = el("div", "sunnah-phase-summary");
      sumBox.appendChild(el("p", "", pm[`summary_${L}`] || pm.summary_ar));
      root.appendChild(sumBox);
    }

    // 4. Interwoven Voices Bar (Sira / Quran / Sunnah toggles) + Search & Filters
    const voicesBar = el("div", "braid-voices-bar");
    voicesBar.appendChild(el("span", "braid-voices-lbl", ui.voicesLabel));
    for (const [key, label] of [
      ["sira", ui.vSira],
      ["quran", ui.vQuran],
      ["sunnah", ui.vSunnah]
    ]) {
      const vb = el("button", `braid-voice-btn braid-vbtn-${key}`, label);
      vb.type = "button";
      vb.setAttribute("aria-pressed", state.voices[key] ? "true" : "false");
      vb.addEventListener("click", () => {
        state.voices[key] = !state.voices[key];
        render();
      });
      voicesBar.appendChild(vb);
    }
    root.appendChild(voicesBar);

    const toolbar = el("div", "sunnah-toolbar");
    const search = el("input", "sunnah-search");
    search.type = "search";
    search.placeholder = ui.searchPh;
    search.value = state.query;
    search.addEventListener("input", (e) => {
      state.query = e.target.value;
      state.page = 1;
      renderListOnly();
    });
    toolbar.appendChild(search);

    const typeSel = el("select", "sunnah-select");
    typeSel.appendChild(new Option(ui.typeAll, "all", state.type === "all", state.type === "all"));
    for (const tKey of ["Marfu_Qawli", "Marfu_Fili", "Hukm_Raf", "Mawquf"]) {
      typeSel.appendChild(new Option(ui.types[tKey], tKey, state.type === tKey, state.type === tKey));
    }
    typeSel.addEventListener("change", (e) => {
      state.type = e.target.value;
      state.page = 1;
      render();
    });
    toolbar.appendChild(typeSel);

    const gradBtn = el("button", "sunnah-grad-toggle", `${ui.graduality} (${manifest.graduality_count})`);
    gradBtn.type = "button";
    gradBtn.setAttribute("aria-pressed", state.gradualityOnly ? "true" : "false");
    gradBtn.addEventListener("click", () => {
      state.gradualityOnly = !state.gradualityOnly;
      state.page = 1;
      render();
    });
    toolbar.appendChild(gradBtn);
    root.appendChild(toolbar);

    // 5. Continuous Braided Spine container (Voice 1 Sira -> Voice 2 Quran -> Voice 3 Sunnah)
    const braidStream = el("div", "braid-stream");
    const contextVoices = buildBraidedContextVoices(L, ui);
    if (contextVoices) braidStream.appendChild(contextVoices);

    const listWrap = el("div", "sunnah-list-wrap");
    braidStream.appendChild(listWrap);
    root.appendChild(braidStream);

    function renderListOnly() {
      listWrap.replaceChildren();
      if (!state.voices.sunnah) return;

      const curQ = normAr(state.query.trim());
      const curFiltered = entries.filter(item => {
        if (!state.suraCanon && !certAllowed(item.cert)) return false;
        if (state.suraCanon && state.depth === 1 && item.cert === "Low") return false;
        if (state.eventId && item.ev !== state.eventId) return false;
        if (state.type !== "all" && item.type !== state.type) return false;
        if (state.gradualityOnly && !(item.inc || item.aud?.nasikh)) return false;
        if (curQ && !item._search.includes(curQ)) return false;
        return true;
      });
      const tot = curFiltered.length;
      const totP = Math.max(1, Math.ceil(tot / state.pageSize));
      if (state.page > totP) state.page = totP;
      const sI = (state.page - 1) * state.pageSize;
      const curSlice = curFiltered.slice(sI, sI + state.pageSize);

      const statusRow = el("div", "sunnah-status-row");
      statusRow.appendChild(el("span", "braid-voice-tag", ui.sunnahVoiceTag));
      statusRow.appendChild(el("span", "", tot ? ui.showing(sI + 1, Math.min(sI + state.pageSize, tot), tot) : ui.showing(0, 0, 0)));
      listWrap.appendChild(statusRow);

      if (!curSlice.length) {
        listWrap.appendChild(el("p", "sunnah-empty", ui.empty));
        return;
      }

      const cards = el("div", "sunnah-cards");
      for (const item of curSlice) {
        cards.appendChild(buildCard(item, L, ui));
      }
      listWrap.appendChild(cards);

      if (totP > 1) {
        const pager = el("nav", "sunnah-pager");
        const prevBtn = el("button", "sunnah-page-btn", ui.prev);
        prevBtn.type = "button";
        prevBtn.disabled = state.page <= 1;
        prevBtn.addEventListener("click", () => { state.page--; renderListOnly(); window.scrollTo({ top: 0, behavior: "smooth" }); });
        const nextBtn = el("button", "sunnah-page-btn", ui.next);
        nextBtn.type = "button";
        nextBtn.disabled = state.page >= totP;
        nextBtn.addEventListener("click", () => { state.page++; renderListOnly(); window.scrollTo({ top: 0, behavior: "smooth" }); });
        pager.appendChild(prevBtn);
        pager.appendChild(el("span", "sunnah-page-info", ui.pageOf(state.page, totP)));
        pager.appendChild(nextBtn);
        listWrap.appendChild(pager);
      }
    }

    renderListOnly();
  }

  async function init() {
    root.textContent = UI[lang()].loading;
    try {
      const [mRes, sRes] = await Promise.all([fetch(manifestSrc), fetch(siraSrc)]);
      if (!mRes.ok || !sRes.ok) throw new Error("fetch failed");
      manifest = await mRes.json();
      sira = await sRes.json();
      for (const ev of sira.sira_events || []) {
        eventsById[ev.event_id] = ev;
        const st = bithaToStage(ev.bitha_year);
        eventsByStage[st].push(ev);
      }
      for (const su of sira.suras || []) {
        surasByCanon[su.canonical_number] = su;
      }
      for (const cs of manifest.control_sources || []) {
        sourceMetaByKey[cs.key] = cs;
      }
      applyHash();
      await render();
      window.addEventListener("hashchange", () => { applyHash(); render(); });
      const langSel = document.querySelector("[data-lang-select]");
      if (langSel) {
        langSel.addEventListener("change", () => setTimeout(() => render(), 20));
      }
    } catch (_) {
      root.textContent = UI[lang()].error;
    }
  }

  init();
})();
