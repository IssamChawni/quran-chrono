import { MAKKI_END_YEAR } from "./config.js";
import { formatRevelationPeriod, isLtrUi } from "./i18n.js";
import { populateTajweed } from "./tajweed.js";
import { dom } from "./dom.js";
import {
  appendEditorialFragment,
  buildDivisionNode,
  buildRevelationLabelNode,
  editorialMarkClass,
} from "./editorial.js";
import { currentUiLang, formatDivision, formatDivisionUi, trStr } from "./i18n.js";
import { trData } from "./translations.js";

function buildLeafElement(leafData, easyMode, bookmarkedIds) {
  const article = document.createElement("article");
  article.dir = "rtl";
  article.lang = "ar";
  const opens = Boolean(leafData.o);
  const firstSec = leafData.sec[0];
  const lastSec = leafData.sec[leafData.sec.length - 1];
  const continuesTop = Boolean(firstSec && firstSec.v.length && firstSec.v[0].v > 1);
  const continuesBottom = Boolean(lastSec && lastSec.v.length && lastSec.vc && lastSec.v[lastSec.v.length - 1].v < lastSec.vc);
  const hasThemes = leafData.sec.some(sec => sec.v.some(v => Boolean(v.th)));
  const hasSajda = leafData.sec.some(sec => sec.v.some(v => (v.d || []).some(d => d[0] === "sajda")));
  article.className =
    `leaf${opens ? "" : " leaf-continuation"}${hasThemes ? " leaf-with-themes" : ""}${hasSajda ? " leaf-with-sajda" : ""}`
    + `${continuesTop ? " leaf-wall-continues-top" : ""}${continuesBottom ? " leaf-wall-continues-bottom" : ""}`;
  article.dataset.thomon = String(leafData.n);
  article.dataset.sura = leafData.s || "";
  if (firstSec?.i) article.dataset.suraOrder = String(firstSec.i);
  if (leafData.y) article.dataset.revelationYear = String(leafData.y);
  if (leafData.h) article.dataset.hizb = leafData.h;
  if (leafData.dv) article.dataset.division = leafData.dv;
  if (Array.isArray(leafData.trc) && leafData.trc.length) {
    article.dataset.trChunks = leafData.trc.join(",");
  }
  article.setAttribute("aria-labelledby", `page-title-${leafData.n}`);

  // Revelation progress bar (hidden by CSS on continuation leaves).
  const prog = document.createElement("div");
  prog.className = "revelation-progress";
  prog.setAttribute("data-revelation-progress", "");
  prog.dataset.year = String(leafData.y);
  prog.setAttribute("role", "progressbar");
  prog.setAttribute("aria-label", "تقدير زمن نزول السورة");
  prog.setAttribute("aria-valuemin", "0");
  prog.setAttribute("aria-valuemax", "23");
  prog.setAttribute("aria-valuenow", String(leafData.y));
  const leafPeriod = formatRevelationPeriod(leafData.y);
  prog.setAttribute(
    "aria-valuetext",
    leafData.y > MAKKI_END_YEAR
      ? `مدنية · نحو السنة ${leafData.y} من 23 (${leafData.y - MAKKI_END_YEAR} هـ)`
      : `مكية · نحو السنة ${leafData.y} من 23`
  );
  const caption = document.createElement("div");
  caption.className = "revelation-progress-caption";
  const capLabel = document.createElement("span");
  const prefixSpan = document.createElement("span");
  prefixSpan.setAttribute("data-rev-prefix", "");
  prefixSpan.textContent = trStr("تقدير نزول السورة", "Révélation estimée", "Estimated revelation");
  const periodKey = leafData.y > MAKKI_END_YEAR ? "madani" : "makki";
  const periodSpan = document.createElement("span");
  periodSpan.className = `period-badge period-badge-${periodKey}`;
  periodSpan.dataset.period = periodKey;
  periodSpan.setAttribute("data-revelation-period", "");
  periodSpan.textContent = leafPeriod;
  const infoLink = document.createElement("a");
  infoLink.className = "revelation-info";
  infoLink.setAttribute("data-rev-info", "");
  infoLink.href = "sommaire.html#revelation-years";
  infoLink.setAttribute(
    "aria-label",
    trStr("توضيح تقدير سنوات النزول", "Explication de la chronologie de révélation", "Explanation of revelation chronology")
  );
  infoLink.textContent = isLtrUi() ? "?" : "؟";
  capLabel.append(prefixSpan, " ", periodSpan, " ", infoLink);
  const capVal = document.createElement("bdi");
  capVal.dir = "ltr";
  capVal.textContent = `~${leafData.y} / 23`;
  caption.append(capLabel, capVal);
  const track = document.createElement("div");
  track.className = "revelation-progress-track";
  prog.append(caption, track);
  article.append(prog);

  // Leaf heading.
  if (opens) {
    article.append(
      buildSuraCartoucheHeader("h2", leafData.s, leafData.y, leafData.vc, `page-title-${leafData.n}`, "leaf-heading revelation-heading sura-cartouche")
    );
  } else {
    const header = document.createElement("header");
    header.className = "leaf-heading";
    const h2 = document.createElement("h2");
    h2.className = "leaf-title";
    h2.id = `page-title-${leafData.n}`;
    h2.textContent = `سورة ${leafData.s}`;
    header.append(h2);
    article.append(header);
  }

  // Sections.
  for (const sec of leafData.sec) {
    const section = document.createElement("section");
    const firstV = sec.v.length ? sec.v[0].v : 0;
    const lastV = sec.v.length ? sec.v[sec.v.length - 1].v : 0;
    const opensHere = firstV === 1;
    const closesHere = Boolean(sec.vc) && lastV === sec.vc;
    section.className = "sura sura-wall"
      + (opensHere ? " sura-opens" : "")
      + (closesHere ? " sura-closes" : "")
      + (!opensHere && !closesHere ? " sura-mid" : "");
    section.dataset.revelationOrder = String(sec.i);
    section.dataset.revelationYear = String(sec.y);
    section.setAttribute("aria-label", `سورة ${sec.s}`);
    if (sec.om) {
      section.append(
        buildSuraCartoucheHeader("h3", sec.s, sec.y, sec.vc, "", "sura-heading revelation-heading sura-cartouche")
      );
    } else {
      const h3 = document.createElement("h3");
      h3.className = "sura-title";
      h3.textContent = `سورة ${sec.s}`;
      section.append(h3);
    }

    let paragraph = [];
    let passageLabels = [];
    let passageBasmala = null;

    const flushParagraph = () => {
      if (!paragraph.length) return;
      section.append(buildPassageNode(paragraph, passageLabels, passageBasmala, easyMode));
      paragraph = [];
    };

    for (const v of sec.v) {
      const labels = v.d || [];
      const basmala = v.b || null;
      if (paragraph.length && (labels.length || basmala)) flushParagraph();
      if (!paragraph.length) {
        passageLabels = labels;
        passageBasmala = basmala;
      }
      paragraph.push({ sec, v, bookmarked: bookmarkedIds.has(`s${sec.i}-v${v.v}`) });
    }
    flushParagraph();
    if (closesHere) {
      const seal = document.createElement("p");
      seal.className = "sura-close-seal";
      seal.dataset.suraClose = sec.s;
      seal.setAttribute("aria-hidden", "true");
      const d1 = document.createElement("span");
      d1.className = "sura-close-diamond";
      d1.textContent = "◆";
      const lbl = document.createElement("span");
      lbl.className = "sura-close-label";
      lbl.textContent = `تمّت سورة ${sec.s}`;
      const d2 = document.createElement("span");
      d2.className = "sura-close-diamond";
      d2.textContent = "◆";
      seal.append(d1, lbl, d2);
      section.append(seal);
    }
    article.append(section);
  }

  const folio = document.createElement("p");
  folio.className = "folio";
  const fl1 = document.createElement("span");
  fl1.className = "folio-flourish";
  fl1.setAttribute("aria-hidden", "true");
  const fnum = document.createElement("bdi");
  fnum.className = "folio-number";
  fnum.textContent = String(leafData.n);
  const fl2 = document.createElement("span");
  fl2.className = "folio-flourish";
  fl2.setAttribute("aria-hidden", "true");
  folio.append(fl1, fnum, fl2);
  article.append(folio);

  populateTajweed(article);
  return article;
}

