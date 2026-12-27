#!/usr/bin/env node
// Decides in code when a loop may stop. The AI records facts; this script gives the verdict.
// State lives in <loop-folder>/loop-state.json. Run without arguments for the commands.
// No dependencies. Node 18+.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MIN_LOOPS = 3;
export const MIN_SETUP_LOOPS = 2; // setup-<tool>/ sub-loops: install, then check
const DEFAULT_MAX_LOOPS = 10;
const MODES = ['auto', 'every-agenda', 'every-report'];
const pad = (n) => String(n).padStart(2, '0');
const stateFile = (dir) => path.join(dir, 'loop-state.json');
const read = (dir, f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), 'utf8') : '');
const preparing = (text) => /^\s*-\s*Status\s*:\s*preparing/im.test(text);

export function loadState(dir) {
  if (!fs.existsSync(stateFile(dir))) return null;
  const s = JSON.parse(fs.readFileSync(stateFile(dir), 'utf8'));
  if (!Array.isArray(s.conditions) || !Array.isArray(s.reviews)) throw new Error(`${stateFile(dir)} is damaged: conditions or reviews is missing.`);
  return s;
}

// Loops count only when their agenda, run and report all exist and none is still "preparing".
export function finishedLoops(dir) {
  let n = 0;
  while (['agenda', 'run', 'report'].every((k) => { const t = read(dir, `${k}-${pad(n + 1)}.md`); return t.trim() && !preparing(t); })) n++;
  return n;
}

const verdictIn = (text) => (text.match(/^\s*-\s*Verdict\s*:\s*(pass|fail)\s*$/im) || [])[1]?.toLowerCase() || '';

const snapshot = (s) => s.conditions.map((c) => `${c.id}=${c.text}<${(c.evidence || []).join(',')}`).join('\n');

// Evidence is a finding ID (R2-F1) that is a row in that report, or a file inside the loop folder.
function evidenceExists(dir, ref) {
  const m = ref.match(/^R(\d+)-F\d+$/);
  if (m) return Number(m[1]) <= finishedLoops(dir) && read(dir, `report-${pad(m[1])}.md`).split('\n').some((l) => l.trim().startsWith('|') && l.split('|')[1].trim() === ref);
  const p = path.resolve(dir, ref);
  return p.startsWith(path.resolve(dir) + path.sep) && fs.existsSync(p) && fs.statSync(p).isFile();
}

// The verdict is worked out from the files each time, so a hand-written "complete" has no effect.
export function evaluate(dir, state = loadState(dir), now = Date.now()) {
  if (!state) return null;
  const loops = finishedLoops(dir);
  const min = path.basename(path.resolve(dir)).startsWith('setup-') ? MIN_SETUP_LOOPS : MIN_LOOPS;
  const met = (c) => !!c.evidence?.length && c.evidence.every((e) => evidenceExists(dir, e));
  const open = state.conditions.filter((c) => !met(c));
  // A pass covers only the conditions and evidence the reviewer saw. Changing them needs a new check.
  const last = state.reviews.filter((r) => r.loop === loops).at(-1);
  const review = last?.verdict === 'pass' && last.checked !== snapshot(state) ? null : last;
  const passed = review?.verdict === 'pass' && verdictIn(read(dir, `review-${pad(loops)}.md`)) === 'pass';
  const unfinished = [];
  if (loops < min) unfinished.push(`${loops} of at least ${min} loops are finished`);
  if (!state.conditions.length) unfinished.push('no completion conditions are written');
  for (const c of open) unfinished.push(`${c.id}: ${c.text}`);
  if (!passed) unfinished.push(review?.verdict === 'fail' ? `the independent check of loop ${loops} failed` : `loop ${loops} has not passed the independent check`);

  const readyForReview = loops >= min && state.conditions.length > 0 && !open.length && !review;
  const overLoops = loops >= state.maxLoops;
  const overTime = !!state.maxHours && now - Date.parse(state.startedAt) >= state.maxHours * 3600e3;
  let status, next;
  if (!unfinished.length) {
    status = 'complete';
    next = 'Write final-report.md, then stop.';
  } else if (state.stopped) {
    status = 'stopped';
    next = 'The user stopped the loop. Write final-report.md with the unfinished list.';
  } else if (overTime || (overLoops && !readyForReview)) {
    status = 'limit-reached';
    next = 'Write final-report.md with the unfinished list. Do not call the goal met.';
  } else if (state.paused) {
    status = 'paused';
    next = `Paused: ${state.paused}. Continue with the "resume" command.`;
  } else {
    status = 'running';
    next = readyForReview
      ? `Get an independent check of loop ${loops}: a fresh reviewer writes review-${pad(loops)}.md, then run the "review" command.`
      : `Run loop ${loops + 1}. Build its agenda from everything unfinished.`;
  }
  return { status, loops, min, maxLoops: state.maxLoops, maxHours: state.maxHours || null, mode: state.mode, next, unfinished,
    conditions: state.conditions.map((c) => ({ id: c.id, text: c.text, met: met(c), evidence: c.evidence || [] })) };
}

