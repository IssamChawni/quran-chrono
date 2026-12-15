const SHARED_CONFIG = globalThis.__QC_CONFIG__ || { storage_keys: {}, tajweed_palette: {}, thematic_palette: {} };
const STORAGE_KEYS = SHARED_CONFIG.storage_keys;
const POSITION_KEY = STORAGE_KEYS.position;
const MUSHAF_POSITION_KEY = STORAGE_KEYS.mushaf_position;
const MUSHAF_VIEW_KEY = STORAGE_KEYS.mushaf_view;
const AUTOSCROLL_PACE_KEY = STORAGE_KEYS.autoscroll_pace;
const AUTOSCROLL_MIN_MIN = 5;
const AUTOSCROLL_MAX_MIN = 20;
const AUTOSCROLL_DEFAULT_MIN = 8;
const AUTOSCROLL_HIDE_MS = 2000;
const ORDER_KEY = STORAGE_KEYS.order;
const BOOKMARKS_KEY = STORAGE_KEYS.bookmarks;
const KHATMA_KEY = STORAGE_KEYS.khatma;
const KHATMA_PROGRESS_KEY = STORAGE_KEYS.khatma_progress;
const MUSHAF_PROGRESS_KEY = STORAGE_KEYS.mushaf_progress;
const TOTAL_THOMONS = 480;
const TOTAL_MUSHAF_PAGES = 604;
const MADANI_START_PAGE = 293;
const VALID_KHATMA_PACES = new Set([4, 8, 16]);
const RIWAYA_KEY = STORAGE_KEYS.riwaya;
const LANG_KEY = STORAGE_KEYS.lang;
const LEGACY_FR_TR_KEY = STORAGE_KEYS.legacy_fr_tr;
const TR_LANG_KEY = STORAGE_KEYS.tr_lang;
const TR_MODE_KEY = STORAGE_KEYS.tr_mode;
const SUPPORTED_UI_LANGS = new Set(["ar", "fr", "en"]);
const SUPPORTED_TR_LANGS = new Set(["fr", "en"]);
const KHATMA_NOTE_MAX = 180;
const KHATMA_MAX_ITEMS = 300;
const THEME_KEY = STORAGE_KEYS.theme;
const DARK_PALETTE_KEY = STORAGE_KEYS.dark_palette;
const VALID_SIZES = new Set(["small", "normal", "large"]);
const VALID_THEMES = new Set(["auto", "light", "sepia", "dark"]);
const VALID_DARK_PALETTES = new Set(["nuit-bleue", "sepia-nuit", "lecture-lit"]);
const THEME_LABELS = Object.fromEntries(
  Object.entries(SHARED_CONFIG.thematic_palette).map(([k, v]) => [k, v.label_ar])
);
const THEME_LABELS_FR = Object.fromEntries(
  Object.entries(SHARED_CONFIG.thematic_palette).map(([k, v]) => [k, v.label_fr])
);
const THEME_LABELS_EN = Object.fromEntries(
  Object.entries(SHARED_CONFIG.thematic_palette).map(([k, v]) => [k, v.label_en])
);
const THEME_LABELS_BY_LANG = { ar: THEME_LABELS, fr: THEME_LABELS_FR, en: THEME_LABELS_EN };
const TAJWEED_LABELS_FR = Object.fromEntries(
  Object.values(SHARED_CONFIG.tajweed_palette).map((v) => [v.code, v.label_fr])
);
const TAJWEED_LABELS_EN = Object.fromEntries(
  Object.values(SHARED_CONFIG.tajweed_palette).map((v) => [v.code, v.label_en])
);
const TAJWEED_LABELS_BY_LANG = { fr: TAJWEED_LABELS_FR, en: TAJWEED_LABELS_EN };
const UI_STRINGS = globalThis.__QC_LOCALES__ || { fr: {}, en: {} };
const UI_FR = UI_STRINGS.fr;
const UI_EN = UI_STRINGS.en;
const THEME_COLORS = {
  light: "#234a3a",
  sepia: "#274e3d",
  dark: "#16243d",
};
const DARK_THEME_COLORS = {
  "nuit-bleue": "#16243d",
  "sepia-nuit": "#1B1713",
  "lecture-lit": "#0E0D0C",
};

const MAKKI_END_YEAR = 13;

const DIVISION_PREFIXES = ["", "ربع ", "نصف ", "ثلاثة أرباع "];


export {
  SHARED_CONFIG,
  STORAGE_KEYS,
  POSITION_KEY,
  MUSHAF_POSITION_KEY,
  MUSHAF_VIEW_KEY,
  AUTOSCROLL_PACE_KEY,
  AUTOSCROLL_MIN_MIN,
  AUTOSCROLL_MAX_MIN,
  AUTOSCROLL_DEFAULT_MIN,
  AUTOSCROLL_HIDE_MS,
  ORDER_KEY,
  BOOKMARKS_KEY,
  KHATMA_KEY,
  KHATMA_PROGRESS_KEY,
  MUSHAF_PROGRESS_KEY,
  TOTAL_THOMONS,
  TOTAL_MUSHAF_PAGES,
  MADANI_START_PAGE,
  VALID_KHATMA_PACES,
  RIWAYA_KEY,
  LANG_KEY,
  LEGACY_FR_TR_KEY,
  TR_LANG_KEY,
  TR_MODE_KEY,
  SUPPORTED_UI_LANGS,
  SUPPORTED_TR_LANGS,
  KHATMA_NOTE_MAX,
  KHATMA_MAX_ITEMS,
  THEME_KEY,
  DARK_PALETTE_KEY,
  VALID_SIZES,
  VALID_THEMES,
  VALID_DARK_PALETTES,
  THEME_LABELS,
  THEME_LABELS_FR,
  THEME_LABELS_EN,
  THEME_LABELS_BY_LANG,
  TAJWEED_LABELS_FR,
  TAJWEED_LABELS_EN,
  TAJWEED_LABELS_BY_LANG,
  UI_STRINGS,
  UI_FR,
  UI_EN,
  THEME_COLORS,
  DARK_THEME_COLORS,
  MAKKI_END_YEAR,
  DIVISION_PREFIXES,
};
