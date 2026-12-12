# Building mini games in 3D: one shell, eight buildings

MINI-11 to MINI-18 (docs/TASKS.md section 16). Design only, for the owner's
review before any code. Branches off the MINI-1 to MINI-10 work
(`docs/design/minigames-3d.md`).

## What the owner asked for

12 December: "We need to make experiences similar in terms of graphics and
similar in game mechanics to be seamless. The ones with markers today need 3D
versions of the game. The ones that already have a 3D version need to be
substantially improved. Kiln does not need one (its oven is the game). Temple
can be praying. Market should not produce anything since there are traders
inside. Town hall passive. Tavern can have multiple levels of tavern games
like darts. Village passive."

Then: list the mechanics done outside buildings and say how each fits the same
feel (appendix A).

## Where things stand today

| Building | Game today | Code | Pays | Rest at tier 0 |
|---|---|---|---|---|
| Forest | 3D tree, chop logs with an axe | `TreeView`, `TreeMachine`, `TreeBar`, `DuiltGame.treeRound` | 10 logs, 10 axe wear | 4:41 |
| Farm | 3D soil block, plant, pick | `SoilView`, `SoilMachine`, `SoilBar`, `farmRound` | 5 food, 1 seed | 12:30 |
| Pen | 3D animals, tap or hold | `PenView`, `PenMachine`, `PenBar`, `penRound` | 1 `penProduce` cycle | 12:30 |
| Quarry | 2D marker bar in the panel | `DuiltUI.handWorkHtml`, `HandWork.finish` | 3 hits: 5 stone, 2 white stone | 4:30 |
| Mine | 2D marker bar in the panel | same | 1 item a hit from the tier table (copper ore, stone, coal at tier 0) | 5:00 |
| Temple | none (offerings are station recipes) | `structures.js` temple tiers | 1 to 4 devotion a cycle, staffed | none |
| Tavern | none | `structures.js` tavern, no tiers | 1 gold a cycle, staffed | none |
| Market | none | `structures.js` market | 1 vegetables, 1 apple, 1 planks a cycle | none |
| Kiln, town hall, village | none | `structures.js` | brick and glass; 1 coin; wood, leaves, vegetables, seed | none |

Rests come from `HandWork.fullRest`: items x (cycle seconds / items a cycle /
1.5). A building cycle runs on `dayScale` = 4500 / 86400 = 0.0521, so a
quarry cycle is 1350 s, a mine or tavern cycle 450 s, a temple shrine cycle
1125 s, a pen or farm cycle 750 s.

Owner decisions this spec keeps: Leave left, action right, same height
(MINI-6, MINI-8); the forest round opens holding the selected hotbar item and
works only with an axe selected (MINI-5); the real tree from the region,
world blocks hidden and restored (MINI-8); 5 food and 1 seed, the seed stays
sown (MINI-1); pen tap for hen, sheep and pig, hold 1.5 s for the cow
(MINI-10); a staffed building refuses hand work; a refusal says "Nothing was
given" and the rest time (MINI-9); every machine points at the current game on
every Start (MINI-9); rest and live bars move while a panel is open (LIVE-1).

One owner decision this spec changes, with the reason in section 3: Leave
mid-round banks what the made list shows (forest today gives nothing).

## 1. The shell (MINI-11)

### Files

- `src/render/BuildingGame.js`: `class BuildingGame`, the one close-up
  machine every building game runs inside. It is a `CloseUp` machine
  (`start`, `end`, `update`, `pointerDown/Move/Up`, `barEl`, `key`), so
  `Game.openMachine` and `GameInput` need no change.
- `src/render/gameStage.js`: `frameSubject`, `lightRig`, `backdrop`.
- `src/render/HitFx.js`: `class HitFx`, the shared feedback set.
- `src/ui/GameBar.js`: `class GameBar`, the one bottom bar.
- `src/games/<kind>Game.js`: one module per building game (`treeGame`,
  `soilGame`, `penGame`, `quarryGame`, `mineGame`, `prayerGame`,
  `dartsGame`, `skittlesGame`, `diceGame`). Each is a plain object, below.
