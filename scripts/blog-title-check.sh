#!/usr/bin/env bash
# Assert that every built blog page has a UNIQUE <title>.
#
# Run from the repo root (after `npm run blog:build`):
#   bash scripts/blog-title-check.sh
#
# Duplicate titles are an SEO defect a green build never surfaces: the
# pages exist, the HTML is valid, and a crawler just sees many URLs
# claiming to be the same document. The only way to see them is to
# inventory the built tree, which this script does.
#
# It groups every public/blog/**/index.html by its <title> text and
# exits non-zero if any title is claimed by more than one page, so it
# can gate a commit.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT" || exit 1

BLOG="public/blog"
if [ ! -d "$BLOG" ]; then
  echo "FAIL $BLOG does not exist — run 'npm run blog:build' first" >&2
  exit 1
fi

total=0
dup_pages=0

# One record per page: "<title>\t<relative path>". The title is the text
# between <title...> and </title>, with entities left as-is (two pages
# that render the same visible title must both be caught).
inventory="$(find "$BLOG" -name index.html | sort | while read -r f; do
  t="$(grep -o '<title[^>]*>[^<]*</title>' "$f" | head -1 | sed -e 's/<title[^>]*>//' -e 's#</title>##')"
  printf '%s\t%s\n' "$t" "${f#"$BLOG"/}"
done)"

total="$(printf '%s\n' "$inventory" | grep -c .)"
echo "blog pages with a title: $total"

# Print every duplicate group.
dups="$(printf '%s\n' "$inventory" | awk -F'\t' '
  { count[$1]++; paths[$1] = paths[$1] "\n    " $2 }
  END { for (t in count) if (count[t] > 1) printf "%dx  %s%s\n", count[t], t, paths[t] }
' | sort)"

if [ -n "$dups" ]; then
  echo "$dups"
  dup_pages="$(printf '%s\n' "$dups" | grep -oE '^[0-9]+x' | sed 's/x//' | awk '{s+=$1} END {print s}')"
fi

if [ "$dup_pages" -gt 0 ]; then
  echo "FAIL $dup_pages page(s) share a <title> with another page" >&2
  exit 1
fi

echo "ok   every page has a unique <title>"
