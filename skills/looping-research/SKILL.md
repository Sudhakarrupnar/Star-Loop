---
name: looping-research
description: Runs work in loops ("work looping") - every new agenda is built from ALL previous agendas and reports, with a live Archify dashboard, until the stop goal is reached. Use when the user says "work looping", "looping research", "loop research", "looping testing", "looping building", "looping security audit", "looping reverse engineering" or "run loop".
---

# Looping Research

Looping research is a research method created by the user. Research is done in numbered loops.
Each loop has an **Agenda** (what to research) and produces a **Report** (what was found).
Two key rules:
1. **Always start with Agenda 1.** Whenever looping research is called, first make Agenda 1 (how the work will be done). No research runs before Agenda 1 exists.
2. **Agenda N is built from ALL previous agendas and reports** (Agenda 1..N-1 and Report 1..N-1), not only the last ones.
The loop repeats until the stop goal is reached.

The loop works for any kind of work, not only research. Example, a security audit:
Agenda 1 says how the audit will be done -> Audit 1 runs per Agenda 1 -> Report 1 ->
Agenda 2 is built from Agenda 1 + Report 1 -> Audit 2 -> Report 2 -> Agenda 3 from all of them, and so on.

```
Plan ──> Agenda 1 ──> Research 1 ──> Report 1
                                        │
         Agenda 2 <── (Agenda 1 + Report 1)
            │
            └──> Research 2 ──> Report 2
                                   │
         Agenda 3 <── (Agendas 1-2 + Reports 1-2)
            │
            └──> Research 3 ──> Report 3
                                   │
         Agenda 4 <── (Agendas 1-3 + Reports 1-3)   ... until the stop goal is met
```

The general loop rules (shared with future skills like looping testing and looping building) are in
`references/loop-core.md`. Read it once before starting. This file adds the research-specific parts.

## Trigger keywords

All keywords are in English: `work looping` (general), `looping research`, `loop research`, `looping testing`,
`looping building`, `looping security audit`, `looping reverse engineering`, `run loop`.
Until dedicated variant skills exist, this skill runs all of them: the loop is the same, only the "run" step
changes (research, test, build, audit or analysis) and the stop goal changes (see `references/loop-core.md`).

## Step 0: Set up the loop (once)

Before Research 1, settle these with the user. Ask **one question at a time**, and skip anything the user already gave.

1. **Project, work type, topic and goal**: the project name (shown on the dashboard), the work type (Research, Back testing, Security audit, ...), what is being worked on and why.
2. **Stop goal**: when the loop ends. Default for research: "an innovative, defensible product idea or answer emerges, and the latest loop found no major new problem". Other stop goals the user may choose: proper test results (testing) or 100% result (reverse engineering).
3. **Starting plan**: the user's plan, if any. It is input for Agenda 1, not a replacement. Agenda 1 is always written (with `templates/agenda-template.md`) and says how the work will be done: scope, method, sources or tools, and what "done" looks like for loop 1.
4. **Check-in mode** (see "Check-ins" below). This is the user's choice: approve every agenda, or let the loop run on its own. Ask it. If the user does not answer, use `every-agenda`.
5. **Loop rounds**: fixed at 3. At least 3 loops always run. If there is no result after 3 loops, the AI stops and asks the user (see "The 3-loop rule").

Write these into the loop log (`templates/loop-log.md`) as the loop header.

## Step 1: Run one loop

For loop N:

1. **Read everything first.** Read the loop log, the knowledge ledger, ALL agendas 1..N-1 and ALL reports 1..N-1. Never build an agenda from memory or from the last report only. (For N = 1, read the starting plan.)
2. **Build Agenda N** with `templates/agenda-template.md`. Create the file first with `- Status: preparing` and rebuild the dashboard; change it to `prepared` when the agenda is done. Every agenda item must cite where it came from (for example "R1-F3: open problem", "R2-C1: contradicts R1-F2"). Agenda sources:
   - open problems and unanswered questions from any earlier report,
   - new findings that need deeper checking,
   - contradictions between reports,
   - claims still marked "unverified",
   - agenda items from earlier agendas that were not finished or were carried over,
   - gaps nobody has looked at yet.
3. **Check-in** if the check-in mode says so (default: show Agenda N and wait for approval).
4. **Run (research, back testing, security audit, ...).** Before starting, create `run-NN.md` with the line `- Status: preparing` and rebuild the dashboard. Keep a work log in it (agenda item, what was done, sources), then change the status to `prepared`. Work through the agenda items. Use real sources (web search, papers, docs, code, data). Record every source. Separate clearly:
   - **Verified** (backed by a reliable source or a test you ran),
   - **Likely** (strong evidence, not fully confirmed),
   - **Unverified / opinion**.
   Never present an unverified claim as fact. The user may make public claims from these reports.
