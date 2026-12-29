import { DEPTHS, deepChunk } from '../world/theDeep.js';
import { deepen } from '../world/deepen.js';
import { VAULT_DEPTHS } from '../world/vault.js';
import { terrainConfig } from '../world/terrainPayload.js';
import { loadingProgress } from '../ui/loading.js';
import { isTransparent, isWater, shapeOf } from '../config/blocks.js';
import { WATER_DIP } from '../render/WaterLook.js';
import { LIBRARY_BOX, librarySite } from '../world/library.js';
import { tabletAt, tabletsIn } from '../world/tablets.js';
import { inMine } from '../world/deepMines.js';
import { TABLETS, TABLETS_BY_ID } from '../config/tablets.js';

/**
 * The deep (UNDER-1), as you go down into it: how dark it is, how far you
 * see, the warning over a hollow, and opening it under a world from before.
 */

/** Blocks under the ground where the light starts to go, and where the last of it is gone. */
const DUSK = 16, DARK = 32;
/** How far you see down there, in blocks: the rock past it is not drawn. */
export const DEEP_SIGHT = { coarse: 100, fine: 120 };
const LOOK_S = 0.25;
/** A drop this long under this little rock is worth a warning. */
const HOLLOW_ROCK = 4, HOLLOW_DROP = 9, HOLLOW_AGAIN_MS = 45000;
/** The light you carry in the dark: a little always, more with a torch or a lantern in hand. */
const OWN_LIGHT = { color: 0xffdfb8, intensity: 2.1, distance: 15, decay: 1, y: 0 };
const TORCH_LIGHT = { color: 0xffb870, intensity: 5, distance: 24, decay: 1, y: 0, flicker: true };
const BRIGHT_ITEMS = /torch|lantern|candle|firefly/;

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Whether your eye is under water: the surface stands a little under the top of its block. */
export function eyeInWater(world, eye) {
  if (!world || !eye) return false;
  const x = Math.floor(eye.x), y = Math.floor(eye.y), z = Math.floor(eye.z);
  if (!world.hasChunk?.(x >> 4, z >> 4)) return false;
  return isWater(world.getBlock(x, y, z)) && (eye.y - y < 1 - WATER_DIP || isWater(world.getBlock(x, y + 1, z)));
}

/** How deep in the dark you are, 0..1, and how high the roof is over you: looked at four times a second, eased every frame. */
export function tickDeep(dt) {
  const p = this.player?.position, gen = this.world?.gen;
  const here = !!(p && gen?.depths && this.world.endless && !this.cube && !this.title);
  this.deepLook = (this.deepLook ?? 0) - dt;
  if (this.deepLook <= 0) {
    this.deepLook = LOOK_S;
    this.deepWant = 0;
    this.roofOver = 0;
    if (here && this.world.hasChunk(Math.floor(p.x) >> 4, Math.floor(p.z) >> 4)) {
      const x = Math.floor(p.x), z = Math.floor(p.z), ground = this.world.surfaceHeight(x, z);
      const down = ground - p.y;
      this.deepWant = clamp01((down - DUSK) / (DARK - DUSK));
      if (this.deepWant > 0) {
        // Under an open shaft the day still comes down to you.
        let y = Math.floor(p.y + 2);
        while (y < ground && open(this.world.getBlock(x, y, z))) y++;
        if (y >= ground) this.deepWant *= 0.35;
        this.roofOver = y - p.y;
      }
    }
  }
  const was = this.deep ?? 0, want = here ? this.deepWant ?? 0 : 0;
  this.deep = Math.abs(want - was) < 0.004 ? want : was + (want - was) * Math.min(1, dt * 1.6);
  this.dayCycle.deep = this.deep;
  this.dayCycle.deepSight = this.deepSight;
  this.dayCycle.under = eyeInWater(this.world, this.camera?.position) ? 1 : 0;
  if (this.deep > 0.9 && this.deepLook === LOOK_S) { this.deepMoments(p, gen); this.lookForTown(p, gen); } else if (this.town && this.deep < 0.5) this.town = null;
  if (this.sound) this.sound.echo = this.deep > 0.5 ? clamp01((this.roofOver - 9) / 22) : 0;
}

/** What you say to yourself the first time in a gallery, and the first time in the library (config/moments.js). */
export function deepMoments(p, gen) {
  if (this.roofOver > 18) this.tellMoment('first_deep');
  const at = librarySite(gen), b = LIBRARY_BOX;
  if (at && p.y >= at.y && p.y < at.y + 16 && p.x >= at.x + b.minX && p.x <= at.x + b.maxX && p.z >= at.z + b.minZ && p.z <= at.z + 19) this.tellMoment('first_library');
  if (inMine(gen, p.x, p.y, p.z)) this.tellMoment('first_mine');
  if (this.duilt?.inventory.countOf('goblin_ledger') > 0) this.tellMoment('first_ledger');
}

