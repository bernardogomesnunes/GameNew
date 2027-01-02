import { CHUNK_SIZE } from '../world/World.js';
import { cubeSite, cubeDesign, slabCells, pillarCells, CUBE_SIZE, CUBE_FLOOR, CUBE_TALL } from '../world/godCube.js';
import { standsIn } from '../world/cubeFloor.js';
import { FALL, STAGES } from '../config/godFight.js';
import { WANDERERS } from '../config/wanderers.js';
import { CHEST } from '../config/blocks.js';
import { LOOT } from '../duilt/Loot.js';
import { lateFile, lateNow, offerReload } from './lateFiles.js';

/**
 * The god's cube (world/godCube.js) and the fight in it (END-1): getting in and
 * out, the blocks that go and come back, what is heard and felt, and the bar.
 * Every function runs with `this` set to the Game.
 */
const TIP_S = 12;
const TIPS = {
  dark_god: ['Stand in front of a pillar when he charges, then step aside', 'Leave the marks on the floor. Jump over the waves', 'Slabs fall and come back. Do not stand still'],
  white_god: ['Strike his ball of light and it flies back at him', 'Leave the marks on the floor. Jump over the waves', 'Slabs fall and come back. Do not stand still'],
};
const SAFE = 'Nothing hurts him now. Get to the middle of the floor', OPEN = 'He is stunned. Hit him!';

/**
 * Through your Sanctuary to the other god's cube, once the big wars are
 * won: the cube laid out far over the world, the god before his altar, and
 * you at its south wall. Beaten before, you find him at the stage you had
 * got him to, and the floor as it was then.
 */
export function enterCube() {
  const d = this.duilt;
  const refuse = d?.cubeRefuses();
  if (!d || refuse) return void this.ui?.toast({ kind: 'xp', title: 'The way is shut', body: refuse ?? '' });
  const files = lateNow('god');
  if (!files) {
    return lateFile('god').then(() => this.enterCube(), async () => {
      if (!await offerReload(this)) this.ui?.toast({ kind: 'xp', title: 'The way is shut', body: 'Check your connection and try again.' });
    });
  }
  const home = { x: d.territory.centreX, z: d.territory.centreZ };
  const site = cubeSite(this.world.gen, home);
  const god = d.otherGod, kind = `${god}_god`, stage = Math.min(STAGES - 1, d.cube.stage ?? 0);
  const plan = cubeDesign(god, { deep: site.deep, gone: (i) => !standsIn(i, stage) });
  const lay = (cells) => { for (const [x, y, z, id] of cells) this.world.setBlock(site.x + x, site.y + y, site.z + z, id, { byHand: false }); };
  empty(this.world, site);
  if (this.mobs) this.mobs.list = this.mobs.list.filter((m) => m.owned || m.x < site.x || m.x > site.x + CUBE_SIZE || m.z < site.z || m.z > site.z + CUBE_SIZE || m.y < site.y - site.deep);
  lay(plan.blocks);
  const abs = (p) => ({ x: site.x + p.x, y: site.y + p.y, z: site.z + p.z });
  // The stash, laid in once: the chest keeps what's left of it after.
  const stash = abs(plan.stash);
  if (!d.chestAt(stash.x, stash.y, stash.z, { create: false })) {
    const chest = d.chestAt(stash.x, stash.y, stash.z);
    chest.found = 'god_stash';
    if (!d.cube.stash) for (const [id, , lo] of LOOT.god_stash.items) chest.inventory.add(id, lo);
  }
  const brought = bringGraves(d, site);
  for (const at of brought) this.world.setBlock(at.x, at.y, at.z, CHEST);
  const lm = { kind: 'cube', x: site.x + CUBE_SIZE / 2, z: site.z + CUBE_SIZE / 2, y: site.y + 1, half: CUBE_SIZE / 2, leave: 400, spawns: plan.spawns.map(abs) };
  this.dropGod();
  this.wanderers.list = this.wanderers.list.filter((p) => p.landmark?.kind !== 'cube');
  const throne = abs(plan.throne);
  const fight = new files.GodFight({
    site, kind, stage, rand: this.wanderers.rand,
    hurt: (hits, how, from) => this.godHurts(hits, how, from),
    on: (what, data) => this.godDid(what, data),
    call: (n, most) => callHelpers(this, n, most),
    take: (i) => { lay(slabCells(god, i, true)); this.cube.dirty = true; this.godView?.slab(i, site); },
    put: (i) => { lay(slabCells(god, i)); this.cube.dirty = true; },
  });
  const godPerson = this.wanderers.person(kind, throne.x, throne.y, throne.z, { landmark: lm, home: { x: throne.x, z: throne.z }, angry: true, name: WANDERERS[kind].noun, facing: 0, fight, size: 1 });
  godPerson.hp = fight.high;
  this.wanderers.list.push(godPerson);
  this.cube = { lm, god: godPerson, stash, exit: abs(plan.exit), site, side: god, fight, lay, tip: 0, tipFor: TIP_S };
  this.godView = new files.GodView(this.scene);
  this.godBar ??= new files.GodBar({ root: this.uiRoot, stages: STAGES });
  if (!this.fightLooks) this.loadFightLooks();
  const p = this.player.position;
  d.cube.back = { x: p.x, y: p.y, z: p.z };
  d.cube.inside = true;
  d.cube.entered = true;
  const at = abs(plan.entry);
  this.player.teleport(at.x, at.y, at.z);
  this.player.yaw = 0;
  this.drawCube(site);
  this.tellMoment(god === 'dark' ? 'cube_dark' : 'cube_white');
  this.ui?.toast({ kind: 'story', title: god === 'dark' ? "The stone god's cube" : "The sky god's cube", body: 'Beat him — or take his stash from the altar and get back to the way out alive.', duration: 8000 });
  if (brought.length) this.ui?.toast({ kind: 'xp', title: 'What you were carrying is here', body: 'The chest stands beside the way out.' });
  this.editedAt = Date.now();
}

