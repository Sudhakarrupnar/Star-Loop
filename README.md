# work-looping

AI skills for "work looping": doing work in numbered loops where every new loop is built from the results of ALL earlier loops.

## Skills

| Skill | Status | Trigger words |
|---|---|---|
| [looping-research](skills/looping-research/SKILL.md) | Ready (v0.1) | "looping research", "loop research", "research loop", "लूपिंग रिसर्च", "लूप रिसर्च" |
| looping-testing | Planned | |
| looping-building | Planned | |
| reverse-engineering loop | Planned | |

All skills share one base: [loop-core.md](skills/looping-research/references/loop-core.md).

## Install

Each skill is one self-contained folder (`skills/<name>/`).

- **Claude (claude.ai / desktop app):** zip the folder (`cd skills && zip -r looping-research.zip looping-research`) and upload it under Settings > Capabilities > Skills. Or use the ready zip from `dist/`.
- **Claude Code:** copy the folder to `~/.claude/skills/looping-research/` (all projects) or `.claude/skills/looping-research/` (one project).
- **Other AIs (ChatGPT custom GPT, Gemini Gem, etc.):** paste the contents of `SKILL.md` and `references/loop-core.md` into the instructions, and upload the `templates/` files as knowledge files.

Then just say the trigger word, for example: "Looping research start karo: topic ...".

## Open decisions

See [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md). Defaults chosen for v0.1 are marked there.
