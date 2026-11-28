#!/usr/bin/env bash
# Money Monsters is ONE shared file kept byte-identical in two repos:
#   rivers-daily-doggo/money-monsters.html  ==  rishis-panda-poke/money-monsters-rishi.html
# Everything that differs per kid lives in each repo's money-monsters-config.js.
#
# Usage (from either repo):
#   scripts/check-money-monsters.sh                 check this copy; compare with the other repo if it is checked out next to this one
#   scripts/check-money-monsters.sh ../other-repo   same, with the other repo's folder given
#   scripts/check-money-monsters.sh --copy [dir]    copy THIS repo's file over the other repo's copy, then check
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
copy=0
if [ "${1:-}" = "--copy" ]; then copy=1; shift; fi

mm_file() { ls "$1"/money-monsters*.html 2>/dev/null | head -n1; }
mine="$(mm_file "$here")"
[ -n "$mine" ] || { echo "No money-monsters*.html in $here"; exit 1; }

# 1. This copy must stay kid-neutral: names, keys and switches come from money-monsters-config.js.
status=0
grep -q '<script src="money-monsters-config.js"></script>' "$mine" || { echo "FAIL: $(basename "$mine") does not load money-monsters-config.js"; status=1; }
[ -f "$here/money-monsters-config.js" ] || { echo "FAIL: money-monsters-config.js is missing"; status=1; }
if sed '1,/-->/d' "$mine" | grep -qwE 'River|Rishi|river|rishi'; then
  echo "FAIL: $(basename "$mine") mentions a kid by name outside its top comment. Move it to money-monsters-config.js."
  sed '1,/-->/d' "$mine" | grep -owE '.{0,40}(River|Rishi|river|rishi).{0,40}' | head -5
  status=1
fi

# 2. Compare with the other repo's copy, if we can find it.
other_dir="${1:-}"
if [ -z "$other_dir" ]; then
  for d in "$here/../rishis-panda-poke" "$here/../rivers-daily-doggo"; do
    [ -d "$d" ] && [ "$(cd "$d" && pwd)" != "$here" ] && other_dir="$d" && break
  done
fi
if [ -n "$other_dir" ] && [ -n "$(mm_file "$other_dir")" ]; then
  theirs="$(mm_file "$other_dir")"
  if [ "$copy" = 1 ]; then cp "$mine" "$theirs"; echo "Copied $(basename "$mine") -> $theirs"; fi
  if cmp -s "$mine" "$theirs"; then
    echo "OK: $(basename "$mine") is byte-identical to $theirs"
  else
    echo "FAIL: $(basename "$mine") differs from $theirs"
    echo "      Copy the newer one across:  scripts/check-money-monsters.sh --copy   (copies THIS repo's file over the other)"
    status=1
  fi
else
  [ "$copy" = 1 ] && { echo "FAIL: --copy needs the other repo checked out (pass its folder)"; exit 1; }
  echo "Note: other repo not found next to this one, so only this copy was checked."
fi
[ "$status" = 0 ] && echo "Money Monsters check passed."
exit "$status"
