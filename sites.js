"use strict";

// Helpers shared by background.js and options.js.
// A site is stored as "domain" or "domain/path".

// Accepts "site.com", "https://www.site.com/orders", "*://*.site.com/*".
// Returns the form to store, or null if the address is not valid.
function normalizeSite(text) {
  const clean = text.trim()
    .replace(/^(\*|https?):\/\//i, "")
    .replace(/^\*\./, "")
    .replace(/\*$/, "");
  if (!clean || /[*\s]|:\/\//.test(clean)) return null;

  let url;
  try {
    url = new URL(`http://${clean}`);
  } catch {
    return null;
  }
  const host = url.hostname;
  if (host !== "localhost" && !/^[a-z0-9_-]+(\.[a-z0-9_-]+)+$/.test(host)) return null;
  return host + (url.pathname === "/" ? "" : url.pathname);
}

function splitSite(site) {
  const i = site.indexOf("/");
  const host = i < 0 ? site : site.slice(0, i);
  const path = i < 0 ? "/" : site.slice(i);
  // localhost and IP addresses have no subdomains
  const noSubdomains = host === "localhost" || /^[\d.]+$/.test(host);
  return { base: `*://${noSubdomains ? "" : "*."}${host}`, path };
}

// Where to inject the content script
function siteMatchPattern(site) {
  const { base, path } = splitSite(site);
  return `${base}${path}*`;
}

// Permission to request: Firefox grants them per domain, not per path
function sitePermission(site) {
  return { origins: [`${splitSite(site).base}/*`] };
}

// Loads the saved sites, moving them from the old "siti" key (up to 1.2.1)
async function loadSites() {
  const { sites, siti } = await browser.storage.local.get(["sites", "siti"]);
  if (sites) return sites;
  if (!siti) return [];
  await browser.storage.local.set({ sites: siti });
  await browser.storage.local.remove("siti");
  return siti;
}