/** What you left where you fell in here, moved beside the way in: the floor you fell on may be gone. Returns where each chest stands. */
export function bringGraves(d, site) {
  const out = [], inside = (x, z) => x >= site.x && x < site.x + CUBE_SIZE && z >= site.z && z < site.z + CUBE_SIZE;
  const spots = [];
  for (const dz of [97, 96]) for (const dx of [48, 52, 47, 53, 46, 54, 45, 55]) spots.push({ x: site.x + dx, y: site.y + 1, z: site.z + dz });
  const graves = [...d.chests].filter(([key, c]) => { const [x, , z] = key.split(',').map(Number); return c.grave && inside(x, z); });
  for (const [key] of graves) d.chests.delete(key);
  for (const [key, c] of graves) {
    const at = spots.shift();
    if (!at) { d.chests.set(key, c); continue; }
    d.chests.set(`${at.x},${at.y},${at.z}`, c);
    out.push(at);
  }
  return out;
}

/** Whatever grew or floats where the hall and the pit go is taken out first: a sky island hung in the middle of it. */
function empty(world, site) {
  for (let x = site.x; x < site.x + CUBE_SIZE; x++) for (let z = site.z; z < site.z + CUBE_SIZE; z++) {
    const chunk = world.getChunk(x >> 4, z >> 4);
    if (!chunk) continue;
    const lx = x & 15, lz = z & 15;
    for (let y = site.y - site.deep; y < site.y + CUBE_TALL; y++) if (chunk.get(lx, y, lz)) world.setBlock(x, y, z, 0, { byHand: false });
  }
}

/**
 * All of the cube drawn before you see it (its far walls too: see deepRange).
 * The hall stood open to a blue sky until you had walked 20 blocks towards the
 * god. Coming in is a cut, so a short wait is hidden there.
 */
export function drawCube(site) {
  const c0x = Math.floor(site.x / CHUNK_SIZE), c1x = Math.floor((site.x + CUBE_SIZE - 1) / CHUNK_SIZE);
  const c0z = Math.floor(site.z / CHUNK_SIZE), c1z = Math.floor((site.z + CUBE_SIZE - 1) / CHUNK_SIZE);
  for (let cx = c0x; cx <= c1x; cx++) {
    for (let cz = c0z; cz <= c1z; cz++) {
      const chunk = this.world.getChunk(cx, cz);
      if (!chunk) continue;
      this.remeshQueue.delete(chunk);
      this.mesher.rebuild(this.world, chunk);
    }
  }
}

