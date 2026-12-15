// Keep connected Arabic letters and their marks in the same inline element on older browsers.
const arabicLetter = /(?=\p{Script=Arabic})\p{L}/u;
const rightJoining = new Set("اأإآٱدذرزوؤءة");
const fallbackEntries = new WeakMap();

function paintTajweedFallback(element, intervals) {
  const text = element.textContent;
  const previous = fallbackEntries.get(element);
  if (previous?.text === text && previous.annotations === element.dataset.tajweed) return;
  const clusters = Array.from(text.matchAll(/\P{M}\p{M}*/gu));
  const segments = [];
  let start = 0;
  let previousBase = "";
  for (const cluster of clusters) {
    const base = Array.from(cluster[0])[0];
    const joins = arabicLetter.test(previousBase) && !rightJoining.has(previousBase) && arabicLetter.test(base);
    if (cluster.index > start && !joins) {
      segments.push([start, cluster.index]);
      start = cluster.index;
    }
    previousBase = base;
  }
  if (start < text.length) segments.push([start, text.length]);

  const runs = [];
  for (const [first, last] of segments) {
    const weights = new Map();
    for (const [a, b, group] of intervals) {
      const overlap = Math.min(last, b) - Math.max(first, a);
      if (overlap > 0) weights.set(group, (weights.get(group) || 0) + overlap);
    }
    let color = "", weight = 0;
    for (const [group, count] of weights) {
      if (count > weight) { color = group; weight = count; }
    }
    const lastRun = runs[runs.length - 1];
    if (lastRun?.color === color) lastRun.text += text.slice(first, last);
    else runs.push({ color, text: text.slice(first, last) });
  }
  const fragment = document.createDocumentFragment();
  for (const run of runs) {
    if (!run.color) fragment.append(run.text);
    else {
      const span = document.createElement("span");
      span.className = `tajweed-color-${run.color}`;
      span.textContent = run.text;
      fragment.append(span);
    }
  }
  element.replaceChildren(fragment);
  fallbackEntries.set(element, { text, annotations: element.dataset.tajweed });
}

export { paintTajweedFallback };
