// AGE-8: the tavern's board on the game's side: what goes up on it, the trail
// of a wanted beast and the beast at its end, letters, the pay, and the Herd
// Horn. The rules are config/board.js and duilt/Board.js. Every function runs
// with `this` set to the Game.
import { BOARD_AGE, BRING_SAYS, CATCH, LETTER, PLAY, TRAIL, headOf, wantedBeast } from '../config/board.js';
import { MOBS_BY_ID, mobsForBiome } from '../config/mobs.js';
import { BIOMES } from '../config/biomes.js';
import { itemName } from '../config/items.js';
import { PLACE_NAMES } from '../world/landmarks.js';
import { inPast } from '../world/past.js';
import { inFuture } from '../world/future.js';
import { compass } from '../world/Wanderers.js';
import { TracksView } from '../render/TracksView.js';
import { Board, trailOf } from '../duilt/Board.js';

const LOOK_S = 0.4, POST_S = 3, SEA = 100, FRESH_MOST = 60;
/** Places a letter can go to: somebody lives there, or somebody might come by. */
const LETTER_TO = new Set(['hermit', 'tribe', 'city', 'caravan', 'mossfolk', 'mine', 'ruin', 'monument', 'spring', 'mushroom_wood', 'ruined_city', 'ruined_temple']);
export const placeName = (kind) => PLACE_NAMES[kind] ?? 'A ruin';

const middle = (s) => ({ x: (s.region.minX + s.region.maxX + 1) / 2, z: (s.region.minZ + s.region.maxZ + 1) / 2 });

/** The world as the board sees it, or null with no tavern standing. */
export function boardSees() {
  const d = this.duilt, gen = this.world?.gen, inn = d?.structures.list().find((s) => s.type === 'tavern' && s.valid);
  if (!inn) return null;
  const at = middle(inn), half = Math.max(inn.region.maxX - inn.region.minX, inn.region.maxZ - inn.region.minZ) / 2;
  const b = d.territory.bounds(), inside = (x, z, m) => x > b.minX + m && x < b.maxX - m && z > b.minZ + m && z < b.maxZ - m;
  const dry = (x, z) => gen.heightAt(Math.round(x), Math.round(z)) >= SEA;
  const wild = () => {
    if (!this.world.endless || !gen?.heightAt) return null;
    let best = null;
    for (let i = 0; i < 48; i++) {
      const a = Math.random() * Math.PI * 2, r = TRAIL.far + Math.random() * 110, x = Math.round(at.x + Math.sin(a) * r), z = Math.round(at.z + Math.cos(a) * r);
      if (!inside(x, z, 10) || !dry(x, z) || d.nearBuildings(x, z, 24)) continue;
      const lead = half + TRAIL.from, from = { x: at.x + Math.sin(a) * lead, z: at.z + Math.cos(a) * lead };
      let wet = 0;
      for (let k = 0; k <= 10; k++) if (!dry(from.x + (x - from.x) * k / 10, from.z + (z - from.z) * k / 10)) wet++;
      // A dry way there, as long as the land allows.
      const worth = r - wet * 25;
      if (!best || worth > best.worth) best = { x: x + 0.5, z: z + 0.5, from, worth };
    }
    return best;
  };
  const places = d.foundPlaces().filter((p) => LETTER_TO.has(p.kind) && !p.raided && inside(p.x, p.z, 0) && Math.hypot(p.x - at.x, p.z - at.z) >= LETTER.near).map(({ kind, x, z }) => ({ kind, x, z }));
  return { age: d.age, days: d.days, tavern: at, rand: Math.random, wild, places, fishes: d.fish?.caught > 0 || d.inventory.countOf('fishing_rod') + d.inventory.countOf('long_rod') > 0 };
}