/** Out through the way out — only once the god's beaten, or his stash taken. */
export function leaveCube() {
  const d = this.duilt;
  if (!d) return;
  if (!d.cube.beaten && !d.cube.stash) {
    return void this.ui?.toast({ kind: 'xp', title: 'The cube holds you', body: 'Beat the god, or take his stash — then the way out lets you go' });
  }
  this.backFromCube();
  this.ui?.toast({ kind: 'achievement', title: 'Out of the cube', body: d.cube.beaten ? 'The other god is beaten. The world is yours.' : 'With his stash. He\'ll be waiting, if you ever go back.' });
}

/** Home through the Sanctuary, and the cube's people gone with it. */
export function backFromCube() {
  const d = this.duilt;
  const back = d?.cube.back ?? this.respawnPoint?.();
  if (back) { this.player.position.set(back.x, back.y, back.z); this.player.velocity?.set?.(0, 0, 0); }
  if (this.wanderers) this.wanderers.list = this.wanderers.list.filter((p) => p.landmark?.kind !== 'cube');
  if (d) { d.cube.inside = false; delete d.cube.back; }
  this.cube = null;
  this.dropGod();
  this.editedAt = Date.now();
}

/** What the fight showed, put away. */
export function dropGod() {
  this.godView?.dispose();
  this.godView = null;
  this.godBar?.hide();
}

/**
 * A world saved inside the cube opens where you went in. Nobody is in the cube after a
 * load, its walls don't break and its way out asks for a beaten god: anyone left in there
 * was shut in for good. A save from while that was so has no `back`: home, then.
 */
export function outOfSavedCube() {
  const d = this.duilt, p = this.player.position;
  this.cube = null;
  if (!d) return;
  let back = d.cube.back;
  if (!back && d.cube.entered && p.y >= CUBE_FLOOR) {
    const s = cubeSite(this.world.gen, { x: d.territory.centreX, z: d.territory.centreZ });
    if (p.x >= s.x && p.x <= s.x + CUBE_SIZE && p.z >= s.z && p.z <= s.z + CUBE_SIZE) back = this.respawnPoint();
  }
  if (!back) return;
  p.set(back.x, back.y, back.z);
  d.cube.inside = false;
  delete d.cube.back;
}

/** His creatures: `n` of them on sound floor round you, while there are fewer than `most`. */
function callHelpers(game, n, most) {
  const { lm, fight, site } = game.cube, w = game.wanderers, you = game.player.position, kind = WANDERERS[fight.kind].minion;
  const there = w.list.filter((q) => q.landmark === lm && q.kind === kind && !q.dead).length, come = Math.min(n, most - there);
  for (let i = 0; i < come; i++) {
    const a = w.rand() * Math.PI * 2, r = 9 + w.rand() * 7;
    const at = fight.floor.nearest(you.x + Math.sin(a) * r - site.x, you.z + Math.cos(a) * r - site.z, (m) => Math.hypot(m.x + site.x - you.x, m.z + site.z - you.z) < 5);
    if (!at) break;
    const x = at.x + site.x, z = at.z + site.z;
    w.list.push(w.person(kind, x, fight.y, z, { landmark: lm, home: { x, z }, angry: true }));
    game.godView?.burst(x, fight.y, z, 8, { shine: true, hex: fight.kind === 'dark_god' ? 0xb06cff : 0xffe9a0, up: 7, speed: 2.5, size: 0.24 });
  }
  if (come > 0) game.sound?.windupHeavy?.({ x: lm.x, z: lm.z });
}

