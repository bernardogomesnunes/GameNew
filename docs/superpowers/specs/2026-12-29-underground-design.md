# The underground

UNDER-1 to UNDER-8 in docs/TASKS.md. Agreed by the owner on 29 December: "I like the plan, but goblin town should be more like integrated in the walls of the caverns". The picture and the longer plan are in the "Duilt underground plan" artifact.

## Why

"In the middle we need stuff to make players move." Between building an Age's list and the war at the end there is little to go out for. "We need cave generation. And I mean caves that give megalophobia."

## Approaches

| Way | Good | Bad |
|---|---|---|
| Galleries placed from the seed, joined by tunnels (chosen) | A size and a place we can count on: a library under 0, 0 and a town wall 60 to 75 blocks out. Whole blocks of rock answered at once, so land is made no slower | Every shape has to be written |
| Wider 3D noise | Little code | No say in where anything is. Costs noise on every block. Rarely over 25 high |
| A second world below, reached by a door | No old rock to change | No digging down into it, which is what makes the first drop frightening |

## The parts

`src/world/theDeep.js`: a grid of galleries 128 blocks apart counted from the settlement, the first right under it. Each is 80 to 150 long and 40 to 55 high, its roof 30 blocks under the lowest ground over it. Tunnels 5 to 9 wide join neighbours and come out on a ridge that runs down to the floor. Pillars, ledges, pits, black lakes (or lava), ore in bands along the walls, glowing lichen. The start's gallery keeps a level island 30 blocks round clear for the library.

`gen.depths` is a number saved with the world: 0 for a world from before, 1 for the caves. Later parts that change rock raise `DEPTHS`, and `src/world/deepen.js` cuts the difference into saved land.

`src/game/GameDeep.js`: the dark, the light you carry, the warning over a hollow, and the question an old world is asked once.

## Decided for the owner, from the plan's recommended answers

1. The first vault is about 135 blocks out, reachable in Age 9, before the war.
2. An old world is asked once. Rock nobody has touched changes, with two blocks kept round anything dug or built.
3. Caves first and alone, measured, before anything is built in them.

## The town

Cut into a cavern's wall: doors, windows and balconies in the cliff, about six floors of rooms and stairs inside the rock, chain bridges to pillars that are lived in. No house on the floor. From afar, rows of small lights. The bunker is behind, deep in the rock.

## Speed

Budget: a chunk with the deep takes no longer to make than one without (measured 10.4 ms against 12.0 on the build machine), and a view down there draws no more than one on the ground (181 draw calls against 485, 660,000 triangles against 729,000 at phone settings).
