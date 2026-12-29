# Loop Core (shared base for all looping skills)

This is the common base for the "work looping" skill set: looping research, looping testing,
looping building and reverse engineering loops. Each skill adds its own steps; these rules stay the same.

## The core rules

1. **Numbered loops.** Work happens in loop 1, 2, 3, ... Each loop has an input (agenda / plan) and an output (report).
2. **Checklist, then agenda.** The user approves a checklist of what will be done and checked. Then Agenda 1 (how the work will be done). Nothing runs before them.
3. **Cumulative memory.** Agenda N is built from ALL earlier agendas and reports (1..N-1). Never only the last one.
4. **Traceability.** Every item in an output gets an ID (R{N}-F{k} for findings, R{N}-P{k} for problems). Every item in an input cites the IDs it came from.
5. **Immutable history.** Old outputs are never edited. Corrections are written in the newest output and in the ledger.
6. **One ledger.** A single "knowledge ledger" holds the current best picture, updated every loop, each line pointing to its source IDs.
7. **Explicit stop goal.** The loop ends only when `scripts/loop-state.mjs` says so: every checklist point passed its test methods, at least 3 loops are finished and the independent check passed; or the user stops it. There is no upper limit unless the user sets one. After 6 loops in a row with nothing new it pauses and asks the user. Neither a limit nor a pause is ever reported as complete. Every output ends with a stop check.
8. **Honest evidence.** Every claim is marked Verified, Likely or Unverified. Verified needs a proof made by the script, or the reviewer's confirmation. No unverified claim is presented as fact.
9. **Autonomous after the approval.** Once the user approved the checklist, run to the result without asking questions or interrupting. Make assumptions, record them, continue. Only exception: warn once about risky or grey-area steps (continue if the user takes responsibility); decline clearly illegal or harmful steps and continue with the lawful work.
10. **3-loop rule.** At least 3 loops always run. With no result after 3 loops (and after 6, 9, ...), change the approach yourself, record why, and continue.
11. **Requirements and setup.** Find the skills and software the task needs early, suggest checked sources (official or well-starred repos) with install commands in one batched offer, and install only after the user's yes, each in its own setup sub-loop (install, then verify ready).
12. **Live dashboard.** After every agenda and report, rebuild the Archify dashboard (flowchart + hierarchy) so it grows with the loop.
13. **Measure against a baseline.** Loop 0 records where things stand; every loop is logged in `results.tsv` and compared with the baseline and the best result so far.
14. **Learn once.** General lessons go in `lessons.md`, which every agenda reads first.
15. **Drive, never acquit.** The loop moves itself forward, but the stop goal counts as met only after an independent check (a repeatable test or a fresh reviewer that sees only the files).
16. **Techniques.** `references/loop-techniques.md` lists the techniques (T1 to T25) that every variant can use.

## Variant table

| Skill | Input each loop | Output each loop | Typical stop goal |
|---|---|---|---|
| looping-research | Agenda | Research report | Innovative product / answer emerges |
| security audit (with looping-research) | Audit agenda | Audit report | No open high-severity issue |
| looping-testing (planned) | Test plan | Test report | Proper (passing, stable) test results |
| looping-building (planned) | Build plan | Build report | Working build that meets the spec |
| reverse-engineering loop (planned) | Analysis agenda | Analysis report | 100% of the target behaviour explained / reproduced |

To make a new variant: copy the `looping-research` folder, rename it, keep this file as it is,
and change only the variant-specific parts of SKILL.md and the templates.
