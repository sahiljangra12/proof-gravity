#!/usr/bin/env bash
# Stops unless every remote is sahiljangra12/proof-gravity and no CNAME file exists.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"; want="sahiljangra12/proof-gravity"
if [ -n "${GITHUB_REPOSITORY:-}" ] && [ "$GITHUB_REPOSITORY" != "$want" ]; then echo "guard: running in $GITHUB_REPOSITORY" >&2; exit 1; fi
urls=$(git remote -v | awk '{print $2}' | sort -u); [ -n "$urls" ] || { echo "guard: no remote" >&2; exit 1; }
while read -r u; do s=$(printf '%s' "$u" | sed -E 's#^(https://([^@/]*@)?github\.com/|git@github\.com:)##; s#\.git$##; s#/$##'); [ "$s" = "$want" ] || { echo "guard: remote $s is not $want" >&2; exit 1; }; done <<< "$urls"
if git ls-files | grep -qiE '(^|/)CNAME$' || [ -e dist/CNAME ] || [ -e public/CNAME ]; then echo "guard: CNAME is not allowed" >&2; exit 1; fi
echo "guard: ok ($want)"