/** Every frame of play. */
export function tickBoard(dt, playing) {
  const d = this.duilt, p = this.player?.position;
  if (!d || !p || d.sandbox || this.title || this.showcase || !(d.age >= BOARD_AGE)) return void this.leaveBoard();
  const board = d.board;
  this.boardPost = (this.boardPost ?? 0) - dt;
  if (this.boardPost <= 0) {
    this.boardPost = POST_S;
    if (board.nails.some((n) => !n.job || !n.job.taken)) {
      const first = !board.done && !board.jobs.length, up = board.post(this.boardSees() ?? {});
      if (up) this.editedAt = Date.now();
      if (up && first) this.ui?.toast({ kind: 'challenge', title: 'The barkeep has put up a board', body: 'Jobs and wanted beasts, new ones each day. Look in your tavern.', duration: 7000 });
      else if (up) this.ui?.toast({ kind: 'xp', title: up === 1 ? 'A new job at the tavern' : `${up} new jobs at the tavern` });
    }
  }
  if (!playing) return;
  const cx = this.world.centreX, away = inPast(p.x, cx) || inFuture(p.x, cx);
  const letter = away ? null : board.arrived(p.x, p.z);
  if (letter) { this.editedAt = Date.now(); this.sound?.chime?.(); this.ui?.toast({ kind: 'challenge', title: 'Letter handed over', body: `The barkeep owes you ${board.coinsFor(letter)} coins.` }); }
  this.tickTrail(dt, away ? null : board.hunt, p);
}

/** The trail you are on, its beast when you come near, and what it does. */
export function tickTrail(dt, hunt, p) {
  if (!hunt) return void this.leaveBoard();
  if (this.trailOn?.key !== hunt.key) { this.leaveBoard(); this.trailOn = { key: hunt.key, prints: trailOf(hunt, TRAIL.step), fresh: [], look: 0, met: false, found: false }; }
  const on = this.trailOn, spec = MOBS_BY_ID.get(hunt.id), beast = this.mobs?.list.find((m) => m.wanted === hunt.key && !m.dead);
  if (beast && !hunt.ready) {
    // It leaves prints of its own as it goes, so one that ran can be found again.
    const last = on.fresh.at(-1);
    if (!last || Math.hypot(last.x - beast.x, last.z - beast.z) > TRAIL.step * 1.4) { on.fresh.push({ x: beast.x, z: beast.z, turn: beast.facing }); if (on.fresh.length > FRESH_MOST) on.fresh.shift(); on.look = Math.min(on.look, 0.1); }
    if (beast.hp <= 0) {
      this.duilt.board.felled(hunt.id);
      this.editedAt = Date.now();
      this.sound?.chime?.();
      this.ui?.toast({ kind: 'challenge', title: `${spec.name} will trouble nobody now`, body: this.duilt.board.beaten[hunt.id] ? `Go back to the tavern: ${this.duilt.board.coinsFor(hunt)} coins.` : `Go back to the tavern: ${this.duilt.board.coinsFor(hunt)} coins and its head for your wall.`, duration: 8000 });
    } else if (!on.met && Math.hypot(beast.x - p.x, beast.z - p.z) < 34) {
      on.met = true;
      this.ui?.toast({ kind: 'challenge', title: `There it is: ${spec.name}`, body: spec.skittish ? 'It runs when you come near. Use a bow, or corner it.' : spec.hunts ? 'It has seen you. Dodge as it rears back, then strike.' : 'It lets you come close. The first blow will change its mind.', duration: 6000 });
    }
  }
  on.look -= dt;
  if (on.look > 0) return;
  on.look = LOOK_S;
  this.tracksView ??= new TracksView(this.scene);
  if (hunt.ready) return void this.tracksView.set([]);
  if (!beast && this.mobs && Math.hypot(hunt.x - p.x, hunt.z - p.z) < TRAIL.wild) this.bringBeast(hunt, spec);
  // The prints round you. Those nearest you, on the way there, shine.
  let near = Infinity, at = 0;
  on.prints.forEach((q, i) => { const r = Math.hypot(q.x - p.x, q.z - p.z); if (r < near) { near = r; at = i; } });
  if (!on.found && near < 7) { on.found = true; this.ui?.toast({ kind: 'xp', title: 'You are on its trail', body: 'Follow the way the toes point.' }); }
  const seen = [], put = (q, i, glow) => {
    if (Math.hypot(q.x - p.x, q.z - p.z) > TRAIL.see) return;
    const y = this.mobs?.surfaceAt(Math.floor(q.x), Math.floor(q.z));
    if (y != null) seen.push({ x: q.x, y, z: q.z, turn: q.turn, side: i & 1 ? 1 : -1, size: Math.min(1.3, 0.7 + spec.body.w * 0.35), glow });
  };
  on.fresh.forEach((q, i) => put(q, i, i / on.fresh.length));
  on.prints.forEach((q, i) => put(q, i, i >= at && i < at + 14 ? 1 - (i - at) / 16 : 0.12));
  this.tracksView.set(seen);
}

