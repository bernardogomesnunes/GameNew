import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { World } from '../src/world/World.js';
import { ChunkGen } from '../src/world/ChunkGen.js';
import { DEPTHS } from '../src/world/theDeep.js';
import { PlayerController } from '../src/player/PlayerController.js';
import { sightsFrom, clearTo, heightOf } from '../src/world/sights.js';
import { landmarksFor } from '../src/world/landmarks.js';
import { sightFaces } from '../src/render/SightView.js';
import { HOLD_SECONDS, GLASS_FOV, lookThrough, putGlassAway, tickGlass, zoomGlass, sightName } from '../src/game/GameGlass.js';
import { DuiltGame } from '../src/duilt/DuiltGame.js';
import { DESIGN_FOR_STRUCTURE } from '../src/config/starterDesigns.js';
import { STRUCTURES_BY_ID } from '../src/config/structures.js';
import { SPYGLASS, isSpyglass, turned, facingOf } from '../src/config/blocks.js';
import { RECIPES_BY_ID } from '../src/config/recipes.js';
import { ITEM_FOR_BLOCK } from '../src/config/items.js';
import { swingLabel } from '../src/Game.js';

/**
 * LAUNCH-40, a first look outside: a Lookout at Age 4, and the spyglass on it.
 * Your border is shut until Age 10, and this shows what is past it.
 */

let f = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f++; };
globalThis.window ??= { addEventListener() {}, removeEventListener() {} };

// --- the tower -------------------------------------------------------------------

/** Walks the ring of steps from the ground to a floor at `top`, then on to `exit`. Returns how high it ended. */
function climb(id, top, exit) {
  const RING = [[2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4], [2, 3]];
  const w = new World({ sizeX: 32, sizeZ: 32, height: 48 });
  for (let x = 0; x < 32; x++) for (let z = 0; z < 32; z++) w.setBlock(x, 0, z, 3);
  for (const b of DESIGN_FOR_STRUCTURE.get(id).blocks) w.setBlock(10 + b.dx, 1 + b.dy, 10 + b.dz, b.type);
  const p = new PlayerController(w, new THREE.Object3D(), { x: 12.5, y: 1, z: 9 });
  for (const [i, j] of [...Array.from({ length: top + 1 }, (_, k) => RING[k % 8]), ...exit]) {
    for (let n = 0; n < 240; n++) {
      const dx = 10 + i + 0.5 - p.position.x, dz = 10 + j + 0.5 - p.position.z;
      if (Math.hypot(dx, dz) < 0.12) break;
      p.yaw = Math.atan2(-dx, -dz);
      p.externalMove.z = 0.6;
      p.update(1 / 60);
    }
  }
  p.externalMove.z = 0;
  for (let n = 0; n < 60; n++) p.update(1 / 60);
  return p.position.y - 1;
}

const spec = STRUCTURES_BY_ID.get('lookout');
ok('a Lookout can be built from Age 4, and no goal asks for one', spec?.age === 4 && spec.optional === true);
const up = climb('lookout', 14, [[1, 4], [1, 3], [2, 2], [3, 2]]);
ok(`you can walk up it to the spyglass without a jump (${up} blocks up)`, up === 15);
const camp = climb('camp_lookout', 8, [[3, 2]]);
ok(`and up the Camp Lookout, which has the same stair (${camp} blocks up)`, camp === 9);
const glassAt = DESIGN_FOR_STRUCTURE.get('lookout').blocks.find((b) => isSpyglass(b.type));
ok('the design has its spyglass on the floor on top', glassAt?.dy === 15);

// --- the spyglass itself -----------------------------------------------------------

const made = RECIPES_BY_ID.get('spyglass');
ok('made at the workbench from Age 4, from planks and the first glass', made?.station === 'workbench' && made.age === 4 && made.inputs.glass === 2 && made.inputs.planks === 4);
ok('it turns, and is one item whichever way it stands', [1, 2, 3].every((k) => facingOf(turned(SPYGLASS, k)) === k && isSpyglass(turned(SPYGLASS, k)) && ITEM_FOR_BLOCK.get(SPYGLASS + k) === 'spyglass'));
ok('pointed at one, the button says Look', swingLabel(SPYGLASS + 2) === 'Look');
const input = readFileSync(new URL('../src/game/GameInput.js', import.meta.url), 'utf8');
ok('a tap looks through it, whatever you hold', /isSpyglass\(aimed\.block\)[^\n]*return places\(\)|isSpyglass\(aimed\.block\) \|\| aimed\.block === WAR_STANDARD/.test(input));

// --- what it sees -----------------------------------------------------------------

