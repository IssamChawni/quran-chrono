import { populateTajweed } from "./tajweed.js";
import { dom } from "./dom.js";
import { currentUiLang, formatDivisionUi, trStr } from "./i18n.js";
import { isWarsh } from "./riwaya.js";
import { trData } from "./translations.js";

function initPrint(getActiveLeaf, refreshPosition, ensureActiveLeaf) {
  const printBtn = document.querySelector("[data-print]");
  let printSheet;

  function preparePrint() {
    if (printSheet) return;
    refreshPosition();
    const activeLeaf = getActiveLeaf();
    if (!activeLeaf) return;
    const leafArticle = activeLeaf.classList.contains("leaf") ? activeLeaf : activeLeaf.querySelector(".leaf");
    if (!leafArticle) return;
    const page = leafArticle.cloneNode(true);
    page.dir = "rtl";
    page.lang = "ar";
    page.classList.remove("leaf-continuation");
    for (const node of page.querySelectorAll("[id]")) node.removeAttribute("id");
    for (const node of page.querySelectorAll(".tr-translation, .tr-basmala, .tr-sura-heading, .tr-revelation-year")) {
      node.remove();
    }
    for (const el of page.querySelectorAll(".thematic-title, .easy-topic-heading")) {
      if (el.dataset.arTopic) el.textContent = el.dataset.arTopic;
      el.removeAttribute("lang");
      el.removeAttribute("dir");
    }
    for (const marker of page.querySelectorAll("[data-sajda-marker]")) {
      const lbl = marker.querySelector(".sajda-label");
      if (lbl) lbl.textContent = "سجدة";
      marker.title = "سجدة تلاوة";
      marker.lang = "ar";
      marker.dir = "rtl";
    }
    for (const verse of page.querySelectorAll(".aya.is-selected")) verse.classList.remove("is-selected");
    for (const button of page.querySelectorAll("button.verse-number")) {
      if (button.hidden) { button.remove(); continue; }
      const number = button.firstElementChild;
      number.className = "verse-number";
      button.replaceWith(number);
    }
    page.removeAttribute("aria-labelledby");
    populateTajweed(page);
    printSheet = document.createElement("div");
    printSheet.className = "print-sheet";
    printSheet.dir = "rtl";
    printSheet.lang = "ar";
    const heightReference = document.createElement("div");
    heightReference.className = "height-reference";
    printSheet.append(page, heightReference);
    document.body.append(printSheet);
    const maxHeight = heightReference.getBoundingClientRect().height;
    heightReference.remove();
    const pageHeight = () => page.getBoundingClientRect().height;

    if (pageHeight() > maxHeight) {
      let low = 40;
      let high = 64;
      let best = low;
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        page.style.setProperty("--verse-size", `${mid / 4}pt`);
        if (pageHeight() <= maxHeight) {
          best = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      page.style.setProperty("--verse-size", `${best / 4}pt`);
      if (pageHeight() > maxHeight) {
        page.style.zoom = String(maxHeight / pageHeight());
      }
    }
    document.body.classList.add("has-print-sheet");
  }

  function finishPrint() {
    printSheet?.remove();
    printSheet = undefined;
    document.body.classList.remove("has-print-sheet");
  }

  if (printBtn) {
    printBtn.hidden = false;
    printBtn.addEventListener("click", async () => {
      await document.fonts?.ready;
      refreshPosition();
      await ensureActiveLeaf?.();
      preparePrint();
      window.print();
    });
  }
  window.addEventListener("beforeprint", preparePrint);
  window.addEventListener("afterprint", finishPrint);
  return { isPrinting: () => Boolean(printSheet) };
}


export { initPrint };
