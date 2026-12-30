# Fishing (FISH-1 to 3)

Ages 6 and 7 unlock 0 recipes and 1 building, and the last full playthrough spent 224 minutes there. Fishing fills waiting time from Age 5 on. The owner approved this design on 30 December with "Yes".

Owner: "it needs to be special, I would like something realistic while keeping the pixelated elements", "something that does not take much effort to do, but it's challenging enough to keep users hooked", "goal or purpose", "use the bones of fish to make something", "some orb that allows me to dive without respiration issues".

## What the player sees

1. Rod in hand, one tap at water casts. The float flies out on a square-pixel line.
2. A dark fish shadow swims in and circles the float. It nudges the float up to 2 times. A tap at a nudge scares it off.
3. The float goes under for about a second. A tap then sets the hook.
4. The fight takes 6 to 20 seconds. Holding reels in, letting go gives line. The line reddens with tension and snaps at full. A white splash on the side the fish turns to comes 0.4 s before each run.
5. The fish flies out of the water to your hand and turns there, with its name, weight and record. One tap casts again.

## Rules

- Water counts when at least 24 cells of it join, so a poured bucket gives nothing.
- Each kind has a water (country, sea or cave), a time (day, night or rain), a size range and a fight: `steady`, `runner`, `leaper`, `diver` or `sulker`.
- A lost fish costs nothing but the fish.
- The fish book keeps a count and the best weight of every kind.
- One giant a country. It takes a bone hook only. Its chance rises with each catch in that country and reaches certainty by the 25th.

## Approaches

| Way | Trade | Choice |
|---|---|---|
| In the world itself, camera stays yours | The fish must be drawn in real water at any spot | picked, it joins the rest of the game without a cut |
| A close-up table like the other mini games | Easier to light and frame, but a separate screen | dropped, the owner asked for less of that |
| A timing bar only | Cheapest | dropped, it is not a fish |

## Three parts, one pull request each

- FISH-1: rod (Age 5), cast, bite, fight, 15 kinds, raw and cooked fish, Fisherman's Stew.
- FISH-2: bones, scales, glue, bone meal, bone hook, better rod, the fish book panel, 7 giants and their wall trophies.
- FISH-3: 30 seconds of breath with bubbles over the hearts, the Deepwater Orb, clams, pearls and sunken chests.

## Code

| File | Holds |
|---|---|
| `src/config/fish.js` | kinds, their pixels, where and when each bites |
| `src/duilt/Fishing.js` | the rules, no picture: wait, bite, fight, book |
| `src/render/FishingView.js` | float, line, shadow, splash, voxel fish |
| `src/game/GameFishing.js` | joins them to the running game |
| `src/ui/FishBar.js` | the bar at the foot of the screen |

Old worlds get all of FISH-1 and FISH-2. Nothing changes in land that is already made.
