#!/usr/bin/env node
// Star-Loop results log checker (techniques T2, T4, T6, T15 in references/loop-techniques.md).
// Usage: node loop-metrics.mjs <loop-folder> [--lower-is-better] [--json]
// Reads <loop-folder>/results.tsv with the header: loop  metric  value  status  change
// Prints the baseline, the best kept result, the gain, a noise score and a plateau warning.
// No dependencies. Node 18+.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
if (!dir) {
  console.error('Usage: node loop-metrics.mjs <loop-folder> [--lower-is-better] [--json]');
  process.exit(2);
}
const lower = args.includes('--lower-is-better');
const asJson = args.includes('--json');
const file = path.join(dir, 'results.tsv');
if (!fs.existsSync(file)) {
  console.error(`No results.tsv in ${dir}. Create it from templates/results.tsv.`);
  process.exit(1);
}

const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#'));
const head = lines.shift().split('\t').map((h) => h.trim().toLowerCase());
const col = (name) => head.indexOf(name);
const need = ['loop', 'value', 'status'];
for (const n of need) if (col(n) < 0) { console.error(`results.tsv header needs a "${n}" column.`); process.exit(1); }

const rows = lines.map((l) => {
  const c = l.split('\t');
  return {
    loop: Number(c[col('loop')]),
    metric: col('metric') >= 0 ? (c[col('metric')] || '').trim() : '',
    value: Number(c[col('value')]),
    status: (c[col('status')] || '').trim().toLowerCase(),
    change: col('change') >= 0 ? (c[col('change')] || '').trim() : '',
  };
}).filter((r) => Number.isFinite(r.loop));

const better = (a, b) => (lower ? a < b : a > b);
const valid = rows.filter((r) => Number.isFinite(r.value) && r.status !== 'crash');
const baseline = valid.find((r) => r.loop === 0) || valid[0];
const kept = valid.filter((r) => r.status === 'keep' || r === baseline);
let best = baseline;
for (const r of kept) if (best && better(r.value, best.value)) best = r;

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
let noise = null;
if (valid.length >= 3) {
  const vals = valid.map((r) => r.value);
  const med = median(vals);
  const mad = median(vals.map((v) => Math.abs(v - med)));
  const gain = best && baseline ? Math.abs(best.value - baseline.value) : 0;
  noise = { mad, gain, score: mad > 0 ? gain / mad : (gain > 0 ? Infinity : 0) };
  noise.verdict = noise.score >= 2 ? 'likely real' : noise.score >= 1 ? 'marginal, repeat the run' : 'within noise';
}

// Plateau: the last 2+ loops gave no new best.
const loopsAfterBest = best ? rows.filter((r) => r.loop > best.loop).length : 0;
const plateau = loopsAfterBest >= 2;
const crashes = rows.filter((r) => r.status === 'crash').length;
let crashRun = 0;
for (let i = rows.length - 1; i >= 0 && rows[i].status === 'crash'; i--) crashRun++;

const out = {
  metric: (baseline && baseline.metric) || (rows[0] && rows[0].metric) || '',
  direction: lower ? 'lower is better' : 'higher is better',
  loops: rows.length,
  baseline: baseline ? { loop: baseline.loop, value: baseline.value } : null,
  best: best ? { loop: best.loop, value: best.value, change: best.change } : null,
  gain: best && baseline ? best.value - baseline.value : null,
  noise,
  plateau,
  loopsSinceBest: loopsAfterBest,
  crashes,
  circuitBreaker: crashRun >= 3,
};

if (asJson) {
  console.log(JSON.stringify(out, null, 2));
} else {
  console.log(`Metric: ${out.metric || '(not named)'} (${out.direction})`);
  console.log(`Loops logged: ${out.loops}, crashes: ${out.crashes}`);
  if (out.baseline) console.log(`Baseline (loop ${out.baseline.loop}): ${out.baseline.value}`);
  if (out.best) console.log(`Best kept (loop ${out.best.loop}): ${out.best.value}${out.best.change ? ` - ${out.best.change}` : ''}`);
  if (out.gain !== null) console.log(`Gain over baseline: ${out.gain}`);
  if (noise) console.log(`Noise check (T6): gain ${noise.gain} vs spread ${noise.mad} = ${Number.isFinite(noise.score) ? noise.score.toFixed(2) : 'inf'}x -> ${noise.verdict}`);
  else console.log('Noise check (T6): needs 3 or more loops');
  if (plateau) console.log(`PLATEAU (T15): ${loopsAfterBest} loops since the last best. Branch out: try 2-3 different directions.`);
  if (out.circuitBreaker) console.log('CIRCUIT BREAKER (T16): 3 crashes in a row. Change the approach or mark the item "needs the user".');
}
