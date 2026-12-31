# Convert eng date format to eu format

A Firefox extension that rewrites US-style dates and times into the European
(Italian) format, only on the sites you choose.

| On the page              | Becomes                 |
| ------------------------ | ----------------------- |
| `12/31/2026`             | `31/12/2026`            |
| `12-31-2026`             | `31/12/2026`            |
| `Thursday, December 31, 2026` | `giovedì 31 dicembre 2026` |
| `Dec 31, 2026`           | `31 dic 2026`           |
| `Thu, Dec 31`            | `gio 31 dic`            |
| `3:45 PM`, `3 p.m.`      | `15:45`, `15:00`        |

Month and weekday names are translated into Italian.

## How it decides

A date like `03/04/2026` could be March 4 or 3 April. The extension looks at
the other dates on the page: if it finds unambiguous US dates (`12/31`) it
treats the ambiguous ones as US too; if it finds European ones (`31/12`) it
leaves them alone. With no hints, it goes by the page language: only pages
declared as `en` or `en-US` are converted.

Text is left untouched inside `script`, `style`, `textarea`, `code`, `pre` and
editable areas. Content that loads after the page opens is converted as it
appears.

## Install

- From [addons.mozilla.org](https://addons.mozilla.org/), once published.
- For development: open `about:debugging#/runtime/this-firefox`, click
  **Load Temporary Add-on…** and pick `manifest.json`.

Requires Firefox 140 or later.

## Use

Click the toolbar button (or open the add-on's options) and add a site:

- `site.com` covers the site and all its subdomains.
- `site.com/orders` covers only addresses that start with that path.

Firefox asks for permission for each site you add. Pages that were already
open need a reload.

## Privacy

The extension reads pages only on the sites you list, changes their text
locally, and sends nothing anywhere. The site list is kept in the browser's
local extension storage.

## Build

```sh
./build.sh          # dist/eu-date-format-<version>.zip
./build.sh --lint   # also runs Mozilla's web-ext linter (downloads it via npx)
```

Needs `bash`, `jq` and `zip`; `node` is used for a syntax check if present.
Upload the zip at <https://addons.mozilla.org/developers/addon/submit/>.
Raise `version` in `manifest.json` before each upload.

## License

[MIT](LICENSE)
