/**
 * MINI-16b: the skittles rules, with no 3D in them. 9 pins in a diamond (rows
 * of 1, 2, 3, 2, 1) at the end of a lane, 2 balls. A tap on the lane aims the
 * ball: left or right sets the line, how far down the lane sets the power. The
 * ball knocks every pin on its line; a fallen pin knocks a pin within reach
 * with a chance that grows with the power. Gold is floor(pins / 3): 9 pins
 * pay 3 gold. Lane coordinates in blocks: x across, z down the lane (the ball
 * starts at +BALL_Z and the pins stand at negative z).
 */
export const BALLS = 2;
export const PINS = 9;
export const BALL_Z = 1.8, BALL_R = 0.13, PIN_R = 0.09, HIT_R = BALL_R + PIN_R;
/** Half the lane's width; a line that reaches the pins outside it ends in the gutter. */
export const LANE_HALF = 1.0;
/** The front pin's z and each row's step back; the diamond's x spacing. */
export const FRONT_Z = -2.0, ROW = 0.4, COL = 0.5;
/** How near a fallen pin must be to knock another. */
export const REACH = 0.56;
/** The pins' places: rows of 1, 2, 3, 2, 1, nearest first. */
export const PIN_SPOTS = [[0], [-0.5, 0.5], [-1, 0, 1], [-0.5, 0.5], [0]]
  .flatMap((xs, r) => xs.map((x) => ({ x: x * COL, z: FRONT_Z - r * ROW })));

/** Gold for `pins` down: floor(pins / 3), 0 to 3. */
export const skittlesGold = (pins) => Math.max(0, Math.min(3, Math.floor(pins / 3)));

/**
 * Rolls a ball at the lane point (px, pz). `standing` is a boolean for each
 * pin, `rand` gives 0 to 1. Returns { ok:false } for a tap behind the ball,
 * else { ok:true, gutter, power, from, to, fell: [pin indexes, in the order
 * they fall] }.
 */
export function roll(px, pz, standing, rand) {
  const dx = px, dz = pz - BALL_Z;
  const len = Math.hypot(dx, dz);
  if (!(dz < -0.5) || !(len > 0)) return { ok: false };
  const ux = dx / len, uz = dz / len;
  // 0.2 for a tap just ahead of the ball, 1 for a tap at the back of the lane.
  const power = Math.max(0.2, Math.min(1, (len - 2.0) / 2.4));
  const xAtPins = ux * ((FRONT_Z - BALL_Z) / uz);
  const gutter = Math.abs(xAtPins) > LANE_HALF || Math.abs(px) > LANE_HALF + 0.3;
  const fell = [];
  if (!gutter) {
    PIN_SPOTS.forEach((p, i) => {
      if (!standing[i]) return;
      const rx = p.x, rz = p.z - BALL_Z;
      const along = rx * ux + rz * uz, across = Math.abs(rx * uz - rz * ux);
      if (along > 0 && along <= len + HIT_R && across <= HIT_R) fell.push(i);
    });
    // A fallen pin knocks the ones within reach, more often the harder the ball.
    const chance = 0.3 + 0.5 * power;
    for (let k = 0; k < fell.length; k++) {
      const a = PIN_SPOTS[fell[k]];
      PIN_SPOTS.forEach((b, j) => {
        if (!standing[j] || fell.includes(j)) return;
        if (Math.hypot(a.x - b.x, a.z - b.z) <= REACH && rand() < chance) fell.push(j);
      });
    }
  }
  // The ball runs to the tapped depth, or to the back of the lane.
  const stop = Math.max(pz, FRONT_Z - 2.2);
  return { ok: true, gutter, power, from: { x: 0, z: BALL_Z }, to: { x: ux * ((stop - BALL_Z) / uz), z: stop }, fell };
}
