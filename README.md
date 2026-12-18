# Star-Loop

Open-source AI skills for "work looping": doing work in numbered loops where every new loop is built from the results of ALL earlier loops.

## Skills

| Skill | Status | Trigger words |
|---|---|---|
| [looping-research](skills/looping-research/SKILL.md) | Ready (v0.3), also runs the variants below until they get their own skill | "work looping", "looping research", "loop research", "looping testing", "looping building", "looping security audit", "looping reverse engineering", "run loop" |
| looping-testing | Planned | |
| looping-building | Planned | |
| reverse-engineering loop | Planned | |

Every looping skill comes with [Archify](https://github.com/tt-a1i/archify) (Apache-2.0, by tt-a1i), vendored unchanged in [skills/archify](skills/archify/VENDORED.md). It draws the live loop dashboard: a flowchart and a hierarchy diagram that grow after every agenda and report.

All skills share one base: [loop-core.md](skills/looping-research/references/loop-core.md).

Every loop can also use 25 extra techniques (T1 to T25) in [loop-techniques.md](skills/looping-research/references/loop-techniques.md): a loop 0 baseline, a results log with keep/discard, perspectives and expert questioning for agendas, PROCEED/REFINE/PIVOT decisions, plateau and circuit-breaker rules, an independent check before the loop may say "done", source checks for every number, and a novelty check. They were written for Star-Loop after studying the ten most-starred open-source AI loop projects. `scripts/loop-metrics.mjs` checks the results log for the best result, noise and plateaus.

## Install

Each skill is one self-contained folder (`skills/<name>/`).

```bash
git clone https://github.com/Sudhakarrupnar/Star-Loop.git
cd Star-Loop
./install.sh            # Claude Code: installs looping-research + archify into ~/.claude/skills
```

- **Claude (claude.ai / desktop app):** download [`dist/looping-research.zip`](dist/looping-research.zip) (or the whole repo) and upload the zip under Settings > Capabilities > Skills. Archify is inside it (`vendor/archify`), so one upload installs both. Rebuild the zip with `./build-bundle.sh`.
- **Claude Code / other agents with a skills folder:** run `./install.sh` (installs into `~/.claude/skills`) or `./install.sh <skills-dir>`. It always installs Archify too.
- The dashboard needs Node 18+ and the AI must be able to run commands. Without that, the loop still works; only the dashboard is skipped.
- **Other AIs (ChatGPT custom GPT, Gemini Gem, etc.):** paste the contents of `SKILL.md` and `references/loop-core.md` into the instructions, and upload the `templates/` files as knowledge files.

Then just say the trigger word, for example: "Looping research start karo: topic ...".

## License

The looping skills are by Sudhakar (Star-Loop). Archify keeps its own Apache-2.0 license and notices in `skills/archify/` (LICENSE, NOTICE, THIRD_PARTY_NOTICES.md, VENDORED.md); those files ship inside the zip too.

## Open decisions

See [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md). Decisions so far and the remaining defaults are listed there.
