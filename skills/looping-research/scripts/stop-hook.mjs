#!/usr/bin/env node
// Claude Code Stop hook: while a loop of this session is running in auto mode, Claude may not stop.
// Any error lets Claude stop: a broken hook must never trap the user's session.
import fs from 'node:fs';
import path from 'node:path';
import { evaluate, loadState, sessionFile } from './loop-state.mjs';

const MAX_IDLE = 3; // stops in a row with no file change: let go instead of repeating forever

try {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  const f = sessionFile(input.session_id);
  const dirs = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [];
  for (const dir of dirs) {
    let r;
    try { r = evaluate(dir, loadState(dir)); } catch { continue; }
    if (!r || r.status !== 'running' || r.mode !== 'auto') continue;
    const print = fs.readdirSync(dir).filter((n) => /\.(md|tsv|json)$/.test(n)).sort()
      .map((n) => { const st = fs.statSync(path.join(dir, n)); return `${n}:${st.size}:${st.mtimeMs}`; }).join('|');
    const mark = path.join(dir, '.stop-hook');
    const old = fs.existsSync(mark) ? JSON.parse(fs.readFileSync(mark, 'utf8')) : {};
    const idle = old.print === print ? old.idle + 1 : 1;
    fs.writeFileSync(mark, JSON.stringify({ print, idle }));
    if (idle > MAX_IDLE) {
      console.log(JSON.stringify({ systemMessage: `Star-Loop: "${path.basename(dir)}" is NOT complete, but it made no progress, so it was allowed to stop. Unfinished: ${r.unfinished.join('; ')}` }));
      break;
    }
    console.log(JSON.stringify({ decision: 'block', reason: `Star-Loop: the loop in ${dir} is not complete.\nUnfinished:\n${r.unfinished.map((u) => `- ${u}`).join('\n')}\nNext: ${r.next}\nIf the user asked to pause or stop, run loop-state.mjs pause or stop on that folder first.` }));
    break;
  }
} catch { /* let Claude stop */ }