- `TreeView`, `SoilView` and `PenView` stay as the picture code. Their
  machines and bars (`TreeMachine`, `SoilMachine`, `PenMachine`, `TreeBar`,
  `SoilBar`, `PenBar`) are deleted once their game moves onto the shell
  (MINI-14).

### The game module API

```js
export const quarryGame = {
  kind: 'quarry',            // HAND_GAMES key
  title: 'Chip stone', verb: 'Chip', backdrop: 'dust',
  tool: 'pickaxe',           // null, 'axe' or 'pickaxe': shows the tool tray
  /** Called once per Start with the current DuiltGame, world and structure. Returns the round or { refuse }. */
  plan(ctx) {},              // ctx = { game, world, structure, held, rand }
  /** Builds meshes into `stage.group`. Returns the subject box for framing. */
  build(stage, round) {},    // returns THREE.Box3
  /** Meshes a tap may hit, in this order of priority. */
  targets(round) {},
  /** A tap on `target` (or null) with `tool`. Returns a hit event, below. */
  hit(round, target, tool, point) {},
  hold?(round, target, seconds) {}, // optional, for holds (cow, darts aim)
  update(round, dt) {},
  /** What the made list shows now, { item: n }. Paid only when the round finishes; Leave cancels (section 7). */
  made(round) {},
  /** 0 to 1, drives the progress bar. */
  progress(round) {},
  /** True when the round is over and the result card shows. */
  done(round) {},
  /** Pays. Calls the DuiltGame round method. Returns { ok, made, left, tool } or { ok:false, reason, left? }. */
  finish(ctx, round) {},
  hint(round, tool) {},      // one line for the bar's top row
};
```

A hit event is `{ fx: 'chip'|'crack'|'break'|'miss'|'pop'|'glow', at:
THREE.Vector3, color, sound, made? }`. The shell turns it into feedback; the
module never touches sound, haptics or the camera.

### `BuildingGame` functions

- `open(module, structure)`: checks `handWork.status(s)`; on refusal the
  panel keeps Start disabled and shows the reason. Builds the stage, frames,
  shows the bar.
- `frame()`: calls `frameSubject(camera, box, viewport, barPx)`, on start and
  on `resize`.
- `tap(ndcX, ndcY)`: raycasts `module.targets`, passes the nearest to
  `module.hit`, plays the event through `HitFx`.
- `leave()`: if `module.made(round)` is empty, closes and nothing is given or
  rested; else calls `module.finish` and shows the result card.
- `end()`: removes every mesh, disposes geometries and materials made for
  the round, restores hidden world blocks, fog, lights and the camera view
  offset.

### Camera framing

`frameSubject(camera, box, { w, h }, barPx)`:

1. Usable height `u = h - barPx`. `barPx` is the bar's measured height: about
   230 px on 390x780 (two rows plus the tray), 140 px on 1280x720.
2. Vertical field of view for the usable part: `fovU = 2 atan(tan(fov/2) u/h)`.
3. Distance `d = r / sin(min(fovU, fovH)/2) x 1.1`, with `r` the box's
   bounding sphere radius and `fovH` the horizontal field of view.
