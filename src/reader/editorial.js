import { MAKKI_END_YEAR } from "./config.js";
import { dom } from "./dom.js";
import { createOutlineIcon } from "./icons.js";
import { currentUiLang, formatDivisionUi, formatRevelationPeriod } from "./i18n.js";
import { sliceCompactTajweed } from "./tajweed.js";

function appendEditorialFragment(container, text, insertions, compactTajweed) {
  if (!insertions || !insertions.length) {
    container.textContent = text;
    if (compactTajweed) container.dataset.tajweed = compactTajweed;
    return;
  }
  let start = 0;
  for (const [offset, mark, line] of insertions) {
    if (offset > start) {
      const vf = document.createElement("span");
      vf.className = "verse-fragment";
      const subTj = sliceCompactTajweed(compactTajweed, start, offset);
      if (subTj) vf.dataset.tajweed = subTj;
      vf.textContent = text.slice(start, offset);
      container.append(vf);
    }
    if (mark) {
      const em = document.createElement("span");
      em.className = editorialMarkClass(mark);
      em.textContent = mark;
      container.append(em);
    }
    if (line) container.append(document.createElement("br"));
    start = offset;
  }
  if (start < text.length) {
    const vf = document.createElement("span");
    vf.className = "verse-fragment";
    const subTj = sliceCompactTajweed(compactTajweed, start, text.length);
    if (subTj) vf.dataset.tajweed = subTj;
    vf.textContent = text.slice(start);
    container.append(vf);
  }
}


function buildDivisionNode(tagName, kind, label) {
  const el = document.createElement(tagName);
  if (kind === "sajda") {
    el.className = "division division-sajda";
    el.setAttribute("data-sajda-marker", "");
    el.title = "سجدة تلاوة";
    const svg = createOutlineIcon("sajda", "sajda-icon icon-svg");
    if (svg) {
      svg.setAttribute("width", "16");
      svg.setAttribute("height", "16");
    }
    const lbl = document.createElement("span");
    lbl.className = "sajda-label";
    lbl.textContent = "سجدة";
    if (svg) el.append(svg, lbl);
    else el.append(lbl);
    return el;
  }
  el.className = "division";
  if (kind === "nisf" || kind === "rubu") {
    const idx = label.indexOf(" الحزب ");
    if (idx > 0) {
      const s1 = document.createElement("span");
      s1.textContent = label.slice(0, idx);
      const s2 = document.createElement("span");
      s2.textContent = label.slice(idx + 1);
      el.append(s1, " ", s2);
      return el;
    }
  }
  el.textContent = label;
  return el;
}


function buildRevelationLabelNode(year) {
  const p = document.createElement("p");
  p.className = "revelation-year";
  const bdi = document.createElement("bdi");
  bdi.dir = "ltr";
  bdi.textContent = String(year);
  if (year > MAKKI_END_YEAR) {
    const hijri = document.createElement("bdi");
    hijri.textContent = String(year - MAKKI_END_YEAR);
    p.append("مدنية · نحو السنة ", bdi, " للبعثة (", hijri, " هـ)");
  } else {
    p.append("مكية · نحو السنة ", bdi, " للبعثة");
  }
  return p;
}

function editorialMarkClass(mark) {
  if (mark.includes("!") || mark.includes("؟")) return "editorial-mark editorial-tone";
  if (mark.includes('"') || mark.includes("«") || mark.includes("»")) return "editorial-mark editorial-quote";
  if (mark.includes("—")) return "editorial-mark editorial-dash";
  return "editorial-mark";
}


export {
  appendEditorialFragment,
  buildDivisionNode,
  buildRevelationLabelNode,
  editorialMarkClass,
};
