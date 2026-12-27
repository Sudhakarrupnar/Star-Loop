# Star-Loop

Open-source AI skills for "work looping": doing work in numbered loops where every new loop is built from the results of ALL earlier loops.

## Quick install (just the link)

Give your AI this link and say "install this": **https://github.com/Sudhakarrupnar/Star-Loop**
Any AI agent that can run commands can follow [INSTALL.md](INSTALL.md).

**Claude Code**, one line inside Claude Code (version 2.1.275 or later):

```
/plugin install star-loop --marketplace Sudhakarrupnar/Star-Loop
```

Or in two steps (works on older versions too, in Claude Code or as `claude plugin ...` in a terminal):

```
/plugin marketplace add Sudhakarrupnar/Star-Loop
/plugin install star-loop@star-loop
```

**claude.ai / Claude desktop app:** download [`dist/looping-research.zip`](https://github.com/Sudhakarrupnar/Star-Loop/raw/main/dist/looping-research.zip) and upload it under Settings > Capabilities > Skills.

**Any other agent with a skills folder:**

```bash
git clone --depth 1 https://github.com/Sudhakarrupnar/Star-Loop.git && cd Star-Loop && ./install.sh
```

Then say a trigger word, for example: "looping research start karo: topic ...".

## Skills

| Skill | Status | Trigger words |
|---|---|---|
| [looping-research](skills/looping-research/SKILL.md) | Ready (v0.5), also runs the variants below until they get their own skill | "work looping", "looping research", "loop research", "looping testing", "looping building", "looping security audit", "looping reverse engineering", "run loop" |
| looping-testing | Planned | |
| looping-building | Planned | |
| reverse-engineering loop | Planned | |

Every looping skill comes with [Archify](https://github.com/tt-a1i/archify) (Apache-2.0, by tt-a1i), vendored unchanged in [skills/archify](skills/archify/VENDORED.md). It draws the live loop dashboard: a flowchart and a hierarchy diagram that grow after every agenda and report.

All skills share one base: [loop-core.md](skills/looping-research/references/loop-core.md).

Every loop can also use 25 extra techniques (T1 to T25) in [loop-techniques.md](skills/looping-research/references/loop-techniques.md): a loop 0 baseline, a results log with keep/discard, perspectives and expert questioning for agendas, PROCEED/REFINE/PIVOT decisions, plateau and circuit-breaker rules, an independent check before the loop may say "done", source checks for every number, and a novelty check. They were written for Star-Loop after studying the ten most-starred open-source AI loop projects. `scripts/loop-metrics.mjs` checks the results log for the best result, noise and plateaus.

## When does a loop stop?

Code decides, not the AI. `scripts/loop-state.mjs` calls a loop complete only when every completion condition is ticked
with evidence, at least 3 loops are finished and a separate reviewer passed the result. At the upper limit (10 loops
by default) it reports what is unfinished. The Claude Code plugin also has a Stop hook that keeps a running loop going.
The script cannot prove that the reviewer was really independent or that the evidence is good; it checks that they exist.

Tests: `node --test tests/*.test.mjs`

## Other install options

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
