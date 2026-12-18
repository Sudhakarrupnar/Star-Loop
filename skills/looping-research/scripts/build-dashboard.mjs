#!/usr/bin/env node
// Builds the live loop dashboard for one loop folder (loops/<topic>/).
// Usage: node build-dashboard.mjs <loop-folder> [--full] [--no-render]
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
const full = args.includes('--full'); // default: clean status view; --full adds hierarchy, charts, commands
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
if (full) L.push(`- Loops so far: ${loops.length}. Findings: ${all('findings').length} (${count('Verified')} verified, ${count('Likely')} likely, ${count('Unverified')} unverified).`);
if (full) L.push(`- Open problems in the latest report${lastRep ? ` (Report ${lastRep.n})` : ''}: ${lastRep ? lastRep.problems.length : 0}. Corrections to earlier reports: ${all('corrections').length}.`);
if (full) L.push(`- Stop goal: ${stopGoal}.`);
L.push('');
L.push(`@answer scope="Stop goal: ${clean(stopGoal, 44)}"`);
L.push('@meta locale=en', '');

// Flowchart
L.push('## Loop status {#flow}', '');
L.push('Click or hover a step to see what is inside it.', '');
L.push('@workflow id=loop-flow title="Loop flow: agenda, run, report"');
L.push('| role frontend | Agenda |', '| role backend | Research run |', '| role database | Report |', '| role external | Goal |');
const nodes = [], edges = [], steps = [], details = [];
if (!loops.length) {
  L.push('| lane l1 | Loop 1 |');
  nodes.push('| a1 | Agenda 1 (next) | frontend | l1 |');
} else {
  for (const l of loops) L.push(`| lane l${l.n} | Loop ${l.n} |`);
  if (!done) L.push(`| lane l${last.n + 1} | Loop ${last.n + 1} (next) |`);
  for (const l of loops) {
    nodes.push(`| a${l.n} | Agenda ${l.n} | frontend | l${l.n} | block:det-a${l.n} |`);
    details.push([`det-a${l.n}`, l.items.length ? l.items.map((c) => `${c[0]}: ${clean(c[1], 90)}`) : ['No agenda items yet']]);
    nodes.push(`| run${l.n} | Research ${l.n} | backend | l${l.n} | block:det-run${l.n} |`);
    details.push([`det-run${l.n}`, [l.hasReport ? `Done. Worked through ${plural(l.items.length, 'agenda item')}.` : `Running now: ${plural(l.items.length, 'agenda item')}.`]]);
    edges.push(`| a${l.n} > run${l.n} | ${plural(l.items.length, 'item')} |`);
    steps.push(`| st-a${l.n} | Agenda ${l.n} | ${l.n === 1 ? 'Made first, from the starting plan.' : `Built from ${range(l.n - 1, 'Agenda')} and ${range(l.n - 1, 'Report')}.`} ${plural(l.items.length, 'agenda item')}. | loop-flow | a${l.n} |`);
    if (l.hasReport) {
      nodes.push(`| rep${l.n} | Report ${l.n} | database | l${l.n} | block:det-rep${l.n} |`);
      details.push([`det-rep${l.n}`, [...l.findings.map((f) => `${f.id} (${f.status}): ${clean(f.text, 80)}`), ...l.problems.map((p) => `${p.id} open: ${clean(p.text, 80)}`), ...l.corrections.map((c) => `Correction to ${c[0]}: ${clean(c[2] || c[1], 70)}`), `Stop goal met: ${l.met ? 'yes' : 'no'}`]]);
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
if (full && steps.length) L.push('@steps id=loop-steps', ...steps, '');
if (details.length) {
  L.push('## Step details {#details}', '');
  for (const [id, rows] of details) L.push(`@list id=${id}`, ...rows.map((r) => `| ${r} |`), '');
}
if (!full) {
  // Clean view ends here. The full view (--full) adds hierarchy, charts, open problems and commands.
}

// Hierarchy
if (full) {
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
}

// Findings chart
const withFindings = loops.filter((l) => l.findings.length);
if (full && withFindings.length) {
  const series = (s) => withFindings.map((l) => l.findings.filter((f) => f.status === s).length).join(', ');
  const max = Math.max(...withFindings.map((l) => l.findings.length));
  L.push('## How strong is the evidence per loop? {#evidence}', '');
  L.push('```mermaid title="Findings per report, by evidence status (counted from the report tables)"', 'xychart-beta');
  L.push(`  x-axis [${withFindings.map((l) => `"Report ${l.n}"`).join(', ')}]`, `  y-axis "Findings" 0 --> ${max + 1}`);
  L.push(`  bar "Verified" [${series('Verified')}]`, `  bar "Likely" [${series('Likely')}]`, `  bar "Unverified" [${series('Unverified')}]`, '```', '');
}

// Open problems
if (full && lastRep && lastRep.problems.length) {
  L.push(`## What is still open after Report ${lastRep.n}? {#open}`, '');
  L.push('| Problem | Detail |', '| --- | --- |');
  for (const p of lastRep.problems.slice(0, 12)) L.push(`| ${p.id} | ${clean(p.text, 120)} |`);
  L.push('');
}

// Controls: copy a command and paste it in the chat with the AI
const mode = clean(field(log, 'Check-in mode'), 40) || 'every-agenda';
const nextN = !loops.length ? 1 : last.hasReport ? last.n + 1 : last.n;
if (full) {
L.push('## What can you tell the loop next? {#controls}', '');
L.push(`Current check-in mode: **${mode}**. Copy a command and paste it in the chat with the AI.`, '');
L.push(`\`\`\`text title="Approve the agenda and run loop ${nextN}"`, `looping research: approve agenda ${nextN}`, '```', '');
L.push('```text title="Run on its own until the stop goal (auto mode)"', 'looping research: mode auto', '```', '');
L.push('```text title="Ask before every new agenda"', 'looping research: mode every-agenda', '```', '');
L.push('```text title="Pause the loop"', 'looping research: pause', '```', '');
L.push('```text title="Stop and write the final report"', 'looping research: stop', '```', '');
}

const out = path.join(dir, 'dashboard');
fs.mkdirSync(out, { recursive: true });
const draft = path.join(out, 'dashboard.archify.md');
fs.writeFileSync(draft, L.join('\n'));
fs.writeFileSync(path.join(out, 'dashboard.html'), cleanPage());
console.log(`Dashboard: ${path.resolve(path.join(out, 'dashboard.html'))}`);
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
const html = path.join(out, 'archify-view.html');
const r = spawnSync(process.execPath, [bin, 'finalize', 'explainer', draft, html, '--writing', 'off', '--json'], { encoding: 'utf8' });
if (r.status !== 0) {
  console.error(r.stdout || r.stderr);
  process.exit(r.status || 1);
}
console.log(`Archify view: ${path.resolve(html)}`);

// ---------- clean status page (what the user sees) ----------
function cleanPage() {
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const steps = [];
  for (const l of loops) {
    steps.push({ loop: l.n, kind: 'Agenda', state: 'done', rows: l.items.map((c) => [c[0], c[1], c[2] ? `From: ${c[2]}` : '']) });
    steps.push({ loop: l.n, kind: 'Research', state: l.hasReport ? 'done' : 'now', rows: [['', l.hasReport ? `Worked through ${plural(l.items.length, 'agenda item')}.` : `Running now: ${plural(l.items.length, 'agenda item')}.`, '']] });
    if (l.hasReport) steps.push({ loop: l.n, kind: 'Report', state: 'done', rows: [
      ...l.findings.map((f) => [f.id, f.text, f.status]),
      ...l.problems.map((p) => [p.id, p.text, 'Open problem']),
      ...l.corrections.map((c) => [`Fixes ${c[0]}`, c[2] || c[1], 'Correction']),
      ['', `Stop goal met: ${l.met ? 'yes' : 'no'}`, ''],
    ] });
  }
  if (!loops.length) steps.push({ loop: 1, kind: 'Agenda', state: 'next', rows: [['', 'Agenda 1 is written first.', '']] });
  else if (!done && last.hasReport) steps.push({ loop: last.n + 1, kind: 'Agenda', state: 'next', rows: [['', `Will be built from all ${last.n} agendas and reports.`, '']] });
  if (done) steps.push({ loop: last.n, kind: 'Goal', state: 'done', rows: [['', 'Stop goal met.', '']] });
  const byLoop = {};
  steps.forEach((st, i) => (byLoop[st.loop] ||= []).push({ ...st, i }));
  const tag = { Verified: 'v', Likely: 'l', Unverified: 'u', 'Open problem': 'p', Correction: 'c' };
  const rowsHtml = Object.entries(byLoop).map(([n, list]) => `
<section class="loop"><h2>Loop ${n}</h2><div class="chain">${list.map((st, k) => `${k ? '<span class="arrow">→</span>' : ''}<button class="step ${st.kind.toLowerCase()} ${st.state}" data-i="${st.i}" aria-expanded="false">${esc(st.kind)} ${st.kind === 'Goal' ? '' : n}${st.state === 'now' ? '<small>running</small>' : st.state === 'next' ? '<small>next</small>' : ''}</button>`).join('')}</div>
${list.map((st) => `<div class="detail" id="d${st.i}" hidden><h3>${esc(st.kind)} ${st.kind === 'Goal' ? '' : n}</h3><ul>${st.rows.map((r) => `<li>${r[0] ? `<b>${esc(r[0])}</b> ` : ''}${esc(r[1])}${r[2] ? ` <span class="t ${tag[r[2]] || ''}">${esc(r[2])}</span>` : ''}</li>`).join('') || '<li>Nothing yet.</li>'}</ul></div>`).join('')}
</section>`).join('');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(topic)}: loop status</title>
<meta name="claude:search" content="A clean status dashboard for a looping research run. Each loop is a row of steps: Agenda, Research, Report. Clicking a step opens what is inside it.">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#0f1217);--ink:light-dark(#10131a,#e8eaee);--mute:light-dark(#5b6170,#9aa1ae);--line:light-dark(#d9dce2,#2a2f38);--card:light-dark(#f4f5f7,#181c23);--a:#0b4f8a;--r:#c1121f}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1000px;margin:0 auto;padding:32px 16px 64px}
h1{font-size:clamp(26px,4vw,40px);line-height:1.1;margin:0 0 8px}
.status{font-size:19px;margin:0 0 6px}.goal{color:var(--mute);margin:0 0 28px;font-size:15px}
.loop{border-top:1px solid var(--line);padding:18px 0}
h2{font-size:13px;color:var(--mute);margin:0 0 10px;font-weight:600}
.chain{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.arrow{color:var(--mute);font-size:20px}
.step{font:inherit;font-weight:600;min-height:48px;padding:10px 18px;border-radius:10px;border:2px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}
.step small{display:block;font-weight:500;font-size:12px;color:var(--mute)}
.step.agenda{border-color:var(--a)}.step.report{border-color:var(--r)}.step.goal{background:var(--a);color:#fff;border-color:var(--a)}
.step.now{border-style:dashed}.step.next{border-style:dashed;opacity:.65}
.step[aria-expanded=true]{background:var(--ink);color:var(--bg)}
.step:focus-visible{outline:3px solid var(--a);outline-offset:2px}
.detail{margin-top:14px;background:var(--card);border-radius:10px;padding:14px 18px}
.detail h3{margin:0 0 6px;font-size:16px}.detail ul{margin:0;padding-left:18px}.detail li{margin:4px 0}
.t{font-size:12px;padding:1px 8px;border-radius:99px;border:1px solid var(--line);white-space:nowrap}
.t.v{color:#1a7f37}.t.l{color:#9a6700}.t.u,.t.p{color:var(--r)}.t.c{color:var(--a)}
</style></head><body><main>
<h1>${esc(topic)}</h1>
<p class="status">${esc(state)}</p>
<p class="goal">Stop goal: ${esc(stopGoal)}</p>
${rowsHtml}
</main>
<script>{
for (const b of document.querySelectorAll('.step')) b.addEventListener('click', () => {
  const d = document.getElementById('d' + b.dataset.i), open = b.getAttribute('aria-expanded') === 'true';
  const sec = b.closest('.loop');
  sec.querySelectorAll('.step').forEach((x) => x.setAttribute('aria-expanded', 'false'));
  sec.querySelectorAll('.detail').forEach((x) => (x.hidden = true));
  if (!open) { b.setAttribute('aria-expanded', 'true'); d.hidden = false; }
});
}</script></body></html>`;
}