function buildSuraCartoucheHeader(tagName, suraName, year, verseCount, titleId, headerClass) {
  const header = document.createElement("header");
  header.className = headerClass;
  const bar = document.createElement("div");
  bar.className = "sura-cartouche-bar";

  const makeMedallion = (labelText, valueText, isLtr = false, period = "") => {
    const wrap = document.createElement("span");
    wrap.className = "sura-medallion";
    if (period) wrap.dataset.period = period;
    const lbl = document.createElement("span");
    lbl.className = "sura-medallion-label";
    lbl.textContent = labelText;
    const val = document.createElement("bdi");
    val.className = "sura-medallion-val";
    if (isLtr) val.dir = "ltr";
    val.textContent = valueText;
    wrap.append(lbl, val);
    return wrap;
  };

  const isMadani = Number(year) > MAKKI_END_YEAR;
  const heading = document.createElement(tagName);
  heading.className = tagName === "h2" ? "leaf-title" : "sura-title";
  if (titleId) heading.id = titleId;
  heading.textContent = `سورة ${suraName}`;

  bar.append(
    makeMedallion("آياتها", String(verseCount || "")),
    heading,
    makeMedallion(
      isMadani ? "مدنية" : "مكية",
      isMadani ? `${Number(year) - MAKKI_END_YEAR} هـ` : `~${year}`,
      true,
      isMadani ? "madani" : "makki"
    )
  );
  const ctxDet = document.createElement("details");
  ctxDet.className = "sura-context";
  ctxDet.dataset.suraContext = suraName;
  ctxDet.hidden = true;
  const ctxSum = document.createElement("summary");
  ctxSum.dataset.i18n = "sura_context_btn";
  ctxSum.textContent = trStr(
    "سياق النزول والسيرة",
    "Contexte historique (Sîra)",
    "Historical context (Sirah)"
  );
  const ctxBody = document.createElement("p");
  ctxBody.className = "sura-context-body";
  ctxBody.setAttribute("data-sura-context-body", "");
  ctxDet.append(ctxSum, ctxBody);
  header.append(bar, buildRevelationLabelNode(year), ctxDet);
  return header;
}


