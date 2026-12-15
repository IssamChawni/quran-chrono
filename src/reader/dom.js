import { DARK_THEME_COLORS, THEME_COLORS, VALID_DARK_PALETTES } from "./config.js";

function readerLink(root, mode, page, verse, order = "revelation") {
  if (order === "mushaf") {
    const viewParam = mode === "scroll" ? "?view=scroll" : "";
    const anchor = verse ? `#${verse}` : `#p-${page}`;
    return `${root}mushaf.html${viewParam}${anchor}`;
  }
  if (mode === "scroll") {
    return `${root}scroll.html#${verse || `thomon-${page}`}`;
  }
  return `${root}pages/${page}.html${verse ? `#${verse}` : ""}`;
}

function warshLink(href) {
  const url = new URL(href, location.href);
  url.searchParams.set("riwaya", "warsh");
  return url.href;
}


function dom(tag, props = null, ...children) {
  const node = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "cls") node.className = v;
      else if (k === "text") node.textContent = String(v);
      else if (k === "data") Object.assign(node.dataset, v);
      else if (k === "on") { for (const [ev, fn] of Object.entries(v)) node.addEventListener(ev, fn); }
      else if (k in node && !k.includes("-")) node[k] = v;
      else node.setAttribute(k, v === true ? "" : String(v));
    }
  }
  for (const ch of children) if (ch !== undefined && ch !== null && ch !== false) node.append(ch);
  return node;
}

function setPressed(nodes, isActive) {
  for (const btn of nodes) btn.setAttribute("aria-pressed", String(Boolean(isActive(btn))));
}


function normalizeArabic(text) {
  return String(text || "")
    .replace(/[\u064b-\u065f\u0670\u06d6-\u06ed]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function normalizeSearchInput(text) {
  return normalizeArabic(
    String(text || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
  );
}

function copyText(text) {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).then(() => true, () => false);
  }
  try {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.append(field);
    field.select();
    const ok = document.execCommand("copy");
    field.remove();
    return Promise.resolve(ok);
  } catch {
    return Promise.resolve(false);
  }
}

function resolveTheme(choice) {
  if (choice === "light" || choice === "sepia" || choice === "dark") return choice;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyThemeToDocument(choice, darkPalette = "nuit-bleue") {
  const effective = resolveTheme(choice);
  const dp = VALID_DARK_PALETTES.has(darkPalette) ? darkPalette : "nuit-bleue";
  if (effective === "light") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = effective;
  if (effective === "dark" && dp !== "nuit-bleue") {
    document.documentElement.dataset.darkPalette = dp;
  } else {
    delete document.documentElement.dataset.darkPalette;
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const color = effective === "dark"
      ? (DARK_THEME_COLORS[dp] || THEME_COLORS.dark)
      : (THEME_COLORS[effective] || THEME_COLORS.light);
    meta.setAttribute("content", color);
  }
}


function leafAtReadingLine(leaves, line) {
  let start = 0;
  let end = leaves.length - 1;
  while (start < end) {
    const middle = Math.floor((start + end) / 2);
    if (leaves[middle].getBoundingClientRect().bottom > line) end = middle;
    else start = middle + 1;
  }
  return leaves[start];
}


function initToast(main) {
  const toast = main.querySelector("[data-toast]");
  let timer;
  return function showToast(message) {
    if (!toast) return;
    window.clearTimeout(timer);
    toast.textContent = message;
    toast.hidden = false;
    timer = window.setTimeout(() => {
      toast.hidden = true;
    }, 2400);
  };
}


export {
  readerLink,
  warshLink,
  dom,
  setPressed,
  normalizeArabic,
  normalizeSearchInput,
  copyText,
  resolveTheme,
  applyThemeToDocument,
  leafAtReadingLine,
  initToast,
};
