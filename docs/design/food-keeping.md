# FOOD-1 to FOOD-8: food goes bad, jars, shelves and cellars

Owner, 29 November:

> Food goes bad, except If it's put on jars. Food in the cauldron should take some min to make and stay there until collected. Jars need to be filled wth by tapping the cauldron with food or if a jar is placed they can't now, if we tap with the food in the jar it fills it. There should be a furniture called shelf's that allow to store jars, 3d, 6 jars per shelf, each shelf item has 2 shelfs. Food without jars should vary between 3 to 7 days to go bad. Food in jars should take three times more. Additionally let's add the possibility to store food like a year or two, if it's in a cellar bellow dirt. It needs to be a closed hole, doors work too. It can be made out of any rock wood or hard material, sand, dirt and gravel do not work. We could add a building that would made one. Placing it would build the building below the placing block.

Owner's answers, 29 November:

- The clock is game days (`GAME_DAY_SECONDS`, 15 real minutes). Food ages only while the game is open.
- Bad food becomes a new item, Rotten Food. It is not edible. It works as compost on farms.
- All 26 foods go bad (20 today plus the 6 basic stews of PR #401). Each kind has its own time from 3 to 7 days.
- A Glass Jar holds 4 portions of one food.
- A year is 100 game days: "Let's make it 100 days a year. To give 25 days season if we want to make seasons anytime." Cellar food keeps 100 to 200 game days.

Summary. Every food slot carries `used`, the share of its life already spent (0 fresh, 1 rotten). Once per game hour the game adds the elapsed days divided by the food's life in that place. Life is 3 to 7 days loose, 3 times that in a jar, and 100 to 200 days in a cellar. At 1 the slot turns into Rotten Food. A filled jar is its own item, `jar_<food>`, one jar per slot, its count the portions left. Jars fill at the Cauldron or when placed. A Pantry Shelf, 2 blocks wide, holds 12 jars on 2 levels of 6. A cellar is a closed room of hard blocks with ground on top, found by a bounded flood fill. A Cellar building digs one under the block you place it on.

Base: `origin/main` at `acd361c`, with PR #401 assumed merged. No game code in this branch.

## Calendar constants

New in `src/render/DayCycle.js`, next to `GAME_DAY_SECONDS`:

```js
export const SEASON_DAYS = 25;
export const GAME_YEAR_DAYS = 4 * SEASON_DAYS; // 100
```

Nothing else uses seasons yet. The cellar life below is written in `SEASON_DAYS`.

## 1. How freshness is stored

### The model: a share of life spent, per slot

A slot today is `{ id, count, wear }`. A food slot gains `used`, a number from 0 to 1.

- `used` is the share of the food's life already spent. Fresh food is 0. Rotten is 1.
- A share survives a change of place. An apple at `used` 0.5 has 3 days left loose (life 6). Put on a cellar shelf, it has 87.5 days left (life 175). The same 0.5 holds both.
- A timestamp ("made on day 12") does not survive that change, because the end date depends on where the food sat each day. The share does.
- `wear` stays for tools. `used` is only on food and filled jars.

Merging two stacks of one food takes the count-weighted mean of `used`: 10 at 0.2 plus 30 at 0.6 gives 40 at 0.5. The total days of life left across the 40 is kept. This applies in `add`, `move`, `sortSlots` and `Granary.add`. A whole stack goes bad at once.

Taking food out (`remove`, eating, villagers' meals) takes from the slot with the highest `used` first, so the food nearest to rotting goes first. Today `remove` takes from the last slot; for food it sorts its candidate slots by `used`, highest first.

### What it costs

The bag is 40 slots. A large town has about 20 storehouses at up to a few hundred slots each, plus chests, shelves, train cars and granaries. One pass over every slot is a few thousand reads, run once per game hour (37.5 real seconds). This is under 1 ms per pass.

### The clock: `duilt.days`, so it runs only while playing

`duilt.days` already counts game days and only grows while the world is open (`src/Game.js:4212`; saplings, Mushy Logs and turf use it). Sleeping moves it to morning, so food ages over a night slept.

- `DuiltGame` keeps `foodDay`, the `days` value of the last pass. It is saved.
- In `DuiltGame.tick`: when `days - foodDay >= 1/24`, run one pass with `dDays = days - foodDay`, then set `foodDay = days`.
- A pass adds `dDays / lifeDays(id, place)` to every food slot's `used`.
- Sandbox worlds (`inventory.endless`) never spoil.

### Where a pass looks

New `DuiltGame.foodPlaces()` lists every place that holds items, each with its place kind:

| Holder | Code | Place |
|---|---|---|
| Bag | `duilt.inventory` | loose |
| Storehouses | `structures` registry inventories | loose |
| Granaries | `Granary` | cellar for fruit and cereal, loose for the rest (FOOD-9) |
| Chests | `duilt.chests` | loose, or cellar (section 7) |
| Train cars | `trains` loads | loose |
| Villagers' carried goods | `VillagerJobs` carry objects `{ item, count }` | loose; the carry gains `used` |
| Pantry Shelves | `duilt.shelves` (FOOD-6) | loose, or cellar |
| Placed jars | `duilt.jars` (FOOD-5) | loose, or cellar |
| Cauldron pots | `duilt.cauldrons` | never spoils (section 5) |

Job escrow (`job.escrow`, a bill of `{ id: n }`) holds no freshness. Food in escrow comes back fresh. Food is rarely escrowed (building bills are blocks), so this leak is accepted and written down.

### Transfers must carry `used`

`add(id, count, { wear, used })` takes `used`. A missing `used` means 0, which is right for food that was just made: harvests, pens, cooking, crafting, loot and market buys.

Food moved from one holder to another must carry its `used`. Without it, a move would refresh the food. New `Inventory.take(id, n)` returns `{ count, used }` (the weighted mean of what it took), and these sites switch from `remove` plus `add` to `take` plus `add`:

- `Inventory.moveTo` (bag and storehouse screens, `src/ui/DuiltUI.js:2723`, `:2758`, `:2800`)
- `Granary.moveTo` and `StructureRegistry` granary sweep (`src/structures/StructureRegistry.js:201`)
- `VillagerJobs` store and fetch (`src/duilt/VillagerJobs.js:85`, `:162`, `:303`, `:324`)
- `StructureRegistry` delivery split (`src/structures/StructureRegistry.js:265`)
- Train loading and unloading (`src/world/Trains.js`)

A test fills each holder with food at `used` 0.5, runs each transfer, and checks 0.5 arrives.

### Saves

`Inventory.toJSON` writes `used` only when above 0, rounded to 4 decimals. `loadJSON` reads it and clamps it to 0 to 1. An old save has no `used`, so all its food loads fresh. `foodDay` missing loads as the current `days`, so the first pass after loading an old save adds nothing.

### Rotten Food

| id | name | kind | stackTo | colour | glyph |
|---|---|---|---|---|---|
| `rotten_food` | Rotten Food | raw | `STACK_GOODS` | `0x6b5a3a` | `moss` |

madeBy: "Food left too long. Not to be eaten. Two make one compost on a farm."

- When `used` reaches 1, the slot's id becomes `rotten_food` with the same count, and `used` is dropped.
- A rotten jar slot becomes one empty `jar`. Its portions go to the same holder as Rotten Food; when there is no room, the Rotten Food is lost and the jar stays.
- `compostCrop` and `compostFarm` (`src/duilt/DuiltGame.js:2309`, `:2319`) use 1 Compost if you have one, else 2 Rotten Food. The farm panel button says which it will use.
- Rotten Food is `kind: 'raw'`, so `isFood` is false and nobody eats it.
- The stale comment in `src/config/items.js` ("Fruit spoils, preserves do not") is replaced.

## 2. Days per food

New `src/config/food.js` holds the table and the life function.

```js
export const KEEP_DAYS = { apple: 6, /* ... */ };
export const JAR_FACTOR = 3;
export function cellarDays(fresh) { return SEASON_DAYS * (fresh + 1); } // 3 → 100, 7 → 200
export function lifeDays(id, place) { /* 'loose' | 'jar' | 'cellar' */ }
```

| Food | id | Loose | In a jar (x3) | In a cellar |
|---|---|---|---|---|
| Raw Meat | `raw_meat` | 3 | 9 | 100 |
| Milk | `milk` | 3 | 9 | 100 |
| Lettuce | `lettuce` | 3 | 9 | 100 |
| Raspberries | `raspberry` | 3 | 9 | 100 |
| Mushroom Soup | `mushroom_soup` | 3 | 9 | 100 |
| Cooked Meat | `cooked_meat` | 4 | 12 | 125 |
| Grapes | `grape` | 4 | 12 | 125 |
| Passion Fruit | `passion_fruit` | 4 | 12 | 125 |
| Zucchini | `zucchini` | 4 | 12 | 125 |
| Broccoli | `broccoli` | 4 | 12 | 125 |
| Hunter's Stew | `hunters_stew` | 4 | 12 | 125 |
| Forest Broth | `forest_broth` | 4 | 12 | 125 |
| Carrot, Potato, Cabbage, Pepper, Zucchini and Broccoli Stew | `carrot_stew` and 5 more | 4 | 12 | 125 |
| Peppers | `pepper` | 5 | 15 | 150 |
| Mushroom Dumplings | `mushroom_dumplings` | 5 | 15 | 150 |
| Apple | `apple` | 6 | 18 | 175 |
| Carrots | `vegetables` | 6 | 18 | 175 |
| Cabbage | `cabbage` | 6 | 18 | 175 |
| Egg | `egg` | 6 | 18 | 175 |
| Potatoes | `potato` | 7 | 21 | 200 |
| Acorn | `acorn` | 7 | 21 | 200 |

Reasoning: meat, milk and soft leaves and berries go first; roots, hard fruit, eggs and nuts last; cooked meals sit in the middle.

A cellar gives the same life to loose food and jars. Jars do not multiply on top of a cellar (owner, 29 November). A food item with no row gets 5 days, and a test fails when any `kind: 'food'` item has no row.

## 3. Filled jars

### One item per food, one jar per slot, count = portions

26 generated items, made from the food list the way potions are (`src/config/items.js:602`):

| Field | Value |
|---|---|
| id | `jar_<food>`, e.g. `jar_apple`, `jar_hunters_stew` |
| name | `Jar of <food name>`, e.g. "Jar of Apple", "Jar of Hunter's Stew" |
| kind | `food` |
| feeds | the food's `feeds` (one portion) |
| stackTo | 4 |
| jarOf | the food id |
| block | 623 (the placed jar, FOOD-5) |
| colour | the food's colour |
| glyph | `vase` |

- The slot count is the portions left, 1 to 4. A jar is never merged with another jar: `add`, `move` and `sortSlots` treat `jarOf` items the way they treat tools, so two half jars stay two jars and no glass is lost.
- `add('jar_apple', 8)` makes 2 slots of 4. `add('jar_apple', 3)` makes 1 slot of 3.
- Eating from a jar takes 1 portion. When a jar slot reaches 0 in `remove` or `take`, the slot becomes `{ id: 'jar', count: 1 }`. The empty jar comes back in the same slot.
- Because jars are `kind: 'food'` with `feeds`, the bag's eat action, villagers' meals (`src/duilt/Settlers.js:671`) and soldiers' `FOODS` list work on them unchanged. Villagers eating from a storehouse jar leave the empty jar there.
- Life in a jar is `KEEP_DAYS[jarOf] * 3`, read through `lifeDays`.
- A jar filled from food at `used` 0.4 starts at 0.4. The share carries over and from then on ticks a third as fast.
- The empty Glass Jar (`jar`, Age 4, 1 glass, `src/config/recipes.js:1425`) is unchanged and still catches fireflies.

The other option, one generic `filled_jar` with a contents field, was rejected. It needs a new slot field that every screen, sort, transfer and save has to read. Separate items reuse names, colours, feeds and the stack rules already there.

## 4. The placed jar (block 623)

- The Glass Jar and every `jar_<food>` gain `block: 623`. Block 623: "Glass Jar", shape `jar` (a 0.4-wide glass cylinder with a cork, in `src/world/propShapes.js`), material none, not full cube.
- `duilt.jars`: a Map `"x,y,z"` to `{ food, portions, used }`; `food` is null when empty. It is saved and pruned when the block goes, like chests.
- Placing an empty jar records an empty entry. Placing `jar_apple` with 3 portions records `{ food: 'apple', portions: 3, used }` from that slot.
- Tap (Place) on a placed jar while holding a food: the jar takes up to `4 - portions` of that food from the held stack. An empty jar takes any food. A jar with another food says "This jar holds Apple." `used` merges by weighted mean.
- Tap while holding anything that is not food: a toast says what is inside ("Jar of Apple, 3 portions. Goes bad in 11 days.").
- Breaking a placed jar gives `jar_<food>` with its portions and `used`, or an empty `jar`.
- Contents are drawn by `src/render/JarView.js`: one `InstancedMesh` of boxes, coloured by the food's item colour, height `portions / 4` of the jar. It shows jars within 48 blocks of the player, up to 1,024 instances, and rebuilds on a jar or shelf change. The same view draws jars on shelves.

## 5. The Cauldron

### Minutes per recipe

`seconds` per batch in `src/config/recipes.js`:

| Recipes | Today | New | Batch makes |
|---|---|---|---|
| 6 basic stews (PR #401) | 20 s | 120 s (2 min) | 1 |
| Hunter's Stew, Forest Broth, Mushroom Soup, Mushroom Dumplings | 40 s | 300 s (5 min) | 2 |

A full pot (`MAX_BATCHES` 16) of a full meal takes 80 minutes and makes 32 portions. The pot cooks only while the game is open, as now.

### It stays in the pot until collected

`Crucibles` already keeps a cooked batch in the pot (`molten`) until it is served. That stays. New:

- Cooked food in the pot does not age (owner, 29 November). It starts aging when it leaves the pot.
- Tap (Place) on a Cauldron while holding an empty Glass Jar: no close-up opens. 1 jar leaves the bag and `jar_<meal>` arrives with up to 4 portions from the pot, at `used` 0. A batch split by the jar leaves its rest in a new pot field `loose` (portions), which the next jar or Serve takes first.
- With no cooked food in the pot, the tap says "Nothing cooked yet. 3 minutes left."
- Holding anything else opens the close-up as now, with Serve into a bowl.
- `loadJSON` reads `loose`; missing means 0.

## 6. The Pantry Shelf (blocks 624 to 631)

The owner wrote "6 jars per shelf, each shelf item has 2 shelfs". Read as: one shelf item has 2 levels, each level holds 6 jars, so 12 jars per shelf item. The owner confirmed 12 jars, 2 levels of 6, on 29 November.

| Field | Value |
|---|---|
| Item | `shelf`, "Pantry Shelf", refined, stackTo 10, colour `0x9a7350`, glyph `rack`, Age 4 |
| Recipe | at the workbench: 8 planks |
| Blocks | 624 to 627 left half (quad, `facesYou: true`), 628 to 631 right half (quad, `stateOf` 624, `part: 'right'`) |
| Size | 2 blocks wide, 1 tall, 0.45 deep, against the back of its cell |
| Model | `propShapes.shelf_left` and `shelf_right`: 2 side posts, a bottom board, a middle board at 0.5, a top board, a back panel |
| Placement | like the bed: the second half goes to the right of the one you aimed; refused when that cell is not free |

- Each level is 2 blocks wide, so each jar gets a third of a block: 6 jars a level, 12 in all.
- `duilt.shelves`: a Map from the left half's `"x,y,z"` to an `Inventory` of 12 slots that takes only `jar` and `jar_<food>`, one jar per slot. Slots 0 to 5 are the bottom level, left to right; 6 to 11 the top.
- Tap while holding a jar (empty or filled): it goes on the first free spot, bottom level first.
- Tap with anything else: the chest store screen opens on the shelf, with the bag beside it.
- Breaking either half drops the shelf item and all 12 jars into the bag, then a storehouse, like a chest.
- `JarView` draws each jar on the shelf: glass instance plus coloured contents.
- Villagers do not eat from shelves. They eat from storehouses.

## 7. Cellars

### What counts

A chest, shelf or placed jar is in a cellar when a flood fill from its cell finds a closed room that passes all of these:

1. Inside cells: air, and any block that is not a full cube and not a door, trapdoor or fluid (chests, shelves, jars, torches, stairs, slabs, furniture).
2. Walls, floor and ceiling: every cell next to an inside cell is hard. Hard means a full cube with material `stone` or `wood`, minus Gravel (23); or Glass (10, 15, 16); or any door or trapdoor block, open or shut. Not hard: Dirt, Grass, Sand, Sand Path, Turned Soil, Clay (material `dirt`), Gravel, Snow, leaves and plants.
3. A fluid touching the room fails it.
4. Ground on top: for every inside cell under the ceiling, the block above that ceiling block is ground. Ground means material `dirt` (dirt, grass, sand, clay) or natural rock (Stone 3 and the terrain's own rock ids, listed in `src/config/food.js`). A wooden box on the surface, or under a house's upper floor, is not a cellar.
5. Size: 2 to 512 inside cells, at most 16 across in x and z and 8 high. The fill stops at 513 cells and fails.

### Cost and caching

- One check reads at most 513 cells and their 6 neighbours: about 3,100 `getBlock` calls, well under 1 ms.
- `duilt.cellarOf(key)` caches the answer per holder. The cache entry for a holder drops when a block changes within 16 blocks of it (the change list from `applyChanges`), and every holder rechecks once per game day.
- A holder in an unloaded chunk keeps its cached answer.
- The spoil pass reads the cache only.

### Life

Cellar life is `SEASON_DAYS * (fresh + 1)`: 100 to 200 game days, 1 to 2 years at `GAME_YEAR_DAYS` 100. Loose food and jars in a cellar get the same life.

Storehouses never count as cellars (owner, 29 November). They have abstract shelves and no single block to check.

### Granaries keep fruit and cereal (FOOD-9)

The owner's answer was cut off: "Storehouses no,, granaries fruit anc cereal as". Read as: a granary keeps fruit and cereal as long as a cellar does. This reading comes from a cut-off answer, and the owner can correct it.

- Fruit: `apple`, `grape`, `raspberry`, `passion_fruit` (`FRUITS`, `src/config/items.js`). Life in a granary 100 to 175 days, from the cellar column.
- Cereal: the game has none. No wheat, grain, oats, rice, corn or flour item exists. The crops are carrot, potato, cabbage, lettuce, pepper, zucchini, broccoli, coffee, hemp and cotton (`src/config/crops.js`). A cereal crop added later joins the list through a `cereal: true` flag on its item.
- Everything else in a granary (the farm vegetables) spoils at the loose rate, 3 to 7 days.
- A granary takes only `FARM_ITEMS` today (crop produce and seeds, `src/structures/StructureRegistry.js:74`), so fruit never reaches one. FOOD-9 adds `FRUITS` to what a granary accepts, and farm deliveries and the storehouse sweep move fruit there too.
- `lifeDays(id, 'granary')` returns the cellar life when the item is fruit or cereal, and the loose life otherwise.

### The Cellar building

A ready-made building on the building list, placed below the block you aim at, the way the mine is (`stampStarter`, `src/game/GameStructures.js:616`).

| Field | Value |
|---|---|
| Structure | `cellar`, "Cellar", Age 3, icon a jar, fixed size 7 by 7 |
| Cost | 40 stone brick, 4 planks, 1 door (ids `stone_brick`, `planks`, `door`) |
| Design | `starter_cellar` in `src/config/starterDesigns.js` |

Layout, with `y0` the aimed cell (the one above the ground):

- Room: inside 5 by 5, 3 high, from `y0 - 5` to `y0 - 3`.
- Shell: Stone Brick floor at `y0 - 6`, walls round it, ceiling at `y0 - 2`.
- Cover: the ground block at `y0 - 1` stays, so there is 1 block of earth on the ceiling. Where that cell is air or not ground, the stamp fills it with dirt.
- Way in: a straight Stone Brick stair, 1 wide, along one wall outside the room, from `y0 - 1` down to `y0 - 5`, walled in Stone Brick, open at the top at the aimed cell.
- Door: a Door (block 69) in the room's wall at the foot of the stair.
- 2 lanterns on the room's walls.

`stampStarter` sets `b.y = aimedY - 6` for `cellar`, like `mine` uses `MINE_FLOOR`. The stair and door are part of the design's blocks, so `mineStairs` is not needed. A test stamps it into a flat test world and checks `cellarOf` passes for a chest placed inside.

A cellar the player digs by hand counts the same. The building is a shortcut.

## 8. What the player sees

- Bag, hotbar, storehouse, chest and shelf slots holding food show a thin bar under the count, the same bar tools use for wear (`src/ui/DuiltUI.js:1858`). Full and green when fresh; amber below half; red below a fifth.
- Item tooltip, one line under the name:
  - "Goes bad in 2 days" (whole days when 1 or more left).
  - "Goes bad in 5 hours" (game hours under a day).
  - "Keeps 140 more days in this cellar" for a holder in a cellar.
  - "In a jar: goes bad in 11 days."
- The text uses `gameDaysText` style: game days, and a real-time hint in brackets on desktop ("about 30 min").
- When a pass turns food rotten, one toast per pass and one entry in Notices: "Went bad: 6 Apples, 1 Jar of Carrot Stew (bag, Storehouse)". Up to 3 kinds named, then "and 2 more".
- A once-only tip the first time food reaches amber: "Food goes bad. Glass jars keep it 3 times longer; a cellar keeps it for a year."
- The Cauldron's bar shows minutes left for the batch ("Simmering, 3 min left").

## 9. PRs, in order

Each PR has its own tests under `tests/` and runs `npm test`.

| # | ID | What | Size | Needs |
|---|---|---|---|---|
| 1 | FOOD-1 | Freshness core: `used` on slots, `src/config/food.js` table, `lifeDays`, the game-hour pass on `duilt.days`, `foodDay`, `foodPlaces`, `take` and the transfer sites, weighted merge, eat most-spent first, Rotten Food item and compost use, save and load, old saves fresh, the "Went bad" notice, `SEASON_DAYS` and `GAME_YEAR_DAYS` | L (about 500 lines) | #401 merged |
| 2 | FOOD-2 | Freshness on screen: the bar on slots, tooltip lines, the first-time tip | S (about 150) | FOOD-1 |
| 3 | FOOD-3 | Filled jars: 26 `jar_<food>` items, portions as count, no merging, empty jar back at 0, 3x life, eat from a jar | M (about 250) | FOOD-1 |
| 4 | FOOD-4 | Cauldron: 2 and 5 minute recipes, no aging in the pot, `loose`, fill an empty jar by tapping, minutes left on the bar | S (about 150) | FOOD-3 |
| 5 | FOOD-5 | Placed jar: block 623, shape, `duilt.jars`, place filled jars, tap with food to fill, break gives it back, `JarView` | M (about 300) | FOOD-3 |
| 6 | FOOD-6 | Pantry Shelf: blocks 624 to 631, model, 12-jar inventory, tap to shelve or open, break drops, jars drawn on it | M (about 300) | FOOD-5 |
| 7 | FOOD-7 | Cellar detection: flood fill rules, cache and invalidation, cellar life for chests, shelves and jars, "in this cellar" tooltip | M (about 300) | FOOD-1, FOOD-2 |
| 8 | FOOD-8 | Cellar building: structure, `starter_cellar` design, placed below the aimed block, stair and door | M (about 250) | FOOD-7 |
| 9 | FOOD-9 | Granaries: take fruit; fruit and cereal keep cellar life there; the rest loose. Read from a cut-off answer | S (about 100) | FOOD-1 |

FOOD-1 is large because a partial version would refresh food on every move it misses. It can be split at the owner's word into 1a (model, pass, saves) and 1b (transfer sites, Rotten Food, notice), merged back to back.

## Block and item ids

| Ids | Task | Use |
|---|---|---|
| 623 | FOOD-5 | Glass Jar, placed |
| 624-627 | FOOD-6 | Pantry Shelf, left half, 4 facings |
| 628-631 | FOOD-6 | Pantry Shelf, right half, 4 facings |

Free on `origin/main` at `acd361c`: 573 to 579, 616 to 619, 623 and up. PR #401 adds no blocks.

New items: `rotten_food` (FOOD-1), 26 `jar_<food>` (FOOD-3), `shelf` (FOOD-6).

## Owner answers, 29 November

1. A jar in a cellar keeps 100 to 200 days, the same as loose food there. No 3x on top.
2. Cooked food waiting in the Cauldron does not age. It starts aging when it is served or put in a jar.
3. A Pantry Shelf holds 12 jars: 2 levels of 6.
4. Storehouses never count as cellars. A granary keeps fruit and cereal as long as a cellar (FOOD-9). This reading comes from a cut-off answer ("Storehouses no,, granaries fruit anc cereal as"); the owner can correct it. The game has no cereal item yet.
