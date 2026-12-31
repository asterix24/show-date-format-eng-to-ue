"use strict";

(() => {
  // ---- Settings ----
  const CONVERT_TIMES = true; // 3:45 PM -> 15:45

  const MONTHS = {
    january: "gennaio", february: "febbraio", march: "marzo", april: "aprile",
    may: "maggio", june: "giugno", july: "luglio", august: "agosto",
    september: "settembre", october: "ottobre", november: "novembre", december: "dicembre",
    jan: "gen", feb: "feb", mar: "mar", apr: "apr", jun: "giu", jul: "lug",
    aug: "ago", sep: "set", sept: "set", oct: "ott", nov: "nov", dec: "dic"
  };
  const WEEKDAYS = {
    monday: "lunedì", tuesday: "martedì", wednesday: "mercoledì", thursday: "giovedì",
    friday: "venerdì", saturday: "sabato", sunday: "domenica",
    mon: "lun", tue: "mar", tues: "mar", wed: "mer", thu: "gio", thur: "gio",
    thurs: "gio", fri: "ven", sat: "sab", sun: "dom"
  };

  // Longer words go first: "september" before "sep"
  const alternatives = (o) => Object.keys(o).sort((a, b) => b.length - a.length).join("|");

  // 12/31/2026, 12/31/26, 12-31-2026
  const RE_NUMERIC =
    /(?<![\w\/.-])(\d{1,2})(?:\/(\d{1,2})\/(\d{4}|\d{2})|-(\d{1,2})-(\d{4}))(?![\w\/-])/g;

  // Thursday, December 31, 2026 / Dec 31, 2026 / Thu, Dec 31
  const RE_TEXTUAL = new RegExp(
    `\\b(?:(${alternatives(WEEKDAYS)})\\.?,?\\s+)?(${alternatives(MONTHS)})\\.?\\s+` +
    `(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4})\\b)?`, "gi");

  // 3:45 PM, 3 p.m.
  const RE_TIME =
    /(?<![\w:.,\/])(1[0-2]|0?[1-9])(?::([0-5]\d)(:[0-5]\d)?)?\s*(?:([ap])m\b|([ap])\.m\.)(?!\/)/gi;

  const pad2 = (n) => String(n).padStart(2, "0");

  // ---- Does the page use month/day or day/month? ----
  // 12/31 can only be US, 31/12 only European; 03/04 is ambiguous.
  let usHints = 0;
  let euHints = 0;

  function collectHints(text) {
    for (const m of text.matchAll(RE_NUMERIC)) {
      const a = Number(m[1]);
      const b = Number(m[2] ?? m[4]);
      if (a >= 1 && a <= 12 && b > 12 && b <= 31) usHints++;
      else if (a > 12 && a <= 31 && b >= 1 && b <= 12) euHints++;
    }
  }

  function ambiguousAreUs() {
    if (usHints !== euHints) return usHints > euHints;
    // No hints: go by the language the page declares
    const lang = (document.documentElement.lang || "").toLowerCase().replace("_", "-");
    return lang === "en" || lang === "en-us";
  }

  // ---- Text conversion ----
  function convert(text) {
    let r = text.replace(RE_NUMERIC, (whole, a, b1, y1, b2, y2) => {
      const month = Number(a);
      const day = Number(b1 ?? b2);
      if (month < 1 || month > 12 || day < 1 || day > 31) return whole;
      if (day <= 12 && !ambiguousAreUs()) return whole;
      return `${pad2(day)}/${pad2(month)}/${y1 ?? y2}`;
    });

    r = r.replace(RE_TEXTUAL, (whole, weekday, month, day, year) => {
      const d = Number(day);
      // Without a year or a weekday it might not be a date
      if (d < 1 || d > 31 || (!weekday && !year)) return whole;
      return [weekday && WEEKDAYS[weekday.toLowerCase()], d, MONTHS[month.toLowerCase()], year]
        .filter(Boolean).join(" ");
    });

    if (CONVERT_TIMES) {
      r = r.replace(RE_TIME, (whole, h, min = "00", sec = "", p1, p2) => {
        const pm = (p1 ?? p2).toLowerCase() === "p";
        return `${pad2((Number(h) % 12) + (pm ? 12 : 0))}:${min}${sec}`;
      });
    }
    return r;
  }

  // ---- Applying it to the page ----
  const EXCLUDED =
    "script, style, noscript, textarea, code, pre, [contenteditable]:not([contenteditable='false'])";

  // Remembers text already handled, so the same date is never swapped twice
  const handled = new WeakMap();

  function textNodes(root) {
    if (root.nodeType === Node.TEXT_NODE) return [root];
    if (root.nodeType !== Node.ELEMENT_NODE) return [];
    const nodes = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) nodes.push(w.currentNode);
    return nodes;
  }

  function process(roots) {
    const nodes = [...new Set(roots.flatMap(textNodes))].filter((n) =>
      /\d/.test(n.nodeValue) &&
      handled.get(n) !== n.nodeValue &&
      n.parentElement && !n.parentElement.closest(EXCLUDED));

    for (const n of nodes) collectHints(n.nodeValue);
    for (const n of nodes) {
      const updated = convert(n.nodeValue);
      handled.set(n, updated);
      if (updated !== n.nodeValue) n.nodeValue = updated;
    }
  }

  if (!document.body) return;
  process([document.body]);

  // Content loaded or changed after the page opened
  new MutationObserver((mutations) => {
    process(mutations.flatMap((m) =>
      m.type === "characterData" ? [m.target] : [...m.addedNodes]));
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
})();
