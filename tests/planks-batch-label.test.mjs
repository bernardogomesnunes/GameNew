import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RECIPES_BY_ID } from '../src/config/recipes.js';

// Owner, 1 December: "workbench gives me 8 per 1". The ×8 button made 8 runs
// (8 logs, 16 planks) and read as 8 planks per log. It now says what it makes.
assert.equal(RECIPES_BY_ID.get('planks').output.count, 2, 'a log is two planks by hand or at the workbench');
assert.equal(RECIPES_BY_ID.get('bench_planks').output.count, 3, 'a log is three planks at the planing bench');
for (const id of ['planks', 'bench_planks']) assert.deepEqual(RECIPES_BY_ID.get(id).inputs, { wood: 1 });
console.log('PASS a log gives 2 planks at the workbench and 3 at the planing bench');

const ui = readFileSync(new URL('../src/ui/DuiltUI.js', import.meta.url), 'utf8');
assert.ok(/×\$\{r\.maxBatch\} · makes \$\{r\.study \? r\.maxBatch : r\.output\.count \* r\.maxBatch\}/.test(ui), 'the batch button names the total it makes');
console.log('PASS the batch button says how many it makes in total');
