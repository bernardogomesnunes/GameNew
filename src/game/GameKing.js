import { skyFor } from '../world/skyKingdom.js';
import { AIR } from '../config/blocks.js';
import { KING, HALL, KING_TIPS } from '../config/kingFight.js';
import { STAGES } from '../config/godFight.js';
import { redraw } from './GameGod.js';
import { lateFile, lateNow } from './lateFiles.js';

/**
 * PLAY-47: the Sky King's fight in his throne room (world/KingFight.js): when
 * it begins and ends, the doors, who stays outside, and the bar. Every
 * function runs with `this` set to the Game.
 */
const GOLD_TRIM = 159, MARBLE_PILLAR = 166; // as the palace is laid in world/skyKingdom.js
const TIP_S = 12, OPEN = 'He is stunned. Hit him!';

/** The palace, in blocks of the world. `site` is the corner of the hall, a block under its floor. */
function palaceOf(gen) {
  const s = skyFor(gen), p = s.palace;
  return { s, p, site: { x: p.minX + 1, y: s.y - 1, z: p.minZ + 1 }, mid: (p.minX + p.maxX) / 2 };
}
const within = (site, q, from = 0) => q.x > site.x && q.x < site.x + HALL.wide && q.z > site.z + from && q.z < site.z + HALL.long && q.y > site.y - 1 && q.y < site.y + HALL.tall + 1;

/** The great door shut or open: gold bars from side to side. */
function doors(game, { p, mid, s }, shut) {
  for (let x = mid - 1; x <= mid + 1; x++) for (let y = 0; y < 4; y++) game.world.setBlock(x, s.y + y, p.minZ, shut ? GOLD_TRIM : AIR, { byHand: false });
}
/** Every pillar of the hall, whole. */
function pillars(game, { site }) {
  for (const [x, z] of HALL.posts) for (let y = 1; y <= HALL.tall; y++) if (game.world.getBlock(site.x + x, site.y + y, site.z + z) !== MARBLE_PILLAR) game.world.setBlock(site.x + x, site.y + y, site.z + z, MARBLE_PILLAR, { byHand: false });
}

/** Every frame of play: whether the fight begins, goes on or is over. */
export function tickKing(dt = 0) {
  const d = this.duilt, gen = this.world?.gen;
  if (this.king) return void fightOn(this, dt);
  if (!d || !gen || !this.wanderers || d.ring === 'white' || d.skyFallen) return;
  const king = this.wanderers.list.find((q) => q.kind === 'sky_king');
  if (!king) return;
  const you = this.player.position;
  if (Math.hypot(king.x - you.x, king.z - you.z) > 90) return;
  // His fight is in a file of its own. Without it he fights as he did before.
  const files = lateNow('god');
  if (!files) { if (!this.askedKing) { this.askedKing = true; lateFile('god').catch(() => { /* asked for again on the next visit */ }); } return; }
  const at = palaceOf(gen);
  king.spare = !king.dead; // Wanderers.hit: no blow ends it before it has begun
  const hurt = king.hp < king.full;
  king.full ??= king.hp;
  // A world closed during the fight, or a fight you left: the doors stand open again.
  if (!within(at.site, you) && this.world.getBlock(at.mid, at.s.y, at.p.minZ) === GOLD_TRIM) { doors(this, at, false); this.remeshDirty?.(); }
  if (king.dead || this.dying || !within(at.site, you, hurt ? 0 : KING.inside)) { if (hurt && !king.dead) king.hp = king.full; return; }
  if (!hurt && !this.wanderers.skyHostile()) return;
  this.kingRises(king, at, files);
}

