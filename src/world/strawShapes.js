/** AGE-9: the Straw Captain, a scarecrow of a soldier: a post, a sack, a straw hat, a wooden sword and a pan for a shield. Facing 0: looking to +z. */
const b = (minX, minY, minZ, maxX, maxY, maxZ, color) => ({ minX, minY, minZ, maxX, maxY, maxZ, color });
const WOOD = 0x7a5432, WOOD_D = 0x5a3c22, STRAW = 0xe2c777, STRAW_D = 0xc19f4c, SACK = 0xcdb083, SACK_D = 0xa88a5e, RED = 0xb8402f, INK = 0x2b2119, IRON = 0x5c5a5e, IRON_L = 0x83807f;

export const STRAW_SHAPES = {
  straw_captain: [
    b(0.3, 0, 0.42, 0.7, 0.06, 0.58, WOOD_D), b(0.42, 0, 0.3, 0.58, 0.06, 0.7, WOOD_D), b(0.45, 0.06, 0.45, 0.55, 0.5, 0.55, WOOD),
    // The coat, straw out of its hem and cuffs, a red sash and three buttons.
    b(0.3, 0.42, 0.34, 0.7, 0.98, 0.66, SACK), b(0.28, 0.34, 0.33, 0.72, 0.44, 0.67, STRAW), b(0.33, 0.26, 0.38, 0.45, 0.35, 0.6, STRAW_D), b(0.54, 0.28, 0.36, 0.66, 0.35, 0.62, STRAW_D),
    b(0.29, 0.6, 0.33, 0.71, 0.68, 0.67, RED), b(0.31, 0.68, 0.655, 0.43, 0.98, 0.67, SACK_D), b(0.48, 0.74, 0.66, 0.53, 0.78, 0.68, INK), b(0.48, 0.83, 0.66, 0.53, 0.87, 0.68, INK), b(0.48, 0.92, 0.66, 0.53, 0.96, 0.68, INK),
    b(0.06, 0.8, 0.43, 0.94, 0.9, 0.57, SACK), b(0.0, 0.79, 0.44, 0.07, 0.91, 0.56, STRAW), b(0.93, 0.79, 0.44, 1.0, 0.91, 0.56, STRAW),
    // A sack for a head, drawn eyes, a stitched mouth, a straw moustache.
    b(0.34, 1.0, 0.34, 0.66, 1.3, 0.66, SACK), b(0.4, 0.96, 0.4, 0.6, 1.02, 0.6, RED), b(0.4, 1.16, 0.66, 0.46, 1.23, 0.675, INK), b(0.54, 1.16, 0.66, 0.6, 1.23, 0.675, INK), b(0.36, 1.06, 0.655, 0.64, 1.12, 0.69, STRAW_D), b(0.47, 1.1, 0.66, 0.53, 1.17, 0.7, SACK_D),
    b(0.22, 1.28, 0.22, 0.78, 1.33, 0.78, STRAW), b(0.34, 1.33, 0.34, 0.66, 1.46, 0.66, STRAW), b(0.335, 1.33, 0.335, 0.665, 1.37, 0.665, RED), b(0.62, 1.36, 0.46, 0.67, 1.62, 0.52, 0xf4efe2),
    // The sword, up, and the frying pan.
    b(0.9, 0.86, 0.56, 0.96, 1.5, 0.61, 0xa9794a), b(0.84, 0.94, 0.55, 1.02, 0.98, 0.62, WOOD_D),
    b(0.0, 0.66, 0.57, 0.24, 0.94, 0.62, IRON), b(0.04, 0.62, 0.57, 0.2, 0.98, 0.62, IRON), b(0.05, 0.7, 0.62, 0.19, 0.9, 0.635, IRON_L),
  ],
};
