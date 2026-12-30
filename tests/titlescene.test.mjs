import { readFileSync } from 'node:fs';
import { generateEndlessWorld } from '../src/world/StarterWorld.js';
import { BIOMES } from '../src/config/biomes.js';
import { DESIGN_FOR_STRUCTURE } from '../src/config/starterDesigns.js';
import { MOBS_BY_ID } from '../src/config/mobs.js';
import {
  TITLE_SEED, TITLE_SITE, TITLE_HERDS, ORBIT, titlePlaceBlocks, titleTownBlocks, TOWN, TOWNSFOLK, orbitPose, orbitHeight, messengerPath,
} from '../src/world/titleScene.js';

/**
 * Asked for directly: "When a player opens the game it should show a
 * beautiful generated landscape, with animals roaming around and messengers,
 * maybe one mine and a bandit hut showing."
 */

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };

const { world } = generateEndlessWorld({ seed: TITLE_SEED, land: 0 });
const gen = world.gen;
const site = { ...TITLE_SITE, y: gen.heightAt(TITLE_SITE.x, TITLE_SITE.z) };

// --- the meadow -----------------------------------------------------------------
// TITLE_SITE is findTitleSite's answer written down (the search is a second
// or two of generator reads); these are the things it was chosen for.
ok('it is in the plains', BIOMES[gen.biomeIndexAt(site.x, site.z)]?.id === 'plains');
ok('on dry ground', !gen.waterLevelAt(site.x, site.z));
let grass = 0, n = 0;
for (let a = -20; a <= 20; a += 5) {
  for (let b = -20; b <= 20; b += 5) {
    n++;
    if (world.getBlock(site.x + a, gen.heightAt(site.x + a, site.z + b) - 1, site.z + b) === 1) grass++;
  }
}
ok(`grass underfoot, not sand (${grass}/${n})`, grass >= n * 0.6);

// --- a mine and a bandit camp ---------------------------------------------------
const { blocks, places } = titlePlaceBlocks(site, (x, z) => gen.heightAt(x, z));
ok('an old mine and a bandit camp are laid', places.map((p) => p.kind).sort().join() === 'camp,mine');
ok('both close enough to be in the picture', places.every((p) => Math.hypot(p.x - site.x, p.z - site.z) < ORBIT.radius - 8));
ok('and they come with their blocks', blocks.length > 300);

// --- a finished town in the middle (LAUNCH-18) ------------------------------------
const town = titleTownBlocks(site, (x, z) => gen.heightAt(x, z));
const size = (b) => { const { blocks: bs } = DESIGN_FOR_STRUCTURE.get(b.structure); return [Math.max(...bs.map((c) => c.dx)), Math.max(...bs.map((c) => c.dz))]; };
const boxes = [
  ...TOWN.map((b) => { const [w, d] = size(b); return { id: b.structure, x0: b.dx, z0: b.dz, x1: b.dx + w, z1: b.dz + d }; }),
  ...places.map((p) => ({ id: p.kind, x0: p.x - site.x - p.half, z0: p.z - site.z - p.half, x1: p.x - site.x + p.half, z1: p.z - site.z + p.half })),
];
const clash = [];
boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => { if (a.x0 <= b.x1 && b.x0 <= a.x1 && a.z0 <= b.z1 && b.z0 <= a.z1) clash.push(`${a.id}/${b.id}`); }));
ok(`nothing stands in anything else (${clash.join(' ') || 'none'})`, !clash.length);
ok('the town hall is in it, and homes', ['townhall', 'house', 'townhouse', 'market'].every((id) => TOWN.some((b) => b.structure === id)));
ok('all of it inside the camera\'s circle', boxes.slice(0, TOWN.length).every((b) => Math.hypot(b.x0 / 2 + b.x1 / 2, b.z0 / 2 + b.z1 / 2) < ORBIT.radius - 4));
const cells = new Map(town.blocks.map(([x, y, z, id]) => [`${x},${y},${z}`, id]));
ok(`townsfolk stand on open ground (${TOWNSFOLK.length})`, TOWNSFOLK.every(([dx, dz]) => dz > 1 || !cells.get(`${site.x + dx},${town.y},${Math.floor(site.z + dz)}`)));
ok(`and it is light to build (${cells.size} cells)`, cells.size < 40000);

// --- animals, and who they are ------------------------------------------------
ok('townsfolk come once the loading screen has gone', /if \(!tl\.peopled && dt > 0 && !this\.booting/.test(readFileSync(new URL('../src/Game.js', import.meta.url), 'utf8')));
ok('herds of real animals graze it', TITLE_HERDS.every((h) => MOBS_BY_ID.has(h.type)) && TITLE_HERDS.reduce((s, h) => s + h.n, 0) >= 10);

// --- the camera -----------------------------------------------------------------
const topAt = (x, z) => { for (let y = world.height - 1; y > 0; y--) if (world.getBlock(x, y, z) !== 0) return y; return 0; };
const eyeY = orbitHeight(site, topAt);
ok('it flies over every treetop on its circle', eyeY >= site.y + ORBIT.height);
for (const t of [0, 60, 120, 180]) {
  const p = orbitPose(site, t, eyeY);
  // Its look direction (PlayerController: yaw 0 looks along -z).
  const dir = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) };
  const to = { x: site.x - p.eye.x, z: site.z - p.eye.z };
  const facing = (dir.x * to.x + dir.z * to.z) / Math.hypot(to.x, to.z);
  ok(`at ${t}s it looks in across the meadow, a little down`, facing > 0.95 && p.pitch < 0 && p.pitch > -0.8);
}
ok('it goes round', Math.hypot(orbitPose(site, 0).eye.x - orbitPose(site, 60).eye.x, orbitPose(site, 0).eye.z - orbitPose(site, 60).eye.z) > 10);

// --- messengers cross it ------------------------------------------------------
const m = messengerPath(site, 0), m2 = messengerPath(site, 1);
ok('a messenger walks in from one side and out past the other', Math.hypot(m.from.x - site.x, m.from.z - site.z) > ORBIT.radius
  && Math.hypot(m.to.x - m.from.x, m.to.z - m.from.z) > 2 * ORBIT.radius);
ok('the next comes another way', Math.hypot(m.from.x - m2.from.x, m.from.z - m2.from.z) > 20);

// --- wired in ---------------------------------------------------------------------
const game = readFileSync(new URL('../src/Game.js', import.meta.url), 'utf8');
const uim = readFileSync(new URL('../src/ui/UIManager.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8');
ok('the game opens on it', /this\.openTitle\(\);\s*this\.renderer\.setAnimationLoop/.test(game));
ok('it keeps going behind the worlds screen', /if \(!playing && this\.title\) this\.tickTitle\(dt\);/.test(game));
ok('and comes back when you leave a world', /openHome\(\) \{\s*\/\/[^\n]*\n\s*this\.cb\.onGoHome\?\.\(\);/.test(uim) && /onGoHome: \(\) => \(this\.title \? true : this\.withLoading\('Back to your worlds…', \(\) => this\.openTitle\(\), \{ world: false \}\)\)/.test(game));
ok('the clock holds still on it', /if \(\(playing \|\| watchingTrainingPost\) && !this\.showcase && !this\.title\) this\.dayCycle\.advance\(dt\);/.test(game));
ok('no game controls over it', /body\.at-home #hotbar-wrap/.test(css) && /toggle\('at-home', this\.panels\.isOpen\('blocker'\)\)/.test(uim));

console.log(f ? `\n${f} failed` : '\nall passed');
process.exit(f ? 1 : 0);
