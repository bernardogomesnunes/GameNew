# MINI-1 to MINI-5: the farm and forest mini games in 3D

Owner, 1 December:

> Ok now being serious we need to step up in our mini games. We have the overall experience okay. Story is done even though I'm getting through it still on the white path. Minigames and gameplay mechanics are key for this game. I'd like it to be more immersive. So for farms, there's a start button that would prompt me to choose the food I'd want, then like 3d view of one block of turned soil, and picking the seeds to plant, it would grow In a couple of seconds. Iand I'd pick it, and it would give me food. It'd give me 5 items 1 seed. For wood, I'd get to a 3d view next to a tree and I'd need to use my hammer to cut it, o could select the hammer while in the mini game, and after cutting all the blocks from the tree, I'd receive the 10 blocks.

Owner's answers, 1 December:

- The wood tool is the axe. Pick the axe inside the mini game and chop each block of the tree. All blocks cut gives 10 logs.
- The quarry and the mine keep their tap-bar games.
- The rest after a round stays: it matches a villager's pace, and the game is refused while a villager works there.
- "Pick a seed from the ones that are placed there not from the bag, we need to keep this for workers. 5 food 1 seed."

Owner answers, 1 December (to the design's 4 checks):

1. Seed: "Keep the seed on the farm, one new to the inventory". The planted kind stays sown in the farm, and the player gets 1 new seed plus 5 food.
2. Farm rest: keep 12:30.
3. Axe: "Start with whatever item is selected, the user needs to have the axe for it to work so it needs to select the axe". The round opens holding the selected hotbar item. Chopping works only with an axe selected.
4. Tree: "the user needs to break only the logs, and I think they are logs". Only the 10 log blocks are targets. Leaves are scenery and give nothing. 2 hits a block with a Stone Axe, 1 with the Dragon Axe.

Summary. The farm's and the forest's Start buttons open a 3D close-up in the CRAFT3D pattern (`src/render/CloseUp.js`). At a farm you pick one of the crops sown in that farm, tap a block of turned soil to plant it, watch it grow through 4 stages in 3 seconds, and tap it to pick it. That gives 5 of its produce, fresh, and 1 new seed; the planted kind stays sown in the farm. At a forest you stand beside a 10-block tree, select your axe (the round opens on the selected hotbar item), and chop its log blocks one by one, 2 hits each with a Stone Axe. That gives 10 logs of the forest's wood. Both then rest exactly as long as today's full 3-swing round. Nothing in a round is saved; only the rest is.

Base: `origin/main` at `9138e01`. No game code in this branch.

## What exists

| Thing | Where | What it does |
|---|---|---|
| `HAND_GAMES`, `SWINGS` 3, `MIN_REST` 5 | `src/duilt/HandWork.js` | Four tap-bar games. Forest logs `{ perHit: 4, min: 10 }`. |
| `HandWork.status(s)` | same | Refuses an invalid building, a staffed one ("A villager works here."), an empty farm ("Sow a seed in the farm first."), and a resting one. |
| `HandWork.finish(s, hits)` | same | Makes `hits` items, delivers them, rests `max(5, hits * secondsPerItem(s))` seconds. A failed delivery starts no rest. |
| `handWorkRound`, `handProduces` | `src/duilt/DuiltGame.js:1794` | Emits `structure:produced`. A forest's table is swapped to its wood (`forestYield`). |
| The bar in the building panel | `src/ui/DuiltUI.js:910` `handWorkHtml`, `wireHandWork` | Start, a sweeping marker, 3 dots, a rest countdown. |
| `CloseUp`, `openMachine` | `src/render/CloseUp.js`, `src/Game.js:2947` | One machine at a time; the world waits, the HUD hides, pointer lock is off. A machine is `{ start(key, at), end(), update(dt), pointerDown?, keyDown?, key?, barEl }`. Escape leaves; Space goes to `keyDown`. |
| Close-up examples | `src/render/CrucibleView.js`, `CrucibleMachine.js`, `src/ui/CrucibleBar.js`, `BenchMachine.js` | A View (meshes and camera), a Bar (buttons), a Machine (glue). Portrait screens get their own camera (`KILN_CAMERA.tall`). |
| Farm seeds | `s.seeds` on the structure, `DuiltGame.sowFarm` | A list of crop kinds, one per slot (4 plus the tier). A kind is not a count: sowing takes 1 seed from the bag once, and the farm grows that kind until it is taken out. |
| Crops | `src/config/crops.js` | 10 kinds, each with `produce`, `leaf` and `crop` colours, 4 stages. |
| Axes | `src/config/items.js` | Stone Axe (`axe`, durability 120), Dragon Axe (`dragon_axe`, 4000). No hoe item exists. |
| Wear | `Inventory.useTool(id, amount)` | Adds wear; at durability the slot is removed and it returns `'worn'`. |
| Freshness | `Inventory` `makeSlot` | A new food slot has `used` 0. Merging into an older stack takes the count-weighted mean (FOOD-1). |

Rest today at tier 0 (`3 * secondsPerItem`, `workBonus` 0.5): forest 281 s (4:41), farm 750 s (12:30). Both scale with the building's tier interval and the day length (`dayScale`).

## Decisions

### Shared by both games

- **Entry.** The building panel's hand-work section keeps its place. For a forest and a farm it shows one Start button and no bar. Start calls `status(s)`; a refusal shows its reason in the panel as today. Otherwise the panel closes and the close-up opens.
- **Rules core.** A new `HandWork.finishMade(s, made, { tool })` re-checks `status(s)`, delivers `made`, charges tool wear, and rests `max(MIN_REST, round(SWINGS * secondsPerItem(s)))`. That is the rest of today's full round, so neither building rests longer or shorter than it does now.
- **Staffed.** Checked at Start and again at the end. A villager who takes the job mid-game makes the end refuse with "A villager works here now." Nothing is given, no rest starts, no wear is charged.
- **Bag full.** Delivery goes to storehouses (a granary for crops) first, then the bag, as today. If it does not fit: "No room for it in your bag or a storehouse." Nothing is given, no rest starts, no wear is charged. The close-up stays on the result card so the player can leave and make room.
- **Leaving.** Leave button or Escape, at any moment. Before the end nothing is given, no rest starts, no wear is charged.
- **Saving.** Nothing mid-game is saved. A reload during a game equals leaving. The rest is saved as today (`handWork` in the save, capped at 3600 s).
- **Result card.** At the end the bar shows what was made and the rest, for example "10 oak logs. The forest rests 4:41." One button: Leave. No Again button while it rests.
- **While resting.** The panel shows "Resting. 4:41 left." with today's countdown. The Start button is disabled and shows the time.
- **Input.** At the farm, a tap or click anywhere on the picture does the current step, so phones need no aim. At the forest, a tap on any log block hits the lit log; taps on leaves or sky do nothing. The bar's Chop button does the same; Space does it on desktop. Escape leaves. Keys 1 to 9 pick a hotbar slot from the tool tray. The bar's bottom row is Chop on the left and Leave on the right, side by side at the same 56 px height; the end card has Leave alone. Bar buttons are at least 44 px high. Portrait screens get a camera further back, like `KILN_CAMERA.tall`.
- **Models.** Plain Lambert boxes, as in CRAFT3D: logs and leaves in the forest's wood colours (oak, white, dark), crops in their `leaf` and `crop` colours from `crops.js`. Meshes are made at start and removed at end; nothing is made per frame.
- **Production log.** The end emits `structure:produced` with the goods, as `handWorkRound` does, so stats keep counting.

### The farm

1. **Pick the crop.** The bar lists the crops sown in this farm (`s.seeds`) as seed chips with names. The bag's seeds are not shown and not used. With one kind sown, it is picked already.
2. **The soil.** One block of turned soil (farmland colour, furrows on top) on a tilled cell of the farm, camera 1.2 up and 1.6 back. Prompt: "Tap the soil to plant."
3. **Plant.** A tap drops the seed in (0.3 s). The farm's seed is lent, not spent: `s.seeds` does not change.
4. **Grow.** 4 stages, one a second: sprout at 0 s, stages 1, 2 and ripe at 1, 2 and 3 s. Total 3 seconds, the owner's "a couple of seconds". Taps while it grows do nothing.
5. **Pick.** The ripe plant bobs and glows. Prompt: "Tap to pick." A tap pulls it up (0.5 s) and the round ends.
6. **What it gives.** 5 of the crop's `produce` (5 vegetables for carrot, 5 potatoes, 5 hemp fibre for hemp), fresh (`used` 0), and 1 new `seeds_<kind>`. The planted kind stays in `s.seeds`, so workers keep sowing it (owner answer 1). The food is delivered as today (storehouses first, then the bag). The seed goes to the bag; with no room there it goes to a storehouse like the food. Root items (carrot root, lettuce root, broccoli root) are not given.
7. **Rest.** 750 s (12:30) at tier 0, today's full round. 5 food in 12:30 is twice a worker's pace; 6 items at 250 s each is 25:00. The owner keeps 12:30 (owner answer 2).
8. **No tool.** Planting and picking are by hand. No hoe exists, and none is added.

### The forest

1. **No axe, no game.** Start is refused without an axe in the bag: "You need an axe. Make a Stone Axe from wood and stone." An axe is an item with `glyph: 'axe'` and `effectiveness.wood` of `'fast'`; today `axe` and `dragon_axe`.
2. **The tree.** (MINI-8, owner change: cut the tree that exists there.) The round uses a real tree standing in the forest's region: a column of 3 to 8 log blocks of one wood with no log under it and leaves over its top (the cells `plantTree` in `src/world/features.js` lays: 5 by 5 without corners over the top log and the 2 below, 3 by 3 above). `forestTree` in `src/game/GameStructures.js` scans the region, prefers trees of the forest's wood (oak 4, white 41, dark 43; any other wood only if none), and takes the one nearest the player. `TreeView` draws that tree's real log cells (top first) and real leaf cells at their world positions, one merged canopy mesh for looks only. While the round is open the world's own blocks at those cells are set to air (not marked as a player's edit) and the chunks are rebuilt, so nothing is drawn twice. The camera stands still: 2 up, 8 back (9.5 on portrait), plus 1.6 back per block of height above 6, looking 0.37 of the tree's height up from its foot, so the whole tree and the lit log show above the bar for 3 to 8 logs. With no real tree in the region Start is refused with the toast "No standing tree here to cut."
2a. **What happens to the tree.** Forests do not replant or regrow trees: `Saplings` only grow what the player plants, and `structure.wood` only changes what the building yields, not the world. So the tree is put back, every block exactly as it was, when the round ends (Leave on the result card) and on Leave mid-round: the forest regrows during its rest. The reward and the rest do not depend on the tree. Hiding goes through `World.hideBlocks`: the cells are air for drawing and collision, not a player edit (`touched` is unchanged), and every save path (`World.serialize`, `captureWorldSnapshot`, so autosave, page close and export) reads chunk data through `World.savedData`, which writes the original blocks for hidden cells. A save or reload mid-round keeps the tree.
3. **The held item.** The round opens holding the player's selected hotbar item, whatever it is (owner answer 3). A tool tray in the bar lists the hotbar's 9 slots with icons and wear bars; tapping a slot, or keys 1 to 9, changes the selected hotbar slot, the same selection the game uses outside. With an axe selected the prompt is "Chop the lit log."; without one it is "Select your axe to chop." 
4. **Chop.** One block is lit at a time. Order: the trunk from the top log down to the bottom log. A tap swings (0.25 s; taps during a swing are ignored). A Stone Axe takes 2 hits a block, a Dragon Axe 1. The first hit cracks the block; the last drops it (0.4 s fall and fade). The canopy fades to 35% while it hides the lit log and falls with the top log, the first one cut. A Stone Axe needs 2 taps per log (8 for 4 logs), a Dragon Axe 1.
5. **No axe selected.** An empty hand or any other item: taps do nothing (no swing, no crack, no wear) and the hint "Select your axe to chop." flashes. Switching items mid-tree keeps the hits already made.
6. **What it gives.** Only the tree's log blocks can be hit; leaves are scenery and give nothing (owner answer 4). 10 logs of the forest's wood (`wood`, `white_wood` or `dark_wood`, from `forestYield`) when the last block falls, whatever the tree's log count (3 to 8). No leaves or apples. This replaces today's "at least 10" rule for the forest.
7. **Wear.** 10 in all, one `useTool(id, 10)` charged at the end on the axe selected when the last log falls. An axe with fewer than 10 uses left breaks at the end, after the logs land: "Stone Axe broke". The axe never breaks mid-tree.
8. **Rest.** 281 s (4:41) at tier 0, today's full round.

### What stays

- The quarry and the mine keep their tap-bar rounds, `finish(s, hits)` and their rests.
- `HAND_GAMES.forest` and `.farm` gain `closeUp: 'tree'` and `closeUp: 'soil'`. Their bar fields (`speed`, `width`, `logs`) are removed in MINI-5, once both close-ups replace the bars.

## PRs, in order

Each PR runs `npm test` plus its own new tests, and changes its row's status in `docs/TASKS.md`.

| PR | Files | Tests |
|---|---|---|
| **MINI-1** Rules core. `finishMade`; `farmRound(s, kind)` and `treeRound(s, toolId)` on DuiltGame; the axe check in `status` for forests. The kind stays sown; 5 produce fresh plus 1 seed; 10 logs of the forest's wood; wear 10 at the end; rest equals today's full round. | `src/duilt/HandWork.js`, `src/duilt/DuiltGame.js` | `tests/minigame-rules.test.mjs`: farm gives 5 fresh produce and 1 seed to the bag and keeps `s.seeds`; refuses a kind not sown; forest refuses without an axe; a white forest gives 10 `white_wood`; Stone Axe wear +10, breaks at the end with 9 uses left; staffed refuses; full bag gives nothing and starts no rest; rest equals `SWINGS * secondsPerItem`. |
| **MINI-2** The soil view. Soil block, seed, plant per stage in crop colours, ripe glow, pick animation; wide and tall cameras. | `src/render/SoilView.js` | `tests/soil-view.test.mjs`: camera looks at the soil; stage at 0, 1, 2, 3 s; at most 5 meshes; all removed on end. |
| **MINI-3** The farm game. Machine; bar with crop chips, prompt, button and result card; `Game.startHandFarm(s)`; the panel's Start for farms; styles. | `src/render/SoilMachine.js`, `src/ui/SoilBar.js`, `src/Game.js`, `src/ui/DuiltUI.js`, `src/game/GameStructures.js`, `src/ui/styles.css` | `tests/soil-browser.mjs`: Start, pick, plant, wait 3 s, pick, 5 in the bag, rest shown. `tests/hand-work.test.mjs` updated for the farm. |
| **MINI-4** The tree view. 10 log blocks, canopy, lit block, crack, fall, axe swing; camera follows the lit block. | `src/render/TreeView.js` | `tests/tree-view.test.mjs`: 10 logs in the stated cells; chop order; at most 14 meshes; all removed on end. |
| **MINI-5** The forest game. Machine; bar with the hotbar tray (opens on the selected item); `Game.startHandTree(s)`; the panel's Start for forests; styles; forest and farm bar fields removed from `HAND_GAMES`. | `src/render/TreeMachine.js`, `src/ui/TreeBar.js`, `src/Game.js`, `src/ui/DuiltUI.js`, `src/game/GameStructures.js`, `src/duilt/HandWork.js`, `src/ui/styles.css` | `tests/tree-browser.mjs`: no axe owned refused; non-axe selected does nothing; select the axe in the tray; Stone Axe 20 taps; 10 logs; wear 10. `tests/hand-work.test.mjs` updated for the forest. |

MINI-2 and MINI-4 do not depend on each other and can run in parallel after MINI-1.

## Owner checks

None open. The 4 checks were answered on 1 December (see the top).
