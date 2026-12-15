#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

[ "$#" -eq 0 ] || { echo "usage: $0" >&2; exit 1; }

mkdir -p sessions
last=$(for d in sessions/*/; do basename "$d"; done 2>/dev/null | sed -n 's/^candidate-\([0-9]*\)$/\1/p' | sort -n | tail -1)
slug=$(printf "candidate-%02d" $((10#${last:-0} + 1)))
dir="sessions/$slug"

mkdir -p "$dir/docs/adr"
printf '# Interview log – %s\n\nDate: %s\n\n' "$slug" "$(date +%F)" > "$dir/LOG.md"
printf '# Glossary\n\n' > "$dir/GLOSSARY.md"
echo "Created $dir"
