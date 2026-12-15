#!/usr/bin/env bash
set -euo pipefail

repo="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp "$repo/new-session.sh" "$tmp/"

fail() { echo "FAIL: $*" >&2; exit 1; }

if "$tmp/new-session.sh" "Alice Example" 2>/dev/null; then fail "arguments should exit non-zero"; fi

out=$("$tmp/new-session.sh")
[ "$out" = "Created sessions/candidate-01" ] || fail "unexpected output: $out"
for f in LOG.md GLOSSARY.md; do
  [ -f "$tmp/sessions/candidate-01/$f" ] || fail "$f not created"
done
[ -d "$tmp/sessions/candidate-01/docs/adr" ] || fail "docs/adr not created"
[ ! -e "$tmp/names.local.md" ] || fail "name mapping should not be created"

"$tmp/new-session.sh" >/dev/null
[ -d "$tmp/sessions/candidate-02" ] || fail "second session not numbered 02"

echo "OK"