4. The camera looks at the box centre from a per-module direction (default
   up 25 degrees, from the player's side of the building).
5. `camera.setViewOffset(w, h, 0, barPx / 2, w, h)` lifts the picture so the
   subject centres in the space above the bar. `end()` clears it.

Checks: on 390x780 the subject box fits within x 16 to 374 px and y 16 to 534
px; on 1280x720 within y 16 to 564 px. The tree, soil, pen, quarry face, mine
wall, altar and dart board each get this check in a browser test.

### Light and backdrop

- `lightRig(stage)`: one `HemisphereLight` (sky 0xfff4e0, ground 0x4a3d30,
  0.9) and one `DirectionalLight` (0.8) from camera left and up. Added to the
  close-up group, removed at end. The world's day and night light is left as
  it is; the rig keeps the subject readable at night.
- `backdrop(scene, name)`: sets `scene.fog` to a near fog (start 6 blocks
  past the subject, end 14) in the building's colour, restored at end. The
  world stays visible near the subject and fades behind it.

| Backdrop | Fog colour | Used by |
|---|---|---|
| `leaf` | 0x9cb88a | forest, farm, pen |
| `dust` | 0xc9b79a | quarry |
| `deep` | 0x231a14 | mine |
| `candle` | 0x5a4a6a | temple |
| `ember` | 0x6a3e22 | tavern |

### The bar (`GameBar`)

One layout for every game, the MINI-6 row kept:

1. Top row: the hint, one line (`module.hint`), or the refusal.
2. Middle row: the progress bar (`.research-bar`, 0 to 100%) and the made
   list as item chips with counts, updated on every hit that adds goods.
3. Tool tray (only when `module.tool` is set): the 9 hotbar slots, as
   `TreeBar` draws them today, with the selected tool's wear as a thin bar
   under its slot.
4. Bottom row: Leave left, the action button right (`module.verb`), both 56
   px tall, at least 44 px wide hit areas. The action button does the same as
   a tap on the lit target, for players who cannot aim.

The result card replaces rows 1 to 3: "You made" and the chips, the rest
time ("Rests 4:30"), the tool line ("Stone Pickaxe: 12 wear left", or "broke"),
and one Leave button.

Refusal messages, one form everywhere: "Nothing was given. {reason}" plus
"{m:ss} left." when resting. Reasons are today's strings from
`HandWork.status` and the round methods.

### Hit feedback (`HitFx`)

| Event | Particles | Flash | Shake | Sound (`Sound.js`) | Haptic |
|---|---|---|---|---|---|
| `chip` (a hit that does not finish) | 6 cubes, target colour | emissive 0.6 for 90 ms | 0.03 blocks, 120 ms | `dig(material)` | 12 ms |
| `crack` (block or log finishes) | 14 cubes | 0.9 for 120 ms | 0.06, 180 ms | `break(material)` | 25 ms |
| `pop` (an item made) | 8 cubes, item colour, upward | none | none | `click()` | 10 ms |
| `miss` | 3 grey cubes | none | none | `swing()` | none |
| `glow` (round done) | 20 gold cubes | subject 0.5 for 300 ms | none | `chime()` | [20, 40, 20] |

- Particles: one `InstancedMesh` of 48 unit cubes, pooled, one draw call.
  Gravity and fade on the CPU. Nothing is allocated per frame.
- Shake: an offset on the camera position, decaying; off when
  `prefers-reduced-motion` is set.
- Haptic: `navigator.vibrate?.(ms)`, behind a settings toggle (on by
  default). Safari on iPhone has no `navigator.vibrate`, so the owner's phone
  gets sound and shake only. This is a platform limit.

### Rest handling

All payment goes through `HandWork.finishMade(s, made, { tool, deliver,
credit })`. The shell adds no rule of its own:

- Rest is `max(MIN_REST, round(items x secondsPerItem(s)))` for item games
  (quarry, mine, tavern), the same rule the bar game uses today; a full round
  equals `fullRest`. Forest, farm and pen keep today's rests (4:41, 12:30,
  12:30 at tier 0). The temple rests one cycle / 1.5 (section 4).
- Staffed, resting, full-bag refusals give nothing, wear nothing, rest nothing.
- `HandWork.status` gains a pickaxe check for quarry and mine, like the axe
  check: "You need a pickaxe. Make a Stone Pickaxe from wood and stone."

### Mesh budget

