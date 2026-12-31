#!/usr/bin/env bash
# Builds the zip to upload on addons.mozilla.org.
# Usage: ./build.sh          -> dist/eu-date-format-<version>.zip
#        ./build.sh --lint   -> also runs Mozilla's linter (downloads web-ext via npx)
set -euo pipefail

cd "$(dirname "$0")"

NAME="eu-date-format"

# Files that go into the package. Add new extension files here.
FILES=(
  manifest.json
  background.js
  content.js
  sites.js
  options.html
  options.js
  options.css
  icon.svg
)

die() { echo "error: $*" >&2; exit 1; }

command -v jq  >/dev/null || die "jq is required"
command -v zip >/dev/null || die "zip is required"

jq empty manifest.json 2>/dev/null || die "manifest.json is not valid JSON"
VERSION=$(jq -r '.version' manifest.json)
[[ "$VERSION" =~ ^[0-9]+(\.[0-9]+){0,3}$ ]] || die "invalid version in manifest.json: $VERSION"

for f in "${FILES[@]}"; do
  [[ -f "$f" ]] || die "missing file: $f"
done

# Every file the manifest points to must be in the package
while read -r ref; do
  printf '%s\n' "${FILES[@]}" | grep -qxF "$ref" || die "manifest uses $ref, which is not in FILES"
done < <(jq -r '
  [.background.scripts[]?, .options_ui.page?, .action.default_icon?,
   (.icons // {} | .[])] | map(select(type == "string")) | unique | .[]' manifest.json)

# Catch syntax errors before Mozilla's review does
if command -v node >/dev/null; then
  for f in "${FILES[@]}"; do
    [[ "$f" == *.js ]] && { node --check "$f" || die "syntax error in $f"; }
  done
fi

mkdir -p dist
OUT="dist/$NAME-$VERSION.zip"
rm -f "$OUT"
# -X: no extra file attributes, so the same sources give the same zip
zip -q -X "$OUT" "${FILES[@]}"

if [[ "${1:-}" == "--lint" ]]; then
  npx --yes web-ext lint --source-dir . --ignore-files build.sh 'dist/**' '*.zip'
fi

echo "Built $OUT ($(du -h "$OUT" | cut -f1)), version $VERSION"
echo "Upload it at https://addons.mozilla.org/developers/addon/submit/"
