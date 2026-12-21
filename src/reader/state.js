import { SUPPORTED_TR_LANGS, THEME_LABELS } from "./config.js";
import {
  BOOKMARKS_KEY,
  KHATMA_KEY,
  KHATMA_MAX_ITEMS,
  KHATMA_NOTE_MAX,
  KHATMA_PROGRESS_KEY,
  MUSHAF_POSITION_KEY,
  MUSHAF_PROGRESS_KEY,
  POSITION_KEY,
  TOTAL_MUSHAF_PAGES,
  TOTAL_THOMONS,
  VALID_KHATMA_PACES,
} from "./config.js";

const hafsAnchor = id => id.replace(/-w\d+$/, "");

function getSetting(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function saveSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Pages remain usable when storage is unavailable.
  }
}


function savedPosition(total, order = "revelation") {
  try {
    const key = order === "mushaf" ? MUSHAF_POSITION_KEY : POSITION_KEY;
    const saved = JSON.parse(getSetting(key));
    if (saved && (saved.mode === "scroll" || saved.mode === "pages") &&
        Number.isInteger(saved.page) && saved.page >= 1 && saved.page <= total &&
        (saved.verse === "" || /^s[0-9]+-v[0-9]+(?:-w[0-9]+)?$/.test(saved.verse))) {
      return saved;
    }
  } catch {
    // Fallback to legacy key below.
  }
  if (order === "mushaf") return null;
  const page = Number(getSetting("quran-chrono-page"));
  return Number.isInteger(page) && page >= 1 && page <= total
    ? { mode: "pages", page, verse: "" }
    : null;
}

