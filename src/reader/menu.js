import { isWarsh } from "./riwaya.js";
import { copyText, dom, warshLink } from "./dom.js";
import { ICONS_OUTLINE, renderIconSlot } from "./icons.js";
import { trStr } from "./i18n.js";
import { trData } from "./translations.js";

const MENU_ICONS = ICONS_OUTLINE;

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
    renderIconSlot(slot, Boolean(slot.closest(".menu-trigger")));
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
