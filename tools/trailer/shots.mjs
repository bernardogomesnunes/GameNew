/**
 * The trailer's shots (LAUNCH-47). `CUT` is the film in order: which shot,
 * how long, what it says. `install` runs in the page and holds what each
 * shot sets up and where its camera is at `t` seconds, `k` from 0 to 1.
 */
export const FPS = 30;

export const CUT = [
  { id: 'fall', seconds: 2.6, text: 'You fell from the sky' },
  { id: 'chop', seconds: 3, text: 'with one axe' },
  { id: 'raise', seconds: 5, text: [['Build a home', 2], ['then a town', 3]] },
  { id: 'street', seconds: 2, text: 'Settlers move in' },
  { id: 'quarry', seconds: 1.5, text: 'Work it by hand' },
  { id: 'pen', seconds: 1.5, text: 'Work it by hand' },
  { id: 'kingdom', seconds: 1.6, text: 'The Stone Kingdom', world: 'showcase' },
  { id: 'war', seconds: 3.5, text: 'comes for it' },
  { id: 'dragon', seconds: 2.5, text: 'So do the dragons' },
  { id: 'sky', seconds: 4.4, text: 'And your old home is still up there', world: 'showcase' },
];
/** The last card, made without the game: the name over the sky city, darkened. */
export const END = { seconds: 2.4, title: 'DUILT', text: 'Play it in your browser' };

/** Pictures for a store page: a shot and how far through it. */
export const STILLS = [
  ['raise', 1], ['street', 0.5], ['chop', 0.55], ['quarry', 0.6], ['pen', 0.6], ['war', 0.6], ['dragon', 0.7], ['kingdom', 0.5], ['sky', 0.98],
];

