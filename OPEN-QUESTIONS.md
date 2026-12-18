# Decisions and open questions

## Decided by Sudhakar (2026-12-18)

- Every run starts with Agenda 1 (how the work will be done). Agenda N is built from all earlier agendas and reports.
- Agenda approval is the user's choice: approve every agenda, or let the loop run on its own (auto). Switchable from the dashboard.
- At least 3 loops always run. With no result after 3 loops, the AI stops and offers: change the approach, give new input, run 3 more, or stop.
- Old reports are never edited, because the mistake must stay on record. Corrections are noted in the new report and the knowledge ledger.
- Trigger keywords, all in English: "work looping", "looping research", "loop research", "looping testing", "looping building", "looping security audit", "looping reverse engineering", "run loop".
- Archify is installed with the looping skill every time and draws a live dashboard (flowchart + hierarchy) that grows with the loop.

## Still open (v0.2 defaults are guesses)

| Question | Current default |
|---|---|
| Dashboard design (panels, order, look) | Status, flowchart, hierarchy, evidence chart, open problems, commands |
| Dashboard "buttons" | Copy buttons with a command to paste in the chat (a static page cannot talk to the AI by itself) |