/** Something the god did (world/GodFight.js): heard, felt and seen. */
export function godDid(what, at = {}) {
  const c = this.cube ?? this.floors?.keep ?? this.king, v = this.godView, s = this.sound; // END-3: the Keeper fights as he does
  if (!c) return;
  const { fight, god } = c, y = fight.y, here = { x: god.x, z: god.z }, you = this.player.position;
  const push = (k, x = god.x, z = god.z) => { if (Math.hypot(x - you.x, z - you.z) < 26) this.pushCamera?.(k); };
  switch (what) {
    case 'wake': s?.roar?.(here, 0.75); push(0.12); break;
    case 'wind': if (at.mood !== 'change') this.foeWindsUp(god, { heavy: at.mood !== 'swing' || fight.stage > 0 }); break;
    case 'swing': case 'miss': s?.swing?.(here); break;
    case 'slam': s?.slam?.(); push(0.14); v?.burst(at.x, y, at.z, 14, { speed: 6 }); break;
    case 'leap': s?.whirl?.(); v?.burst(at.x, y, at.z, 8, { speed: 4 }); break;
    case 'land': s?.slam?.(); s?.boom?.(here); push(0.2, at.x, at.z); v?.burst(at.x, y, at.z, 22, { speed: 8, up: 7, wide: at.r * 0.6, size: 0.42 }); break;
    case 'cast': s?.rumble?.(); break;
    case 'stone':
      if (fight.kind !== 'white_god' && fight.kind !== 'sky_king') { s?.boom?.({ x: at.x, z: at.z }); v?.burst(at.x, y, at.z, 12, { speed: 6, up: 5, wide: 0.8 }); }
      else { s?.crystal?.(); v?.strike({ how: 'light', ...at }); v?.burst(at.x, y, at.z, 8, { shine: true, hex: 0xffe9a0, size: 0.22 }); }
      push(0.07, at.x, at.z); break;
    case 'line': v?.strike({ how: 'line', ...at }); break;
    case 'lines': s?.boom?.(here); s?.slam?.(); push(0.18); break;
    case 'charge': s?.gallop?.(here); break;
    case 'crash': s?.slam?.(); push(0.12); v?.burst(at.x, y + 1, at.z, 12, { speed: 5 }); break;
    case 'pillar':
      c.lay(c.post?.(at.x, at.z) ?? pillarCells(at.x, at.z)); c.dirty = true; c.tipDone = true;
      v?.pillar(c.site.x + at.x, c.site.z + at.z, y, c.tall ?? CUBE_TALL - 2, at.ux, at.uz);
      s?.boom?.(here); s?.slam?.(); s?.rumble?.(); push(0.22); this.hitStop(0.07); break;
    case 'orb': s?.charged?.(); break;
    case 'orbBack': s?.parry?.(); this.hitStop(0.05); break;
    case 'orbHome': c.tipDone = true; s?.boom?.(here); push(0.16); v?.burst(god.x, y + 2, god.z, 22, { shine: true, hex: 0xffe9a0, speed: 7, size: 0.3 }); break;
    case 'orbHit': case 'orbOut': s?.crystal?.(); v?.burst(at.x, at.y, at.z, 10, { shine: true, hex: 0xffe9a0, speed: 4, up: 3, size: 0.22 }); break;
    case 'change':
      this.duilt.cube.stage = at.stage; this.editedAt = Date.now();
      s?.roar?.(here, 0.7); this.hitStop(0.1); push(0.2);
      this.ui?.toast({ kind: 'challenge', title: at.stage === 1 ? 'The floor begins to fall' : 'Only the middle still stands', body: 'If he beats you now, you start again from here.', duration: 7000 });
      break;
    case 'falls': s?.rumble?.(); break;
    case 'stage': c.tip = 0; c.tipFor = TIP_S; s?.roar?.(here, 0.85); push(0.12); break;
  }
}

/** A blow of his on you. His arm, his charge and his light can be stopped with a shield; what falls or runs over the floor cannot. */
export function godHurts(hits, how, from) {
  const c = this.cube ?? this.floors?.keep ?? this.king, d = this.duilt;
  if (!c || !d || d.sandbox) return;
  if (how === 'swing' || how === 'charge' || how === 'orb') return void this.banditHits(c.god, hits, { heavy: true });
  this.foe = { kind: c.god.kind, rival: false };
  if (!d.hurt(hits, 'bandit')) return;
  this.dodgeTip();
  const p = this.player;
  this.sound?.blow?.(true, { x: p.position.x, z: p.position.z });
  if (how === 'ring' || how === 'line') { if (p.grounded) p.velocity.y = 5; } else p.knockBack(p.position.x - from.x, p.position.z - from.z);
}

