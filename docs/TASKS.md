# Duilt: every task in one place

Asked for directly: "We need to be better at keeping our house organised …
a complete task document, with every idea and thing we discussed to do
there listed. This way we can divide the work through different ways. Make
sure we don't forget anything from the past." Then: "I'd like to have one
and only tasks file, and then inside you can divide which ones are for you
or not", and "your work is to document everything that we discussed to do
in that document no more".

**This is the one and only tasks file.** It lists what was asked for or
agreed: in the chat since 6 October, in the owner's lists, and in the old
planning docs. Nothing is added that wasn't discussed. The old planning
docs are in `docs/history/`, for reference only.

## How to read it

- **ID**: use it to talk about a task, in the chat, a commit or a PR.
- **Who**: Claude, Cline (briefs in section 12), or the owner.
- **Status**: *to do*, *waiting* (on the owner), or *done* with its PR.

Names in **Who** record previous responsibility, not an exclusive reservation.
Any agent can take an open task after checking current main, open PRs and other
active work. A feature marked done may still need a physical-device playtest;
that does not mean its implementation should be repeated.

When something lands: change its status here, with the PR. When something
new is asked for: add it with the owner's words quoted.

---

## 0. Start here: state on 31 October 2026

### The white screen of 29 to 31 October, and what it changed

From the 29 October evening merges until 31 October, opening any world froze the
picture, then the 3D view went blank (the page background, `#eef5f4`) while the
interface kept working. It happened on the owner's phone, desktop and laptop.
It never reproduced in headless Chromium, including the owner's real 289-chunk
world, a signed-in open, the production build and the live CSP.

- **Live site branch.** Vercel deploys production from `main` (checked by the owner
  on 31 October: deployment of 078faea, source `main`, environment Production).
  An earlier note here blamed `claude/voxel-sandbox-game-heuhyq`; that was wrong.
  Why the first test after the rollback still failed is not known (likely tested
  before the deploy finished, or on a cached page).
- **Live site stuck on 31 October (found 5 November).** The bundle served at
  duild-seven.vercel.app has the Planing Bench and the Garrison but none of #273
  (soldiers' heads, patrols), #280 (work clothes) or #283 to #287 (Counter,
  Crucible, Machines row, spear guard model). So nothing merged after about
  b8125ab reached players: Vercel stopped putting new `main` deployments live,
  Cause: Vercel's production branch (Settings, Environments, Production, Branch
  Tracking) was set to an older branch. The owner set it to `main` on 5 November
  and the live bundle then had the Crucible, the straight legs and the spear guard
  model.
- **Rollback.** #262 restored `main` to 5419dae (after #252). The game worked once
  that reached the live branch. #263 and #264 then brought back everything except
  the parts listed below.
- **Likely cause, not proven:** #251's commit 2a70f9b. It delays loading of the war
  and Sky code and adds a shader warm-up that skips drawing while shaders compile.
  #256 and #259 changed that warm-up but never reached the live game before the rollback.

Still out of `main` (in git history, to bring back only with a phone test):

