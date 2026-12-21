import { isLtrUi } from "./i18n.js";
import { savedPosition } from "./state.js";
import {
  KHATMA_MAX_ITEMS,
  MADANI_START_PAGE,
  MAKKI_END_YEAR,
  MUSHAF_POSITION_KEY,
  POSITION_KEY,
  TOTAL_MUSHAF_PAGES,
  TOTAL_THOMONS,
  VALID_KHATMA_PACES,
} from "./config.js";
import { dom, readerLink, setPressed } from "./dom.js";
import { currentUiLang, themeLabel, trStr } from "./i18n.js";
import {
  loadKhatma,
  loadKhatmaProgress,
  resetKhatmaProgress,
  sanitizeKhatmaItem,
  saveKhatma,
  saveKhatmaProgress,
  todayIsoDate,
} from "./state.js";
import { trData } from "./translations.js";

export function sortedKhatmaItems(items, sortMode) {
  const copy = [...items];
  if (sortMode === "recent") {
    return copy.sort((a, b) => (b.addedAt - a.addedAt) || (a.order - b.order) || (a.ayah - b.ayah));
  }
  return copy.sort((a, b) => (a.order - b.order) || (a.ayah - b.ayah));
}

export function buildPlainTextBilan(khatma, sortMode) {
  const sortedItems = items => sortedKhatmaItems(items, sortMode);
    const ui = currentUiLang();
    const ordered = sortedItems(khatma.items);
    const suraCount = new Set(ordered.map(it => it.sura)).size;
    const makki = ordered.filter(it => it.year > 0 && it.year <= MAKKI_END_YEAR).length;
    const madani = ordered.filter(it => it.year > MAKKI_END_YEAR).length;
    const lines = ui === "fr"
      ? [
          `Bilan de la Khatma — القرآن المرتّب (${khatma.startedAt || todayIsoDate()})`,
          `Versets retenus : ${ordered.length} · Sourates : ${suraCount}` +
            (makki || madani ? ` · Mecquois : ${makki} · Médinois : ${madani}` : ""),
          "────────────────────────────",
          "",
        ]
      : ui === "en"
        ? [
            `Khatma Reflections — القرآن المرتّب (${khatma.startedAt || todayIsoDate()})`,
            `Saved verses: ${ordered.length} · Surahs: ${suraCount}` +
              (makki || madani ? ` · Meccan: ${makki} · Medinan: ${madani}` : ""),
            "────────────────────────────",
            "",
          ]
        : [
            `حصيلة الختمة — القرآن المرتّب (${khatma.startedAt || todayIsoDate()})`,
            `الآيات المختارة: ${ordered.length} · السور: ${suraCount}` +
              (makki || madani ? ` · مكية: ${makki} · مدنية: ${madani}` : ""),
            "────────────────────────────",
            "",
          ];
    for (const item of ordered) {
      let period = "";
      if (item.year > MAKKI_END_YEAR) {
        period = trStr(
          `مدنية · ${item.year - MAKKI_END_YEAR} هـ`,
          `Médinoise · ${item.year - MAKKI_END_YEAR} H`,
          `Medinan · ${item.year - MAKKI_END_YEAR} AH`
        );
      } else if (item.year > 0) {
        period = trStr(`مكية · السنة ~${item.year}`, `Mecquoise · ~An ${item.year}`, `Meccan · ~Year ${item.year}`);
      }
      const tLabel = item.theme ? themeLabel(item.theme) : "";
      lines.push(
        trStr(
          `• سورة ${item.sura} — الآية ${item.ayah}`,
          `• ${trData.formatSuraUi(item.sura)} — Verset ${item.ayah}`,
          `• ${trData.formatSuraUi(item.sura)} — Verse ${item.ayah}`
        ) + (item.riwaya === "warsh" ? trStr(" · ورش", " · Warsh", " · Warsh") : "")
        + (period ? ` (${period})` : "") + (tLabel ? ` · ${tLabel}` : "")
      );
      if (isLtrUi() && item.trText) {
        lines.push(item.trLang === "en" ? `  "${item.trText}"` : `  « ${item.trText} »`);
        if (item.text) lines.push(`  (${item.text})`);
      } else {
        if (item.text) lines.push(`  «${item.text}»`);
        if (item.trText) lines.push(item.trLang === "en" ? `  "${item.trText}"` : `  « ${item.trText} »`);
      }
      if (item.note) lines.push(trStr(`  خاطرة: ${item.note}`, `  Réflexion : ${item.note}`, `  Note: ${item.note}`));
      lines.push("");
    }
    return lines.join("\n").trim() + "\n";
  }