function todayIsoDate() {
  try {
    return new Date().toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

function sanitizeKhatmaItem(item) {
  if (!item || typeof item !== "object") return null;
  if (typeof item.id !== "string") return null;
  const match = /^s([0-9]+)-v([0-9]+)(?:-w([0-9]+))?$/.exec(item.id);
  if (!match) return null;
  const order = Number(match[1]);
  const riwaya = item.riwaya === "warsh" ? "warsh" : "hafs";
  if (Number(match[2]) < 1 || Number(match[2]) > 300 ||
      (match[3] && (riwaya !== "warsh" || Number(match[3]) !== item.ayah))) return null;
  const ayah = Number(riwaya === "warsh" ? item.ayah : match[2]);
  if (!Number.isInteger(order) || order < 1 || order > 114) return null;
  if (!Number.isInteger(ayah) || ayah < 1 || ayah > 300) return null;
  if (typeof item.sura !== "string" || !item.sura.trim()) return null;
  const page = Number(item.page);
  if (!Number.isInteger(page) || page < 1 || page > 480) return null;
  const yearNum = Number(item.year);
  const year = Number.isInteger(yearNum) && yearNum >= 1 && yearNum <= 23 ? yearNum : 0;
  const theme = typeof item.theme === "string" && Object.prototype.hasOwnProperty.call(THEME_LABELS, item.theme)
    ? item.theme
    : "";
  const topic = typeof item.topic === "string" ? item.topic.trim().slice(0, 120) : "";
  const rawText = typeof item.text === "string" ? item.text : (typeof item.snippet === "string" ? item.snippet : "");
  const text = rawText.replace(/\s+/g, " ").trim().slice(0, 600);
  const trLang = typeof item.trLang === "string" && SUPPORTED_TR_LANGS.has(item.trLang) ? item.trLang : "";
  const trText = trLang && typeof item.trText === "string"
    ? item.trText.replace(/\s+/g, " ").trim().slice(0, 800)
    : "";
  const note = typeof item.note === "string" ? item.note.replace(/\s+/g, " ").trim().slice(0, KHATMA_NOTE_MAX) : "";
  const addedAt = Number.isFinite(Number(item.addedAt)) && Number(item.addedAt) > 0 ? Number(item.addedAt) : Date.now();
  return {
    id: item.id,
    riwaya,
    order,
    sura: item.sura.trim().slice(0, 40),
    ayah,
    page,
    year,
    theme,
    topic,
    text,
    trLang,
    trText,
    note,
    addedAt,
  };
}

function loadKhatma() {
  try {
    const raw = getSetting(KHATMA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const startedAt = typeof parsed?.startedAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.startedAt)
        ? parsed.startedAt
        : todayIsoDate();
      const rawItems = Array.isArray(parsed?.items) ? parsed.items : [];
      const seen = new Set();
      const items = [];
      for (const entry of rawItems) {
        const clean = sanitizeKhatmaItem(entry);
        if (clean && !seen.has(clean.id)) {
          seen.add(clean.id);
          items.push(clean);
          if (items.length >= KHATMA_MAX_ITEMS) break;
        }
      }
      return { startedAt, items };
    }
  } catch {
    // Fallback to legacy bookmarks below.
  }

  // Seamless one-time migration from legacy bookmarks key.
  try {
    const legacy = JSON.parse(getSetting(BOOKMARKS_KEY));
    if (Array.isArray(legacy) && legacy.length) {
      const items = legacy.map(sanitizeKhatmaItem).filter(Boolean).slice(0, KHATMA_MAX_ITEMS);
      const migrated = { startedAt: todayIsoDate(), items };
      saveKhatma(migrated);
      return migrated;
    }
  } catch {
    // Ignore malformed legacy storage.
  }
  return { startedAt: todayIsoDate(), items: [] };
}

function saveKhatma(khatma) {
  const payload = {
    startedAt: typeof khatma?.startedAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(khatma.startedAt)
      ? khatma.startedAt
      : todayIsoDate(),
    items: (Array.isArray(khatma?.items) ? khatma.items : []).slice(0, KHATMA_MAX_ITEMS),
  };
  saveSetting(KHATMA_KEY, JSON.stringify(payload));
}

function decodeVisitedPages(hex, maxPages = TOTAL_THOMONS) {
  const pages = new Set();
  const byteCount = Math.ceil(maxPages / 8);
  if (typeof hex !== "string" || hex.length !== byteCount * 2 || !/^[0-9a-f]+$/i.test(hex)) return pages;
  for (let byteIdx = 0; byteIdx < byteCount; byteIdx++) {
    const byte = parseInt(hex.slice(byteIdx * 2, byteIdx * 2 + 2), 16);
    if (!byte) continue;
    for (let bit = 0; bit < 8; bit++) {
      if (byte & (1 << bit)) {
        const page = byteIdx * 8 + bit + 1;
        if (page <= maxPages) pages.add(page);
      }
    }
  }
  return pages;
}

function encodeVisitedPages(pages, maxPages = TOTAL_THOMONS) {
  const byteCount = Math.ceil(maxPages / 8);
  const bytes = new Uint8Array(byteCount);
  for (const p of pages) {
    if (Number.isInteger(p) && p >= 1 && p <= maxPages) {
      const idx = p - 1;
      bytes[idx >> 3] |= 1 << (idx & 7);
    }
  }
  let hex = "";
  for (let i = 0; i < byteCount; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

function currentSessionTime() {
  try {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  } catch {
    return "08:00";
  }
}

function loadKhatmaProgress(order = "revelation") {
  const isMushaf = order === "mushaf";
  const maxPages = isMushaf ? TOTAL_MUSHAF_PAGES : TOTAL_THOMONS;
  const key = isMushaf ? MUSHAF_PROGRESS_KEY : KHATMA_PROGRESS_KEY;
  try {
    const raw = getSetting(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      const visited = decodeVisitedPages(parsed?.visited, maxPages);
      const currentPage = Number.isInteger(parsed?.currentPage) && parsed.currentPage >= 1 && parsed.currentPage <= maxPages
        ? parsed.currentPage : 0;
      const furthestPage = Number.isInteger(parsed?.furthestPage) && parsed.furthestPage >= 1 && parsed.furthestPage <= maxPages
        ? parsed.furthestPage : currentPage;
      const pace = VALID_KHATMA_PACES.has(Number(parsed?.pace)) ? Number(parsed.pace) : 8;
      const startedAt = typeof parsed?.startedAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.startedAt)
        ? parsed.startedAt : todayIsoDate();
      const sessionTime = typeof parsed?.sessionTime === "string" && /^\d{2}:\d{2}$/.test(parsed.sessionTime)
        ? parsed.sessionTime : "08:00";
      return { startedAt, currentPage, furthestPage, pace, visited, sessionTime };
    }
  } catch {
    // Fallback below.
  }
  const saved = savedPosition(maxPages, order);
  const visited = new Set();
  const page = saved?.page || 0;
  if (page >= 1) visited.add(page);
  return {
    startedAt: todayIsoDate(),
    currentPage: page,
    furthestPage: page,
    pace: 8,
    visited,
    sessionTime: "08:00",
  };
}

function saveKhatmaProgress(prog, order = "revelation") {
  const isMushaf = order === "mushaf";
  const maxPages = isMushaf ? TOTAL_MUSHAF_PAGES : TOTAL_THOMONS;
  const key = isMushaf ? MUSHAF_PROGRESS_KEY : KHATMA_PROGRESS_KEY;
  const payload = {
    startedAt: typeof prog?.startedAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(prog.startedAt)
      ? prog.startedAt : todayIsoDate(),
    currentPage: Number.isInteger(prog?.currentPage) ? prog.currentPage : 0,
    furthestPage: Number.isInteger(prog?.furthestPage) ? prog.furthestPage : 0,
    pace: VALID_KHATMA_PACES.has(Number(prog?.pace)) ? Number(prog.pace) : 8,
    visited: encodeVisitedPages(prog?.visited instanceof Set ? prog.visited : new Set(), maxPages),
    sessionTime: typeof prog?.sessionTime === "string" && /^\d{2}:\d{2}$/.test(prog.sessionTime)
      ? prog.sessionTime : "08:00",
  };
  saveSetting(key, JSON.stringify(payload));
}

function recordPageRead(page, order = "revelation") {
  const maxPages = order === "mushaf" ? TOTAL_MUSHAF_PAGES : TOTAL_THOMONS;
  if (!Number.isInteger(page) || page < 1 || page > maxPages) return;
  const prog = loadKhatmaProgress(order);
  if (!prog.startedAt) prog.startedAt = todayIsoDate();
  prog.currentPage = page;
  if (page > prog.furthestPage) prog.furthestPage = page;
  prog.visited.add(page);
  prog.sessionTime = currentSessionTime();
  saveKhatmaProgress(prog, order);
}

function resetKhatmaProgress(order = "revelation") {
  const prog = loadKhatmaProgress(order);
  saveKhatmaProgress({
    startedAt: todayIsoDate(),
    currentPage: 0,
    furthestPage: 0,
    pace: prog.pace,
    visited: new Set(),
    sessionTime: prog.sessionTime || "08:00",
  }, order);
}


export {
  hafsAnchor,
  getSetting,
  saveSetting,
  savedPosition,
  todayIsoDate,
  sanitizeKhatmaItem,
  loadKhatma,
  saveKhatma,
  decodeVisitedPages,
  encodeVisitedPages,
  loadKhatmaProgress,
  saveKhatmaProgress,
  recordPageRead,
  resetKhatmaProgress,
};
