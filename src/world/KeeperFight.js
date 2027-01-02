import { GodFight } from './GodFight.js';
import { CALLS } from '../config/deepFloors.js';
import { HELPERS } from '../config/godFight.js';

/**
 * END-3: the Keeper, the guardian of every third floor under the library. He
 * fights as the stone god does (world/GodFight.js) in a hall of 25 blocks with
 * four posts: he charges, and a post stops him. Further down he has more moves,
 * and at half his health he gets one more. The floor under him never falls.
 *
 * `site` is the corner of the hall, `posts` [[x, z]] from it.
 */
const SIZE = 1.3, BODY = 0.95;
/** A floor that never falls, as far as the walls of the hall. */
const firm = (wide) => ({ solid: (x, z) => x > 0 && z > 0 && x < wide && z < wide, tick() {}, crack: () => false, settle() {}, mend() {}, cracking: [] });

export class KeeperFight extends GodFight {
  constructor({ wide, posts, hp, ...rest }) {
    super({ ...rest, kind: 'keeper' });
    Object.assign(this, { wide, posts, most: hp });
    this.floor = firm(wide);
    this.size = SIZE;
    this.angry = false;
    this.helpIn = HELPERS.first;
  }

  get max() { return this.most ?? super.max; }
  get low() { return 0; }
  get high() { return this.max; }
  get own() { return 'charge'; }

  free(x, z) {
    const l = this.local(x, z);
    return l.x > BODY && l.z > BODY && l.x < this.wide - BODY && l.z < this.wide - BODY && !this.pillarAt(x, z, BODY);
  }

  pillarAt(x, z, b) {
    const l = this.local(x, z);
    for (const [px, pz] of this.posts) {
      const key = `${px},${pz}`;
      if (!this.pillars.has(key) && Math.abs(l.x - px - 0.5) <= 0.5 + b && Math.abs(l.z - pz - 0.5) <= 0.5 + b) return { key, x: px, z: pz };
    }
    return null;
  }

  landing(x, z) {
    if (this.free(x, z)) return { x, z };
    for (let r = 1; r <= 10; r++) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, tx = x + Math.sin(a) * r, tz = z + Math.cos(a) * r;
      if (this.free(tx, tz)) return { x: tx, z: tz };
    }
    return { x: this.site.x + this.wide / 2, z: this.site.z + this.wide / 2 };
  }

  /** Never stopped at the end of a stage: he has only the one. */
  takes(p, damage) { return this.safe || this.mood === 'air' ? 0 : damage; }

  tick(p, dt, player) {
    super.tick(p, dt, player);
    p.size = SIZE;
    this.anger(p);
  }

  /** At half his health he gets one more move. */
  anger(p) {
    if (this.angry || p.dead || this.safe || this.mood === 'air' || p.hp > this.max / 2) return;
    this.angry = true;
    this.stage = Math.min(2, this.stage + 1);
    this.fresh = this.stage === 1 ? 'stones' : 'lines';
    this.on('angry', { stage: this.stage });
  }

  // Whoever he calls comes out of the floor of the hall.
  help(dt) {
    if (this.safe) return;
    this.helpIn -= dt;
    if (this.helpIn > 0) return;
    this.helpIn = HELPERS.every;
    this.call(CALLS.come[this.stage], HELPERS.most[this.stage]);
  }
}
