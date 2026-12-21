import { expect, test } from "@playwright/test";

function trackErrors(page) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  return errors;
}

test.describe("Quran Chrono E2E critical journeys", () => {
  test("1. loads cover page, opens Kufic Fatiha, and navigates to pages/1.html and pages/2.html", async ({ page }) => {
    const errors = trackErrors(page);

    await page.goto("/index.html");
    await expect(page.locator(".cover-image")).toBeVisible();
    await page.locator(".cover-cta-primary").click();

    await expect(page).toHaveURL(/\/fatiha\.html$/);
    await expect(page.locator(".fatiha-image")).toBeVisible();
    await page.locator('a[rel="next"]').click();

    await expect(page).toHaveURL(/\/pages\/1\.html$/);
    await expect(page.locator("#page-title")).toBeVisible();
    await expect(page.locator("#s1-v1")).toBeVisible();

    const nextLink = page.locator('a[rel="next"]');
    await expect(nextLink).toHaveAttribute("href", "../pages/2.html");
    await nextLink.click();

    await expect(page).toHaveURL(/\/pages\/2\.html$/);
    await expect(page.locator("article.leaf")).toHaveAttribute("data-thomon", "2");
    expect(errors).toEqual([]);
  });

  test("1b. navigates from pages/480.html to Khatm closing invocation", async ({ page }) => {
    const errors = trackErrors(page);

    await page.goto("/pages/480.html");
    const nextLink = page.locator('a[rel="next"]');
    await expect(nextLink).toHaveAttribute("href", "../khatm.html");
    await nextLink.click();

    await expect(page).toHaveURL(/\/khatm\.html$/);
    await expect(page.locator(".leaf-khatm")).toBeVisible();
    await expect(page.locator(".khatm-title")).toContainText("دُعَاءُ خَتْمِ الْقُرْآنِ");
    expect(errors).toEqual([]);
  });

  test("2. toggles Hafs <-> Warsh, Warsh Tajwid, and Easy Reading", async ({ page }) => {
    const errors = trackErrors(page);

    await page.goto("/pages/1.html");
    const root = page.locator("html");

    // Open settings panel
    const settings = page.locator("details[data-settings]");
    await settings.locator("summary").click();
    await expect(settings).toHaveAttribute("open", "");

    // Switch Hafs -> Warsh
    await page.locator('[data-riwaya-choice="warsh"]').click();
    await expect(root).toHaveAttribute("data-riwaya", "warsh");

    // Toggle Warsh Tajwid ON then OFF
    const tajweedToggle = page.locator("[data-tajweed-toggle]");
    await expect(tajweedToggle).toHaveAttribute("aria-checked", "false");
    await tajweedToggle.click();
    await expect(tajweedToggle).toHaveAttribute("aria-checked", "true");
    await expect(root).toHaveAttribute("data-tajweed-colors", "");
    await tajweedToggle.click();
    await expect(tajweedToggle).toHaveAttribute("aria-checked", "false");
    await expect(root).not.toHaveAttribute("data-tajweed-colors", "");

    // Switch back Warsh -> Hafs
    await page.locator('[data-riwaya-choice="hafs"]').click();
    await expect(root).not.toHaveAttribute("data-riwaya", "warsh");

    // Close settings panel and toggle Easy Reading ON then OFF
    await settings.locator("[data-menu-close]").click();
    const easyToggle = page.locator("[data-easy-reading-toggle]");
    await expect(easyToggle).toBeVisible();
    await easyToggle.click();
    await expect(root).toHaveAttribute("data-easy-reading", "");
    await expect(easyToggle).toHaveAttribute("aria-pressed", "true");
    await easyToggle.click();
    await expect(root).not.toHaveAttribute("data-easy-reading", "");
    await expect(easyToggle).toHaveAttribute("aria-pressed", "false");

    expect(errors).toEqual([]);
  });

  test("English translation omits repeated Hafs labels in Warsh", async ({ page }) => {
    await page.goto("/pages/1.html");
    const settings = page.locator("details[data-settings]");
    await settings.locator("summary").click();
    await page.locator('[data-riwaya-choice="warsh"]').click();
    await page.locator('[data-tr-mode-choice="only"]').click();
    await page.locator("[data-tr-lang-select]").selectOption("en");
    const translation = page.locator('.tr-translation[lang="en"]').first();
    await expect(translation).toBeVisible();
    await expect(translation.locator(".tr-translation-num")).toBeHidden();
    await expect(translation).not.toContainText("Hafs");
  });

  test("Translation-only hides editions and references, then restores Arabic preference", async ({ page }) => {
    await page.goto("/pages/1.html");
    const settings = page.locator("details[data-settings]");
    await settings.locator("summary").click();
    await page.locator('[data-riwaya-choice="warsh"]').click();
    await page.locator('[data-tr-mode-choice="only"]').click();
    await page.locator("[data-tr-lang-select]").selectOption("fr");
    await expect(page.locator("html")).toHaveAttribute("data-riwaya", "hafs");
    await expect(settings.locator("[data-riwaya-options]")).toBeHidden();
    const translation = page.locator('.tr-translation[lang="fr"]').first();
    await expect(translation).toBeVisible();
    await expect(translation.locator(".tr-translation-num")).toBeHidden();
    await expect(page.locator(".tr-fn-ref:visible")).toHaveCount(0);
    await page.locator('[data-tr-mode-choice="bilingual"]').click();
    await expect(page.locator("html")).toHaveAttribute("data-riwaya", "warsh");
    await expect(settings.locator("[data-riwaya-options]")).toBeVisible();
  });

  test("3. switches UI language AR -> FR -> EN and RTL <-> LTR", async ({ page }) => {
    const errors = trackErrors(page);

    await page.goto("/pages/1.html");
    const root = page.locator("html");
    const langSelect = page.locator("[data-lang-select]");

    await expect(root).toHaveAttribute("lang", "ar");
    await expect(root).toHaveAttribute("dir", "rtl");

    await langSelect.selectOption("fr");
    await expect(root).toHaveAttribute("lang", "fr");
    await expect(root).toHaveAttribute("dir", "ltr");

    await langSelect.selectOption("en");
    await expect(root).toHaveAttribute("lang", "en");
    await expect(root).toHaveAttribute("dir", "ltr");

    await langSelect.selectOption("ar");
    await expect(root).toHaveAttribute("lang", "ar");
    await expect(root).toHaveAttribute("dir", "rtl");

    expect(errors).toEqual([]);
  });

  test("4. searches a verse in sommaire.html and navigates to result", async ({ page }) => {
    const errors = trackErrors(page);

    await page.goto("/sommaire.html");
    const searchPanel = page.locator("details[data-verse-search-section]");
    await expect(searchPanel).toBeVisible();
    await searchPanel.locator("summary").click();

    const searchInput = page.locator("[data-verse-search-input]");
    await searchInput.fill("اقرا باسم ربك");

    const firstResult = page.locator("[data-verse-search-results] a").first();
    await expect(firstResult).toBeVisible();
    await firstResult.click();

    await expect(page).toHaveURL(/#s1-v1$/);
    await expect(page.locator("#s1-v1")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("5. adds a verse to Khatma Bilan and persists across reload", async ({ page }) => {
    const errors = trackErrors(page);

    await page.goto("/pages/1.html");
    // Select verse 1 via its verse-number button
    await page.locator('button.verse-number[aria-controls="s1-v1"]').click();

    const bookmarkBtn = page.locator("[data-bookmark-verse]");
    await expect(bookmarkBtn).toBeVisible();
    await expect(bookmarkBtn).toHaveAttribute("aria-pressed", "false");
    await bookmarkBtn.click();
    await expect(bookmarkBtn).toHaveAttribute("aria-pressed", "true");

    // Verify persistence in localStorage
    const storedBefore = await page.evaluate(() =>
      Object.entries(localStorage).filter(([k]) => k.includes("khatma")),
    );
    expect(storedBefore.length).toBeGreaterThan(0);

    // Reload and verify the verse remains saved in Khatma
    await page.reload();
    await page.locator('button.verse-number[aria-controls="s1-v1"]').click();
    await expect(page.locator("[data-bookmark-verse]")).toHaveAttribute("aria-pressed", "true");
    expect(errors).toEqual([]);
  });

  test("6. opens and hydrates continuous scroll.html and mushaf.html readers with Fatiha & Khatm", async ({ page }) => {
    const errors = trackErrors(page);

    await page.goto("/scroll.html");
    await expect(page.locator("#fatiha-opening .fatiha-image")).toBeVisible();
    await expect(page.locator("article.leaf .aya").first()).toBeVisible();
    await expect(page.locator("#khatm-dua")).toBeAttached();

    await page.goto("/mushaf.html");
    await expect(page.locator("#fatiha-opening .fatiha-image")).toBeVisible();
    await page.locator("[data-mushaf-next]").click();
    await expect(page.locator("article.leaf .aya").first()).toBeVisible();

    await page.goto("/mushaf.html#khatm-dua");
    await expect(page.locator("#khatm-dua")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("7. omits Sunnah links, requests and pages from the public reader", async ({ page, request }) => {
    const errors = trackErrors(page);
    const unexpected = [];
    page.on("request", (req) => {
      const path = new URL(req.url()).pathname;
      if (/sunnah[./]|hadiths[-/]/i.test(path)) {
        unexpected.push(path);
      }
    });

    for (const route of ["/index.html", "/pages/1.html", "/sommaire.html"]) {
      const response = await page.goto(route);
      expect(response.ok()).toBe(true);
      await expect(page.locator('a[href*="sunnah.html"], [data-hadiths-manifest-src]')).toHaveCount(0);
    }
    const missingPage = await request.get("/sunnah.html");
    expect(missingPage.status()).toBe(404);
    expect(unexpected).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("8. mobile viewport shows bottom reading bar and stacks thematic titles above verses", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto("/pages/2.html");

    // Reveal bottom reading toolbar on mobile
    await page.evaluate(() => {
      document.documentElement.setAttribute("data-reader-toolbar-visible", "");
    });

    const pagination = page.locator(".reading > .pagination");
    const thematicToggle = pagination.locator("[data-thematic-toggle]");
    await expect
      .poll(async () => {
        const box = await pagination.boundingBox();
        return box ? box.y + box.height : Number.POSITIVE_INFINITY;
      })
      .toBeLessThanOrEqual(844 - 60);

    // Enable thematic mode from the bottom reading toolbar
    await thematicToggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-thematic", "");

    // Verify thematic passage stacks title above verses instead of side margin
    const passage = page.locator(".thematic-passage").first();
    await expect(passage).toBeVisible();
    const display = await passage.evaluate((el) => getComputedStyle(el).display);
    expect(display).toBe("block");

    const railBox = await passage.locator(".thematic-rail").boundingBox();
    const textBox = await passage.locator(".thematic-text").boundingBox();
    expect(railBox).not.toBeNull();
    expect(textBox).not.toBeNull();
    expect(railBox.y + railBox.height).toBeLessThanOrEqual(textBox.y + 4);

    expect(errors).toEqual([]);
  });

  test("9. adapts cover page and Kufic Fatiha for desktop while preserving mobile layout", async ({ page }) => {
    const errors = trackErrors(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/index.html");
    await expect(page.locator(".cover-desktop-intro")).toBeVisible();
    const coverFrame = await page.locator(".cover-frame").boundingBox();
    const coverPanel = await page.locator(".cover-panel").boundingBox();
    expect(coverFrame).not.toBeNull();
    expect(coverPanel).not.toBeNull();
    expect(Math.abs(coverFrame.x - coverPanel.x)).toBeGreaterThan(150);

    await page.goto("/fatiha.html");
    const fatihaBox = await page.locator(".fatiha-image").boundingBox();
    expect(fatihaBox).not.toBeNull();
    expect(fatihaBox.width).toBeGreaterThan(550);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/index.html");
    await expect(page.locator(".cover-desktop-intro")).toBeHidden();
    await expect(page.locator(".cover-image")).toBeVisible();

    await page.goto("/fatiha.html");
    await expect(page.locator(".fatiha-image")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("10. displays introduction in sommaire.html and switches AR <-> FR <-> EN", async ({ page }) => {
    const errors = trackErrors(page);

    await page.goto("/sommaire.html");
    const intro = page.locator("details#introduction");
    await expect(intro).toBeVisible();
    await intro.locator("summary").click();
    await expect(intro).toHaveAttribute("open", "");

    const arIntro = intro.locator('[data-intro-lang="ar"]');
    const frIntro = intro.locator('[data-intro-lang="fr"]');
    const enIntro = intro.locator('[data-intro-lang="en"]');

    await expect(arIntro).toBeVisible();
    await expect(frIntro).toBeHidden();
    await expect(enIntro).toBeHidden();

    const langSelect = page.locator("[data-lang-select]");
    await langSelect.selectOption("fr");
    await expect(arIntro).toBeHidden();
    await expect(frIntro).toBeVisible();
    await expect(enIntro).toBeHidden();

    await langSelect.selectOption("en");
    await expect(arIntro).toBeHidden();
    await expect(frIntro).toBeHidden();
    await expect(enIntro).toBeVisible();

    await langSelect.selectOption("ar");
    await expect(arIntro).toBeVisible();
    await expect(frIntro).toBeHidden();
    await expect(enIntro).toBeHidden();

    expect(errors).toEqual([]);
  });

  test("11. enforces uniform 1.5px Heroicons, 24px Tab Bar outline->filled active switch, and 20px card icons", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/sommaire.html");

    const indexTrigger = page.locator('.reader-menu > a.menu-trigger[aria-current="page"]');
    const settingsSummary = page.locator(".reader-menu > details[data-settings] > summary.menu-trigger");
    const shareSummary = page.locator(".reader-menu > details[data-share] > summary.menu-trigger");
    const moreSummary = page.locator(".reader-menu > details[data-more] > summary.menu-trigger");

    // Active tab (index) shows filled variant; inactive tabs show outline variant
    await expect(indexTrigger.locator(".icon-filled")).toBeVisible();
    await expect(indexTrigger.locator(".icon-outline")).toBeHidden();
    for (const inactive of [settingsSummary, shareSummary, moreSummary]) {
      await expect(inactive.locator(".icon-outline")).toBeVisible();
      await expect(inactive.locator(".icon-filled")).toBeHidden();
      await expect(inactive.locator(".icon-outline")).toHaveAttribute("stroke-width", "1.5");
    }

    // All Tab Bar icons are strictly 24x24px
    for (const trigger of [indexTrigger, settingsSummary, shareSummary, moreSummary]) {
      const box = await trigger.locator("[data-icon]").boundingBox();
      expect(box).not.toBeNull();
      expect(Math.round(box.width)).toBe(24);
      expect(Math.round(box.height)).toBe(24);
    }

    // Opening settings switches settings to filled + accent color, and index back to outline
    await settingsSummary.click();
    await expect(settingsSummary.locator(".icon-filled")).toBeVisible();
    await expect(settingsSummary.locator(".icon-outline")).toBeHidden();
    await expect(indexTrigger.locator(".icon-outline")).toBeVisible();
    await expect(indexTrigger.locator(".icon-filled")).toBeHidden();

    // Panel / card icons are strictly 20x20px with 1.5px stroke
    const themeCardIcon = page.locator('.theme-sample [data-icon="light"]').first();
    const themeBox = await themeCardIcon.boundingBox();
    expect(themeBox).not.toBeNull();
    expect(Math.round(themeBox.width)).toBe(20);
    expect(Math.round(themeBox.height)).toBe(20);
    await expect(themeCardIcon.locator("svg")).toHaveAttribute("stroke-width", "1.5");

    const legendIcon = page.locator('.settings-panel legend [data-icon="riwaya"]');
    const legendBox = await legendIcon.boundingBox();
    expect(legendBox).not.toBeNull();
    expect(Math.round(legendBox.width)).toBe(20);
    expect(Math.round(legendBox.height)).toBe(20);

    expect(errors).toEqual([]);
  });

  test("12. harmonizes Meccan/Medinan color code, surah revelation ranks, and explicit Khatma progress", async ({ page }) => {
    const errors = trackErrors(page);

    await page.goto("/sommaire.html");
    await page.locator("[data-lang-select]").selectOption("fr");

    // Surah cards systematically show revelation rank alongside Mushaf number
    const firstSura = page.locator("[data-sura-list] > li").first();
    await expect(firstSura.locator(".sura-item-meta")).toContainText("Révélation n°1 / 114");
    await expect(firstSura.locator(".sura-item-meta")).toContainText("Mushaf n°96");

    // Explicit Khatma progress headline with temporal context
    const headline = page.locator("[data-khatma-progress-headline]");
    await expect(headline).toContainText("0/114 sourates révélées lues");
    await expect(headline).toContainText("session");

    // Strict identical Meccan & Medinan colors on Sommaire
    const sommaireMakkiColor = await page
      .locator('[data-sura-list] .period-badge[data-period="makki"]')
      .first()
      .evaluate((el) => getComputedStyle(el).color);
    const sommaireMadaniColor = await page
      .locator('[data-sura-list] .period-badge[data-period="madani"]')
      .first()
      .evaluate((el) => getComputedStyle(el).color);
    expect(sommaireMakkiColor).not.toBe(sommaireMadaniColor);

    // Verify identical Meccan color in Reader (page 1 = Al-Alaq, Meccan)
    await page.goto("/pages/1.html");
    const readerMakkiColor = await page
      .locator('.sura-medallion[data-period="makki"] .sura-medallion-label')
      .first()
      .evaluate((el) => getComputedStyle(el).color);
    expect(readerMakkiColor).toBe(sommaireMakkiColor);

    // Verify identical Medinan color in Reader (page 293 = Al-Baqara, Medinan)
    await page.goto("/pages/293.html");
    const readerMadaniColor = await page
      .locator('.sura-medallion[data-period="madani"] .sura-medallion-label')
      .first()
      .evaluate((el) => getComputedStyle(el).color);
    expect(readerMadaniColor).toBe(sommaireMadaniColor);

    expect(errors).toEqual([]);
  });
});
