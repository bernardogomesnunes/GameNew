/**
 * Every browser test in this folder, one at a time (LAUNCH-21).
 *
 *   node tests/run-browser.mjs                all of them
 *   node tests/run-browser.mjs --shard 2/6    the second sixth, for the weekly run
 *   node tests/run-browser.mjs pen quarry     the named ones
 *
 * One that fails is run once more: a shared machine draws slowly at times.
 * Failing twice fails the run, and its output is printed. Needs Playwright's
 * Chromium (or PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH).
 */
import { readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
/** Stops a test that hangs. The longest take 11 minutes on a slow machine. */
const MAX_MS = 20 * 60_000;
/** Tests with more in them than MAX_MS, run in parts: the environment of each. */
const SPLIT = {
  'closeup-budget-browser.mjs': [['390', 2], ['1280', 4]].flatMap(([v, n]) => Array.from({ length: n }, (_, p) => ({ BUDGET_VIEW: v, BUDGET_PART: `${p + 1}/${n}` }))),
  // Eight page loads: 8 minutes on a quick machine, over 12 on a slow one.
  'forgot-password-browser.mjs': [{ FORGOT_VIEW: 'phone' }, { FORGOT_VIEW: 'desktop' }],
};

const args = process.argv.slice(2);
const at = args.indexOf('--shard');
const [part, of] = at >= 0 ? args.splice(at, 2)[1].split('/').map(Number) : [1, 1];
if (!(part >= 1 && part <= of)) { console.error('Use --shard 2/6'); process.exit(2); }
const files = readdirSync(HERE).filter((f) => (f.endsWith('-browser.mjs') && f !== 'run-browser.mjs') || f === 'browser-smoke.mjs').sort()
  .filter((f) => !args.length || args.includes(f.replace('-browser.mjs', '')))
  .flatMap((file) => (SPLIT[file] ?? [{}]).map((env) => ({ file, env })))
  .filter((_, i) => i % of === part - 1);

const once = ({ file, env }) => new Promise((done) => {
  const child = spawn(process.execPath, ['--import', `${HERE}/browser-patience.mjs`, `${HERE}/${file}`], { cwd: dirname(HERE), env: { ...process.env, ...env } });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  const timer = setTimeout(() => { out += `\nstopped after ${MAX_MS / 60_000} minutes`; child.kill('SIGKILL'); }, MAX_MS);
  child.on('close', (code) => { clearTimeout(timer); done({ ok: code === 0, out }); });
});

const failed = [];
for (const test of files) {
  const file = [test.file, ...Object.values(test.env)].join(' ');
  const t0 = Date.now();
  let r = await once(test);
  const again = !r.ok;
  if (again) r = await once(test);
  const secs = Math.round((Date.now() - t0) / 1000);
  console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${file} ${secs}s${again && r.ok ? ' (second try)' : ''}`);
  if (!r.ok) { failed.push(file); console.log(r.out.split('\n').filter((l) => !/THREE\.Clock/.test(l)).slice(-40).join('\n')); }
}
console.log(`\n${files.length - failed.length} passed, ${failed.length} failed${failed.length ? `: ${failed.join(', ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
