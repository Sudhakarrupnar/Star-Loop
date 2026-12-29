#!/usr/bin/env node
// Builds the live loop dashboard for one loop folder (loops/<topic>/).
// Usage: node build-dashboard.mjs <loop-folder> [--full] [--no-render]
// Writes <loop-folder>/dashboard/dashboard.archify.md, then renders
// <loop-folder>/dashboard/dashboard.html with Archify (if found).
// No dependencies. Node 18+.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
import { evaluate } from './loop-state.mjs';

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
if (!dir || !fs.existsSync(dir)) {
  console.error('Usage: node build-dashboard.mjs <loop-folder> [--no-render]');
  process.exit(2);
}
const noRender = args.includes('--no-render');
const full = args.includes('--full'); // default: clean status view; --full adds hierarchy, charts, commands
const openIt = args.includes('--open'); // open dashboard.html in the browser on the first build (later builds: the page reloads itself)
const here = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), 'utf8') : '');

// ---------- parsing ----------
const clean = (s, max = 60) => {
  let t = String(s ?? '').replace(/\\\|/g, '/').replace(/\\/g, '/').replace(/"/g, "'").replace(/[|{}<>*`\[\]]/g, ' ').replace(/\s+/g, ' ').trim();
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
const project = clean(field(log, 'Project'), 60) || topic;
const workType = clean(field(log, 'Work type'), 30) || 'Research';
const isPreparing = (text) => /^\s*-\s*Status\s*:\s*preparing/im.test(text);

// The verdict comes only from loop-state.mjs. A "Met? yes" line or a final report never means "met".
const verdict = evaluate(dir);
// "Verified" in a report is only a claim. It is shown as verified when a proof or the reviewer backs it.
const PROOF = { run: 'Verified by a run', source: 'Verified: found in the source', confirmed: 'Verified by the reviewer', unproven: 'Claimed, NOT proven', downgraded: 'Not verified (corrected)' };
const proofOf = (id, v) => v?.findings[id] || 'unproven';

const loops = [];
for (let n = 1; n <= 99; n++) {
  const agenda = read(`agenda-${pad(n)}.md`);
  const report = read(`report-${pad(n)}.md`);
  const work = read(`run-${pad(n)}.md`);
  if (!agenda && !report && !work) break;
  const items = rowsWithId(agenda, new RegExp(`^A${n}-\\d+$`));
  const findings = rowsWithId(report, new RegExp(`^R${n}-F\\d+$`)).map((c) => ({
    id: c[0], text: c[1], status: /^\W*verified/i.test(c[3] || '') ? (['run', 'source', 'confirmed'].includes(proofOf(c[0], verdict)) ? 'Verified' : 'Unverified') : /^likely/i.test(c[3] || '') ? 'Likely' : 'Unverified',
  }));
  const problems = rowsWithId(report, new RegExp(`^R${n}-P\\d+$`)).map((c) => ({ id: c[0], text: c[1] }));
  const corrections = rowsWithId(section(report, 'Corrections'), /\S/).filter((c) => !/^earlier id$/i.test(c[0]) && !/^[-:\s]+$/.test(c[0]));
  loops.push({ n, agenda, work, report, hasAgenda: !!agenda, hasReport: !!report && !isPreparing(report), items, findings, problems, corrections });
}
const done = verdict?.status === 'complete';
const ended = done || ['stopped', 'limit-reached'].includes(verdict?.status) || (!verdict && !!read('final-report.md'));
const endText = (v, n) => {
  const after = `after ${n} loop${n === 1 ? '' : 's'}`;
  if (!v) return `Ended ${after}. Goal not confirmed: this loop has no loop-state.json.`;
  return { complete: `Stop goal met ${after}.`, stopped: `Stopped by the user ${after}. Not complete.`, 'limit-reached': `Limit reached ${after}. Not complete.` }[v.status];
};
const last = loops[loops.length - 1];
const lastRep = [...loops].reverse().find((l) => l.hasReport);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const range = (k, w) => (k === 1 ? `${w} 1` : `${w}s 1 to ${k}`);
const all = (k) => loops.flatMap((l) => l[k]);
const count = (s) => all('findings').filter((f) => f.status === s).length;

// ---------- page ----------
const L = [];
const state = !loops.length
  ? verdict?.status === 'waiting-approval' ? 'The checklist is waiting for your approval. No work has started.' : 'No loop has started yet. Agenda 1 comes first.'
  : ended
    ? endText(verdict, loops.length)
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
  if (!ended) L.push(`| lane l${last.n + 1} | Loop ${last.n + 1} (next) |`);
  for (const l of loops) {
    nodes.push(`| a${l.n} | Agenda ${l.n} | frontend | l${l.n} | block:det-a${l.n} |`);
    details.push([`det-a${l.n}`, l.items.length ? l.items.map((c) => `${c[0]}: ${clean(c[1], 90)}`) : ['No agenda items yet']]);
    nodes.push(`| run${l.n} | Research ${l.n} | backend | l${l.n} | block:det-run${l.n} |`);
    details.push([`det-run${l.n}`, [l.hasReport ? `Done. Worked through ${plural(l.items.length, 'agenda item')}.` : `Running now: ${plural(l.items.length, 'agenda item')}.`]]);
    edges.push(`| a${l.n} > run${l.n} | ${plural(l.items.length, 'item')} |`);
    steps.push(`| st-a${l.n} | Agenda ${l.n} | ${l.n === 1 ? 'Made first, from the starting plan.' : `Built from ${range(l.n - 1, 'Agenda')} and ${range(l.n - 1, 'Report')}.`} ${plural(l.items.length, 'agenda item')}. | loop-flow | a${l.n} |`);
    if (l.hasReport) {
      nodes.push(`| rep${l.n} | Report ${l.n} | database | l${l.n} | block:det-rep${l.n} |`);
      details.push([`det-rep${l.n}`, [...l.findings.map((f) => `${f.id} (${f.status}): ${clean(f.text, 80)}`), ...l.problems.map((p) => `${p.id} open: ${clean(p.text, 80)}`), ...l.corrections.map((c) => `Correction to ${c[0]}: ${clean(c[2] || c[1], 70)}`), `Stop goal met: ${done && l.n === last.n ? 'yes' : 'no'}`]]);
      edges.push(`| run${l.n} > rep${l.n} | |`);
      steps.push(`| st-r${l.n} | Report ${l.n} | ${plural(l.findings.length, 'finding')}, ${plural(l.problems.length, 'open problem')}, ${plural(l.corrections.length, 'correction')}. Stop goal met: ${done && l.n === last.n ? 'yes' : 'no'}. | loop-flow | rep${l.n} |`);
      if (l.n < last.n) edges.push(`| rep${l.n} > a${l.n + 1} | ${l.n === 1 ? 'feeds' : '+ all earlier'} |`);
    }
  }
  if (done) {
    nodes.push(`| goal | Goal met | external | l${last.n} |`);
    edges.push(`| rep${last.n} > goal | stop | emphasis |`);
  } else if (!ended && last.hasReport) {
    nodes.push(`| a${last.n + 1} | Agenda ${last.n + 1} | frontend | l${last.n + 1} |`);
    edges.push(`| rep${last.n} > a${last.n + 1} | next | dashed |`);
  }
}
L.push(...nodes, ...edges, '');
if (verdict) {
  L.push(`## What will be checked? Checklist version ${verdict.checklist.version} {#checklist}`, '');
  L.push(verdict.checklist.approved ? 'You approved this checklist.' : 'Waiting for your approval. No work starts before it.', '');
  L.push('| Point | What must be true | How it is checked | State |', '| --- | --- | --- | --- |');
  for (const c of verdict.conditions) L.push(`| ${c.id} | ${clean(c.text, 120)} | ${clean(c.how, 120)} | ${!verdict.checklist.approved ? 'Not started' : c.met ? { run: 'Proven by a run', source: 'Proven by the source', judged: verdict.reviewer ? 'Judged, reviewer agreed' : 'Judged by the AI, not proven' }[c.proof] : clean(c.why, 60)} |`);
  L.push('');
}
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
const mode = clean(field(log, 'Mode'), 40) || 'auto';
const nextN = !loops.length ? 1 : last.hasReport ? last.n + 1 : last.n;
if (full) {
L.push('## What can you tell the loop next? {#controls}', '');
L.push(`Current mode: **${mode}**. Copy a command and paste it in the chat with the AI.`, '');
if (verdict?.status === 'waiting-approval') L.push('```text title="Approve the checklist and start"', 'checklist ok', '```', '');
else L.push(`\`\`\`text title="Approve the agenda and run loop ${nextN}"`, `looping research: approve agenda ${nextN}`, '```', '');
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
const page = path.resolve(path.join(out, 'dashboard.html'));
console.log(`Dashboard: ${page}`);
console.log(`Dashboard URL: ${pathToFileURL(page).href}`);
if (openIt) openOnce(page);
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
  const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');
  // Small Markdown to HTML: headings, tables, lists, paragraphs. Enough for agendas, run notes and reports.
  const md = (text) => {
    const out = []; const lines = text.split('\n'); let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (/^\s*\|/.test(l)) {
        const rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++]));
        const body = rows.filter((r) => !r.every((c) => /^[-:\s]*$/.test(c)));
        if (!body.length) continue;
        const [h, ...rest] = body;
        out.push(`<div class="scroll"><table><thead><tr>${h.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rest.filter((r) => r.some((c) => c)).map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
        continue;
      }
      if (/^\s*[-*]\s+/.test(l)) {
        const items = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ''));
        out.push(`<ul>${items.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>`); continue;
      }
      const h = l.match(/^(#{1,4})\s+(.*)$/);
      if (h) { out.push(`<h${Math.min(h[1].length + 2, 6)}>${inline(h[2])}</h${Math.min(h[1].length + 2, 6)}>`); i++; continue; }
      if (l.trim()) out.push(`<p>${inline(l)}</p>`);
      i++;
    }
    return out.join('');
  };
  // Only steps that exist are shown. A file with "- Status: preparing" shows as preparing.
  const strip = (t) => md(t.replace(/^\s*#\s+.*\n?/, '').replace(/^\s*-\s*Status\s*:.*\n?/im, ''));
  const honest = (t, v) => t.replace(/^(\s*\|\s*(R\d+-F\d+)\s*\|.*\|)\s*\W*verified[^|]*\|\s*$/gim, (_, row, id) => `${row} ${PROOF[proofOf(id, v)]} |`);
  const stepsOf = (d, wt, v) => {
    const rd = (f) => (fs.existsSync(path.join(d, f)) ? fs.readFileSync(path.join(d, f), 'utf8') : '');
    const out = [];
    for (let n = 1; n <= 99; n++) {
      const files = [['Agenda', rd(`agenda-${pad(n)}.md`)], [wt, rd(`run-${pad(n)}.md`)], ['Report', rd(`report-${pad(n)}.md`)]];
      if (!files.some(([, t]) => t)) break;
      for (const [kind, t] of files) if (t) out.push({ loop: n, kind, prep: isPreparing(t), body: strip(kind === 'Report' ? honest(t, v) : t) });
    }
    return out;
  };
  const statusOf = (steps, v, isEnded, nLoops) => {
    const c = steps[steps.length - 1];
    return { cur: c, text: isEnded ? endText(v, nLoops) : v?.status === 'waiting-approval' ? `Waiting for your approval of checklist version ${v.checklist.version}` : v?.status === 'paused' ? `Paused after ${plural(nLoops, 'finished loop')}.` : v?.status === 'no-progress' ? `Paused after ${plural(nLoops, 'finished loop')}: nothing new in the last ${v.quiet} loops. Not complete; waiting for you.` : c ? `Loop ${c.loop}: ${c.kind} ${c.loop} ${c.prep ? 'preparing' : 'prepared'}` : 'Agenda 1 preparing' };
  };
  let uid = 0;
  const rowsOf = (steps) => {
    const byLoop = {};
    steps.forEach((st) => (byLoop[st.loop] ||= []).push({ ...st, i: uid++ }));
    return Object.entries(byLoop).map(([n, list]) => `
<section class="loop"><h2>Loop ${n}</h2><div class="chain">${list.map((st, k) => `${k ? '<span class="arrow">→</span>' : ''}<button class="step ${st.prep ? 'prep' : 'ready'}" data-i="${st.i}" aria-expanded="false"${st.prep ? ' disabled' : ''}>${esc(st.kind)} ${n}<small>${st.prep ? 'preparing…' : 'prepared'}</small></button>`).join('')}</div>
${list.filter((st) => !st.prep).map((st) => `<div class="detail" id="d${st.i}" hidden><div class="dh"><h3>${esc(st.kind)} ${n}</h3><button class="x" aria-label="Close">×</button></div>${st.body}</div>`).join('')}
</section>`).join('');
  };
  // The checklist the user approves, then the live state of every point and test method.
  const checklist = (v) => {
    if (!v) return '';
    const { version, approved, history } = v.checklist;
    const change = history.at(-1);
    const isNew = (c) => version > 1 && change.added.includes(c.id);
    const loose = v.unfinished.filter((u) => !v.conditions.some((c) => u.startsWith(`${c.id}: `)));
    const banner = approved
      ? `<p class="ok">Checklist version ${version} is approved.</p>`
      : `<div class="ask"><b>Your approval is needed. No work starts before it.</b><p>Read the ${plural(v.conditions.length, 'point')} below. In the chat, type <code>checklist ok</code> to start, or type what is missing or wrong and a new version is made.</p></div>`;
    const changed = version > 1 ? `<p>Version ${version}, after you said: “${esc(change.input)}”. ${change.added.length} added${change.dropped.length ? `, ${esc(change.dropped.join(', '))} removed` : ''}.</p>` : '';
    const row = (c) => `<tr><td>${approved ? (c.met ? '<b class="met">✓</b>' : '○') : '○'} ${esc(c.id)}</td><td>${esc(c.text)}${isNew(c) ? ' <mark>new</mark>' : ''}</td><td>${esc(c.how)}</td>${approved ? `<td>${c.met ? `${{ run: 'Proven by a run', source: 'Proven by the source', judged: v.reviewer ? 'Judged, reviewer agreed' : 'Judged by the AI, not proven' }[c.proof]} <small>${esc(c.evidence.join(', '))}</small>` : esc(c.why)}</td>` : ''}</tr>`;
    const tests = approved && v.methods.length ? `<details><summary>Test methods: ${v.methods.filter((m) => m.outcome === 'pass').length} of ${v.methods.filter((m) => !m.retired).length} passed</summary><div class="scroll"><table><thead><tr><th>Method</th><th>Level</th><th>How</th><th>Points</th><th>Result</th></tr></thead><tbody>${v.methods.map((m) => `<tr><td>${esc(m.id)}</td><td>${esc(m.level)}</td><td>${esc(m.text)}</td><td>${esc(m.points.join(', '))}</td><td>${esc(m.outcome)}${m.proof ? ` <code>${esc(m.proof)}</code>` : m.kind === 'judged' ? ' (judgement)' : ''}${m.retired ? `: ${esc(m.retired)}` : ''}</td></tr>`).join('')}</tbody></table></div></details>` : '';
    return `<section class="goal"><h2>Checklist${approved ? `: ${v.conditions.filter((c) => c.met).length} of ${v.conditions.length} points hold` : ` version ${version}`}</h2>${banner}${changed}<div class="scroll"><table><thead><tr><th>Point</th><th>What must be true</th><th>How it is checked</th>${approved ? '<th>State</th>' : ''}</tr></thead><tbody>${v.conditions.map(row).join('')}</tbody></table></div>${tests}${approved && loose.length ? `<p>Not finished: ${esc(loose.join('; '))}.</p>` : ''}<p>Loops: ${v.loops} finished, at least ${v.min}, ${v.maxLoops ? `at most ${v.maxLoops}` : 'no upper limit: it runs until every point holds'}.${v.reviewer ? ` Independent check: ${v.reviewer === 'script' ? 'started by the script' : 'review file handed in, so the script cannot prove who wrote it'}.` : ''}</p></section>`;
  };
  const mainSteps = stepsOf(dir, workType, verdict);
  const { cur, text: status } = statusOf(mainSteps, verdict, ended, verdict ? verdict.loops : loops.length);
  const rowsHtml = rowsOf(mainSteps);
  // Setup sub-loops: folders named setup-<tool>/ inside the loop folder (one per approved install).
  const subs = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name.startsWith('setup-')).map((e) => {
    const d = path.join(dir, e.name);
    const lg = fs.existsSync(path.join(d, 'loop-log.md')) ? fs.readFileSync(path.join(d, 'loop-log.md'), 'utf8') : '';
    const name = clean((lg.match(/^#\s*Loop log:\s*(.+)$/m) || [])[1] || e.name.replace(/^setup-/, 'Install '), 60);
    const st = stepsOf(d, clean(field(lg, 'Work type'), 30) || 'Install', evaluate(d));
    const v = evaluate(d);
    const isDone = v?.status === 'complete';
    const isEnded = isDone || ['stopped', 'limit-reached'].includes(v?.status) || (!v && fs.existsSync(path.join(d, 'final-report.md')));
    const sx = statusOf(st, v, isEnded, v ? v.loops : Math.max(0, ...st.map((x) => x.loop)));
    return `<section class="sub"><h2 class="subh">Setup loop: ${esc(name)}</h2><div class="now small"><span class="dot${isDone || (!isEnded && sx.cur && !sx.cur.prep) ? '' : ' p'}"></span>${esc(isDone ? 'Ready' : sx.text)}</div>${checklist(v)}${rowsOf(st)}</section>`;
  }).join('');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Looping Dashboard</title>
<meta name="claude:search" content="Looping Dashboard for a project. It shows the live status of the current loop step (preparing or prepared) and one row per loop: Agenda, the work step and Report. Clicking a prepared step opens its full content.">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#0f1217);--ink:light-dark(#10131a,#e8eaee);--mute:light-dark(#5b6170,#9aa1ae);--line:light-dark(#d9dce2,#2a2f38);--card:light-dark(#f4f5f7,#181c23);--a:#0b4f8a;--ok:light-dark(#1a7f37,#4ac26b)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;overflow-x:clip}
main{max-width:1000px;margin:0 auto;padding:32px 16px 64px}
h1{font-size:clamp(28px,4vw,42px);line-height:1.05;margin:0 0 6px}
.assign{color:var(--mute);margin:0 0 22px}.assign b{color:var(--ink)}
.now{display:flex;align-items:center;gap:12px;background:var(--card);border-radius:12px;padding:16px 18px;font-size:20px;font-weight:600;margin-bottom:12px}
.dot{width:12px;height:12px;border-radius:50%;background:var(--ok);flex:none}.dot.p{background:#d4a72c;animation:pulse 1.2s infinite}
@keyframes pulse{50%{opacity:.3}}@media(prefers-reduced-motion:reduce){.dot.p{animation:none}}
.loop{border-top:1px solid var(--line);padding:18px 0}
h2{font-size:13px;color:var(--mute);margin:0 0 10px;font-weight:600}
.chain{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.arrow{color:var(--mute);font-size:20px}
.step{font:inherit;font-weight:600;min-height:48px;padding:8px 18px;border-radius:10px;border:2px solid var(--a);background:var(--card);color:var(--ink);cursor:pointer;text-align:left}
.step small{display:block;font-weight:500;font-size:12px;color:var(--ok)}
.step.prep{border-style:dashed;border-color:var(--line);cursor:default}.step.prep small{color:#b0861a}
.step[aria-expanded=true]{background:var(--a);color:#fff}.step[aria-expanded=true] small{color:#fff}
.step:focus-visible,.x:focus-visible{outline:3px solid var(--a);outline-offset:2px}
.detail{margin-top:14px;border:1px solid var(--line);border-radius:12px;padding:6px 18px 14px}
.dh{display:flex;justify-content:space-between;align-items:center}.dh h3{margin:8px 0;font-size:18px}
.x{font:inherit;font-size:22px;width:44px;height:44px;border:0;background:none;color:var(--mute);cursor:pointer}
.detail h3+h3,.detail h4,.detail h5{font-size:15px;margin:14px 0 4px}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px;margin:6px 0}th,td{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}th{color:var(--mute);font-weight:600}
code{overflow-wrap:anywhere}
.goal{padding:4px 0 14px}.goal p{color:var(--mute);margin:8px 0}.goal .met,.goal .ok{color:var(--ok)}.goal small{color:var(--mute)}.goal td:first-child{white-space:nowrap}
.ask{border:2px solid #d4a72c;border-radius:12px;padding:12px 16px;margin:0 0 10px}.ask p{color:var(--ink);margin:4px 0 0}mark{border-radius:4px;padding:0 5px;font-size:12px}summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:600}
.sub{margin-top:28px;border-top:3px solid var(--line);padding-top:8px}.subh{font-size:18px;color:var(--ink);margin:10px 0}.now.small{font-size:16px;padding:10px 14px}
</style></head><body><main>
<h1>Looping Dashboard</h1>
<p class="assign">Looping Dashboard is assigned for your project: <b>${esc(project)}</b></p>
<div class="now"><span class="dot${done || (!ended && verdict?.status !== 'waiting-approval' && cur && !cur.prep) ? '' : ' p'}"></span>${esc(status)}</div>
${checklist(verdict)}
${rowsHtml || (verdict?.status === 'waiting-approval' ? '' : '<section class="loop"><h2>Loop 1</h2><div class="chain"><button class="step prep" disabled>Agenda 1<small>preparing…</small></button></div></section>')}
${subs}
</main>
<script>{
const close = (sec) => { sec.querySelectorAll('.step').forEach((x) => x.setAttribute('aria-expanded', 'false')); sec.querySelectorAll('.detail').forEach((x) => (x.hidden = true)); };
for (const b of document.querySelectorAll('.step:not([disabled])')) b.addEventListener('click', () => {
  const sec = b.closest('.loop'), open = b.getAttribute('aria-expanded') === 'true';
  close(sec);
  if (!open) { b.setAttribute('aria-expanded', 'true'); document.getElementById('d' + b.dataset.i).hidden = false; }
});
for (const x of document.querySelectorAll('.x')) x.addEventListener('click', () => close(x.closest('.loop')));
${ended ? '' : `// Live: reload every 5 seconds while the loop runs, unless the user has a step open.
setInterval(() => { if (!document.querySelector('.step[aria-expanded=true]') && !document.hidden) location.reload(); }, 5000);`}
}</script></body></html>`;
}

// ---------- open in the browser once (Chrome first, else the default browser) ----------
function openOnce(file) {
  const mark = path.join(path.dirname(file), '.opened');
  if (fs.existsSync(mark)) { console.log('Browser: already open; the page reloads itself every few seconds.'); return; }
  const url = pathToFileURL(file).href;
  const tries = process.platform === 'darwin'
    ? [['open', ['-a', 'Google Chrome', url]], ['open', [url]]]
    : process.platform === 'win32'
      ? [['cmd', ['/c', 'start', '', 'chrome', url]], ['cmd', ['/c', 'start', '', url]]]
      : [['google-chrome', [url]], ['google-chrome-stable', [url]], ['chromium', [url]], ['chromium-browser', [url]], ['xdg-open', [url]]];
  const canShow = process.platform !== 'linux' || process.env.DISPLAY || process.env.WAYLAND_DISPLAY;
  if (canShow) {
    for (const [cmd, a] of tries) {
      const r = spawnSync(cmd, a, { stdio: 'ignore', timeout: 15000 });
      if (!r.error && r.status === 0) { fs.writeFileSync(mark, new Date().toISOString()); console.log(`Browser: opened ${url}`); return; }
    }
  }
  console.log('Browser: could not open one here (no browser or no screen). Publish or open the Dashboard URL another way (see SKILL.md, "Show the dashboard").');
}