`tools/performance/budgets.json` caps the browser scene at 160 draw calls and
350,000 triangles, with geometry, texture and buffer growth 0. The close-up
draws on top of the world, so each game gets:

- at most 40 draw calls and 30,000 triangles of its own;
- 1 draw call for particles (the instanced pool);
- 2 lights (the rig), plus 1 point light in the mine and tavern;
- zero geometry growth after Leave: every round's geometry and material is
  disposed in `end()`.

New test `tests/closeup-budget-browser.mjs` opens each game, reads
`renderer.info.render.calls` and `.triangles` above the world baseline, then
Leaves and checks `renderer.info.memory.geometries` and `.textures` are back to
the baseline.

## 2. Quarry 3D (MINI-12) and Mine 3D (MINI-13)

Both use a pickaxe the way the forest uses an axe: the round opens holding
the selected hotbar item; hits work only with a pickaxe selected (an item with
glyph `pickaxe`); else taps do nothing and the hint says "Select your
pickaxe." Taps a block takes: Stone Pickaxe 3, Iron 2, Gold, Sky, Dark and
Diamond 1. Wear is 1 per item made, charged at the end (forest charges 1 per
log the same way).

### Quarry: the rock face

- `plan`: finds a real face in the quarry's region: the 3 wide by 3 tall
  patch of stone, cobblestone or coloured stone cells with air on the side
  facing the player, nearest the player, at least 6 of 9 cells solid. Uses
  the real block ids and their colours from `config/blocks.js`. None found:
  Start refused, "No open rock face here. Dig into the rock first."
- The world's cells there are hidden with `World.hideBlocks` and restored at
  end, as MINI-8 does for the tree. The world is not changed.