export function countReadSurahs(activePage, maxPages, isMushafOrder, suraItems = null) {
  if (!Number.isFinite(activePage) || activePage <= 0) return 0;
  if (activePage >= maxPages) return 114;
  if (suraItems && suraItems.length) {
    let count = 0;
    for (const item of suraItems) {
      const startPage = Number(
        item?.dataset
          ? (isMushafOrder ? item.dataset.mushafPage : item.dataset.revPage)
          : (isMushafOrder ? item?.mushafPage : item?.revPage)
      );
      if (Number.isFinite(startPage) && startPage > 0 && startPage <= activePage) {
        count += 1;
      }
    }
    return Math.min(114, Math.max(1, count));
  }
  return Math.min(114, Math.max(1, Math.round((activePage / maxPages) * 114)));
}

export function formatProgressHeadline({ readSurahs, activePage, sessionTime = "08:00", isMushafOrder = false, uiLang = null }) {
  const lang = uiLang || currentUiLang();
  const time = typeof sessionTime === "string" && /^\d{2}:\d{2}$/.test(sessionTime) ? sessionTime : "08:00";
  const count = Math.min(114, Math.max(0, Number(readSurahs) || 0));
  if (lang === "fr") {
    const scope = isMushafOrder ? "sourates lues" : "sourates révélées lues";
    return activePage > 0
      ? `${count}/114 ${scope} • Prochaine session prévue demain à ${time}`
      : `0/114 ${scope} • Première session prévue aujourd'hui à ${time}`;
  }
  if (lang === "en") {
    const scope = isMushafOrder ? "surahs read" : "revealed surahs read";
    return activePage > 0
      ? `${count}/114 ${scope} • Next session scheduled tomorrow at ${time}`
      : `0/114 ${scope} • First session scheduled today at ${time}`;
  }
  const scope = isMushafOrder ? "سورة مقروءة" : "سورة منزلة مقروءة";
  return activePage > 0
    ? `${count}/114 ${scope} • الجلسة القادمة غدًا الساعة ${time}`
    : `0/114 ${scope} • الجلسة الأولى اليوم الساعة ${time}`;
}