// ---------- which loops belong to this Claude Code session (read by stop-hook.mjs) ----------
export const sessionFile = (id) => path.join(process.env.STAR_LOOP_HOME || path.join(os.homedir(), '.star-loop'), 'sessions', `${String(id).replace(/[^\w-]/g, '_')}.json`);
function rememberSession(dir) {
  const id = process.env.CLAUDE_CODE_SESSION_ID;
  if (!id) return;
  try {
    const f = sessionFile(id);
    const dirs = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [];
    const full = path.resolve(dir);
    if (dirs.includes(full)) return;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify([...dirs, full]));
  } catch (e) {
    console.error(`Note: the Stop hook cannot watch this loop (${e.message}).`);
  }
}

export function saveState(dir, state) {
  const tmp = `${stateFile(dir)}.tmp`;
  state.status = evaluate(dir, state).status; // for people reading the file; never read back
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n');
  fs.renameSync(tmp, stateFile(dir));
}

const USAGE = `Usage: node loop-state.mjs <command> <loop-folder> [options]
  init <dir> --condition "..." [--condition "..."] [--max-loops ${DEFAULT_MAX_LOOPS}] [--max-hours N] [--mode auto]
  next <dir>                             what to do now, and what is unfinished (--json for data)
  add <dir> --condition "..."            add a completion condition found later
  tick <dir> C1 --evidence R2-F1[,file]  a condition is met; the evidence must exist
  untick <dir> C1                        a condition is no longer met
  review <dir>                           record review-NN.md of the last finished loop ("- Verdict: pass" or "fail")
  limit <dir> --max-loops N | --max-hours N
  mode <dir> auto|every-agenda|every-report
  pause <dir> "reason" | resume <dir> | stop <dir>   only when the user asks`;