/** Break, with his ball of light in front of you: it goes back. Whether the press was spent on it. */
export function strikeLight() {
  return !!this.cube?.fight.strikeBall(this.player.position, this.player.yaw);
}

/** Every frame of play in the cube. */
export function cubeTick(dt = 0) {
  const c = this.cube, d = this.duilt;
  if (!c || !d) return;
  const { god, fight, site } = c, p = this.player.position;
  if (god.dead && !d.cube.beaten) {
    d.cube.beaten = true;
    delete d.cube.stage;
    // His creatures go with him.
    for (const q of this.wanderers.list) if (q.landmark === c.lm && !q.dead) q.done = true;
    this.wanderers.list = this.wanderers.list.filter((q) => !(q.landmark === c.lm && q !== c.god));
    this.tellMoment(c.god.kind === 'dark_god' ? 'god_dark_beaten' : 'god_white_beaten');
    this.ui?.toast({ kind: 'achievement', title: `${c.god.kind === 'dark_god' ? 'The stone god' : 'The sky god'} is beaten`, body: 'His stash is on the altar, and the way out is open', duration: 9000 });
    fight?.end();
    this.godView?.burst(god.x, site.y + 1.5, god.z, 90, { speed: 9, up: 11, size: 0.5 });
    this.godView?.burst(god.x, site.y + 2, god.z, 60, { shine: true, hex: 0xffe9a0, speed: 7, up: 13, size: 0.3 });
    this.sound?.boom?.({ x: god.x, z: god.z }); this.sound?.gong?.();
    this.hitStop?.(0.14); this.pushCamera?.(0.25);
    this.editedAt = Date.now();
  }
  if (!fight) return;
  // He is gone, and the floor still comes back.
  if (god.dead) fight.floor.tick(dt);
  if (p.y < fight.y - FALL.at && p.x > site.x && p.x < site.x + CUBE_SIZE && p.z > site.z && p.z < site.z + CUBE_SIZE) caught(this);
  for (const q of this.wanderers.list) if (q.landmark === c.lm && q !== god && q.y < fight.y - 2) q.done = true;
  redraw(this, c);
  this.godView?.update(fight, god, dt);
  if (god.dead) return void this.godBar?.hide();
  const open = fight.mood === 'stun' && god.open > 1;
  c.tip += dt;
  const tip = c.tip < c.tipFor || (fight.stage === 0 && !c.tipDone && fight.mood === fight.own) ? TIPS[fight.kind][fight.stage] : '';
  this.godBar?.show(fight.kind === 'dark_god' ? 'The stone god' : 'The sky god', god.hp / fight.max, fight.mood === 'change' ? SAFE : open ? OPEN : tip, fight.safe ? 'safe' : open ? 'open' : '');
}

/**
 * The parts of the hall that changed, drawn again one a frame, the nearest
 * first. All at once (remeshDirty) was four of them in a frame, every time a
 * part of the floor fell. The slab on its way down covers the wait.
 */
export function redraw(game, c) {
  if (c.dirty) {
    c.dirty = false;
    c.redraw ??= new Set();
    for (const chunk of game.world.dirtyChunks()) if (chunk.mesh) c.redraw.add(chunk);
  }
  if (!c.redraw?.size) return;
  let next = null, near = Infinity;
  for (const chunk of c.redraw) { const d = game.chunkDistSq(chunk); if (d < near) { near = d; next = chunk; } }
  c.redraw.delete(next);
  game.remeshQueue.delete(next);
  game.mesher.rebuild(game.world, next);
}

/** You went through a hole in the floor: thrown back up onto the nearest slab that holds. */
function caught(game) {
  const { fight, god, site } = game.cube, p = game.player.position;
  const at = fight.floor.nearest(p.x - site.x, p.z - site.z, (m) => !god.dead && Math.hypot(m.x + site.x - god.x, m.z + site.z - god.z) < 5);
  game.player.teleport((at?.x ?? CUBE_SIZE / 2) + site.x, fight.y + 0.05, (at?.z ?? CUBE_SIZE - 5) + site.z);
  if (god.dead) return;
  game.foe = { kind: god.kind, rival: false };
  game.duilt.hurt(FALL.hurts, 'bandit');
  game.sound?.whirl?.();
}
