import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const scripts = path.resolve(import.meta.dirname, '../skills/looping-research/scripts');
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'star-home-'));
const env = { ...process.env, STAR_LOOP_HOME: home, CLAUDE_CODE_SESSION_ID: 'test-session' };
const node = (file, args, opts = {}) => spawnSync(process.execPath, [path.join(scripts, file), ...args], { encoding: 'utf8', env, ...opts });
const cli = (...a) => node('loop-state.mjs', a);
const status = (d) => JSON.parse(cli('next', d, '--json').stdout);
const folder = (name = 'topic') => { const d = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'star-')), name); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'loop-log.md'), '# Loop log: T\n\n- Project: P\n- Stop goal: all "login" tests pass\n'); return d; };
const loop = (d, n) => { for (const k of ['agenda', 'run', 'report']) fs.writeFileSync(path.join(d, `${k}-0${n}.md`), `# ${k}\n\n- Status: prepared\n\n| ID | Finding | Evidence | Status |\n|---|---|---|---|\n| R${n}-F1 | found | src | Verified |\n\n- Met? yes\n`); };
const review = (d, n, v) => { fs.writeFileSync(path.join(d, `review-0${n}.md`), `# Check ${n}\n\n- Verdict: ${v}\n`); return cli('review', d); };
const dash = (d, ...a) => { const r = node('build-dashboard.mjs', [d, ...a]); return { r, html: fs.readFileSync(path.join(d, 'dashboard/dashboard.html'), 'utf8') }; };
const hook = (id = 'test-session') => { const r = node('stop-hook.mjs', [], { input: JSON.stringify({ session_id: id }) }); assert.equal(r.status, 0); return r.stdout ? JSON.parse(r.stdout) : null; };

test('complete needs 3 loops, every condition and a passed check', () => {
  const d = folder();
  assert.equal(cli('init', d, '--condition', 'a', '--condition', 'b').status, 0);
  loop(d, 1);
  assert.notEqual(cli('tick', d, 'C1', '--evidence', 'R9-F1').status, 0);
  assert.notEqual(cli('tick', d, 'C1', '--evidence', '../x').status, 0);
  cli('tick', d, 'C1', '--evidence', 'R1-F1');
  cli('tick', d, 'C2', '--evidence', 'R1-F1');
  assert.notEqual(review(d, 1, 'pass').status, 0, 'a pass before loop 3 is refused');
  assert.equal(status(d).status, 'running');
  loop(d, 2); loop(d, 3);
  cli('untick', d, 'C2');
  assert.match(cli('review', d).stderr, /Verdict/);
  assert.match(review(d, 3, 'pass').stderr, /C2/);
  cli('tick', d, 'C2', '--evidence', 'R3-F1');
  assert.match(status(d).next, /independent check/);
  assert.equal(review(d, 3, 'pass').status, 0);
  assert.equal(status(d).status, 'complete');
  cli('add', d, '--condition', 'c');
  cli('tick', d, 'C3', '--evidence', 'R3-F1');
  assert.equal(status(d).status, 'running', 'a new condition needs a new check');
  assert.notEqual(cli('review', d).status, 0, 'the old review cannot be recorded twice');
});

test('a failed loop cannot be passed later; the next loop runs', () => {
  const d = folder();
  cli('init', d, '--condition', 'a'); [1, 2, 3].forEach((n) => loop(d, n));
  cli('tick', d, 'C1', '--evidence', 'R3-F1');
  review(d, 3, 'fail');
  assert.match(status(d).next, /Run loop 4/);
  assert.notEqual(review(d, 3, 'pass').status, 0);
  loop(d, 4); review(d, 4, 'pass');
  assert.equal(status(d).status, 'complete');
});

test('limits report what is unfinished, and can be raised', () => {
  const d = folder();
  cli('init', d, '--condition', 'deep part', '--max-loops', '3'); [1, 2, 3].forEach((n) => loop(d, n));
  const s = status(d);
  assert.equal(s.status, 'limit-reached');
  assert.ok(s.unfinished.includes('C1: deep part'));
  assert.match(dash(d, '--no-render').html, /Limit reached after 3 loops\. Not complete\./);
  cli('limit', d, '--max-loops', '5');
  assert.equal(status(d).status, 'running');
  const f = path.join(d, 'loop-state.json');
  fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f)), maxHours: 1, startedAt: '2020-01-01T00:00:00Z' }));
  assert.equal(status(d).status, 'limit-reached');
});

test('the dashboard never says met on its own', () => {
  const d = folder(); loop(d, 1);
  fs.writeFileSync(path.join(d, 'final-report.md'), '# Final');
  assert.doesNotMatch(dash(d, '--no-render').html, /Stop goal met/);
  cli('init', d, '--condition', 'a');
  assert.doesNotMatch(dash(d, '--no-render').html, /Stop goal met/);
  const f = path.join(d, 'loop-state.json');
  fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f)), status: 'complete' }));
  assert.doesNotMatch(dash(d, '--no-render').html, /Stop goal met/, 'a hand-written status has no effect');
  loop(d, 2); loop(d, 3); cli('tick', d, 'C1', '--evidence', 'R3-F1'); review(d, 3, 'pass');
  assert.match(dash(d, '--no-render').html, /Stop goal met after 3 loops/);
});

test('double quotes in the stop goal do not break the Archify view', () => {
  const d = folder(); loop(d, 1); cli('init', d, '--condition', 'say "hi"');
  for (const a of [[], ['--full']]) { const { r } = dash(d, ...a); assert.equal(r.status, 0, r.stderr + r.stdout); }
});

test('setup sub-loops need 2 loops', () => {
  const d = folder('setup-node'); cli('init', d, '--condition', 'a'); loop(d, 1); loop(d, 2);
  cli('tick', d, 'C1', '--evidence', 'R2-F1'); review(d, 2, 'pass');
  assert.equal(status(d).status, 'complete');
});

test('the Stop hook holds a running loop, and lets go when it should', () => {
  fs.rmSync(path.join(home, 'sessions'), { recursive: true, force: true });
  const d = folder(); cli('init', d, '--condition', 'a'); loop(d, 1);
  assert.equal(hook('other-session'), null);
  assert.equal(hook().decision, 'block');
  hook(); hook();
  assert.match(hook().systemMessage, /NOT complete/);
  loop(d, 2);
  fs.appendFileSync(path.join(d, 'lessons.md'), 'x');
  assert.equal(hook().decision, 'block', 'progress holds it again');
  cli('pause', d); assert.equal(hook(), null); cli('resume', d);
  cli('mode', d, 'every-agenda'); assert.equal(hook(), null); cli('mode', d, 'auto');
  cli('stop', d); assert.equal(hook(), null);
});