- Play: one crack shows on one block at a time, lit like the tree's log. Tap
  it until it splits: chips fly, the block drops a chunk and goes dark. 3
  cracks a round (today's 3 swings).
- Pays `yieldFor({ stone: 8, stone_white: 1, stone_grey: 1, stone_orange: 1, stone_turquoise: 1 }, n)` (section 7):
  after crack 1 the list shows 2 stone and 1 white stone (`round(5/3)`,
  `round(2/3)`), after 2 it shows 3 and 1, after 3 it shows 5 and 2.
- Rest: n x 90 s (4:30 for 3 cracks at tier 0). Wear 7 for a full round.
- Phone: each block is drawn at 1 block, framed so a block is at least 90 px
  wide on 390x780; the action button also hits the lit crack.

### Mine: the seam wall

- `plan`: finds a 3 by 3 wall of real stone in the mine's region the same
  way (cells with air facing the player, deepest wall first). None found:
  "No rock wall here to work."
- The round's 3 items are picked at Start by the same credit rule
  `HandWork.finish` uses today, so the long-run mix is unchanged. New
  `HandWork.planItems(s, n)` returns `{ items: [...], credit }` without saving;
  `finishMade` saves `credit` only when it pays.
- Each item shows as an ore block set into the wall in its colour (copper
  ore, iron ore, gold ore, coal, diamond, sunstone, nightstone); `stone` shows
  as a loose grey block. The other 6 cells are plain stone and not targets.
- Taps an ore block takes: coal, stone, copper 1 more than the pickaxe base
  (Stone Pickaxe 3), iron and gold the pickaxe base +1 (4), diamond,
  sunstone, nightstone +2 (5). Iron pickaxe and better take 1 less each.
- A lantern point light on a prop beam flickers; the backdrop is `deep`.
- Pays 1 item per block picked; rest n x 100 s (5:00 for 3 at tier 0).

## 3. Forest, farm and pen on the shell (MINI-14)

All three move onto `BuildingGame`, `GameBar` and `HitFx`. Two shared rules
change:

- Leave mid-round pays the made list, and rests for it. Today the forest pays
  nothing on Leave and the pen pays on Take. One rule for every game removes
  the separate Take button and the "lost my logs" surprise. Forest pays
  `round(10 x cut / logs)` logs, wear the same number.
- Every game shows the made list live (the pen already does).

### Forest (4 upgrades)

1. Aim notch: the lit log shows a pale notch on the side facing the camera. A
   tap within the notch counts double (a Stone Axe fells a log in 1 notch hit
   or 2 plain hits). Skill buys speed; the 10 logs stay.
2. Felling: the last log tips away with a 0.6 s fall, the canopy drops 30
   leaf particles, and a 0.3 block stump stays until Leave.
3. The canopy shakes on every hit (a 0.05 block sway, 200 ms).
4. Live wear: the axe's wear bar in the tray drops on every hit; the result
   card says what is left.

### Farm (4 upgrades)

1. A row of 5 holes in place of one block: tap each hole to drop a seed of the
   chosen crop (5 taps).
2. Watering: drag across the row with the can (hold and move) to water;
   watered plants grow in 2 s, unwatered in 3 s. The grow bar (MINI-7) follows
   the slowest plant.
3. One weed sprouts in 1 of 5 rounds; until it is pulled (1 tap) the row
   grows 1 s slower. No goods change.
4. Pick plant by plant: each ripe plant glows and pops into the made list (1
   food each); the fifth also drops the seed. Pays 5 food and 1 seed as today.

### Pen (4 upgrades)

1. One gesture per animal: hen, tap the nest twice (lift, collect); sheep,
   swipe across the fleece 3 times; cow, hold 1.5 s (kept); pig, tap the trough
   then the pig.
2. Animals step about inside a 2 block patch between tasks, so a tap has to
   find them; the hit area is 1.4 times the model.
3. Each task throws its product into the made list (egg, wool tuft, milk
   drop, meat) with a `pop`.
4. Each animal makes its kind's sound on a finished task, through `Sound.play`
   with the mob's existing voice key where one exists, else `chime()`.

## 4. Temple and tavern

### Temple: praying (MINI-15)

- Subject: the temple's real altar block (any `ALTARS` cell in the region)
  and 5 candles set round it on the floor. Backdrop `candle`.
- Play, 3 verses: the candles light in an order (3 candles, then 4, then 5),
  then dim; tap them in the same order. A wrong candle puts the verse out and
  it is shown again; no penalty but time. After verse 3, hold Pray for 2 s
  while light rises from the altar.
- Pays one cycle of the temple's current tier as devotion: 1 at Shrine, 1 at
  Chapel, 2 at Temple, 2 at Great Temple, 4 at High Temple. Rest one cycle /
  1.5: 12:30, 8:20, 12:30, 8:20, 12:30.
- Leave before the last verse pays nothing (the made list fills only on
  Pray). A staffed temple refuses: "A villager prays here."
- `HAND_GAMES.temple = { id: 'pray', verb: 'Pray', title: 'Pray', closeUp:
  'prayer' }`; new `DuiltGame.prayRound(s)`.

### Tavern: games in levels (MINI-16)

The tavern has no tiers today (checked: `structures.js` tavern has
`produces: { gold: 1 }`, `everySeconds: 8640`, no `tiers`). Tavern level is
defined by adding 3 tiers built like the temple's:

| Tier | Name | Needs | Unlocks |
|---|---|---|---|
| 0 | A Taproom | today's rules | Darts |
| 1 | An Inn | 2 tables, 2 barrels, 2 lights | Skittles |
| 2 | A Great Hall | 4 tables, 4 barrels, a fireplace, 4 lights | Dice |

Production is 1, 2 and 3 gold a cycle at Taproom, Inn and Great Hall (section 7).

Each game pays 0 to 3 gold a round. Rest is gold x 300 s (5:00 a gold), the
item rule; a round with no gold rests `MIN_REST`.

- Darts (tier 0): a board on the tavern's wall, 3 darts. Hold anywhere above
  the bar: a reticle drifts on a slow figure-of-eight; let go to throw.
  Bull 3 points, inner ring 2, outer ring 1, off 0. Gold =
  `round(points / 3)`, so 9 points pay 3 gold. Within darts, 3 rounds of
  difficulty unlock by play: the drift grows faster after a 6 point round,
  and a 9 point round at the fastest drift shows a "Champion" line. No
  extra gold for difficulty.
- Skittles (tier 1): 9 pins down a short lane, 2 balls. Swipe up: the
  swipe's angle aims, its speed sets power. Gold = `floor(pins / 3)`.
- Dice (tier 2): 3 dice against the barkeep's 3. Roll, then hold any and
  reroll once. Beat the barkeep's total: gold = the number of your dice
  showing 4 or more, capped at 3. Lose: nothing.

The panel shows the games as buttons, locked ones with "Raise the tavern to
an Inn to play Skittles." `HAND_GAMES.tavern = { id: 'tavern', verb: 'Throw',
title: 'Tavern games', closeUp: 'tavern', games: ['darts', 'skittles',
'dice'] }`; new `DuiltGame.tavernRound(s, game, gold)` clamps gold to 0 to 3.

## 5. Market makes nothing (MINI-17), no game for kiln, town hall, village (MINI-18)

### MINI-17

- `src/config/structures.js` market: `produces: {}`, `everySeconds: 0`.
  `makesGoods(market)` becomes false, so `StructureRegistry.collect` skips it
  and `Settlers` automatic job finding (line 779) passes it by.
- The trader job stays: `JOB_FOR_BUILDING.market = 'trader'` and
  `VillagerJobs.workOptions` use `JOB_FOR_BUILDING`, so the Work Hall can
  still send a villager there (keeps `tests/work-hall-all-jobs.test.mjs` line
  82).
- Panel lines (`DuiltUI.buildingDoes`): "Traders buy and sell here. It makes
  no goods." The "Makes nothing until a villager works here" line no longer
  shows, because `makesGoods` is false.
- Old worlds: nothing to migrate; `collect` already ignores buildings with no
  cycle.
- Tests: new `tests/market-makes-nothing.test.mjs`: the spec has no produces;
  a market collects nothing over 24 h, staffed or not; the panel lines above;
  sell orders still run (`tests/sell-orders.test.mjs` unchanged).

### MINI-18

A `HAND_NONE` map in `HandWork.js` gives the line `handWorkHtml` shows where a
building has no game:

- Kiln: "No hand game here. Fire brick and glass at the Kiln Oven inside."
- Town hall: "No hand game here. It collects its coin on its own clock."
- Village: "No hand game here. It makes wood, food and seed while a farmer
  works it."
- Market: "No hand game here. Talk to a trader inside."

Test: `tests/hand-work.test.mjs` gains one check per line.

## 6. Build order

Each is one PR, with its tests, in this order. 2 to 4 wait on 1; 5 to 8 can
run in parallel once 4 lands.

1. MINI-17 and MINI-18: market makes nothing, the 4 panel lines. Tests:
   `market-makes-nothing.test.mjs`, `hand-work.test.mjs` lines. Small.
2. MINI-11a, the shell: `BuildingGame`, `gameStage`, `HitFx`, `GameBar`, a
   test module (a single block to tap). Tests: `building-game.test.mjs`
   (framing maths for 390x780 and 1280x720, refusal text, Leave with an empty
   list pays nothing), `closeup-budget-browser.mjs`. Medium.
3. MINI-11b, `HandWork.planItems`, `credit` in `finishMade`, the pickaxe
   check, Leave-pays-made rule. Tests: `hand-work.test.mjs` (credit mix over
   300 rounds matches today's `finish`; rest values 4:30 and 5:00). Small.
4. MINI-14a, forest onto the shell plus its 4 upgrades; removes
   `TreeMachine`, `TreeBar`. Tests: `tree-view.test.mjs`,
   `tree-browser.mjs` (notch hit, Leave cancels, pays nothing, no rest).
   Medium. Proves the shell on a game the owner knows.
5. MINI-12, quarry 3D; removes the quarry bar. Tests: `quarry-game.test.mjs`
   (face finder on 3 fixtures, yields per crack, wear 7),
   `quarry-browser.mjs`. Medium.
6. MINI-13, mine 3D; removes the bar and `markerAt` code in `DuiltUI`.
   Tests: `mine-game.test.mjs`, `mine-browser.mjs`. Medium.
7. MINI-14b, farm onto the shell plus upgrades; then MINI-14c, pen. Tests:
   `soil-view.test.mjs`, `soil-browser.mjs`, `pen-minigame.test.mjs`,
   `pen-browser.mjs`. Two PRs, Medium each.
8. MINI-15, temple praying. Tests: `prayer-game.test.mjs` (devotion and rest
   per tier), `prayer-browser.mjs`. Medium.
9. MINI-16a, tavern tiers and darts. Tests: `tavern-tiers.test.mjs`,
   `darts-game.test.mjs` (points to gold), `darts-browser.mjs`. Medium.
10. MINI-16b, skittles; MINI-16c, dice. One PR each, Small to Medium.

Every PR runs `npm test`, `npm run test:performance` and its browser tests.

## 7. Owner decisions (12 December)

These override anything above that disagrees.

1. Leave cancels the round. It pays nothing, starts no rest timer, charges no
   tool wear, and the game can be started again at once. Only a finished
   round pays and starts the rest.
2. Haptics: ship sound and shake on iPhone; `navigator.vibrate` where present.
3. Tavern levels make more gold too: Taproom 1, Inn 2, Great Hall 3 gold a
   cycle, and each level unlocks its game.
4. Tavern games: darts at Taproom, skittles at Inn, dice at Great Hall.
5. Quarry pays more blocks and a colour mix: 8 stone plus 1 each of white,
   grey, orange and turquoise stone a finished round.

## Appendix A: mechanics outside buildings

"Instant" means one press, done, no game.

| Mechanic | Today | Proposal |
|---|---|---|
| Wash Clay | Hand recipe, needs water, 3 dirt to 1 clay, 2 tapped steps (Sift, Wash), batch 8 | Keep the steps; give each step `HitFx` `pop` and the chime on the last. No 3D. |
| Fill Bucket | Instant: Break with a bucket on water, also a hand recipe | Keep as is; add a splash particle burst and 12 ms haptic. |
| Empty Bucket | Instant: Place with a water bucket, also a hand recipe | Keep as is. |
| Chisel Break (`chiselBlock`) | Instant: one tap turns stone into its chiselled block | Use `HitFx` `chip` then `crack` on the block; stays instant. |
| Block breaking (axe, pickaxe, shovel) | Hold to break; time from `effectiveness` in `items.js` and tool tiers in `tiers.js` | Keep as is; reuse `HitFx` chip particles and haptic on each crack stage so it feels like the close-ups. |
| Farmland | Instant hand recipe, 1 dirt to 1 turned soil, batch 4 | Keep as is. |
| Sapling | Place in the ground; grows on game days | Keep as is. |
| Compost | Made at the compost bin (station recipe); Place on a crop or add to a farm | Keep as is; a green `pop` on the crop when used. |
| Bow | Break shoots an arrow | Keep as is. |
| Wizard wand | Break casts | Keep as is. |
| Mushy logs | Place; ready in 10 game days; break for 15 to 25 mushrooms | Keep as is; a `pop` burst of mushroom colour on the break. |
| Eat, drink, throw | Instant: Break eats or drinks, Place throws | Keep as is. |

The appendix adds no new games. It reuses `HitFx` so the same particles,
sounds and haptics play in the world as in the close-ups; that is one Small
PR after step 2.
