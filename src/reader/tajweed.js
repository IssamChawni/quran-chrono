function lastVerseMarker(aya) {
  const marker = aya.nextElementSibling;
  const extra = marker.nextElementSibling;
  return extra?.hasAttribute("data-warsh-extra") ? extra.nextElementSibling : marker;
}

function sliceCompactTajweed(compact, start, end) {
  if (!compact) return "";
  const out = [];
  for (const interval of compact.split(",")) {
    const parts = interval.split(".");
    if (parts.length !== 3) continue;
    const a = Number(parts[0]);
    const b = Number(parts[1]);
    if (b <= start || a >= end) continue;
    const sa = Math.max(a, start) - start;
    const sb = Math.min(b, end) - start;
    if (sa < sb) out.push(`${sa}.${sb}.${parts[2]}`);
  }
  return out.join(",");
}


const highlightEntries = new Set();
const entriesByElement = new WeakMap();
let cleanupScheduled = false;

function removeHighlightEntry(entry) {
  for (const [highlight, range] of entry.ranges) highlight.delete(range);
  highlightEntries.delete(entry);
  entriesByElement.delete(entry.element);
}

function scheduleHighlightCleanup() {
  if (cleanupScheduled) return;
  cleanupScheduled = true;
  requestAnimationFrame(() => {
    cleanupScheduled = false;
    for (const entry of highlightEntries) {
      if (!entry.element.isConnected || entry.element.firstChild !== entry.textNode ||
          entry.element.dataset.tajweed !== entry.annotations) removeHighlightEntry(entry);
    }
  });
}

function populateTajweed(container) {
  // Painting ranges leaves Arabic text in one node so the browser can shape it as a whole.
  // Without the Highlight API, keep the text intact and omit the colors.
  if (!globalThis.CSS?.highlights || typeof Highlight === "undefined") return;
  for (const marked of container.querySelectorAll("[data-tajweed]")) {
    const previous = entriesByElement.get(marked);
    if (previous?.textNode === marked.firstChild && previous.annotations === marked.dataset.tajweed) continue;
    if (previous) removeHighlightEntry(previous);
    if (marked.childNodes.length !== 1 || marked.firstChild.nodeType !== Node.TEXT_NODE) continue;
    const textNode = marked.firstChild;
    const entry = { element: marked, textNode, annotations: marked.dataset.tajweed, ranges: [] };
    for (const interval of entry.annotations.split(",")) {
      const [first, last, group] = interval.split(".");
      const start = Number(first), end = Number(last);
      if (!/^[a-z]$/.test(group) || !Number.isInteger(start) || !Number.isInteger(end) ||
          start < 0 || start >= end || end > textNode.length) continue;
      const name = `tajweed-${group}`;
      let highlight = CSS.highlights.get(name);
      if (!highlight) {
        highlight = new Highlight();
        CSS.highlights.set(name, highlight);
      }
      const range = document.createRange();
      range.setStart(textNode, start);
      range.setEnd(textNode, end);
      highlight.add(range);
      entry.ranges.push([highlight, range]);
    }
    entriesByElement.set(marked, entry);
    highlightEntries.add(entry);
  }
  scheduleHighlightCleanup();
}


export { lastVerseMarker, sliceCompactTajweed, populateTajweed };
