import { lastVerseMarker } from "./tajweed.js";
import { currentUiLang, trStr } from "./i18n.js";
import { createOutlineIcon } from "./icons.js";
import { isWarsh } from "./riwaya.js";
import { trData } from "./translations.js";

export function createHashiya({ loadHadithManifest, loadSuraHadiths, preferredLang }) {
  let hashiyaBackdrop = null;
  let hashiyaAside = null;
  let hashiyaState = { sura: "", ayah: null, highOnly: false };

  function matchVerseInHadith(h, canon, ayah) {
    if (!ayah) return false;
    const allQ = (h.q ? [h.q] : []).concat(h.qa || []);
    for (const q of allQ) {
      if (q.s !== canon || !q.v) continue;
      const nums = (String(q.v).match(/\d+/g) || []).map(Number);
      if (nums.length === 1 && nums[0] === ayah) return true;
      if (nums.length >= 2) {
        const lo = Math.min(nums[0], nums[nums.length - 1]);
        const hi = Math.max(nums[0], nums[nums.length - 1]);
        if (ayah >= lo && ayah <= hi) return true;
      }
    }
    return false;
  }

  function ensureHashiyaShell() {
    if (hashiyaAside) return;
    hashiyaBackdrop = document.createElement("div");
    hashiyaBackdrop.className = "hashiya-backdrop";
    hashiyaBackdrop.hidden = true;
    hashiyaBackdrop.addEventListener("click", closeHashiya);

    hashiyaAside = document.createElement("aside");
    hashiyaAside.className = "hashiya-panel";
    hashiyaAside.setAttribute("role", "dialog");
    hashiyaAside.setAttribute("aria-modal", "false");
    hashiyaAside.hidden = true;

    document.body.appendChild(hashiyaBackdrop);
    document.body.appendChild(hashiyaAside);

    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && hashiyaAside && !hashiyaAside.hidden) closeHashiya();
    });
  }

  function closeHashiya() {
    if (!hashiyaAside) return;
    hashiyaAside.classList.remove("is-open");
    hashiyaBackdrop.classList.remove("is-open");
    setTimeout(() => {
      if (!hashiyaAside.classList.contains("is-open")) {
        hashiyaAside.hidden = true;
        hashiyaBackdrop.hidden = true;
      }
    }, 220);
  }

  function buildHashiyaCard(h, sourceMap) {
    const certLabels = {
      High: trStr("مؤرّخ بيقين", "Ancré (High)", "Anchored (High)"),
      Medium: trStr("مؤطّر زمنياً", "Encadré (Medium)", "Framed (Medium)"),
      Low: trStr("تقدير موضوعي", "Thématique (Low)", "Thematic (Low)"),
    };
    const card = document.createElement("article");
    card.className = "sura-hadith-item hashiya-card";

    const meta = document.createElement("div");
    meta.className = "sura-hadith-meta";
    const idSpan = document.createElement("span");
    idSpan.className = "sura-hadith-id";
    idSpan.textContent = `#${h.id}`;
    const certSpan = document.createElement("span");
    certSpan.className = `sura-hadith-cert sura-hadith-cert-${(h.cert || "low").toLowerCase()}`;
    certSpan.textContent = certLabels[h.cert] || h.cert;
    meta.appendChild(idSpan);
    meta.appendChild(certSpan);
    if (h.bb && h.bb.length === 2) {
      const bbSpan = document.createElement("span");
      bbSpan.className = "sura-hadith-bb";
      bbSpan.dir = "ltr";
      bbSpan.textContent = `${h.bb[0]} → ${h.bb[1]}`;
      meta.appendChild(bbSpan);
    }
    card.appendChild(meta);

    const p = document.createElement("p");
    p.className = "sura-hadith-text";
    p.lang = "ar";
    p.dir = "rtl";
    p.textContent = h.txt;
    card.appendChild(p);

    const foot = document.createElement("div");
    foot.className = "sura-hadith-foot";
    foot.lang = "ar";
    foot.dir = "rtl";
    foot.textContent = [h.narr, h.gr, h.tk].filter(Boolean).join(" · ");
    card.appendChild(foot);

    const audKeys = Object.keys(h.aud || {});
    if (h.rsn || audKeys.length) {
      const det = document.createElement("details");
      det.className = "hashiya-audit";
      const sum = document.createElement("summary");
      sum.textContent = trStr("المصادر الستة", "Audit des 6 sources", "6-source audit");
      det.appendChild(sum);
      if (h.rsn) {
        const rp = document.createElement("p");
        rp.className = "hashiya-audit-rsn";
        rp.lang = "fr";
        rp.dir = "ltr";
        rp.textContent = h.rsn;
        det.appendChild(rp);
      }
      if (audKeys.length) {
        const ul = document.createElement("ul");
        ul.className = "hashiya-audit-list";
        const ui = currentUiLang();
        for (const k of audKeys) {
          const li = document.createElement("li");
          const sMeta = sourceMap[k];
          const strong = document.createElement("strong");
          strong.textContent = `${sMeta ? (sMeta[ui] || sMeta.ar) : k}: `;
          const val = document.createElement("span");
          val.lang = "ar";
          val.dir = "auto";
          val.textContent = h.aud[k];
          li.appendChild(strong);
          li.appendChild(val);
          ul.appendChild(li);
        }
        det.appendChild(ul);
      }
      card.appendChild(det);
    }

    return card;
  }

  async function renderHashiya() {
    ensureHashiyaShell();
    const { sura, ayah, highOnly } = hashiyaState;
    const manifest = await loadHadithManifest();
    const sMeta = manifest?.suras?.[sura];
    if (!sMeta) return;

    const sourceMap = {};
    for (const cs of manifest.control_sources || []) sourceMap[cs.key] = cs;
    const prefix = document.documentElement.dataset.root || "";

    hashiyaAside.replaceChildren();

    const head = document.createElement("header");
    head.className = "hashiya-head";
    const titleWrap = document.createElement("div");
    titleWrap.className = "hashiya-title-wrap";
    const jewel = document.createElement("span");
    jewel.className = "hashiya-jewel";
    jewel.textContent = "◆";
    const h2 = document.createElement("h2");
    h2.className = "hashiya-title";
    h2.textContent = ayah
      ? trStr(`الحاشية الحية · سورة ${sura} (${ayah})`, `Hâshiya · ${sura} (v.${ayah})`, `Living Hashiya · ${sura} (v.${ayah})`)
      : trStr(`الحاشية الحية · سورة ${sura}`, `Hâshiya · Sourate ${sura}`, `Living Hashiya · Surah ${sura}`);
    if (ayah && isWarsh()) h2.textContent += trStr(" · حفص", " · Hafs", " · Hafs");
    titleWrap.appendChild(jewel);
    titleWrap.appendChild(h2);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "hashiya-close";
    closeBtn.setAttribute("aria-label", trStr("إغلاق", "Fermer", "Close"));
    const closeIcon = createOutlineIcon("close", "icon-svg");
    if (closeIcon) closeBtn.appendChild(closeIcon);
    closeBtn.addEventListener("click", closeHashiya);

    head.appendChild(titleWrap);
    head.appendChild(closeBtn);
    hashiyaAside.appendChild(head);

    const controls = document.createElement("div");
    controls.className = "hashiya-controls";
    const modeAll = document.createElement("button");
    modeAll.type = "button";
    modeAll.className = "hashiya-filter-btn";
    modeAll.setAttribute("aria-pressed", !highOnly ? "true" : "false");
    modeAll.textContent = trStr(`الكل (${sMeta.total})`, `Tous (${sMeta.total})`, `All (${sMeta.total})`);
    modeAll.addEventListener("click", () => { hashiyaState.highOnly = false; renderHashiya(); });

    const modeHigh = document.createElement("button");
    modeHigh.type = "button";
    modeHigh.className = "hashiya-filter-btn";
    modeHigh.setAttribute("aria-pressed", highOnly ? "true" : "false");
    modeHigh.textContent = trStr(`الأساسي فقط (${sMeta.high})`, `Essentiel (${sMeta.high})`, `Essential (${sMeta.high})`);
    modeHigh.addEventListener("click", () => { hashiyaState.highOnly = true; renderHashiya(); });

    controls.appendChild(modeAll);
    controls.appendChild(modeHigh);
    hashiyaAside.appendChild(controls);

    const body = document.createElement("div");
    body.className = "hashiya-body";
    body.textContent = trStr("جارٍ استحضار الأحاديث…", "Chargement des hadiths…", "Loading hadiths…");
    hashiyaAside.appendChild(body);

    const footer = document.createElement("footer");
    footer.className = "hashiya-foot";
    const moreLink = document.createElement("a");
    moreLink.className = "hashiya-braid-cta";
    moreLink.href = `${prefix}sunnah.html#sura-${sMeta.canonical}`;
    moreLink.textContent = trStr(
      "فتح التضفير الكامل في «ضفيرة الزمن» ←",
      "Ouvrir l'entrelacement complet dans la Tresse →",
      "Open full interweaving in the Time Braid →"
    );
    footer.appendChild(moreLink);
    hashiyaAside.appendChild(footer);

    hashiyaBackdrop.hidden = false;
    hashiyaAside.hidden = false;
    void hashiyaAside.offsetWidth;
    requestAnimationFrame(() => {
      hashiyaBackdrop.classList.add("is-open");
      hashiyaAside.classList.add("is-open");
    });

    const slice = await loadSuraHadiths(sMeta.file);
    body.replaceChildren();
    if (!slice) return;

    const filterCert = (arr) => (highOnly ? arr.filter(x => x.cert === "High") : arr);
    const directAll = filterCert(slice.direct || []);
    const eventAll = filterCert(slice.event || []);

    let shownIds = new Set();
    if (ayah) {
      const verseHits = directAll.filter(h => matchVerseInHadith(h, sMeta.canonical, ayah));
      if (verseHits.length) {
        const sec = document.createElement("section");
        sec.className = "hashiya-verse-focus";
        const lbl = document.createElement("p");
        lbl.className = "sura-hadiths-subhead hashiya-focus-head";
        lbl.textContent = trStr(
          `◆ في شأن الآية ${ayah} (${verseHits.length})`,
          `◆ À propos du verset ${ayah} (${verseHits.length})`,
          `◆ Regarding verse ${ayah} (${verseHits.length})`
        );
        sec.appendChild(lbl);
        for (const h of verseHits) {
          shownIds.add(h.id);
          sec.appendChild(buildHashiyaCard(h, sourceMap));
        }
        body.appendChild(sec);
      }
    }

    const otherDirect = directAll.filter(h => !shownIds.has(h.id));
    if (otherDirect.length) {
      const lbl = document.createElement("p");
      lbl.className = "sura-hadiths-subhead";
      lbl.textContent = trStr(
        `أحاديث التفسير وأسباب النزول (${otherDirect.length})`,
        `Tafsîr & Asbâb an-Nuzûl (${otherDirect.length})`,
        `Tafsir & Occasions of Revelation (${otherDirect.length})`
      );
      body.appendChild(lbl);
      for (const h of otherDirect) body.appendChild(buildHashiyaCard(h, sourceMap));
    }

    if (eventAll.length) {
      const lbl = document.createElement("p");
      lbl.className = "sura-hadiths-subhead";
      lbl.textContent = trStr(
        `في السياق النبوي نفسه (${eventAll.length})`,
        `Dans le même contexte Sîra (${eventAll.length})`,
        `In the same Sirah context (${eventAll.length})`
      );
      body.appendChild(lbl);
      for (const h of eventAll) body.appendChild(buildHashiyaCard(h, sourceMap));
    }

    if (!body.childNodes.length) {
      const empty = document.createElement("p");
      empty.className = "sura-hadiths-subhead";
      empty.textContent = trStr(
        "لا توجد أحاديث بهذا التصفية — اعرض «الكل».",
        "Aucun hadith à ce niveau — basculez sur « Tous ».",
        "No hadiths at this level — switch to All."
      );
      body.appendChild(empty);
    }
  }

  function openHashiya(sura, ayah = null) {
    hashiyaState = { sura, ayah, highOnly: false };
    renderHashiya();
  }

  async function attachPearls(scope) {
    if (!document.documentElement.dataset.hadithsManifestSrc) return;
    const manifest = await loadHadithManifest();
    if (!manifest?.suras) return;

    // 1. Gold pearl trigger beside each surah's Sira context header
    for (const det of scope.querySelectorAll("[data-sura-context]")) {
      const sura = det.dataset.suraContext;
      const sMeta = manifest.suras[sura];
      if (!sMeta || !sMeta.total) continue;
      const header = det.parentElement;
      if (!header) continue;
      let btn = header.querySelector("[data-hashiya-sura-btn]");
      if (!btn) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "hashiya-pearl-btn";
        btn.setAttribute("data-hashiya-sura-btn", sura);
        btn.addEventListener("click", () => openHashiya(sura, null));
        det.insertAdjacentElement("afterend", btn);
      }
      btn.textContent = trStr(
        `◆ الحاشية النبوية (${sMeta.total})`,
        `◆ Hâshiya Sunna (${sMeta.total})`,
        `◆ Sunnah Hashiya (${sMeta.total})`
      );
    }

    // 2. Delicate gold verse pearl (◆) on exact verses with direct Asbab/Tafsir hadiths
    // Hadith references, like translations, are indexed by the original Hafs anchor.
    for (const ayaEl of scope.querySelectorAll(".aya[data-warsh]")) {
      const sura = ayaEl.dataset.sura;
      const ayah = Number(ayaEl.id.split("-v")[1]);
      const sMeta = manifest.suras[sura];
      if (!sMeta?.verses?.includes(ayah)) continue;
      const anchorNode = lastVerseMarker(ayaEl);
      let pearl = ayaEl.parentElement.querySelector(`.verse-pearl[data-hafs-anchor="${ayaEl.id}"]`);
      if (!pearl) {
        pearl = document.createElement("button");
        pearl.type = "button";
        pearl.className = "verse-pearl";
        pearl.dataset.hafsAnchor = ayaEl.id;
        pearl.textContent = "◆";
        pearl.addEventListener("click", (ev) => {
          ev.stopPropagation();
          ev.preventDefault();
          openHashiya(sura, ayah);
        });
        anchorNode.insertAdjacentElement("afterend", pearl);
      }
      const edition = isWarsh() ? trStr(" · حفص", " · Hafs", " · Hafs") : "";
      pearl.setAttribute("aria-label", trStr(`أحاديث مرتبطة بالآية ${ayah}`, `Hadiths liés au verset ${ayah}`, `Hadiths linked to verse ${ayah}`) + edition);
      pearl.title = trStr(`حاشية السنة للآية ${ayah}`, `Hâshiya Sunna (v.${ayah})`, `Sunnah Hashiya (v.${ayah})`) + edition;
    }
  }

  return { openHashiya, attachPearls };
}