function buildVerseFragment(item, easyMode) {
  const { sec, v, bookmarked } = item;
  const anchor = `s${sec.i}-v${v.v}`;
  const frag = document.createDocumentFragment();
  const aya = document.createElement("span");
  aya.className = v.par ? "aya aya-parenthetical" : "aya";
  aya.id = anchor;
  aya.dataset.sura = sec.s;
  aya.dataset.ayah = String(v.v);
  aya.dataset.warsh = JSON.stringify(v.w);
  if (v.wi) aya.dataset.warshIns = JSON.stringify(v.wi);
  if (v.rp) aya.dataset.revPage = String(v.rp);

  if (easyMode) {
    const edText = v.e !== undefined ? v.e : v.t;
    const edSpan = document.createElement("span");
    edSpan.className = "reading-edition";
    appendEditorialFragment(edSpan, edText, v.ins, v.etj || "");
    aya.append(edSpan);
  } else {
    const orig = document.createElement("span");
    orig.className = "reading-original";
    if (v.tj) orig.dataset.tajweed = v.tj;
    orig.textContent = v.t;
    aya.append(orig);
  }

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "verse-number";
  btn.setAttribute("aria-pressed", "false");
  btn.setAttribute("aria-controls", anchor);
  btn.setAttribute("aria-label", `تمييز الآية ${v.v} من سورة ${sec.s}`);
  if (bookmarked) btn.setAttribute("data-bookmarked", "");
  const bdi = document.createElement("bdi");
  bdi.textContent = String(v.v);
  btn.append(bdi);

  if (easyMode && v.li) {
    const itemWrap = document.createElement("span");
    itemWrap.className = "editorial-item editorial-list-item";
    itemWrap.append(aya, btn);
    frag.append(itemWrap);
  } else {
    frag.append(aya, btn);
  }
  if (easyMode && v.p) {
    const para = document.createElement("span");
    para.className = "editorial-paragraph";
    para.setAttribute("aria-hidden", "true");
    frag.append(para);
  } else if (easyMode && v.br) {
    const br = document.createElement("br");
    br.className = "editorial-break";
    frag.append(br);
  }
  return frag;
}

