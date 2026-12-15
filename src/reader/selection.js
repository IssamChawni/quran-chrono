import { THEME_LABELS, TOTAL_THOMONS } from "./config.js";
import { isLtrUi } from "./i18n.js";
import { hafsNodes } from "./riwaya.js";
import { sanitizeKhatmaItem, todayIsoDate } from "./state.js";
import { KHATMA_NOTE_MAX } from "./config.js";
import { copyText, dom, readerLink, warshLink } from "./dom.js";
import { currentUiLang, trStr } from "./i18n.js";
import { isWarsh } from "./riwaya.js";
import { hafsAnchor, loadKhatma, saveKhatma } from "./state.js";
import { trData } from "./translations.js";

function initVerseSelection(main, showToast, onNeutralTap) {
  const actionBar = main.querySelector("[data-verse-actions]");
  const refLabel = actionBar?.querySelector("[data-verse-ref]");
  const bookmarkBtn = actionBar?.querySelector("[data-bookmark-verse]");
  const noteToggleBtn = actionBar?.querySelector("[data-note-toggle]");
  const khatmaLink = actionBar?.querySelector("[data-khatma-link]");
  const noteForm = actionBar?.querySelector("[data-note-form]");
  const noteInput = actionBar?.querySelector("[data-note-input]");
  const noteCounter = actionBar?.querySelector("[data-note-counter] bdi");
  const copyVerseBtn = actionBar?.querySelector("[data-copy-verse]");
  const copyLinkBtn = actionBar?.querySelector("[data-copy-link]");
  const clearBtn = actionBar?.querySelector("[data-clear-verse]");
  let selectedVerse = null;
  let noteOpen = false;
  let khatma = loadKhatma();
  let savedById = new Map(khatma.items.map(item => [item.id, item]));
  let bookmarkedIds = new Set(savedById.keys());

  function rebuildIndex() {
    savedById = new Map(khatma.items.map(item => [item.id, item]));
    bookmarkedIds = new Set(savedById.keys());
  }

  function syncBookmarkMarkers(scope = main) {
    for (const btn of scope.querySelectorAll("button.verse-number")) {
      const id = btn.getAttribute("aria-controls");
      btn.toggleAttribute("data-bookmarked", Boolean(id && bookmarkedIds.has(id)));
    }
  }

  function refreshBookmarksFromStorage() {
    khatma = loadKhatma();
    rebuildIndex();
    syncBookmarkMarkers();
    updateActionBar();
  }

  // Translation-only mode uses the native Hafs reference of each translation.
  const selectingWarsh = () => isWarsh() && document.documentElement.dataset.translation !== "only";
  const displayedNumber = verse => selectingWarsh() ? verse.dataset.ayah : hafsAnchor(verse.id).split("-v")[1];

  function markVerse(verse, selected) {
    verse.classList.toggle("is-selected", selected);
    verse.nextElementSibling?.setAttribute("aria-pressed", String(selected));
    if (verse.hasAttribute("aria-pressed")) {
      verse.setAttribute("aria-pressed", String(selected));
    }
  }

  function updateNoteCounter() {
    if (!noteCounter || !noteInput) return;
    noteCounter.textContent = `${noteInput.value.length} / ${KHATMA_NOTE_MAX}`;
  }

  function updateActionBar() {
    if (!actionBar) return;
    if (!selectedVerse) {
      actionBar.hidden = true;
      noteOpen = false;
      if (noteForm) noteForm.hidden = true;
      return;
    }
    const sura = selectedVerse.dataset.sura || "";
    const ayah = displayedNumber(selectedVerse);
    const saved = savedById.get(selectedVerse.id);
    const isSaved = Boolean(saved);
    if (refLabel) {
      refLabel.textContent = trStr(
        `سورة ${sura} · الآية ${ayah}`,
        `${trData.formatSuraUi(sura)} · Verset ${ayah}`,
        `${trData.formatSuraUi(sura)} · Verse ${ayah}`
      );
    }
    if (bookmarkBtn) {
      bookmarkBtn.setAttribute("aria-pressed", String(isSaved));
      bookmarkBtn.textContent = isSaved
        ? trStr("في حصيلة الختمة ✓", "Dans le Bilan ✓", "In Khatma Log ✓")
        : trStr("+ حصيلة الختمة", "+ Bilan de la Khatma", "+ Khatma Reflections");
    }
    if (noteToggleBtn) {
      noteToggleBtn.hidden = !isSaved;
      noteToggleBtn.textContent = saved?.note
        ? trStr("تعديل الخاطرة", "Modifier la réflexion", "Edit note")
        : trStr("إضافة خاطرة", "Ajouter une réflexion", "Add note");
    }
    if (khatmaLink) {
      khatmaLink.hidden = !isSaved;
    }
    if (noteForm && noteInput) {
      if (!isSaved) {
        noteOpen = false;
        noteForm.hidden = true;
      } else {
        noteForm.hidden = !noteOpen;
        if (noteOpen && document.activeElement !== noteInput) {
          noteInput.value = saved.note || "";
          updateNoteCounter();
        }
      }
    }
    actionBar.hidden = false;
  }

  function selectVerse(verse) {
    main.dataset.verseInteraction = "";
    if (selectedVerse) markVerse(selectedVerse, false);
    selectedVerse = verse;
    noteOpen = false;
    if (selectedVerse) markVerse(selectedVerse, true);
    updateActionBar();
  }

  function activeVerseText(verse) {
    if (selectingWarsh()) return verse.dataset.warshFull || verse.textContent;
    const easy = document.documentElement.hasAttribute("data-easy-reading");
    const selector = easy ? ".reading-edition" : ".reading-original";
    // Translation-only mode cites Hafs. Static pages keep both Hafs variants.
    const original = hafsNodes.get(verse)?.children;
    const variant = original?.find(node => node.matches?.(selector)) || verse.querySelector(selector);
    const text = variant ? variant.textContent : original
      ? original.map(node => node.textContent).join("") : verse.textContent;
    return text.replace(/\s+/g, " ").trim();
  }

  function activeTranslationInfo(verse) {
    // Translations are indexed to Hafs, never attach them to a Warsh citation.
    if (selectingWarsh() || !document.documentElement.hasAttribute("data-translation")) return null;
    const trNode = verse.closest(".leaf")?.querySelector(`[data-tr-for="${verse.id}"]`);
    if (trNode?.dataset?.trFor === verse.id && trNode.dataset.trText) {
      return { text: trNode.dataset.trText.trim(), lang: trNode.dataset.trLang || "fr" };
    }
    return null;
  }

  function extractVerseMeta(verse) {
    const id = verse.id;
    const match = /^s([0-9]+)-v([0-9]+)(?:-w([0-9]+))?$/.exec(id);
    const order = match ? Number(match[1]) : 1;
    const ayah = Number(displayedNumber(verse));
    const leaf = verse.closest("[data-thomon]");
    const revPage = Number(verse.dataset.revPage || 0);
    const page = revPage >= 1 && revPage <= TOTAL_THOMONS ? revPage : Number(leaf?.dataset.thomon || 1);
    const suraSection = verse.closest(".sura");
    const year = Number(suraSection?.dataset.revelationYear || 0);
    const passage = verse.closest(".thematic-passage");
    let theme = "";
    if (passage) {
      for (const cls of passage.classList) {
        if (cls.startsWith("thematic-") && cls !== "thematic-passage") {
          const key = cls.slice("thematic-".length);
          if (Object.prototype.hasOwnProperty.call(THEME_LABELS, key)) {
            theme = key;
            break;
          }
        }
      }
    }
    const topicEl = passage?.querySelector(".easy-topic-heading");
    const topic = topicEl?.dataset.arTopic || topicEl?.textContent?.trim() || "";
    const fullText = activeVerseText(verse);
    const text = fullText.length > 580 ? `${fullText.slice(0, 580)}…` : fullText;
    const trInfo = activeTranslationInfo(verse);
    const trLang = trInfo?.lang || "";
    const trText = trInfo?.text
      ? (trInfo.text.length > 780 ? `${trInfo.text.slice(0, 780)}…` : trInfo.text)
      : "";
    return sanitizeKhatmaItem({
      id,
      riwaya: selectingWarsh() ? "warsh" : "hafs",
      order,
      sura: verse.dataset.sura || "",
      ayah,
      page,
      year,
      theme,
      topic,
      text,
      trLang,
      trText,
      note: "",
      addedAt: Date.now(),
    });
  }

  bookmarkBtn?.addEventListener("click", () => {
    if (!selectedVerse) return;
    const id = selectedVerse.id;
    const leaf = selectedVerse.closest("[data-thomon]");
    if (savedById.has(id)) {
      khatma.items = khatma.items.filter(item => item.id !== id);
      noteOpen = false;
      showToast(trStr("تمت الإزالة من حصيلة الختمة", "Retiré du Bilan de la Khatma", "Removed from Khatma Reflections"));
    } else {
      const entry = extractVerseMeta(selectedVerse);
      if (!entry) return;
      if (!khatma.items.length) khatma.startedAt = todayIsoDate();
      khatma.items.unshift(entry);
      showToast(trStr("أُضيفت الآية إلى حصيلة الختمة", "Verset ajouté au Bilan de la Khatma", "Verse added to Khatma Reflections"));
    }
    rebuildIndex();
    saveKhatma(khatma);
    syncBookmarkMarkers(leaf || main);
    updateActionBar();
  });

  noteToggleBtn?.addEventListener("click", () => {
    if (!selectedVerse || !savedById.has(selectedVerse.id) || !noteInput) return;
    noteOpen = !noteOpen;
    if (noteOpen) {
      noteInput.value = savedById.get(selectedVerse.id).note || "";
      updateNoteCounter();
    }
    updateActionBar();
    if (noteOpen) noteInput.focus();
  });

  noteInput?.addEventListener("input", updateNoteCounter);

  noteForm?.addEventListener("submit", event => {
    event.preventDefault();
    if (!selectedVerse || !noteInput) return;
    const entry = savedById.get(selectedVerse.id);
    if (!entry) return;
    entry.note = noteInput.value.replace(/\s+/g, " ").trim().slice(0, KHATMA_NOTE_MAX);
    saveKhatma(khatma);
    noteOpen = false;
    updateActionBar();
    showToast(
      entry.note
        ? trStr("تم حفظ الخاطرة في حصيلة الختمة", "Réflexion enregistrée dans le Bilan", "Reflection saved to Khatma Log")
        : trStr("تم مسح الخاطرة", "Réflexion effacée", "Reflection cleared")
    );
  });

  copyVerseBtn?.addEventListener("click", async () => {
    if (!selectedVerse) return;
    const sura = selectedVerse.dataset.sura || "";
    const ayah = displayedNumber(selectedVerse);
    const arText = activeVerseText(selectedVerse);
    const trInfo = activeTranslationInfo(selectedVerse);
    const trMode = document.documentElement.getAttribute("data-translation");
    let citation;
    if (trInfo && trMode === "only") {
      const src = trData.getCitationSource(trInfo.lang);
      const suraLabel = trData.formatSuraUi(sura, trInfo.lang);
      citation = trInfo.lang === "en"
        ? `"${trInfo.text}" [${suraLabel}:${ayah} — ${src}]`
        : `« ${trInfo.text} » [${suraLabel} : ${ayah} — ${src}]`;
    } else if (trInfo) {
      const src = trData.getCitationSource(trInfo.lang);
      const suraLabel = trData.formatSuraUi(sura, trInfo.lang);
      citation = trInfo.lang === "en"
        ? `«${arText}»\n"${trInfo.text}"\n[${suraLabel}:${ayah} — ${src}]`
        : `«${arText}»\n« ${trInfo.text} »\n[${suraLabel} : ${ayah} — ${src}]`;
    } else if (isLtrUi()) {
      citation = `«${arText}» [${trData.formatSuraUi(sura)}:${ayah}]`;
    } else {
      citation = `«${arText}» [سورة ${sura}: ${ayah}]`;
    }
    if (selectingWarsh()) citation += trStr(" · ورش عن نافع", " · Warsh", " · Warsh");
    const ok = await copyText(citation);
    showToast(
      ok
        ? trStr("تم نسخ الآية", "Verset copié", "Verse copied")
        : trStr("تعذّر النسخ", "Copie impossible", "Unable to copy")
    );
  });

  copyLinkBtn?.addEventListener("click", async () => {
    if (!selectedVerse) return;
    const url = new URL(window.location.href);
    url.hash = selectedVerse.id;
    if (selectingWarsh()) url.searchParams.set("riwaya", "warsh");
    const ok = await copyText(url.toString());
    showToast(
      ok
        ? trStr("تم نسخ رابط الآية", "Lien du verset copié", "Verse link copied")
        : trStr("تعذّر النسخ", "Copie impossible", "Unable to copy")
    );
  });

  clearBtn?.addEventListener("click", () => selectVerse(null));

  main.addEventListener("click", event => {
    if (event.target.closest(".tr-footnote")) return;
    const text = event.target.closest(".aya");
    const trSpan = !text ? event.target.closest(".tr-translation") : null;
    if ((text || trSpan) && window.getSelection()?.isCollapsed === false) return;
    const verse = text
      || (trSpan?.dataset.trFor ? document.getElementById(trSpan.dataset.trFor) : null)
      || event.target.closest("button.verse-number")?.previousElementSibling;
    if (selectingWarsh() && verse?.hasAttribute("data-warsh-opening")) return;
    if (verse) {
      selectVerse(verse === selectedVerse ? null : verse);
      return;
    }
    if (window.getSelection()?.isCollapsed !== false &&
        !event.target.closest("a, button, summary, details, input, select, label, .reading-status-bar, .pagination, .verse-actions")) {
      onNeutralTap();
    }
  });

  main.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (!event.target.matches('.aya[role="button"]')) return;
    event.preventDefault();
    selectVerse(event.target === selectedVerse ? null : event.target);
  });

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (noteOpen) {
      noteOpen = false;
      updateActionBar();
      noteToggleBtn?.focus();
      return;
    }
    if (selectedVerse) selectVerse(null);
  });

  syncBookmarkMarkers();
  return {
    syncRiwaya() {
      if (selectedVerse) {
        const primary = document.getElementById(hafsAnchor(selectedVerse.id));
        const same = selectingWarsh() ? document.getElementById(selectedVerse.id) || primary : primary;
        if (selectingWarsh() && same?.hasAttribute("data-warsh-opening")) selectVerse(null);
        else if (same !== selectedVerse) selectVerse(same);
        else updateActionBar();
      }
      syncBookmarkMarkers();
    },
    getSelectedVerse: () => selectedVerse,
    getBookmarkedIds: () => bookmarkedIds,
    refreshBookmarksFromStorage,
    updateActionBar,
  };
}


export { initVerseSelection };
