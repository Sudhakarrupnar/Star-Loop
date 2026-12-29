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
| [looping-research](skills/looping-research/SKILL.md) | Ready (v0.7), also runs the variants below until they get their own skill | "work looping", "looping research", "loop research", "looping testing", "looping building", "looping security audit", "looping reverse engineering", "run loop" |
| looping-testing | Planned | |
| looping-building | Planned | |
| reverse-engineering loop | Planned | |

Every looping skill comes with [Archify](https://github.com/tt-a1i/archify) (Apache-2.0, by tt-a1i), vendored unchanged in [skills/archify](skills/archify/VENDORED.md). It draws the live loop dashboard: a flowchart and a hierarchy diagram that grow after every agenda and report.

All skills share one base: [loop-core.md](skills/looping-research/references/loop-core.md).

Every loop can also use 25 extra techniques (T1 to T25) in [loop-techniques.md](skills/looping-research/references/loop-techniques.md): a loop 0 baseline, a results log with keep/discard, perspectives and expert questioning for agendas, PROCEED/REFINE/PIVOT decisions, plateau and circuit-breaker rules, an independent check before the loop may say "done", source checks for every number, and a novelty check. They were written for Star-Loop after studying the ten most-starred open-source AI loop projects. `scripts/loop-metrics.mjs` checks the results log for the best result, noise and plateaus.

## How it works

1. **Checklist.** You give a topic. The AI writes what it will do and check, and shows it as a page. You say what is missing; it
   makes a new version. No work starts before you agree.
2. **Test methods.** Star-Loop asks the AI for ways to prove each point wrong, on at least 3 different levels.
3. **Loops.** Agenda, work, report, tests. At least 3 loops, and then as many as the vision needs: no fixed number. Anything that fails goes into the next loop.
4. **Proof.** The script runs the commands and opens the sources itself. "Verified" is shown only for that, or when the
   independent reviewer confirmed it by name.
5. **End.** Complete only when every point holds and the reviewer passed it. After 3 loops with nothing new it
   changes the approach; after 6 it pauses, says what is unfinished and asks you. You can pause or stop it at any time, or set a limit yourself.

`scripts/loop-state.mjs` decides all of this. In Claude Code the plugin also has a Stop hook that keeps an approved loop going.
Ordinary work never starts a loop: it needs your trigger word or your yes, and then your approval of the checklist.

What it cannot prove: that a test is a good one, that a source is right, that nobody else has an idea, or that a review file
handed in by hand came from someone independent. The dashboard says which kind of proof each point has. A "yes" is recorded by the AI with your words, so check them in `loop-state.json` if in doubt.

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
