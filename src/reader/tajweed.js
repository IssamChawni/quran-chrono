import { paintTajweedFallback } from "./tajweed-fallback.js";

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
  // Use inline runs on touch devices where highlight painting can be unavailable or invisible.
  const compactScreen = globalThis.matchMedia?.("(pointer: coarse), (max-width: 700px)").matches;
  const supportsHighlights = Boolean(!compactScreen && globalThis.CSS?.highlights && typeof Highlight !== "undefined" &&
    CSS.supports?.("selector(::highlight(tajweed-m))"));
  for (const marked of container.querySelectorAll("[data-tajweed]")) {
    const intervals = marked.dataset.tajweed.split(",").map(interval => {
      const [first, last, group] = interval.split(".");
      return [Number(first), Number(last), group];
    }).filter(([first, last, group]) => Number.isInteger(first) && Number.isInteger(last) &&
      first >= 0 && first < last && last <= marked.textContent.length && /^[a-z]$/.test(group));
    if (!supportsHighlights) {
      paintTajweedFallback(marked, intervals);
      continue;
    }
    const previous = entriesByElement.get(marked);
    if (previous?.textNode === marked.firstChild && previous.annotations === marked.dataset.tajweed) continue;
    if (previous) removeHighlightEntry(previous);
    if (marked.childNodes.length !== 1 || marked.firstChild.nodeType !== Node.TEXT_NODE) continue;
    const textNode = marked.firstChild;
    const entry = { element: marked, textNode, annotations: marked.dataset.tajweed, ranges: [] };
    for (const [start, end, group] of intervals) {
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
