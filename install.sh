#!/usr/bin/env bash
# Installs looping-research together with Archify for Claude Code (or any agent that reads a skills folder).
# Usage: ./install.sh [skills-dir]   (default: ~/.claude/skills)
set -euo pipefail
cd "$(dirname "$0")"
dest="${1:-$HOME/.claude/skills}"
mkdir -p "$dest"
command -v node >/dev/null || echo "Warning: Node 18+ is needed to build the dashboard."
rm -rf "$dest/looping-research" "$dest/archify"
cp -r skills/looping-research "$dest/looping-research"
cp -r skills/archify "$dest/archify"   # Archify is required: installed every time
echo "Installed looping-research + archify into $dest"
