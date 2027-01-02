/**
 * PAST-2: teleport pads. Owner, 28 December: "bring some cool tech to the
 * present, like teletransport". The first pad you set down waits. The next one
 * joins it, and from then on stepping on either takes you to the other. A pad
 * whose other end is broken waits again, and the next pad joins it.
 */
export class Pads {
  constructor() { this.list = []; }

  /** A pad set down: joined to the one that waits longest, or waiting itself. `pass(pad)` leaves one that waits for another. Returns the pad it joined, or null. */
  add(x, y, z, pass = null) {
    if (this.find(x, y, z)) return this.other(this.find(x, y, z));
    const waits = this.list.find((p) => !this.other(p) && !pass?.(p));
    const pair = waits?.pair ?? this.list.reduce((n, p) => Math.max(n, p.pair), 0) + 1;
    this.list.push({ x, y, z, pair });
    return waits ?? null;
  }

  remove(x, y, z) { this.list = this.list.filter((p) => p.x !== x || p.y !== y || p.z !== z); }

  find(x, y, z) { return this.list.find((p) => p.x === x && p.y === y && p.z === z) ?? null; }

  /** The pad at the other end, or null. */
  other(pad) { return this.list.find((p) => p !== pad && p.pair === pad.pair) ?? null; }

  /** The pad under somebody whose feet are at (x, y, z), or null. */
  under(x, y, z) {
    const bx = Math.floor(x), bz = Math.floor(z);
    return this.list.find((p) => p.x === bx && p.z === bz && y >= p.y - 0.05 && y < p.y + 0.6) ?? null;
  }

  toJSON() { return this.list.length ? this.list.map((p) => [p.x, p.y, p.z, p.pair]) : undefined; }

  loadJSON(data) {
    this.list = [];
    for (const r of Array.isArray(data) ? data : []) {
      if (!Array.isArray(r) || r.length !== 4 || !r.every(Number.isInteger) || this.find(r[0], r[1], r[2])) continue;
      if (this.list.filter((p) => p.pair === r[3]).length < 2) this.list.push({ x: r[0], y: r[1], z: r[2], pair: r[3] });
    }
  }
}