function main() {
  const [cmd, dir, ...rest] = process.argv.slice(2);
  const fail = (m) => { console.error(m); process.exit(2); };
  if (!cmd || !dir) fail(USAGE);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) fail(`No such loop folder: ${dir}`);
  const opts = {}, pos = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--json') opts.json = [true];
    else if (rest[i].startsWith('--')) {
      if (rest[i + 1] === undefined) fail(`${rest[i]} needs a value.`);
      (opts[rest[i].slice(2)] ||= []).push(rest[++i]);
    } else pos.push(rest[i]);
  }
  const number = (name, int) => {
    if (!opts[name]) return undefined;
    const v = Number(opts[name][0]);
    if (!(v > 0) || (int && !Number.isInteger(v))) fail(`--${name} needs a positive ${int ? 'whole ' : ''}number.`);
    return v;
  };
  const maxLoops = number('max-loops', true), maxHours = number('max-hours');
  const texts = (opts.condition || []).map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
  let s = loadState(dir);

  if (cmd === 'init') {
    if (s) fail('This loop already has a loop-state.json. Use "next" to continue it.');
    if (!texts.length) fail('Write at least one --condition: what must be true for the task to be complete?');
    const mode = opts.mode?.[0] || 'auto';
    if (!MODES.includes(mode)) fail(`Mode must be one of: ${MODES.join(', ')}`);
    s = { version: 1, startedAt: new Date().toISOString(), mode, maxLoops: maxLoops || DEFAULT_MAX_LOOPS, maxHours: maxHours || null,
      conditions: texts.map((text, i) => ({ id: `C${i + 1}`, text, evidence: [] })), reviews: [], paused: '', stopped: false };
  } else if (!s) fail('No loop-state.json here. Run "init" first.');
  else if (cmd === 'add') {
    if (!texts.length) fail('add needs --condition "..."');
    for (const text of texts) s.conditions.push({ id: `C${s.conditions.length + 1}`, text, evidence: [] });
  } else if (cmd === 'tick' || cmd === 'untick') {
    const c = s.conditions.find((x) => x.id === pos[0]);
    if (!c) fail(`Unknown condition "${pos[0] || ''}". Known: ${s.conditions.map((x) => x.id).join(', ')}`);
    const ev = cmd === 'tick' ? (opts.evidence || []).join(',').split(',').map((x) => x.trim()).filter(Boolean) : [];
    if (cmd === 'tick' && !ev.length) fail('tick needs --evidence, for example --evidence R2-F1');
    const missing = ev.filter((e) => !evidenceExists(dir, e));
    if (missing.length) fail(`Evidence not found: ${missing.join(', ')}. Use a finding ID from a finished report or a file in the loop folder.`);
    c.evidence = ev;
  } else if (cmd === 'review') {
    const n = finishedLoops(dir);
    if (!n) fail('No loop is finished yet.');
    if (s.reviews.some((r) => r.loop === n && r.verdict === 'fail')) fail(`Loop ${n} already failed its check. Run loop ${n + 1}; a failed loop cannot be passed later.`);
    const v = verdictIn(read(dir, `review-${pad(n)}.md`));
    if (!v) fail(`review-${pad(n)}.md needs a line "- Verdict: pass" or "- Verdict: fail".`);
    const hash = crypto.createHash('sha256').update(read(dir, `review-${pad(n)}.md`)).digest('hex');
    if (s.reviews.some((r) => r.hash === hash)) fail(`review-${pad(n)}.md is already recorded. A new check needs a new review.`);
    if (v === 'pass') {
      const now = evaluate(dir, s);
      if (n < now.min) fail(`Only ${n} of at least ${now.min} loops are finished. A pass counts from loop ${now.min}.`);
      const left = now.conditions.filter((c) => !c.met).map((c) => c.id);
      if (left.length) fail(`These conditions are still open: ${left.join(', ')}. Tick them with evidence before the final check.`);
    }
    s.reviews.push({ loop: n, verdict: v, hash, checked: snapshot(s), at: new Date().toISOString() });
  } else if (cmd === 'limit') {
    if (!maxLoops && !maxHours) fail('limit needs --max-loops or --max-hours.');
    if (maxLoops) s.maxLoops = maxLoops;
    if (maxHours) s.maxHours = maxHours;
  } else if (cmd === 'mode') {
    if (!MODES.includes(pos[0])) fail(`Mode must be one of: ${MODES.join(', ')}`);
    s.mode = pos[0];
  } else if (cmd === 'pause') s.paused = pos.join(' ') || 'asked by the user';
  else if (cmd === 'resume') { s.paused = ''; s.stopped = false; }
  else if (cmd === 'stop') s.stopped = true;
  else if (cmd !== 'next') fail(USAGE);

  if (cmd !== 'next') saveState(dir, s); // reading is not progress for the Stop hook
  rememberSession(dir);
  const r = evaluate(dir, s);
  if (opts.json) return console.log(JSON.stringify(r, null, 2));
  console.log(`Status: ${r.status} (${r.loops} finished, at least ${r.min}, at most ${r.maxLoops}${r.maxHours ? `, ${r.maxHours} hours` : ''})`);
  for (const c of r.conditions) console.log(`[${c.met ? 'x' : ' '}] ${c.id} ${c.text}${c.met ? ` (${c.evidence.join(', ')})` : ''}`);
  if (r.unfinished.length) console.log(`Unfinished:\n${r.unfinished.map((u) => `- ${u}`).join('\n')}`);
  console.log(`Next: ${r.next}`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main();