/** You are in his hall, and he knows it: the doors shut, and he comes. */
export function kingRises(king, at, files) {
  const d = this.duilt, you = this.player.position, { site, s, p, mid } = at;
  if (this.riding) this.stopRide();
  doors(this, at, true);
  pillars(this, at);
  // Your army holds the doors from the outside, and whoever else came in with you is out there with it.
  const army = d.army, out = { x: mid + 0.5, z: p.minZ - 7 };
  const mode = army?.active && !army.away(you) ? army.mode : null;
  if (mode) { army.command('hold', out, Math.PI); army.field = army.field.filter((w) => !within(site, w)); }
  const send = (q, i) => { q.x = out.x + (i % 2 ? 4 : -4); q.z = out.z - 2 - i; q.y = s.y; q.target = null; q.speed = 0; };
  [...(d.mounts ?? []), d.guardian].filter((q) => q && !q.dead && within(site, q)).forEach(send);
  for (const q of this.wanderers.list) if (q.kind === 'sky_guard' && !q.dead && within(site, q)) { q.x = q.home.x; q.z = q.home.z; q.target = null; }
  const began = Math.max(0, king.full - king.hp), stage = d.skyWar.kingStage; // beaten by him before, you find him as far down as you had got him
  const fight = new files.KingFight({
    site, stage, rand: this.wanderers.rand,
    hurt: (hits, how, from) => this.godHurts(Math.round(hits * KING.fierce), how, from),
    on: (what, data) => (what === 'angry' ? kingAngry(this, data) : this.godDid(what, data)),
  });
  Object.assign(king, { fight, spare: false, hp: Math.round((fight.max * (STAGES - stage)) / STAGES) - began, most: fight.max, angry: true, size: fight.size, windup: 0, winding: null });
  this.king = {
    god: king, fight, site, at, mode, tip: 0, out: 0,
    /** A pillar he ran into, as cells of the hall: from the floor to the roof. */
    post: (x, z) => Array.from({ length: HALL.tall }, (_, i) => [x, i + 1, z, AIR]), tall: HALL.tall,
    lay: (cells) => { for (const [x, y, z, id] of cells) this.world.setBlock(site.x + x, site.y + y, site.z + z, id, { byHand: false }); },
  };
  this.godView?.dispose();
  this.godView = new files.GodView(this.scene);
  this.kingBar ??= new files.GodBar({ root: this.uiRoot, stages: STAGES });
  if (!this.fightLooks) this.loadFightLooks();
  this.remeshDirty?.();
  this.sound?.vaultDoor?.();
  this.pushCamera?.(0.1);
  this.ui?.toast({ kind: 'challenge', title: 'The doors shut behind you', body: mode ? 'Your warriors hold them from outside. The Sky King is yours to beat.' : 'The Sky King rises from his throne.', duration: 7000 });
}

function kingAngry(game, { stage }) {
  const { god } = game.king, here = { x: god.x, z: god.z };
  game.king.tip = 0;
  game.duilt.skyWar.kingStage = stage;
  game.sound?.roar?.(here, 0.8); game.hitStop?.(0.08); game.pushCamera?.(0.16);
  game.ui?.toast({ kind: 'challenge', title: stage === 1 ? 'He calls the light down' : 'He strikes the floor', body: KING_TIPS[stage], duration: 5000 });
}

function fightOn(game, dt) {
  const k = game.king, { god, fight, site } = k, you = game.player.position, d = game.duilt;
  if (god.dead) return void kingOver(game, true);
  k.out = within(site, you) && !d.skyFallen && game.wanderers.list.includes(god) ? 0 : k.out + dt;
  if (k.out > KING.away) return void kingOver(game, false);
  redraw(game, k);
  game.godView?.update(fight, god, dt);
  const open = fight.mood === 'stun' && god.open > 1;
  k.tip += dt;
  game.kingBar?.show('The Sky King', god.hp / fight.max, open ? OPEN : k.tip < TIP_S || (fight.stage === 0 && !k.tipDone && fight.mood === 'charge') ? KING_TIPS[fight.stage] : '', open ? 'open' : '');
}

/** He is down, or you are out of his hall: the doors open, and your army is with you again. */
function kingOver(game, won) {
  const k = game.king, { god, fight, at } = k, d = game.duilt;
  game.king = null;
  fight.end();
  game.kingBar?.hide();
  doors(game, at, false);
  if (won) {
    game.godView?.update(fight, god, 0);
    for (const [n, o] of [[80, { speed: 9, up: 11, size: 0.45 }], [60, { shine: true, hex: 0xffe9a0, speed: 7, up: 13, size: 0.3 }]]) game.godView?.burst(god.x, at.s.y + 1.5, god.z, n, o);
    game.sound?.boom?.({ x: god.x, z: god.z }); game.sound?.gong?.();
    game.hitStop?.(0.14); game.pushCamera?.(0.25);
    game.kingLeft = { fight, god, t: 4 };
  } else {
    // He goes back to his throne, whole, and so does his hall.
    pillars(game, at);
    const { king } = at.s;
    Object.assign(god, { fight: null, hp: god.full, most: undefined, size: 1, angry: false, x: king.x, y: at.s.y + (king.dy ?? 0), z: king.z, facing: king.facing, faces: undefined, stunned: 0, open: 0, winding: null, windup: 0, target: null });
    game.dropGod();
  }
  if (k.mode && d?.army.active && d.army.mode === 'hold') d.army.command(k.mode === 'hold' || k.mode === 'line' ? 'follow' : k.mode, game.player.position, game.player.yaw);
  game.remeshDirty?.();
  game.ui?.duiltUI?.renderArmy?.();
  game.editedAt = Date.now();
}

/** What flies about when he falls, until it has come down. */
export function kingDust(dt) {
  const k = this.kingLeft;
  if (!k) return;
  k.t -= dt;
  this.godView?.update(k.fight, k.god, dt);
  if (k.t > 0) return;
  this.kingLeft = null;
  this.dropGod();
}

/** Another world, or the title: nothing of the fight is left. */
export function dropKing() { this.king = null; this.kingLeft = null; this.askedKing = false; this.kingBar?.hide(); }
