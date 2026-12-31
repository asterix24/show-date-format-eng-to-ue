"use strict";

const $ = (id) => document.getElementById(id);
let sites = [];
let editing = null; // the site being edited, if any

function showMessage(text, isError = false) {
  $("message").textContent = text;
  $("message").classList.toggle("error", isError);
}

function makeButton(text, site, action) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.setAttribute("aria-label", `${text} ${site}`);
  b.addEventListener("click", action);
  return b;
}

async function render() {
  const listed = [...sites];
  const granted = await Promise.all(
    listed.map((s) => browser.permissions.contains(sitePermission(s))));

  $("list").replaceChildren(...listed.map((site, i) => {
    const li = document.createElement("li");
    const name = document.createElement("span");
    name.className = "site";
    name.textContent = site;
    li.append(name);
    if (!granted[i]) {
      const warning = document.createElement("span");
      warning.className = "missing";
      warning.textContent = "Non attivo: manca il permesso";
      name.append(warning);
      li.append(makeButton("Consenti", site, () => grant(site)));
    }
    li.append(
      makeButton("Modifica", site, () => startEditing(site)),
      makeButton("Elimina", site, () => remove(site)));
    return li;
  }));
  $("empty").hidden = listed.length > 0;
}

function startEditing(site) {
  editing = site;
  $("label").textContent = `Modifica ${site}`;
  $("save").textContent = "Salva";
  $("cancel").hidden = false;
  $("address").value = site;
  $("address").focus();
  showMessage("");
}

function stopEditing() {
  editing = null;
  $("label").textContent = "Aggiungi un sito";
  $("save").textContent = "Aggiungi";
  $("cancel").hidden = true;
  $("address").value = "";
}

async function saveSites(updated) {
  await browser.storage.local.set({ sites: updated });
  sites = updated;
}

// Drops a site's permission, unless another site in the list still uses it
async function releasePermission(site) {
  const permission = sitePermission(site);
  if (sites.some((s) => sitePermission(s).origins[0] === permission.origins[0])) return;
  await browser.permissions.remove(permission);
}

async function grant(site) {
  const ok = await browser.permissions.request(sitePermission(site));
  showMessage(ok ? `${site} è attivo. Ricarica le sue pagine già aperte.`
                 : `Permesso non concesso per ${site}.`, !ok);
  await render();
}

async function remove(site) {
  if (editing === site) stopEditing();
  await saveSites(sites.filter((s) => s !== site));
  await releasePermission(site);
  showMessage(`${site} eliminato.`);
  await render();
}

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const added = normalizeSite($("address").value);
  const previous = editing;
  if (!added) return showMessage("Indirizzo non valido. Scrivi per esempio sito.com.", true);
  if (added !== previous && sites.includes(added)) {
    return showMessage(`${added} è già nell'elenco.`, true);
  }

  // Must be called before any await: Firefox accepts the request
  // only as a direct response to a click or Enter.
  const ok = await browser.permissions.request(sitePermission(added));
  if (!ok) return showMessage(`Permesso non concesso: ${added} non è stato salvato.`, true);

  await saveSites(previous ? sites.map((s) => (s === previous ? added : s)) : [...sites, added]);
  if (previous) await releasePermission(previous);
  stopEditing();
  showMessage(`${added} salvato. Ricarica le sue pagine già aperte.`);
  await render();
});

$("cancel").addEventListener("click", () => {
  stopEditing();
  showMessage("");
});

// Permissions can also be changed from about:addons
browser.permissions.onAdded.addListener(render);
browser.permissions.onRemoved.addListener(render);

(async () => {
  sites = await loadSites();
  await render();
})();
