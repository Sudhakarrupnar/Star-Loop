#!/usr/bin/env bash
# Builds dist/looping-research.zip: the looping-research skill with Archify inside (vendor/archify).
# One upload installs both.
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
cp -r skills/looping-research "$tmp/looping-research"
mkdir -p "$tmp/looping-research/vendor"
cp -r skills/archify "$tmp/looping-research/vendor/archify"
mkdir -p dist && rm -f dist/looping-research.zip
(cd "$tmp" && zip -qr - looping-research) > dist/looping-research.zip
rm -rf "$tmp"
ls -lh dist/looping-research.zip
