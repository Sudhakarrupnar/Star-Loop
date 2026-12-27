# AGENTS.md

This repository is Star-Loop, a set of AI skills for "work looping".

- **To install it for a user:** follow [INSTALL.md](INSTALL.md).
- **Skills:** `skills/looping-research/` (the loop) and `skills/archify/` (vendored diagram skill, Apache-2.0,
  keep its LICENSE and NOTICE files unchanged).
- **Claude Code plugin:** `.claude-plugin/plugin.json` (plugin `star-loop`) and `.claude-plugin/marketplace.json`
  (marketplace `star-loop`). Keep both names the same. Run `claude plugin validate .` after editing them.
- **Stop rule:** `skills/looping-research/scripts/loop-state.mjs` decides; `hooks/hooks.json` runs it when Claude stops.
  Run `node --test tests/*.test.mjs` after changing either.
- **After changing a skill:** run `./build-bundle.sh` to rebuild `dist/looping-research.zip`.