export function createProgressRenderer({
  mode,
  getOrder,
  progressCard,
  progressBar,
  progressPct,
  progressHeadline,
  progressMeta,
  paceButtons,
  resumeBtn,
}) {
  function renderProgress() {
    if (!progressCard) return;
    const activeOrder = getOrder();
    const isMushafOrder = activeOrder === "mushaf";
    const maxPages = isMushafOrder ? TOTAL_MUSHAF_PAGES : TOTAL_THOMONS;
    const prog = loadKhatmaProgress(activeOrder);
    const saved = savedPosition(maxPages, activeOrder);
    const activePage = Math.max(prog.currentPage, saved?.page || 0);
    const hizb = activePage > 0
      ? Math.min(60, Math.max(1, Math.ceil((activePage / maxPages) * 60)))
      : 0;
    const pct = activePage > 0 ? Math.min(100, Math.round((activePage / maxPages) * 100)) : 0;
    const remainingPages = Math.max(0, maxPages - activePage);
    const pagesPerDay = isMushafOrder ? (prog.pace * (TOTAL_MUSHAF_PAGES / TOTAL_THOMONS)) : prog.pace;
    const remainingDays = remainingPages > 0 ? Math.ceil(remainingPages / pagesPerDay) : 0;
    const isMadani = !isMushafOrder && activePage >= MADANI_START_PAGE;
    const suraNodes = typeof document !== "undefined"
      ? Array.from(document.querySelectorAll("[data-sura-list] > li"))
      : [];
    const readSurahs = countReadSurahs(activePage, maxPages, isMushafOrder, suraNodes);
    const sessionTime = prog.sessionTime || "08:00";

    if (progressBar) {
      progressBar.value = activePage;
      progressBar.max = maxPages;
    }
    if (progressPct) {
      progressPct.textContent = `${pct}%`;
    }
    if (progressHeadline) {
      progressHeadline.textContent = formatProgressHeadline({
        readSurahs,
        activePage,
        sessionTime,
        isMushafOrder,
      });
    }
    for (const btn of paceButtons) {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.khatmaPace) === prog.pace));
    }

    if (progressMeta) {
      const chips = [];
      if (activePage > 0) {
        chips.push({
          text: trStr(
            `الصفحة ${activePage} / ${maxPages}`,
            `Page ${activePage} / ${maxPages}`,
            `Page ${activePage} / ${maxPages}`
          ),
        });
        chips.push({ text: trStr(`الحزب ${hizb} / 60`, `Hizb ${hizb} / 60`, `Hizb ${hizb} / 60`) });
        if (!isMushafOrder) {
          chips.push({
            text: isMadani
              ? trStr("العهد المدني", "Période médinoise", "Medinan period")
              : trStr("العهد المكي", "Période mecquoise", "Meccan period"),
            period: isMadani ? "madani" : "makki",
          });
        } else {
          chips.push({ text: trStr("ترتيب المصحف", "Ordre du Mushaf", "Mushaf order") });
        }
        if (prog.visited.size > 1 && prog.visited.size !== activePage) {
          chips.push({
            text: trStr(
              `${prog.visited.size} صفحة مقروءة`,
              `${prog.visited.size} pages lues`,
              `${prog.visited.size} pages read`
            ),
          });
        }
        if (remainingDays > 0) {
          chips.push({
            text: trStr(
              `~${remainingDays} يومًا متبقيًا`,
              `~${remainingDays} j restants`,
              `~${remainingDays} days left`
            ),
          });
        } else {
          chips.push({
            text: trStr(
              `114/114 سورة مكتملة · الجلسة القادمة غدًا ${sessionTime}`,
              `114/114 sourates achevées · Prochaine session demain à ${sessionTime}`,
              `114/114 surahs completed · Next session tomorrow at ${sessionTime}`
            ),
          });
        }
      } else {
        chips.push({
          text: isMushafOrder
            ? trStr(
                "ابدأ من الصفحة 1 (سورة الفاتحة) لتتبّع تقدّم ختمتك في ترتيب المصحف.",
                "Commencez à la page 1 (Sourate Al-Fâtiha) pour suivre votre avancée dans l'ordre du Mushaf.",
                "Start at Page 1 (Surah Al-Fatihah) to track your Khatma in Mushaf order."
              )
            : trStr(
                "ابدأ من الصفحة 1 (سورة العلق) لتتبّع تقدّم ختمتك تلقائيًا.",
                "Commencez à la page 1 (Sourate Al-'Alaq) pour suivre votre avancée automatiquement.",
                "Start at Page 1 (Surah Al-'Alaq) to track your Khatma progress automatically."
              ),
        });
      }
      const frag = document.createDocumentFragment();
      chips.forEach((chip, idx) => {
        if (idx > 0) {
          const dot = document.createElement("span");
          dot.setAttribute("aria-hidden", "true");
          dot.textContent = "·";
          frag.append(dot);
        }
        const span = document.createElement("span");
        if (chip.period) {
          span.className = `period-badge period-badge-${chip.period}`;
          span.dataset.period = chip.period;
        }
        span.textContent = chip.text;
        frag.append(span);
      });
      progressMeta.replaceChildren(frag);
    }

    if (resumeBtn) {
      if (activePage > 0) {
        const resumeMode = saved?.mode || mode;
        resumeBtn.href = readerLink("", resumeMode, activePage, saved?.verse || "", activeOrder);
        resumeBtn.textContent = trStr(
          `متابعة (ص ${activePage})`,
          `Reprendre (p. ${activePage})`,
          `Resume (p. ${activePage})`
        );
      } else {
        resumeBtn.href = readerLink("", mode, 1, "", activeOrder);
        resumeBtn.textContent = trStr("بدء القراءة", "Commencer", "Start reading");
      }
    }
  }

  return renderProgress;
}

