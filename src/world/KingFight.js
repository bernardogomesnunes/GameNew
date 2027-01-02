import { KeeperFight } from './KeeperFight.js';
import { KING, HALL } from '../config/kingFight.js';

/**
 * PLAY-47: the Sky King, in his throne room with the doors shut. He fights as
 * the Keeper does (world/KeeperFight.js): he charges, and a pillar stops him.
 * With a third of his health gone light falls from the roof, and with two
 * thirds gone he draws lines over the floor. Only your own blows count: the
 * army holds the doors.
 *
 * `site` is the corner of the hall inside its walls, a block under its floor.
 */
export class KingFight extends KeeperFight {
  constructor(opts) {
    super({ ...opts, wide: HALL.wide, posts: HALL.posts, hp: opts.hp ?? KING.hp, stage: 0 });
    this.kind = 'sky_king';
    const { dais, wide, long } = HALL;
    // Where a mark on the floor can be seen: not under the step.
    this.floor.solid = (x, z) => x > 0 && z > 0 && x < wide && z < long && !(z >= dais.z0 && x >= dais.x0 && x < dais.x1);
    this.size = KING.size;
    this.t = KING.rise;
  }

  /** How high the floor is at (x, z): the step before the throne is a block up. */
  lift(x, z) {
    const l = this.local(x, z), d = HALL.dais;
    return l.z >= d.z0 && l.x >= d.x0 && l.x < d.x1 ? 1 : 0;
  }

  free(x, z) {
    const l = this.local(x, z), b = KING.body, t = HALL.throne;
    if (l.x < b || l.z < b || l.x > HALL.wide - b || l.z > HALL.long - b) return false;
    if (l.z > t.z0 - b && l.x > t.x0 - b && l.x < t.x1 + b) return false;
    return !this.pillarAt(x, z, b);
  }

  landing(x, z) {
    if (this.free(x, z)) return { x, z };
    for (let r = 1; r <= 10; r++) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, tx = x + Math.sin(a) * r, tz = z + Math.cos(a) * r;
      if (this.free(tx, tz)) return { x: tx, z: tz };
    }
    return { x: this.site.x + HALL.wide / 2, z: this.site.z + HALL.long / 2 };
  }

  takes(p, damage, yours = true) { return yours ? super.takes(p, damage) : 0; }

  tick(p, dt, player) {
    // From his throne straight at you, in one leap.
    if (this.mood === 'wake' && this.started && this.t <= dt) { this.you = player; this.p = p; this.up(p); return; }
    super.tick(p, dt, { x: player.x, y: (player.y ?? this.y) - this.lift(player.x, player.z), z: player.z });
    p.size = this.size;
    if (this.mood === 'air') p.y = this.y + (p.y - this.y) * 0.6; // under his own chandeliers
    p.y += this.lift(p.x, p.z);
  }

  /** What he has less health for: the light at two thirds of it, the lines at one. */
  anger(p) {
    if (p.dead || this.safe || this.mood === 'air' || this.stage > 1 || p.hp > (this.max * (2 - this.stage)) / 3) return;
    this.stage++;
    this.fresh = this.stage === 1 ? 'stones' : 'lines';
    this.on('angry', { stage: this.stage });
  }

  // Two of his royal guard are always beside him (Wanderers.royalWatch).
  help() {}
}