{
  let low = 0, high = 0, worst = Infinity, slow = 0;
  for (let k = 1; k <= 12; k++) {
    const gen = new ChunkGen({ seed: k * 977, height: 200, homeX: 0, homeZ: 0, depths: DEPTHS });
    const ground = gen.heightAt(20, 20) + 1, at = (y) => sightsFrom(gen, { x: 20, y: ground + y, z: 20 }, 836);
    landmarksFor(gen);
    const t = performance.now(), top = at(16.6);
    slow = Math.max(slow, performance.now() - t);
    low += at(1.6).length; high += top.length; worst = Math.min(worst, top.length);
    if (k === 1) {
      ok('nearest first, each with its height and how far', top.every((s, i) => s.top > s.y && (!i || s.far >= top[i - 1].far)));
      ok('and all of them past the border of Age 4', top.every((s) => Math.max(Math.abs(s.x), Math.abs(s.z)) > 64));
    }
  }
  ok(`the tower sees more than the ground does (${(low / 12).toFixed(1)} places against ${(high / 12).toFixed(1)})`, high > low * 1.5);
  ok(`in every land it sees at least five (fewest ${worst})`, worst >= 5);
  ok(`working out what is in sight takes a moment, once (${slow.toFixed(0)} ms at worst)`, slow < 400);
  const flat = { heightAt: () => 100 }, hill = { heightAt: (x) => (x > 90 && x < 110 ? 130 : 100) };
  const place = { x: 200, y: 101, z: 0, half: 5, blocks: [[0, 6, 0, 3]] };
  ok('a hill in the way hides a place', clearTo(flat, { x: 0, y: 118, z: 0 }, place) && !clearTo(hill, { x: 0, y: 118, z: 0 }, place) && heightOf(place) === 6);
}
{
  const cube = []; for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) for (let z = 0; z < 3; z++) cube.push([x, y, z, 3]);
  ok('a place is drawn by its outer faces alone', sightFaces(cube).index.length / 6 === 9 * 5);
}

// --- looking through it -----------------------------------------------------------

{
  const gen = new ChunkGen({ seed: 977, height: 200, homeX: 0, homeZ: 0, depths: DEPTHS });
  const world = new World({ height: 200, gen }), y = gen.heightAt(20, 20) + 16;
  world.setBlock(20, y, 19, SPYGLASS);
  const camera = new THREE.PerspectiveCamera(75, 2, 0.05, 1200), player = new PlayerController(world, camera, { x: 20.5, y, z: 20.5 });
  const d = new DuiltGame({ scene: new THREE.Scene(), world }), labels = [];
  const game = {
    world, camera, player, duilt: d, scene: new THREE.Scene(), horizon: 950, renderDistance: 184, controls: { fov: 75 }, isPlaying: true,
    ui: { setActionLabels: (...l) => labels.push(l), defaultActionLabels: () => ['Break', 'Place'], isTouch: true, toast() {} },
    spyglassUI: { open() {}, close() {}, update(marks, cam, line) { this.marks = marks; this.line = line; } },
    setZoom(k) { camera.fov = 75 * k; camera.updateProjectionMatrix(); }, lookThrough, putGlassAway, tickGlass, zoomGlass,
  };
  game.scene.fog = new THREE.Fog(0xffffff, 332, 950);
  player.view = 'behind';
  game.lookThrough({ x: 20, y, z: 19 });
  for (let i = 0; i < 90; i++) game.tickGlass(1 / 60);
  ok('it closes in on the land, through your own eyes', Math.abs(camera.fov - GLASS_FOV[0]) < 0.1 && player.view === 'first' && labels[0].join() === 'Zoom,Let go');
  ok('and the rail and the trees round you are too near to show', camera.near > 40);
  const before = player.yaw; player.look(0.1, 0);
  ok('you turn slower through it', Math.abs(before - player.yaw) < 0.04);
  const s = game.glass.sights.find((q) => q.place.blocks?.length), eye = player.eyePosition();
  const aim = () => { player.yaw = Math.atan2(-(s.x - eye.x), -(s.z - eye.z)); player.pitch = Math.atan2((s.y + s.top) / 2 - eye.y, s.far); };
  aim();
  for (let i = 0; i < HOLD_SECONDS * 60 * 0.6; i++) game.tickGlass(1 / 60);
  const early = d.sighted.has(`${s.kind}@${s.x},${s.z}`);
  for (let i = 0; i < HOLD_SECONDS * 60; i++) game.tickGlass(1 / 60);
  ok(`holding ${sightName(s.kind)} in the middle for a moment puts it on your map`, !early && d.sightedPlaces().some((p) => p.kind === s.kind && p.x === s.x && p.z === s.z && p.sighted) && /^You sighted /.test(game.spyglassUI.line));
  ok('but it is not found: that takes walking there', d.foundPlaces().length === 0);
  game.zoomGlass();
  for (let i = 0; i < 120; i++) game.tickGlass(1 / 60);
  ok('Zoom goes closer still', Math.abs(camera.fov - GLASS_FOV[1]) < 0.1);

  const kept = new DuiltGame({ scene: new THREE.Scene(), world });
  kept.loadJSON(JSON.parse(JSON.stringify(d.toJSON())));
  ok('the save keeps it', kept.sightedPlaces().length === d.sightedPlaces().length && kept.sightedPlaces().length > 0);
  kept.found.add(`${s.kind}@${s.x},${s.z}`);
  ok('and walking there makes it a found place, once on the map', !kept.sightedPlaces().some((p) => p.x === s.x && p.z === s.z));

  player.position.x += 1;
  game.tickGlass(1 / 60);
  ok('a step away puts it down, and everything is as it was', !game.glass && camera.fov === 75 && camera.near < 1 && player.view === 'behind' && player.lookScale === 1 && game.scene.fog.near === 332.5);
}

console.log(f ? `${f} FAILED` : 'ALL PASS');
process.exit(f ? 1 : 0);