export function wireKhatmaBackupActions({
  exportBtn,
  importBtn,
  fileInput,
  resetBtn,
  paceButtons,
  getOrder,
  getSortMode,
  clearEditing,
  render,
  renderProgress,
  setStatus,
}) {
  let resetPending = false;
  let resetTimer;

  exportBtn?.addEventListener("click", () => {
    const khatma = loadKhatma();
    if (!khatma.items.length) return;
    const payload = {
      app: "Quran Chrono",
      version: 1,
      startedAt: khatma.startedAt,
      exportedAt: todayIsoDate(),
      items: sortedKhatmaItems(khatma.items, getSortMode()),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `khatma-bilan-${todayIsoDate() || "backup"}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(trStr("تم تصدير ملف النسخة الاحتياطية (JSON).", "Sauvegarde JSON exportée.", "JSON backup exported."));
  });

  importBtn?.addEventListener("click", () => {
    if (fileInput) {
      fileInput.value = "";
      fileInput.click();
    }
  });

  fileInput?.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      setStatus(trStr("الملف كبير جدًا (الحد الأقصى 512 كيلوبايت).", "Fichier trop volumineux (max. 512 Ko).", "File too large (max 512 KB)."));
      return;
    }
    try {
      const parsed = JSON.parse(await file.text());
      const incoming = Array.isArray(parsed?.items) ? parsed.items : (Array.isArray(parsed) ? parsed : null);
      if (!incoming) {
        setStatus(trStr("صيغة الملف غير صالحة.", "Format de fichier invalide.", "Invalid file format."));
        return;
      }
      const current = loadKhatma();
      const map = new Map(current.items.map(it => [it.id, it]));
      let added = 0;
      for (const rawEntry of incoming) {
        const clean = sanitizeKhatmaItem(rawEntry);
        if (!clean) continue;
        if (!map.has(clean.id)) added += 1;
        map.set(clean.id, clean);
        if (map.size >= KHATMA_MAX_ITEMS) break;
      }
      current.items = Array.from(map.values()).slice(0, KHATMA_MAX_ITEMS);
      if (typeof parsed?.startedAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.startedAt)) {
        current.startedAt = parsed.startedAt;
      }
      saveKhatma(current);
      render();
      setStatus(
        trStr(
          `تم استيراد ${added} آية جديدة بنجاح (المجموع: ${current.items.length}).`,
          `${added} nouveau(x) verset(s) importé(s) (total : ${current.items.length}).`,
          `Imported ${added} new verse(s) (total: ${current.items.length}).`
        )
      );
    } catch {
      setStatus(trStr("تعذّر قراءة ملف JSON.", "Impossible de lire le fichier JSON.", "Unable to read JSON file."));
    }
  });

  resetBtn?.addEventListener("click", () => {
    if (!resetPending) {
      resetPending = true;
      resetBtn.textContent = trStr("تأكيد المسح؟ (صدّر نسخة أولًا)", "Confirmer ? (exportez d’abord)", "Confirm reset? (export first)");
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        resetPending = false;
        resetBtn.textContent = trStr("بدء ختمة جديدة", "Nouvelle Khatma", "New Khatma");
      }, 5000);
      return;
    }
    window.clearTimeout(resetTimer);
    resetPending = false;
    resetBtn.textContent = trStr("بدء ختمة جديدة", "Nouvelle Khatma", "New Khatma");
    saveKhatma({ startedAt: todayIsoDate(), items: [] });
    resetKhatmaProgress(getOrder());
    try { localStorage.removeItem(getOrder() === "mushaf" ? MUSHAF_POSITION_KEY : POSITION_KEY); } catch { /* ignore */ }
    clearEditing();
    render();
    setStatus(trStr("تم بدء ختمة جديدة.", "Nouvelle Khatma démarrée.", "New Khatma started."));
  });

  for (const btn of paceButtons) {
    btn.addEventListener("click", () => {
      const pace = Number(btn.dataset.khatmaPace);
      if (!VALID_KHATMA_PACES.has(pace)) return;
      const ord = getOrder();
      const prog = loadKhatmaProgress(ord);
      prog.pace = pace;
      saveKhatmaProgress(prog, ord);
      renderProgress();
    });
  }

  return { isResetPending: () => resetPending };
}