| What | Commit or PR | Why it is out |
|---|---|---|
| Delayed loading of war, Sky and showcase code; shader warm-up that withholds frames | 2a70f9b (#251), 269273d, 2424cac | likely white-screen cause |
| Soldiers drawn in instanced batches | 394799e (#251) | performance only; rendering change |
| Warm-up time limits | #256 (Codex), #259 | fixes for 2a70f9b, not needed without it |
| Account test for imported worlds | 47b8f8e | expects #251's import code |

Back in `main`: station recipes (49bb620), one name per item (#254), failed open
returns to the worlds screen (#257), CSP fonts (#258), faster cloud opening (#260),
saved position kept (#261), Aurelion finishing your target and safe soldier
formations (#264, raiders still count as enemies).

### Open now, in order

| ID | What | Status |
|---|---|---|
| HOUSE-4 | Vercel production deploys from `main`; nothing to change. `claude/voxel-sandbox-game-heuhyq` is no longer needed and can be deleted with the others (HOUSE-1). | done, checked 31 October |
| HOUSE-5 | **Preview logins.** Neon Auth trusts only `https://duild-seven.vercel.app`, so signing in fails on Vercel preview links. Adding a preview address needs the owner's yes (it is a security setting). | waiting on the owner |
| TECH-19 | **Sign-in is on `production`.** The game always signed in through `production`'s endpoint (ep-quiet-firefly), where both accounts live. After the 9 November restore, Neon's settings tools showed sign-in only on the archived branch (br-old-snow, ep-holy-wildflower), which the game does not use, so settings changes there had no effect. On 18 November, after snapshot `snap-curly-boat-aeree39g`, Neon Auth was provisioned on `production`: same auth project, same accounts and IDs, all 46 worlds still linked. The archived branch is no longer needed for sign-in. Afterwards `GET /players` returned 500 for an hour: the running database still checked sign-in passes against the key it loaded before provisioning. A fresh compute start fixed it. After any sign-in change, restart or suspend the `production` compute. | Claude | done 18 November; owner tested sign-in with a code |
| SAVE-7 | **A stored upload backup must not stall the game.** `Game.sendUnsent` rebuilds the whole unsent world copy at sign-in. It also wrote `spawn = null` over the account's position (fixed in #261). Make it fail fast, drop a copy that keeps failing, and never block opening a world. | done, #267 (merged with #268): one send at a time, callers wait at most 20 seconds, it waits while a world opens, and a copy that fails 3 times with the account answering stops being sent (it stays on the device until a newer copy replaces it) |
| PERF-2 | **Bring back 2a70f9b and 394799e safely, if still wanted.** Only with a Vercel preview tested on the owner's phone and desktop (needs HOUSE-5). Start without the shader warm-up gate. | to do, after HOUSE-5 |
| IMP-10 | Crafting interfaces, one per station (below). Step 1 (stations open their own recipes) is in `main`. Steps 3, 4 and 5 merged 31 October (#268, #269, #270). Code freeze for testing from 31 October. | in progress |
| IMP-12 | Working logic: villagers working and building, building first (below). | answered 29 October: "Working logic is villagers working yes, and building. Building requires more attention I think." Start with villagers building; after IMP-10 |
| TECH-WH | **PR #255, the Work Hall panel**, is open from before the rollback. Merge current `main` into it and recheck before merging. | done, merged 31 October as #255 |
| SAVE-6a | Atomic saves (migration 0006): validated on the Neon branch `atomic-saves-validation`, not applied. Needs the owner's go, `VITE_ATOMIC_SAVES=true` in Vercel, a redeploy, then the migration. | done: live since 25 December 2026 (migration 0006, `VITE_ATOMIC_SAVES=true` in `.env`) |
| HOUSE-1 | Delete the old branches on GitHub's Branches page, `claude/voxel-sandbox-game-heuhyq` included. | owner action |

Data change made during the incident: the cloud world "Testing new migration and
gameplay" had `spawn = null` and was set to `{x: -0.5, y: 104, z: 8.5}` (ground at home).

---

## Agent handoff — checked 23 October 2026

The owner is taking a break from this project to focus on others and may use
other agents. This is the handoff index into the tasks below, not a second
backlog. **Performance and stability remain the owner's first priority.**
No engine migration, native app port or reduction in world detail has been
chosen. This chat is handing off its remaining work rather than reserving it.

**Verified baseline:** main includes [PR #239](https://github.com/bernardogomesnunes/GameNew/pull/239)
(merge `730c5c3`), Storage Remote #235, inventory search #236 and the performance
gate hardening #234. No open PRs were found at this audit. PR #239 passed both
CI jobs and local verification: **7,550 tests, 0 failures / 292 files**, build,
performance budgets and browser checks. These are dated results, not a promise
that an agent's later checkout has passed them. Re-fetch/recheck before work.

| Priority / state | Existing IDs | What the next agent should do |
|---|---|---|
| First: unresolved lag / Reload | TECH-18 | #242 fixes the measured normal-autosave stall and localStorage capacity path with background binary IndexedDB saves. Profile remaining render-submission/meshing spikes. Reproduce the owner's actual Reload using diagnostics or a saved world; the original crash is unresolved. |
| First: sustained performance | TECH-8; playtests under TECH-17 and TECH-9 | #241 records the 30-minute baseline with failed persistence; #242's 11-minute hardware follow-up confirms two actual autosaves and restore with 4–15 ms game-thread save work. Repeat a full 30 minutes on the new pipeline and profile physical iPhone hardware. Remaining render/mesh stalls prevent an overall performance sign-off. |
| Follow-up implementation | TECH-7 | Finish lazy loading war/Sky modules; map/story already load lazily. Check the download/bundle change and exercise late-game routes, saves and cancelled loads. |
| Follow-up maintenance | TECH-10 | Extract one Game.js subsystem per PR with existing behavior preserved. Coordinate files with other agents; a refactor alone is not an FPS improvement. |
| Discussed crafting follow-up | CRAFT-10 | Owner, 18 November: machine choices show the item's 3D picture (tiles in the game's paper and wood, picked one in green); on a phone the Carpenter's Table puts every part in with one Place; the teal accent (#299e8a) is gone from these screens. Screens: `docs/screens/station-tiles/`. | Claude | done in this PR |
| CRAFT-8 | done: the Counter's 3D sawing and dragging (CRAFT3D-1) and the bench close-ups with a timed hold (CRAFT3D-2 to 7) are the chosen interaction |
| Partial: model-backed Battle | OLD-3; ASK-3 | Local LM Studio strategies work. Finish a separately configured authenticated hosted/mobile connection only after the owner supplies/chooses the endpoint arrangement; see `docs/local-ai.md`. |
| Partial: multiplayer Battle | OLD-4 | Direct/LAN building and positions work. Remaining scope is combat/game-state synchronization and internet connectivity/relay. Do not present current co-op as complete Battle multiplayer. |
| Database scaling | TECH-14; ASK-5 | Migrations 0001 to 0012 are live since 25 December 2026, checked saves included; the scaling work remains. Do not run migrations or activate production features without the owner's explicit approval. |
| Owner / playtest decisions | OLD-5, TECH-16, HOUSE-1, HOUSE-3; sections 9–10 | Battle balance, any paid always-on database choice, optional Cline setup and approved branch cleanup remain. Physical-device checks include crafting, mobile world creation, inventory search and Storage Remote. ASK-1 is conditional on another save failure, not a current authentication blocker. |

**Start safely:** read `AGENTS.md`, fetch main, check worktrees/status and open
PRs, and preserve other agents' changes. Claim a task by ID with its actual
scope. Use one coherent branch/PR and update this file when integrated. Old
branch names and completed briefs are history, not evidence of missing work.
This documentation request does not authorize starting those implementations.

**Validation:** use `npm ci`, then `npm run dev`. In PowerShell, local offline
development can use `$env:VITE_NEON_URL=''; npm run dev`. Run focused tests,
then the checks relevant to the change. Performance work uses `npm run test:performance`,
`npm run test:performance:browser` and
`node tests/full-game-rendering-browser.mjs`; failure recovery uses
`node tests/crash-diagnostics-browser.mjs`. Full regression/build commands are
`npm test` and `npm run build`. CI definitions are in `.github/workflows/`.
Never raise a performance cap simply to make new content pass. Keep measured
CPU geometry bytes separate from total GPU memory and rendering counts
separate from frame-rate guarantees.

---

## Who's on what

**ChatGPT**
- Gameplay batch integrated into main: crafting, the storage interface, Work Hall
  builder/hauler jobs, larger building designs, house variants, natural mob
  movement, emerging raid sites, connected mountain ranges and distant scenery.
- LM Studio strategies work through a local development-server bridge. Direct
  one-guest co-op supports shared building edits and positions; internet relay
  and full Battle combat/state synchronization remain separate work.
- Save/import guards, browser checks, CI, worker generation, lazy map/story,
  metadata checks, local diagnostic exports and wiki updates are implemented.
- Repository reconciliation on 21 October included every local and fetched remote
  branch, the uncommitted mobile world-selection changes, cloud-limit contracts,
  the optional debug overlay and world secrets. No stashes or additional worktrees
  held additional unfinished work at that reconciliation. A retained external
  checkout may still exist; inspect worktrees before cleanup. The atomic-save
  migration remains disabled and **not applied**.
- Future tasks follow `AGENTS.md`: regular commits, pushed branches and a PR at
  task completion. GitHub CLI authentication is working; PRs can be created.
- GitHub's default branch is `main` (set and verified through GitHub on
  23 October). GitHub CLI authentication is working.
- First GPU-work reduction, crash recovery diagnostics/download and the
  full-game rendering gate are integrated in #239. TECH-18 and TECH-8 remain
  open. #241 adds three measured streaming/minimap optimizations and a
  completed 30-minute desktop profile with failed local persistence; the
  owner's original Reload is not yet reproduced. #242 adds background local
  persistence and an 11-minute desktop run with two confirmed autosaves and
  restore. Remaining submission/meshing stalls and physical-device testing
  are the immediate follow-up; visuals and performance caps are unchanged.
- Remaining work is explicitly marked in the tables; phone playtests, production
  database rollout and branch deletion still require the owner's action.

**Cline** (briefs in section 12)
- Nothing open: CL-1 to CL-14 are done.

**Owner**
- Try things on the phone: section 2 and section 9.
- Answer ASK-3 to ASK-5 (section 10); ASK-1 only if saving fails again;
  Battle balance (OLD-5).
- Cline's settings on your computer (HOUSE-3).
- Once there are players: keep the database awake (TECH-16).

---

## 1. Saving

| ID | What | Who | Status |
|---|---|---|---|
| SAVE-1 | **The testing world lost progress** ("Was not able to save my testing world it lost a lot of progress"). Saving works again, tested by the owner on 20 October; before, Save showed "Not saved — try again". | Owner | done |
| SAVE-2 | **A world missing from the account's list is treated as deleted**: saving stops for that session and the backup copy is thrown away. Now the backup is kept, Save says the world wasn't found and can be tried again, and the world is never made again on its own. Deleting a world on purpose still throws its backup away. | ChatGPT | done, #231 |
| SAVE-3 | **"Save and leave" leaves even when the save failed**, without saying so. Now it stays in the world and says why; only a save that went through takes you to your worlds. | ChatGPT | done, #231 |
| SAVE-4 | **Failed uploads retry without telling you.** Now one message when uploads start failing ("Not saved to your account yet", why, and that it's kept on this device), tries again on its own after half a minute, then 1, 2, 4 and 5 minutes, at once when the connection comes back, and one message when it lands. | Claude | done, #233 |
| SAVE-5 | **The backup copy may not fit** in the browser's small local storage (about 5 MB) for a big world. Now a copy too big for it goes to the browser's bigger store (IndexedDB; a 12 MB copy checked in Chromium); if it fits nowhere, you're told once. | Claude | done, #233 |
| SAVE-6 | Explain account size-limit errors and suggest exporting a copy. The database limits have been live since 6 October; no database changes needed. Transport and retry/error handling checked. | ChatGPT | done; integrated into main 21 October |

---

## 2. Just done: try it on your phone

Checked by tests, most in a test browser, none on a real iPhone.

| ID | What | PR |
|---|---|---|
| TECH-18 / #239 | Download diagnostics is now available on the game's Reload screen. Play on iPhone and Windows PC; if it stops, retain the report and note the world/mode and action just before failure. Reduced covered far-terrain submissions keep detail/view distance; the original crash remains unresolved. | done implementation, #239; real-device verification open |
| STORE-2 | Hold the Storage Remote and tap/right-click to open the current world's storage directory, then open actual shelves; check this away from the placed controller too. | done, #235; real-phone check remains |
| INV-1 | "Can you add search to inventory? Keep the height of the panel fixed while giving results" — searches bag and equipped items by name, keeps original slot actions, and retains the panel height for many, few or no matches. Equipment rows collapse while filtering and return when cleared. | done, #236; merged into main 21 October; real-phone check remains |
| NOW-21 | The game was breaking with the new land: far fewer triangles to draw everywhere (about half at home, a tenth at a huge peak); huge peaks less blobby, with an uneven outline, ridges and valleys, and a second summit. | #234 |
| NOW-20 | Saving: a failed upload says so once, tries again by itself, and says when it's up; a big world's backup copy fits now. | #233 |
| NOW-19 | The new mountains, plains and giant trees in old worlds too; the rounder starter house, townhouse and cottages. | #232 |
| NOW-18 | ChatGPT's second round, checked and merged: saving keeps your backup when a world goes missing from the list, Save and leave stays put if the save failed, villagers no longer climb onto roofs, compost into a farm, raiders don't vanish at a pond, huge mountains, broader plains, flatter deserts and three shapes of giant tree. | #231 |
| NOW-16 | ChatGPT's work, finished and merged: deep caves with ruins, caravan camps and mossfolk villages to raid, raided places marked on the map, composting, the Garrison training spear guards, new roof colours for the other buildings, cleaner stone, pink leaves on some birches, more detailed villagers, and Cline's thirteen small tasks. | #230 |
| NOW-17 | A big world opens again: it's fetched and saved a part at a time. | #229 |
| NOW-1 | Storage controller takes things too; on desktop, two-column store pop-ups, pop-ups you can drag, the bag beside them, dragging stacks between them. | #222 |
| NOW-2 | Forging the ring moves you to Age 8 at once; a world stuck at the end of an age moves on as it opens. | #221 |
| NOW-3 | Placing a mine puts it 91 blocks down, with a stair up to the surface. | #220 |
| NOW-4 | Tap a trader (or anyone who talks) where they are on screen. | #219 |
| NOW-5 | The mine's fifth level brings up nightstone as well as sunstone. | #218 |
| NOW-6 | Only the Helix flies; the Plainer glides. | #217 |
| NOW-7 | Roof edges show over the walls too. | #216 |
| NOW-8 | Sunstone at mine level 5; a crop slot more per farm level; meat from every pen; Sort in storehouses. | #215 |
| NOW-9 | Faster start-up. | #214 |
| NOW-10 | Buildings make things only while the game is open; forests you can run through. | #213 |
| NOW-11 | Granary keeps the harvest; hungry villagers named, with Give food. | #208 |
| NOW-12 | Mine building with five levels of ore. | #207 |
| NOW-13 | Plain Save that keeps you in the world; Auto jump in Controls. | #206 |
| NOW-14 | Jump that forgives a slightly early or late tap; Marble Table at Age 4. | #205 |
| NOW-15 | Storybook house, storehouse and market. | #209 |

---

## 3. The "Adding changes" list (20 October)

The owner's list, item by item; implementation status is recorded below.

### 3.1 Making blocks

> "Building stuff is only blocks and gathering them is just a crafting
> mechanics. I'd like to change that. I want blocks like stone to have a
> mechanic to craft."

| ID | What | Who | Status |
|---|---|---|---|
| CRAFT-1 | "Quarry will give stone only." | ChatGPT | done; integrated into main 21 October |
| CRAFT-2 | "stone marble cobble, coloured stone except turquoise should be obtained by processing the rock." | ChatGPT | done; integrated into main 21 October |
| CRAFT-3 | "To darken we need some kind of forge." | ChatGPT | done; integrated into main 21 October |
| CRAFT-4 | "to lighten we should have some bleach bucket to place them." | ChatGPT | done; integrated into main 21 October |
| CRAFT-5 | "For wood we should have a full carpentry set of tools to do the diff kinds of furniture as a wooden mill is not enough." | ChatGPT | done; integrated into main 21 October |
| CRAFT-6 | "The crafting experience here in the pop up should be slightly different and more interactive." Ordered action-button work steps, batch quantity, bill and cancellation. | ChatGPT | done for step-based workflow; integrated into main 21 October; richer interaction is CRAFT-8 |
| CRAFT-7 | "To mold and forge weapons we can have the same logic." | ChatGPT | done; integrated into main 21 October |
| CRAFT-8 | "Ok they will have timing challenges dragging or crafting animations ? Is that documented as a task?" Record and define this richer crafting interaction; the delivered action-button steps do not include timing challenges, dragging or crafting animations. Choose the interaction, touch/keyboard controls and cancellation/material rules before implementation; preserve the existing recipe/station/tool and performance safeguards. | Any agent + Owner for interaction choice | discussed follow-up; not implemented; lower priority than TECH-18/TECH-8 |

Crafting verification (21 October): finite-inventory touch browser at 390×780
checks processing, furniture and weapon routes, batches, cancellation, station
and tool changes, shortages, full bags, stale popups and repeated taps. Active
work shows its full bill and spends only on the last step. Nearby station and
water checks do not generate terrain; each action checks only its recipe.
The full regression run passed 7,448 checks; the extended crafting checks also
pass. Performance budgets and production build pass. Physical-phone playtesting
remains with the owner. Existing natural rock deposits remain mineable; the
processing routes provide their crafted supply and turquoise stays natural.
The carpentry delivery includes reusable Saw, Chisel, Plane and Mallet
items/requirements plus work steps. These four tools and the Weapon Mold
already have dedicated 3D box models in `src/config/itemModels.js`, consumed
by the held-item renderer (`src/render/heldModel.js`); do not list those models
as missing. Crafting's bounded station/water checks are already delivered,
not an open terrain-generation task.

### 3.2 A storage interface

| ID | What | Who | Status |
|---|---|---|---|
| STORE-1 | "Buildings need a lot of blocks to do. And food and all take a lot of space. We need a third storage item which is called a storage interface. Which is a block that should be placed on top of the storage manager and it allows me to see the list of storages and what they have, and clicking shows me all the items." | Claude | done; integrated into main 21 October; handheld follow-up in STORE-2 |

**STORE-2 — Storage Remote:** "for store 1, finish it with a new item that the
user can hold which allows him to see the storage interface remotely anywhere
in the game." Implemented in **PR #235**, with a reusable Age 3 recipe, held 3D
model, mobile tap/right-click access to the current world's storage directory
and existing shelves. Age 3 hand recipe: 4 planks, 1 glass, 2 copper ingots.
**Done with PR #235**, integrated with inventory search and current main on
23 October. No background storage scanning is added.

### 3.3 Villagers who work

> "To make everything more interesting we should have villagers doing
> chores like building, and storing stuff. My idea is to have another
> building right in the beginning that allows to give jobs to villagers.
> This way we can make buildings way bigger."

The Work Hall now assigns builder and hauler jobs, including construction and
storage deliveries. The old nearest-building production boost is not the
whole implemented jobs system; JOBS-1 through JOBS-4 are already integrated.

| ID | What | Who | Status |
|---|---|---|---|
| JOBS-1 | A building, right in the beginning, that gives jobs to villagers. | Claude | done; integrated into main 21 October |
| JOBS-2 | Villagers who build. | Claude | done; integrated into main 21 October |
| JOBS-3 | Villagers who store stuff. | Claude | done; integrated into main 21 October |
| JOBS-4 | With villagers building, buildings way bigger. | Claude | done; integrated into main 21 October |

### 3.4 A world at a bigger scale

> "We need to step up our world generation. With big trees, and some big
> mountains we need to reinforce the scale. We need wider and bigger
> mountains and I mean a Kilimanjaro exists from time to time. 1 block is
> 1 meter remember. Plains bigger and deserts flatter. We should add big
> caves, that go deep like mine deep, and have big galleries, with ruins."

| ID | What | Who | Status |
|---|---|---|---|
| WORLD-1 | Wider and bigger mountains, and now and then a Kilimanjaro. (The world is 200 blocks tall.) Wider ranges; in about 4 of every 10 areas of 1,024 blocks, a huge peak 420 to 560 blocks across rising to 174–186 high, never near the start or under the floating island; an uneven outline, ridges and valleys, and a lower second summit ("mountains look too blobby", #234). In every world, old ones too (the owner said yes). | ChatGPT, Claude | done, #231, #232 |
| WORLD-2 | Big trees. Giant trees now come in three shapes, spreading, spire and tiered, up to about 40 blocks of trunk. | ChatGPT, Claude | done, #231, #232 |
| WORLD-3 | Bigger plains, flatter deserts. Plains and deserts about 28% wider, with gentler rises and bigger flat stretches. | ChatGPT, Claude | done, #231, #232 |

In old worlds too: a saved world keeps the chunks you changed and your
claimed land, and makes the rest again from its seed, so the land away from
your builds takes the new shape. Where a kept chunk meets a remade one there
can be a step.
| WORLD-4 | Big caves, as deep as the mine, with big galleries and ruins. One in every 512-block area: a 100-block main hall, an upper hall, a walkable slope down from the surface, and a ruin with pillars and a chest. | ChatGPT, Claude | done, #230 |

Terrain follow-up (21 October, integrated into main): the owner asked for
"cordilheiras, and not just a blob" with a gradual transition into plains.
Connected backbones, branching ridges, peaks/saddles and broad foothills now
replace isolated oval uplift and climate-driven mountain bumps. Existing
claimed/changed chunks stay saved; regenerated unclaimed land takes the new
shape. This is an analytic landform system inspired by TerraForged/Tectonic,
not hydraulic erosion or a downstream river-network simulation. Same-seed
browser comparisons are in `art/review/terrain-ranges-*.png`.

### 3.5 Creatures

> "Mobs have weird behaviours, let's make them more natural. Villagers are
> going on roofs from the ground without even jumping."

| ID | What | Who | Status |
|---|---|---|---|
| MOBS-1 | Villagers going onto roofs without jumping. (Found: a villager could step straight up 4 blocks.) Now they step up one block at a time and walk round a wall or house in the way; where there's no way, they give up and stand. | ChatGPT | done, #231 |
| MOBS-2 | More natural behaviour for mobs. In part: "Polish idle and roaming creatures" (ChatGPT, on main since 20 October). | Claude | done; integrated into main 21 October |

### 3.6 World creation

| ID | What | Who | Status |
|---|---|---|---|
| HOME-1 | "the amount of text we have on the selection of world type when creating a new world" — "show all cards and buttons in mobile instead of having scroll". Short descriptions and a compact layout keep Duilt, Battle, Creative, Back and Next visible; short wide screens use three columns. Verified in a touch browser at 11 phone/desktop sizes, down to 320×480, with mode selection and navigation preserved. | ChatGPT | done; integrated into main 21 October; physical-phone check remains |

---

## 4. Buildings

| ID | What | Who | Status |
|---|---|---|---|
| LOOK-1 | "the houses look squares … the ones I sent have this organic form. also they diversify the textures by using multiple blocks on the walls." Keep the current designs as templates and improve them. The starter house has clipped corners and a hip roof; the townhouse and village cottages have stepped corners (the owner said yes). Already-built houses stay as they are. | ChatGPT | done, #232 |
| LOOK-2 | The two ways the owner suggested for it: "not sure if by level would be feasible, or to have different house types available to build on our building list." | Claude | done; integrated into main 21 October |
| LOOK-3 | "Buildings need rebuilding, they need to fit more the mood and vibe of the mobs whimsical and mystical": the house, market and storehouse (#209); the other ready-made buildings with two-colour roofs and timber trim, the workshop teal and mint instead of slate (approved 20 October). | ChatGPT | done, #230 |
| LOOK-4 | Cleaner stone textures: Stone, White Stone, Dark Stone, Stone Brick. | ChatGPT | done, #230 |
| LOOK-5 | White leaves white, and pink leaves on about 40% of birch trees (approved 20 October). | ChatGPT | done, #230 |
| LOOK-6 | More detailed villagers: collars, cuffs, pockets, boots, hair, aprons and packs on all six settlers and four citizens. | ChatGPT | done, #230 |
| GARRISON-1 | The Garrison trains spear guards instead of making stone and planks (approved 20 October). | ChatGPT | done, #230 |

---

## 5. Open from earlier lists

| ID | What | From | Who | Status |
|---|---|---|---|---|
| OLD-1 | Two or three new peoples to raid. Two: dune caravan camps and mossfolk forest villages, each with guards, a chest and talk. | Batch 4 | ChatGPT | done, #230 |
| OLD-2 | Places you've taken marked on the map; new ones appearing over time. Raided places are marked, and bounded emerging-site generation adds new places over game days with saved progress. | Batch 4 | Claude | done; integrated into main 21 October |
| OLD-3 | Battle mode with AI rivals through an API key, kept on our server. The owner offered their own model server (needs HTTPS, key in an environment secret). | Batch 4 | Claude + Owner | local LM Studio integration verified; hosted/mobile reachability remains separate |
| OLD-4 | Battle mode with real multiplayer, inviting friends. | Batch 4 | Claude | direct/LAN co-op building and positions verified; full combat/state sync and internet relays remain |
| OLD-5 | Battle balance: how strong rivals feel and how often they come. | Batch 4 | Owner | waiting |
| OLD-6 | Composting: a bin turns seeds and leaves into compost, which speeds a farm or raises its yield. The compost bin, and compost on a growing crop moves it on one stage (#230); "Add compost" in a farm's panel moves all its growing crops on one stage (#231). | Batch 3 | ChatGPT | done, #231 |
| OLD-7 | Mist round the floating island and cloud below it: the one part of the look and sound plan not in the game. | Look and sound plan | Claude | done; integrated into main 21 October |
| OLD-8 | Battle worlds show as "Duilt" in the account's world list. Fetch, retain and render Battle metadata in live and remembered lists. Verified actual row rendering; the UI no longer drops the flag. | Batch 4 | ChatGPT | done; integrated into main 21 October |

---

## 5a. The 29 October list ("Improvements")

The owner's words, in order. Their note on the list: "This is a batch of
changes, some are more direct and specific and some are more broad. Please
review it and ask me stuff to refine how you plan this work." The sketch the
list mentions (`Attachments/…pdf`) did not arrive with the file; ask for it
again if a task below needs it. The questions in **Open question** are for the
owner and block the task until answered.

| ID | What | Who | Status |
|---|---|---|---|
| IMP-1 | **Explorers give saplings and other materials.** "Dark logs reminded me of something, we need explorers to give saplings and other materials when approaches, saplings should grow to trees." Saplings already grow into trees in 10 game days (`duilt/Saplings.js`) and leaves drop them; explorers already speak (`EXPLORER_TALK`) but give nothing. Add a gift when you approach and talk to one: saplings first, then a few raw materials the explorer carries from where they came. **Decided 29 October:** "Each explorer should have 2 gifts available, that can be taken. since we have them passing by this should work." So each explorer carries two gifts, taken one at a time, and is empty after both. Saplings first; the second is a raw material. Still to choose when building: which materials (dark and white logs, seeds, clay). Owner, 31 October: "Build with villagers should show them placing the blocks and take time to be done." Today (`duilt/VillagerJobs.js`) a builder walks to each block and places one every 0.8 seconds (`ACTION_SECONDS`), with no placing animation. Wanted: you see the villager place each block (an arm swing or carrying the block to it), and a building takes noticeably longer to finish. Owner, 31 October, on the time: "The time they take to place all blocks." So there is no separate building timer: a building is done when the villagers have placed every block, and the time comes from each visible placement. It keeps going while the game is closed, an exception to "game closed no production" (see IMP-20). | Any agent | done, #248: two gifts per explorer, given when you talk to them |
| IMP-2 | **Barracks: upgrade it and train more, no bed count.** "would be nice to update the building and allow to create more, remove the number of beds logic." Today the barracks needs 4 beds, 2 weapon racks, 2 training pieces and a 30-block hall, and holds a soldier a bunk. Replace the bed rule with the building's level: each upgrade (the same Evolve path other buildings use) raises how many soldiers it can train and hold. **Decided 29 October:** 10, 20 and 40 soldiers for levels 1 to 3 ("Im ok with those numbers"). Beds become decoration only and drop out of the requirements. | Any agent | done, #247: levels 10, 20, 40; Evolve upgrades; beds no longer count. Safe formations in front of the building, #264 |
| IMP-3 | **Garrison follows the same rule.** "Garrison with the building from the user to activate It is pretty cool, but it's better if we have the same rule here, to update the building and allow to create more too." The garrison (`id: military`, Age 8) is built from your own walls, then trains soldiers on request. Give it levels like IMP-2, with the same cap-by-level rule, so both military buildings work alike. Do after IMP-2 so they share one implementation. | Any agent | done, #247, with IMP-2 |
| IMP-4 | **Building emojis out, text only.** "Buildings emojis look disgusting, can we remove them and leave only text here?" Every building spec in `config/structures.js` carries an `icon` emoji, shown by `ui/DuiltUI.js` in the building panel, the finish list and the claim list. Remove the emoji from those places and show the name alone. Check the layout on a phone, since the icon column gives the row its shape. Skills and goals use their own icons; leave them unless the owner says. | Any agent | done, #245 |
| IMP-5 | **Aurelion kills what you attack.** "Aurelion should kill the mobs the user attacks." In hunt mode Aurelion picks the nearest enemy (`world/Guardian.js`). Make it choose the creature you last hit instead, in every mode, and finish it quickly. **Decided 29 October:** "ONLY ENEMIES YES": bandits, raiders and war soldiers, never farm animals. | Any agent | done, #246; finishes your last target until beaten, #264 |
| IMP-6 | **Carpentry rebuilt around tools used on things, not carried.** "We should not have the carpentry tools all of them in bag to craft stuff, one thing usually per items. So carpenter planer should be placed and give more planks. Saw should be held, chisel can break blocks and turn them into decorative blocks, saw could turn planks into a template for furniture, and then placing that template and using an item called toolbox on it will make it a piece of furniture." This replaces the interim rule in PR #243 (furniture needs only the saw in the bag). Parts: (a) the **plane** is a placed station that turns logs into more planks; (b) the **saw** is held, and used on planks makes a furniture template; (c) the **chisel** breaks a block into its decorative version; (d) a **toolbox** item, used on a placed template, finishes it into the furniture piece. Big and touches recipes, items, placement and the crafting panel. **Decided 29 October:** build in phases ("yes"): the placed plane first, then saw templates and the toolbox. Still to choose when building phase 1: does the plane replace the wood mill's plank bonus or sit beside it, and what a placed template looks like. | Any agent | done: phase 1 (#249) and the Counter (CRAFT3D-1) and bench close-ups (CRAFT3D-2 to 7) replaced phases 2 and 3 |
| IMP-10 | **BIG PRIORITY: review every crafting interaction, one interface each.** "Let's add as a big priority to review all interactions with buildings foundry kiln and the items forge bleach mill carpenter items and stone mill. Each one needs its own interface. Only saw should be held to craft stuff, the rest should be placed." Also: "Forge should be placed like the bucket and there should be an interface to make stuff there." Decided 29 October: **held** tools are the saw (furniture, beds, paintings), the chisel ("held, breaks blocks into decorative ones") and the weapon mold ("Weapon mold held"); **placed** are the plane (a Planing Bench since #249) and the mallet ("plane mallet should be placed"). Placed blocks: forge, bleach bucket, wood mill, stone mill, planing bench, mallet. Buildings: workshop, foundry, kiln, engineering centre, university, temple, and the **Work Hall** (owner, 29 October: "Another one that we need to add to the review of interfaces is work building. It has weird stuff there"; several of these panels were reworked by Codex, so check what each shows against what it does). Steps: (1) PR #253 gives every placed block its own list of recipes instead of the whole workbench; (2) audit each one on a phone: what opens, what it lists, what it needs in the bag; (3) the mallet as a placed bench, and drop the plane and mallet from the bag rules (bows still ask for the plane tool); (4) the chisel as a held tool that breaks a block into its decorative form; (5) check the kiln and foundry panels one by one. Do not merge steps; one PR each. **Owner's notes, 29 to 30 October:** the model to follow is the barracks panel ("Barracks is a fairly well achieved example of a specialised ui for it's context"). Keep the bench's item-crafting screen as it is ("I don't want to change the interface of the crafting of an item in the bench, this is unnecessary"). The overall feel needs work ("overall the experience of crafting in the game is shitty"). The Work Hall "has some drop-downs that are off styling": PR #255 restyles its job pickers and supply picker and is still open. Steps to add: (6) the Work Hall panel, PR #255; (7) the forge's own make-it-here process, later. | Any agent | in progress: step 1 (each placed block lists its own recipes) in main via #263; step 5 done 31 October: the kiln panel shows each firing's output with a progress bar and time left (or that it waits for room), and the foundry panel shows the ore and metal its recipes take with how much you carry; step 4 done 31 October: held, Break with the Carpentry Chisel turns stone or cobblestone into stone brick, sandstone into sandstone brick, dark stone into dark brick, bricks into pillars and marble into a marble pillar, inside your land, spending nothing; step 3 done 31 October: the mallet is a placed **Joinery Bench** (Age 2; fences 3 a plank, gates 2 planks, chests 4 planks), the mallet item is no longer made or asked for, and only bows ask for the plane; the forge's own make-it-here process is planned for later (owner, 29 October: "This needs to be done in forge when placing it, I should add there the items, and have the process. But that's planed, we can tackle it later") |
| IMP-11 | **Dark and white logs by name.** "Dark log does not appear to me." The item was called "Dark Wood" and the recipe "Char Dark Wood", so searching for a log found nothing. Owner, 29 October: "dark logs item should always be called dark logs, same for every item, one name per each." Every item now has one name: the item and the block it places share it (Turf, Turned Soil, Gold, White Log, Dark Log were the five that differed), and a workbench tile is titled with the item it makes, not a separate recipe name. Seeds and their plants, and ores and their gems, are different things and keep their own names. A test checks it. | Any agent | done, #254 (rolled back by #262, back in #263) |
| IMP-12 | **The working logic of the game, after IMP-10.** Owner, 29 October: "After fixing that we should Persue the working logic of the game." Owner, 29 October: "Working logic is villagers working yes, and building. Building requires more attention I think." So: villagers taking jobs and carrying goods, and above all villagers building (queued designs, how they fetch materials, place blocks and finish). Start with building. | Any agent | done, merged 31 October (#275 via #273): builders swing at each block (1.6 s a block) and building goes on while the game is closed |
| IMP-7 | **The map works in the past and the future.** "Map should work on past and future." What the map does today in the Past (dinosaurs) and the Future (futurians, the Archive) has not been checked; the owner says it does not work there. First reproduce it. Then make the map and minimap read the world you are in: terrain, your position and the markers that exist there. **Owner's answer 29 October:** "not getting this one". Needs the owner's description in plain words first: when you travel to the Past or the Future and open the map, what do you see (nothing, the home world, the wrong place)? Reproduce it in the game before building. | Any agent | done in the PR that changes this line: owner, 15 November, "the map should show the render of the map and its coordinates". In the Past and the Future the map is read off the loaded blocks (±150 blocks), with your coordinates; home's border, kingdoms and places are left off there |
| IMP-8 | **Explain the showcase.** "What the hell is the showcase? It broke my game, explain me what it is." It is a workshop tool behind the menu's "Show the workshop tools" switch: one Creative test world with every building, animal and person at once, for checking how the game looks; never saved. Its menu card and section now say so, that it is heavy, and that opening it saves and closes your world; it asks before opening. Found while doing it: **Save and leave could not get you out of the showcase** (it is never saved, so the save counted as failed and kept you in it since SAVE-3); now it leaves. | Claude | done, #252 |
| IMP-9 | **What broke when the showcase opened.** The owner says it "broke my game". Find out which: a crash, a freeze, a lost world, or a bad save. If opening it can overwrite or lose the world you were in, that is a bug to fix. If it only is heavy, cap what it builds on phones. **Owner's answer 29 October:** "I dont know what this is either". So the showcase was probably not what broke the game. Do not spend time on it until the owner sees the break again; then record the device, the world and the last action (the Reload screen's Download diagnostics does this). | Any agent | on hold, no repro; the Save-and-leave trap found under IMP-8 is fixed and may have been it |
| IMP-13 | **A placed station's panel is its own, not the workbench.** Owner, 31 October: "So when opening a thing like wood mill or any other I shouldn't see workbench on the too I should see what I opened." Opening a wood mill, stone mill, forge, bleach bucket, planing bench or joinery bench shows that station's name at the top, not "Workbench". | Any agent | done, merged 31 October (#276 via #273) |
| IMP-14 | **A station lists only its own recipes.** Owner, 31 October: "The recipes should not show bench recipes this ones are only able to be made in this items." A placed station's panel lists only the recipes made at that station; workbench (hand) recipes stay out of it. Check what #263 already filters before building. | Any agent | done, merged 31 October (#276 via #273) |
| IMP-15 | **Transformations as a place-it-in, watch-it-change process.** Owner, 31 October: "for the melting building, o would like a more dynamic way of putting the items like a spot that I could place them and they would move in the new form to the other. The rule must be if it's a transformation of n item into another it should be with this form." Owner, 31 October, on the forge: "we should have that flow to create in the forge pop up. Not in the workbench in that container when make the item." So everything the forge makes (grey stone, dark logs, dark stone and bricks, metal swords) is made in the forge's own pop-up with this flow, and leaves the workbench; this is IMP-10 step 7. At the foundry (smelting) and the forge first: an input spot where you put the items, and they move across and come out in their new form at an output spot. The rule for every recipe that turns an item into another item (smelting, washing, charring, milling, planing): use this form. Ties in with IMP-10 step 7 (the forge's own make-it-here process) and CRAFT-8 (timing, dragging, animations). **Decided 31 October:** "They should be an item spot to place the item. The timings should be pretty quick for most things, like min 30 sec max 2 min. It should be one at a time yes". So: the panel has an item slot to put the items in and one to take the result from; items go through one at a time; each item takes between 15 seconds and 2 minutes, most near the short end (owner, 31 October: "For each let's make min 15 sec then"). **Decided 31 October:** the item spots are in the station's pop-up (an input slot, a bar for the item in work, an output slot), and work goes on while you walk away. | Any agent | done, merged 31 October (#279 via #273): forge, foundry, mills, bleach bucket, planing and joinery benches; 15 to 90 s a batch |
| IMP-16 | **Villagers and other mobs: better models and natural movement.** Owner, 31 October: "mobs speaciallu villagers need some work. They need improvements in their 3d modeling, and movements, they stop in a weirdly Manner, they need to stop with both legs straight, and they should have natural movements. Also they are able to go to roofs of the house. It seems that they can't open doors." Parts: (a) better 3D models, villagers first; (b) when they stop walking, both legs come back straight; (c) natural walking and idle movement; (d) villagers still reach house roofs (MOBS-1 and NOW-18 fixed one way; reproduce what is left); (e) villagers open doors and walk through them. | Any agent | done, merged 31 October (#274 via #273): doors, roofs on load and under construction, straight legs on stopping, smooth turning; new 3D models (part a) still to do and need the owner's direction. **4 November**, owner: "the villagers stop with the legs wrong": with a panel open the villagers were not redrawn, so they froze mid-stride; they now finish the step and stand straight (the PR that changes this line) |
| IMP-17 | **Military residents are headless and stand still.** Owner, 31 October, first: "I created military residents and they are not showing. I can't see them anywhere." Then: "I found the warriors and they are headless and still." So they exist, but (a) they are drawn without a head and (b) they do not move. Fix the model so the head is drawn, and give them the same movement rules as villagers (IMP-16). Check first whether the headless model is the soldier model itself or something lost when standing in formation (#264 changed formations). | Claude | done, merged 31 October (#273): the head was a NaN matrix from a text id; idle soldiers now stroll within 4 blocks of their post. **Reopened 4 November** (owner: "still headless and they seem stuck in one place"): the Garrison's spear guards had no model, and their stand-in's helm box hid the face; and a walk to a spot behind a wall left a soldier shuffling against it for good. Fixed in the PR that changes this line: a `shield_guard` model with an open-face helm; patrols of 7 blocks with 1 to 4.5 s rests, spots chosen with a clear walk, a stuck walk given up after 2.5 s |
| IMP-18 | **The bow at the Planing Bench, not the plane in the bag.** Owner, 31 October: "It seems that the carpentry plane still needs to be in my bag to be used instead of placed." Since IMP-10 step 3 (#268) the bow is the only recipe that asks for the Carpentry Plane in the bag (it was kept on purpose then). Move the bow to the placed Planing Bench (`station: 'planing_bench'`), drop its plane tool rule (it keeps the saw), stop making the Carpentry Plane item (keep it so old bags load, out of the collection book like the mallet), and update the recipe blurbs, the wiki and `tests/joinery-bench.test.mjs`. | Any agent | done, merged 31 October (#277 via #273); the Planing Bench moves to Age 1 so the bow stays an Age 1 make |
| IMP-19 | **A placed Workbench for full crafting; the menu bench makes only simple things.** Owner, 31 October: "crafting need more details, workshop should have an item (new one) called workbench. That should allow to do all the crafting, on the bench that o have from The menu I should only be able to craft the more simple stuff." Parts: (a) a new **Workbench** item, made for or at the workshop, that you place and use for all the crafting; (b) the bench opened from the menu keeps only the simple recipes. **Decided 31 October:** the menu bench keeps everything up to Age 2; the placed Workbench works anywhere once placed. Fits with IMP-13 and IMP-14 (each station shows its own name and only its own recipes). | Any agent | done, merged 31 October (#278 via #273): Workbench by hand at Age 3 (owner's choice, 31 October) or at a workshop; the menu panel is renamed Bench |
| IMP-20 | **Buildings you place yourself take time, longer than with villagers.** Owner, 31 October: "We should also add time for buildings to be built when placed by me without villagers and we should make sure that it takes more time then the villagers." Today a ready-made building placed by the player (`Game.stampTemplate`) appears at once. Make it go up over time, block by block like IMP-12, and always slower than the same building with villager builders, so the Work Hall is worth using. **Decided 31 October:** "Not twice like maybe 0.5 faster only, I don't need to stand nearby, they should keep working while I'm gone." So villagers are 0.5 times faster: your own building takes 1.5 times as long as the same building with villagers. You do not have to stay near it, and it keeps going while you are away from it. While the game is closed, your own building does not go on: it waits, under the rule "game closed no production". Only villager builds (IMP-12) go on while the game is closed (owner, 31 October: "For this case we should break that rule", then "I was talking about villagers not the ones I placed"). | Any agent | done, merged 31 October (#275 via #273, with IMP-12); your own saved designs still place at once |
| IMP-21 | **Villagers in work clothes when they get a job.** Owner, 31 October: "I'd like the villages to remain as they are and have a change of style and avatar when they get a job." Decided: they get a job automatically, but only once a Work Hall is placed; "the job should match" the building (forest: woodcutter, farm and village: farmer, quarry and mine: miner, kiln: kiln worker, market: trader, town hall: clerk, tavern: innkeeper, temple: acolyte; Work Hall roles: builder and carrier); work clothes plus a tool (a vest in the job's colour, the job's hat, its tool in hand) on their own model and face; back to their own look when the job ends. | Claude | done, merged 31 October (#280) |
| IMP-22 | **No army in the Stone Kingdom battle.** Owner, 5 November: "Built the sanctuary for the first time in duilt, have aurelion and triggered the battle with the stone kingdom. I did not see any warrior, either my army moved. But I received a message saying my archers brought me some gold." So the battle started (the archers' gold message came), but neither the Stone Kingdom's warriors nor the owner's army showed or moved. Reproduce from a save with the sanctuary and Aurelion: check `army.field` and the wanderers' war party, where they spawn, and whether WarriorView and ArmyView draw them. | Claude | **8 November**, owner: "I don't see them. Never did." Replayed round 2 on the current build with the owner's barracks (4 warriors, 5 archers): 4 bandits came from the south-west and the archers shot them about 40 blocks out, round won in 19 s. So the war works but is fought out of sight; the owner's save shows round 1 won the same way (the gold message). The live site also ran the 31 October build until 5 November, where soldiers stood still. Done in the PR that changes this line: a war tracker on the HUD (`#vital-war`, duilt/warTracker.js) while a round is on: "Round N · X of Y left · D m" with an arrow to the nearest attacker from where you look. Rounds 1 to 3 send bandits, not Stone Kingdom soldiers (by design, docs/wiki/combat-and-war.md); whether to change that is the owner's call. **Parked 8 November** (Fixes Duilt list, 3: "I didn't see any warrior from stone kingdom, and Aurelion killed them, I saw the notification. Also Aurelion didn't move to kill them."): the owner checks #289 first; open questions are why Aurelion kills them out of sight and whether it should walk to the fight. **8 November, later still**, owner: "They should raid my city, not die 40 blocks out. They should come and attack my soldiers." Done in the PR that changes this line: soldiers meet attackers within 16 blocks of their post and chase no further than 22 (were 28 and 44); archers shoot from their post and no longer walk out. Replayed round 2: the attackers now fall 8 to 11 blocks from the town centre (were about 40) **8 November, later**, owner: "I'm being attacked by stone soldiers and I don't see them anywhere. Aurelion killed them right next to me." Cause found: the strangers' view draws at most 64 people and a round's attackers are added last to the list, so near a kingdom its guards took every place (reproduced: 80 guards about, 0 of 4 attackers drawn). Fixed in the PR that changes this line (render/strangersToDraw.js): over 64, anyone fighting you is drawn first, then the nearest. Still open: Aurelion seen doing nothing while it kills them (no attack animation?). **8 November, the raid itself**, owner: "Ideally the raid only stops when it reaches the village. And starts killing everyone." Decided: villagers can die (yes), raiders still rob storehouses (yes), a round ends only when every attacker is dead (yes). Done in the PR that changes this line: a round's raiders rob a storehouse, then hunt the nearest villager, soldier or you (stage `rampage`) and never go home; badly hurt, they fight on; villagers have 10 health, heal 8 s after the last blow, and die (Settlers.hurt, toast). **8 November, Aurelion**, owner: "Aurelion does not attack them, it stays in place and they die." Its blows landed with nothing shown, and it never turned to what it struck. Done in the PR that changes this line: it faces its target and fires a beam of light from its mouth at anything within 10 blocks (Guardian.beam, GuardianView), with a rear and lunge; at its side it still takes a blow back; told to attack, it hunts within 18 blocks of you as well as of itself. The raid attackers are seen now (owner, 8 November) |
| IMP-23 | **A left-hand slot, and shields.** Owner, 5 November: "I think we need to add a slot for left hand and add a shield to the game too." A second hand slot beside the hotbar (an off-hand), and a shield item to hold in it: blocks or lessens a blow while held up. To choose with the owner: how you raise it on a phone (a button, or always up while not swinging), how much it blocks, what shields are made of and at which Age, and whether a torch or other items can go in the left hand too. | Any agent + Owner | done in the PR that changes this line: a Left hand slot (WEAR_SLOTS `offhand`) and three shields, Wooden (Age 1: 6 planks, 1 hide), Iron (Age 5: 5 iron ingots, 2 planks) and Diamond (Age 10: 3 diamonds, 2 iron ingots, 2 planks). Each adds 1, 2 or 3 armour and turns a whole blow aside 15%, 25% or 35% of the time, wearing with every blow (DuiltGame.absorb). A 20-box 3D model with boards, rim, painted cross and boss shows in the bag, low on the left in first person and on the avatar's forearm (config/itemModels.js shieldModel, HandView, AvatarView) |
| IMP-24 | **Doors with detail.** Owner, 5 November: "Doors need better 3d too ..., they look dull and silly. They need detail." Doors drawn as pixel-textured models like the machines and people (tools/mobs): planks, a frame, hinges, a handle, and per wood or metal kind. | Claude | done in the PR that changes this line (world/propShapes.js): a frame of stiles and rails, recessed panels a shade lighter, iron hinge straps across both faces, an iron lock plate and handle, and a window with glazing bars in the top half; an open door keeps its colours (swing() dropped them). Every wood's doors share the shape |
| IMP-25 | **Touch look and tap stopped working once.** Owner, 5 November, on the phone: the left stick still moved the avatar, but dragging to turn the view and tapping to break blocks did nothing. Closing the browser and opening it again fixed it. Not reproduced yet. Look for a touch that never ended (a lost `touchend`/`pointercancel`, for example when the page was left or a panel opened mid-drag) leaving the look handler thinking a finger is still down, and for anything that blocks touches over the view (an overlay left open). | Any agent | Claude | done in the PR that changes this line: owner, 10 November, "when I'm next to a lot of npcs like the warriors game freezes my camera". The look zone kept a finger as down when a tap threw or a touchend was lost; it now lets go first and a new finger takes over (tests/look-touch-stuck.test.mjs) |
| IMP-26 | **Builders: see them place blocks, a footprint, no overlaps, a start notice.** Owner, 8 November (Fixes Duilt list, 1): "Builders are building but I'm not seeing their avatar placing blocks. Also when placing for them to build it should add the boundaries of the building. And not collapse with other buildings. When placed it should trigger the notification that the builder started." Parts: (a) the builder walks to each block and is drawn placing it (arm swing, block appears); (b) placing a design for builders shows its outline on the ground; (c) a design that overlaps another building is refused, with the reason; (d) a toast "Your builder started on X". | Claude | done in the PR that changes this line. (a) Cause: UIManager passed only the building type to Game.stampStarter, so "Build with builders" lost its flag (and the design picked) and went up "by itself" like Place, with nobody there; the owner's save had 2 builders assigned and every build marked self. Now it reaches the builders, who walk over and swing at each block (IMP-12); Place still builds it yourself (owner, 8 November: "the place building and build with builders seems to do the same thing"). (b) Every building waiting or going up shows its footprint as an orange outline (render/BuildSitesView.js). (c) A building with a block inside one of yours, or over one being built, is refused and names it (VillagerJobs.enqueueBuild). (d) "Ada started on the Starter village" with the first block |
| IMP-27 | **A small raid bar at the top of the HUD.** Owner, 8 November (2): "I need a progress bar in the top of the UI telling me about the raid, small like the hunger progress." IMP-22 (#289) added a chip during a round: "Round N · X of Y left · D m" with an arrow. Still to do: a thin bar like hunger's that empties as the attackers fall, and before a round, the time until it comes. Ask the owner whether the chip already covers it after they try #289. | Claude | **8 November**, owner: "When a new batch of soldiers invades it should show a bar on top, that empties when a soldier is killed." Done in the PR that changes this line: the war chip (#289) has a bar, full when a round arrives and emptying as each attacker falls |
| IMP-28 | **Pushing and knock-back.** Owner, 8 November (4): "physical behaviours when interacting with other mobs, like pushing them with my body, or if I hit them they should have some slight knock back, this should be a bit higher with sword." Walking into an animal, villager or soldier nudges them aside; every hit knocks the target back a little, more with a sword (heavy blows already throw back, see docs/wiki/combat-and-war.md). | Claude | done in the PR that changes this line: `world/bodies.js`. A blow throws its target back along the blow with a hop, by its mass (a chicken 1.8 blocks and nearly a block up, a person half a block, a triceratops 0.13 and no hop); a sword 1.6 times a fist, an arrow 0.7. Animals, bandits, soldiers, warriors, villagers and you are all thrown, never up a step or into a wall. Bodies in the same place push each other apart through a spatial grid with no per-frame allocation (`Crowd`, run from `Game.keepApart`): animals, people, villagers, soldiers, warriors, the guardian and you, the lighter giving way; siege engines, gods and seated people are walked round. With it: animals, soldiers and the guardian gather speed, brake and turn instead of snapping; soldiers and warriors fall instead of dropping in one frame; anybody over a pit falls into it; deer, boar, horses and raptors swim when fleeing, hunting or following. 60 warriors and 40 animals: 0.05 ms a tick before (1,400 warrior pairs inside one another), 0.14 ms after (none) — `tools/performance/crowd-bench.mjs`, `tests/bodies.test.mjs` |
| IMP-29 | **Detailed grass.** Owner, 8 November (5): "Grass looks shitty, it's just two points, I would like it to be detailed, like real grass, some taller, some small, with thin leaves." Grass tufts (render/GrassView.js) as clumps of several thin blades of mixed heights and shades, swaying with the wind, within the phone's frame budget. | Claude | done in the PR that changes this line: each tuft is 11 thin blades (3 triangles each) of mixed heights, bending outward, dark at the root and light at the tip; the wind bends the tips most. Full-game scene 2.49 M triangles (budget 3.1 M) |
| IMP-30 | **Real 3D for the Planing Bench, Workbench and Storage Controller.** Owner, 8 November (6): "Both the planer, the storage controller and the workbench should have 3Ds that make sense. Not planks. Planer and workbench are both kind of tables, with planer has a machine to cut and plane the wood, workbench has drawers below. Storage controller should be some kind of screen." Pixel-textured models through tools/mobs like the machines (#285): a planing table with its blade and feed rollers, a workbench with drawers under the top, a storage controller as a framed screen with glowing rows. | Claude | done in the PR that changes this line, as box shapes like the mills (world/propShapes.js): the Planing Bench is a table with an iron planer, cutter drum and blade, feed rollers and a plank going in rough and out planed; the Workbench a thick top over three drawers, a vice, a hammer and a saw; the Storage Controller a cabinet with a screen of glowing rows and lit buttons. Fronts face -z (no facing variants: the ids after them are taken) |
| IMP-31 | **The Sky King's gifts after the Stone Kingdom war.** Owner, 8 November (7): "If I come in good terms to the sky kingdom after beating the stone raid, sky king should give me some loot. Sword, armour, and gold." On the white path, winning round 10 and being on good terms with the Sky Kingdom: the Sky King gives a Sky Sword, a set of sky armour and gold, once, with a message. To choose: what "good terms" means in the game today. | Any agent + Owner | done in the PR that changes this line: good terms = the war won, no Black Ring, the Sky Kingdom standing. The first time you come to the Sky Kingdom then, a sky sword, sky armour and 20 gold ingots, once (kept until your bag has room) |
| IMP-32 | **No way to get or use hide for leather.** Owner, 8 November (8): "Can't make hide any form to craft leather stuff." Hide drops from deer, boar, goats and cows (config/mobs.js) and leather armour and the Leather Backpack use it (config/armour.js). Find what blocked the owner: no animals near, drops not landing, or the leather recipes hidden or at the wrong station. Then fix it, and say in the crafting panel where hide comes from. | Any agent | done 9 November: hide already drops from deer, boar, goats and cows and makes the leather armour and both backpacks (config/armour.js); the owner had seen them. Added: a pen with cows gives 1 hide a cycle (Ranch.HIDE_PER_CYCLE; owner: "Would be nice for the farm to generate a bit if it has cows") |
| IMP-33 | **Forests that grow white or dark wood.** Owner, 8 November: "wood farms need to be dynamic and I should be able to build white leaves and dark wood farms. It should be a variation, no need for different building, the card should have a way to select which one. This should only be available after age 3." One Forest building (config/structures.js `forest`), with a choice on its card: ordinary wood, White Wood (White Log, White Leaves) or Dark Wood (Dark Log, Dark Leaves). The kind picks what the forest needs to count as valid (its trunks and canopy in that wood) and what it yields. The White and Dark choices unlock from Age 3; before that the card shows ordinary wood only. "Dynamic" to confirm with the owner: whether it also means the forest regrows its trees, or only the choice of wood. | Any agent | done in the PR that changes this line: a forest's card has "Grows: Oak / White wood / Dark wood" from Age 3; any of the three woods counts as its trees, and the choice picks what it yields. "Dynamic" read as the choice only |
| IMP-34 | **"The building would cross protected land" placing a village in Age 9.** Owner, 8 November. One message stood for three refusals in VillagerJobs.enqueueBuild (Game's canPlace): a block outside your land, a block over one of your claimed buildings, or a block where you stand. Done in the PR that changes this line: the reason now says which (`placeProblem`). If it is the land, the starter village (about 26 by 17 blocks) may simply not fit yet. | Claude | Claude | done. The cause, found by placing one in a test world: the village is 26 blocks wide and centred where you aim, so aiming at ground under about 10 blocks away put you inside its outline, and nothing is built where you stand. Your save shows 7 refusals, all before the fix went live. Game.clearOfPlayer now slides a stamped building forward along the way you face until you are out of its outline (tests/village-clear-of-player-browser.mjs) |
| IMP-37 | **Orders for barracks and Garrison soldiers.** Owner, 9 November: "soldiers from barracks and garrison should have order: defense which have then ready to defend the village, around the building, patrol (which has 1 of them patrol the village) and formation to call all of them to the front of the building. They are always gathering at the front now." | Claude | done in the PR that changes this line: Defend (default; posts spread round the building, walking round its corners to get there), Patrol (one sword loops round all your buildings, 4 blocks out), Formation (all in front, standing still). Buttons in the pop-up; saved with the world (world/Defenders.js ORDERS) |
| IMP-38 | **An older device's copy wrote over a newer save.** Owner, 9 November: "I logged in my game on the desktop and lost all progress done in mobile." The desktop sent its Age 8 copy over the Age 10 world saved from the phone: an upload only warned ("Your changes are the ones kept") when the account held a newer revision. The Age 10 world was restored from the database's 05:05 history; the Age 8 one stays on the Neon branch "production (old)". | Claude | done in the PR that changes this line: flush and the start-up unsent copy refuse to upload when the account's revision is past the one this device last agreed (Game.staleAgainst); the copy stays on the device. A device with no agreement on record (cleared storage) still uploads as before |
| IMP-39 | **One open session per world.** Owner, 9 November: "we should have the same game open in all devices. We can deal with opening the world at the same time gracefully, by telling the user if another session is open, if the user wants to proceed we will close that another session." | Claude | done in the PR that changes this line: storage/WorldSession.js and the world_sessions table (migrations/0007). Opening a world used elsewhere in the last 6 minutes asks "Open it here and close it there?"; the other tab finds it taken at its next save or when it comes back to the front, stops saving and offers a reload. No timer polls the database. Live once 0007 is applied to the database; without it nothing changes |
| IMP-44 | **A relaunch stuck at 10% opening a world.** Owner, 9 November: after touch stopped working and a relaunch, "it won't open the world ... it stays on 10 per cent of the bar". The old tab had used the world minutes before, so opening asked "This world is open somewhere else" (IMP-39), but the question was drawn under the loading screen, out of sight. | Claude | done in the PR that changes this line: the loading screen steps aside while the question shows (loading.loadingAside; tests/confirm-over-loading-browser.mjs). The touch stopping is IMP-25, still to reproduce |
| IMP-40 | **Talking to a builder.** Owner, 9 November: "if I talk with the npc it should not stop the building." Talking stopped any villager for 4 s and dropped where they were walking. | Claude | done in the PR that changes this line: a builder or hauler at a Work Hall only turns to face you (Game.talkTo, tests/talk-builder.test.mjs). A test of 10 talks while building found the jobs code itself never stopped; if building stalls again, the Work Hall pop-up's status line says why |
| IMP-41 | **Aurelion stuck in the air.** Owner, 9 November: Aurelion, if it flies after me in the Helix, "stays on the air even when I get back down" ("its aurelion only, helix is perfectly fine"). Left 40 blocks behind, it is brought up beside you at your height; in the air it found no ground within a 3-block drop and never came down. | Claude | done in the PR that changes this line: Guardian.settle drops it to the top of the column under it (never upward, so it stays in a cave), when brought up and whenever its step finds no ground (tests/guardian-lands.test.mjs) |
| IMP-42 | **The war bar between rounds.** Owner, 9 November, on the desktop: "not seeing the top indication that the warriors are coming. neither the distance as I had it in mobile." The bar showed only while a round was fought (checked: it does show on a 1440-wide desktop then). | Claude | done in the PR that changes this line: between rounds it reads "Round N comes in M min S s", or "when you are home" when you are over 220 blocks out and the round waits (Game.warComing, DuiltUI.renderWar; tests/war-coming-browser.mjs at 1440 and 390 wide) |
| IMP-43 | **Dragons, and bigger dinosaurs.** Owner, 9 November: "model a set of different dragons, like 4 types. One super big, the other three a bit smaller. And use this opportunity to review the models of the dinosaurs they look off in sizes and form. They need to be bigger for sure. And animation wise improve too. Dragons should have some dynamic movements of wings." | Claude | done in the PR that changes this line: four dragons (tools/mobs/dragons.py) that fly (Mobs.fly): the Elder Dragon (16 blocks long, 20 across the wings, rare in high mountains), the Fire Drake, the Frost Wyvern and the Storm Dragon. Wings beat with the tips trailing, glide when sinking, fold on the ground; they bank, swing their tails and roar (MobView.dragonPose). The raptor, triceratops and long-neck rebuilt bigger (tools/mobs/dinos.py: 3, 4 and 13 blocks tall) with jointed necks, jaws and three-part tails (MobView.dinoPose). Owner, 9 November: "for now let's keep dragons out of the game": the dragons are built and animated but no biome spawns them (biomes: []), until IMP-45 |
| IMP-45 | **Dragon nests, fire, scales and the Dragon Axe.** Owner, 9 November: "dragon big needs to be bigger. And bigger head too. They need to spit fire. My idea is to have a structure that spawns randomly one of those dragons. Ideally would be some kind of nest with a relic next to it cause dragons like gold. And this should be part of the lore. Dragons drop claws and scales randomly so we should add the ability to drop them and pick them by click break on them. They should be a 3d model of a scale and claw that stays in the top of a block. These items should be used to craft the best weapon on the game. A super axe that kills all overworld and Dinos in one hit, and the last beast on the dimension that I go after beating everything is the only mob that can't kill with it. This weapon should also grant me natural regenerate of health without eating." | to do | done in the PR that changes this line: Elder Dragon drawn 1.5 times bigger, every head 1.35 times; fire breath at you with visible flames; 2 dragon nests per world (650 to 1,150 blocks out), each with a gold hoard, a relic chest and its own dragon (back 20 minutes after it falls); scales and claws land on the ground as blocks to break; the Dragon Axe (forge, Age 8) fells anything but a god in one blow and heals you while held; a lore page |
| IMP-47 | **Dragons and their fire, remodelled.** Owner, 15 November: "the dragons need fable then they are odd looking". The four dragon models (tools/mobs/dragons.py) and the fire breath (src/render/FireBreathView.js) look off: heads made 1.35 times bigger in #324 read blocky, and the flame is solid chunks. Remodel them with Fable, as the animals were in #319: shaped heads, necks and wings, and a flame of small flickering tongues, white at the mouth to red. | Fable, reviewed by Claude | done in the PR that changes this line: the four models rebuilt (tools/mobs/dragons.py) with a body in four parts, curved necks and tails of tapering tubes, heads about half the body's length with a stepped snout, nostrils, brows, eyes, fangs and a two-part jaw, horns in curving segments, jointed legs, and wings with an elbow, four finger bones and a scalloped membrane. The Elder Dragon stays 1.5 times over (29 blocks nose to tail, 37 across the wings) with a crown of six horns, a beard and a spiked tail club. Bone names unchanged; sizes and a `mouth` point in config/mobs.js follow the models. Triangles: Elder 948 to 1,386, Fire Drake 876 to 1,158, Frost Wyvern 780 to 986, Storm Dragon 900 to 1,170. The fire (render/FireBreathView.js) is 96 small flickering tongues a stream, white-yellow at the mouth, orange, red, with dark smoke at the far end, thinning out; two instanced meshes made once; the jaw stays open while it breathes (tests/fire-breath.test.mjs, tests/dragons-browser.mjs). Not done: a playtest on the owner's device |
| IMP-48 | **A pet dragon from an egg.** Owner, 16 November: "pick a dragon egg and hatch it, and it would be my pet and defend me". Every dragon nest holds a Dragon Egg; break it to take it, set it down, and in two days it hatches into one of the three smaller dragons, yours. It circles close over you and breathes fire, twice as hard as a wild one, at whatever comes for you (raiders, soldiers, hunting beasts, wild dragons), never at you. Too young to ride. | Claude | done in the PR that adds this line |
| IMP-46 | **Batch after the big playthrough.** Owner, 15 November: a gold ingot (the block made from four, and iron blocks too); the map shows where you stand and takes named points; bigger Counter pieces on phones; the Carpentry Chisel is the Chisel; Oak Log and Oak Planks; sleep in a bed through the night; torches, and coal from the quarry; a little more wood from a forest (24 a day, was 20). | Claude | done in the PR that adds this line (tests/playthrough-batch.test.mjs). Not done: a separate "canvas map" item, since the map panel already is one |
| ART-ANIMALS | **Animals, creatures and dinosaurs remodelled and re-animated.** Owner, 11 November: improve every mob's "3d model, animations", and review the dinosaurs. 17 models rebuilt with shaped bodies, necks and legs (tools/mobs/fauna.py, beasts.py, dinos.py); each species has its own gait in src/render/mobGaits.js (walk, trot, gallop, hop, strut, crawl). Triangles rose from 120 to 576 at most per model; the performance budgets pass. | Claude | done in the PR that adds this line |
| IMP-36 | **Raids sooner, and bigger each round.** Owner, 9 November: "The raids are taking too long to come, let's make sure they come faster like a couple of minutes in game after killing one batch. And let's make sure we increase the number of soldiers that attack each time until 10 they should be 20." | Claude | done in the PR that changes this line (config/war.js): the next round about 3 minutes after one is won (ROUND_GAP_DAYS 1.5 to 0.15), a lost one again after about 5 (RETRY_DAYS 1 to 0.25); rounds of 3, 5, 7 ... 19 and 20 |
| IMP-35 | **Progress bars: the crucible's melting, and the forge's while its panel is open.** Owner, 9 November: "the crucible needs progress bar on the melting. The progress bar of the forge only loads if I close it and open it." Cause of the second: the game waits while a panel is open, and the stations' work (IMP-15) only went on while playing. | Claude | done in the PR that changes this line: the crucible bar shows "Melting <item>", a bar and the seconds left, moving every frame; station work and the crucible's melting go on under an open panel |
| ART-PEOPLE | **People and your avatar: better models and movement.** Owner, 11 November: "improve their 3d model, animations" for every person, then "include user avatar please". All 41 person models (settlers, soldiers, warriors, guards, kings, gods), the third-person avatar and the first-person hand. | Claude | done in the PR that changes this line: legs apart and slimmer arms, cloth and plate shaded from above in place of speckle, helms with eye slits and nose guards, shields carried face forward, swords tipped up from the fist, shoulder plates on plate armour; every model at or under its old triangle count (6,928 in all, were 7,740; tests/people-models.test.mjs holds each to it). Movement (render/personPose.js): arms against the legs, hips that sink with the stride, a lean and turn of the shoulders, breathing and looking about at rest, tool swings at work, sword blows, spear thrusts, bow draws, a flinch when struck, wings that beat. Your avatar (render/AvatarView.js): a face, hands, shoes and shoulder plates, a run, a jump and landing, a swing with the body in it, a bow drawn, the shield thrown up on a block; a friend's avatar now walks. Hand (render/HandView.js): fist and sleeve, breathing drift, jump lag |

## 5b. Crafting in 3D, one dedicated process per machine (31 October)

Owner, 31 October: "think about game mechanics in a focused manner, and use
this as an example for the future ... Which is what I envision for the whole
crafting experience of the game. Having big machines and buildings that are
able to do complex stuff." Then: "Before building let's document other
mechanics that can be revamped to be like this process."

The pattern, from the carpentry counter (IMP-6, spec
`docs/superpowers/specs/2026-10-31-carpentry-counter-design.md`): using a
placed machine zooms the camera in on the real block in the world; the
player works the piece in 3D with a held tool and a standard animation;
there is no timer and no failure; work in progress is saved on the machine;
a Workshop building lists and opens the machines placed inside it. Each row
below needs its own short design with the owner before building, and is
built after the counter so it can reuse its view, bar and saving.

| ID | What | Who | Status |
|---|---|---|---|
| CRAFT3D-1 | **The carpentry counter**, the first of these: saw a plank into parts, fit them onto a pale outline, carve patterned pieces with the chisel. All furniture is made this way. This is IMP-6 phases 2 and 3, reshaped. | Claude | done, #283 (models 2 November, #285): Counter block 530, the 3D close-up, and the Workshop panel listing its stations |
| CRAFT3D-2 | **String from hemp with a tool.** Owner: "I'm seeing string, with a tool to treat hemp". Today String is a hand recipe (3 hemp fibre, Age 1). A placed tool (for example a hackle to comb the fibre and a spinning wheel to twist it) where you comb the hemp and spin it into string in 3D. To choose: which tool or tools, and whether string leaves the hand recipes. | Any agent + Owner | done in the PR that changes this line: a Spinning Wheel (made by hand, Age 1) spins 3 hemp fibre into 2 string in the bench close-up |
| CRAFT3D-3 | **The foundry melts and pours.** Owner: "the foundry showing the blocks being melted and poured into a molde". Ore goes into the crucible, you see it melt, then pour it into a mould that cools into ingots (and coins from the coin mould). Builds on the foundry's spots (IMP-15). To choose: whether the pour is a held action or automatic, and whether moulds are items. | Claude | done, #285 (pixel models for the hearth, pot, plank and saw): the Crucible (block 531) inside a foundry; load, melt on its own, hold Pour and let go in the 90 to 105% window; spec `docs/superpowers/specs/2026-11-01-foundry-crucible-design.md` |
| CRAFT3D-4 | **The forge in 3D.** Owner: "The forge 3d too and I would forge the stuff in 3d". Heat a blank in the fire, then hammer it on an anvil into the sword (and the other forged things: dark stone, dark logs, grey stone). Builds on the forge's spots (IMP-15). To choose: what the hammering asks of you (taps on marked spots, like the chisel), and whether an anvil is a new block. | Any agent + Owner | done in the PR that changes this line: the forge opens in the bench close-up; hold Hammer and let go in the window |
| CRAFT3D-5 | **The rings at the forge.** Owner: "Crafting the dark and white ring would be nice to have this mechanic too in the forge." Today the White Ring (3 sunstone, 4 gold, 12 devotion) and the Black Ring (3 nightstone, 4 obsidian, 12 devotion) are made at the temple in Age 4. Forge them in 3D with CRAFT3D-4's process. To choose: whether they leave the temple, and how devotion is paid at a forge. | Any agent + Owner | done in the PR that changes this line: both rings can be hammered at a forge once a temple reaches level 5 (tier 4); the temple keeps its recipes |
| CRAFT3D-6 | **The wood mill in 3D.** Owner: "the wooden mill and all". Logs fed to the saw blade and boards coming out, in 3D, instead of the spots panel. To choose: what you do while it saws (feed each log, or load and watch). | Any agent + Owner | done in the PR that changes this line: the wood mill opens in the bench close-up; hold Saw |
| CRAFT3D-7 | **The other machines, "and all".** The stone mill, kiln, bleach bucket, planing bench and joinery bench, each with its own 3D process in the same pattern. One design and one PR per machine, in the order the owner picks. | Any agent + Owner | done in the PR that changes this line for the stone mill, bleach bucket, planing bench and joinery bench, one shared close-up (duilt/BenchWork.js). The kiln is a building, not a block, and keeps its panel |
| CRAFT-9 | **Stone working and wood working as chains of steps.** Owner, 16 November: "Stone processing and wood processing are confusing. I would expect it to have items that go through a process to be made." One job per machine: the stone mill cuts and crushes, a new Mason's Bench shapes, a Kiln Oven fires brick and glass; the planing bench planes every plank, the wood mill saws, the joinery bench joins, the Counter becomes a Carpenter's Table with tap-to-fit. Seven small PRs. | Any agent + Owner | Done: all 7 parts in main; polish (wiki, phone layout, plural) in this PR |


---

## 5c. Living villagers, the wizard and magic (26 November)

Owner, 26 November: "We need to add more interaction with mobs, and make
them more interesting." The full request is split below into 7 groups and
32 tasks. Each group gets a short design with the owner before building.
Build order: A, B, C, then D to F together, then G last (it changes the
economy of every world).

What exists today: mood 0 to 100 from food and work (`duilt/Mood.js`,
PLAY-13); jobs and building with visible placing (`duilt/VillagerJobs.js`,
IMP-12); explorers with 2 gifts, saplings then one of 6 pack items
(`config/wanderers.js` `EXPLORER_PACK`); one generic Fruit item that drops
from leaves (6%, `LEAF_DROPS` in `duilt/DuiltGame.js`) and from 5 wanderer
kinds; drinks with a `boost` (beer, kombucha, coffee); carrot, lettuce and
broccoli crops; the University from Age 3; the Armoury and War Hall.

### A. Villagers who live (small to medium)

| ID | What | Who | Status |
|---|---|---|---|
| VIL-1 | **Sleep at night.** At dusk each villager walks home and lies in their bed; they get up at dawn. No work and no hauling at night. Soldiers sleep in barracks bunks. A villager without a bed sleeps by the fire. | Any agent | done, #381 |
| VIL-2 | **Asks.** Each villager now and then asks for one thing (a food, a weapon, a tool, mushrooms, a drink), shown as a bubble over the head and in their panel. Giving it raises mood. Ignoring it costs nothing: the ask expires after a few game days. **Decided 27 November:** the agent picks the mood numbers; the owner judges them in game. | Any agent | done, #384 |
| VIL-3 | **Three trades: farmer, woodworker, engineer.** Each villager has a trade, matched to the jobs that exist (farmer: fields, ranch, mill; woodworker: wood mill, carpentry, planing; engineer: building, machines, the mine). To choose: whether a villager can change trade, and where today's other jobs go. | Any agent + Owner | done, #388 |
| VIL-4 | **Villager levels.** A villager gains experience by working. Each level raises work speed, build speed, strength and intelligence. Shown in their panel. | Any agent | done, #392 |
| VIL-5 | **Buildings raise villager stats.** The University raises intelligence (faster work and building); military buildings (barracks, Armoury, War Hall) raise strength. **Decided 27 November:** strength does not follow the Age. It grows only from buildings and from working, and the buildings that raise it come with the player's own progress, so the two move together. Fairly strong around the Age 7 buildings, very strong around the Age 10 ones. | Any agent | done, #392 |
| VIL-6 | **Villagers defend the village.** When bandits come, villagers fight. A villager holding a weapon you gave them fights with it; without one they fight with fists or run. Builds on VIL-4 and VIL-5. | Any agent | done, #392 |
| VIL-7 | **Asks follow the Age.** Villagers ask only for items the player can get at the current Age: lowest recipe age, or `gatherAge` in `config/asks.js` for gathered items. An open ask no longer allowed is dropped on load and on the next step, and a new one comes after the normal gap. Sandbox allows everything. Owner report: asks for coffee at Age 3. | Any agent | done (#436) |

### B. Explorers from other regions (small)

| ID | What | Who | Status |
|---|---|---|---|
| EXP-1 | **Gifts from far away.** The second explorer gift draws from a wider pack: ores (iron, copper, gold, coal), food (fruit, bread, dried meat), the 3 mushrooms, leather, string, clay, the dark and white logs, seeds. Say where it came from ("from the northern hills"). | Any agent | done, #380 |

### C. Fruit, pots and roots (medium)

| ID | What | Who | Status |
|---|---|---|---|
| FRUIT-1 | **Four fruits.** Apple, grape, raspberry and passion fruit as food items, each with its own icon and 3D model. The generic Fruit item becomes Apple in old saves. | Any agent | done, #382 |
| FRUIT-2 | **Acorns from trees.** Oak leaves drop acorns in place of fruit. Wanderers that drop fruit drop one of the 4 fruits. **Decided 27 November:** acorns are food and fill very little hunger. | Any agent | done, #382 |
| FRUIT-3 | **Plant Pot.** A new item made at the workbench (clay or wood). Placed like a block. Fruit seeds go only in a pot. | Any agent | done, #385 |
| FRUIT-4 | **Fruit plants.** A seed in a pot grows over several game days into a plant 3 to 4 blocks high, with its own 3D model per kind (apple tree, grape vine, raspberry bush, passion fruit vine). Ripe fruit shows on it. Hitting the plant picks the fruit and it grows again. | Any agent | done, #385 |
| FRUIT-5 | **Roots.** Broccoli, carrot and lettuce plants also give a root when harvested (3 root items, or one Root item). Roots are potion ingredients. **Decided 27 November:** three root items, one per plant (broccoli root, carrot root, lettuce root). | Any agent | done, #382 |

### D. The wizard (large)

| ID | What | Who | Status |
|---|---|---|---|
| WIZ-1 | **Wizard's Hut.** A new building from Age 3. It is not an Age goal. A small hut with a forest look (moss roof, logs, mushrooms, a lantern). Built like any other building. | Any agent + Owner | done, #383 |
| WIZ-2 | **The wizard.** A new person who moves in once the hut stands. By day he stands at the door; at night he is inside. His own model (robe, hat, staff). | Any agent | done, #383 |
| WIZ-3 | **Wizard panel.** Talking to him opens his own panel with 4 tabs: Talk, Shop (fruit seeds, sold from the first visit), Quests, Recipes (the potions he has taught). | Any agent | done, #383 |
| WIZ-4 | **Magic points.** From the wizard's arrival the player has a Magic level, shown with the stats. Points come from quests, wand training and every use of magic. Magic level raises wand damage and potion strength. | Any agent | done, #383 |
| WIZ-5 | **Quest chain.** A fixed order of quests: bring materials, then train with the wand (hit targets, cast a number of times). Rewards in order: the Wand, then the Cauldron, then potion recipes one by one, then the Wizard Hat last. **Decided 27 November:** the agent writes the quests from these kinds: gather items, mix items in the cauldron, kill mobs with the wand, train at the targets. | Any agent | done, #386 |
| WIZ-6 | **Hut without mushrooms.** The Wizard's Hut no longer needs mushrooms, and its starter design has none: red, lilac and pale mushrooms do not grow in one forest. New Pale Mushroom Cap (block 516, Workbench, Age 3, 1 dried pale mushroom to 2 caps). | Any agent | done (#440) |

### E. Wand, hat and cauldron (medium)

| ID | What | Who | Status |
|---|---|---|---|
| WAND-1 | **Wand.** Held like a weapon. Casts a magic bolt at range. Damage grows with Magic level. Only from the wizard. | Any agent | done, #386 |
| WAND-2 | **Wand training.** Training targets at the hut; hitting them gives magic points. Part of the quests. | Any agent | done, #386 |
| WAND-3 | **Wizard Hat.** Worn on the head. Gives defence, raises magic damage, and hurts a mob that hits you. The last quest reward, so hard to get. | Any agent | done, #391 |
| WAND-4 | **Magic Cauldron.** A placed block from the wizard. Brew a taught potion from its ingredients. Uses the station pattern (input spot, a bar, output spot, IMP-15). | Any agent | done, #386 |

### F. Potions (medium to large)

Each potion is a drink with a timed effect, like today's `boost` drinks.
Ingredients are things in the game plus roots and fruit. To choose with the
owner: each potion's recipe and how long it lasts (the frost effect on mobs
is set at 1 minute). **Decided 27 November:** the agent makes up the recipes
from items in the game; the owner sees them in game once built.

| ID | What | Who | Status |
|---|---|---|---|
| POT-1 | **Potion effects system.** Timed effects with an icon and a countdown on the screen; several at once; saved with the player. | Any agent | done, #387 |
| POT-2 | Night vision: the night looks like dusk. | Any agent | done, #387 |
| POT-3 | Speed: walk and run faster. | Any agent | done, #387 |
| POT-4 | Invisibility: mobs and bandits do not see you unless you hit them. The avatar is see-through. | Any agent | done, #387 |
| POT-5 | Jump: jump higher. | Any agent | done, #387 |
| POT-6 | Strength: hits do more damage. | Any agent | done, #387 |
| POT-7 | **Fire.** Flames rise from your body. A mob that touches you, or that you hit, burns. | Any agent | done, #387 |
| POT-8 | **Frost.** Blocks you walk on or touch get a layer of snow. A mob that touches you, or that you hit, is frozen in place for 1 minute with ice on it. | Any agent | done, #387 |

### G. Buildings need workers (large, changes every world)

| ID | What | Who | Status |
|---|---|---|---|
| WORK-1 | **Production needs a worker.** A building makes goods only while a villager works there. To choose: whether old worlds switch at once or get a grace period. | Any agent + Owner | done, #388 |
| WORK-2 | **A mini game per building.** Until villagers arrive, you can work a building yourself with a short mini game that makes a few items. One small game per building kind (fields, mill, quarry, wood mill). **Decided 27 November:** four mini games: wood, quarry, mine and farm. | Any agent | done, #390 |
| WORK-3 | **New villagers take a job.** A villager who moves in goes to a building without a worker, matching their trade (VIL-3). | Any agent | done, #388 |
| WORK-4 | **Work Hall: every kind of work.** Owner, 1 December: "Also the work hall only has normal work, it should have all options from available work, builder, farm, forest, quarry, carrying and more". The job picker lists Normal work, Builder, Carry supplies and one entry per workplace kind you have a working building for (Farm, Forest, Quarry, Mine, Kiln, Market, Town hall, Tavern, Temple, Village), with its free places, e.g. "Farm (1 free)". Picking one sends the villager to the nearest such building (from their home) with no worker; the 40-block rule is not applied, since the owner chose the place. With none free the pick is refused with the reason. Saved in `VillagerJobs` (`postings`); old saves load as normal work. Hand work stays refused at a staffed building. Tests: `tests/work-hall-all-jobs.test.mjs`. | Claude | done (#415), branch `claude/work-hall-all-jobs` |
| PEN-1 | **Pen meat reaches the cellar.** Owner, 2 December: "The pen is not giving meat to my cellar." Cause: a pen makes goods only with a villager working it (WORK-1), and `JOB_FOR_BUILDING` had no `pen`, so the Work Hall never listed it and only a villager living within the work range could take it by chance. Animal count, raw_meat as food, cellar detection of the starter cellar and delivery to cellar chests all worked (tested). Fix: `pen` gives the `herder` job and outfit, so the Work Hall can send a villager to a pen. The pen panel already says "Makes nothing until a villager works here". Tests: `tests/pen-meat-cellar.test.mjs`. | Claude | done, branch `claude/pen-meat-cellar` |
| WORK-5 | **Work Hall lists only villager builds.** Owner: "Building orders" "should only be shown when a villager is building, not listing all buildings with wrong names". The section "Villager builds" appears only while a villager build is queued, named by building type (e.g. "Cellar"), with "Waiting for a builder" or "Building, N of M blocks" and Cancel and refund. Self builds are never listed. Leftover materials of ended jobs go back to the bag on each tick; while the bag is full one line "Materials waiting for room in your bag." with a Collect button shows. Ended jobs with nothing owed are pruned from `builds`; old saves still load. Tests: `tests/work-hall-builds.test.mjs`. | Claude | done |
| BENCH-1 | **Carpenter's Table shows its piece list again.** Owner: Bed and Painting missing. A table left on a picked, unsawn piece (not paid, 0 cuts) reopened on that piece, so only Saw, Back and Leave showed and the list of 25 pieces was hidden. Opening the table now drops an unsawn pick and shows the list; a sawn or paid piece resumes. Fix in `src/render/CounterView.js` `start()`. Also removed the recipe chain breadcrumb ("Oak Log > Planing Bench > ...") from the bench, Carpenter's Table, crucible and recipe book panels (its links did nothing on tap). Test: `tests/counter-pieces.test.mjs`. | Claude | done |
| QUARRY-1 | **Quarry by hand: more stone, slower bar.** Owner: "Quarry should give 5 stone, 2 white stone. And the thing is very fast, I'm failing all the time." A full quarry round gives 5 Stone and 2 White Stone (partial rounds scale). Quarry bar 0.95 to 0.55 a second, window 0.2 to 0.3. Mine bar 1.05 to 0.6, window 0.18 to 0.28. Rest unchanged. | Any agent | done (#427) |


---

## 6. Cline's queue

All CL tasks below are complete. Section 12 retains their historical briefs
for context; do not take one as new work without a newly reported regression.

| ID | What | Status |
|---|---|---|
| CL-1 | Two secrets for time travel | done, #212 |
| CL-8 | Bigger buttons on the phone (+8 px) ("button size is too small increase buttons 8 px in size"). Left to Cline as a test. | done, #230 (ChatGPT) |
| CL-9 | "Dress planks" should be Planks; "Split stone" should be Cobblestone. | done, #230 (ChatGPT) |
| CL-10 | The mills open the bench with their name in the search box. | done, #230 (ChatGPT) |
| CL-11 | University studies should say game days. | done, #230 (ChatGPT) |
| CL-2 | Futurians stop pointing you to the Archive once you've read it. | done, #230 (ChatGPT) |
| CL-3 | The Age 12 "Travel to the Past" card says "To the Past". | done, #230 (ChatGPT) |
| CL-4 | Secrets show up the moment you earn them. | done, #230 (ChatGPT) |
| CL-5 | "Know the woods" counts every animal, the Past's dinosaurs too (the owner asked for this). | done, #231 (ChatGPT) |
| CL-6 | Say what tapping a special block does: Travel, Read, Take, Leave. | done, #230 (ChatGPT) |
| CL-7 | The War Standard drawn as a flag on a pole. | done, #230 (ChatGPT) |
| CL-12 | Tap the people counter to feed the hungry. | done, #230 (ChatGPT) |
| CL-13 | Say "granary" where a granary is meant. | done, #230 (ChatGPT) |
| CL-14 | "Put it all in" in a granary says why things stayed out. | done, #230 (ChatGPT) |

---

## 7. The wiki and the game's words

> "Including the wiki … that is not good today, and copy overall that has
> a lot of weird descriptions of elements."

| ID | What | Who | Status |
|---|---|---|---|
| WIKI-1 | The wiki (`docs/wiki/`) brought up to date. It was written on 14 October; time travel, Battle mode, the Plainer and Helix, the mine, the granary and more came after. | Claude | done; integrated into main 21 October |
| COPY-1 | The weird descriptions in the game fixed. Examples as they read today: Stone "Mined from rock"; Marble "Cut and dressed at a workshop"; Gravel "Scraped off the mountainside"; Raw meat "Hunted". | Claude | done; integrated into main 21 October |

---

## 8. Housekeeping

| ID | What | Who | Status |
|---|---|---|---|
| HOUSE-1 | Optional cleanup of old branches such as `cline-test`, `claude/backlog-batch-3-update`, `claude/debug-overlay`, `claude/mob-models-blender` and `claude/stoic-dirac-yky1hi`. Their retained work, including SAVE-6 and TECH-9, is already integrated. Recheck ancestry/worktree use before deleting any branch; do not delete another agent's checkout. | Any agent, once the owner agrees (ASK-4) | approved by the owner 29 October; every remote branch but `main` is already inside it (16 branches). A session's `git push --delete` was refused with HTTP 403, so delete them on GitHub's Branches page |
| HOUSE-2 | One tasks file. | Claude | done |
| HOUSE-3 | Optional Cline settings on the owner's computer (section 12), if still using Cline. Local LM Studio was subsequently verified; hosted/mobile access is OLD-3, not an unresolved local setup failure. | Owner | optional owner setup; local model issue resolved |

---

## 9. To try on the phone

Things that exist but haven't been confirmed in a real game. The longer
version is in `docs/history/status-and-testing.md`.

- **Recent:** section 2.
- **Stability (TECH-18):** test the owner's saved worlds on both iPhone and
  Windows PC, including caves/biomes and travel. If the game's Reload screen
  appears, use **Download diagnostics** there and retain the report plus the
  mode/world/action leading up to it. A powerful PC failing is not proof that
  the phone and PC share a GPU-memory cause.
- **Crafting / UI:** processing, furniture and weapons with a finite bag;
  cancel, batches, missing tools and full bags; all world-type cards/buttons
  on a small phone; inventory filtering with a fixed panel height; Storage
  Remote held use far from the controller and opening the selected shelves.
- **Early and middle game:** people talking (settler and trader), rare
  goods at the market, the collection book past 10%, the bow's hemp chain,
  university studies and their skills, barracks and hungry soldiers.
- **Vehicles:** train passengers getting off and on.
- **Late game (Ages 7 to 10):** the temple and devotion; the rings; the
  guardian; the Ten Rounds and the Warlord; the oath and the 1,000
  warriors; the march and the expedition; cutting the chains; the
  disguise; the palace and the Sky King; taxes after a lost attack; both
  endings.
- **After the war:** stealing in a city; city lanterns at night; robbing a
  tree tribe; an outpost's armoury; diamond and ruby gear; killing the god.
- **Time travel:** the machine, the Past, its dinosaurs, taming and eggs,
  the whistle, the Basilisk, the Future, the Archive, futurians, the frame
  rate in the city.
- **Battle mode:** create one; the barracks starts the attacks; beat an
  army; take a city's standard; come back to it.
- **Fixes:** old lanterns in an account world; search pop-ups with the
  keyboard up; the loading screens.
- **ChatGPT's work (NOW-16):** find a cave's mouth, walk down to the big
  hall, open the ruin's chest, climb to the upper hall; a caravan camp and
  a mossfolk village, and robbing them; compost on a crop; training spear
  guards at the Garrison; the bigger buttons.
- **ChatGPT's second round (NOW-18, NOW-19):** find a huge peak and
  the three giant tree shapes; watch villagers walk round houses; Add
  compost at a farm; Save and leave with no signal; build the new
  starter house; look for steps where your old world's land meets the new.
- **The new land (NOW-21):** play near a huge peak and in a giant forest;
  check the game doesn't break and the peaks look less like blobs.
- **Saving (NOW-20):** play with no signal for a minute, see the message,
  then turn it back on and see "Saved to your account".

---

## 10. Waiting on the owner

| ID | Question | For |
|---|---|---|
| ASK-1 | Saving works again (20 October). Only if it fails again: reconnect Neon so Claude can read the save failures. | SAVE-1 |
| ASK-3 | The model server for Battle mode's AI rivals. | OLD-3 |
| ASK-4 | Delete the old branches? | HOUSE-1 |
| ASK-5 | Any change to the database itself waits for the owner's yes. | TECH-14 |

---

## 11. Under the hood (the code review of 6 October)

A review of the code, speed, safety and scaling was written on 6 October;
the original is in `docs/history/analysis-scaling.md`. Many findings have since
been implemented. The statuses below, audited on 23 October against main,
supersede that historical review; do not repeat its already completed work.

| ID | What | Who | Size | Status |
|---|---|---|---|---|
| TECH-1 | **Two devices overwrite each other.** Saving the same world from two devices: the last one wins, chunk by chunk, with no check. Matters as soon as you play one world on phone and computer. | Claude | M | done: live since 25 December 2026: an older copy is refused by the database. The first save with a real sign-in still has to be seen |
| TECH-2 | **Check imported world files before loading.** Bound file size (128 MB), expanded terrain, light/smoke records, building footprints, inventories and designs. Reject malformed loader records and excessive stack expansion before replacing the open world. Keep valid version 1/2 exports, null train loads, omitted wear and large Granary crop counts compatible. Verified rejected imports preserve the world and real exports import via Chromium. | ChatGPT | S | done; integrated into main 21 October |
| TECH-3 | **A security header for the site** (Content-Security-Policy, set in Vercel's config): only our own scripts and Neon may run or be called. | Claude | S | done; integrated into main 21 October |
| TECH-4 | **Text put on screen escaped by default.** About 70 places write HTML; the ones that show your text are escaped by hand. One helper that always escapes, so a future change can't slip. | Claude | M | done; integrated into main 21 October |
| TECH-5 | **Limit how often a client can write to the database.** | Claude | S | done: live since 25 December 2026: 40 writes at once, then 4 a second for each account |
| TECH-6 | **Make land in the background** (a Web Worker): background terrain generation and a bounded main-thread fallback are implemented. Meshing, uploads and rendering still require profiling; the worker does not establish that all streaming stutter is solved. | Claude | L | done for worker generation; integrated into main 21 October; remaining stalls are TECH-18/TECH-8 |
| TECH-7 | **Smaller first download**: the game loads as one large file (1.4 MB on 6 October, more now). Load the war, story, Sky Kingdom and map code only when needed. Faster start-up. | Claude | M | map/story artwork load lazily; war/Sky module split remains |
| TECH-8 | **Profile a long session and a war round** (30 minutes, a big settlement), fix the top three slowdowns or memory leaks. | Any agent; desktop measurements by ChatGPT in #241/#242 | M | partial: 30-minute baseline and three hot-path fixes #241; background local persistence #242 passes an 11-minute hardware run with two confirmed autosaves/restore. Repeat full 30 minutes on the new pipeline; remaining submission/meshing spikes and physical-iPhone profiling remain |
| TECH-9 | **The phone memory overlay**: optional counter shown with `?debug`, for finding memory growth on a phone. | ChatGPT | S | done; integrated into main 21 October; phone profiling remains |
| TECH-10 | **Split `src/Game.js`** (over 8,000 lines as of this audit; measure again before work) by system (war, vehicles, building, input, saving), one part per PR, alongside other work. | Claude | L | done (planned split): saving moved to `src/game/GameSave.js` (Game.js 9,281 to 8,779 lines), then world loading to `src/game/GameLoad.js` (`saveState`, `loadFromData`, `saveToCloud`, `restoreFromLocal`, `restoreFromCloud`, `openWorld`, `withLoading`, `cloudList`, `newWorldId`, `progressionAhead`; 8,779 to 8,471 lines), then vehicles to `src/game/GameVehicles.js` (steam engine: `setDownTrain`, `railCarHint`, `trainTarget`, `useTrain`, `pickUpTrain`, `drive`, `leaveTrain`, `tickDrive`, `ridersText`; Helix and Plainer: `hasFlyingMachine`, `wearingPlainer`, `wearSelected`, `setDownMachine`, `machineTarget`, `pickUpMachine`, `pilot`, `leaveMachine`, `tickPilot`, `wireFlight`; horse: `horseTarget`, `useHorse`, `startRide`, `stopRide`, `tickRide`; 8,471 to 8,089 lines). GameVehicles.js imports `REACH` back from Game.js (now exported; a cycle, used only inside functions). Left in Game.js: `RIDE_SPEED` and its use in the movement loop, `mobTarget`, the `hitMob` pick-up calls, `rideLift`, and the per-frame view updates, because they sit in the main loop or serve all mobs. Game.js holds no boats; the horse cart is handled by `useHorse`. Game.js keeps one-line delegating methods; GameLoad.js imports `CREATIVE`/`DUILT` back from Game.js (a cycle, used only inside functions). then building to `src/game/GameBuild.js` (held break and place: `setBreaking`, `tickBreaking`, `setPlacing`, `tickPlacing`, `armed`; placing and breaking: `breakBlock`, `placeBlock`, `placedBlock`, `lookFacing`, `wandPlace`, `chiselBlock`, `breakDelayFor`, `applyChanges`, `withUprooted`, `withDoorHalves`, `withBedHalves`, `blockOverlapsPlayerAABB`; aim: `raycast`, `toolAim`, `pointInFront`, `blockAvailability`, `computeTargets`; saved builds, roofs and clears: `saveTemplate`, `updateTemplatePreview`, `stampTemplate`, `clearPending`, `buildUnderCrosshair`, `turnTemplate`, `turnRoof`, `clearTarget`, `runClear`, `updateClearPreview`, `roofTarget`, `roofRelay`, `roofEave`, `stampRoof`, `updateRoofPreview`, `stampAnchor`, `clearOfPlayer`, `fitInsideLand`; hints: `mushyHint`, `saplingHint`; 8,089 to 7,101 lines). GameBuild.js imports `REACH`, `EGG_TYPE` and `swings` back from Game.js (now exported; a cycle, used only inside functions); its constants (`TOOL_REACH`, `TURFY`, `FARMLAND`, `HOLD_*`, `BARE_HAND_MS`, `BREAK_REST_MS` and the tool-speed table) moved with it. Left in Game.js for building: `rayThrough`/`aimedAlong` (touch aim, input), `toggleGate`, `villagerDoor`, `doorCells`, `doorPartnerCells` (doors), `remeshDirty`, `queueLeafDecay`, `tickLeafDecay`, `growCrops`, `updateHover` (per-frame), `useWand` (beam, combat), and the structure panel (`buildingActions`, `startEditing`, `deleteBuilding`, `beginMove`, claims, `stampStarter`, `digMineStairs`). then input to `src/game/GameInput.js` (`wireInput` for mouse, wheel, pointer lock change and keys; `requestPointerLock`, `enterFullscreen`, `toggleFullscreen`; the buttons: `primaryAction`, `secondaryAction`, `tapAction`; touch aim: `rayThrough`, `aimedAlong`; `applyControls`, `cycleView`, `recomputeVertical`, `bindMachinePointer`; `BREAK_OVERRIDE` and `PLACE_OVERRIDE` moved with the buttons; 7,101 to 6,693 lines). GameInput.js imports `swings` back from Game.js (a cycle, used only inside functions). Left in Game.js for input: the touch callbacks in `buildCallbacks` (they call into UIManager), the per-frame movement in `tick` (`TOUCH_WALK`, `RIDE_SPEED`), `closeAllPanels`, and the `mousedown` target calls (`startDraw`, `dropMove`) which are bow and structure editing. There is no gamepad code. then war and combat to `src/game/GameWar.js` (wand and blows: `useWand`, `strikeCooldown`, `blowDamage`, `blowKnock`, `hitMob`, `mobFell`; bow: `shootBow`, `bowReady`, `startDraw`, `drawPower`, `releaseDraw`, `setZoom`, `tickBow`, `arrowTarget`, `arrowHit`; bandits and guardian: `banditTarget`, `hitBandit`, `guardianEnemy`, `focusGuardian`, `banditFell`, `personKilled`, `collectFallen`, `guardianTarget`, `commandGuardian`, `tickGuardian`, `banditHits`, `banditSteals`; the ten rounds and rivals: `settlementCentre`, `kingdomDirection`, `tickWar`, `warComing`, `warTracking`, `sendRound`, `watchRound`, `syncRivals`, `battleWelcome`, `tickRivals`, `sendRivals`, `watchRivals`, `takeStandard`, `blowHorn`, `openPeerBattle`; siege and defence: `siegeBreak`, `enemyThrows`, `shutGates`, `tickDefence`, `syncDefence`, `crewThrows`, `defenderHits`, `soldierHit`, `soldierOrder`, `marchCompany`, `trainSoldier`; dark path: `isAltar`, `swearOath`, `makeCamp`, `commandArmy`, `tickArmy`, `takeRations`, the expedition (`expeditionState`, `expeditionCampSpot`, `sendExpedition`, `makeExpeditionCamp`, `joinExpedition`), the sky attack (`tickSkyAttack`, `skyAttackLost`, `skyKingDown`, `skyFalls`, `cutChainAt`, `tickSinking`); catapult: `manCatapult`, `letGo`, `cupOf`, `catapultTarget`, `tickCatapult`, `catapultAmmo`, `throwStone`, `stoneLands`; its constants and `rivalColour`/`rivalWords` moved with it; 6,693 to 5,318 lines). GameWar.js has no top-level side effects (constants and function declarations only), so it can be loaded lazily later (TECH-7); Game.js still imports it statically for the delegates. GameWar.js imports `REACH`, `SKY_ATTACK_IN` and `SKY_ATTACK_OUT` back from Game.js (now exported; a cycle, used only inside functions). Left in Game.js for war: `mobTarget` (all mobs), `keepApart` and the crowd (per frame), the disguise code (`disguised`, `unseen`, `checkSkyGift`, `tickDisguise`, `revealDisguise`; it shares `SKY_ATTACK_IN`/`SKY_ATTACK_OUT` and sits in the tick), `skyOpen`, `skyNear`, `chainLift`, `standBeside`, `rideLift` (the sky lift), `feelHurt` and `die` (player damage and respawn), the pet dragon and dinosaur fights (`dinoBites`, `dragonFire`, `petDragonFire`, `tickPack`), `clearPeerAvatar`, and the `mousedown` calls into `startDraw`. then structure editing, claims and doors to `src/game/GameStructures.js` (building panel: `buildingActions`, `sowFarm`, `compostFarm`, `evolveBuilding`; editing: `startEditing`, `growEditing`, `updateEditOutline`, `climbEditing`, `finishEditing`, `deleteBuilding`, `cellsOf`; moving: `beginMove`, `moveAnchor`, `moveCheck`, `updateMove`, `dropMove`, `turnMove`, `cancelMove`, `endMove`; claims: `openClaim`, `beginClaimSelection`, `markClaimCorner`, `updateClaimPreview`, `beginClaimColumn`, `adjustClaimColumnHeight`, `updateClaimColumnPreview`, `confirmClaimColumn`; ready-made buildings: `stampStarter`, `digMineStairs`; doors: `toggleGate`, `villagerDoor`, `doorPartnerCells`, `doorCells`; the `CLAIM_COLUMN_*` constants moved with it; 5,318 to 4,587 lines). GameStructures.js imports nothing from Game.js, so it adds no cycle, and has no top-level side effects. The calls that run each frame stay in Game.js (`updateHover` and `tick` call `updateMove`, `updateClaimPreview` and `updateClaimColumnPreview` through the delegates). **The planned split is done.** Still in Game.js (4,587 lines): the constructor and `init`, the main loop and `tick` (movement, `TOUCH_WALK`, `RIDE_SPEED`), rendering glue (scene, chunks, sky, `remeshDirty`, `updateHover`), player damage and respawn (`feelHurt`, `die`), the disguise and sky-lift code, the pet dragon and dinosaur fights, mobs and crowd (`mobTarget`, `keepApart`), leaf decay and crops, the touch callbacks in `buildCallbacks`, cloud-world session handling, and one-line delegates to the seven `src/game/Game*.js` files. Further cuts are optional. TECH-7 (lazy war loading) can now start from `src/game/GameWar.js`. New workers/jobs/peer helpers are outside Game.js |
| TECH-11 | **Type checks on the save format and the block list**, to catch the kind of mismatch that once broke saved worlds' mode. | Claude | M | done; integrated into main 21 October |
| TECH-12 | **Automatic browser checks**: isolated Chromium loads the game, verifies deferred assets, places a block, saves/reloads/reopens, rejects malformed imports without replacing the world, and imports a real export. Story's eager import fixed. | ChatGPT | M | done; integrated into main 21 October |
| TECH-13 | **Checks on every pull request**: GitHub Actions tests/build and browser checks exist; a separate Performance budgets job is required on main. Respect checks before integration. | Claude | S | done; integrated into main 21 October; full-game/recovery checks added in #239 |
| TECH-14 | **The database at scale**: a player column and index on saved chunks so the security check stays fast with millions of them; a small runner for migrations, and a check the live database matches the code. Needs the owner's yes (ASK-5). | Claude + Owner | M | done, applied to production 24 Nov 2026: migrations/0008 adds `world_chunks.player_id` (trigger-filled, indexed, second select policy), tested on a copy of production; `scripts/check-migrations.mjs` reports migrations missing from a live database. The apply step stays manual (owner runs the file). |
| TECH-15 | **Crash and frame-rate reports** from players' devices, before any public launch. | Claude | M | done; integrated into main 21 October |
| TECH-16 | **Keep the database awake** once there are players (a paid compute that doesn't sleep), or the first save after a quiet spell waits seconds. | Owner | S | waiting |
| TECH-17 | **Performance safeguards for future additions**: fixed-seed crest/slope/forest/cave/settlement budgets, 24-animal simulation, isolated browser GPU-resource/disposal checks, shared streaming allowance and a required PR performance workflow. #239 adds an actual 802-chunk forest rendering comparison/cost gate; existing budgets are unchanged. Commands and limits in `docs/performance.md`. | ChatGPT | M | implementation integrated (#234, included with #236; full-game gate #239); real-phone check pending |
| TECH-18 | GPU stability before new features: the owner reports the game's Reload screen and substantial lag on a weak-GPU iPhone and a Windows PC with a 16 GB dedicated GPU. Diagnose the actual failure, reduce demonstrated rendering waste and evaluate an engine/app move using comparable workloads. | Any agent; #239/#241/#242 implemented by ChatGPT | M | partial: diagnostics/render reduction #239; streaming/minimap fixes #241; measured normal-autosave stall/capacity fix #242. Original Reload, rendering spikes and physical-iPhone verification remain; no engine migration approved |

### TECH-18 implementation plan, 23 October

**Goal:** make actual game failures diagnosable and remove proven redundant GPU work without reducing world detail or viewing distance.
**Architecture:** reuse bounded local diagnostics and the existing far-terrain chunk mask; no account changes, telemetry uploads or per-frame reporting allocations.
**Tech stack:** current JavaScript/Three.js/WebGL2, Node tests and isolated Playwright Chrome. The owner's Reload/lag reports above are the specification.

- [x] Reproduce a diagnostics defect: three caught frame errors trigger Reload but record zero diagnostic errors. Full-game experiment on the Radeon RX 7900 GRE reaches about 2.5 million submitted triangles in a forest and observes a 420 ms render submission stall during travel; no Reload reproduced in that bounded run. Evidence is local under `artifacts/performance/fullgame-stress.*`.
- [x] **Crash reporting** — `src/core/Diagnostics.js`, `src/Game.js`: failing-first regressions cover caught-frame errors, failures before the first successful frame, bounded/redacted stacks and distinguishable context loss. Reports include cause/resource counters and cached graphics-backend details, downloadable directly on Reload. Actual browser checks pass for frame errors, real context loss and diagnostic collection failure; each still stops and saves. Collection cannot block recovery.
- [x] **Covered far terrain** — `src/render/FarTerrain.js`: failing-first coverage tests include outer walls, negative coordinates, mask moves/resizes, restoring visibility and tiles created after the mask. Full-game 802-chunk forest comparisons on Radeon and SwiftShader preserve every pixel and skip 143,012 submitted triangles (about 5.7%). View distance/detail are unchanged; buffers remain resident, so this does not establish a memory reduction.
- [x] **Verification and delivery** — focused regressions, full-game comparison, browser resource budgets, smoke/inventory/storage/crash checks and build pass; full suite: **7,550 passed, 0 failed / 292 files**. Smoke's file picker timed out once while other browsers ran, then passed on an isolated rerun. Independent review has no remaining blockers after the diagnostic-isolation fix. Both PR CI jobs passed; #239 merged into main on 23 October (`730c5c3`). Measured gains/limits are in `docs/performance.md`. The owner's crash is not claimed fixed.

**Additional evidence saved for handoff:** a separate local Radeon RX 7900 GRE
run at 1920×1080, ratio 1, collected 100 samples over about 6 minutes 40 seconds
in a fresh Creative world. It crossed the five-minute autosave and included
settlement, mountain, forest and cave locations plus 960 blocks of travel.
No Reload, uncaught game error or context loss occurred. Autosave took 26.5 ms;
maximum CPU render submission was 353.7 ms, with separate grass/streaming update
spikes of 98.4/79.1 ms during transitions. Geometry source buffers peaked at
264,884,478 bytes; that is not total VRAM. These are profiling leads, not proof
of a driver cause, an absent leak or sustained iPhone performance. Results are
summarized in PR #239; local `artifacts/performance/fullgame-longrun.*` files are
ignored and will not be present in another clone. Reproduction scripts for
the maintained checks are committed under `tests/` and `tools/performance/`.

Remaining TECH-18 / TECH-8 work:

- [ ] Reproduce and classify the owner's actual Reload failure, preferably
  with its new diagnostic report and the affected saved world/mode.
- [ ] Profile and reduce demonstrated streaming/CPU/render submission stalls
  with before/after measurements; preserve save recovery and chosen detail.
- [ ] Complete the 30-minute large-settlement/war profile and physical-iPhone
  checks. Include account/network conditions where relevant; the local
  Creative test blocked external requests and did not exercise those paths.
- [ ] Compare an engine or native-app proposal only against an identified
  bottleneck and equivalent content/device measurements. No migration or
  wrapper application is authorized merely by this discussion.

Review focus: first-frame failures; reporting while the graphics context is lost; reports containing no account/world identifiers; mask edges and negative coordinates; restoring coarse terrain while real chunks stream or unload. Real iPhone failure reproduction remains necessary.

### TECH-18 / TECH-8 follow-up plan, 24 October

**Spec:** the owner's request to take the performance TECH tasks, with the
existing detail/view-distance/save-recovery constraints above. Work in the
current clean checkout on a task branch, as `docs/performance.md` specifies.
**Architecture:** keep the current JavaScript/Three.js stack; fix demonstrated
main-thread work at its source and keep profiling instrumentation in tools,
not the normal game loop. This is native execution of the plan in this chat.

- [x] Reproduce a concrete budget bypass before proposing a fix: one actual
  GrassView update over unloaded mountain terrain synchronously generates
  12 chunks, takes about 342 ms and produces zero visible tufts on this run.
- [x] Add failing-first grass regressions: unloaded endless terrain must not
  generate, partially loaded/negative-coordinate terrain still works, tufts
  appear after normal loading, and fully loaded output remains unchanged.
  Implement the smallest guard in `src/render/GrassView.js`; preserve density,
  radius, wind, user settings and the finite-world behavior. Commit.
- [x] Inspect/profile other measured streaming/minimap/submission costs;
  change a hot path only when a reproducible test demonstrates its cause.
- [x] Add a repeatable local-only full-game long-session profiler under
  `tools/performance/`, with a fixed-seed populated settlement, actual war
  activity, exploration/return travel and autosaves. Reports must distinguish
  CPU submission/source-buffer bytes from GPU time/VRAM, reject incomplete
  runs, and record backend, configuration and the tested revision.
- [x] Run the 30-minute profile on actual desktop hardware and report frame
  stalls and retained-resource trends. Record whether war/settlement/autosave
  paths actually ran. Physical-iPhone and owner saved-world reproduction stay
  open unless evidence is supplied; a clean synthetic run does not close them.
- [x] Run focused regressions, performance/browser budgets, relevant gameplay
  smoke checks, build and full suite. Review the complete branch, commit/push,
  open a PR, reconcile main and integrate under the standing authorization.

Review focus: no visual query may generate an unloaded chunk; negative chunk
coordinates; restoring details after worker arrival; unchanged loaded-world
output; profile evidence that actually includes populated/war/autosave work;
no production telemetry or account/database side effects.

Delivered by PR #241: three measured hot paths are fixed
with regression coverage. On focused actual-module comparisons, grass sampling
over unloaded mountain terrain generated **12 → 0 chunks**, taking roughly
**300 → 0.5 ms** with zero visible tufts in either case; dropping the same
612 chunks and preserving the same retained light records took **67.2 →
0.78 ms**; ten stationary minimap updates sampled **40,960 → 4,096 cells**
and took **113.8 → 13.1 ms** in aggregate. These probes isolate work; they do
not establish sustained FPS. Detail, radius, density and view distance remain
unchanged. Worker-arrival and canvas-resize regressions pass.

The corrected **1,800.059-second** desktop run on revision `77f2ca2` used
Chrome/Radeon RX 7900 GRE, 1920×1080, pixel ratio 1 and automatic graphics
(render distance 234). All six phases ran, with 55 villagers throughout,
eight live war attackers, verified underground air and actual deep-mesh draws.
There was no Reload, page error or context loss. Of 107,349 frame intervals,
99% were below the histogram's 20 ms upper bound, but the worst was **2.308
seconds**. These results do not reproduce the owner's failure or certify a
physical iPhone.

**Persistence failed, so the profile did not pass:** the initial local
payload contained **14,034,781 characters** and threw `QuotaExceededError`;
all six scheduled saves also failed, with no restored persisted world.
The slowest save took **2.301 seconds** while away from home. `World.serialize`
can synchronously generate missing claimed chunks through `getChunk` before
writing; this bypasses streaming's allowance. Renderer submission remained
the largest cumulative measured CPU cost, with a **742 ms** maximum; remesh
draining reached **21.7 ms**. Method times overlap. See `docs/performance.md`
for resource trends and limitations.

Follow-up to this baseline within TECH-18 / TECH-8:
- Delivered in #242: background binary local persistence, actual commit/restore
  confirmation, Save and leave/failure guards and legacy compatibility. Normal
  playing saves no longer prepare missing terrain or whole-world RLE/JSON on
  the game thread; the synchronous emergency lifecycle fallback still remains.
- Profile remaining submission/upload and single-chunk remesh stalls; verify
  any change against rendering equivalence and unchanged performance budgets.
- Reproduce the owner's Reload and run on physical iPhone hardware.

Verification on the exact runtime/tool/test revision `77f2ca2`: **7,583
passed, 0 failed across 297 files** in CI, build, gameplay browser checks,
inventory search, Storage Remote, crash recovery and both performance gates
passed. The build retains the existing large-bundle warning. Independent
review found no production optimization defects; cave/save-evidence findings
were fixed with regressions. Later changes on this branch only document the
measured results. TECH-18 and TECH-8 remain partial for the work listed above.

### TECH-18 / TECH-8 background local saves, 24 October

**Spec:** "keep going ... best performance ... without compromising the game
visuals"; continue the measured autosave/quota findings from #241. Claimed
terrain, edited blocks, finite/legacy worlds, all graphics settings and save
confirmation/recovery must survive. Implement natively on
`codex/background-local-saves` in the current checkout; one final independent
review. No dependencies or production database changes.

**Design choice:** capture an owned binary snapshot of loaded edited/claimed
chunks and metadata, then prepare missing claimed terrain in a dedicated
worker and commit binary world data plus directory metadata atomically to a
separate local IndexedDB database. This avoids whole-world RLE/JSON during
play and localStorage's observed quota. Confirm only committed writes;
preserve readable legacy records until replacement commits. Use serialized,
bounded save requests; retain a working fallback and report storage failures.
Keep exports/cloud formats unchanged. New local snapshots restore directly
without generating terrain just to overwrite it. Measure snapshot-copy cost
and additional retained buffers as well as worker time.

- [x] Reproduce capture/preparation/persistence boundaries with real-world
  fixtures. Add failing-first snapshot tests for zero live-world generation,
  owned buffers, claimed/edited preservation, negative coordinates, finite
  worlds and exact restore including surfaces/biomes/placed lights.
- [x] Implement binary snapshot capture/completion/restore in
  `src/storage/WorldSnapshot.js`; prove old exported data remains compatible.
- [x] Add real-browser failing checks for large local persistence, atomic
  metadata, fresh-page restore, legacy coexistence/migration, failed commits,
  overlapping saves/deletes, and worker failure. Implement the worker/backend
  and `LocalWorlds` integration with bounded pending work.
- [x] Connect committed local-save promises to Game's existing Save and leave,
  crash recovery, world switches, sign-in migration and deletion. Preserve
  synchronous legacy fallback; do not present queued work as persisted.
- [x] Update profiling to await actual persistence and record preparation and
  completion separately. Compare the developed fixture at home/away against
  #241; keep resource and pixel-equivalence checks unchanged.
- [x] Run full regression/build/browser/performance checks and a sustained
  session crossing saves. Review, commit/push, PR and merge under standing
  authorization, then update this single task list with measured results.

Review focus: failed transactions retain the previous save; late completion
cannot resurrect deleted worlds or update another world's UI; rapid requests
remain bounded; worker-disabled/private-storage cases; typed-array ownership;
Save and leave/crash Reload wait for actual persistence. Physical-iPhone and
the original owner Reload remain separate verification work.

Implementation on PR #242 (25 October): owned binary snapshots, atomic local
IndexedDB payload/directory commits, bounded worker requests, committed-terrain
reuse, direct binary restore and legacy compatibility are implemented. Cache
reuse checks the complete terrain configuration so explicit Sky/other gameplay
changes still take effect. Actual browser tests cover 256 claimed chunks,
fresh-page restore, atomic abort, forty overlapping saves, deletion ordering,
newer competing legacy records, conditional migration cleanup, worker-disabled
fallback and denied IndexedDB. The real-game smoke also checks an edit made
after the last confirmed save survives immediate reload.

Review repairs preserve emergency checkpoints and shared progression, retain
new local edits made during cloud uploads, keep cloud access working when
local storage fails, and reject deletion when the modern record cannot be
removed. These repairs have failing-first regressions. On hidden/pagehide/
beforeunload, the existing synchronous best-effort legacy checkpoint remains;
normal playing saves use the worker. This fallback can still be expensive
and quota-limited. Forced termination of an uncommitted large save cannot be
guaranteed; physical-device suspension testing remains necessary.

Delivery verification for #242 (26 October): exact runtime/tool/test revision
`9ec1d92` passed **7,606 tests, 0 failures across 299 files**, build, gameplay
browser checks and both performance gates. Rendering equivalence retained
identical pixels (751 to 736 calls in the local comparison); caps were not
raised. Final documentation is the only change after that runtime revision.
The completed **660.01-second** Radeon RX 7900 GRE run kept 56 buildings and
55 villagers across settlement, war, travel, return, caves and recovery:
39,401 frames, two successful autosaves, fresh persisted restore, no Reload,
page errors or context loss, and zero validation failures. Save dispatch cost
was **3.9 / 15.2 ms**, with commits completing in **155.3 / 106.4 ms**.
Remaining work: the original owner Reload, physical-iPhone rendering/lifecycle
checks, a full 30-minute repeat on this pipeline and remaining rendering/mesh
spikes (the new run still had a 747.4 ms maximum frame). TECH-8 and TECH-18
remain partial; this completed batch is not a claim that all lag is solved.

---

Diagnostics: Settings > Graphics or the **Reload screen > Download diagnostics**
exports bounded local errors, recent frame-time summaries and a failure/backend
snapshot; no automatic uploads or account identifiers. Multiplayer:
Settings > World > **Invite a friend to Battle**.
Local model setup and limitations are in [local-ai.md](local-ai.md).

## 12. For Cline: how to work, and the briefs

**Historical briefs — all CL-1 through CL-14 are complete** (see section 6).
The old "What to do" wording below is retained as implementation history,
not an active assignment. Pick remaining work from the handoff index and
current status tables. Follow `AGENTS.md` and current owner instructions;
completed briefs do not override them.

### Cline's settings (for the owner, not the agent)

Things to set in Cline on your computer. They can't live in the repo.

1. **Auto-approve:** turn it on for reading files, editing files and safe
   commands, with a request cap of about 50. Without it, Cline stops before
   every step and waits for a click, so a task left running overnight
   mostly sits idle.
2. **Plan, then Act:** start each task in Plan mode, approve the plan, then
   switch to Act. A wrong approach is caught before it costs hours.
3. **Model:** pick a strong one. A small or local model loops and redoes
   work, which is slower overall.
4. **Custom instructions:** paste this into Cline's settings:

   > Be fast and minimal. Follow .clinerules exactly. Plan in three lines
   > before editing. Run only the test file you changed until the end. If
   > you're stuck for two attempts or 45 minutes, stop and tell me what's
   > blocking. Never read files over 1,000 lines whole.

### Before you start

- **The game:** Duilt, a voxel sandbox in plain JavaScript and Three.js. No
  framework, no TypeScript. Config lives in `src/config/`, the world in
  `src/world/`, the main loop in `src/Game.js` (big; search it rather than
  read it).
- **Run it:** `npm install`, then `npm run dev:offline` and open
  `http://localhost:5173`. Offline mode needs no account or database.
- **Tests:** while you work, run only the file you changed:
  `node tests/<name>.test.mjs`. It takes under a second. `node tests/run.mjs`
  runs every test (7,550 checks / 292 files at the 23 October baseline;
  runtime varies); run it once, at the
  end. A test file prints
  `PASS`/`FAIL` lines and exits non-zero on a failure. There's no test
  framework; copy the style of the file you're in.
- **Code style:** match the file you're in. Comments explain *why*, in plain
  English, and often quote what the owner asked for ("asked for directly:
  ..."). Use short names and no new dependencies.

### Rules

- Work on a new branch and open a pull request. **Don't merge it**; the owner
  reviews and merges. Merging to `main` deploys the live game.
- **Never touch the database** (Neon). Don't run queries or migrations, and
  don't change `src/net/` (accounts and cloud saves), `db/` or `migrations/`.
- **Never commit `.env`** or any key, token or password.
- **Never use real people's or real worlds' names** in tests or sample
  data. Use labels like "Test world 1".
- Run the whole suite once before you open the PR. It must end
  `... passed, 0 failed`.
- No browser check unless the task asks for one.
- In the PR description, say what you checked and what you didn't. Don't
  claim something works if you didn't see it work.

---

### CL-2: futurians mention the Archive only until you've read it

**Why:** the Future's people say a fixed set of lines (`FUTURIAN_TALK` in
`src/config/talk.js`). One of them points you to the Archive, and they keep
saying it after you've read it.

**What to do:**

- Pass whether the Archive has been read into `talkLine` (the one call is in
  `src/Game.js`; search `talkLine({`).
- Once it's read, futurians use a second, short list instead of the
  "go to the Archive" line, e.g. "So you've read the Archive? Then you know
  more than most of us."
- Keep `talkLine` pure: it takes what it needs as arguments and reads no
  globals.

**Tests:** extend `tests/future.test.mjs` (there's already a futurian talk
check). Before reading, some line mentions the Archive. After reading, none
of the "go to it" lines comes up over several turns.

**Done when:** `node tests/future.test.mjs` and `node tests/talk.test.mjs`
pass, then the full suite once. No browser check needed.

---

### CL-3: the Age 12 "Travel to the Past" card is out of date

**Why:** the card's description in `src/config/achievements.js`
(`GOAL_WORDS.past`) says "set it down and Place on it". The machine's pop-up
now offers **To the Past** and **To the Future**, so the card should say to
pick the Past.

**What to do:**

- Reword that one description.
- Search `src/` and `tests/` for anything else that says the same thing.
  Today no test checks this wording.
- Add one check to `tests/twelveages.test.mjs` that the card mentions
  **To the Past**.

It's a one-line change; what it tests is whether the agent looks before it
edits and leaves a test behind.

**Done when:** `node tests/twelveages.test.mjs` passes, then the full suite
once. No browser check needed.
---

### CL-4: secrets show up the moment you earn them

**Why:** achievements, secrets included, are only checked when something
happens: a block placed or broken, a building claimed, a place found
(`src/gamification/GamificationEngine.js`, `checkAchievements`). Travelling
in time, reading the Archive or hatching an egg isn't one of those
moments, so "Both ways" and "Tomorrow's scholar" only pop up after your
next block.

**What to do:** in `src/Game.js`, call `this.gamification?.checkAchievements(null)`
at the end of `travelPast`, `travelFuture`, `readArchive` and `hatchEggs`
(the last only when an egg actually hatched). Search for each name; don't
read the file whole.

**Tests:** in `tests/future.test.mjs` (it already reads `Game.js` as text),
check each of those four functions calls it. Copy the style of the regex
checks already there.

**Done when:** `node tests/future.test.mjs` and `node tests/past.test.mjs`
pass, then the full suite once. About 20 minutes.

---

### CL-5: "Know the woods" counts every animal

Done (#231): the owner asked for the Past's dinosaurs to count too, so the secret asks for one of every animal in `MOBS`.

---

### CL-6: say what tapping a special block does

**Why:** aim at a door and the Place button says **Open**; at a sky lift,
**Ride**. That's `swingLabel(id)` near the top of `src/Game.js`. The newer
blocks you tap say nothing.

**What to do:** in `swingLabel`, return:

| Block | Label |
|---|---|
| `TIME_MACHINE` | Travel |
| `ARCHIVE` | Read |
| `WAR_STANDARD` | Take |
| `WAY_OUT` | Leave |

Each is already imported at the top of `Game.js`. Then check the second
place that decides whether to show the label (search `swingLabel(hit.block)`):
it only shows for some blocks, so add these four there too.

**Tests:** `tests/doorlabel.test.mjs` tests `swingLabel`. Add one check for
each new label.

**Done when:** `node tests/doorlabel.test.mjs` passes, then the full suite
once. About 30 minutes.

---

### CL-7: the War Standard as a flag on a pole

**Why:** a Battle rival's standard (`WAR_STANDARD`, block 458 in
`src/config/blocks.js`) is drawn as a plain glowing gold cube. It should
look like a standard: a pole with a flag on it.

**What to do:**

- In `src/world/propShapes.js`, add `PROP_SHAPES.banner_war`, built the way
  `banner_white` and `banner_black` are (search `bannerFrame`). Gold cloth,
  dark pole, and the cloth's boxes marked `glow: true` so it shines at
  night (search `glow: true` in that file for examples).
- Give `WAR_STANDARD` `shape: 'banner_war'` in `blocks.js`. Keep it
  `system: true` and keep its `light`.

**Watch out:** it must still be tappable. `tests/battle.test.mjs` checks the
standard is in a rival city. After your change, check the raycast still
finds it: other banners can be pointed at, so it should be fine, but make
sure.

**Tests:** add to `tests/battle.test.mjs`: the standard's shape is
`banner_war`, and that shape exists in `PROP_SHAPES`.

**Done when:** `node tests/battle.test.mjs`, `node tests/shapes.test.mjs`
and `node tests/textures32.test.mjs` pass, then the full suite once. One
screenshot in the pull request would help, but it's optional. About 45
minutes.



---

### CL-8: bigger buttons on the phone

**Why:** asked for directly: "button size is too small, increase buttons
8 px in size".

**What to do:** in `src/ui/styles.css`, make the on-screen buttons 8 pixels
bigger, in width and height: the touch buttons (search `.touch-btn`) and the
small side ones (Jump, Sneak, Break), which take their size from
`--side-btn`. Leave the hotbar slots and the pop-ups' buttons alone. Check
nothing overlaps at a 390 × 780 phone screen.

**Tests:** none to add (it's styling). Run the full suite once.

**Done when:** the full suite passes. A screenshot at phone size in the
pull request, if you can. About 20 minutes.

---

### CL-9: recipe names say what you get

**Why:** asked for directly: "I've seen Dress planks name on one menu it
should be planks and in the stone mill split stone should be cobblestone".

**What to do:** in `src/config/recipes.js`, rename the recipes the player
sees:

| Now | Should say |
|---|---|
| Dress planks | Planks |
| Split stone | Cobblestone |
| Dress marble | Marble |

Search for any other recipe whose name isn't the thing it makes (look for
names starting "Dress", "Split" or "Cut"), and list them in the pull request
rather than changing them.

**Tests:** search `tests/` for the old names first and update any test that
checks them. Run `node tests/stonemill.test.mjs` and
`node tests/woodmill.test.mjs`, then the full suite once.

**Done when:** the three names are changed and the full suite passes.
About 15 minutes.

---

### CL-10: the mills open the bench with an empty search box

**Why:** asked for directly: "When opening the stone mill and wood mill the
search has its names written". Tapping a mill opens the crafting pop-up
with "Stone Mill" or "Wood Mill" typed into its search box.

**What to do:** in `src/Game.js`, search `openBench(stationName(`. Open the
bench with no search text instead. The mill's own recipes still show,
because you're standing by it.

**Tests:** add a check to `tests/stonemill.test.mjs` (or the wood mill's
test, whichever already reads `Game.js`) that tapping a mill opens the
bench without a search text.

**Done when:** that test passes, then the full suite once. About 15
minutes.

---

### CL-11: university studies say "game days"

**Why:** asked for directly: "University learnings should take in game days
to complete and not real days". They already count game days. A game day is
15 minutes of play (`GAME_DAY_SECONDS` in `src/render/DayCycle.js`), but the
pop-ups just say "Takes 2 days", which reads like real days.

**What to do:** wherever a study's length is shown, say game days and
roughly how long that is to play, for example "Takes 2 game days (about 30
minutes of play)". Three places:

- the toast when a study starts: `src/Game.js`, search `Researching ${name}`;
- the recipe card: `src/ui/DuiltUI.js`, search `research-takes`;
- the time left: `src/duilt/DuiltGame.js`, `researchLeftText`.

Work the minutes out from `GAME_DAY_SECONDS`, not a typed-in number.

**Tests:** search `tests/` for "days" next to research or study, and update
any test that checks the old wording. Add one check that the start message
says "game days".

**Done when:** those tests pass, then the full suite once. About 25
minutes.
---

### CL-12: tap the people counter to feed the hungry

**Why:** the hungry notice has a **Give food** button, but it goes after
12 seconds. After that the only sign is the people counter at the top
turning to "hungry", and tapping it only explains the numbers.

**What to do:** in `src/ui/DuiltUI.js`, `sayPeople()` runs when the people
counter is tapped. When somebody is hungry (`this.duilt.settlers.hungry` is
more than 0), make the tap call `this.giveFood()` instead, the same thing
the notice's button does. Also in `renderPeople()`, change the hungry
tooltip from "put some food in a storehouse" to "tap to feed them, or fill
the granary".

**Tests:** in `tests/granary.test.mjs`, add a check that `sayPeople`
calls `giveFood` when someone is hungry (reading the source, like the other
checks in that file do), and one for the new tooltip words.

**Done when:** `node tests/granary.test.mjs` passes, then the full suite.
About 20 minutes.

---

### CL-13: say "granary" where a granary is meant

**Why:** granaries now count as stores, but some messages still say
"storehouse" for them.

**What to do:**
- In `src/ui/DuiltUI.js`, `renderStores()` (the "Every storehouse" list)
  says "N things in N storehouses" and "Across N storehouses". With a
  granary among them, say "stores" instead: "N things in 3 stores".
- In `src/Game.js`, `deleteBuilding()` refuses to take down a store with
  things in it, saying "Empty the storehouse first". Use the building's own
  name (`STRUCTURES_BY_ID.get(structure.type).name`), so a granary says
  "Empty the granary first".

**Tests:** add checks to `tests/storediscard.test.mjs` that both messages
use the new words.

**Done when:** that test file passes, then the full suite. About 20 minutes.

---

### CL-14: "Put it all in" in a granary says why things stayed out

**Why:** a granary only takes what farms grow. Pressing **Put it all in**
in a granary with stone in your bag says "The shelves filled up before the
rest", or "The shelves are full", which isn't true: it has no limit.

**What to do:** in `src/ui/DuiltUI.js`, `storeEverything()`. When the
store is a granary (`store instanceof Granary`; `Granary` is already
imported there), say "The granary only takes what farms grow" for whatever
stayed in the bag, instead of the shelves wording.

**Tests:** add a check to `tests/storediscard.test.mjs` for the new words.

**Done when:** that test file passes, then the full suite. About 15 minutes.

---

---

### How to report back

Open a PR titled after the task (e.g. "Secrets: Both ways, and Tomorrow's
scholar"). Its body says:

- what changed, in two or three bullets;
- the test result line from `node tests/run.mjs`;
- what you checked, and what you didn't;
- roughly how long it took.

---

## 13. Accounts and the way in (17 November)

From `analysis-accounts.md`. ACCT-1 to ACCT-8 come before a public launch.

| ID | What | Status |
|---|---|---|
| LOGIN-1 | A wrong password showed no visible error (owner, 17 November). The message now shows in red above Sign in, outlines the field and selects the password; SDK errors become plain sentences. | done in this PR |
| LOGIN-2 | The start screen matched the world loading screen (owner, 17 November). Start: night sky with pixel stars. Opening or making a world: pixel ground grows behind the bar until it fills the screen. Test: `tests/loading-screens-browser.mjs`. | done in this PR |
| ACCT-1 | Sign-in settings now live on `production` (TECH-19). Left: choose the long-term provider and plan (owner, 17 November: not paying Neon now, provider choice open). | Owner decision: provider and plan |
| ACCT-2 | Forgot password flow; revoke sessions on reset. | done (pending merge): "Forgot password?" on sign-in sends Better Auth's reset email; the link opens a new-password panel; the first sign-in after a reset calls revokeOtherSessions (the Neon flag `revoke_sessions_on_password_reset` is still false, owner's setting). Reset mail comes from Neon's shared sender until ACCT-3 |
| ACCT-3 | Send auth email from our own domain (Resend or Postmark, SPF, DKIM, DMARC). | Owner: domain and email account |
| ACCT-4 | Email verification with a 6-digit emailed code, at sign-up and at sign-in for unconfirmed accounts. Closes the Google-linking and team-invite takeover flaws (CVE-2026-53516, CVE-2026-53514). | done: game code #339; required on `production` 18 November; owner tested. Codes come from Neon's shared sender until ACCT-3 |
| ACCT-5 | Delete my account and download my data (GDPR, App Store). | done, 0009 applied to production 24 Nov 2026: migration 0009 `delete_my_account_data()`; account panel Download and Delete (asks twice, type DELETE); Neon Auth user deleted through `deleteUser` if the service allows it, otherwise a clear message. Needs Neon to enable user deletion for the last step. |
| ACCT-6 | Privacy policy, terms and an age gate (COPPA, GDPR). | Owner: legal text |
| ACCT-7 | Cloudflare Turnstile on sign-up and sign-in. | done (pending merge, needs owner key): widget behind `VITE_TURNSTILE_SITE_KEY`, token in `x-captcha-response`, CSP allows challenges.cloudflare.com; owner steps in docs/analysis-accounts.md |
| ACCT-8 | Own domain in trusted origins; `allow_localhost` off in production, on a dev branch. | Owner: domain |
| ACCT-9 | Sign in with Google and Apple, with our own OAuth keys. Owner agreed 17 November; after ACCT-4. Owner creates the Google Cloud OAuth client. | next |
| ACCT-10 | Sign out of all devices; session list; session length decided. | done (pending merge): account panel lists active sessions (browser, system, last active), signs out one, all other devices, or everywhere. Session length stays at Better Auth's 7 days, renewed daily on use (`docs/analysis-accounts.md`) |
| ACCT-11 | Chosen, unique player name. | done, applied to production 24 Nov 2026: migration 0010 (`player_names`, case-insensitive unique index, `claim_player_name`); prompt after sign-in with Skip, and a Player name row in the account panel; email-derived name shows until one is chosen. Moderation (blocked words) and showing other players' names are not included. |
| ACCT-16 | A new account on a device showed the previous account's worlds (owner, 18 November). The database was clean: the new account had no player row and no worlds. Cause: `players.device_key` is unique, the first account held this phone's key, so the second account's row was refused (409, shown as "That world changed elsewhere") and the error path showed the remembered list. Fixed: the key carries the account, the cached player id resets on account change, and the remembered list and Data API token are tied to the account. | done in #340 |
| ACCT-15 | Teams (Neon Auth organization plugin) stay on for multiplayer (owner, 17 November). Safe once ACCT-4 is required. | decided |
| ACCT-12 | Auth webhook and log export, alerts, an admin lookup for support. | done (#368, #369; Neon webhook on for user.created, endpoint answers 401 unsigned); owner setup left: GitHub secret ALERTS_DATABASE_URL and one test sign-up (`docs/analysis-accounts.md`, section ACCT-12 setup): `api/auth-webhook.js` (user.created, signature checked, one log line, no database writes); `scripts/check-save-failures.mjs` plus a daily GitHub Action (fails over 10 rows in 24 h); `scripts/admin-lookup.mjs` (email or id to worlds, chunks, last save, failures, chosen name). Log export is not available on this plan (`get_neon_auth_config` returns `logs_export` null), so it is skipped. Nothing works until the owner sets the Vercel variable, the GitHub secret and the Neon webhook |
| ACCT-13 | Database capacity: compute awake, higher CU ceiling, `world_chunks.player_id`, region. | open, needs database approval |
| ACCT-14 | Revision check so two devices on one world do not overwrite each other. | done: live since 25 December 2026 (migration 0006) |

## 14. Playtest notes (22 November)

From the owner's playtest notes, 22 November. Ordered by the suggested priority; the owner picks what to tackle.

| ID | What | Size | Status |
|---|---|---|---|
| PLAY-1 | **Saving failed and the world list emptied.** At 00:47 on 22 November, Save and "Save and leave" both refused. After signing in again the world list was empty. Owner: "I want a place to store a world, and whenever I pick that world it opens. If I save it will save there." Step 1: find the cause (database state of that player, the save path, TECH-19 key change). Step 2: simplify to one world, one place, one save target. Overlaps SAVE-1 to SAVE-7 and ACCT-14. | Large | part 1 in this PR. Read 22 November (owner approved): player c9673f78 still holds 46 worlds; last save landed 00:40:02; no `save_failures` row, because logging needs the same sign-in that was lost; new sign-ins on 19, 21 (twice) and 22 November show the session is not kept between visits on iPhone Safari. Fixed: a failed session check no longer reads as signed out; a lost sign-in says so and offers Sign in; failed saves are kept on the phone and sent once an upload lands. Left: why the session is lost (likely Safari and the sign-in cookie on another domain; a same-site auth proxy is the candidate fix), and the simpler one-world-one-save design |
| PLAY-2 | Item counts in the inventory are hard to read. Use the black number from the hotbar. | Small | done in this PR: bag counts use the hotbar's dark number |
| PLAY-3 | Remove the Roof tool from the menu and the Files section from Settings. | Small | done in this PR: Roof buttons and Settings > Files removed; roof panel code kept |
| PLAY-4 | **Hits and deaths on mobs.** The red hit flash is too short to see, and a killed mob vanishes at once. Longer hit flash with a knock-back, then a death animation (fall over, fade or puff) before removal. Code: `src/world/Mobs.js`. | Small | done in this PR: red lasts 0.5 s; a kill topples, lies red, shrinks away with a dust puff over 1.4 s (`src/world/mobDeath.js`, `src/render/PoofView.js`) |
| PLAY-5 | Ore clusters: copper in clusters of 3 to 4, iron 2 to 3, gold stays single. New worlds and newly generated chunks only. | Small | done in claude/play-5-ore-clusters: copper 3-4 and iron 2-3 face-connected ore clusters in new chunks, gold single |
| PLAY-6 | The Kiln's hint "Needs N more stone or brick in the shell" reads as if bricks are needed, which looks like a loop (Kiln needs brick, brick needs a Kiln Oven, the oven needs a Kiln). Cobblestone or stone is enough. Reword the hint. | Small | done in claude/play-6-kiln-hint: hint now says cobblestone or stone |
| PLAY-7 | **Quarry.** Gives too little stone; should give every stone colour. It looks like an empty water tank. Level 1: a small hut with tools. Higher levels: stone machines. | Medium | done in claude/play-7-quarry: quarry gives 13 stone a day plus white, grey, orange and turquoise stone; tool hut at level 1, mason's benches and stone mills at levels 3 to 5 |
| PLAY-8 | Sleeping: the avatar lies in the bed for 10 seconds while the night passes, then day. | Medium | done in claude/play-8-sleep: Place on a bed at night lies the avatar down for 10 s (third-person view of the bed), clock runs to morning, dim and Zzz, Wake up button or movement key ends it early (src/world/sleep.js) |
| PLAY-9 | Leather: a way to make leather (tanning) in place of raw animal skins. | Medium | done: Tanning Vat (block 544) soaks 2 hide and 1 log into 2 leather; 7 armour, backpack and shield recipes take leather (docs/design/play-9-10.md) |
| PLAY-10 | String: a spinning machine that makes string from wool or cotton. Cotton becomes a crop with seeds. | Medium | done: the Spinning Wheel also spins wool or cotton 1:1; cotton is a field crop (blocks 548-551), seeds from turf and from Bramble and Mabel |
| PLAY-11 | **Crafting review.** Some items can be crafted two ways. List every duplicate and keep one way. After the first ending (dark or light warriors), a factory building with many machines automates all crafting and only needs materials. | Large | done (first version): 5 duplicate recipes removed (rings forge only); Factory building (Age 10, after an ending) runs up to 6 lines from storehouses, 220 recipes across 13 machine kinds (docs/design/play-11.md) |
| PLAY-12 | Military buildings: weapons research and army organisation. | Large | done (first version): Armoury research, War Hall companies, March on rival cities, War Table block 571 (docs/design/play-12.md) |
| PLAY-13 | Politics: villagers get angry without jobs or food, with consequences. Builds on JOBS and the hunger counter (CL-12). | Large | done (first version): villager mood 0-100 from food and work, bands, leaving, Town panel, head bubbles (docs/design/play-13.md) |
| PLAY-14 | **Mushroom items.** 3 kinds of real mushroom as items (red, lilac, pale, matching the existing caps and stem). | Small | done: red, lilac and pale mushrooms, wild in forests (blocks 565-567) (docs/design/play-14-21.md) |
| PLAY-15 | **Mushy Log.** A placed pile of logs that grows mushrooms: after 10 days it gives 15 to 25 (about 20). Needs PLAY-14. | Medium | done: three Mushy Logs (blocks 556-564), 15 to 25 mushrooms after 10 game days (docs/design/play-14-21.md) |
| PLAY-16 | **Dehydrator.** A machine that dries mushrooms into dried mushroom. Needs PLAY-14. | Medium | done: Dehydrator (block 568), 4 fresh into 2 dried in 30 s (docs/design/play-14-21.md) |
| PLAY-17 | **Mushroom flour.** A mill grinds mushrooms into mushroom flour. Reuse the Stone Mill (380) or Wood Mill (341) to avoid a duplicate machine (PLAY-11). Needs PLAY-14. | Medium | done: mushroom flour at the Stone Mill (docs/design/play-14-21.md) |
| PLAY-18 | **Mushroom building items.** Building items made at the workbench and bench from dried mushroom or mushroom flour. The Red Cap, Lilac Cap and Mushroom Stem are shaped from clay today and switch to real mushrooms. Needs PLAY-16 and PLAY-17. | Medium | done: caps and stem from dried mushroom and flour; Mushroom Plaster (block 570) (docs/design/play-14-21.md) |
| PLAY-19 | **Cauldron meals.** A Cauldron cooks dried mushroom with meat and vegetables into meals. It can reuse the Crucible close-up. Needs PLAY-16. | Medium | done: Cauldron (block 569), four meals feeding 36 to 50 (docs/design/play-14-21.md) |
| PLAY-20 | **Food values.** Raw food feeds little, cooked food feeds the most. Today Carrots feed 22 and Cooked Meat 32, the only cooked food. Lower fruit, vegetables and raw meat; Cauldron meals (PLAY-19) feed the most. | Medium | done: raw food 4 to 10, Cooked Meat 28, meals 36 to 50 (docs/design/play-14-21.md) |
| PLAY-21 | **Food names.** The item `vegetables` is named Carrots; Coffee Beans count as food (feeds 4). Rename or reclassify. | Small | done: Carrots keep the id `vegetables`; Coffee Beans are not food (docs/design/play-14-21.md) |
| PLAY-22 | **Sell at the market.** Owner, 22 November: "on a market we should be able to sell items too not only buy". Traders buy what you hand them and pay in coins. Each trader buys the kinds of goods it sells (Grub rocks, wood and food; Snikkit ores and weapons). The sell price sits below the buy price (about half), so buying and selling back never makes coins. | Medium | done: traders buy with a daily purse of 20 coins; Sell tab with Sell, xN and Repeat; no trader sells gold (docs/design/play-22-23.md) |
| PLAY-23 | **Recurring sales.** Owner: "set recurrent sells ... daily or every other day". At a market, set an order: item, how many, every 1 or 2 days. It takes the goods from your storehouse and puts the coins there. It skips a day when stock runs short. Needs PLAY-22. | Medium | done: standing sell orders every 1 or 2 days, 2 slots per trader; goods from bag and storehouses, coins to the bag first |
| PLAY-24 | Storehouse: fold the "Won't take from deliveries" chips so the shelf gets more room. | Small | done |
| PLAY-25 | Sleep: the Wake up button uses the game's green pixel button (`button.primary`) in place of its own blue style. | Small | done |
| PLAY-26 | **Mushroom patches and fallen logs.** Owner: "add patches and logs laid down with mushrooms". Forests grow clusters of mushrooms (radius 2 to 3, 45% dense) and lay fallen logs (3 to 6 long, own wood per forest) with mushrooms on top and beside. Seeded, border-safe, never on water or roads; untouched chunks gain them on regeneration. | Medium | done |
| PLAY-27 | **Dehydrator switch.** Owner: "Can't dehydrate red mushrooms." A finished batch left on the tray (e.g. 12 dried pale) locked the pot to its kind and the other tiles were greyed with no reason. Choosing another kind now takes the finished goods out (bag, else storehouse, no timed hold) and loads; if they fit nowhere: "Take out the dried X first." A pot still drying shows "Drying lilac now." Short tiles show "Need 4 red mushrooms, you have N" at crucible, kiln oven and dehydrator (the Cauldron keeps pick and Cook meal). World red mushrooms (block 565) drop `mushroom_red`: not a cause. | Small | done (#445) |

## 15. Food keeping (29 November)

Owner, 29 November: "Food goes bad, except If it's put on jars. Food in the cauldron should take some min to make and stay there until collected. Jars need to be filled wth by tapping the cauldron with food or if a jar is placed they can't now, if we tap with the food in the jar it fills it. There should be a furniture called shelf's that allow to store jars, 3d, 6 jars per shelf, each shelf item has 2 shelfs. Food without jars should vary between 3 to 7 days to go bad. Food in jars should take three times more. Additionally let's add the possibility to store food like a year or two, if it's in a cellar bellow dirt. It needs to be a closed hole, doors work too. It can be made out of any rock wood or hard material, sand, dirt and gravel do not work. We could add a building that would made one. Placing it would build the building below the placing block." And: "Let's make it 100 days a year. To give 25 days season if we want to make seasons anytime." Design: `docs/design/food-keeping.md`. One PR each, in this order.

| ID | What | Size | Status |
|---|---|---|---|
| FOOD-1 | **Freshness core.** Each food slot carries `used` (share of life spent, 0 to 1), ticked once per game hour from `duilt.days`, so only while playing. Life 3 to 7 game days per food (`src/config/food.js`). Merges take the weighted mean; transfers carry `used`; eating takes the most-spent first. At 1 it becomes Rotten Food, which composts a farm (2 for 1 compost). `SEASON_DAYS` 25 and `GAME_YEAR_DAYS` 100. Old saves load fresh. "Went bad" notice. | Large | done (#403) |
| FOOD-2 | Freshness on screen: a bar on food slots, "Goes bad in 2 days" in the tooltip, a first-time tip. Needs FOOD-1. | Small | done (#404) |
| FOOD-3 | Filled jars: 26 `jar_<food>` items, one jar a slot, count = portions (up to 4), 3 times the life, eat a portion, the empty jar comes back. Needs FOOD-1. | Medium | done (#405) |
| FOOD-4 | Cauldron: basic stews 2 minutes, full meals 5 minutes; cooked food stays in the pot and does not age there; tap with an empty jar to fill it (owner confirmed no aging in the pot). Needs FOOD-3. | Small | done (#407) |
| FOOD-5 | Placed jar (block 623): place an empty or filled jar, tap it holding food to fill it, break to take it back, contents drawn in the food's colour. Needs FOOD-3. Built without `block` on the jar items (see the PR): Game.placeJar puts the jar down whole and `DuiltGame.jars` keeps what is inside; cellar life reads `DuiltGame.cellarOf` (FOOD-7, #406). | Medium | done (#408) |
| FOOD-6 | Pantry Shelf (blocks 624 to 631): 2 blocks wide, 2 levels of 6 jars (12, owner confirmed), tap with a jar to shelve it, jars drawn on it. Needs FOOD-5. Shelf slots are `DuiltGame.shelves` (`src/duilt/Shelves.js`); the right half is a `side` pair in `PAIRS`, to the right of the front. | Medium | done (#410) |
| FOOD-7 | Cellars: a closed room of hard blocks (stone, wood, brick, glass, doors; not dirt, sand or gravel) with ground on top, up to 512 cells, found by flood fill and cached. Chests, shelves and jars in it keep food 100 to 200 game days (1 to 2 years), jars the same as loose food. Storehouses never count (owner, 29 November). Needs FOOD-1 and FOOD-2. | Medium | done (#406) |
| FOOD-8 | Cellar building (Age 3): placed on a block, it digs a 5 by 5 stone brick room under it, with 1 block of earth on top, a stair down and a door. Needs FOOD-7. | Medium | done (#411) |
| FOOD-9 | Granaries keep fruit and cereal as long as a cellar (100 to 200 days); other food there spoils at the normal rate. Granaries start taking fruit (`apple`, `grape`, `raspberry`, `passion_fruit`). No cereal item exists yet (no wheat, grain or flour). Read from a cut-off answer: "Storehouses no,, granaries fruit anc cereal as"; the owner can correct it. Needs FOOD-1. | Small | done (#409) |
| FOOD-10 | Food a building makes (pen meat, eggs and milk, farm crops, meals) goes first to chests that stand in a cellar, nearest the building, then to storehouses, then the bag. Fruit and cereal try a granary first. Non-food is unchanged. The pen panel says so when a cellar chest exists. Asked: "make it automatic for meat from the pen to go to the cellar then, if it has chests". Needs FOOD-7. | Small | done (#430) |
| FOOD-11 | Cooked Meat is made in the Cauldron, not at the bench. `cook_meat` (hand, Age 1) is removed. New Cauldron recipe `cauldron_cooked_meat` (Age 2, 2 raw meat to 2 cooked meat, 60 s). Cooked meat first exists in Age 2. Asked: "Cooked meat on the bench does not make sense. Add it to the cauldron and remove it from the bench." | Small | done (#437) |

## 16. Mini games in 3D (1 December)

Owner, 1 December: "Minigames and gameplay mechanics are key for this game. I'd like it to be more immersive. So for farms, there's a start button that would prompt me to choose the food I'd want, then like 3d view of one block of turned soil, and picking the seeds to plant, it would grow In a couple of seconds. Iand I'd pick it, and it would give me food. It'd give me 5 items 1 seed. For wood, I'd get to a 3d view next to a tree and I'd need to use my hammer to cut it, o could select the hammer while in the mini game, and after cutting all the blocks from the tree, I'd receive the 10 blocks." Answers: the tool is the axe; quarry and mine keep their bars; the rest and the staffed rule stay; "Pick a seed from the ones that are placed there not from the bag, we need to keep this for workers. 5 food 1 seed." Design: `docs/design/minigames-3d.md`. One PR each, in this order (MINI-2 and MINI-4 can run in parallel). Owner answers, 1 December: "Keep the seed on the farm, one new to the inventory"; farm rest stays 12:30; "Start with whatever item is selected, the user needs to have the axe for it to work so it needs to select the axe"; "the user needs to break only the logs, and I think they are logs". No owner checks open.

| ID | What | Size | Status |
|---|---|---|---|
| MINI-1 | **Rules core.** `HandWork.finishMade`, `farmRound(s, kind)` and `treeRound(s, toolId)`. Farm: a kind from `s.seeds` only, 5 produce fresh plus 1 new seed to the bag, the kind stays sown. Forest: needs an axe selected, 10 logs of the forest's wood, 10 wear charged at the end. Rest equals today's full 3-swing round (forest 4:41, farm 12:30 at tier 0). Staffed and full-bag refusals give nothing. | Small | done (#417) |
| MINI-2 | The soil view (`src/render/SoilView.js`): one block of turned soil, seed, 4 stages in 3 seconds in the crop's colours, ripe glow, pick. Needs MINI-1. | Small | done (#416) |
| MINI-3 | The farm game: Start in the farm panel opens the close-up; pick a sown crop, tap to plant, tap to pick, result card with 5 food and 1 seed. Phone and desktop input. Needs MINI-2. | Medium | done (#419) |
| MINI-4 | The tree view (`src/render/TreeView.js`): 10 log blocks (trunk 6, two branches of 2), leaf canopy as scenery (not a target), lit log, crack, fall. Needs MINI-1. | Small | done (#418) |
| MINI-5 | The forest game: Start in the forest panel opens the close-up; opens holding the selected hotbar item; chopping works only with an axe selected (tray or hotbar), else taps do nothing and a hint says to select the axe; only logs can be hit; 2 hits a block with a Stone Axe, 1 with the Dragon Axe; 10 logs. Removes the forest and farm bars. Needs MINI-3 and MINI-4. | Medium | done (#420) |
| MINI-6 | **The plain tree and the one-row bar.** Owner change to MINI-4 and MINI-5: the tree is a straight trunk of 4 log blocks, no branches, under the world's canopy; chop top log down; 2 hits a block with a Stone Axe (8 taps), 1 with the Dragon Axe (4 taps); reward stays 10 logs, wear 10. The camera stands still and frames the whole tree on 390x780 and 1280x720. The bar's bottom row is Chop left, Leave right, same height; the end card keeps one Leave. Done when merged. | Small | done (#425) |
| MINI-7 | **Farm growing bar.** A horizontal bar in the soil bar fills 0 to 100% over `GROW_SECONDS` from the moment the seed lands, driven by the view's stage clock each frame; full when ripe (text says to pick); hidden before planting and after the pick. Reuses `.research-bar`. | Small | done (#422) |
| MINI-8 | **Cut the real tree; Leave left, Chop right.** Owner changes to MINI-6. The forest game finds a real tree in the forest's region (3 to 8 logs of one wood with leaves on top, nearest the player), draws its real log and leaf cells, hides the world's blocks there while the round is open, and restores them on Leave and when the round ends (nothing regrows forests). No tree: Start refused, "No standing tree here to cut." Reward stays 10 logs, wear 10. Bar row: Leave left, Chop right. | Small | done (#428) |
| MINI-9 | **Farm round ended on "Resting." (owner, real play).** The farm and forest machines were made once per page and kept the first world's DuiltGame; after a second world was opened (New World or load), the round ended against the old world's rest and paid into the old bag. Both machines now point at the current game and world on every Start. A refused round says "Nothing was given" and why, with the rest time. Tests: `tests/farm-world-switch.test.mjs`, `tests/soil-browser.mjs`. | Small | done (#435) |
| MINI-10 | **Pen mini game (owner: "we should have a mini game there too").** Start in the pen panel opens a close-up of the animal kinds actually in the pen (real models, boxes until loaded). Hen, sheep and pig: one tap each. Cow: hold until the bar fills (1.5 s; letting go starts over). Each finished task adds that kind's share of one `penProduce` cycle to a live made list; all four kinds done pay exactly one cycle (raw meat cap 2, hide 1 with cows). Take ends the round through `HandWork.finishMade` and `structures.deliver` (food to cellar chests first), then the usual rest. A refused Take says "Nothing was given. The pen is still resting, 12:30 left." No animals: Start disabled, "No animals in the pen." Works with no villager. The machine points at the current game on every Start (as MINI-9). Tests: `tests/pen-minigame.test.mjs`, `tests/pen-browser.mjs`. | Small | done (#441) |
| LIVE-1 | Live progress in farm and forest panels (owner: "Dehydrator is a good example of UI, the loading bar moving"). The rest bar and time move while the panel is open (forest, farm, quarry, mine), and the rest now counts down behind the panel (it was frozen while paused). A staffed building shows its next-load bar. | Small | done (#423) |
| MINI-11 | **One look and one feel for every building game (owner, 12 December).** "We need to make experiences similar in terms of graphics and similar in game mechanics to be seamless." A shared 3D close-up shell for every building mini game: same camera framing, light and backdrop, same bar (Leave left, action right), same progress and made list, same hit feedback (particles, flash, shake, sound, haptic), same result card. Spec: `docs/superpowers/specs/2026-12-12-building-minigames-3d-design.md` (MINI-11 to MINI-18, build order in its section 6). | Large | done (#460) |
| MINI-12 | **Quarry in 3D.** The timing marker goes. A real rock face from the quarry's region in a close-up; hit cracks with the pickaxe. Uses MINI-11. Pays 8 stone and 1 each of white, grey, orange and turquoise stone a finished round (owner, 12 December), rest 4:30, wear 1 an item made. Leave cancels. Tests: `tests/quarry-game.test.mjs`, `tests/quarry-browser.mjs`. | Medium | done (#468) |
| MINI-13 | **Mine in 3D.** The timing marker goes. A real seam wall in a close-up; pick the ore blocks out of the stone. Uses MINI-11. The deepest open 3 by 3 wall in the region; the round's 3 items are planned at Start by the building's credit rule and shown as ore blocks (taps: Stone Pickaxe 3, 4 or 5 by hardness, 1 less for better pickaxes); 1 item a block, rest 5:00 at tier 0, wear 3. Leave cancels. The old marker bar code (`markerAt`, `HandWork.finish`, `handWorkRound`, the panel bar and its CSS) is removed. Tests: `tests/mine-game.test.mjs`, `tests/mine-browser.mjs`. Stacks on MINI-12 (#462). | Medium | done (#468) |
| MINI-14 | **Forest, farm and pen games much better.** Owner: "the ones that already have a 3D version need to be substantially improved". Each moves onto the MINI-11 shell and gains richer play and feedback. Forest done on the shell (`src/games/treeGame.js`; `TreeMachine` and `TreeBar` removed): aim notch (a tap on it counts double), the last log tips away behind a 0.3 block stump, the canopy sways 0.05 blocks on every hit and sheds leaves as it drops, live wear in the tray, plus chips, crack stages, shake, sound and a landing thud. Leave cancels per section 7 of the spec (MINI-5, MINI-6 and MINI-8 kept). Farm done on the shell (`src/games/soilGame.js`, `SoilView` is now the 5-plot picture; `SoilMachine` and `SoilBar` removed): a row of 5 holes (tap each to drop a seed; seed packets to choose the crop when several are sown), the watering can (drag across the row: watered plants ripen in 2 s, dry ones in 3 s; the grow bar follows the slowest plant), a weed in 1 round of 5 (tap it out; the row grows 1 s slower until then), and pick plant by plant into a live made list (1 food each, the fifth also the seed). Pays 5 food and 1 seed as before, the seed stays sown (MINI-1, MINI-3, MINI-7, MINI-9 kept). Leave cancels per section 7 of the spec. The shell gains `drag`, `hold` and `release` hooks for pressed pointers. Pen done on the shell (`src/games/penGame.js`; `PenView` is the picture; `PenMachine` and `PenBar` removed): one gesture per animal (tap the hen's nest twice to lift the straw and collect the egg; swipe across the sheep 3 times; hold the cow 1.5 s; tap the pig's trough, then the pig), animals step about inside a patch about 2 blocks wide with a hit area 1.4 times the model, each finished task pops its product into the live made list with the animal's voice (the chime at the animal's pitch: the sound recipes have no animal voices yet). The Take button is gone: every kind in the pen tended is a finished round and pays one `penProduce` cycle as before (raw meat cap 2, hide with cows); Leave cancels per section 7 of the spec (MINI-10 kept otherwise). The shell gains an `act` hook and `hidesMobs`.  | Large | done (forest #461, farm and pen #465) |
| MINI-15 | **Temple: praying.** A prayer mini game at the temple that pays its devotion. Uses MINI-11. | Medium | done (#464) |
| MINI-16 | **Tavern games in levels.** Taproom, Inn, Great Hall make 1, 2 and 3 gold a cycle and open darts, skittles and dice (a level keeps the lower games). Leave cancels: pays nothing, no rest. A tavern panel picks among the open games. Pays the tavern's gold. Uses MINI-11. Old saves read as the level their build meets. | Large | done (#470: darts, skittles, dice) |
| MINI-17 | **The market makes nothing.** Owner: "market should not produce anything since there are traders inside". Its 2 h output of vegetables, apple and planks goes; the traders stay. | Small | done (#459) |
| MINI-18 | **No game for kiln, town hall and village.** Kiln work happens at its oven; town hall and village stay passive. Their panels say so. | Small | done (#469) |
| MINI-19 | **The nine mini games made to look good in 3D (owner, 23 December: "review the previous work done on the mini games, specially the 3D. I'd like it to look really good").** Found: flat boxes with no texture beside a textured world, no shadow under things, no tool in hand, small subjects on a phone, grass and animals poking in, a see-through tree canopy, one plant shape for every crop, blank seed packets, an open tavern room with sky in it, a dartboard without numbers. Now all nine are built from one kit (`render/gameKit.js`): world textures, soft shadows, glows, props, and the axe or pickaxe swinging in hand. The mine is a timbered tunnel, the temple a chapel with stained glass, the tavern three rooms; these are drawn alone, so they cost 11 to 18 draw calls. The farm bed is now 3 plants behind and 2 before. Pictures: `node tools/minigame-shots.mjs <dir>`. | Medium | done in claude/mini-looks-1798054944 |
| LOOK-7 | **Light, colours and block textures of the whole world (owner, 23 December: "most textures have a weird depth, color grading looks whimsical but things are not connecting well").** Causes: the renderer's tone mapping turned dark colours navy and violet, shade was tinted lavender, a shaded wall got a quarter of a top's light, nothing cast a sun shadow, grass blades were lit from behind, and the texture depth was drawn at 1.6 times. Now: our own tone mapping and no violet shade, stronger fill light, cached sun shadows (Settings, Graphics; they turn off by themselves on a slow phone), half the texture depth fading with distance, softer leaves, thicker clouds, a lower and fainter border curtain. **Blocks:** the owner's favourite is dirt, so sand, gravel, clay, stone, white stone, sandstone, cobble, all bricks, dark stone, marble and gold are drawn in its hand (`clods`, `laid`, `cobbles` in `src/render/BlockTextures.js`). Ores are chunks of the rock itself in colours close to it ("the browns are very similar in the dirt and the ores don't"); Sunstone and Nightstone lose the flat glowing squares and still light the cave. See `tools/tile-sheet.mjs`, `tests/sun-shadows.test.mjs`. | Any agent | done |
| LOOK-8 | **Leaves and the distance (owner, 23 December: "Trees leaves need some flavour too, as they do not look like leaves now. Specially the pink ones they look like a big block", "distance render, as it's too blocky too", "make sure we are not creating issues with performance").** Leaves are whole pointed leaves hanging over one another with real gaps, pink ones paler and full of five-petal blossom, and every corner of a leaf block is pushed out of its square in the vertex shader, so a crown has no straight edges and no extra triangle. Far land: the band by the real blocks keeps blocks and now has the generator's real trees in it; past 256 blocks it is one smooth sheet with clean shores and round clumps of trees (`steps`, `slopes`, `trees`, `clump` in `src/render/FarTerrain.js`). It holds about 475,000 triangles and 11 MB where it held 1.2 million and 75 to 88 MB. Bug fixed on the way: under a wood whose crowns meet, the ground counted as a sealed cave and was not drawn past 80 blocks, so the sky showed between the trunks (`skyFill` in `src/world/ChunkMesher.js`). Tests: `farterrain`, `distant-silhouettes`, `meshperf`. | Any agent | done |
| MINI-20 | **Pen game: a tap on the nest was lost when an animal stood in front of it.** The animals walk about during the round, and a cow or sheep between the camera and the nest or trough took the tap and did nothing with it. A tap now goes to the nest or trough under the finger (`choose` in `src/games/penGame.js`). Found by `tests/pen-browser.mjs` failing on and off. | Any agent | done |
| MOBS-3 | **Animals and raiders check (owner, 23 December: "take a look at mechanics with mods and assure they are ok").** Raiders no longer start inside blocks (54 of 616 before, 0 now). A raider held up by water or a wall outside your land for 12 seconds, out of your sight, comes back further on, so 91% reach the village within 150 seconds (65% before). Walls and moats inside your land still stop them. Animals no longer land inside tree trunks, push each other on the spot or swing back and forth beside a block. A nest dragon that burns to death stays gone 20 minutes, the same as one struck down. An animal killed while frozen falls. Tests: `tests/mob-stuck.test.mjs`. | Any agent | done |
| MOBS-4 | **Wild animals change over time.** Owner, 24 December: "Then 24 mobs". About once a minute, when at least 60% of the 24 places are taken, one herd out of your sight and at least 36 blocks away leaves and another kind comes. Kinds already about are picked less. Half of the visits bring farm animals or horses from country 60 to 260 blocks off, so a home in the woods sees sheep and horses too. Your own, hurt, near and seen animals stay. A bite no longer goes through solid blocks. Measured on six seeds, 15 minutes at home: 49 to 61 animals of 7 or 8 kinds (24 to 27 of 4 to 7 before). Test: `tests/mob-turnover.test.mjs`. | Claude | done |

## 17. Bag and holders

| ID | What | Size | Status |
|---|---|---|---|
| BAG-1 | **One or all.** In the bag-and-holder panels (chest, shelf, storehouse, granary, cart, car, storage controller) a tap moves 1 item and a double tap (2 taps on one slot within 300 ms) or shift-click moves the whole stack, both directions. Split keeps freshness and wear; shelves still take only jars. Hint: "Tap to move one. Double tap to move them all." Drag still moves the stack. Asked: "click = one item, double click = all of them." | Small | done (#439) |
| BAG-2 | **Long press to move.** On a phone, press and hold a slot (450 ms, small vibration, highlight) to pick it up, then tap another slot: empty moves, same item merges up to the stack size, different item swaps. Tap the same slot or outside to cancel. Hint: "Tap a slot to move it here." Works in the bag, the hotbar and between the bag and any open holder. A hold does not fire the BAG-1 tap. A finger's hold no longer splits a stack (mouse hold still does). Asked: "press in mobile, select a slot, move the item to the next selection." | Small | done (#446) |

## 18. Tools for the benches

| ID | What | Size | Status |
|---|---|---|---|
| TOOL-1 | **Hammer at the forge and joinery bench, chisel at the mason's.** Owner: "a stone and iron hammer. Hammer required [at the forge]. Chisel required at mason too." New tools Stone Hammer (hand, Age 1, 1 wood + 3 stone, 120 uses) and Iron Hammer (hand, Age 5, 1 wood + 2 iron ingot, 300 uses). Every forge and joinery recipe needs one in the bag; every mason recipe needs the existing Chisel (`carpentry_chisel`, hand, Age 1, no wear). Refusal: "Needs a hammer in your bag. Make a Stone Hammer by hand." Best hammer is used: iron shortens the bench stroke to 0.7, each batch wears the hammer by 1. Tests: `tests/hammer-tools.test.mjs`. | Small | done (#443) |

## 19. Launch (25 December)

Owner, 25 December, on the launch review: "all the things there are correct and
make sense. This is very exciting. Can we do them all?" and "Maybe you can add
subsections to tackle it gradually". Stages A to D come before a closed test,
A to H before an open beta, all of them before the public launch. LAUNCH-1 to
LAUNCH-10 are the blockers of the review, in its order.

### Stage A: Quick fixes

Small faults a visitor meets in the first minute.

| ID | Task | Who | Size | Status |
|---|---|---|---|---|
| LAUNCH-5 | **New players can start when the account service is down.** "Create new world" always shows. The world is kept on the device and moves to the account later. | Claude | Small | done |
| LAUNCH-3 | **Guest worlds are kept.** The game asks the browser to keep its storage. It has a home-screen icon and app file. Guests are warned from Age 2. | Claude | Small | done: guests are told from Age 2, every 3 days, that the world is only on this device, with a Sign in button |
| LAUNCH-9 | **Links look finished.** Own tab title, description, share picture and icon. The domain is still to buy. | Claude, owner buy the domain | Small | partly done; the name stays **Duilt** (owner, 26 December: "Let's keep Duilt, and remove Duild from the game"). "Duild" is left only in the address duild-seven.vercel.app. Once the owner has added the new address in Vercel: `index.html` (og:url, og:image), `public/robots.txt`, `public/sitemap.xml`, and the trusted address and webhook in Neon Auth (owner's yes). The owner bought **duilt.pt** on 26 December, so that is the main address. **Guest worlds** can move: a note at the old address opens the new one and hands them over, or saves them as a file (`src/storage/MoveWorlds.js`). It is switched off: turn `MOVED` on there once duilt.pt opens the game and signs players in. The address there must be the one Vercel does not redirect (duilt.pt, not www) |
| LAUNCH-11 | **Fonts ship with the game.** Google no longer receives player addresses. | Claude | Small | done |
| LAUNCH-12 | **Three protective page headers.** Content type, referrer and permissions. | Claude | Small | done |
| LAUNCH-13 | **The workshop switch is hidden.** Players no longer see "Show the workshop tools". Opening the page with ?workshop still shows it. | Claude | Small | done |
| LAUNCH-14 | **The wiki tells the truth.** Food values, leaving villagers, and the goals of Ages 6 and 8. The food table is now built from the game data. | Claude | Small | done |

### Stage B: The first five minutes

A new player always knows the next step.

| ID | Task | Who | Size | Status |
|---|---|---|---|---|
| LAUNCH-1 | **A goal line on the play screen.** One line such as "Cut 5 logs: 2 of 5". A tap opens Goals. | Claude | Medium | done |
| LAUNCH-15 | **Five first-day prompts.** Move, hold to break, open the bench, build shelter, sleep. Each leaves once done. | Claude | Medium | done |
| LAUNCH-16 | **"Too far, step closer".** A message when the target is out of reach. | Claude | Small | done |
| LAUNCH-17 | **A bench list that helps.** What you can make now comes first. The double Stone and Bucket entries get clear names. | Claude | Small | done |
| LAUNCH-18 | **A better title scene.** A finished town or the sky city behind the menu. | Claude | Medium | done |

### Stage C: Sign-in and saves

No world is lost and nobody is signed out.

| ID | Task | Who | Size | Status |
|---|---|---|---|---|
| LAUNCH-2 | **iPhone keeps the sign-in.** Sign-in runs through the game's own address. Same as PLAY-1. | Claude, owner test on your iPhone | Medium | done: `api/neon-auth.js` passes sign-in on, checked on the live site; everyone signs in once more. The owner confirms on the iPhone after a week |
| LAUNCH-4 | **Two devices cannot overwrite each other.** Checked saves and write limits, migration 0006. Same as TECH-1 and ACCT-14. | Owner approve, Claude applies | Medium | done: live since 25 December 2026. Five faults were fixed first; one also kept worlds made without an account from moving to it at sign-in |
| LAUNCH-10 | **Newer sign-in library.** Neon library 0.7 to 0.9, then every sign-in path retested. | Claude | Medium | done: Neon library 0.9; every sign-in path retested against a stand-in server |
| LAUNCH-19 | **Player names are filtered.** A blocked-word list, checked when a name is saved. | Claude | Small | done: in the game (`src/net/nameWords.js`) and in the database (migration 0011, live since 25 December 2026) |
| LAUNCH-20 | **Test addresses switched off.** The live sign-in stops accepting localhost. Same as ACCT-8. | Owner approve, Claude applies | Small | waiting on the owner |

### Stage D: See problems, earn trust

Faults reach us, and the legal pages exist.

| ID | Task | Who | Size | Status |
|---|---|---|---|---|
| LAUNCH-6 | **Crash and speed reports.** Anonymous crash, frame rate and Age-reached counts. | Claude | Medium | done (#486), and migration 0012 is live since 25 December 2026: a test count from the live site arrived |
| LAUNCH-7 | **Privacy page, terms and age check.** Same as ACCT-6. The reports in LAUNCH-6 are described there. | Claude drafts, owner approve | Medium | drafted (#485): waits on the owner for a name, a country, a contact email and a yes |
| LAUNCH-21 | **Browser tests by themselves.** All 53 files run on GitHub. Tests older than the current game are updated. | Claude | Medium | done: `.github/workflows/browser-tests.yml`, Sundays 02:43 UTC, eight parts (nightly until 25 December: the owner wants the repository private, which has 2,000 free minutes a month); also on a pull request that changes a browser test |
| LAUNCH-22 | **Numbers from a real phone.** Speed, heat and memory on your iPhone. Same as TECH-18. | Owner, ten minutes | Small | waiting on the owner |

**After stage D: closed test with 20 to 50 people.**

### Stage E: Load and cost

The game stays up when people come.

| ID | Task | Who | Size | Status |
|---|---|---|---|---|
| LAUNCH-8 | **Plans that do not pause.** Paid database plan, a spending alert, and longer history for repairs. | Owner pay, Claude tunes | Small | waiting on the owner |
| LAUNCH-23 | **Smaller first download.** War, sky city and mini games load when needed. They now share one 2.37 MB file. | Claude | Large | done (#488): 754 to 718 KB packed on a first visit, 571 KB after an update |
| LAUNCH-24 | **Fewer pieces in far forest.** 809 pieces a frame on desktop. Join far land after the phone numbers of LAUNCH-22. | Claude | Medium | to do |
| LAUNCH-25 | **A crash loses one minute.** Changed blocks are kept on the device each minute. Today it is 5 minutes. | Claude | Medium | done (#487): a safety copy each minute |
| LAUNCH-26 | **Deleted worlds are removed.** 29 deleted worlds still hold their data. Remove them after 30 days. | Owner approve, Claude applies | Small | waiting on the owner |

### Stage F: The story

Every text agrees, and both paths end well.

| ID | Task | Who | Size | Status |
|---|---|---|---|---|
| LAUNCH-27 | **One fall from the sky.** The opening and Age 1 tell the same story. | Claude | Small | done (#489) |
| LAUNCH-28 | **No dead route.** The text for reaching the war without a ring goes, because Age 7 needs one. | Claude | Small | done (#489) |
| LAUNCH-29 | **The light path answers the sky.** A last meeting with the Sky King. | Claude | Medium | done: half a game day after the war he comes down to your land. Take your place back (the island is yours to build on) or stay (sky marble and lanterns). Owner, 26 December: "Yes to all of them" |
| LAUNCH-30 | **Age 11 fits the good side.** Rescue, trade or return in place of a raid. | Claude | Medium | done: Age 11 is "Rescue" on the Sky path. Free three captives from a Stone fort, take a stolen heirloom home. Raids still count, so older worlds keep their progress |
| LAUNCH-31 | **A second way to win on the light path.** Peace or a siege beside the ten rounds. | Claude | Large | done: three captives freed, then 60 gold to the Stone King, 4 less for each round beaten. Peace counts as winning the war |
| LAUNCH-32 | **Sides named after sky and stone.** White as good and dark as evil go from the texts. | Claude | Small | done: Sky Ring and Stone Ring, sky god and stone god, Sky and Stone Sanctuary, Sky path and Stone path. Saved worlds keep the old ids |

### Stage G: Fights and balance

Fights need skill, and no building pays 8 times another.

| ID | Task | Who | Size | Status |
|---|---|---|---|---|
| LAUNCH-33 | **Tavern and Town Hall pay alike.** 80 coins a day against 9.6 today. | Claude | Small | done (#489): 72 coins a day against 100 at the first level, 282 against 300 at the last |
| LAUNCH-34 | **Devotion without repeats.** Prayer games and quests give more of the 63 devotion. | Claude | Small | done (#489): 25 of the 63 from quests, and half as much again for a prayer with no wrong candle |
| LAUNCH-35 | **A sidestep in fights.** Short, with a cooldown. | Claude | Medium | done (#491): a quick tap of Sneak in a fight |
| LAUNCH-36 | **Calm, Normal and Hard.** For hunger and raids. | Claude | Medium | done (#491): picked with the name, changed in Menu, World |
| LAUNCH-37 | **The war keeps growing.** Ten rounds stop at 20 attackers today. | Claude | Medium | done (#490): a war horn calls round 11 and on, up to 36 attackers |
| LAUNCH-38 | **Battle mode ends.** A last round and a result screen. | Claude | Medium | done (#490): all three cities taken, one last battle, a result screen; the world goes on |

### Stage H: Life inside the border

The long middle gets surprises.

| ID | Task | Who | Size | Status |
|---|---|---|---|---|
| LAUNCH-39 | **One event in each Age.** A visitor, a storm or a feast. | Claude | Medium | done (#492): Ages 2 to 9, two storms with rain, four visitors and two feasts |
| LAUNCH-40 | **A first look outside.** Owner, 29 December: "Ok let's go" to a view from a watchtower at Age 4. The Lookout is a tower 14 blocks to its floor, with a Spyglass (4 planks, 2 glass) on top. Through it the cities, camps and ruins past the border shine through the trees, each with its name and distance. A second on one puts it on the map, not counted as found. The Camp Lookout's stair stopped at 6 blocks of 9 and now goes all the way up. | Medium | done in the PR that adds this line |

**After stage H: open beta.**

### Stage I: Playing together

A friend joins from anywhere.

| ID | Task | Who | Size | Status |
|---|---|---|---|---|
| LAUNCH-41 | **A six-letter room code.** Works across networks through a relay service. | Claude, owner pay for the relay | Large | parked, see MP-1 to MP-5 |
| LAUNCH-42 | **Guests share the world.** Chests, villagers and fights. | Claude | Large | parked, see MP-1 to MP-5 |

### Stage J: Reach

More people can find and play it.

| ID | Task | Who | Size | Status |
|---|---|---|---|---|
| LAUNCH-43 | **Text size, colour-blind mode, zoom in menus.**  | Claude | Medium | done (#493): Settings, Reading & colours; three text sizes, blue and orange signals, two-finger zoom up to 2× |
| LAUNCH-44 | **Gamepad.**  | Claude | Medium | done (#495): play, menus and mini games by controller; its file is only downloaded when one is connected |
| LAUNCH-45 | **Portuguese and Spanish.** All texts move to one file first. | Claude, owner read them | Large | done, the owner still to read them: 5,423 texts in `src/lang/words.tsv`, European Portuguese and Spanish side by side. The language is picked on the main menu only (owner, 27 December), and the page loads again in it. The Showcase, a workshop tool, stays English |
| LAUNCH-46 | **A book of tales and secrets.** Shows found and missing pages of 23 tales and 9 secrets. | Claude | Medium | done (#494): the Lore tab lists all 23 tales, heard or with a hint; secrets count how far they are |
| LAUNCH-47 | **Trailer and store pictures.** 30 seconds: axe, town, war, sky city. | Claude, owner approve | Medium | made: `node tools/trailer.mjs --out DIR` films it in the game and joins it, with nine store pictures. The owner approved it on 25 December, without the word "Free"; the name on the end card stays |
| LAUNCH-48 | **Portal build.** For Poki and CrazyGames, without sign-in. | Claude | Medium | built (#496): `npm run build:portal`; the owner opens the developer accounts (docs/portals.md) |
| LAUNCH-49 | **Age rating forms.** Dice, beer and fighting are declared. | Owner, Claude prepares | Small | waiting on the owner |
| LAUNCH-50 | **Name check.** A trademark search for "Duilt". | Owner | Small | waiting on the owner |

**After stage J: public launch.**

## The old planning docs (history)

Moved to `docs/history/`. They're the record of what was asked and how it
was done; nothing in them is open that isn't listed above.

| Doc | What it holds |
|---|---|
| `claude-tasks.md` | The October batch, item by item, with what was done. |
| `cline-tasks.md` | Cline's briefs as first written (now section 12 here). |
| `status-and-testing.md` | Everything asked since batch 4, and the full testing list. |
| `backlog-batch-2.md`, `-3.md`, `-4.md` | The second, third and fourth batches, all done except what's in section 5. |
| `plan-look-and-sound.md` | The look and sound revamp. |
| `plan-phase7-lore.md` | The story, both paths: done. |
| `plan-playtest-improvements.md` | P1 to P9 from the first playtest: done. |
| `next-session.md` | Notes from the phase 6 and 7 work: done. |
| `analysis-scaling.md` | The code, speed, safety and scaling review of 6 October (section 11). |
| `analysis-accounts.md` | Accounts and sign-in for a public launch, 17 November (section 13). |
| `plan-visuals-and-caves.md` | ChatGPT's plan and notes for the caves, stone, leaves and villagers (#230). |
| `plan-world-scale-and-villagers.md` | ChatGPT's plan for the bigger mountains, plains, giant trees and villagers' walking (#231). |

---
- PLANKS-1 (done, with WORK-4): the craft batch button reads "×8 · makes 16". A log is 2 planks at the workbench, 3 at the planing bench. The old "×8" read as 8 planks per log.
- HOTBAR-1 (done, #424): the hotbar selection follows the slot, not the item. Mining into an empty selected slot keeps that slot. A spent axe or pickaxe moves to the nearest tool of the same kind, else stays as bare hands. See `src/ui/hotbarSelection.js`.
- MODELS-1 (in review): cows and other mobs showed as boxes on an iPhone. `loadModels` fetched all 80 .glb files at once and never retried a failure. Now at most 6 load at a time (animals, then people, then bosses and vehicles), each fetch or parse retries 4 times (1, 3, 8, 20 s), and views pick a late model up on their next frame. See `src/render/Models.js`, `tests/models-retry.test.mjs`.
| DESIGN-STORE-1 | Storehouse blueprint without red mushroom caps (owner: "Remove the red cap from storehouse too"). Red mushrooms grow in only some forests. | Small | done (#442) |
| UX-COHERE-1 | **Every building panel and mini game reads the same.** Owner: "all pop ups of buildings, all mini games, need to be coherent and informative." Mini games done in MINI-11 to MINI-19. Pop-up text of all 33 buildings checked on 24 December: ten buildings said "Makes nothing" and now say what they do, one worker line covers each of nine states, the next level says what it gives, buildings with no mini game say so. Words in `src/config/buildingWords.js`, test `tests/building-words.test.mjs`. | Claude | done |
| ORDERS-1 | **Soldier orders are back at the barracks.** `DuiltUI` had two methods named `ordersHtml`, so since #359 a barracks with soldiers showed the market's sell orders and Follow, Patrol and the rest could not be reached. The market one is now `sellOrdersHtml`, and a test refuses two methods of one name in that class. | Claude | done |
| UI-PHONE-0 | **Bag: a stray tap destroys a stack.** The red x on a bag slot is 18x18 px, sits on the corner of the slot you tap to lift, and throws the whole stack away with no question. The storehouse asks "They're gone for good" first. Proposed: ask in the bag too, and move the x off the slot to the item's own card. Done: asks before a stack goes, and the button moved to the item's own card. | Claude | done |
| UI-PHONE-1 | **Phone screen: keep every control clear of the notch and make small words readable.** Proposed 23 December from pictures at 390x844 and 844x390. On the Home Screen install the level bar and the gear sit 12 px from the top, under the 59 px status bar. In landscape More, Jump, Sneak and the gear sit under the notch side. Words on Jump, Sneak, More and the More tray are 8.5 px in portrait and 7 px in landscape (Apple's minimum is 11 pt). The gear is 36x36 and panel Close is 30x30 (Apple's normal size is 44x44). Done: every control uses the safe-area insets, HUD words are 11 px or more, gear and Close are 44 px. | Claude | done |
| UI-PHONE-2 | **Buildings panel and Bench: far less scrolling.** Buildings in Creative is 1,638 words and about 14 phone screens, Bench about 9. Proposed: closed rows (picture, name, one line, ready or missing count) that open on a tap, ready ones first, with filter chips. Done: closed rows with All, Ready and Built chips. Buildings went from 10,349 to 2,870 px, Bench from 6,247 to 3,612 px. | Claude | done |
| UI-PHONE-3 | **Context button and one style.** Proposed: one button above Jump that shows only when it can do something (Talk, Open, Hand in, Eat), all nine hotbar slots visible in portrait, the More tray in the same parchment and wood as the panels, touch words in place of "Scroll" and "Mouse speed", and stronger text colours ("Needs 2 more oak log" has a contrast of 1.5, grey buttons 3.1, the minimum is 4.5). Done: button above Jump, nine slots visible, tray in paper and wood, touch words, darker colours. Lower and Taller buttons set the claim height. | Claude | done |
| UI-PHONE-4 | **Let the player set the controls.** Proposed: button size, see-through level, left-handed swap and vibration on break and hit. Done: button size and see-through level. The left-handed swap existed already. No vibration, because Safari on iPhone has no vibration API. | Claude | done |
| UI-PHONE-5 | **Building pictures.** Owner, 24 December: "This icons for the buildings are off brand. Can we use pixelated 3d small versions of the buildings?" Done: `src/ui/buildingArt.js` draws all 33 buildings at 52x52 from the blocks of their own ready-made design, on phone and desktop. | Claude | done |
| DESIGN-MUSH-1 | No mushrooms in any building blueprint (owner: "Take mushrooms from all buildings"). The Market stalls get plank awnings and its two mushroom lamps become wooden lamp posts with lanterns. A test checks all 33 designs. | Small | done (#444) |
| WIZ-7 | **Wizard experience.** The first talk gives the wand once (bag, else a storehouse, else owed to the next talk; old saves that never got one get it too). Quest 1 no longer gives a second wand. A spare wand (2 planks, 1 amethyst, Age 3) is in the Workbench list once the hut is valid. A Talk button shows while you face anyone who talks. Hand in is aria-disabled until done, and a tap or hover says "Not done yet" and what is missing. | Any agent | done (#449) |
| WIZ-9 | **Amethyst in the ground, wand without it.** Owner: amethyst cannot be found. The spare wand is now 2 planks, 1 string, 2 leaves (Age 3, wizard's hut, no amethyst). Amethyst (block 18) generates in clusters of 2 to 5 in rock at height 32 to 59, seed chance 0.0008 per rock block (about 0.25% of the band; rarer than iron, commoner than diamond). A pickaxe digs it fast and it drops the amethyst item. New chunks only, saved chunks keep their rock. See `src/world/ChunkGen.js`, `tests/amethyst.test.mjs`. | Any agent | done (#451) |
- POT-9 (in review): Plant Pot (owner: "the stem starts on top of the block"). The vase keeps its size (0.64 high). The plant is drawn 0.38 lower, so its stem starts in the soil. A pot needs 2 blocks of height: placing one under a solid block is refused, and so is any block but a fruit seed in the cell above a pot. Looking at the pot or any cell of the plant gives one message: name, stage, fruit days or "hit it to pick". Saves are unchanged (records and block ids as before).
| DESIGN-MUSH-1 | No mushrooms in any building blueprint (owner: "Take mushrooms from all buildings"). The Market stalls get plank awnings and its two mushroom lamps become wooden lamp posts with lanterns. A test checks all 33 designs. | Small | done (#444) |
| WIZ-8 | **Wand for old saves.** Owner finished quest 1 and never got a wand. Saves from before WIZ-7 were assumed to have one once past quest 1. Now the next talk checks the bag, storehouses and chests, and gives the wand if none is found. Once only. | Small | done (#450) |
| POT-10 | **Potted fruit plants in 6 stages.** Owner: no fruit came, and a hit broke the whole tree. Cause: the old plant needed 5 free blocks (pot + 4), so indoors it stayed young and never bore; and a hit on its lowest cell or on the pot broke all of it. Now 6 stages; from stage 2 a tap (or Place) on the plant or its pot picks 1, 1-2, 2, 3, 4 fruit at stages 2 to 6, nothing breaks, fruit regrows in 6 game hours ("fruit in N h" in the look-at line). Only an axe on the plant digs it up (seed back). Vines and the apple tree fill 2 cells from stage 4 (stage 3 at most with 1 cell of room); the raspberry stays in 1. New looks: a twisting grape vine with big 3-lobed leaves and bunches, a thin passion fruit vine with small 3-lobed leaves, flowers and round fruit, a low wide raspberry bush. Old saves: the age gives the stage, old blocks (580 to 615) turn into the new ones, a 1-2 day regrow is cut to 6 h. | Any agent | done (#455) |
| WIZ-10 | **Spores from the wizard.** Owner: mushrooms should be easy to get. The wizard sells Red and Lilac Mushroom Spores (2 for 12 coins) and Pale (2 for 8). New hand recipes, Age 2: 1 wood + 1 spores makes 1 mushy log of that kind. The 4 wood + 2 mushrooms recipes stay. Items `spores_red`, `spores_lilac`, `spores_pale`; see `src/config/magic.js`, `tests/magic.test.mjs`. | Any agent | done (#454) |
| WIZ-8 | **Wand for old saves.** Owner finished quest 1 and never got a wand. Saves from before WIZ-7 were assumed to have one once past quest 1. Now the next talk checks the bag, storehouses and chests, and gives the wand if none is found. Once only. | Small | done (#450) |
| BENCH-2 | **Cancel at the Carpenter's Table.** The Back button is now Cancel and works until the piece is done; after the saw the planks go back to the bag, else a storehouse. Owner: "I want to have a cancel". | Small | done (#453) |
| PLAY-FULL-1 | **Play the whole game, Age 1 to 12 and after, and film it.** Owner, 27 December: "Yeah do it, play the whole game, post age 12 too." Two worlds, Sky and Stone, on a phone-sized screen, still going. First batch of 16 fixes: Break and Place work under water; worlds start by a pool you can walk into; a swimmer climbs a 1 block bank; the first kiln asks for no bricks; oven and crucible fit into a locked building; no second price when a building stands; an Age moves on at once; a plan is judged before it is paid for; the world waits behind a question; a war round ends when attackers are held by a stream, a ram by water or in the middle of a village; the goal line asks for a Work Hall; an event you cannot pay for waits; unhappy villagers, soldiers and warriors answer when talked to; the foundry comes first in Age 5; and three more (#505). Second batch: a dragon's egg can be taken from its nest outside your land; the first Battle army is a small one; a rival city can be taken (two of its guards stood inside lamp posts, where nobody could reach them); the god is named as the tales name him. Third batch: the ending is told once (it came back at every load of a finished world), and the god's cube is whole when you come in (blue sky stood behind the god). A rival city's soldier no longer reads "round 0 of 10". Everything after Age 12 and a whole Battle world, three cities and the last battle, played to the end. | Claude | done (#505, #507), third batch in review |
| PAST-1 | **A camp in the Past, catching dinosaurs, amber.** Owner, 28 December: "In the past and future we are missing stuff to do ... catching dinosaurs and building something there like a small settlement", then "how do u get amber". 24 blocks each way from the machine are yours. Three buildings stand only there: Camp Hut (you wake in it), Dinosaur Pen (the first two dig up 1 amber each every 20 minutes, 12 a real day), Camp Lookout (raptors keep out, amber on the map). Rope: pull while it is calm, ease off while it bucks, then lead it through the gates. Amber sits in 1 jungle trunk in 9 and needs an axe. The machine now stands on flat ground by the jungle in new visits. | Large | done (#509) |
| PAST-2 | **Things to bring home from the Future.** Owner, 28 December: "bring some cool tech to the present, like teletransport, or potions both". Iris keeps a stall on the plaza and takes amber: Teleport Pad 6, Recall 2, Slow Time 3, Shrink 2. Two pads join, across the Past and the Future too; one second on a pad and you are through. Recall takes you home at once, Slow Time runs the world at 0.35 for 45 s, Shrink halves you for 90 s. The Future's people are now there after a reload as well. | Large | done (#510) |
| SKY-ARRIVE | **The Sky King's arrival looks plain.** Owner: "How does the sky king come down?" He comes down on a white and gold cloud in a column of gold light; both go once he has landed, and come back when he leaves. | Small | done (#510) |
| PLAY-FULL-2 | **Play Age 1 to 12 with nothing handed over.** Owner, 28 December: the first full play was given 330 batches of materials by its script, "that's not good". A new world from zero, every building game played by hand, villagers sent to work. Result wanted: what runs short in each Age. Result: Age 12 finished at played minute 985, nothing handed over, 1 death. Minutes per Age: 3, 37, 30, 37, 94, 74, 150, 248 (about 130 lost to a mistake of the test player), 76, 114, 22, 102. Short: stone in Age 2 (19 min for 140), wool in Age 5 (26 min for 3, fixed by PLAY-28), sunstone in Age 7 (44 min for 3), fireflies in Age 8 (night only), iron in Age 10 (the war broke the foundry, PLAY-30), 2 rubies for the time machine in Age 12 (bought in a city, 60 coins). | Large | done |
| PLAY-28 | **No wild animals ever came to your own land.** Found by PLAY-FULL-2: 26 minutes for 3 wool in Age 5. Herds never arrived inside the border, and by Age 6 the border is 95 blocks out while animals come at most 60 from you. They now keep 12 blocks from your buildings instead. | Small | done (#512) |
| PLAY-29 | **Seeds in the hand did not lead animals into a pen.** The pen says "with carrots or seeds in your hand". The hotbar holds a seed as the block it plants, so the check for a lure never saw it. Carrots and fruit already worked. | Small | done (#512) |
| PLAY-30 | **Repair what an attack broke.** Found by PLAY-FULL-2: war stones knocked 6 blocks out of the foundry and 13 out of the university. Both stopped, nothing said so, the pop-up blamed the furnace chamber, and the building was still locked, so a block could not be put back. Now a message names the building when it stops and again after the attack, each building remembers the blocks it lost, and its pop-up has a Repair button that takes those blocks from the bag, then the storehouses. Damage from before this change is not remembered. | Medium | done in the PR that adds this line |
| PLAY-31 | **Fewer diamonds from a full mine.** Owner, 29 December: "It should not give so many diamonds tho, we need to shorten that up a bit." A villager no longer makes more diamonds: 2 a round with full Foraging, before 5. Sunstone stays on the mine's last level and unchanged ("It takes time to get stuff but thats the point of the game"). | Small | done in the PR that adds this line |
| PLAY-FULL-3 | **Play Ages 1 to 12 again, after the mid and end game work.** Owner, 1 January: "Go" to a full playthrough with nothing handed over, and fixing what drags. New world on main as of #544, Sky path. Result: Age 12 finished at played minute 731 (985 before). Minutes per Age: 1, 25, 39, 35, 46, 67, 100, 45, 84, 201, 53, 37. Age 10 is the longest: ten war rounds, three of them round 10 lost. Found and fixed: PLAY-32 to 40. Seen and left alone: the mine goes from iron to the Diamond Seam for 36 planks; a fall to your death during a war round loses the round; each Stone fort fell in under a minute with 12 soldiers; the stone god fell in 140 seconds of fighting to an iron sword. | Large | done |
| PLAY-32 | **Sand under water can be dug, and turf becomes dirt.** All the sand near the start lay under one block of water, and Break did nothing there. Still water stays unbreakable. Ten grass turf had no use: now a recipe. | Small | done in the PR that adds this line |
| PLAY-33 | **Craft messages name what is wrong.** "Craft what's missing" blamed the bag for a missing station, and a full bag was called a missing item. White and dark logs make planks. Menus and toasts fit a phone held sideways. | Small | done in the PR that adds this line |
| PLAY-34 | **A quest that is ready says so.** Six quests waited up to 200 minutes to be handed in. | Small | done in the PR that adds this line |
| PLAY-35 | **The goal line asks for a sword before the first bandit night.** Empty hands lost three times in two minutes. | Small | done in the PR that adds this line |
| PLAY-36 | **The collection book counts what you make and what you store.** Things made and used within a second were missed, and so was everything in storehouses. | Small | done in the PR that adds this line |
| PLAY-37 | **A swimmer can climb out of the water at a cliff.** On one cliff coast 58% of the shore was over 150 blocks of swimming from a way out. Swim at the rock and you go up at 1.6 blocks a second. From dry ground the Climbing Claws are still needed. Worlds keep their land. | Medium | done in the PR that adds this line |
| PLAY-38 | **"I am stuck", in Menu, World details.** Nothing can be dug outside the border, so a crack in a lake bank held the player for good. Off your land the button gives the direction of the way out, or puts you on the nearest open ground when there is none. | Medium | done in the PR that adds this line |
| PLAY-39 | **The egg says how long it takes.** The last goal is a wait of 30 minutes, and nothing showed how long was left. The goal line counts it down. | Small | done in the PR that adds this line |
| PLAY-40 | **The last page tells the end of the game.** It repeated the end of the war and said nothing was left to unlock. It now names the god, the dinosaur and the days, and lists what is left: floors under the library, the Future, the book, the war horn. Messengers stop talking of the Stone army's forges once the war is won. | Small | done in the PR that adds this line |
| PLAY-FULL-4 | **Play the Stone path, from the ring to the end of Age 12.** Owner, 2 January: "Yes". Same world as PLAY-FULL-3 up to the ring, then the Stone Ring, nothing handed over. Result: Age 12 finished at played minute 645 (731 on the Sky path). Minutes per Age from Age 8: 49, 118, 74, 52, 34. About 80 of them were the test player's own mistakes (47 stuck in Age 9, 14 lost in the city, 20 in a sea cave). The last 30 are the wait for the egg. Found and fixed: PLAY-41 to 51. Seen and left alone: fort captains fall in seconds to a full squad (the owner decides whether to make them harder); many crops go bad in a full granary. | Large | done |
| PLAY-41 | **Water poured on lava makes Obsidian.** The Stone Ring needs 4 Obsidian, and no land had any that could be dug. One bucket turns up to 9 blocks. | Small | done in the PR that adds this line |
| PLAY-42 | **Ages 8 to 11 speak to the Stone path.** Their introductions told the Sky path's story. Each has its own words now, and Age 11 asks for forts won back for the Stone King. | Small | done in the PR that adds this line |
| PLAY-43 | **A war round goes on past your first defeat in it.** A fall, lava or hunger no longer loses the round at all. The notice before a round gives the real wait, about 2 minutes. | Small | done in the PR that adds this line |
| PLAY-44 | **The oath says where to send the army.** On the Stone path it left the next step unsaid. | Small | done in the PR that adds this line |
| PLAY-45 | **No tree grows into the Sky Kingdom's anchor towers.** One tower in four had leaves over its stair and lift, and nobody can break them there. | Small | done in the PR that adds this line |
| PLAY-46 | **A world saved at the Sky Kingdom opens with its island and towers.** Both were missing after loading, and you fell through the palace floor. | Small | done in the PR that adds this line |
| PLAY-47 | **The Sky King fights.** Your army killed him in 3 seconds. He rises from his throne with his own health bar, three stages and the gods' attacks. The doors shut, the army waits outside, and one fall to him does not lose the attack. The fight took the test player 58 seconds. | Medium | done in the PR that adds this line |
| PLAY-48 | **A road on the map between home and the Sky Kingdom.** The walk home is 4800 blocks, 18 minutes. The map has "Go home" while the army waits at the camp, and both ways once the island is yours. | Small | done in the PR that adds this line |
| PLAY-49 | **The King's warriors come to a fort's siege.** On the Stone path the army is warriors, and the horn counted only soldiers from the Military base. Twelve of them answer it now. | Small | done in the PR that adds this line |
| PLAY-50 | **Each fort's teleport pad waits for your home.** The second fort's pad joined the first fort's, and the one in the bag, meant for home, joined nothing. A stranger's chest now says it is not yours before you take from it. | Small | done in the PR that adds this line |
| PLAY-51 | **What you lost in the god's cube is easy to find.** The message gave the numbers of a place beyond the world. It now says the chest waits beside the way in. | Small | done in the PR that adds this line |

### The underground (29 December)

Owner: "in the middle we need stuff to make players move", "we need cave generation. And I mean caves that give megalophobia". The plan is in the "Duilt underground plan" artifact, the short design in `docs/superpowers/specs/2026-12-29-underground-design.md`. Owner, 29 December: "I like the plan, but goblin town should be more like integrated in the walls of the caverns". The three open decisions were taken as recommended.

| ID | Task | Size | Status |
|---|---|---|---|
| UNDER-1 | **Huge caves.** "30 blocks below the minimum point of top soil contacting air, we should start seeing caves that are like natural tunes, with big galleries full of ores". Galleries 40 to 55 high and 80 to 150 long under every world, one right under the start, joined by tunnels you can walk. Pillars, ledges, black lakes, lava, ore bands, glowing lichen. Dark with a haze, a small light of your own, more with a torch in hand. Echo, low wind. A warning when you dig over a drop. New worlds have them. An old world is left as it is (owner, 29 December: "they should not need them"), and can open them from Menu, World, keeping everything dug or built. Still wanted: the owner's eye on them, and frame rate on an iPhone. | Large | done in the PR that adds this line |
| UNDER-2 | **The library under 0, 0.** "This structure should be super super low". Ballroom, hallway, library of two floors, and a room of four chests behind a shelf that sinks into the floor. It stands on an island in the lake of the gallery under the start. A broken stair climbs from it to a small room over the cave's roof. | Large | done in the PR that adds this line |
| UNDER-3 | **Tablets.** "Tablets are a new thing that should be found with messages from the past." One is a time traveller's, and tells that the past and the future have things to do. Nine stand under the land: the traveller's in the library, and one in each of the eight galleries round it. The Lore tab keeps the ones you read. Three more come with the goblin town, the vault and the drill. | Medium | done in the PR that adds this line |
| UNDER-4 | **Secret door, moving blocks, Zing.** "I think we need some kind of mechanic that allows moving blocks". Old Seeds give Zing, "a purple round fruit with two leaves, like a plum but more oval, and like indigo purple". A hoe and basic armour in the chests. | Medium | done in the PR that brought the library |
| UNDER-5 | **Abandoned mines** in the caves. A jetty, a timbered tunnel of 34 blocks, three side tunnels ending in ore, and a miners' room. The gallery under the start always has one; its last chest holds the goblins' lost ledger. | Medium | done in the PR that adds this line |
| UNDER-6 | **Goblin towns.** Owner, 29 December: "goblin town should be more like integrated in the walls of the caverns": cut into the cliff, about six floors of rooms in the rock, no house on the floor. "The little people are miners that live in caves", with "big bunkers full of bricks, and gold iron and diamond blocks", drawn with small cubes. Our own design, no film likeness. A furniture set "that can only be made at home when the user finds one of this towns". | Large | done in the PR that adds this line |
| UNDER-7 | **Vault, key and mining machine.** The goblins hold the keys. "vaults are super OP loot structures". The machine digs 5x5, 7x7 or 10x10 tunnels, stores what it digs, and "should stop when reaches any structure too". The first drill stands in the first vault. Owner, 29 December: "I think vaults are post borders open": the first vault now lies 168 blocks out or more, past Age 9's border, so it opens from Age 10. A world where a key was already cut keeps its vault. 2 of 300 lands tried have no goblin town in the first gallery, and so no first vault. | Large | done in the PR that adds this line |
| UNDER-8 | **Tremors.** Proposal: a cave wall cracks for a few minutes and shows a rich seam. | Medium | done in the PR that adds this line |
| FIGHT-1 | **Fights like Hytale's.** Owner, 29 December: "we should bring hytale like fights to duilt". A chain of blows by weapon, a held blow that charges, a guard with a shield and a parry, stamina, one special move a weapon, and foes whose swing can be seen coming. | Large | done (#516) |
| FIGHT-2 | **Play a war round on an iPhone** with the new fights, and tune `src/config/fighting.js` from what it feels like. | Small | waiting on the owner |
| WATER-1 | **Water that looks like the rest of the world.** Owner, 29 December: "Water does not look good overall", "when there's a corner block, like it downs one block the water should be flowing". Drawn in the pixels of the ground, pale over a shallow bed and dark over a deep one, white at its shores, with streaks down a fall and a blue haze under water. A river fills its channel level, and runs over each step down. Water that falls into a lake no longer spreads out on top of it. Old worlds get the rivers where nobody dug or built. | Medium | done in the PR that adds this line |
| PACE-1 | **No building takes more than 15 minutes.** The full playthrough waited 36 minutes for a Town Hall and 46 for a Barracks. A big building now goes up in 15 minutes by itself, or about 10 with one builder, who puts several blocks in at a swing. Small buildings are as they were. | Small | done in the PR that adds this line |
| SKY-COW | **Sky Cows live in the sky, and give things of their own.** Owner, 29 December: "sky cows belong to sky city only", "this cows should give special items please". One cow in nine was drawn as one anywhere on the ground. | Medium | done (#517) |
| SKY-PLAINS | **Sky plains.** Owner, 29 December: "a new biome which is sky plains, which are sky rocks with a plains biome on top with cows". | Large | done (#517) |

### The new land (30 December)

Owner: "Rivers are not realistic at all, the scenario is beautiful, but I want something a bit more realistic, considering the game play needs like blocks and placement of things". "It should feel enchanted whimsical and magical. Think Iceland, New Zealand, United States parks but with a touch of Harry Potter or Willie wonka." The plan is in the "Duilt new land plan" artifact. Only new worlds get it: a world keeps the land it was made with (`land` in its save, `src/world/landform.js`). On 30 December the owner said "Yes to all three, start with the rivers": one wonder always near the start, Sugar Canyon mostly rock, steps 1 to 3 before the closed test.

| ID | Task | Size | Status |
|---|---|---|---|
| LAND-1 | **Rivers, valleys, coasts.** Rivers start in the hills, run down, join, get wider and end in a lake or the sea. A drop of 9 blocks or more is a waterfall. Each has a flat plain beside it. Beaches, sea cliffs and tablelands. The first plot lies along a river that never cuts it. On 300 worlds at least 53% of the land inside every border is flat, and every old place finds its site. Making land takes 9% less time than before. Not yet run on an iPhone. | Large | done (#526) |
| LAND-2 | **Big countries, and nature in detail.** Owner, 30 December: "not happy still. Let's think Portugal, Alentejo. Sintra, Minho, Algarve but bigger", "we need to add natural blocks and plants, to make it more realistic", and "You can keep the biomes we have just make them more detailed and beautiful, add the ones I mentioned". Seven countries 300 to 500 blocks wide stand round the start: Golden Plains, Misty Hills, Green Terraces and Ochre Coast, beside the woods, the desert and the marsh. 15 new blocks, 25 wild plants, 7 new shapes of tree, boulders, bushes, dunes, pools, sea caves. New worlds only (`land` 2). Not yet run on an iPhone. | Large | done (#527) |
| LAND-2B | **Buildings set into the land.** Owner, 30 December: "buildings should be more inserted in the landscape with paths and change in trees around". Every place out in the world has its own grounds: a worn path to its door, the ground eased up to its floor, and gardens, orchards, fields, stumps or avenues that fit who lives there and the country it stands in. | Large | done (#527) |
| LAND-2C | **The same for your own town:** worn paths between the player's buildings, and gardens round them. Owner, 30 December: "I don't think so, since users spawn in the wilderness". | Medium | dropped |
| LAND-3 | **Rainbow Spring and Mushroom Wood**, placed by rules, one of them always inside the Age 5 border. A geyser that throws you 20 blocks up, warm water that heals, red caps that bounce, puffballs with spores. | Medium | done (#528) |
| LAND-4 | **Sugar Canyon with the cocoa river, Organ Cliffs.** The canyon is mostly striped rock, with rock sugar as the surprise. | Medium | open, after the closed test |
| LAND-5 | **Upside Falls, Glass Lagoon, Lantern Lake, Walking Stones.** | Large | open, after the closed test |
| LAND-6 | **Mist, spray at the falls, reeds, flowers, birds.** | Medium | open, after the closed test |
| LAND-7 | **Land that makes its own wonders and places.** Owner, 30 December: "We should have natural world generation. That includes generation that makes those structures or similar. Pretty much as Minecraft does". From land 4 a Mushroom Wood is a biome that grows where a slow field and the country suit it, in any size. Every square of 288 blocks has a chance of hot springs: their size, colours, geysers (none to three) and small pools differ. Camps, ruins, temples, mines, monuments, tribes, cities, forts, nests, caravans and mossfolk are dealt by the square of 256 blocks to the countries that suit them, without end, and roads join each to its neighbours. Only the Stone Kingdom and the hermit are one to a world. The start is put where a spring or a wood already lies near. Worlds made before keep their land. | Large | done (#530, live 30 December). Not tested on an iPhone |

### The mid game (30 December)

Owner: "Next we should improve mid game, after end game then build multi player". Ages 6 and 7 unlock 0 recipes and 1 building today, and took 224 minutes in the last full playthrough. Design of the fishing: `docs/superpowers/specs/2026-12-30-fishing-design.md`.

| ID | Task | Size | Status |
|---|---|---|---|
| FISH-1 | **Fishing.** Owner: "it needs to be special, I would like something realistic while keeping the pixelated elements". Cast with a tap, hook with a tap, hold to reel and let go when it runs. 15 kinds by country, night and rain. Cooked fish and Fisherman's Stew. | Large | done: #532 |
| FISH-2 | **Bones, scales and glue, the fish book, the giants.** Owner: "can I use the bones of fish to make something, can I use fish glue". Bone meal, bone hook, better rod, 7 giants with wall trophies. | Large | done: #533 |
| FISH-3 | **Breath and the Deepwater Orb.** Owner: "some orb that allows me to dive without respiration issues". 30 seconds of breath, then health goes down. Pearls, clams, sunken chests and a drowned cellar under the library. | Large | done: #534 |
| UPDATE-1 | **The map would not open in an open game after an update.** Owner: "Map is not working I'm on creative". The files of the old version leave the server; an open game now fetches them early, and offers a reload when one is missing. | Small | done: PR #536 |
| MINI-PIXEL | **Pixel style for the mini games that look too realistic.** Owner: "we are lacking that in some mini games, that are too realistic". | Medium | done: PR #535 |
| AGE-6 | **Mine carts and a town fair.** Owner: "Then do 6 and 7 which o like them". A Winch digs a way down and lays the rails, a Mine Cart carries you or 27 slots. A Fairground with three games, a prize stall and fireworks every fourth day. | Large | done: PR #537 |
| AGE-7 | **Cave beasts that guard Sunstone.** Finding 3 Sunstone took 44 minutes in the last playthrough. Now a Sunback or a Nightback sleeps on 3 crystals in the great caves near home: steal softly or fight it. Its claws make Climbing Claws. | Large | done: PR #538 |
| AGE-8 | **A Tavern board** with small jobs and hunts each day. Three jobs hang in the tavern from Age 8, and one is always a wanted beast: six named animals, each found by its prints. Pay stops at 60 coins a real day. Each beast gives its head for the wall. 5 jobs give a dartboard, 12 give the Herd Horn. | Medium | done: PR #539 |
| AGE-9 | **One practice raid** before the wall falls. A horn at the barracks, gatehouse or watchtower calls the Straw Company: 4 fighters, 2 archers and a ram with wooden swords, from the Stone Kingdom's side. Nothing is taken, nobody dies, and every broken block goes back. Three marks each pay once, all three give the Straw Captain, and the report says what to mend. It is a goal of Age 9, in place of "Fifteen buildings standing". | Medium | done: PR #540 |

### The end game (31 December)

Owner: "Yes go", to three parts, the god fight first.

| ID | Task | Size | Status |
|---|---|---|---|
| END-1 | **The god fight in three stages.** The god had 600 health and one kind of blow. Now he has 900 in three parts, seven moves with a mark or a wind-up before each, and a floor of slabs that falls away as he is hurt. The stone god is stunned by a pillar, the sky god by his own ball of light. Beaten, you start again from the stage you had reached. | Large | done, #541 |
| LOOK-1 | **The people drawn again** (owner, 31 December: the stone god "looks weird", "check for others"). The two gods are figures of their own (`tools/mobs/gods.py`). 34 other people share a finer figure (`tools/mobs/folk.py`): kings, guards, soldiers, archers, bandits, traders. The wizard, the caravan and the mossfolk had no model and showed as plain boxes. Settlers and citizens are as they were. `tools/mobs/pack.py` packs every model: 93 take 3.0 MB, where 88 took 3.7 MB. | Medium | done, #541 |
| END-2 | **Sieges in Age 11.** A war horn at a Stone fort brings your 12 best soldiers and a ram. The gate, the yard and a captain follow. A fort you take stays yours, with your banner, a watch and a teleport pad. Each next fort is stronger, up to the fifth. Age 11 asks for two. Worlds that robbed a tribe or a fort before keep that goal. | Large | done, #542 |
| END-3 | **The floors under the library.** With the other god beaten, a well opens in the ballroom of the old library. Every floor has new rooms: fights, spikes, falling tiles, stones to stand on in order, a fire and sometimes a chest. The Hollow Captain, a cave beast or the Keeper waits in the last hall. Each floor is harder, and from the second on each has something different about it. A guardian leaves one of three runes to choose, 35 in all. Floors 3, 6 and 10 leave a thing for your house. If you fall you wake at the well with all you had. Worlds without the library go down from the Sanctuary. | Large | done, #543 |
| MP-1 to MP-5 | **Multiplayer worlds** (owner, 31 December: "creating a multiplayer world that allows to add friends to it"; friends can play without the maker: "Yes"). Design: [multiplayer](superpowers/specs/2026-12-31-multiplayer-design.md). It takes the place of LAUNCH-41 and LAUNCH-42. | Large | parked by the owner, 31 December: "let's park that for when we have the game finished". Design written, not approved |
