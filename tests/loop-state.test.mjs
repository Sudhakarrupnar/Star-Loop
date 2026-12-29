import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const scripts = path.resolve(import.meta.dirname, '../skills/looping-research/scripts');
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'star-home-'));
const env = { ...process.env, STAR_LOOP_HOME: home, CLAUDE_CODE_SESSION_ID: 'test-session' };
const node = (file, args, opts = {}) => spawnSync(process.execPath, [path.join(scripts, file), ...args], { encoding: 'utf8', env, ...opts });
// For tests with a local server: spawnSync would block it.
const later = (file, args, extra = {}) => new Promise((done) => {
  const p = spawn(process.execPath, [path.join(scripts, file), ...args], { env: { ...env, ...extra } });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  p.on('close', (status) => done({ status, out }));
});
const cli = (...a) => node('loop-state.mjs', a);
const ok = (...a) => { const r = cli(...a); assert.equal(r.status, 0, r.stderr); return r; };
const no = (re, ...a) => { const r = cli(...a); assert.notEqual(r.status, 0, 'should be refused'); assert.match(r.stderr, re); };
const status = (d) => JSON.parse(cli('next', d, '--json').stdout);
const put = (d, f, t) => fs.writeFileSync(path.join(d, f), t);
const folder = (name = 'topic') => { const d = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'star-')), name); fs.mkdirSync(d); put(d, 'loop-log.md', '# Loop log: T\n\n- Project: P\n- Stop goal: all "login" tests pass\n'); return d; };
const loop = (d, n, state = 'Likely') => { for (const k of ['agenda', 'run', 'report']) put(d, `${k}-${String(n).padStart(2, '0')}.md`, `# ${k}\n\n- Status: prepared\n\n| ID | Finding | Evidence | Status |\n|---|---|---|---|\n| R${n}-F1 | found | src | ${state} |\n\n- Met? yes\n`); };
const review = (d, n, v, ids = ['C1'], extra = '') => { put(d, `review-0${n}.md`, `# Check ${n} ${extra}\n\n- Verdict: ${v}\n\n${ids.map((i) => `| ${i} | yes | ran it |`).join('\n')}\n`); return cli('review', d); };
const dash = (d, ...a) => { const r = node('build-dashboard.mjs', [d, ...a]); return { r, html: fs.readFileSync(path.join(d, 'dashboard/dashboard.html'), 'utf8') }; };
const hook = (id = 'test-session') => { const r = node('stop-hook.mjs', [], { input: JSON.stringify({ session_id: id }) }); assert.equal(r.status, 0); return r.stdout ? JSON.parse(r.stdout) : null; };
// An approved loop with one point and three methods on different levels.
const start = (d, ...limits) => {
  ok('init', d, '--condition', 'a :: run it', ...limits);
  ok('approve', d, '--version', '1', '--words', 'haan theek hai');
  for (const l of ['unit', 'flow', 'visual']) ok('method', d, '--level', l, '--text', 't', '--for', 'C1');
};
const passAll = (d) => { for (const m of ['M1', 'M2']) ok('run', d, m, '--', process.execPath, '-e', ''); const n = status(d).loops; ok('result', d, 'M3', 'pass', '--evidence', `R${n}-F1`); };

test('no work before the user approves the version that was shown', () => {
  const d = folder();
  no(/how it is checked/, 'init', d, '--condition', 'only a point');
  ok('init', d, '--condition', 'a :: x', '--condition', 'b :: y');
  assert.equal(status(d).status, 'waiting-approval');
  assert.match(dash(d, '--no-render').html, /Your approval is needed/);
  no(/not approved/, 'add', d, '--condition', 'c :: z');
  no(/not approved/, 'run', d, 'M1', '--', 'true');
  no(/what the user said/, 'revise', d, '--condition', 'c :: z');
  ok('revise', d, '--input', 'animation bhi chahiye', '--condition', 'animation runs :: compare frames', '--drop', 'C2');
  no(/version 2/, 'approve', d, '--version', '1', '--words', 'ok');
  no(/--words/, 'approve', d, '--version', '2');
  const { html } = dash(d, '--no-render');
  assert.match(html, /animation bhi chahiye/); assert.match(html, /<mark>new<\/mark>/); assert.doesNotMatch(html, /<td>b<\/td>/);
  loop(d, 1);
  no(/Work started before/, 'approve', d, '--version', '2', '--words', 'ok');
  assert.equal(status(d).loops, 0);
  for (const k of ['agenda', 'run', 'report']) fs.rmSync(path.join(d, `${k}-01.md`));
  ok('approve', d, '--version', '2', '--words', 'haan theek hai');
  assert.equal(status(d).status, 'running');
  assert.match(status(d).next, /test methods/);
  ok('revise', d, '--input', 'ek aur', '--condition', 'd :: z');
  assert.equal(status(d).status, 'waiting-approval', 'a new wish needs a new yes');
});

