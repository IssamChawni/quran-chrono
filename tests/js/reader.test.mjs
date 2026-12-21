import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

// Provide minimal browser globals before importing reader modules.
globalThis.document = {
  documentElement: { dataset: {} },
  querySelector: () => null,
  querySelectorAll: () => [],
};
const store = new Map();
globalThis.localStorage = {
  getItem: key => (store.has(key) ? store.get(key) : null),
  setItem: (key, val) => { store.set(key, String(val)); },
  removeItem: key => { store.delete(key); },
  clear: () => { store.clear(); },
};
globalThis.__QC_CONFIG__ = {
  storage_keys: {
    position: "oq-pos",
    mushaf_position: "oq-mushaf-pos",
    mushaf_view: "oq-mushaf-view",
    autoscroll_pace: "oq-autoscroll",
    order: "oq-order",
    bookmarks: "oq-bookmarks",
    khatma: "oq-khatma",
    khatma_progress: "oq-khatma-prog",
    mushaf_progress: "oq-mushaf-prog",
    riwaya: "oq-riwaya",
    lang: "oq-lang",
    legacy_fr_tr: "oq-legacy-fr",
    tr_lang: "oq-tr-lang",
    tr_mode: "oq-tr-mode",
    theme: "oq-theme",
    dark_palette: "oq-dark-palette",
  },
  tajweed_palette: {},
  thematic_palette: {},
};

const { sliceCompactTajweed } = await import("../../src/reader/tajweed.js");
const { ICONS_FILLED, ICONS_OUTLINE } = await import("../../src/reader/icons.js");
const { normalizeArabic, normalizeSearchInput } = await import("../../src/reader/dom.js");
const {
  countReadSurahs,
  formatProgressHeadline,
} = await import("../../src/reader/khatma-progress.js");
const {
  hafsAnchor,
  getSetting,
  saveSetting,
  sanitizeKhatmaItem,
  loadKhatma,
  saveKhatma,
  encodeVisitedPages,
  decodeVisitedPages,
  loadKhatmaProgress,
  recordPageRead,
  resetKhatmaProgress,
} = await import("../../src/reader/state.js");

describe("sliceCompactTajweed", () => {
  it("returns empty string for empty or falsy input", () => {
    assert.equal(sliceCompactTajweed("", 0, 10), "");
    assert.equal(sliceCompactTajweed(null, 0, 10), "");
  });

  it("clips spans to [start, end) and rebases offsets to 0", () => {
    const compact = "0.4.g,3.9.m,10.15.q";
    assert.equal(sliceCompactTajweed(compact, 2, 12), "0.2.g,1.7.m,8.10.q");
  });

  it("drops spans completely outside [start, end)", () => {
    const compact = "0.3.g,5.8.m,12.15.q";
    assert.equal(sliceCompactTajweed(compact, 4, 10), "1.4.m");
    assert.equal(sliceCompactTajweed(compact, 20, 30), "");
  });
});

describe("normalizeArabic & normalizeSearchInput", () => {
  it("strips diacritics and normalizes alef/ya/ta marbuta variants", () => {
    assert.equal(normalizeArabic("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ"), "بسم الله الرحمن");
    assert.equal(normalizeArabic("أَإِآ ة ى"), "ااا ه ي");
  });

  it("normalizes search input with lowercase, stripped accents, and collapsed whitespace", () => {
    assert.equal(normalizeSearchInput("  Al-Fâtiha   أَحَدٌ  "), "al-fatiha احد");
  });
});

describe("hafsAnchor", () => {
  it("strips Warsh -wN suffix while keeping Hafs anchors intact", () => {
    assert.equal(hafsAnchor("s2-v5-w1"), "s2-v5");
    assert.equal(hafsAnchor("s114-v6-w12"), "s114-v6");
    assert.equal(hafsAnchor("s1-v1"), "s1-v1");
  });
});

