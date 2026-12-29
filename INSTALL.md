# Install Star-Loop (instructions for AI agents)

If a user gave you the link https://github.com/Sudhakarrupnar/Star-Loop and asked you to install it,
follow the first section that matches where you run. Install everything listed; Archify is required by
the looping-research skill (it draws the live loop dashboard). Tell the user what you installed and where.

## 1. You are Claude Code

Run this inside Claude Code (needs version 2.1.275 or later):

```
/plugin install star-loop --marketplace Sudhakarrupnar/Star-Loop
```

If that command is not available, use either of these:

```bash
claude plugin marketplace add Sudhakarrupnar/Star-Loop
claude plugin install star-loop@star-loop
```

This installs the plugin `star-loop` with two skills: `looping-research` and `archify`.
Tell the user to run `/reload-plugins` or start a new session.

Fallback without plugins (copies the skills into `~/.claude/skills`):

```bash
git clone --depth 1 https://github.com/Sudhakarrupnar/Star-Loop.git /tmp/Star-Loop && /tmp/Star-Loop/install.sh
```

The fallback has no Stop hook, so Claude may stop between two loops. If the user wants loops to go on by themselves, add this
to `~/.claude/settings.json` (keep what is there; use full paths, also for `node` if the app does not find it):

```json
{ "hooks": { "Stop": [ { "hooks": [ { "type": "command", "command": "/full/path/to/node",
  "args": ["/Users/<name>/.claude/skills/looping-research/scripts/stop-hook.mjs"], "timeout": 15 } ] } ] } }
```

## 2. You are an agent with a skills folder (Codex, Cursor, Gemini CLI, OpenCode and similar)

```bash
git clone --depth 1 https://github.com/Sudhakarrupnar/Star-Loop.git /tmp/Star-Loop
/tmp/Star-Loop/install.sh <your-skills-folder>
```

`install.sh` copies `skills/looping-research` and `skills/archify` into that folder. If your agent has no skills
folder, add the contents of `skills/looping-research/SKILL.md` and `skills/looping-research/references/loop-core.md`
to its instructions file (for example `AGENTS.md`), and keep the `templates/` folder next to it.

## 3. You are a chat AI without a terminal (claude.ai, Claude desktop app, ChatGPT, Gemini)

- **claude.ai / Claude desktop app:** ask the user to download
  https://github.com/Sudhakarrupnar/Star-Loop/raw/main/dist/looping-research.zip and upload it under
  Settings > Capabilities > Skills. Archify is inside the zip, so one upload installs both.
- **Other chat AIs:** ask the user to paste `skills/looping-research/SKILL.md` and
  `skills/looping-research/references/loop-core.md` into the custom instructions, and upload the
  `templates/` files as knowledge files.

## Requirements

- Node.js 18 or later, only for the dashboard. Without it the loop still works.

## Check that it worked

Ask: "looping research start karo: topic test". The AI should write Agenda 1 first.
