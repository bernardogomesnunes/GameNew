import { DEPTHS, deepChunk } from '../world/theDeep.js';
import { deepen } from '../world/deepen.js';
import { terrainConfig } from '../world/terrainPayload.js';
import { loadingProgress } from '../ui/loading.js';
import { isTransparent, shapeOf } from '../config/blocks.js';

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
  if (this.sound) this.sound.echo = this.deep > 0.5 ? clamp01((this.roofOver - 9) / 22) : 0;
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

/** Whether this world could have the deep and does not. */
export function canOpenDeep() {
  return !!(this.duilt && this.world?.endless && this.world.gen && (this.world.gen.depths ?? 0) < DEPTHS && !this.title && !this.peerSession);
}

/** Asked once in a world from before the caves, when nothing else is on the screen. */
export async function offerDeep() {
  const d = this.duilt;
  if (d.deepAsked || this.deepAsking || !this.canOpenDeep()) return;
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
  const world = this.world;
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
  this.ui?.toast({ kind: 'challenge', title: 'The deep is open', body: 'Thirty blocks under the lowest ground, the caves begin. Bring torches.', duration: 9000 });
  return true;
}
