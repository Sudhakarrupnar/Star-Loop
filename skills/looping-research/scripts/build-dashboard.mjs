#!/usr/bin/env node
// Builds the live loop dashboard for one loop folder (loops/<topic>/).
// Usage: node build-dashboard.mjs <loop-folder> [--no-render]
// Writes <loop-folder>/dashboard/dashboard.archify.md, then renders
// <loop-folder>/dashboard/dashboard.html with Archify (if found).
// No dependencies. Node 18+.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
if (!dir || !fs.existsSync(dir)) {
  console.error('Usage: node build-dashboard.mjs <loop-folder> [--no-render]');
  process.exit(2);
}
const noRender = args.includes('--no-render');
const here = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), 'utf8') : '');

// ---------- parsing ----------
const clean = (s, max = 60) => {
  let t = String(s ?? '').replace(/\\\|/g, '/').replace(/[|{}<>*`\[\]]/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length > max) t = t.slice(0, max - 1).trimEnd() + '…';
  return t;
};
const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim());
const rowsWithId = (text, re) =>
  text.split('\n').filter((l) => l.trim().startsWith('|')).map(cells).filter((c) => re.test(c[0]) && c[1]);
const section = (text, heading) => {
  const i = text.search(new RegExp(`^##\\s+${heading}`, 'mi'));
  if (i < 0) return '';
  const rest = text.slice(i).split('\n').slice(1).join('\n');
  const j = rest.search(/^##\s/m);
  return j < 0 ? rest : rest.slice(0, j);
};
const field = (text, name) => {
  const m = text.match(new RegExp(`^\\s*-\\s*${name}\\s*:\\s*(.*)$`, 'mi'));
  return m ? m[1].trim() : '';
};
const pad = (n) => String(n).padStart(2, '0');

const log = read('loop-log.md');
const topic = clean((log.match(/^#\s*Loop log:\s*(.+)$/m) || [])[1] || path.basename(path.resolve(dir)), 80);
const stopGoal = clean(field(log, 'Stop goal'), 120) || 'not set';

const loops = [];
for (let n = 1; n <= 99; n++) {
  const agenda = read(`agenda-${pad(n)}.md`);
  const report = read(`report-${pad(n)}.md`);
  if (!agenda && !report) break;
  const items = rowsWithId(agenda, new RegExp(`^A${n}-\\d+$`));
  const findings = rowsWithId(report, new RegExp(`^R${n}-F\\d+$`)).map((c) => ({
    id: c[0], text: c[1], status: /^verified/i.test(c[3] || '') ? 'Verified' : /^likely/i.test(c[3] || '') ? 'Likely' : 'Unverified',
  }));
  const problems = rowsWithId(report, new RegExp(`^R${n}-P\\d+$`)).map((c) => ({ id: c[0], text: c[1] }));
  const corrections = rowsWithId(section(report, 'Corrections'), /\S/).filter((c) => !/^earlier id$/i.test(c[0]) && !/^[-:\s]+$/.test(c[0]));
  const met = /^\s*-\s*Met\?\s*:?\s*yes\b/im.test(report);
  loops.push({ n, hasAgenda: !!agenda, hasReport: !!report, items, findings, problems, corrections, met });
}
const final = read('final-report.md');
const done = !!final || loops.some((l) => l.met);
const last = loops[loops.length - 1];
const lastRep = [...loops].reverse().find((l) => l.hasReport);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const range = (k, w) => (k === 1 ? `${w} 1` : `${w}s 1 to ${k}`);
const all = (k) => loops.flatMap((l) => l[k]);
const count = (s) => all('findings').filter((f) => f.status === s).length;

// ---------- page ----------
const L = [];
const state = !loops.length
  ? 'No loop has started yet. Agenda 1 comes first.'
  : done
    ? `The loop has stopped after ${loops.length} loop(s): the stop goal is met.`
    : !last.hasReport
      ? `Loop ${last.n} is running: Agenda ${last.n} is ready, Report ${last.n} is not written yet.`
      : `Loop ${last.n} is finished. Next step: Agenda ${last.n + 1}, built from all ${last.n} reports and agendas.`;
L.push(`# ${topic}: looping dashboard {#loop-dashboard}`, '', state, '');
L.push(`- Loops so far: ${loops.length}. Findings: ${all('findings').length} (${count('Verified')} verified, ${count('Likely')} likely, ${count('Unverified')} unverified).`);
L.push(`- Open problems in the latest report${lastRep ? ` (Report ${lastRep.n})` : ''}: ${lastRep ? lastRep.problems.length : 0}. Corrections to earlier reports: ${all('corrections').length}.`);
L.push(`- Stop goal: ${stopGoal}.`, '');
L.push(`@answer scope="Built from the files in ${clean(path.basename(path.resolve(dir)), 40)} on ${new Date().toISOString().slice(0, 10)}"`);
L.push('@meta locale=en', '');

// Flowchart
L.push('## How has the loop moved so far? {#flow}', '');
L.push('@workflow id=loop-flow title="Loop flow: agenda, run, report"');
L.push('| role frontend | Agenda |', '| role backend | Research run |', '| role database | Report |', '| role external | Goal |');
const nodes = [], edges = [], steps = [];
if (!loops.length) {
  L.push('| lane l1 | Loop 1 |');
  nodes.push('| a1 | Agenda 1 (next) | frontend | l1 |');
} else {
  for (const l of loops) L.push(`| lane l${l.n} | Loop ${l.n} |`);
  if (!done) L.push(`| lane l${last.n + 1} | Loop ${last.n + 1} (next) |`);
  for (const l of loops) {
    nodes.push(`| a${l.n} | Agenda ${l.n} | frontend | l${l.n} |`);
    nodes.push(`| run${l.n} | Research ${l.n} | backend | l${l.n} |`);
    edges.push(`| a${l.n} > run${l.n} | ${plural(l.items.length, 'item')} |`);
    steps.push(`| st-a${l.n} | Agenda ${l.n} | ${l.n === 1 ? 'Made first, from the starting plan.' : `Built from ${range(l.n - 1, 'Agenda')} and ${range(l.n - 1, 'Report')}.`} ${plural(l.items.length, 'agenda item')}. | loop-flow | a${l.n} |`);
    if (l.hasReport) {
      nodes.push(`| rep${l.n} | Report ${l.n} | database | l${l.n} |`);
      edges.push(`| run${l.n} > rep${l.n} | |`);
      steps.push(`| st-r${l.n} | Report ${l.n} | ${plural(l.findings.length, 'finding')}, ${plural(l.problems.length, 'open problem')}, ${plural(l.corrections.length, 'correction')}. Stop goal met: ${l.met ? 'yes' : 'no'}. | loop-flow | rep${l.n} |`);
      if (l.n < last.n) edges.push(`| rep${l.n} > a${l.n + 1} | ${l.n === 1 ? 'feeds' : '+ all earlier'} |`);
    }
  }
  if (done) {
    nodes.push(`| goal | Goal met | external | l${last.n} |`);
    edges.push(`| rep${last.n} > goal | stop | emphasis |`);
  } else if (last.hasReport) {
    nodes.push(`| a${last.n + 1} | Agenda ${last.n + 1} | frontend | l${last.n + 1} |`);
    edges.push(`| rep${last.n} > a${last.n + 1} | next | dashed |`);
  }
}
L.push(...nodes, ...edges, '');
if (steps.length) L.push('@steps id=loop-steps', ...steps, '');

// Hierarchy
L.push('## What does each loop contain? {#hierarchy}', '');
L.push('@tree id=loop-tree title="Loop hierarchy"');
L.push(`| root | ${clean(topic, 40)} | - |`);
const MAX = 6;
for (const l of loops) {
  L.push(`| loop${l.n} | Loop ${l.n} | root |`);
  L.push(`| ag${l.n} | Agenda ${l.n} | loop${l.n} |`);
  l.items.slice(0, MAX).forEach((c, i) => L.push(`| ag${l.n}i${i} | ${c[0]} ${clean(c[1], 40)} | ag${l.n} |`));
  if (l.items.length > MAX) L.push(`| ag${l.n}more | +${l.items.length - MAX} more items | ag${l.n} |`);
  if (l.hasReport) {
    L.push(`| rp${l.n} | Report ${l.n} | loop${l.n} |`);
    l.findings.slice(0, MAX).forEach((f, i) => L.push(`| rp${l.n}f${i} | ${f.id} ${clean(f.text, 34)} (${f.status}) | rp${l.n} |`));
    if (l.findings.length > MAX) L.push(`| rp${l.n}more | +${l.findings.length - MAX} more findings | rp${l.n} |`);
  }
}
if (!loops.length) L.push('| next | Agenda 1 (next) | root |');
L.push('');

// Findings chart
const withFindings = loops.filter((l) => l.findings.length);
if (withFindings.length) {
  const series = (s) => withFindings.map((l) => l.findings.filter((f) => f.status === s).length).join(', ');
  const max = Math.max(...withFindings.map((l) => l.findings.length));
  L.push('## How strong is the evidence per loop? {#evidence}', '');
  L.push('```mermaid title="Findings per report, by evidence status (counted from the report tables)"', 'xychart-beta');
  L.push(`  x-axis [${withFindings.map((l) => `"Report ${l.n}"`).join(', ')}]`, `  y-axis "Findings" 0 --> ${max + 1}`);
  L.push(`  bar "Verified" [${series('Verified')}]`, `  bar "Likely" [${series('Likely')}]`, `  bar "Unverified" [${series('Unverified')}]`, '```', '');
}

// Open problems
if (lastRep && lastRep.problems.length) {
  L.push(`## What is still open after Report ${lastRep.n}? {#open}`, '');
  L.push('| Problem | Detail |', '| --- | --- |');
  for (const p of lastRep.problems.slice(0, 12)) L.push(`| ${p.id} | ${clean(p.text, 120)} |`);
  L.push('');
}

// Controls: copy a command and paste it in the chat with the AI
const mode = clean(field(log, 'Check-in mode'), 40) || 'every-agenda';
const nextN = !loops.length ? 1 : last.hasReport ? last.n + 1 : last.n;
L.push('## What can you tell the loop next? {#controls}', '');
L.push(`Current check-in mode: **${mode}**. Copy a command and paste it in the chat with the AI.`, '');
L.push(`\`\`\`text title="Approve the agenda and run loop ${nextN}"`, `looping research: approve agenda ${nextN}`, '```', '');
L.push('```text title="Run on its own until the stop goal (auto mode)"', 'looping research: mode auto', '```', '');
L.push('```text title="Ask before every new agenda"', 'looping research: mode every-agenda', '```', '');
L.push('```text title="Pause the loop"', 'looping research: pause', '```', '');
L.push('```text title="Stop and write the final report"', 'looping research: stop', '```', '');

const out = path.join(dir, 'dashboard');
fs.mkdirSync(out, { recursive: true });
const draft = path.join(out, 'dashboard.archify.md');
fs.writeFileSync(draft, L.join('\n'));
console.log(`Draft: ${draft}`);
if (noRender) process.exit(0);

// ---------- render with Archify ----------
const candidates = [
  process.env.ARCHIFY_BIN,
  path.join(here, '..', 'vendor', 'archify', 'bin', 'archify.mjs'),
  path.join(here, '..', '..', 'archify', 'bin', 'archify.mjs'),
].filter(Boolean);
const bin = candidates.find((p) => fs.existsSync(p));
if (!bin) {
  console.error('Archify not found. Install it next to this skill (see README) or set ARCHIFY_BIN.');
  process.exit(3);
}
const html = path.join(out, 'dashboard.html');
const r = spawnSync(process.execPath, [bin, 'finalize', 'explainer', draft, html, '--writing', 'off', '--json'], { encoding: 'utf8' });
if (r.status !== 0) {
  console.error(r.stdout || r.stderr);
  process.exit(r.status || 1);
}
console.log(`Dashboard: ${path.resolve(html)}`);
