# AGENTS.md

Notes for coding agents working on this repository.

## What this is

A Firefox Manifest V3 extension (plain JavaScript, no build step, no
dependencies) that converts US dates and times to the European/Italian format
on a user-chosen list of sites. See `README.md` for user-facing behavior.

## Layout

| File | Role |
| ---- | ---- |
| `manifest.json` | MV3 manifest. Gecko-only (`browser_specific_settings`, `background.scripts`). |
| `sites.js` | Shared helpers, loaded by both the background script and the options page: `normalizeSite`, `splitSite`, `siteMatchPattern`, `sitePermission`, `loadSites`. |
| `background.js` | Registers `content.js` dynamically (`scripting.registerContentScripts`, id `italian-dates`) for saved sites that have host permission. Re-runs on install, startup, permission and storage changes, one update at a time through a promise queue. |
| `content.js` | The converter. Self-contained IIFE; no access to extension APIs. Walks text nodes, then watches DOM mutations. |
| `options.html/js/css` | Options page: add, edit and remove sites, request and release host permissions. |
| `icon.svg` | Add-on and toolbar icon. |
| `build.sh` | Builds `dist/eu-date-format-<version>.zip` for addons.mozilla.org. |

## Conventions

- **Code in English**: identifiers, comments, file names.
- **UI strings are in Italian** (options page, messages, converted month and
  weekday names). The manifest name, description and toolbar title are in English.
  Don't translate one without the other unless asked.
- `"use strict"`, no frameworks, no bundler, no npm dependencies. Keep it that way.
- Firefox-only APIs (`browser.*`, promise-based). Don't add Chrome shims unless asked.

## Things that are easy to break

- **`permissions.request` must be the first `await`** in a click/submit
  handler. Firefox only accepts it as a direct response to user input
  (see the form handler in `options.js`).
- **Converting twice swaps dates back.** `content.js` keeps a `WeakMap` of
  text it already produced; keep that check when touching `process()`. Only
  one content script may be registered: `background.js` unregisters all of the
  extension's registered scripts before registering the new one, which also
  removes the pre-1.2.2 id `date-italiane`.
- **Permissions are per domain, match patterns per path.** `sitePermission`
  drops the path; `siteMatchPattern` keeps it. Releasing a permission must check
  that no other saved site shares the same origin (`releasePermission`).
- **Storage key** is `sites` (array of strings). `loadSites()` migrates the old
  `siti` key from versions up to 1.2.1; always read through it.
- **Regex order**: month and weekday alternations are sorted longest first so
  `september` wins over `sep`. Use `alternatives()` for any new word list.
- `sites.js` is a plain script sharing globals with its callers; it is listed in
  `manifest.json` before `background.js` and in `options.html` before
  `options.js`.

## Checking changes

There is no test suite. At minimum:

```sh
for f in *.js; do node --check "$f"; done
./build.sh --lint     # web-ext lint, downloads web-ext via npx
```

Then load the extension in Firefox (`about:debugging` → **Load Temporary
Add-on…** → `manifest.json`), add a site, and check a page with US dates,
including content added after load.

## Releasing

1. Raise `version` in `manifest.json` (AMO rejects a version already uploaded).
2. If you add a file to the extension, add it to `FILES` in `build.sh`; the
   script fails if the manifest uses a file missing from that list.
3. Run `./build.sh` and upload `dist/eu-date-format-<version>.zip`.

`dist/` and `*.zip` are git-ignored.