test('complete needs 3 loops, 3 levels, passed methods and a named confirmation', () => {
  const d = folder(); start(d); loop(d, 1);
  passAll(d);
  assert.match(review(d, 1, 'pass').stderr, /1 of at least 3/);
  loop(d, 2); loop(d, 3);
  assert.match(status(d).next, /recheck/, 'old runs must pass again');
  ok('recheck', d);
  assert.match(status(d).next, /independent check/);
  assert.match(review(d, 3, 'pass', []).stderr, /does not confirm: C1/);
  assert.equal(review(d, 3, 'pass').status, 0);
  assert.equal(status(d).status, 'complete');
  assert.match(dash(d, '--no-render').html, /Stop goal met after 3 loops/);
  ok('add', d, '--condition', 'late :: x');
  assert.equal(status(d).status, 'running');
});

test('a run is proof only if it passed and its output is unchanged', () => {
  const d = folder(); start(d); loop(d, 1);
  assert.match(cli('run', d, 'M1', '--', process.execPath, '-e', 'process.exit(3)').stdout, /fail \(exit code 3\)/);
  assert.match(status(d).conditions[0].why, /M1 fail/);
  no(/could not start/, 'run', d, 'M1', '--', 'no-such-program-xyz');
  assert.match(cli('run', d, 'M1', '--timeout', '1', '--', process.execPath, '-e', 'setTimeout(()=>{},9000)').stdout, /stopped after 1/);
  passAll(d);
  assert.equal(status(d).conditions[0].met, true);
  const f = JSON.parse(fs.readFileSync(path.join(d, 'loop-state.json'))).methods[0].results.at(-1).file;
  fs.appendFileSync(path.join(d, f), 'edited');
  assert.match(status(d).conditions[0].why, /proof changed/);
});