describe("Khatma & preferences state", () => {
  beforeEach(() => {
    store.clear();
  });

  it("reads and writes settings via localStorage", () => {
    assert.equal(getSetting("oq-theme"), null);
    saveSetting("oq-theme", "sepia");
    assert.equal(getSetting("oq-theme"), "sepia");
  });

  it("round-trips visited pages bitset for both revelation (480) and mushaf (604)", () => {
    const revPages = new Set([1, 2, 42, 293, 480]);
    const revHex = encodeVisitedPages(revPages, 480);
    assert.deepEqual(decodeVisitedPages(revHex, 480), revPages);

    const mushafPages = new Set([1, 302, 604]);
    const mushafHex = encodeVisitedPages(mushafPages, 604);
    assert.deepEqual(decodeVisitedPages(mushafHex, 604), mushafPages);
  });

  it("sanitizes Khatma items and truncates long notes", () => {
    assert.equal(sanitizeKhatmaItem(null), null);
    assert.equal(sanitizeKhatmaItem({ id: "" }), null);

    const longNote = "x".repeat(300);
    const clean = sanitizeKhatmaItem({
      id: "s1-v1",
      sura: "الفاتحة",
      ayah: 1,
      page: 1,
      order: 5,
      year: 1,
      text: "بسم الله",
      note: longNote,
    });
    assert.ok(clean);
    assert.equal(clean.id, "s1-v1");
    assert.equal(clean.note.length, 180);
  });

  it("persists Khatma items and reading progress", () => {
    saveKhatma({
      startedAt: "2026-01-01",
      items: [{ id: "s1-v1", sura: "الفاتحة", ayah: 1, page: 1, order: 5, year: 1, text: "بسم الله" }],
    });
    const loaded = loadKhatma();
    assert.equal(loaded.startedAt, "2026-01-01");
    assert.equal(loaded.items.length, 1);

    recordPageRead(12, "revelation");
    recordPageRead(48, "revelation");
    const prog = loadKhatmaProgress("revelation");
    assert.equal(prog.currentPage, 48);
    assert.equal(prog.visited.has(12), true);
    assert.equal(prog.visited.has(48), true);

    resetKhatmaProgress("revelation");
    const afterReset = loadKhatmaProgress("revelation");
    assert.equal(afterReset.visited.size, 0);
  });

  it("formats explicit progress counters with temporal context", () => {
    const sampleSuras = [{ revPage: 1, mushafPage: 597 }, { revPage: 2, mushafPage: 564 }, { revPage: 5, mushafPage: 574 }];
    assert.equal(countReadSurahs(0, 480, false, sampleSuras), 0);
    assert.equal(countReadSurahs(2, 480, false, sampleSuras), 2);
    assert.equal(countReadSurahs(480, 480, false, sampleSuras), 114);

    assert.equal(
      formatProgressHeadline({ readSurahs: 12, activePage: 24, sessionTime: "07:30", isMushafOrder: false, uiLang: "fr" }),
      "12/114 sourates révélées lues • Prochaine session prévue demain à 07:30",
    );
    assert.equal(
      formatProgressHeadline({ readSurahs: 114, activePage: 480, sessionTime: "20:15", isMushafOrder: false, uiLang: "fr" }),
      "114/114 sourates révélées lues • Prochaine session prévue demain à 20:15",
    );
    assert.equal(
      formatProgressHeadline({ readSurahs: 0, activePage: 0, sessionTime: "08:00", isMushafOrder: false, uiLang: "en" }),
      "0/114 revealed surahs read • First session scheduled today at 08:00",
    );
  });
});

describe("Unified Heroicons catalog", () => {
  it("provides outline and filled variants for all Tab Bar icons and outline paths for panel/control icons", () => {
    for (const tab of ["index", "settings", "share", "more"]) {
      assert.ok(typeof ICONS_OUTLINE[tab] === "string" && ICONS_OUTLINE[tab].length > 0, `outline ${tab}`);
      assert.ok(Array.isArray(ICONS_FILLED[tab]) && ICONS_FILLED[tab].length > 0, `filled ${tab}`);
    }
    for (const icon of [
      "close", "riwaya", "order", "book", "language", "size", "theme",
      "auto", "light", "sepia", "dark", "copy", "print", "download",
      "install", "message", "send", "chat", "menu", "play", "pause",
      "stop", "minus", "plus", "chevron-down", "sajda",
    ]) {
      assert.ok(typeof ICONS_OUTLINE[icon] === "string" && ICONS_OUTLINE[icon].length > 0, `outline ${icon}`);
    }
  });
});