/** Runs in the page. Everything it needs is inside it. */
export async function install({ fps, axe }) {
  const [{ HitFx }, { titleTownBlocks }, { MOBS_BY_ID }] = await Promise.all(
    ['/src/render/HitFx.js', '/src/world/titleScene.js', '/src/config/mobs.js'].map((m) => import(m)));
  const g = window.__game;
  const step = 1 / fps;
  // The film's clock: every frame is `step` later, however long it took to draw.
  let now = performance.now();
  performance.now = () => now;
  // And its chance: the same film every time, whichever shots are filmed.
  let seed = 7;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.renderer.setAnimationLoop(null);
  g.clock.getDelta = () => step;
  g.quality.tick = () => {};
  g.sunShadows.tooSlow = () => false;
  const hover = g.updateHover.bind(g);
  g.updateHover = () => { hover(); g.hoverBox.visible = false; };
  let hand = false;
  const updateHand = g.handView.update.bind(g.handView);
  g.handView.update = (...a) => { updateHand(...a); if (!hand) g.handView.group.visible = false; };

  const mix = (a, b, k) => a + (b - a) * k;
  const mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
  const smooth = (k) => k * k * (3 - 2 * k);
  const rise = (() => { let e = null; return () => (e ??= g.player.eyePosition().y - g.player.position.y); })();
  const aim = (eye, at) => {
    const p = g.player, d = at.map((v, i) => v - eye[i]);
    p.flying = true;
    p.velocity?.set?.(0, 0, 0);
    p.position.set(eye[0], eye[1] - rise(), eye[2]);
    p.yaw = Math.atan2(-d[0], -d[2]);
    p.pitch = Math.atan2(d[1], Math.hypot(d[0], d[2]));
    p.syncCamera();
  };
  /** A straight move from one eye and target to another. */
  const dolly = (from, to, ease = smooth) => (k) => aim(mix3(from[0], to[0], ease(k)), mix3(from[1], to[1], ease(k)));
  const ground = (x, z) => g.world.gen.heightAt(Math.floor(x), Math.floor(z));
  const hour = (when) => g.showcaseTime?.(when);

  const site = { ...g.title.site, town: g.title.town };
  // The title's own camera lets go, and the hour stays where a shot puts it.
  g.title = null;
  g.dayCycle.advance = () => {};
  const S = (dx, dy, dz) => [site.x + dx, site.town + dy, site.z + dz];
  /**
   * The title's town, taken down and put up again a course at a time:
   * building by building in the order it is laid out, each from its floor.
   */
  const town = (() => {
    const cells = [], w = g.world;
    let b = 0, open = false;
    for (const [x, y, z, id] of titleTownBlocks(site, ground).blocks) {
      if (id === 0 || id === 1 || id === 2) { if (open) { b++; open = false; } continue; }
      open = true;
      cells.push({ x, y, z, id, b });
    }
    const floor = new Map(), last = [];
    for (const c of cells) {
      floor.set(c.b, Math.min(floor.get(c.b) ?? Infinity, c.y));
      last[c.b] = Math.max(last[c.b] ?? 0, c.y);
    }
    // When each goes in, from 0 to 1.
    const all = b + 1;
    for (const c of cells) c.at = (c.b / all) * 0.62 + ((c.y - floor.get(c.b)) / (last[c.b] - floor.get(c.b) + 1)) * 0.36;
    cells.sort((p, q) => p.at - q.at);
    let up = cells.length, people = null;
    return (k) => {
      const next = k >= 1 ? -1 : cells.findIndex((c) => c.at >= k), want = next < 0 ? cells.length : next;
      while (up > want) { const c = cells[--up]; w.setBlock(c.x, c.y, c.z, c.y === floor.get(c.b) ? 1 : 0); }
      while (up < want) { const c = cells[up++]; w.setBlock(c.x, c.y, c.z, c.id); }
      // Nobody lives there until it stands.
      if (k < 1 && !people) { people = g.wanderers.list; g.wanderers.list = []; }
      if (k >= 1 && people) { g.wanderers.list = people; people = null; }
      g.remeshDirty();
    };
  })();
  /** The showcase, opened once; the shots after it stand in it. */
  const showcase = () => {
    if (g.showcase) return;
    g.openShowcase();
    g.ui.closeAllPanels();
    g.player.view = 'first';
    g.showcase.labels = false;
  };
  const spot = (id) => {
    g.showcaseSpot(id);
    const p = g.player, e = p.eyePosition(), c = Math.cos(p.pitch);
    const f = [-Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c];
    return { eye: [e.x, e.y, e.z], f, right: [Math.cos(p.yaw), 0, -Math.sin(p.yaw)] };
  };
  /** A spot, drifting: `along` blocks forward and `side` blocks across. */
  const drift = (id, along, side, up = 0) => {
    const s = spot(id);
    const at = s.eye.map((v, i) => v + s.f[i] * 30);
    const move = (a, b, c) => s.eye.map((v, i) => v + s.f[i] * a + s.right[i] * b + (i === 1 ? c : 0));
    return dolly([move(-along, -side, -up), at], [move(0, side, 0), at], (k) => k);
  };

  /** The tree standing clearest of everything else near the town, and the side to cut it from. */
  const findTree = () => {
    const w = g.world, at = (x, y, z) => w.getBlock(x, y, z) ?? 0;
    let best = null;
    const seen = new Set();
    for (let r = 40; r < 110; r += 1) for (let a = 0; a < 200; a++) {
      const x = Math.floor(site.x + Math.cos(a / 200 * 6.283) * r), z = Math.floor(site.z + Math.sin(a / 200 * 6.283) * r);
      if (seen.has(`${x},${z}`)) continue;
      seen.add(`${x},${z}`);
      const y = ground(x, z);
      if (![0, 1, 2, 3].every((h) => at(x, y + h, z) === 4) || at(x + 1, y + 1, z) === 4 || at(x, y + 1, z + 1) === 4) continue;
      // Cut from the sunny side: the sun is in the east.
      for (const [dx, dz] of [[1, 0], [0, 1], [0, -1]]) {
        let bad = 0;
        for (let d = -9; d <= 6; d++) for (let q = -5; q <= 5; q++) {
          const bx = x + dx * d + dz * q, bz = z + dz * d + dx * q, near = d > 0 && Math.abs(q) < 3 ? 6 : 1;
          if (!d && !q) continue;
          bad += Math.abs(ground(bx, bz) - y) * near;
          for (let h = Math.max(0, ground(bx, bz) - y); h <= 3; h++) if (at(bx, y + h, bz) !== 0) bad += near;
        }
        if (!best || bad < best.bad) best = { x, y, z, dx, dz, bad };
      }
    }
    return best;
  };

  /** A building's game, opened where the building stands. */
  const handGame = (type, slot, start, zoom) => {
    const p = g.player, x = site.x + 60, z = site.z + (type === 'quarry' ? 40 : -40), y = ground(x, z) + 1;
    aim([x, y + 2, z + 6], [x, y + 1, z]);
    const base = { valid: true, locked: true, tier: 0, excludes: [], claimedAt: Date.now(), lastPaidAt: Date.now() };
    const s = { id: 9000 + slot, type, ...base, region: { minX: x - 3, maxX: x + 3, minY: y, maxY: y + 5, minZ: z - 5, maxZ: z + 3 } };
    for (let dx = -6; dx <= 6; dx++) for (let dz = -7; dz <= 6; dz++) {
      g.world.setBlock(x + dx, y - 1, z + dz, 1);
      for (let h = 0; h < 14; h++) g.world.setBlock(x + dx, y + h, z + dz, 0);
    }
    if (type === 'quarry') {
      const ids = [3, 3, 8, 235, 3, 237, 3, 236, 238];
      for (let dx = -5; dx <= 5; dx++) for (let h = 0; h <= 5; h++) for (let dz = -6; dz <= -3; dz++) {
        g.world.setBlock(x + dx, y + h, z + dz, dz === -3 && Math.abs(dx) <= 1 && h >= 1 && h <= 3 ? ids[(h - 1) * 3 + dx + 1] : 3);
      }
    } else {
      ['chicken', 'sheep', 'cow', 'pig'].forEach((kind, i) => g.duilt.herd.push({ type: kind, x: x + i * 0.5, y, z, penId: s.id, facing: 0 }));
    }
    g.duilt.structures.structures.push(s);
    p.position.set(x + 0.5, y + 1, z + 5);
    g.selectHotbarSlot(axe + slot);
    g[start](s);
    if (!g.closeUp?.active) throw new Error(`the ${type} game did not open`);
    const sh = g.buildingGame;
    sh.sound = null;
    // The buttons are not in the film, so the picture has the whole screen.
    Object.defineProperty(sh.bar, 'height', { value: 0, configurable: true });
    const frame = sh.frame.bind(sh);
    sh.frame = () => { frame(); g.camera.zoom = zoom; g.camera.updateProjectionMatrix(); };
    sh.frame();
    return g.buildingGame;
  };

  const shots = {
    // Straight down out of the clouds, the meadow coming up.
    fall: {
      setup() { town(0); hour(0.34); },
      frame(k, t) {
        const down = k * k * 0.55 + k * 0.45, x = site.x + mix(70, 52, k), z = site.z + mix(64, 40, k), floor = ground(x, z) + 5;
        const y = mix(site.y + 175, floor, down), shake = k * 0.5;
        aim([x + Math.sin(t * 31) * shake * 0.25, y, z + Math.cos(t * 27) * shake * 0.25], [site.x + mix(24, 10, k), y - mix(70, 9, down), site.z + mix(14, 0, k)]);
      },
    },
    chop: {
      setup() {
        town(0);
        const tree = this.tree = findTree();
        if (!tree) throw new Error('no tree to cut');
        hand = true;
        g.selectHotbarSlot(axe);
        this.hits = 0;
        this.fx = new HitFx({ group: g.scene, camera: g.camera, haptics: () => false, reduceMotion: () => true });
      },
      frame(k, t) {
        const { x, y, z, dx, dz } = this.tree, d = mix(3.4, 2.9, smooth(k));
        const eye = [x + 0.5 + dx * d + dz * 0.35, y + 1.7, z + 0.5 + dz * d + dx * 0.35];
        aim(eye, [x + 0.5, y + mix(1.25, 1.9, smooth(k)), z + 0.5]);
        // Four strokes to a block, a stroke every 0.32 s; two blocks go.
        const hit = Math.floor(t / 0.32);
        const h = hit < 4 ? 1 : 2;
        if (hit < 8) g.digTarget = { x, y: y + h, z, ms: 1000, startedAt: now - 230 * ((hit % 4) + 1), lastHitAt: now };
        if (hit !== this.hits) {
          this.hits = hit;
          g.handView.swing = 1;
          const went = hit === 4 ? 1 : hit === 8 ? 2 : 0;
          const from = { x: x + 0.5 + dx * 0.55, y: y + (went || h) + 0.5, z: z + 0.5 + dz * 0.55 };
          this.fx.play({ fx: went ? 'crack' : 'chip', at: from, color: 0xb98a55 });
          if (went) { g.world.setBlock(x, y + went, z, 0); g.digTarget = null; g.remeshDirty(); }
        }
        this.fx.update(step);
      },
      done() { hand = false; g.digTarget = null; this.fx.dispose(); },
    },
    // The town going up, from the first house's doorstep and then back over the field.
    raise: {
      setup() { town(0); hour(0.36); this.go = dolly([S(-3, 5, -11), S(-8, 2, 4)], [S(4, 15, -27), S(0, 2.5, 4)]); },
      frame(k) { town(k > 0.94 ? 1 : k / 0.94); this.go(k); },
    },
    // Along the street at head height, people about.
    street: { setup() { town(1); this.go = dolly([S(-21, 2.6, -1.6), S(0, 2.6, -0.5)], [S(-14, 3.2, -1.6), S(7, 3.2, 0.3)], (k) => k); }, frame(k) { this.go(k); } },
    quarry: {
      setup() { town(1); hour(0.34); this.sh = handGame('quarry', 1, 'startHandQuarry', 0.7); this.last = -1; },
      frame(k, t) { const hit = Math.floor((t - 0.1) / 0.33); if (hit !== this.last && t > 0.1) { this.last = hit; this.sh.act(); } },
      done() { g.endMachine(); g.camera.zoom = 1; g.camera.updateProjectionMatrix(); g.ui.closeAllPanels(); },
    },
    pen: {
      setup() { town(1); hour(0.34); this.sh = handGame('pen', 0, 'startHandPen', 1); this.last = -1; },
      frame(k, t) { const hit = Math.floor((t - 0.1) / 0.45); if (hit !== this.last && t > 0.1) { this.last = hit; this.sh.act(); } },
      done() { g.endMachine(); g.camera.zoom = 1; g.camera.updateProjectionMatrix(); g.ui.closeAllPanels(); },
    },
    kingdom: { setup() { showcase(); hour('dusk'); this.go = drift('kingdom-gate', 9, -4); }, frame(k) { this.go(k); } },
    // The tenth round up the street of the town you built, the Warlord on his beast.
    war: {
      setup() {
        town(1);
        hour(0.3);
        this.band = [];
        this.people = g.wanderers.list;
        g.wanderers.list = [];
        const put = (kind, dx, dz) => {
          const p = g.wanderers.person(kind, site.x + dx, site.town, site.z + dz, { still: true, facing: Math.PI / 2, target: null, speed: 0 });
          p.from = [dx, dz];
          g.wanderers.list.push(p);
          this.band.push(p);
          return p;
        };
        const beast = put('warbeast', 0, -2.6), lord = put('warlord', 0, -2.6);
        lord.mount = beast; beast.rider = lord;
        for (let i = 0; i < 12; i++) put('soldier', 1 - Math.floor(i / 3) * 2.2 - (i * 7 % 3) * 0.5, -0.7 + (i % 3) * 1.05 - (i > 5 ? 0.6 : 0));
        for (let i = 0; i < 6; i++) put('archer', -6 - Math.floor(i / 3) * 2, -3.4 + (i % 3) * 1.5);
      },
      frame(k, t) {
        for (const p of this.band) {
          const run = t * 3.6;
          p.x = site.x + p.from[0] + run; p.z = site.z + p.from[1] + 0.5; p.speed = 3.6; p.stride = (p.stride ?? 0) + 3.6 * step; p.facing = Math.PI / 2;
          p.y = site.town;
        }
        const x = mix(13.5, 16.5, k), shake = 0.02 + k * 0.05;
        aim(S(x, 1.5 + Math.sin(t * 24) * shake, -1), S(x - 12, 2.6 - k * 0.2, -1.4));
      },
      done() { g.wanderers.list = this.people; },
    },
    // The Elder Dragon down the same street at night, breathing fire.
    dragon: {
      setup() {
        town(1);
        hour(0.95);
        this.m = g.mobs.make(MOBS_BY_ID.get('elder_dragon'), site.x, site.town + 20, site.z);
        g.mobs.list.push(this.m);
      },
      frame(k, t) {
        const x = mix(-26, 0, k), y = mix(21, 14, smooth(k));
        Object.assign(this.m, { x: site.x + x, y: site.town + y, z: site.z - 2, still: true, airborne: true, facing: Math.PI / 2 + 0.45 * smooth(k), speed: 9, stride: t * 9, flightT: t * 1.4, climb: -1.5, bank: 0.12 * Math.sin(t * 2) });
        if (t > 0.6) { this.m.breathing = 1; this.m.breathAt = { x: site.x + x + 13, y: site.town + 3, z: site.z - 15 }; }
        aim(S(27, 2.2, -2.5), S(mix(2, 6, k), mix(9, 10.5, k), -1));
      },
      done() { g.mobs.list = g.mobs.list.filter((m) => m !== this.m); },
    },
    // Up past the torn underside of the island to the gate of the city.
    sky: {
      setup() {
        showcase();
        hour(0.3);
        const a = spot('sky-below'), b = spot('sky-gate');
        const ahead = (s, n) => s.eye.map((v, i) => v + s.f[i] * n);
        this.go = dolly([a.eye, ahead(a, 60)], [ahead(b, -26).map((v, i) => v + (i === 1 ? 12 : 0)), ahead(b, 40)]);
      },
      frame(k) { this.go(k); },
    },
  };

  let current = null;
  window.__trailer = {
    /** Sets a shot up and lets the land round its camera finish. */
    async start(id, seconds) {
      current = shots[id];
      if (!current) throw new Error(`no shot called ${id}`);
      seed = 7;
      current.setup();
      current.seconds = seconds;
      for (const k of id === 'raise' ? [0] : [0, 1, 0.5, 0]) { if (id !== 'quarry' && id !== 'pen') current.frame(k, 0); g.finishLoading(); }
      for (let i = 0; i < 6; i++) { now += 1000 * step; if (id !== 'quarry' && id !== 'pen') current.frame(0, 0); g.safeTick(); }
      await new Promise((r) => setTimeout(r, 50));
    },
    /** Frame `i` of `n`, as a JPEG; or only the time it takes, not drawn. */
    frame(i, n, { type = 'image/jpeg', quality = 0.95 } = {}) {
      now += 1000 * step;
      current.frame(n > 1 ? i / (n - 1) : 0, i * step);
      g.safeTick();
      return g.renderer.domElement.toDataURL(type, quality);
    },
    stop() { current?.done?.(); current = null; },
  };
}
