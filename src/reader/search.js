import { dom, normalizeArabic, normalizeSearchInput, readerLink } from "./dom.js";
import { currentUiLang, isLtrUi, langChangeListeners, trStr } from "./i18n.js";
import { isWarsh } from "./riwaya.js";
import { trData } from "./translations.js";

function initVerseSearch(mode, getOrder = () => "revelation") {
  const section = document.querySelector("[data-verse-search-section]");
  const input = document.querySelector("[data-verse-search-input]");
  const status = document.querySelector("[data-verse-search-status]");
  const resultsEl = document.querySelector("[data-verse-search-results]");
  if (!section || !input || !resultsEl) return;

  section.hidden = false;
  const indexes = new Map();
  let timer;
  let revision = 0;

  // Match the Warsh font's alef and yeh variants, with or without superscript alef.
  // Never apply this normalization to the displayed text.
  function warshKey(text, expand = true) {
    const folded = text.replace(/[\u0870-\u0879\u0887]/g, "ا")
      .replace(/[ۑے]/g, "ي")
      .replace(/[ـ\u0888\u08c9\u08cc\u08f0-\u08f2\u200f]/g, "");
    const key = normalizeArabic(folded);
    return expand && folded.includes("ٰ") ? key + " " + normalizeArabic(folded.replace(/ٰ/g, "ا")) : key;
  }

  function ensureCorpus(warsh) {
    const src = warsh ? input.dataset.warshSearch : input.dataset.searchSrc;
    if (!indexes.has(src)) {
      if (status) status.textContent = trStr("جارٍ تحميل فهرس الآيات…", "Chargement de l’index des versets…", "Loading verse index…");
      indexes.set(src, fetch(src)
        .then(res => {
          if (!res.ok) throw new Error(`Search HTTP ${res.status}`);
          return res.json();
        })
        .then(data => {
          if (warsh) {
            for (const [, , , verses] of data) {
              for (const row of verses) row.push(warshKey(row[2]));
            }
          }
          return data;
        })
        .catch(error => {
          indexes.delete(src);
          throw error;
        }));
    }
    return indexes.get(src);
  }

  function highlightWarsh(text, terms) {
    const frag = document.createDocumentFragment();
    for (const word of text.split(/(\s+)/)) {
      const key = warshKey(word);
      frag.append(terms.some(term => key.includes(term)) ? dom("mark", { text: word }) : word);
    }
    return frag;
  }

  function highlightMatches(text, terms) {
    const frag = document.createDocumentFragment();
    const ranges = [];
    for (const term of terms) {
      let from = 0;
      while (from < text.length) {
        const idx = text.indexOf(term, from);
        if (idx === -1) break;
        ranges.push([idx, idx + term.length]);
        from = idx + term.length;
      }
    }
    if (!ranges.length) {
      frag.append(text);
      return frag;
    }
    ranges.sort((a, b) => a[0] - b[0]);
    const merged = [ranges[0]];
    for (let i = 1; i < ranges.length; i++) {
      const prev = merged[merged.length - 1];
      if (ranges[i][0] <= prev[1]) prev[1] = Math.max(prev[1], ranges[i][1]);
      else merged.push(ranges[i]);
    }
    let pos = 0;
    for (const [start, end] of merged) {
      if (start > pos) frag.append(text.slice(pos, start));
      const mark = document.createElement("mark");
      mark.textContent = text.slice(start, end);
      frag.append(mark);
      pos = end;
    }
    if (pos < text.length) frag.append(text.slice(pos));
    return frag;
  }

  async function runSearch() {
    const request = ++revision;
    const warsh = document.documentElement.dataset.riwaya === "warsh";
    const query = warsh ? warshKey(input.value, false) : normalizeArabic(input.value);
    if (query.length < 2) {
      resultsEl.replaceChildren();
      if (status) {
        status.textContent = query
          ? trStr("أدخل حرفين على الأقل للبحث.", "Saisissez au moins 2 caractères.", "Enter at least 2 characters.")
          : "";
      }
      return;
    }
    try {
      const data = await ensureCorpus(warsh);
      if (request !== revision) return;
      const terms = query.split(" ").filter(Boolean);
      const matches = [];
      let totalMatches = 0;
      for (const [suraName, suraOrder, canonical, verses] of data) {
        for (const [ayah, page, text, anchor, mushafPage, normText = text] of verses) {
          if (terms.every(term => normText.includes(term))) {
            totalMatches += 1;
            if (matches.length < 50) {
              matches.push({ suraName, suraOrder, canonical, ayah, page, text, anchor, mushafPage });
            }
          }
        }
      }
      if (status) {
        status.textContent = totalMatches === 0
          ? trStr("لا توجد آيات مطابقة.", "Aucun verset correspondant.", "No matching verses found.")
          : totalMatches > 50
            ? trStr(
              `عرض أول 50 نتيجة من أصل ${totalMatches} آية مطابقة.`,
              `50 premiers résultats sur ${totalMatches} versets.`,
              `Showing first 50 of ${totalMatches} matching verses.`
            )
            : trStr(`${totalMatches} آية مطابقة.`, `${totalMatches} verset(s) trouvé(s).`, `${totalMatches} matching verse(s).`);
      }
      const frag = document.createDocumentFragment();
      for (const hit of matches) {
        const activeOrder = getOrder();
        frag.append(dom("li", null,
          dom("a", { href: readerLink("", mode, hit.page, hit.anchor || `s${hit.suraOrder}-v${hit.ayah}`, activeOrder) },
            dom("span", { cls: "sura-item-text" },
              dom("span", {
                cls: "sura-item-meta",
                text: trStr(
                  `سورة ${hit.suraName} (المصحف ${hit.canonical}) · الآية ${hit.ayah}`,
                  `${trData.formatSuraUi(hit.suraName)} (Mushaf ${hit.canonical}) · Verset ${hit.ayah}`,
                  `${trData.formatSuraUi(hit.suraName)} (Mushaf ${hit.canonical}) · Verse ${hit.ayah}`
                ),
              }),
              dom("span", { cls: "verse-search-text", dir: "rtl", lang: "ar" }, warsh ? highlightWarsh(hit.text, terms) : highlightMatches(hit.text, terms))
            ),
            dom("bdi", { cls: "sura-item-page", text: String(activeOrder === "mushaf" && hit.mushafPage ? hit.mushafPage : hit.page) })
          )
        ));
      }
      resultsEl.replaceChildren(frag);
    } catch {
      if (request !== revision) return;
      if (status) {
        status.textContent = trStr("تعذّر تحميل فهرس البحث.", "Impossible de charger l’index de recherche.", "Unable to load search index.");
      }
    }
  }

  document.addEventListener("riwaya-change", () => {
    window.clearTimeout(timer);
    resultsEl.replaceChildren();
    runSearch();
  });
  input.addEventListener("input", () => {
    ++revision;
    window.clearTimeout(timer);
    timer = window.setTimeout(runSearch, 180);
  });
  return { refresh: () => { if (input.value.trim()) runSearch(); } };
}



export { initVerseSearch };
