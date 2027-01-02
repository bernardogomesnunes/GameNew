/**
 * PLAY-47: the Sky King's fight in his throne room, in numbers. He had 70
 * health and nothing but a slow sword: an army of thirty had him down in
 * three seconds, before you had struck one blow. Half hearts, blocks and
 * seconds. What he does is in world/KingFight.js.
 */
export const KING = {
  hp: 420,
  fierce: 0.8,   // times what the god's blows take (config/godFight.js): losing here costs you taxes too
  size: 1.5,     // the light fills him: taller than a man by half
  body: 0.85,    // half his width, against pillars and walls
  inside: 4,     // you are this far in, and the doors shut behind you
  away: 0.8,     // out of the hall this long, and the fight is over
  rise: 2.6,     // from his throne to his first leap
};
/** The throne room, counted from the corner inside its walls. */
export const HALL = {
  wide: 25, long: 21, tall: 10,
  posts: [3, 7, 11, 15].flatMap((z) => [[5, z], [19, z]]),
  /** The step before his throne, one block up. */
  dais: { x0: 8, x1: 17, z0: 16 },
  /** What stands on it: the throne and its banners. */
  throne: { x0: 9, x1: 16, z0: 18.6 },
};
export const KING_TIPS = [
  'Stand in front of a pillar when he charges, then step aside',
  'Leave the marks on the floor. Jump over the waves',
  'Stand between the lines. He rests after them',
];