test('"Verified" in a report is shown only with a proof', async () => {
  const d = folder(); start(d); [1, 2, 3].forEach((n) => loop(d, n, '**Verified**')); passAll(d);
  assert.equal(dash(d, '--no-render').html.match(/Claimed, NOT proven/g).length, 3);
  assert.match(review(d, 3, 'pass', ['C1']).stderr, /R1-F1, R2-F1, R3-F1/);
  const srv = http.createServer((q, s) => { s.writeHead(q.url === '/gone' ? 404 : 200, { 'content-type': 'text/html' }); s.end('<p>The tower is <b>330</b>&nbsp;metres tall &amp; made of iron.</p>'); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const u = `http://127.0.0.1:${srv.address().port}`;
  const src = (q, p = '/') => later('loop-state.mjs', ['source', d, 'R1-F1', '--url', u + p, '--quote', q]);
  assert.match((await src('the tower is 500 metres tall')).out, /NOT found/);
  assert.notEqual((await src('too short')).status, 0);
  assert.match((await src('The tower is 330 metres tall', '/gone')).out, /404/);
  assert.equal(status(d).findings['R1-F1'], 'unproven');
  assert.match((await src('The tower is 330 metres tall & made')).out, /pass/);
  srv.close();
  ok('downgrade', d, 'R2-F1', '--reason', 'old');
  assert.equal(review(d, 3, 'pass', ['C1', 'R3-F1'], 'b').status, 0);
  assert.deepEqual(status(d).findings, { 'R1-F1': 'source', 'R2-F1': 'downgraded', 'R3-F1': 'confirmed' });
  const { html } = dash(d, '--no-render');
  for (const t of ['found in the source', 'corrected', 'by the reviewer']) assert.ok(html.includes(t), t);
  assert.equal(status(d).status, 'complete');
});

test('the script can start the reviewer itself', () => {
  const d = folder(); start(d); [1, 2, 3].forEach((n) => loop(d, n)); passAll(d);
  const ai = (out) => ['review', d, '--run', '--', process.execPath, '-e', `let t='';process.stdin.on('data',c=>t+=c).on('end',()=>{if(!/IDs: C1/.test(t))process.exit(1);console.log(${JSON.stringify(out)})})`];
  no(/no usable answer/, ...ai('I am not sure'));
  ok(...ai('# Check\n\n- Verdict: pass\n\n| C1 | yes | ran it again |'));
  assert.equal(status(d).reviewer, 'script');
  assert.equal(status(d).status, 'complete');
});

test('a failed loop cannot be passed later; repeated failures ask for a new approach', () => {
  const d = folder(); start(d);
  for (const n of [1, 2, 3]) { loop(d, n); ok('result', d, 'M3', 'fail', '--evidence', `R${n}-F1`); }
  assert.match(status(d).next, /M3 failed in 3 loops in a row/);
  ok('retire', d, 'M3', '--reason', 'wrong test'); ok('method', d, '--level', 'visual', '--text', 'better', '--for', 'C1');
  ok('run', d, 'M1', '--', process.execPath, '-e', ''); ok('run', d, 'M2', '--', process.execPath, '-e', ''); ok('result', d, 'M4', 'pass', '--evidence', 'R3-F1');
  review(d, 3, 'fail');
  assert.match(status(d).next, /Run loop 4/);
  assert.match(review(d, 3, 'pass').stderr, /already failed/);
  loop(d, 4); ok('recheck', d); assert.equal(review(d, 4, 'pass').status, 0);
  assert.equal(status(d).status, 'complete');
});

test('limits report what is unfinished, and can be raised', () => {
  const d = folder(); start(d, '--max-loops', '3'); [1, 2, 3].forEach((n) => loop(d, n));
  assert.equal(status(d).status, 'limit-reached');
  assert.match(status(d).unfinished.join(), /C1: a/);
  assert.match(dash(d, '--no-render').html, /Limit reached after 3 loops\. Not complete\./);
  ok('limit', d, '--max-loops', '5'); assert.equal(status(d).status, 'running');
  const f = path.join(d, 'loop-state.json');
  put(d, 'loop-state.json', JSON.stringify({ ...JSON.parse(fs.readFileSync(f)), maxHours: 1, startedAt: '2020-01-01T00:00:00Z', status: 'complete' }));
  assert.equal(status(d).status, 'limit-reached', 'a hand-written status has no effect');
});

test('no fixed number of rounds: it goes on past 10 loops while there is progress', () => {
  const d = folder(); start(d);
  assert.equal(status(d).maxLoops, null);
  for (let n = 1; n <= 14; n++) { loop(d, n); if (n % 5 === 0) { ok('method', d, '--level', 'unit', '--text', `new ${n}`, '--for', 'C1'); ok('run', d, `M${3 + n / 5}`, '--', process.execPath, '-e', ''); } }
  assert.equal(status(d).status, 'running');
  assert.match(cli('next', d).stdout, /no upper limit/);
  assert.match(dash(d, '--no-render').html, /no upper limit/);
  ok('limit', d, '--max-loops', '12'); assert.equal(status(d).status, 'limit-reached');
  ok('limit', d, '--none'); assert.equal(status(d).status, 'running');
});

test('nothing new: change the approach after 3 loops, pause and ask after 6, go on when the user says so', () => {
  fs.rmSync(path.join(home, 'sessions'), { recursive: true, force: true });
  const d = folder(); start(d); loop(d, 1); ok('run', d, 'M1', '--', process.execPath, '-e', '');
  const turn = (n) => { loop(d, n); ok('recheck', d); for (const m of ['M2', 'M3']) ok('result', d, m, 'fail', '--evidence', `R${n}-F1`); };
  for (const n of [2, 3]) turn(n);
  assert.doesNotMatch(status(d).next, /nothing new/);
  turn(4); assert.match(status(d).next, /3 loops in a row brought nothing new: change the approach/);
  turn(5); turn(6); assert.equal(status(d).status, 'running');
  loop(d, 7); assert.equal(status(d).status, 'running', 'loop 7 is not tested yet');
  turn(7); assert.equal(status(d).status, 'no-progress');
  assert.match(status(d).unfinished.join(), /C1: a/);
  assert.match(dash(d, '--no-render').html, /nothing new in the last 6 loops\. Not complete; waiting for you/);
  assert.equal(hook(), null, 'the Stop hook lets go');
  ok('resume', d); assert.equal(status(d).status, 'running');
  assert.equal(hook().decision, 'block');
  ok('stop', d);
});

test('the dashboard never says met on its own, and quotes do not break the Archify view', () => {
  const d = folder(); loop(d, 1); put(d, 'final-report.md', '# Final');
  assert.doesNotMatch(dash(d, '--no-render').html, /Stop goal met/);
  const e = folder(); ok('init', e, ...Array.from({ length: 15 }, (_, i) => ['--condition', `point ${i} says "hi" | <b> :: look at \\ it`]).flat());
  for (const a of [[], ['--full']]) { const { r, html } = dash(e, ...a); assert.equal(r.status, 0, r.stderr + r.stdout); assert.doesNotMatch(html, /<b> /); }
  assert.match(fs.readFileSync(path.join(e, 'dashboard/archify-view.html'), 'utf8'), /point 14/);
  assert.match(fs.readFileSync(path.join(e, 'dashboard/archify-view.html'), 'utf8'), /checklist ok/);
});

test('setup sub-loops need no second approval and 2 loops; 0.5 state files still open', () => {
  const d = folder('setup-node'); ok('init', d, '--condition', 'a :: x'); ok('method', d, '--level', 'run', '--text', 't', '--for', 'C1');
  loop(d, 1); loop(d, 2); ok('run', d, 'M1', '--', process.execPath, '-e', ''); review(d, 2, 'pass');
  assert.equal(status(d).status, 'complete');
  const o = folder(); loop(o, 1);
  put(o, 'loop-state.json', JSON.stringify({ version: 1, startedAt: new Date().toISOString(), mode: 'auto', maxLoops: 10, conditions: [{ id: 'C1', text: 'a', evidence: ['R1-F1'] }], reviews: [] }));
  assert.equal(status(o).status, 'running'); assert.equal(status(o).conditions[0].met, true);
});

test('the Stop hook holds an approved loop, waits for the user, and lets go when stuck', () => {
  fs.rmSync(path.join(home, 'sessions'), { recursive: true, force: true });
  const d = folder(); ok('init', d, '--condition', 'a :: x');
  assert.equal(hook(), null, 'waiting for the user is no reason to go on');
  ok('approve', d, '--version', '1', '--words', 'ok'); loop(d, 1);
  assert.equal(hook('other-session'), null);
  assert.equal(hook().decision, 'block'); hook(); hook();
  assert.match(hook().systemMessage, /NOT complete/);
  put(d, 'lessons.md', 'x'); assert.equal(hook().decision, 'block', 'progress holds it again');
  ok('pause', d); assert.equal(hook(), null); ok('resume', d);
  ok('mode', d, 'every-agenda'); assert.equal(hook(), null); ok('mode', d, 'auto');
  ok('stop', d); assert.equal(hook(), null);
});

test('check-domain asks the registry: free, taken, cannot tell', async () => {
  const srv = http.createServer((q, s) => {
    if (q.url === '/dns.json') return s.end(JSON.stringify({ services: [[['test'], [`http://127.0.0.1:${srv.address().port}/`]]] }));
    s.writeHead(q.url.includes('taken') ? 200 : q.url.includes('busy') ? 429 : 404); s.end('{}');
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const c = (...n) => later('check-domain.mjs', n, { STAR_LOOP_RDAP_BOOTSTRAP: `http://127.0.0.1:${srv.address().port}/dns.json` });
  assert.equal((await c('zz-free-1.test')).status, 0);
  assert.equal((await c('zz-free-1.test', 'taken.test')).status, 1);
  for (const n of ['busy.test', 'x.nolist', 'not a name']) assert.equal((await c(n)).status, 2, n);
  srv.close();
});