function buildPassageNode(paragraph, labels, basmala, easyMode) {
  const sharedRail = Boolean(labels.length && paragraph[0].v.th);
  const p = document.createElement("p");
  p.className = "verses";

  let idx = 0;
  let groupCount = 0;
  while (idx < paragraph.length) {
    const topic = paragraph[idx].v.th || null;
    const topicKey = topic ? `${topic[0]}|${topic[1]}` : "";
    const group = [];
    while (idx < paragraph.length) {
      const next = paragraph[idx].v.th || null;
      const nextKey = next ? `${next[0]}|${next[1]}` : "";
      if (nextKey !== topicKey) break;
      group.push(paragraph[idx]);
      idx += 1;
    }

    if (groupCount > 0) p.append(" ");
    if (topic) {
      const wrap = document.createElement("span");
      wrap.className = `thematic-passage thematic-${topic[0]}`;
      const rail = document.createElement("span");
      rail.className = "thematic-rail";
      if (sharedRail && groupCount === 0) {
        for (const [kind, label] of labels) rail.append(buildDivisionNode("span", kind, label));
      }
      const titleSpan = document.createElement("span");
      titleSpan.className = "thematic-title";
      const titleWords = topic[1].split(/\s+/);
      titleWords.forEach((word, wIdx) => {
        if (wIdx > 0) titleSpan.append(" ");
        const w = document.createElement("span");
        w.textContent = word;
        titleSpan.append(w);
      });
      rail.append(titleSpan);
      const textWrap = document.createElement("span");
      textWrap.className = "thematic-text";
      const easyHeading = document.createElement("span");
      easyHeading.className = "easy-topic-heading";
      easyHeading.setAttribute("aria-hidden", "true");
      easyHeading.textContent = topic[1];
      textWrap.append(easyHeading);
      group.forEach((item, gIdx) => {
        if (gIdx > 0) textWrap.append(" ");
        textWrap.append(buildVerseFragment(item, easyMode));
      });
      wrap.append(rail, textWrap);
      p.append(wrap);
    } else {
      group.forEach((item, gIdx) => {
        if (gIdx > 0) p.append(" ");
        p.append(buildVerseFragment(item, easyMode));
      });
    }
    groupCount += 1;
  }

  const contentWrap = document.createDocumentFragment();
  if (basmala) {
    const bp = document.createElement("p");
    bp.className = "basmala";
    const span = document.createElement("span");
    if (easyMode) {
      span.className = "reading-edition";
      if (basmala[3]) span.dataset.tajweed = basmala[3];
      span.textContent = basmala[1];
    } else {
      span.className = "reading-original";
      if (basmala[2]) span.dataset.tajweed = basmala[2];
      span.textContent = basmala[0];
    }
    bp.append(span);
    contentWrap.append(bp);
  }
  contentWrap.append(p);

  if (!labels.length) return contentWrap;
  const hasSajda = labels.some(([kind]) => kind === "sajda");
  const marked = document.createElement("div");
  marked.className = `marked-passage${sharedRail ? " shared-thematic-rail" : ""}${hasSajda ? " marked-sajda" : ""}`;
  const rail = document.createElement("div");
  rail.className = "division-rail";
  for (const [kind, label] of labels) rail.append(buildDivisionNode("p", kind, label));
  const bodyDiv = document.createElement("div");
  bodyDiv.append(contentWrap);
  marked.append(rail, bodyDiv);
  return marked;
}


export {
  buildLeafElement,
  buildSuraCartoucheHeader,
  buildVerseFragment,
  buildPassageNode,
};
