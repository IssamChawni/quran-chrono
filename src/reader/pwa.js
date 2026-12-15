import { trStr } from "./i18n.js";

function initServiceWorker() {
  if (!("serviceWorker" in navigator) || window.location.protocol === "file:") return null;
  const root = document.documentElement.dataset.root || "";
  return navigator.serviceWorker.register(`${root}sw.js`).catch(() => null);
}


function initPwaInstall() {
  const btn = document.querySelector("[data-pwa-install]");
  const iosHint = document.querySelector("[data-pwa-ios-hint]");
  const isStandalone = window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (isStandalone) return;

  let deferredPrompt = null;
  if (btn) {
    window.addEventListener("beforeinstallprompt", event => {
      event.preventDefault();
      deferredPrompt = event;
      btn.hidden = false;
      const box = btn.closest("[data-offline-box]");
      if (box) box.hidden = false;
    });
    btn.addEventListener("click", async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try {
        await deferredPrompt.userChoice;
      } catch {
        // Ignore cancelled prompt errors.
      }
      deferredPrompt = null;
      btn.hidden = true;
    });
    window.addEventListener("appinstalled", () => {
      deferredPrompt = null;
      btn.hidden = true;
    });
  }

  if (iosHint && /iP(hone|ad|od)/i.test(navigator.userAgent)) {
    iosHint.hidden = false;
  }
}


function initOfflineDownload(swReady) {
  const box = document.querySelector("[data-offline-box]");
  const btn = document.querySelector("[data-offline-download]");
  const status = document.querySelector("[data-offline-status]");
  if (!box || !btn || !swReady) return;

  box.hidden = false;
  navigator.serviceWorker.addEventListener("message", event => {
    const msg = event.data;
    if (!msg) return;
    if (msg.type === "OFFLINE_PROGRESS") {
      if (status) {
        status.textContent = trStr(
          `جارٍ الحفظ (${msg.done} / ${msg.total})…`,
          `Téléchargement (${msg.done} / ${msg.total})…`,
          `Downloading (${msg.done} / ${msg.total})…`
        );
      }
    } else if (msg.type === "OFFLINE_DONE") {
      btn.disabled = false;
      btn.querySelector("span").textContent = trStr("جاهز للقراءة دون اتصال", "Prêt pour la lecture hors ligne", "Ready for offline reading");
      if (status) {
        status.textContent = trStr(
          "تم حفظ المصحف والترجمات والخطوط وفهرس البحث محليًا.",
          "Le Mushaf, les traductions, les polices et l’index sont enregistrés hors ligne.",
          "The Mushaf, translations, fonts, and search index are saved offline."
        );
      }
    } else if (msg.type === "OFFLINE_ERROR") {
      btn.disabled = false;
      if (status) {
        status.textContent = trStr(
          "تعذّر إكمال التنزيل، حاول مجددًا عند توفر الاتصال.",
          "Échec du téléchargement. Réessayez avec une connexion active.",
          "Download failed. Please retry when connected."
        );
      }
    }
  });

  btn.addEventListener("click", async () => {
    btn.disabled = true;
    if (status) status.textContent = trStr("جارٍ التحضير…", "Préparation…", "Preparing…");
    const reg = await swReady;
    const worker = reg?.active || navigator.serviceWorker.controller;
    if (!worker) {
      btn.disabled = false;
      if (status) {
        status.textContent = trStr(
          "أعد تحميل الصفحة لتفعيل وضع عدم الاتصال.",
          "Rechargez la page pour activer le mode hors ligne.",
          "Reload the page to enable offline mode."
        );
      }
      return;
    }
    worker.postMessage({ type: "CACHE_OFFLINE" });
  });
}


export { initServiceWorker, initPwaInstall, initOfflineDownload };
