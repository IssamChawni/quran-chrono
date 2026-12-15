import { formatDivision } from "./i18n.js";
import { buildLeafElement } from "./leaf-builder.js";
import { isWarsh } from "./riwaya.js";
import { hafsAnchor } from "./state.js";

function initVirtualizedScroll(main, slots, { getEasyMode, getBookmarkedIds, onLeafHydrated, onManifestLoaded }) {
  const manifestUrl = main.dataset.scrollManifest;
  const chunkCache = new Map();
  const chunkPromises = new Map();
  const hydratedSlots = new Set();
  const leafDataByPage = new Map();
  let manifest = null;
  let manifestPromise = null;

  function loadManifest() {
    if (manifest) return Promise.resolve(manifest);
    if (!manifestPromise) {
      manifestPromise = fetch(manifestUrl)
        .then(res => {
          if (!res.ok) throw new Error(`Manifest HTTP ${res.status}`);
          return res.json();
        })
        .then(data => {
          manifest = data;
          onManifestLoaded?.();
          return data;
        })
        .catch(err => {
          manifestPromise = null;
          throw err;
        });
    }
    return manifestPromise;
  }

  function getPageMeta(pageNum) {
    const cached = leafDataByPage.get(pageNum);
    if (cached) {
      return {
        sura: cached.s || "",
        suraOrder: Number(cached.sec?.[0]?.i || 0),
        division: cached.dv || cached.h || "",
        year: Number(cached.y || 0),
      };
    }
    if (!manifest || pageNum < 1 || pageNum > manifest.total) return null;
    const first = manifest.firsts?.[pageNum - 1];
    const suraOrder = first ? Number(first[0] || 0) : 0;
    const sura = suraOrder && manifest.suraNames ? (manifest.suraNames[suraOrder - 1] || "") : "";
    const year = suraOrder && manifest.suraYears ? Number(manifest.suraYears[suraOrder - 1] || 0) : 0;
    const divEntry = manifest.divisions?.[pageNum - 1];
    const division = divEntry ? formatDivision(divEntry[0], divEntry[1]) : "";
    return { sura, suraOrder, division, year };
  }

  async function loadChunkForPage(pageNum) {
    const mf = await loadManifest();
    const chunkIndex = Math.floor((pageNum - 1) / mf.chunkSize);
    if (chunkCache.has(chunkIndex)) return chunkCache.get(chunkIndex);
    if (!chunkPromises.has(chunkIndex)) {
      chunkPromises.set(
        chunkIndex,
        fetch(mf.chunks[chunkIndex])
          .then(res => {
            if (!res.ok) throw new Error(`Chunk HTTP ${res.status}`);
            return res.json();
          })
          .then(data => {
            for (const leaf of data.leaves) leafDataByPage.set(leaf.n, leaf);
            chunkCache.set(chunkIndex, data);
            return data;
          })
      );
    }
    return chunkPromises.get(chunkIndex);
  }

  function renderSlot(slot, leafData) {
    const article = buildLeafElement(leafData, getEasyMode(), getBookmarkedIds());
    slot.replaceChildren(article);
    slot.dataset.hydrated = "1";
    slot.style.minBlockSize = "";
    hydratedSlots.add(slot);
    onLeafHydrated(article);
    return article;
  }

  async function hydratePage(pageNum) {
    const slot = slots[pageNum - 1];
    if (!slot) return null;
    if (slot.dataset.hydrated === "1") return slot.firstElementChild;
    await loadChunkForPage(pageNum);
    const leafData = leafDataByPage.get(pageNum);
    if (!leafData) return null;
    return renderSlot(slot, leafData);
  }

  function dehydrateDistant(centerPage) {
    const selection = window.getSelection();
    for (const slot of Array.from(hydratedSlots)) {
      const pageNum = Number(slot.dataset.thomon);
      if (Math.abs(pageNum - centerPage) <= 12) continue;
      if (selection && !selection.isCollapsed && selection.containsNode(slot, true)) continue;
      const height = slot.getBoundingClientRect().height;
      if (height > 0) slot.style.minBlockSize = `${Math.round(height)}px`;
      slot.replaceChildren();
      delete slot.dataset.hydrated;
      hydratedSlots.delete(slot);
    }
  }

  function rerenderHydrated() {
    for (const slot of hydratedSlots) {
      const leafData = leafDataByPage.get(Number(slot.dataset.thomon));
      if (leafData) renderSlot(slot, leafData);
    }
  }

  async function resolvePageForHash(hash) {
    const raw = hash.replace(/^#/, "");
    const pageMatch = /^(?:thomon|page|p)-(\d+)$/.exec(raw);
    if (pageMatch) {
      const page = Number(pageMatch[1]);
      if (page >= 1 && page <= slots.length) return { page, anchor: "" };
    }
    const verseMatch = /^s(\d+)-v(\d+)(?:-w\d+)?$/.exec(raw);
    if (verseMatch) {
      const targetSura = Number(verseMatch[1]);
      const targetVerse = Number(verseMatch[2]);
      const mf = await loadManifest();
      const useCanon = Array.isArray(mf.canonByRev);
      const targetKey = useCanon ? (mf.canonByRev[targetSura - 1] || targetSura) : targetSura;
      let lo = 0;
      let hi = mf.firsts.length - 1;
      let found = 0;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        const entry = mf.firsts[mid];
        const s = useCanon ? entry[2] : entry[0];
        const v = entry[1];
        if (s < targetKey || (s === targetKey && v <= targetVerse)) {
          found = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      return { page: found + 1, anchor: isWarsh() ? raw : hafsAnchor(raw) };
    }
    return { page: 1, anchor: "" };
  }

  function getHizbBounds(pageNum) {
    const divs = manifest?.divisions;
    if (!divs || pageNum < 1 || pageNum > divs.length) {
      const hizb = Math.max(1, Math.min(60, Math.floor((pageNum - 1) / 8) + 1));
      return { hizb, startPage: (hizb - 1) * 8 + 1, endPage: Math.min(slots.length, hizb * 8) };
    }
    const hizb = divs[pageNum - 1][0];
    let startPage = pageNum;
    while (startPage > 1 && divs[startPage - 2][0] === hizb) startPage -= 1;
    let endPage = pageNum;
    while (endPage < divs.length && divs[endPage][0] === hizb) endPage += 1;
    return { hizb, startPage, endPage };
  }

  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting && target.dataset.hydrated !== "1") {
        hydratePage(Number(target.dataset.thomon)).catch(() => {});
      }
    }
  }, { rootMargin: "1200px 0px" });
  for (const slot of slots) observer.observe(slot);

  loadManifest().catch(() => {});
  return { hydratePage, dehydrateDistant, rerenderHydrated, resolvePageForHash, getPageMeta, getHizbBounds, hydratedSlots };
}

// The menu is used on every reader page. Keep icon paths in the cached script.

export { initVirtualizedScroll };
