import { DARK_PALETTE_KEY, RIWAYA_KEY, THEME_KEY } from "./config.js";
import { applyThemeToDocument } from "./dom.js";
import { initLanguageSwitcher } from "./i18n.js";
import { initOfflineDownload, initPwaInstall, initServiceWorker } from "./pwa.js";
import { initReader } from "./reader-core.js";
import { initSommaire } from "./sommaire.js";
import { getSetting, saveSetting } from "./state.js";

if (new URLSearchParams(location.search).get("riwaya") === "warsh") {
  saveSetting(RIWAYA_KEY, "warsh");
  const clean = new URL(location.href);
  clean.searchParams.delete("riwaya");
  try { history.replaceState(null, "", clean.href); } catch { /* Local file */ }
}
initLanguageSwitcher();
applyThemeToDocument(getSetting(THEME_KEY) || "auto", getSetting(DARK_PALETTE_KEY) || "nuit-bleue");
const swReady = initServiceWorker();
const main = document.querySelector("[data-reader]");
if (main) initReader(main);
else initSommaire();
initOfflineDownload(swReady);
initPwaInstall();
