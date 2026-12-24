/**
 * Runs every test file and reports one number.
 *
 * The suite mixes two styles: the Duilt tests print `PASS`/`FAIL` lines because
 * they walk generated worlds and the output is worth reading when one breaks,
 * while the persistence tests use node:test. This runs both and fails the
 * process if anything did.
 *
 * Files run a few at a time (each is its own process and shares nothing), the
 * longest first. The ones that measure time run alone at the end. One at a time
 * took 9.5 of the 20 minutes GitHub gives the job.
 */
import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const files = readdirSync(here).filter((f) => f.endsWith('.test.mjs')).sort();

const LONG = ['settlewet', 'terrain3', 'endless', 'wanderers'].map((n) => `${n}.test.mjs`);
const TIMED = /streaming|meshperf|starter|performance/;

const run = (f) => new Promise((done) => {
  const args = f === 'persistence.test.mjs' ? ['--test', join(here, f)] : [join(here, f)];
  const child = spawn(process.execPath, args);
  const out = [], err = [];
  child.stdout.on('data', (d) => out.push(d));
  child.stderr.on('data', (d) => err.push(d));
  child.on('error', (e) => { err.push(Buffer.from(String(e))); done({ status: 1, out: Buffer.concat([...out, ...err]).toString() }); });
  child.on('close', (status) => done({ status, out: Buffer.concat([...out, ...err]).toString() }));
});

let pass = 0, fail = 0;
function report(f, { status, out }) {
  const p = (out.match(/^PASS /gm) || []).length + (out.match(/^ok \d+ /gm) || []).length;
  let q = (out.match(/^FAIL /gm) || []).length + (out.match(/^not ok \d+ /gm) || []).length;
  // A file that never ran — a syntax error, a bad import, a crash before the
  // first assertion — reported zero of each and the suite exited 0 saying
  // everything passed. Nothing passed. It did not run.
  const crashed = status !== 0 && q === 0;
  if (crashed) q = 1;
  pass += p; fail += q;
  if (q || status !== 0) {
    console.log(`\n--- ${f} (${p} passed, ${crashed ? 'did not run' : `${q} failed`})`);
    console.log(out.split('\n').filter((l) => /^(FAIL|not ok)/.test(l)).join('\n') || out.slice(-1500));
  } else {
    console.log(`ok  ${f.padEnd(26)} ${p} passed`);
  }
}

async function runAll(list, atOnce) {
  const queue = [...list];
  await Promise.all(Array.from({ length: atOnce }, async () => {
    while (queue.length) { const f = queue.shift(); report(f, await run(f)); }
  }));
}

const timed = files.filter((f) => TIMED.test(f));
const rest = files.filter((f) => !TIMED.test(f)).sort((a, b) => LONG.includes(b) - LONG.includes(a));
await runAll(rest, Math.max(1, Math.min(4, availableParallelism())));
await runAll(timed, 1);
console.log(`\n${pass} passed, ${fail} failed across ${files.length} files`);
process.exit(fail ? 1 : 0);
