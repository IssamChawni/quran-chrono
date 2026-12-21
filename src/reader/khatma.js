import { MAKKI_END_YEAR, THEME_LABELS } from "./config.js";
import { warshLink } from "./dom.js";
import { isLtrUi } from "./i18n.js";
import { KHATMA_NOTE_MAX } from "./config.js";
import { copyText, dom, readerLink, setPressed } from "./dom.js";
import { currentUiLang, langChangeListeners, themeLabel, trStr } from "./i18n.js";
import {
  buildPlainTextBilan,
  createProgressRenderer,
  sortedKhatmaItems,
  wireKhatmaBackupActions,
} from "./khatma-progress.js";
import {
  loadKhatma,
  loadKhatmaProgress,
  saveKhatma,
} from "./state.js";
import { trData } from "./translations.js";

function initKhatmaPanel(mode, getOrder = () => "revelation") {
  const section = document.querySelector("[data-khatma-section]");
  const listEl = document.querySelector("[data-bookmarks-list]");
  const countEl = document.querySelector("[data-bookmarks-count]");
  const emptyEl = document.querySelector("[data-khatma-empty]");
  const summaryEl = document.querySelector("[data-khatma-summary]");
  const statsEl = document.querySelector("[data-khatma-stats]");
  const themesEl = document.querySelector("[data-khatma-themes]");
  const sortGroup = document.querySelector("[data-khatma-sort-group]");
  const sortButtons = document.querySelectorAll("[data-khatma-sort]");
  const copyBtn = document.querySelector("[data-khatma-copy]");
  const printBtn = document.querySelector("[data-khatma-print]");
  const exportBtn = document.querySelector("[data-khatma-export]");
  const importBtn = document.querySelector("[data-khatma-import]");
  const fileInput = document.querySelector("[data-khatma-file]");
  const resetBtn = document.querySelector("[data-khatma-reset]");
  const statusEl = document.querySelector("[data-khatma-status]");
  const progressCard = document.querySelector("[data-khatma-progress]");
  const progressBar = document.querySelector("[data-khatma-progress-bar]");
  const progressPct = document.querySelector("[data-khatma-progress-pct] bdi");
  const progressHeadline = document.querySelector("[data-khatma-progress-headline]");
  const progressMeta = document.querySelector("[data-khatma-progress-meta]");
  const paceButtons = document.querySelectorAll("[data-khatma-pace]");
  const resumeBtn = document.querySelector("[data-khatma-resume]");
  if (!section || !listEl) return;

  section.hidden = false;
  if (progressCard) progressCard.hidden = false;
  let sortMode = "revelation";
  let editingId = null;
  let statusTimer;

  function setStatus(message) {
    if (!statusEl) return;
    window.clearTimeout(statusTimer);
    statusEl.textContent = message;
    if (message) {
      statusTimer = window.setTimeout(() => {
        statusEl.textContent = "";
      }, 4500);
    }
  }

  const renderProgress = createProgressRenderer({
    mode,
    getOrder,
    progressCard,
    progressBar,
    progressPct,
    progressHeadline,
    progressMeta,
    paceButtons,
    resumeBtn,
  });

  function render() {
    renderProgress();
    const ui = currentUiLang();
    const activeOrder = getOrder();
    const khatma = loadKhatma();
    const items = sortedKhatmaItems(khatma.items, sortMode);
    const hasItems = items.length > 0;
    const prog = loadKhatmaProgress(activeOrder);
    const hasProgress = prog.currentPage > 0 || prog.visited.size > 0;
    if (countEl) countEl.textContent = String(items.length);
    if (emptyEl) emptyEl.hidden = hasItems;
    if (summaryEl) summaryEl.hidden = !hasItems;
    if (sortGroup) sortGroup.hidden = items.length < 2;
    if (copyBtn) copyBtn.hidden = !hasItems;
    if (printBtn) printBtn.hidden = !hasItems;
    if (exportBtn) exportBtn.hidden = !hasItems;
    if (resetBtn) {
      resetBtn.hidden = !(hasItems || hasProgress);
      if (!backupActions?.isResetPending()) resetBtn.textContent = trStr("بدء ختمة جديدة", "Nouvelle Khatma", "New Khatma");
    }

    for (const btn of sortButtons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.khatmaSort === sortMode));
    }

    if (hasItems && statsEl && themesEl) {
      const suraCount = new Set(items.map(it => it.sura)).size;
      const makki = items.filter(it => it.year > 0 && it.year <= MAKKI_END_YEAR).length;
      const madani = items.filter(it => it.year > MAKKI_END_YEAR).length;
      const statDefs = ui === "fr"
        ? [
            [String(items.length), items.length > 1 ? "versets retenus" : "verset retenu"],
            [String(suraCount), suraCount > 1 ? "sourates" : "sourate"],
          ]
        : ui === "en"
          ? [
              [String(items.length), items.length > 1 ? "saved verses" : "saved verse"],
              [String(suraCount), suraCount > 1 ? "surahs" : "surah"],
            ]
          : [
              [String(items.length), "آية مختارة"],
              [String(suraCount), "سورة"],
            ];
      if (makki) statDefs.push([String(makki), trStr("مكية", "mecquois", "Meccan"), "makki"]);
      if (madani) statDefs.push([String(madani), trStr("مدنية", "médinois", "Medinan"), "madani"]);
      if (khatma.startedAt) statDefs.push([khatma.startedAt, trStr("بدء الختمة", "début", "started")]);

      const statsFrag = document.createDocumentFragment();
      for (const [val, label, period] of statDefs) {
        const pill = document.createElement("span");
        pill.className = "khatma-stat";
        if (period) pill.dataset.period = period;
        const bdi = document.createElement("bdi");
        bdi.textContent = val;
        pill.append(bdi, " ", label);
        statsFrag.append(pill);
      }
      statsEl.replaceChildren(statsFrag);

      const themeCounts = new Map();
      for (const it of items) {
        if (it.theme && THEME_LABELS[it.theme]) {
          themeCounts.set(it.theme, (themeCounts.get(it.theme) || 0) + 1);
        }
      }
      const themeFrag = document.createDocumentFragment();
      const sortedThemes = Array.from(themeCounts.entries()).sort((a, b) => b[1] - a[1]);
      for (const [key, cnt] of sortedThemes) {
        const li = document.createElement("li");
        li.className = `khatma-theme-chip thematic-${key}`;
        const sw = document.createElement("span");
        sw.className = "thematic-swatch";
        sw.setAttribute("aria-hidden", "true");
        const bdi = document.createElement("bdi");
        bdi.textContent = `(${cnt})`;
        li.append(sw, themeLabel(key), " ", bdi);
        themeFrag.append(li);
      }
      themesEl.replaceChildren(themeFrag);
      themesEl.hidden = sortedThemes.length === 0;
    }

    const fragment = document.createDocumentFragment();
    for (const item of items) {
      const li = document.createElement("li");
      li.className = "khatma-card";

      const head = document.createElement("div");
      head.className = "khatma-card-head";

      const link = document.createElement("a");
      link.className = "khatma-card-link";
      const savedLink = readerLink("", mode, item.page, item.id, activeOrder);
      link.href = item.riwaya === "warsh" ? warshLink(savedLink) : savedLink;
      const refText = document.createElement("span");
      refText.textContent = ui === "fr"
        ? `${trData.formatSuraUi(item.sura)} · Verset ${item.ayah}`
        : ui === "en"
          ? `${trData.formatSuraUi(item.sura)} · Verse ${item.ayah}`
          : `سورة ${item.sura} · الآية ${item.ayah}`;
      if (item.riwaya === "warsh") refText.textContent += trStr(" · ورش", " · Warsh", " · Warsh");
      const meta = document.createElement("span");
      meta.className = "khatma-card-meta";
      if (item.order >= 1 && item.order <= 114) {
        const rankSpan = document.createElement("span");
        rankSpan.className = "sura-rev-rank";
        rankSpan.textContent = trStr(
          `النزول ${item.order} / 114`,
          `Révélation n°${item.order} / 114`,
          `Revelation #${item.order} / 114`
        );
        meta.append(rankSpan);
      }
      if (item.year > 0) {
        const isMadani = item.year > MAKKI_END_YEAR;
        const periodKey = isMadani ? "madani" : "makki";
        const periodBadge = document.createElement("span");
        periodBadge.className = `period-badge period-badge-${periodKey}`;
        periodBadge.dataset.period = periodKey;
        periodBadge.textContent = isMadani
          ? trStr(`مدنية (${item.year - MAKKI_END_YEAR} هـ)`, `Médinoise (${item.year - MAKKI_END_YEAR} H)`, `Medinan (${item.year - MAKKI_END_YEAR} AH)`)
          : trStr(`مكية · السنة ~${item.year}`, `Mecquoise · ~An ${item.year}`, `Meccan · ~Year ${item.year}`);
        meta.append(periodBadge);
      }
      const pageSpan = document.createElement("span");
      pageSpan.textContent = trStr(`صفحة ${item.page}`, `Page ${item.page}`, `Page ${item.page}`);
      meta.append(pageSpan);
      link.append(refText, meta);
      head.append(link);

      if (item.theme && THEME_LABELS[item.theme]) {
        const badge = document.createElement("span");
        badge.className = `khatma-theme-chip thematic-${item.theme}`;
        const sw = document.createElement("span");
        sw.className = "thematic-swatch";
        sw.setAttribute("aria-hidden", "true");
        badge.append(sw, isLtrUi() ? (trData.getTopicTitle(item.topic, ui) || themeLabel(item.theme)) : (item.topic || THEME_LABELS[item.theme]));
        head.append(badge);
      }
      li.append(head);

      if (isLtrUi() && item.trText) {
        const trP = document.createElement("p");
        trP.className = "khatma-verse-tr";
        trP.dir = "ltr";
        trP.lang = item.trLang || ui;
        trP.textContent = item.trText;
        li.append(trP);
        if (item.text) {
          const verseP = document.createElement("p");
          verseP.className = "khatma-verse-text";
          verseP.dataset.riwaya = item.riwaya;
          verseP.dir = "rtl";
          verseP.lang = "ar";
          verseP.textContent = item.text;
          li.append(verseP);
        }
      } else {
        if (item.text) {
          const verseP = document.createElement("p");
          verseP.className = "khatma-verse-text";
          verseP.dataset.riwaya = item.riwaya;
          verseP.dir = "rtl";
          verseP.lang = "ar";
          verseP.textContent = item.text;
          li.append(verseP);
        }
        if (item.trText) {
          const trP = document.createElement("p");
          trP.className = "khatma-verse-tr";
          trP.dir = "ltr";
          trP.lang = item.trLang || "fr";
          trP.textContent = item.trText;
          li.append(trP);
        }
      }

      if (editingId === item.id) {
        const form = document.createElement("form");
        form.className = "khatma-inline-form";
        const input = document.createElement("input");
        input.type = "text";
        input.maxLength = KHATMA_NOTE_MAX;
        input.value = item.note || "";
        input.placeholder = trStr(
          "اكتب خاطرة قصيرة (حتى 180 حرفًا)…",
          "Courte réflexion (180 car. max)…",
          "Short note (180 chars max)…"
        );
        const counter = document.createElement("span");
        counter.className = "verse-note-counter";
        counter.textContent = `${input.value.length} / ${KHATMA_NOTE_MAX}`;
        input.addEventListener("input", () => {
          counter.textContent = `${input.value.length} / ${KHATMA_NOTE_MAX}`;
        });
        const saveBtn = document.createElement("button");
        saveBtn.type = "submit";
        saveBtn.textContent = trStr("حفظ", "Enregistrer", "Save");
        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.textContent = trStr("إلغاء", "Annuler", "Cancel");
        cancelBtn.addEventListener("click", () => {
          editingId = null;
          render();
        });
        form.addEventListener("submit", event => {
          event.preventDefault();
          const current = loadKhatma();
          const target = current.items.find(entry => entry.id === item.id);
          if (target) {
            target.note = input.value.replace(/\s+/g, " ").trim().slice(0, KHATMA_NOTE_MAX);
            saveKhatma(current);
          }
          editingId = null;
          render();
          setStatus(trStr("تم تحديث الخاطرة.", "Réflexion mise à jour.", "Note updated."));
        });
        form.append(input, counter, saveBtn, cancelBtn);
        li.append(form);
      } else if (item.note) {
        const noteP = document.createElement("p");
        noteP.className = "khatma-note";
        noteP.textContent = item.note;
        li.append(noteP);
      }

      const actions = document.createElement("div");
      actions.className = "khatma-card-actions";
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.textContent = item.note
        ? trStr("تعديل الخاطرة", "Modifier la réflexion", "Edit note")
        : trStr("إضافة خاطرة", "Ajouter une réflexion", "Add note");
      editBtn.addEventListener("click", () => {
        editingId = editingId === item.id ? null : item.id;
        render();
        listEl.querySelector(".khatma-inline-form input")?.focus();
      });

      const del = document.createElement("button");
      del.type = "button";
      del.className = "bookmark-delete";
      del.textContent = trStr("حذف", "Retirer", "Remove");
      del.setAttribute(
        "aria-label",
        trStr(
          `حذف آية سورة ${item.sura} الآية ${item.ayah} من حصيلة الختمة`,
          `Retirer ${trData.formatSuraUi(item.sura)} verset ${item.ayah} du Bilan`,
          `Remove ${trData.formatSuraUi(item.sura)} verse ${item.ayah} from Khatma Log`
        )
      );
      del.addEventListener("click", () => {
        const current = loadKhatma();
        current.items = current.items.filter(entry => entry.id !== item.id);
        saveKhatma(current);
        if (editingId === item.id) editingId = null;
        render();
        setStatus(trStr("تمت إزالة الآية من حصيلة الختمة.", "Verset retiré du Bilan.", "Verse removed from Khatma Log."));
      });

      actions.append(editBtn, del);
      li.append(actions);
      fragment.append(li);
    }
    listEl.replaceChildren(fragment);
  }

  for (const button of sortButtons) {
    button.addEventListener("click", () => {
      sortMode = button.dataset.khatmaSort === "recent" ? "recent" : "revelation";
      render();
    });
  }

  copyBtn?.addEventListener("click", async () => {
    const khatma = loadKhatma();
    if (!khatma.items.length) return;
    const ok = await copyText(buildPlainTextBilan(khatma, sortMode));
    setStatus(
      ok
        ? trStr("تم نسخ حصيلة الختمة كنص منسّق.", "Bilan de la Khatma copié en texte.", "Khatma summary copied as text.")
        : trStr("تعذّر النسخ.", "Copie impossible.", "Unable to copy.")
    );
  });

  printBtn?.addEventListener("click", () => {
    const khatma = loadKhatma();
    if (!khatma.items.length) return;
    section.open = true;
    document.body.classList.add("printing-khatma");
    window.print();
  });
  window.addEventListener("afterprint", () => {
    document.body.classList.remove("printing-khatma");
  });

  const backupActions = wireKhatmaBackupActions({
    exportBtn,
    importBtn,
    fileInput,
    resetBtn,
    paceButtons,
    getOrder,
    getSortMode: () => sortMode,
    clearEditing: () => { editingId = null; },
    render,
    renderProgress,
    setStatus,
  });

  if (window.location.hash === "#khatma-bilan") {
    section.open = true;
  }

  render();
  langChangeListeners.add(render);
  trData.onManifestReady(render);
  window.addEventListener("pageshow", render);
  return { render };
}


export { initKhatmaPanel };
