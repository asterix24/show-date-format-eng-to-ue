"use strict";

const SCRIPT_ID = "italian-dates";

// Inject content.js only on saved sites whose permission has been granted
async function updateScript() {
  const sites = await loadSites();
  const matches = [];
  for (const site of sites) {
    if (await browser.permissions.contains(sitePermission(site))) matches.push(siteMatchPattern(site));
  }

  // Remove every registered script, including the one with the old id
  // ("date-italiane"), so pages never get converted twice
  const registered = await browser.scripting.getRegisteredContentScripts();
  if (registered.length) {
    await browser.scripting.unregisterContentScripts({ ids: registered.map((s) => s.id) });
  }
  if (matches.length) {
    await browser.scripting.registerContentScripts([{
      id: SCRIPT_ID,
      matches,
      js: ["content.js"],
      runAt: "document_end",
      allFrames: true
    }]);
  }
}

// One update at a time, even when several events arrive together
let queue = Promise.resolve();
function enqueue() {
  queue = queue.then(updateScript).catch(console.error);
  return queue;
}

browser.runtime.onInstalled.addListener(enqueue);
browser.runtime.onStartup.addListener(enqueue);
browser.permissions.onAdded.addListener(enqueue);
browser.permissions.onRemoved.addListener(enqueue);
browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.sites) return enqueue();
});

browser.action.onClicked.addListener(() => browser.runtime.openOptionsPage());
