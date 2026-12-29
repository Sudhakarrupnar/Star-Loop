# Decisions and open questions

## Decided by Sudhakar (2026-12-18)

- Every run starts with Agenda 1 (how the work will be done). Agenda N is built from all earlier agendas and reports.
- (Changed on 2026-12-27: the checklist is approved first.) Autonomous by default: once given a task, the AI runs to the result without asking questions or interrupting. It records its assumptions instead of asking.
- At least 3 loops always run. With no result after 3 loops, the AI changes the approach itself and continues.
- Warnings: risky or grey-area steps get one warning and continue if the user takes responsibility; clearly illegal or harmful steps are declined and the loop continues with the lawful work.
- Dashboard: "Looping Dashboard" with the project name, live preparing/prepared status, steps shown only once started, click a step to open it.
- Old reports are never edited, because the mistake must stay on record. Corrections are noted in the new report and the knowledge ledger.
- Trigger keywords, all in English: "work looping", "looping research", "loop research", "looping testing", "looping building", "looping security audit", "looping reverse engineering", "run loop".
- Archify is installed with the looping skill every time and draws a live dashboard (flowchart + hierarchy) that grows with the loop.

## Decided by Sudhakar (2026-12-27)

- The stop decision is made in code: checklist points, at least 3 loops and an independent check. An upper limit reports what is unfinished. (Changed on 2026-12-30: no upper limit unless the user sets one.)
- The user approves a checklist before any work. It is changed until they agree.
- Test methods come from the AI, on different levels, and the AI has to carry them out.
- "Verified" is shown only with a proof made by the script or a named confirmation by the reviewer.
- Something called new, or a domain called free, must be checked, not guessed.

## Decided by Sudhakar (2026-12-30)

- A loop runs only where it is needed. Ordinary work never starts one.
- A started loop goes on until the vision (the approved checklist) is reached. There is no fixed number of rounds.

Suggested by Claude, can be changed: after 3 loops with nothing new the approach changes, after 6 the loop pauses and asks.

## Still open

None right now.
