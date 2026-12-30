/**
 * Breath (FISH-3): 30 seconds of it under water, back in 4 once your head is
 * out. After that half a heart goes every second and a half, so a full set of
 * hearts is 30 seconds more. With the Deepwater Orb in the bag it never ends.
 */
export const BREATH = 30;
const BACK = 7.5, STING = 1.5;

export class Breath {
  constructor() { this.left = BREATH; this.wait = 0; }

  /** `dt` seconds on. Returns the half hearts it costs you. */
  tick(dt, under, free = false) {
    if (!under || free) {
      this.left = Math.min(BREATH, this.left + dt * BACK);
      this.wait = 0;
      return 0;
    }
    if (this.left > 0) { this.left = Math.max(0, this.left - dt); return 0; }
    this.wait += dt;
    if (this.wait < STING) return 0;
    this.wait -= STING;
    return 1;
  }

  /** Bubbles to show, 0 to 10; null when there is nothing to say. */
  bubbles(under) { return under || this.left < BREATH ? Math.ceil((this.left / BREATH) * 10) : null; }
}