5. **Write Report N** with `templates/report-template.md` (same rule: `- Status: preparing` first, `prepared` when done). Number every finding (R{N}-F1, R{N}-F2, ...) and every problem (R{N}-P1, ...), so later agendas can cite them.
6. **Corrections.** If Report N shows that an earlier report was wrong, do NOT edit the old report. Write the correction in Report N's "Corrections to earlier reports" section and update the knowledge ledger. Old reports stay as a true history.
7. **Update the knowledge ledger** (`templates/knowledge-ledger.md`): the current best picture of everything known, with each line pointing to the report finding that supports it.
8. **Stop check.** Ask: is the stop goal met? Write the answer and the reason at the end of Report N.
   - Met and N >= 3: go to Step 2.
   - Met but N < 3: keep going. Use the next loops to challenge and verify the result.
   - Not met and N is 3, 6, 9...: follow "The 3-loop rule".
   - Otherwise: start loop N+1.
9. **Update the dashboard** (see "Dashboard"). Do this after every agenda and every report, so the dashboard grows with the loop.

## Step 2: Finish

When the stop goal is met, or the user says stop:

1. Write a **Final Report**: the answer or product idea, the evidence chain (which finding in which report supports it), what is still unverified, and the risks.
2. Give a short loop summary: how many loops, what each loop changed.

## The 3-loop rule

- At least 3 loops always run, even if the answer looks found earlier.
- If the stop goal is not met after 3 loops (and again after 6, 9, ...), stop and tell the user:
  what was found, why the goal is not met yet, and the options:
  1. change the approach (new method, new sources, narrower or wider scope),
  2. give new input (data, documents, access, an expert answer),
  3. continue 3 more loops with the same approach,
  4. stop and write the final report.
- Wait for the user's answer before loop N+1.

## Check-ins

| Mode | When the AI pauses for the user |
|---|---|
| `every-agenda` (default) | After building each agenda, before researching it. |
| `every-report` | After each report, before building the next agenda. |
| `auto` | Never between loops. Only the 3-loop rule and the cases below. |

The user can switch the mode at any time, from the dashboard or by typing a command.

Whatever the mode, always pause when:
- the 3-loop rule applies,
- two loops in a row produce no new findings (the loop is stuck: suggest a new direction),
- the research needs money, an account, a private resource, or an action outside the conversation.

## Commands

The user can type these (the dashboard shows them with a Copy button). Also accept the same meaning in Hindi/Hinglish.

| Command | What the AI does |
|---|---|
| `looping research: approve agenda N` | Runs loop N with Agenda N as written. |
| `looping research: mode auto` | Switches to `auto` and continues. |
| `looping research: mode every-agenda` | Switches to `every-agenda`. |
| `looping research: mode every-report` | Switches to `every-report`. |
| `looping research: pause` | Stops after the current step and waits. |
| `looping research: stop` | Stops and writes the final report. |
| `looping research: dashboard` | Rebuilds the dashboard and gives its link. |

Write every mode change in the loop log.

## Dashboard (Archify, required)

This skill always comes with **Archify** (an Apache-2.0 diagram skill by tt-a1i). The bundle has it in
`vendor/archify/`. The build script makes two pages from the loop files:

- `dashboard.html`: the page the user sees, titled "Looping Dashboard", with the line
  "Looping Dashboard is assigned for your project: <Project>". A live status line shows the current step
  ("Agenda 1 preparing", "Agenda 1 prepared", "Research 1 preparing", ...). Below it, one row per loop:
  Agenda N -> <Work type> N -> Report N. Only steps that have started are shown; a step that is still
  preparing is dashed and cannot be opened. Clicking a prepared step opens its full content.
  The middle step is named after the work type from the loop log (Research, Back testing, Security audit, ...).
- `archify-view.html`: the full Archify view, kept in the background. Rebuild it with `--full` to add the
  hierarchy diagram, evidence chart, open problems and commands. Show it only when the user asks.

Build it after every agenda and every report:

```bash
node <this-skill>/scripts/build-dashboard.mjs loops/<topic-slug>
```

It writes `loops/<topic-slug>/dashboard/dashboard.html`. Give the user that link (absolute path) each time.
It needs Node 18+. If the AI cannot run commands, skip the build, say so once, and keep the loop going.
If Archify is not found, tell the user to install the full bundle (see the repository README).

## Where to save

If the AI can write files, use this layout (one folder per topic):

```
loops/<topic-slug>/
  loop-log.md            # header + one line per loop
  knowledge-ledger.md    # current best picture, updated every loop
  agenda-01.md
  run-01.md              # work log of the run (research, back testing, audit, ...)
  report-01.md
  agenda-02.md
  report-02.md
  ...
  final-report.md
  dashboard/dashboard.html   # rebuilt after every agenda and report
```

If the AI cannot write files, output each agenda and report in the chat with the same headings and numbering, and remind the user to save them. When a new chat continues the loop, ask the user to paste or upload all earlier reports first.

## Language

Reply in the user's language. If the user writes in Hindi or Hinglish, reply in Hindi/Hinglish. Keep finding IDs (R1-F1) and template headings as they are so reports stay comparable.

## Templates

- `templates/agenda-template.md`
- `templates/report-template.md`
- `templates/knowledge-ledger.md`
- `templates/loop-log.md`
- `templates/run-template.md`
- `templates/final-report-template.md`
