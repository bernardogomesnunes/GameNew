import {
  FRUIT_PLANTS_BY_KIND, POT_BLOCK, FRUIT_FROM, REGROW_DAYS, LOW_STAGE,
  plantBlock, plantOf, isRipeSegment, segmentName, cellsAt, stageAtAge, ageOfStage, pickCount,
} from '../config/fruitPlants.js';

/**
 * Fruit plants in pots (FRUIT-4, POT-10, config/fruitPlants.js). Like
 * Saplings, nothing ticks per plant: each remembers the game day it was sown,
 * and grow() sets its blocks to the look that day count has reached.
 *
 * A record is keyed by the plant's base cell, the one just above the pot:
 *   { x, y, z, kind, at, pickedAt?, regrow? }
 * `at` is the game day it was sown. The stage (1 to 6) comes from its age.
 * Fruit first shows at stage 2; after a pick, `pickedAt` is that day and
 * `regrow` the days (REGROW_DAYS) until it bears again. Saves from FRUIT-4
 * (3 looks, regrow 1 to 2 days) load as they are: the age gives the stage,
 * and a regrow longer than REGROW_DAYS is cut to it.
 */
export class FruitPlants {
  constructor() {
    this.planted = new Map(); // "x,y,z" -> record
  }

  plant(x, y, z, kind, at) {
    this.planted.set(`${x},${y},${z}`, { x, y, z, kind, at });
  }

  get(x, y, z) {
    return this.planted.get(`${x},${y},${z}`) ?? null;
  }

  /** Removes the record at (x, y, z) and returns it, or null. */
  take(x, y, z) {
    const key = `${x},${y},${z}`;
    const rec = this.planted.get(key) ?? null;
    this.planted.delete(key);
    return rec;
  }

  /** The base cell of the plant that has a block at (x, y, z), or null. */
  baseOf(world, x, y, z) {
    let by = y;
    while (plantOf(world.getBlock(x, by - 1, z))) by--;
    return plantOf(world.getBlock(x, by, z)) ? { x, y: by, z } : null;
  }

  /** The stage, 1 to 6, on game day `today`; LOW_STAGE at most while it has no room to climb. */
  stageOn(rec, today) {
    const s = stageAtAge(rec.kind, today - rec.at);
    return rec.blocked ? Math.min(s, LOW_STAGE) : s;
  }

  /** The game day it next bears fruit (or bore it, if that is past). */
  fruitDay(rec) {
    return rec.pickedAt != null ? rec.pickedAt + (rec.regrow ?? REGROW_DAYS) : rec.at + ageOfStage(rec.kind, FRUIT_FROM);
  }

  /** True when the plant carries fruit on game day `today`. */
  ripeOn(rec, today) {
    return this.stageOn(rec, today) >= FRUIT_FROM && today >= this.fruitDay(rec) - 1e-9;
  }

  /** Game hours (rounded up) before it bears fruit: 0 once it does. */
  hoursLeft(rec, today) {
    return Math.max(0, Math.ceil((this.fruitDay(rec) - today) * 24 - 1e-6));
  }

  /** Whole game days before it is ripe: 0 once it is. */
  daysLeft(rec, today) {
    return Math.max(0, Math.ceil(this.fruitDay(rec) - today));
  }

  /** Fruit a pick gives today: by the stage, 0 if it carries none. */
  pickAmount(rec, today, rand = Math.random) {
    return this.ripeOn(rec, today) ? pickCount(this.stageOn(rec, today), rand) : 0;
  }

  /** Marks the plant picked on `today`; it bears again REGROW_DAYS later. */
  markPicked(rec, today) {
    rec.pickedAt = today;
    rec.regrow = REGROW_DAYS;
  }

  /** The blocks the plant should be, bottom to top: [{ dy, id }]. */
  wanted(rec, today) {
    const stage = this.stageOn(rec, today);
    const fruit = this.ripeOn(rec, today);
    const out = [];
    for (let cell = 0; cell < cellsAt(rec.kind, stage); cell++) out.push({ dy: cell, id: plantBlock(rec.kind, segmentName(stage, cell, fruit)) });
    return out;
  }

  /**
   * Brings every loaded plant to the look its days say. Returns the cells it
   * changed as { x, y, z, prev, next }. A plant whose pot is gone, or whose
   * base is no longer its own, is forgotten. A vine or tree with no room for
   * its second cell stays at LOW_STAGE (`blocked`) and still bears. Cells of
   * the same plant above what it now fills (FRUIT-4's 4-high column) are cleared.
   */
  grow(world, today) {
    const changes = [];
    const set = (x, y, z, id) => {
      const prev = world.getBlock(x, y, z);
      if (prev === id) return;
      world.setBlock(x, y, z, id);
      changes.push({ x, y, z, prev, next: id });
    };
    for (const [key, r] of this.planted) {
      if (!world.hasChunk(r.x >> 4, r.z >> 4)) continue;
      const here = plantOf(world.getBlock(r.x, r.y, r.z));
      if (!here || here.kind !== r.kind || world.getBlock(r.x, r.y - 1, r.z) !== POT_BLOCK) { this.planted.delete(key); continue; }
      const full = stageAtAge(r.kind, today - r.at);
      let room = true;
      for (let dy = 1; dy < cellsAt(r.kind, full); dy++) {
        const id = world.getBlock(r.x, r.y + dy, r.z);
        if (!world.inBounds(r.x, r.y + dy, r.z) || (id !== 0 && plantOf(id)?.kind !== r.kind)) room = false;
      }
      r.blocked = !room;
      const want = this.wanted(r, today);
      for (const { dy, id } of want) set(r.x, r.y + dy, r.z, id);
      for (let dy = want.length; plantOf(world.getBlock(r.x, r.y + dy, r.z))?.kind === r.kind && dy < 8; dy++) set(r.x, r.y + dy, r.z, 0);
    }
    return changes;
  }

  toJSON() {
    return [...this.planted.values()].map(({ x, y, z, kind, at, pickedAt, regrow }) => ({
      x, y, z, kind, at, ...(pickedAt != null ? { pickedAt, regrow } : {}),
    }));
  }

  loadJSON(list) {
    this.planted.clear();
    for (const r of Array.isArray(list) ? list : []) {
      if (!Number.isFinite(r?.x) || !Number.isFinite(r?.y) || !Number.isFinite(r?.z) || !Number.isFinite(r?.at) || !FRUIT_PLANTS_BY_KIND.has(r.kind)) continue;
      this.plant(r.x, r.y, r.z, r.kind, r.at);
      if (Number.isFinite(r.pickedAt)) {
        const rec = this.get(r.x, r.y, r.z);
        rec.pickedAt = r.pickedAt;
        // FRUIT-4 waited 1 to 2 days after a pick; POT-10 waits REGROW_DAYS.
        rec.regrow = Number.isFinite(r.regrow) ? Math.min(r.regrow, REGROW_DAYS) : REGROW_DAYS;
      }
    }
  }
}

export { plantOf, isRipeSegment };
