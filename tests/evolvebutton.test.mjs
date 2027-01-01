import { withArticle } from '../src/ui/DuiltUI.js';
import { readFileSync } from 'node:fs';

/**
 * Follow-up to levels.test.mjs and storehouse.test.mjs, which cover
 * StructureRegistry.evolve and tierStatus's canEvolve itself. This checks
 * the UI wiring on top of it: the button the building panel now shows
 * instead of reaching the next level the instant the blocks qualified.
 *
 * Reported directly, clarifying an earlier fix: "the progress is to evolve
 * a building to have a button in the pop up." DuiltUI/Game.js need a DOM and
 * a renderer this suite doesn't have, so — same as editbuilding.test.mjs and
 * buildingcost.test.mjs — the wiring is checked against the source.
 */

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const ui = readFileSync(new URL('../src/ui/DuiltUI.js', import.meta.url), 'utf8');
const game = (readFileSync(new URL('../src/Game.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/game/GameStructures.js', import.meta.url), 'utf8'));
const duiltGame = readFileSync(new URL('../src/duilt/DuiltGame.js', import.meta.url), 'utf8');

// --- the button only shows once tierStatus says the level is reachable -----

// Asked for directly: "Evolve buttons is not available in any pop up of a
// building. Just have a button there to evolve." Always there while there's
// a next level; pressed early, it says what's missing.
ok('the panel always shows Evolve while there is a next level, bright when pressing it works',
  // One price and a button (asked for directly: "buildings should have a
  // cost to evolve just like for building and I click evolve and it should
  // evolve the building").
  /<button class="\$\{ready \? 'primary' : 'secondary cannot'\} building-evolve" \$\{attr\}>/.test(ui)
  && /const plan = d\?\.evolvePlan\(structure, \{ dry: true \}\) \?\? null;\s*const ready = !!plan\?\.ok;/.test(ui));
const reg = readFileSync(new URL('../src/structures/StructureRegistry.js', import.meta.url), 'utf8');
ok('pressed early, it says what is still missing', /reason: missing\.length \? `Still needs \$\{missing\.join\(', '\)\}\.`/.test(reg));
ok('and its cost is item pills, with what you have', /class="evolve-cost">Cost <span class="recipe-cost">\$\{pills\}/.test(ui) && /const bill = plan\?\.bill \?\? next\?\.cost \?\? \{\};/.test(ui));
ok('withArticle does not double up on a tier name that already carries its own',
  withArticle('An Open Pit') === 'an open pit' && withArticle('The High Temple') === 'the high temple' && withArticle('Loft') === 'a loft');
ok('and the panel says it is ready, instead of the old "settles on your next change to it" line',
  // Ready is the button itself, bright, under the level it would reach.
  /<p class="level-next">Next: <strong>\$\{escapeHtml\(next\.name\)\}<\/strong><\/p>/.test(ui)
  && !/settles there on your next change to it/.test(ui));
ok('the click wires to the same onEvolve callback Game.js supplies',
  /data-evolve.*addEventListener\('click', \(\) => actions\.onEvolve\?\.\(\)\)/.test(ui));

// --- Game.js: the button's press goes through the registry, not straight to state --

ok('buildingActions exposes onEvolve alongside change/move/delete',
  /onEvolve: \(\) => this\.evolveBuilding\(structure\)/.test(game));
ok('evolveBuilding asks the registry and only complains on the way back',
  /const r = this\.duilt\.structures\.evolve\(structure\.id\);\s*if \(r\.ok\) this\.duilt\.note\('evolve'\);\s*if \(!r\.ok\)/.test(game)
  // ...after putting in what its plan says can come from the bag.
  && /evolveBuilding\(structure\) \{[\s\S]{0,400}const plan = this\.duilt\.evolvePlan\(structure\);/.test(game));

// --- DuiltUI redraws the open panel off the bus event, not a local call ----

ok('a level reached refreshes the open panel if it is the one that changed',
  /structure:upgraded.*\{[\s\S]{0,300}this\.building\?\.id === structure\?\.id[\s\S]{0,80}this\.showBuilding\(structure, this\.buildingActionsCache\)/.test(ui));
ok('so does a level lost — the demotion path fires the same redraw',
  /structure:downgraded.*\{[\s\S]{0,300}this\.building\?\.id === structure\?\.id[\s\S]{0,80}this\.showBuilding\(structure, this\.buildingActionsCache\)/.test(ui));
ok('the toast names the actual building, not always "storehouse" the way it used to for every leveled building',
  !/Your storehouse is now a/.test(ui)
  && /Your \$\{kind\} is now \$\{withArticle\(name\)\}/.test(ui));

// --- the two places that ask a live building's level pass its own tier -----

ok('storeSummary reads the level relative to what the structure actually stands at',
  /tierStatus\(this\.world, structure\.region, structure\.type, structure\.tier \?\? 0, \{ credit: structure\.credit \}\)/.test(duiltGame));
ok('so does levelSummary — omitting the current tier would read the floor instead, not the button-gated state',
  (duiltGame.match(/tierStatus\(this\.world, structure\.region, structure\.type, structure\.tier \?\? 0, \{ credit: structure\.credit \}\)/g) ?? []).length === 2);

process.exit(f ? 1 : 0);
