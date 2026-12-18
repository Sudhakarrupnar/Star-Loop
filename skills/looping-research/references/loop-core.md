# Loop Core (shared base for all looping skills)

This is the common base for the "work looping" skill set: looping research, looping testing,
looping building and reverse engineering loops. Each skill adds its own steps; these rules stay the same.

## The core rules

1. **Numbered loops.** Work happens in loop 1, 2, 3, ... Each loop has an input (agenda / plan) and an output (report).
2. **Cumulative memory.** The input of loop N is built from the outputs of ALL loops 1..N-1. Never only the last one.
3. **Traceability.** Every item in an output gets an ID (R{N}-F{k} for findings, R{N}-P{k} for problems). Every item in an input cites the IDs it came from.
4. **Immutable history.** Old outputs are never edited. Corrections are written in the newest output and in the ledger.
5. **One ledger.** A single "knowledge ledger" holds the current best picture, updated every loop, each line pointing to its source IDs.
6. **Explicit stop goal.** The loop ends only when the agreed stop goal is met, or the user stops it. Every output ends with a stop check.
7. **Honest evidence.** Every claim is marked Verified, Likely or Unverified. No unverified claim is presented as fact.
8. **Check-ins.** The user controls how often the loop pauses (every agenda, every report, every k loops, or auto). Always pause when stuck, at the max loop count, or before any action outside the conversation.

## Variant table

| Skill | Input each loop | Output each loop | Typical stop goal |
|---|---|---|---|
| looping-research | Agenda | Research report | Innovative product / answer emerges |
| looping-testing (planned) | Test plan | Test report | Proper (passing, stable) test results |
| looping-building (planned) | Build plan | Build report | Working build that meets the spec |
| reverse-engineering loop (planned) | Analysis agenda | Analysis report | 100% of the target behaviour explained / reproduced |

To make a new variant: copy the `looping-research` folder, rename it, keep this file as it is,
and change only the variant-specific parts of SKILL.md and the templates.