/** The beast itself, on its ground, once the land there is made. */
export function bringBeast(hunt, spec) {
  for (let i = 0; i < 24; i++) {
    const r = i * 0.5, x = hunt.x + Math.sin(i * 2.4) * r, z = hunt.z + Math.cos(i * 2.4) * r, y = this.mobs.surfaceAt(Math.floor(x), Math.floor(z));
    if (y == null || this.mobs.groundAt(x, z, y, spec) == null) continue;
    const m = this.mobs.make(spec, x, y, z);
    m.wanted = hunt.key;
    this.mobs.list.push(m);
    return m;
  }
  return null;
}

/** No hunt, or out of the world: its prints and the beast are gone. */
export function leaveBoard() {
  if (!this.trailOn) return;
  this.trailOn = null;
  this.tracksView?.set([]);
  for (const m of this.mobs?.list ?? []) if (m.wanted && m.hp > 0) m.dead = true;
}

/** Take a job down from the board. */
export function takeJob(key) {
  const d = this.duilt, r = d?.board.take(key);
  if (!r?.ok) return void (r && this.ui.toast({ kind: 'xp', title: r.reason }));
  const j = r.job, inn = this.boardSees()?.tavern ?? this.player.position;
  this.editedAt = Date.now();
  this.sound?.lift?.();
  if (j.kind === 'beast') this.ui.toast({ kind: 'challenge', title: `Wanted: ${wantedBeast(j.id).name}`, body: `Its prints begin ${compass(j.from.x - inn.x, j.from.z - inn.z)} of the tavern.`, duration: 8000 });
  else this.ui.toast({ kind: 'challenge', title: 'A letter to carry', body: `${placeName(j.to.kind)}, ${Math.round(Math.hypot(j.to.x - inn.x, j.to.z - inn.z))} blocks ${compass(j.to.x - inn.x, j.to.z - inn.z)}. It is on your map.`, duration: 8000 });
  return true;
}

export function dropJob(key) {
  if (!this.duilt?.board.drop(key, this.duilt.days)) return false;
  this.editedAt = Date.now();
  return true;
}

/** The barkeep pays. */
export function payJob(key) {
  const d = this.duilt, r = d?.board.pay(key, d.days, d.inventory);
  if (!r) return false;
  if (!r.ok) return void this.ui.toast({ kind: 'xp', title: r.reason }), false;
  this.editedAt = Date.now();
  this.sound?.chime?.();
  this.gamification?.addXp(r.xp, 'Tavern job');
  this.gamification?.checkAchievements(null);
  const got = [...(r.coins ? [`+${r.coins} coins`] : []), ...r.prizes.map(([id]) => itemName(id))].join(', ');
  this.ui.toast({ kind: r.prizes.length ? 'achievement' : 'challenge', title: r.job.kind === 'beast' ? `${wantedBeast(r.job.id).name}: paid` : 'Job done', body: r.short ? [got, 'The purse is empty for now.'].filter(Boolean).join('. ') : got, duration: 6000 });
  return true;
}

