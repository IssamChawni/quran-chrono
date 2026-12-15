import { isWarsh } from "./riwaya.js";
import { copyText, dom, warshLink } from "./dom.js";
import { trStr } from "./i18n.js";
import { trData } from "./translations.js";

const MENU_ICONS = {
  "riwaya": "M5 4h14v16H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm-2 14a2 2 0 0 1 2-2h14M12 7l3 3-3 3-3-3Z",
  "index": "M8 5h13M8 12h13M8 19h13M3 5h.3M3 12h.3M3 19h.3",
  "settings": "M3 6h4m4 0h10M3 18h10m4 0h4M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  "share": "M8 11l8-5M8 13l8 5M3 12a2.6 2.6 0 1 0 5.2 0 2.6 2.6 0 1 0-5.2 0M16 5a2.6 2.6 0 1 0 5.2 0 2.6 2.6 0 1 0-5.2 0M16 19a2.6 2.6 0 1 0 5.2 0 2.6 2.6 0 1 0-5.2 0",
  "more": "M4 12h.2M12 12h.2M20 12h.2",
  "close": "M6 6l12 12M18 6 6 18",
  "order": "M3 7l4-4 4 4M7 3v18M13 17l4 4 4-4M17 3v18",
  "book": "M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14",
  "language": "M2 5h12M8 2v3M4 8q2 5 7 7M12 5Q10 13 3 17M12 21l5-12 5 12M14 17h6",
  "size": "M2 5h12M8 5v14M5 19h6M14 11h8m-4 0v8m-2 0h4",
  "theme": "M22 12a10 10 0 1 0-10 10q3 0 2-3t3-3q5 0 5-4zM7 10h.3M11 6h.3M16 8h.3M7 15h.3",
  "auto": "M2 4h20v13H2zM12 17v4M8 21h8",
  "light": "M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
  "sepia": "M2 17h20M6 17a6 6 0 1 1 12 0M12 3v4M4 8l2 2m12 0 2-2M5 21h14",
  "dark": "M20.8 14.5A9 9 0 0 1 9.5 3.2a9 9 0 1 0 11.3 11.3Z",
  "copy": "M9 9h12v12H9zM5 15H3V3h12v2",
  "print": "M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6zM17 11h1",
  "download": "M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5",
  "install": "M6 2h12v20H6zM11 18h2",
  "message": "M5 18l-2 4 6-2a9 9 0 1 0-4-2Z",
  "send": "M2 10 22 3l-6 18-5-7-9-4Zm9 4L22 3",
  "chat": "M5 18v4l5-2a9 9 0 1 0-5-2ZM7 14l4-4 3 2 3-3"
};

function menuIsOpen() {
  return document.documentElement.hasAttribute("data-menu-open");
}

function initReaderMenu(getShareTarget, onOpen) {
  const menu = document.querySelector(".reader-menu");
  const groups = menu.querySelectorAll(":scope > details");
  const shade = menu.querySelector(".menu-shade");
  const share = menu.querySelector("[data-share]");
  const root = document.documentElement;

  for (const slot of menu.querySelectorAll("[data-icon]")) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const path = document.createElementNS(svg.namespaceURI, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", MENU_ICONS[slot.dataset.icon]);
    svg.append(path);
    slot.replaceChildren(svg);
  }

  function closePanel(restoreFocus) {
    const panel = menu.querySelector(":scope > details[open]");
    if (!panel) return;
    panel.open = false;
    if (restoreFocus) panel.querySelector("summary").focus({ preventScroll: true });
  }
  for (const group of groups) {
    group.hidden = false;
    group.addEventListener("toggle", () => {
      if (group.open) {
        for (const other of groups) {
          if (other !== group) other.open = false;
        }
        onOpen?.();
        if (group === share) prepareShare();
      }
      const open = Boolean(menu.querySelector(":scope > details[open]"));
      root.toggleAttribute("data-menu-open", open);
      shade.hidden = !open;
    });
    group.querySelector("[data-menu-close]").addEventListener("click", () => closePanel(true));
  }
  shade.addEventListener("click", () => closePanel(true));
  document.addEventListener("click", event => {
    if (!menu.contains(event.target) && !event.target.closest("[data-show-settings]")) closePanel(false);
  });
  document.addEventListener("focusin", event => {
    if (!menu.contains(event.target)) closePanel(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !menuIsOpen()) return;
    event.preventDefault();
    event.stopPropagation();
    closePanel(true);
  }, true);
  // Keep the existing pagination and verse actions above the mobile navigation,
  // even when a long translation or accessibility text size wraps onto two lines.
  const pagination = document.querySelector(".reading > .pagination");
  if (pagination && "ResizeObserver" in window) {
    const observer = new ResizeObserver(() => {
      root.style.setProperty("--pager-height", pagination.offsetHeight + "px");
    });
    observer.observe(pagination);
  }

  const shareStatus = share.querySelector("[data-share-status]");
  const address = share.querySelector("[data-share-address]");
  const messenger = share.querySelector("[data-open-messenger]");
  const system = share.querySelector("[data-share-system]");
  let target;
  function prepareShare() {
    target = getShareTarget();
    if (isWarsh()) target.url = warshLink(target.url);
    const publicLink = /^https?:/.test(target.url);
    share.querySelector("[data-share-title]").textContent = target.title;
    share.querySelector("[data-share-targets]").hidden = !publicLink;
    share.querySelector("[data-share-copy]").hidden = !publicLink;
    system.hidden = !publicLink || !navigator.share;
    address.hidden = messenger.hidden = true;
    shareStatus.textContent = publicLink ? "" : trStr(
      "افتح الموقع لمشاركة الرابط.", "Ouvrez le site pour partager un lien.", "Open the website to share a link."
    );
    if (!publicLink) return;
    const url = encodeURIComponent(target.url);
    share.querySelector("[data-share-whatsapp]").href = "https://wa.me/?text=" + url;
    share.querySelector("[data-share-telegram]").href = "https://t.me/share/url?url=" + url;
  }
  async function copyPage(forMessenger) {
    const ok = await copyText(target.url);
    messenger.hidden = !forMessenger;
    address.hidden = ok;
    if (!ok) {
      address.value = target.url;
      address.focus();
      address.select();
      shareStatus.textContent = trStr("انسخ الرابط أدناه.", "Copiez le lien ci-dessous.", "Copy the link below.");
    } else {
      shareStatus.textContent = forMessenger
        ? trStr("تم النسخ. الصق الرابط في Messenger.", "Lien copié. Collez-le dans Messenger.", "Link copied. Paste it in Messenger.")
        : trStr("تم نسخ الرابط.", "Lien copié.", "Link copied.");
    }
  }
  share.querySelector("[data-share-copy]").addEventListener("click", () => copyPage(false));
  share.querySelector("[data-share-messenger]").addEventListener("click", () => copyPage(true));
  system.addEventListener("click", async () => {
    try {
      await navigator.share(target);
    } catch (error) {
      if (error.name !== "AbortError") {
        shareStatus.textContent = trStr("تعذّرت المشاركة. انسخ الرابط.", "Partage indisponible. Copiez le lien.", "Sharing unavailable. Copy the link.");
      }
    }
  });
}



export { MENU_ICONS, menuIsOpen, initReaderMenu };
