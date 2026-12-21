import { MAKKI_END_YEAR } from "./config.js";
import { trStr } from "./i18n.js";
import { dom } from "./dom.js";
import { appendEditorialFragment } from "./editorial.js";
import { syncVerseButtonLabels } from "./i18n.js";
import { hafsAnchor } from "./state.js";
import { lastVerseMarker, populateTajweed } from "./tajweed.js";

const warshCounts = (typeof document !== "undefined" ? (document.documentElement.dataset.warshCounts || "") : "").split(",").map(Number);
const hafsNodes = new WeakMap();
const isWarsh = () => typeof document !== "undefined" && document.documentElement.dataset.riwaya === "warsh";

function applyRiwaya(leaf, warsh, savedIds, easy = document.documentElement.hasAttribute("data-easy-reading")) {
  const edition = warsh ? (easy ? "warsh-easy" : "warsh") : "hafs";
  if (leaf.dataset.edition === edition) return;
  leaf.dataset.edition = edition;
  for (const extra of leaf.querySelectorAll("[data-warsh-extra]")) extra.remove();
  for (const node of leaf.querySelectorAll(".aya[data-warsh], p.basmala")) {
    if (!warsh) {
      const original = hafsNodes.get(node);
      if (!original) continue;
      node.replaceChildren(...original.children);
      if (original.tajweed) node.dataset.tajweed = original.tajweed;
      else delete node.dataset.tajweed;
      hafsNodes.delete(node);
      delete node.dataset.warshFull;
      delete node.dataset.warshOpening;
      if (node.hasAttribute("data-warsh-fragment")) {
        for (const attr of ["role", "tabindex", "aria-pressed", "data-warsh-fragment"]) node.removeAttribute(attr);
      }
      if (node.classList.contains("aya")) {
        const btn = node.nextElementSibling;
        node.dataset.ayah = node.id.split("-v")[1];
        btn.hidden = false;
        btn.firstElementChild.textContent = node.dataset.ayah;
      }
      continue;
    }
    // Keep the original text and Hafs tajwid spans intact for a lossless switch back.
    if (!hafsNodes.has(node)) {
      hafsNodes.set(node, { children: Array.from(node.childNodes), tajweed: node.dataset.tajweed });
    }
    delete node.dataset.tajweed;
    if (node.classList.contains("basmala")) {
      node.textContent = document.documentElement.dataset.warshBasmala;
      continue;
    }
    const marker = node.nextElementSibling;
    const fragments = JSON.parse(node.dataset.warsh);
    const warshIns = easy && node.dataset.warshIns ? JSON.parse(node.dataset.warshIns) : null;
    fragments.forEach(([number, text, ends, fullText, tajweed], index) => {
      let aya = node, button = marker;
      if (index) {
        // Both native verses share a Hafs anchor. Only the second needs a suffix.
        aya = dom("span", { cls: "aya", id: node.id + "-w" + number,
          data: { sura: node.dataset.sura, warshExtra: "", revPage: node.dataset.revPage || "" } });
        button = dom("button", { type: "button", cls: "verse-number", "aria-pressed": "false",
          "aria-controls": aya.id, "data-warsh-extra": true, "data-bookmarked": savedIds?.has(aya.id) },
          dom("bdi"));
        marker.after(aya, button);
      }
      aya.dataset.ayah = String(number);
      aya.replaceChildren();
      delete aya.dataset.tajweed;
      const fragIns = warshIns ? warshIns[index] : null;
      if (easy && fragIns && fragIns.length) {
        appendEditorialFragment(aya, text, fragIns, number && tajweed ? tajweed : "");
      } else {
        aya.textContent = text;
        if (number && tajweed) aya.dataset.tajweed = tajweed;
      }
      if (!number) aya.dataset.warshOpening = "";
      else delete aya.dataset.warshOpening;
      if (fullText) aya.dataset.warshFull = fullText;
      else delete aya.dataset.warshFull;
      if (number && !ends) {
        // A continuation is still selectable without adding an artificial end marker.
        aya.dataset.warshFragment = "";
        aya.tabIndex = 0;
        aya.setAttribute("role", "button");
        aya.setAttribute("aria-pressed", String(aya.classList.contains("is-selected")));
      } else if (aya.hasAttribute("data-warsh-fragment")) {
        for (const attr of ["role", "tabindex", "aria-pressed", "data-warsh-fragment"]) aya.removeAttribute(attr);
      }
      button.hidden = !ends;
      button.firstElementChild.textContent = ends ? String(number) : "";
    });
  }
  syncVerseButtonLabels(leaf);
}

function syncIndexCounts() {
  const caption = document.querySelector('[data-i18n="timeline_caption"]');
  const chart = document.querySelector('[data-i18n-aria="aria_timeline"]');
  if (caption && chart) {
    const label = trStr("توزيع الموضوعات", "Répartition des thèmes", "Thematic distribution");
    const count = isWarsh() ? trStr("٦٢١٤ آية برواية ورش", "6 214 versets Warsh", "6,214 Warsh verses")
      : trStr("٦٢٣٦ آية برواية حفص", "6 236 versets Hafs", "6,236 Hafs verses");
    caption.textContent = count + trStr(" · كل خط رفيع يحدد نهاية سورة", " · Chaque trait marque la fin d’une sourate", " · Each line marks the end of a surah");
    chart.setAttribute("aria-label", label + " · " + count + trStr(" · استخدم الأسهم أو انقر", " · Utilisez les flèches ou cliquez", " · Use arrow keys or click"));
  }
  for (const li of document.querySelectorAll("[data-sura-list] > li")) {
    const meta = li.querySelector(".sura-item-meta");
    if (!meta) continue;
    const { canonicalIndex: canon, verses, revelationOrder: rank } = li.dataset;
    const count = isWarsh() ? warshCounts[Number(rank) - 1] : verses;
    const year = Number(li.dataset.year);
    const h = year - MAKKI_END_YEAR;
    const isMadani = h > 0;
    const periodKey = isMadani ? "madani" : "makki";
    const revSpan = dom("span", {
      cls: "sura-rev-rank",
      text: trStr(`النزول ${rank} / 114`, `Révélation n°${rank} / 114`, `Revelation #${rank} / 114`),
    });
    const sep1 = dom("span", { "aria-hidden": "true", text: "·" });
    const mushafSpan = dom("span", {
      text: trStr(`المصحف ${canon}`, `Mushaf n°${canon}`, `Mushaf #${canon}`),
    });
    const sep2 = dom("span", { "aria-hidden": "true", text: "·" });
    const countSpan = dom("span", {
      text: trStr(`${count} آية`, `${count} versets`, `${count} verses`),
    });
    const badge = dom("span", {
      cls: `period-badge period-badge-${periodKey}`,
      data: { period: periodKey },
      text: isMadani ? trStr("مدنية", "Médinoise", "Medinan") : trStr("مكية", "Mecquoise", "Meccan"),
    });
    const yearSpan = dom("span", {
      text: isMadani
        ? trStr(`السنة ~${year} (${h} هـ)`, `~An ${year} (${h} H)`, `~Year ${year} (${h} AH)`)
        : trStr(`السنة ~${year}`, `~An ${year}`, `~Year ${year}`),
    });
    meta.replaceChildren(revSpan, sep1, mushafSpan, sep2, countSpan, badge, yearSpan);
  }
}


export { warshCounts, hafsNodes, isWarsh, applyRiwaya, syncIndexCounts };