/** Break with the Herd Horn: a herd from the country round you comes. */
export function blowHerdHorn() {
  const d = this.duilt, p = this.player.position;
  if (!d || !this.mobs) return;
  const cx = this.world.centreX;
  if (inPast(p.x, cx) || inFuture(p.x, cx)) return void this.ui.toast({ kind: 'xp', title: 'Nothing here knows that horn' });
  if (!d.sandbox && d.board.horn > 0) return void this.ui.toast({ kind: 'xp', title: 'They have just been', body: `The herds listen again in ${Math.ceil(d.board.horn / 60)} min.` });
  this.sound?.horn?.();
  const from = this.mobs.list.length, cap = this.mobs.cap, own = mobsForBiome(BIOMES[this.world.biomeIndex(Math.floor(p.x), Math.floor(p.z))]?.id).filter((k) => !k.sky && !k.flies && !k.hunts && k.leg > 0.2);
  const kinds = own.length ? own : [MOBS_BY_ID.get('deer'), MOBS_BY_ID.get('sheep')];
  this.mobs.cap = this.mobs.wild() + 6;
  let made = 0;
  for (let i = 0; i < 60 && !made; i++) made = this.mobs.trySpawn(p, { kinds });
  this.mobs.cap = cap;
  if (!made) return void this.ui.toast({ kind: 'xp', title: 'Nothing answers here', body: 'Try it in open country.' });
  d.board.blowHorn();
  const herd = this.mobs.list.slice(from);
  // They come to where you stood, and graze.
  herd.forEach((m, i) => { m.target = { x: p.x + Math.cos(i * 2.1) * 9, z: p.z + Math.sin(i * 2.1) * 9 }; m.speed = MOBS_BY_ID.get(m.type).run * 0.6; });
  this.editedAt = Date.now();
  this.ui.toast({ kind: 'challenge', title: 'A herd answers', body: `${MOBS_BY_ID.get(herd[0].type).name}, from the ${compass(herd[0].x - p.x, herd[0].z - p.z)}` });
}

/** What the board shows for a job: { title, text, state, pay, icon }. */
export function jobCard(j) {
  const b = this.duilt.board, bag = this.duilt.inventory, inn = this.boardSees()?.tavern ?? this.player.position, coins = b.coinsFor(j);
  return { ...cardOf(j, bag, inn), key: j.key, coins, ready: b.isReady(j, bag), taken: !!j.taken, takes: Board.takes(j), begun: j.have > 0, prize: j.kind === 'beast' && !b.beaten[j.id] ? headOf(j.id) : null };
}

function cardOf(j, bag, inn) {
  if (j.kind === 'beast') { const w = wantedBeast(j.id); return { wanted: true, title: w.name, text: w.ask, icon: headOf(j.id), state: j.ready ? 'Brought down' : j.taken ? `Its prints begin ${compass(j.from.x - inn.x, j.from.z - inn.z)} of the tavern.` : '' }; }
  if (j.kind === 'letter') return { title: 'A letter to carry', text: LETTER.says, icon: null, state: j.ready ? 'Handed over' : `${placeName(j.to.kind)}, ${Math.round(Math.hypot(j.to.x - inn.x, j.to.z - inn.z))} blocks ${compass(j.to.x - inn.x, j.to.z - inn.z)} of the tavern.` };
  if (j.kind === 'fish') return { title: `Catch ${j.n} fish`, text: CATCH.says, icon: 'raw_fish', state: `${j.have}/${j.n}` };
  if (j.kind === 'play') return { title: 'Win at the bar', text: PLAY.says, icon: 'gold', state: j.ready ? 'Won' : 'Not won yet' };
  return { title: `${j.n} × ${itemName(j.item)}`, text: BRING_SAYS[j.item], icon: j.item, state: `${bag.endless ? j.n : Math.min(j.n, bag.countOf(j.item))}/${j.n}` };
}