/** Place on a tablet (UNDER-3): what is cut into it, kept in the Lore tab from then on. */
export async function readTablet(hit) {
  const d = this.duilt, at = tabletAt(this.world.gen, hit.x, hit.y, hit.z);
  const t = TABLETS_BY_ID.get(at?.id);
  if (!d || !t) return;
  const first = !d.tablets.includes(t.id);
  if (first) {
    d.tablets.push(t.id);
    this.editedAt = Date.now();
    this.sound?.lift?.();
    this.gamification?.checkAchievements(null);
  }
  const all = tabletsIn(this.world.gen).length;
  await this.ui.confirm({ title: t.title, body: t.text, note: t.note, ok: 'Close', cancel: 'Close', look: 'tablet' });
  if (first && this.duilt === d) {
    this.ui?.toast({ kind: 'story', title: `Tablet ${d.tablets.length} of ${all}`,
      body: d.tablets.length >= all ? 'You have read every tablet there is. They are in the Lore tab.' : t.id === TABLETS[0].id ? 'It is kept in the Lore tab. More of them stand in the caves round this one.' : 'It is kept in the Lore tab.', duration: 7000 });
  }
}

const open = (id) => !id || isTransparent(id) || shapeOf(id) !== 'cube';

/** What you light the dark with, for LightManager: null by day and in the open. */
export function carriedLight() {
  if (!(this.deep > 0.05)) return null;
  const light = BRIGHT_ITEMS.test(this.selectedItemId ?? '') ? TORCH_LIGHT : OWN_LIGHT;
  const p = this.player.eyePosition(), d = this.player.lookDirection();
  return { x: p.x + d.x * 0.6 - 0.5, y: p.y - 0.2, z: p.z + d.z * 0.6 - 0.5, light, strength: this.deep };
}

/** After you dig under your feet: a word before the floor of a gallery's roof gives way. */
export function hollowBelow(change) {
  const gen = this.world?.gen;
  if (!gen?.depths || change.next || change.y >= this.player.position.y || this.player.flying) return false;
  const deep = deepChunk(gen, change.x >> 4, change.z >> 4);
  if (!deep || change.y > deep.top + HOLLOW_ROCK) return false;
  let y = change.y - 1, rock = 0;
  while (y > 0 && rock <= HOLLOW_ROCK && !open(this.world.getBlock(change.x, y, change.z))) { y--; rock++; }
  if (rock > HOLLOW_ROCK) return false;
  let drop = 0;
  while (y - drop > 0 && !this.world.getBlock(change.x, y - drop, change.z)) drop++;
  if (drop < HOLLOW_DROP) return false;
  const now = performance.now();
  if (now - (this.hollowTold ?? -Infinity) < HOLLOW_AGAIN_MS) return false;
  this.hollowTold = now;
  this.ui?.toast({ kind: 'challenge', title: 'The rock sounds hollow',
    body: `There is a drop of about ${Math.round(drop / 5) * 5} blocks under your feet. Dig to the side, or build your way down.`, duration: 9000 });
  this.sound?.rumble?.();
  return true;
}

/** Whether this world could have the deep and does not. Where the goblins have cut a key, their vault stays where they said it is. */
export function canOpenDeep() {
  if (this.duilt?.vaultKeys > 0 && this.world?.gen?.depths >= VAULT_DEPTHS) return false;
  return !!(this.duilt && this.world?.endless && this.world.gen && (this.world.gen.depths ?? 0) < DEPTHS && !this.title && !this.peerSession);
}

/** Asked once in a world from before the caves, when nothing else is on the screen. */
export async function offerDeep() {
  const d = this.duilt;
  if (this.deepAsking || !this.canOpenDeep()) return;
  // It has the caves already: what was added to them since goes in without asking again.
  if (this.world.gen.depths > 0) return void await this.openDeep();
  if (d.deepAsked) return;
  this.deepAsking = true;
  const yes = await this.ui.confirm({
    title: 'Open the deep under this land?',
    body: 'Huge caves were found under the rock. Opening them changes only rock below you that nobody has dug or built in. Your buildings, tunnels and stores stay. Later it is in Menu, World.',
    ok: 'Open the deep', cancel: 'Not now',
  });
  this.deepAsking = false;
  if (this.duilt !== d) return;
  d.deepAsked = true;
  this.editedAt = Date.now();
  if (yes === true) await this.openDeep();
}

/** Cuts the caves into this world (world/deepen.js), behind the loading screen. */
export async function openDeep() {
  if (!this.canOpenDeep()) return false;
  const world = this.world, had = world.gen.depths > 0;
  this.duilt.deepAsked = true;
  await this.withLoading('Opening the deep…', async () => {
    const work = deepen(world, { terrain: terrainConfig(world) });
    let at = performance.now();
    for (let step = work.next(); !step.done; step = work.next()) {
      if (performance.now() - at < 40) continue;
      loadingProgress(step.value * 50, 'Opening the deep…');
      await new Promise((r) => setTimeout(r));
      at = performance.now();
    }
    this.terrainWorker?.dispose();
    this.terrainWorker = null;
    this.streamedAt = null;
    this.rebuildAllChunks();
    this.editedAt = Date.now();
  });
  this.saveNow?.();
  this.ui?.toast(had
    ? { kind: 'challenge', title: 'Something new in the deep', body: 'The caves hold more than they did. Everything you dug or built is as it was.', duration: 9000 }
    : { kind: 'challenge', title: 'The deep is open', body: 'Thirty blocks under the lowest ground, the caves begin. Bring torches.', duration: 9000 });
  return true;
}
